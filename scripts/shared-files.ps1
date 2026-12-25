<#
.SYNOPSIS
  Shares private files by signed link, one container per recipient.

.DESCRIPTION
  See docs/shared-files.md. Links and recipient names are printed only, never written to a file.
  An AZURE_STORAGE_CONNECTION_STRING that is already set is used as is, for example for a local emulator.

.EXAMPLE
  ./scripts/shared-files.ps1 new -Recipient "Name" -File "C:\path\one.pdf"
#>
param(
  [Parameter(Mandatory, Position = 0)]
  [ValidateSet('new', 'list', 'links', 'opened', 'extend', 'update', 'revoke')]
  [string]$Action,
  # Limited to characters that pass safely through az.cmd and an HTTP header.
  [ValidatePattern("^[A-Za-z0-9][A-Za-z0-9 .,'()-]*$")] [string]$Recipient,
  [string[]]$File,
  [ValidateRange(1, 365)] [int]$Days = 60,
  [string]$Repo = 'DomainAvailable/site-01',
  [string]$ResourceGroup = 'rg-web-stabyl-prod',
  [string]$Account = 'stabylfiles',
  [string]$Workspace = 'log-files-stabyl-prod'
)
$ErrorActionPreference = 'Stop'
$policy = 'link'

function Invoke-Az {
  $out = az @args --only-show-errors
  if ($LASTEXITCODE) { throw "az $($args[0..2] -join ' ') failed." }
  $out
}
function Get-Share {
  $found = Invoke-Az storage container list --include-metadata -o json | ConvertFrom-Json |
    Where-Object { $_.metadata.recipient }
  if ($Recipient) { $found = $found | Where-Object { $_.metadata.recipient -eq $Recipient } }
  $found
}
function Get-RequiredShare {
  if (-not $Recipient) { throw "$Action needs -Recipient." }
  $share = @(Get-Share)
  if ($share.Count -ne 1) { throw "Found $($share.Count) shares for '$Recipient'. Run: ./scripts/shared-files.ps1 list" }
  $share[0]
}
function Get-Expiry([string]$Container) {
  $all = Invoke-Az storage container policy list -c $Container -o json | ConvertFrom-Json -AsHashtable
  if ($all -and $all[$policy]) { ([datetime]$all[$policy].expiry).ToUniversalTime() }
}
function Get-BlobName([string]$Container) {
  @(Invoke-Az storage blob list -c $Container --query '[].name' -o tsv)
}
function Write-Link([string]$Container) {
  foreach ($name in Get-BlobName $Container) {
    $url = Invoke-Az storage blob generate-sas -c $Container -n $name --policy-name $policy --full-uri -o tsv
    Write-Output "$name`n  $url"
  }
}
function Send-Blob([string]$Container, $Item) {
  Invoke-Az storage blob upload -c $Container -n (Get-SafeName $Item) -f $Item.FullName --overwrite true --content-type application/pdf --content-disposition inline --no-progress -o none
}
# The name is the end of the link and the name of the downloaded file.
function Get-SafeName($Item) { ($Item.BaseName -replace '[^A-Za-z0-9._-]+', '-').Trim('-') + '.pdf' }
function Get-PolicyEnd { (Get-Date).ToUniversalTime().AddDays($Days).ToString("yyyy-MM-dd'T'HH:mm'Z'") }

$items = @(foreach ($path in $File) {
  $item = Get-Item -LiteralPath $path
  $head = [byte[]](Get-Content -LiteralPath $path -AsByteStream -TotalCount 5)
  if ([Text.Encoding]::ASCII.GetString($head) -ne '%PDF-') { throw "Not a PDF: $($item.Name). Export it to PDF first." }
  $item
})

$subscription = $null
if ($Action -eq 'opened' -or -not $env:AZURE_STORAGE_CONNECTION_STRING) {
  $subscription = gh variable get AZURE_SUBSCRIPTION_ID -R $Repo
  if (-not $subscription) { throw 'Could not read AZURE_SUBSCRIPTION_ID from the repository variables.' }
}
$setHere = $false
if (-not $env:AZURE_STORAGE_CONNECTION_STRING) {
  $env:AZURE_STORAGE_CONNECTION_STRING = Invoke-Az storage account show-connection-string --subscription $subscription -g $ResourceGroup -n $Account --query connectionString -o tsv
  $setHere = $true
}

try {
  switch ($Action) {
    'new' {
      if (-not $Recipient -or -not $items) { throw 'new needs -Recipient and -File.' }
      if (Get-Share) { throw "'$Recipient' already has a share. Use links, extend or update." }
      $container = "s-$([guid]::NewGuid().ToString('N').Substring(0, 12))"
      Invoke-Az storage container create -n $container --metadata "recipient=$Recipient" -o none
      foreach ($item in $items) { Send-Blob $container $item }
      Invoke-Az storage container policy create -c $container -n $policy --permissions r --expiry (Get-PolicyEnd) -o none
      Write-Output "$Recipient, ends $((Get-Expiry $container).ToString('yyyy-MM-dd'))"
      Write-Link $container
    }
    'list' {
      Get-Share | ForEach-Object {
        $end = Get-Expiry $_.name
        [pscustomobject]@{
          Recipient = $_.metadata.recipient
          Ends      = if (-not $end) { 'revoked' } elseif ($end -lt (Get-Date).ToUniversalTime()) { "ended $($end.ToString('yyyy-MM-dd'))" } else { $end.ToString('yyyy-MM-dd') }
          Files     = (Get-BlobName $_.name) -join ', '
        }
      } | Format-Table -AutoSize -Wrap
    }
    'links' {
      $share = Get-RequiredShare
      if (-not (Get-Expiry $share.name)) { throw "'$Recipient' is revoked. Use extend to turn the links back on." }
      Write-Link $share.name
    }
    'extend' {
      $share = Get-RequiredShare
      $verb = if (Get-Expiry $share.name) { 'update' } else { 'create' }
      Invoke-Az storage container policy $verb -c $share.name -n $policy --permissions r --expiry (Get-PolicyEnd) -o none
      Write-Output "$Recipient now ends $((Get-Expiry $share.name).ToString('yyyy-MM-dd')). The links are the same."
    }
    'update' {
      if (-not $items) { throw 'update needs -File.' }
      foreach ($share in Get-Share) {
        $have = Get-BlobName $share.name
        foreach ($item in $items) {
          if ((Get-SafeName $item) -in $have) {
            Send-Blob $share.name $item
            Write-Output "Updated $(Get-SafeName $item) for $($share.metadata.recipient)"
          }
        }
      }
    }
    'revoke' {
      $share = Get-RequiredShare
      if (Get-Expiry $share.name) { Invoke-Az storage container policy delete -c $share.name -n $policy -o none }
      if (Get-Expiry $share.name) { throw "The links of '$Recipient' are still on." }
      Write-Output "Revoked every link of $Recipient. It can take 30 seconds to act."
    }
    'opened' {
      $names = @{}
      Get-Share | ForEach-Object { $names[$_.name] = $_.metadata.recipient }
      $id = Invoke-Az resource show --subscription $subscription -g $ResourceGroup -n $Workspace --resource-type Microsoft.OperationalInsights/workspaces --query properties.customerId -o tsv
      $query = 'StorageBlobLogs | where OperationName == "GetBlob" and AuthenticationType == "SAS" and toint(StatusCode) in (200, 206) | extend p = split(ObjectKey, "/") | summarize First = min(TimeGenerated), Last = max(TimeGenerated), Requests = count(), Addresses = dcount(tostring(split(CallerIpAddress, ":")[0])) by Container = tostring(p[2]), File = tostring(p[3]) | order by Last desc'
      # The token must come from the site's tenant, which may not be the one az uses by default.
      $token = Invoke-Az account get-access-token --subscription $subscription --resource https://api.loganalytics.io --query accessToken -o tsv
      $table = (Invoke-RestMethod -Method Post -Uri "https://api.loganalytics.io/v1/workspaces/$id/query" -Headers @{ Authorization = "Bearer $token" } -ContentType 'application/json' -Body (@{ query = $query; timespan = 'P90D' } | ConvertTo-Json)).tables[0]
      $table.rows | Where-Object { $names[$_[0]] } | ForEach-Object {
        [pscustomobject]@{ Recipient = $names[$_[0]]; File = $_[1]; First = ([datetime]$_[2]).ToLocalTime(); Last = ([datetime]$_[3]).ToLocalTime(); Requests = $_[4]; Addresses = $_[5] }
      } | Format-Table -AutoSize
    }
  }
}
finally {
  if ($setHere) { Remove-Item Env:AZURE_STORAGE_CONNECTION_STRING }
}

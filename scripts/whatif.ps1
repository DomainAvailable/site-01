<#
.SYNOPSIS
  Runs an Azure what-if for a pull request and posts the result on it.

.DESCRIPTION
  Pull request CI cannot run what-if: Azure requires write permission on the previewed
  resources, and the CI identity is read-only so that no pull request can deploy.
  This script runs what-if from a local Azure CLI login instead. It only reads.

  The pull request head is checked out into a temporary worktree, so the current
  working tree is not touched.

.EXAMPLE
  ./scripts/whatif.ps1 -PullRequest 4
#>
param(
  [Parameter(Mandatory)] [int]$PullRequest,
  [string]$Repo = 'DomainAvailable/site-01',
  [string]$Site = 'stabyl',
  [string]$Domain = 'stabyl.ai',
  [switch]$NoComment
)
$ErrorActionPreference = 'Stop'

$subscription = gh variable get AZURE_SUBSCRIPTION_ID -R $Repo
if (-not $subscription) { throw 'Could not read AZURE_SUBSCRIPTION_ID from the repository variables.' }

# The release workflow reads this token from Azure. Here the live DNS record is enough.
$env:APEX_TOKEN = (Resolve-DnsName $Domain -Type TXT -ErrorAction SilentlyContinue).Strings |
  Where-Object { $_ -and $_ -notmatch '=' } | Select-Object -First 1

$root = Split-Path -Parent $PSScriptRoot
$work = Join-Path ([IO.Path]::GetTempPath()) "whatif-pr$PullRequest-$([guid]::NewGuid().ToString('N').Substring(0,8))"

git -C $root fetch --quiet origin "pull/$PullRequest/head"
if ($LASTEXITCODE) { throw "Could not fetch pull request $PullRequest." }
$sha = (git -C $root rev-parse FETCH_HEAD).Trim()
git -C $root worktree add --quiet --detach $work $sha
if ($LASTEXITCODE) { throw 'Could not create the temporary worktree.' }

try {
  $out = [Text.StringBuilder]::new()
  [void]$out.AppendLine("## Infrastructure what-if")
  [void]$out.AppendLine()
  [void]$out.AppendLine("Commit ``$($sha.Substring(0,7))``, run locally by ``scripts/whatif.ps1``.")

  foreach ($stage in 'nonprod', 'prod') {
    $result = az deployment group what-if `
      --subscription $subscription `
      --resource-group "rg-web-$Site-$stage" `
      --template-file (Join-Path $work 'infra/site/main.bicep') `
      --parameters (Join-Path $work "infra/site/$stage.bicepparam") 2>&1 |
      Where-Object { $_ -notmatch 'new Bicep release|az bicep upgrade' } |
      ForEach-Object { ($_ -replace '\x1b\[[0-9;]*m', '').ToString() }
    [void]$out.AppendLine()
    [void]$out.AppendLine("### $stage")
    [void]$out.AppendLine('```')
    $result | ForEach-Object { [void]$out.AppendLine($_) }
    [void]$out.AppendLine('```')
  }

  $body = $out.ToString()
  Write-Output $body
  if (-not $NoComment) {
    $file = Join-Path $work 'whatif.md'
    Set-Content -Path $file -Value $body -Encoding utf8
    gh pr comment $PullRequest -R $Repo --body-file $file
  }
}
finally {
  git -C $root worktree remove --force $work
}

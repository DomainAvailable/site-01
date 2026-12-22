<#
.SYNOPSIS
  Checks the live domain: name servers, mail records, DNSSEC, certificates and redirects.

.DESCRIPTION
  Reads public data only and needs no login. Run it after every release that changes infra/,
  and before 2027-03-15 to confirm that no certificate authority in the chain uses P-256.

.EXAMPLE
  ./scripts/check-domain.ps1
#>
param([string]$Domain = 'stabyl.ai')

$script:failed = 0
function Write-Check([bool]$Ok, [string]$Text) {
  if (-not $Ok) { $script:failed++ }
  Write-Output ("{0}  {1}" -f ($Ok ? 'ok  ' : 'FAIL'), $Text)
}
function Get-Dns([string]$Name, [string]$Type) {
  $r = Invoke-RestMethod "https://dns.google/resolve?name=$Name&type=$Type" -TimeoutSec 15
  # Type numbers keep a CNAME in the answer from passing as another record.
  $n = @{ A = 1; NS = 2; CNAME = 5; MX = 15; TXT = 16; DS = 43 }[$Type]
  @($r.Answer | Where-Object type -eq $n | ForEach-Object data)
}

$ns = Get-Dns $Domain NS
Write-Check ($ns.Count -eq 4 -and -not ($ns -notmatch 'azure-dns')) "Name servers: $($ns -join ' ')"
$mx = Get-Dns $Domain MX
Write-Check ($mx.Count -eq 2 -and -not ($mx -notmatch 'messagingengine')) "Mail: $($mx -join ', ')"
$txt = Get-Dns $Domain TXT
Write-Check ([bool]($txt -match 'v=spf1')) 'SPF'
foreach ($k in 'fm1', 'fm2', 'fm3') { Write-Check ((Get-Dns "$k._domainkey.$Domain" CNAME).Count -eq 1) "DKIM $k" }
Write-Check ([bool]((Get-Dns "_dmarc.$Domain" TXT) -match 'v=DMARC1')) 'DMARC'
$ds = Get-Dns $Domain DS
Write-Output "info  DNSSEC: $($ds.Count ? "on, DS $($ds -join '; ')" : 'off')"

foreach ($h in "www.$Domain", $Domain) {
  $tcp = $null
  try {
    $tcp = [Net.Sockets.TcpClient]::new($h, 443)
    $script:certs = @(); $script:tlsErrors = 'None'
    $ssl = [Net.Security.SslStream]::new($tcp.GetStream(), $false, {
        param($s, $c, $chain, $e)
        $script:certs = @($chain.ChainElements | ForEach-Object {
            $k = $_.Certificate.PublicKey
            $ec = $k.GetECDsaPublicKey(); $rsa = $k.GetRSAPublicKey()
            [pscustomobject]@{
              Name    = $_.Certificate.GetNameInfo('SimpleName', $false)
              Key     = $ec ? "ECDSA P-$($ec.KeySize)" : "RSA $($rsa.KeySize)"
              Expires = $_.Certificate.NotAfter
            }
          })
        $script:tlsErrors = "$e"
        $true
      })
    $ssl.AuthenticateAsClient($h)
    Write-Check ($script:tlsErrors -eq 'None') "$h certificate valid ($($ssl.SslProtocol), $script:tlsErrors)"
    foreach ($c in $script:certs) { Write-Output "        $($c.Key)  $($c.Name)  expires $($c.Expires.ToString('yyyy-MM-dd'))" }
    $p256 = @($script:certs | Select-Object -Skip 1 | Where-Object Key -eq 'ECDSA P-256')
    Write-Check ($p256.Count -eq 0) "$h has no P-256 certificate authority"
    Write-Check ($script:certs[0].Expires -gt (Get-Date).AddDays(14)) "$h certificate has more than 14 days left"
  }
  catch { Write-Check $false "$h does not answer on HTTPS: $($_.Exception.Message)" }
  finally { if ($tcp) { $tcp.Dispose() } }
}

try {
  $r = Invoke-WebRequest "https://$Domain/framework/" -MaximumRedirection 0 -SkipHttpErrorCheck -ErrorAction SilentlyContinue -TimeoutSec 15
  Write-Check ("$($r.Headers.Location)" -like "https://www.$Domain/framework*") "$Domain redirects to www ($($r.StatusCode) $($r.Headers.Location))"
}
catch { Write-Check $false "$Domain does not redirect: $($_.Exception.Message)" }

Write-Output ($script:failed ? "$($script:failed) checks failed" : 'All checks passed')
exit ([int]($script:failed -gt 0))

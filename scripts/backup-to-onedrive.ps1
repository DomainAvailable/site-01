<#
.SYNOPSIS
  Copies the working tree to the OneDrive backup folder.

.DESCRIPTION
  GitHub holds the history. This is a plain file copy for an extra backup.
  Skips .git, .claude, node_modules and build output, which OneDrive syncs badly.
  Mirror mode: files deleted here are also deleted in the backup.

.EXAMPLE
  ./scripts/backup-to-onedrive.ps1
#>
param(
  [string]$Destination = (Join-Path $env:OneDrive 'Documents\Dev\stabyl website')
)

$source = Split-Path -Parent $PSScriptRoot
robocopy $source $Destination /MIR /XD .git .claude node_modules dist .astro /NFL /NDL /NP /R:1 /W:1
# Robocopy exit codes below 8 mean success.
if ($LASTEXITCODE -ge 8) { throw "Backup failed (robocopy exit $LASTEXITCODE)" }
Write-Host "Backed up $source to $Destination"
exit 0

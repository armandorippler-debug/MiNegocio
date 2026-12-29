[CmdletBinding()]
param(
    [int]$IntervalSeconds = 30,
    [string]$Remote = "origin",
    [string]$Branch = "recovery/phase-02"
)

$ErrorActionPreference = "Continue"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$PausedPath = Join-Path $RepoRoot ".sync-paused"
$SyncScript = Join-Path $PSScriptRoot "sync-git.ps1"

while ($true) {
    if (-not (Test-Path $PausedPath)) {
        try {
            & $SyncScript -Auto -Remote $Remote -Branch $Branch -RepoRoot $RepoRoot | Out-Null
        } catch {
            # Logged by sync-git.ps1 or ignored until next cycle
        }
    }
    Start-Sleep -Seconds $IntervalSeconds
}

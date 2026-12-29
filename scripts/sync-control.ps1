[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("start", "stop", "status", "pause", "resume", "sync")]
    [string]$Action,
    [int]$IntervalSeconds = 30,
    [string]$CommitMessage = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$PausedPath = Join-Path $RepoRoot ".sync-paused"
$DaemonScript = Join-Path $PSScriptRoot "sync-daemon.ps1"
$SyncScript = Join-Path $PSScriptRoot "sync-git.ps1"

function Get-SyncDaemonProcesses {
    Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object {
        $_.CommandLine -like "*sync-daemon.ps1*"
    }
}

switch ($Action) {
    "start" {
        if (Test-Path $PausedPath) {
            Remove-Item -Path $PausedPath -Force
        }
        $existing = @(Get-SyncDaemonProcesses)
        if ($existing.Count -gt 0) {
            Write-Output "Sincronizacao automatica ja esta em execucao (PID: $($existing[0].ProcessId))."
            exit 0
        }
        $proc = Start-Process -FilePath "powershell.exe" `
            -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", "`"$DaemonScript`"", "-IntervalSeconds", "$IntervalSeconds") `
            -WorkingDirectory $RepoRoot `
            -WindowStyle Hidden `
            -PassThru
        Write-Output "Sincronizacao automatica iniciada (intervalo: ${IntervalSeconds}s, PID: $($proc.Id))."
    }
    "stop" {
        Set-Content -Path $PausedPath -Value "stopped $((Get-Date).ToString('o'))" -Encoding UTF8
        $existing = @(Get-SyncDaemonProcesses)
        foreach ($p in $existing) {
            Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
        }
        Write-Output "Sincronizacao automatica encerrada ($($existing.Count) processo(s) parado(s))."
    }
    "pause" {
        Set-Content -Path $PausedPath -Value "paused $((Get-Date).ToString('o'))" -Encoding UTF8
        Write-Output "Sincronizacao automatica pausada."
    }
    "resume" {
        if (Test-Path $PausedPath) {
            Remove-Item -Path $PausedPath -Force
        }
        Write-Output "Sincronizacao automatica retomada."
    }
    "status" {
        $existing = @(Get-SyncDaemonProcesses)
        if ($existing.Count -gt 0) {
            Write-Output "Daemon 30s: ATIVO (PID: $(($existing | ForEach-Object { $_.ProcessId }) -join ', '))"
        } else {
            Write-Output "Daemon 30s: INATIVO"
        }
        & $SyncScript -Status -RepoRoot $RepoRoot
    }
    "sync" {
        if ([string]::IsNullOrWhiteSpace($CommitMessage)) {
            & $SyncScript -RepoRoot $RepoRoot
        } else {
            & $SyncScript -CommitMessage $CommitMessage -RepoRoot $RepoRoot
        }
    }
}

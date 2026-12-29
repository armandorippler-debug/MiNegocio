[CmdletBinding()]
param(
    [switch]$Auto,
    [switch]$Status,
    [string]$CommitMessage = "",
    [string]$Remote = "origin",
    [string]$Branch = "recovery/phase-02",
    [string]$RepoRoot = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
    $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
} else {
    $RepoRoot = (Resolve-Path $RepoRoot).Path
}

$LockPath = Join-Path $RepoRoot ".sync-git.lock"
$StatusPath = Join-Path $RepoRoot ".sync-status.json"
$LogPath = Join-Path $RepoRoot ".sync-git.log"
$PausedPath = Join-Path $RepoRoot ".sync-paused"

function Write-SyncLog {
    param(
        [string]$Level,
        [string]$Message
    )
    $ts = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $line = "[$ts] [$Level] $Message"
    Add-Content -Path $LogPath -Value $line -Encoding UTF8
}

function Invoke-Git {
    param(
        [Parameter(ValueFromRemainingArguments = $true)]
        [string[]]$GitArgs
    )
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $out = & git @GitArgs 2>&1
        $code = $LASTEXITCODE
        return [pscustomobject]@{
            ExitCode = $code
            Output   = ($out | ForEach-Object { $_.ToString() })
        }
    }
    finally {
        $ErrorActionPreference = $prevEap
    }
}

function Read-PreviousStatus {
    if (Test-Path $StatusPath) {
        try {
            return (Get-Content -Path $StatusPath -Raw -Encoding UTF8 | ConvertFrom-Json)
        } catch {
            return $null
        }
    }
    return $null
}

function Save-SyncStatus {
    param(
        [string]$State,
        [string]$Message,
        [int]$Ahead = 0,
        [int]$Behind = 0,
        [bool]$Dirty = $false,
        [string]$CurrentBranch = "",
        [string]$LocalHead = "",
        [string]$RemoteHead = ""
    )
    $payload = [ordered]@{
        state          = $State
        message        = $Message
        branch         = $CurrentBranch
        remote         = $Remote
        ahead          = $Ahead
        behind         = $Behind
        dirty          = $Dirty
        localHead      = $LocalHead
        remoteHead     = $RemoteHead
        paused         = (Test-Path $PausedPath)
        updatedAt      = (Get-Date).ToString("o")
        pid            = $PID
    }
    $json = $payload | ConvertTo-Json -Depth 4
    Set-Content -Path $StatusPath -Value $json -Encoding UTF8
}

if ($Status) {
    $prev = Read-PreviousStatus
    $paused = Test-Path $PausedPath
    $locked = Test-Path $LockPath
    if ($null -ne $prev) {
        Write-Output "Estado: $($prev.state)"
        Write-Output "Mensagem: $($prev.message)"
        Write-Output "Branch: $($prev.branch) | Ahead: $($prev.ahead) | Behind: $($prev.behind) | Dirty: $($prev.dirty)"
        Write-Output "Local HEAD: $($prev.localHead) | Remote HEAD: $($prev.remoteHead)"
        Write-Output "Pausado: $paused | Em execucao (lock): $locked"
        Write-Output "Atualizado em: $($prev.updatedAt)"
    } else {
        Write-Output "Estado: unknown (nenhuma sincronizacao registrada ainda)"
        Write-Output "Pausado: $paused | Em execucao (lock): $locked"
    }
    exit 0
}

if ($Auto -and (Test-Path $PausedPath)) {
    $prev = Read-PreviousStatus
    if ($null -eq $prev -or $prev.state -ne "paused") {
        Write-SyncLog -Level "INFO" -Message "Sincronizacao automatica pausada (.sync-paused presente)."
    }
    Save-SyncStatus -State "paused" -Message "Sincronizacao pausada pelo usuario." -CurrentBranch $Branch
    exit 0
}

# Acquire exclusive atomic lock
$lockStream = $null
for ($attempt = 0; $attempt -lt 2; $attempt++) {
    try {
        $lockStream = [System.IO.File]::Open($LockPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
        $lockBytes = [System.Text.Encoding]::UTF8.GetBytes("$PID`n$((Get-Date).ToString('o'))")
        $lockStream.Write($lockBytes, 0, $lockBytes.Length)
        $lockStream.Flush()
        $lockStream.Close()
        $lockStream = $null
        break
    } catch [System.IO.IOException] {
        $existingPid = $null
        if (Test-Path $LockPath) {
            try {
                $firstLine = (Get-Content -Path $LockPath -TotalCount 1 -ErrorAction SilentlyContinue)
                if ($firstLine -match '^\d+$') {
                    $existingPid = [int]$firstLine
                }
            } catch {}
        }
        $procAlive = $false
        if ($null -ne $existingPid) {
            $proc = Get-Process -Id $existingPid -ErrorAction SilentlyContinue
            if ($null -ne $proc) {
                $procAlive = $true
            }
        }
        if ($procAlive) {
            Write-SyncLog -Level "WARN" -Message "Execucao simultanea bloqueada pela trava (PID ativo: $existingPid)."
            Write-Output "Sincronizacao ja em andamento (PID $existingPid). Execucao simultanea bloqueada."
            exit 2
        } else {
            Remove-Item -Path $LockPath -Force -ErrorAction SilentlyContinue
        }
    }
}

if (-not (Test-Path $LockPath)) {
    Write-Output "Nao foi possivel adquirir a trava de sincronizacao."
    exit 2
}

$prevStatus = Read-PreviousStatus
Push-Location $RepoRoot
try {
    $gitDir = (& git rev-parse --git-dir 2>$null).Trim()
    if (-not [System.IO.Path]::IsPathRooted($gitDir)) {
        $gitDir = Join-Path $RepoRoot $gitDir
    }

    foreach ($marker in @("MERGE_HEAD", "REBASE_HEAD", "CHERRY_PICK_HEAD")) {
        if (Test-Path (Join-Path $gitDir $marker)) {
            $msg = "Operacao Git pendente ($marker). Sincronizacao interrompida para evitar conflitos."
            Save-SyncStatus -State "conflict-in-progress" -Message $msg -CurrentBranch $Branch
            Write-SyncLog -Level "ERROR" -Message $msg
            Write-Output $msg
            exit 3
        }
    }

    $currentBranch = (& git rev-parse --abbrev-ref HEAD 2>$null).Trim()
    if ($currentBranch -ne $Branch) {
        $msg = "Branch atual '$currentBranch' difere da branch configurada '$Branch'. Sincronizacao interrompida."
        Save-SyncStatus -State "wrong-branch" -Message $msg -CurrentBranch $currentBranch
        Write-SyncLog -Level "ERROR" -Message $msg
        Write-Output $msg
        exit 4
    }

    $fetchRes = Invoke-Git fetch $Remote --prune
    if ($fetchRes.ExitCode -ne 0) {
        $msg = "Falha ao executar git fetch ${Remote}: $($fetchRes.Output -join ' ')"
        Save-SyncStatus -State "fetch-error" -Message $msg -CurrentBranch $currentBranch
        Write-SyncLog -Level "ERROR" -Message $msg
        Write-Output $msg
        exit 5
    }

    $localHead = (& git rev-parse --short HEAD 2>$null).Trim()
    $remoteHead = (& git rev-parse --short "$Remote/$Branch" 2>$null).Trim()
    $countsRaw = (& git rev-list --left-right --count "HEAD...$Remote/$Branch" 2>$null).Trim()
    $parts = $countsRaw -split '\s+'
    $ahead = [int]$parts[0]
    $behind = [int]$parts[1]

    $porcelain = & git status --porcelain
    $isDirty = ($null -ne $porcelain -and ($porcelain | Measure-Object).Count -gt 0)

    # Rule: Never auto-merge or overwrite when divergent changes exist
    if ($behind -gt 0 -and ($ahead -gt 0 -or $isDirty)) {
        $msg = "Divergencia detectada (ahead=$ahead, behind=$behind, dirty=$isDirty). Nenhum merge automatico foi feito; autorizacao necessaria."
        Save-SyncStatus -State "divergent-approval-required" -Message $msg -Ahead $ahead -Behind $behind -Dirty $isDirty -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $remoteHead
        Write-SyncLog -Level "ALERT" -Message $msg
        Write-Output $msg
        exit 10
    }

    if ($behind -gt 0 -and $ahead -eq 0 -and -not $isDirty) {
        $pullRes = Invoke-Git pull --ff-only $Remote $Branch
        if ($pullRes.ExitCode -ne 0) {
            $msg = "Falha no pull fast-forward: $($pullRes.Output -join ' ')"
            Save-SyncStatus -State "pull-error" -Message $msg -Ahead $ahead -Behind $behind -Dirty $isDirty -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $remoteHead
            Write-SyncLog -Level "ERROR" -Message $msg
            Write-Output $msg
            exit 6
        }
        $newHead = (& git rev-parse --short HEAD 2>$null).Trim()
        $msg = "Atualizado do GitHub ($localHead -> $newHead)."
        Save-SyncStatus -State "pulled" -Message $msg -Ahead 0 -Behind 0 -Dirty $false -CurrentBranch $currentBranch -LocalHead $newHead -RemoteHead $remoteHead
        Write-SyncLog -Level "INFO" -Message $msg
        Write-Output $msg
        exit 0
    }

    if ($behind -eq 0 -and $ahead -gt 0 -and -not $isDirty) {
        $pushRes = Invoke-Git push $Remote $Branch
        if ($pushRes.ExitCode -ne 0) {
            $msg = "Falha no push para ${Remote}/${Branch}: $($pushRes.Output -join ' ')"
            Save-SyncStatus -State "push-error" -Message $msg -Ahead $ahead -Behind $behind -Dirty $isDirty -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $remoteHead
            Write-SyncLog -Level "ERROR" -Message $msg
            Write-Output $msg
            exit 7
        }
        $msg = "Enviado para o GitHub ($ahead commit(s), HEAD=$localHead)."
        Save-SyncStatus -State "pushed" -Message $msg -Ahead 0 -Behind 0 -Dirty $false -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $localHead
        Write-SyncLog -Level "INFO" -Message $msg
        Write-Output $msg
        exit 0
    }

    if ($behind -eq 0 -and $isDirty) {
        if (-not $Auto -and -not [string]::IsNullOrWhiteSpace($CommitMessage)) {
            $addRes = Invoke-Git add -A
            if ($addRes.ExitCode -ne 0) { throw "Falha em git add -A: $($addRes.Output -join ' ')" }
            $commitRes = Invoke-Git commit -m $CommitMessage
            if ($commitRes.ExitCode -ne 0) { throw "Falha em git commit: $($commitRes.Output -join ' ')" }
            $pushRes = Invoke-Git push $Remote $Branch
            if ($pushRes.ExitCode -ne 0) {
                $msg = "Commit local criado, mas falha no push: $($pushRes.Output -join ' ')"
                Save-SyncStatus -State "push-error" -Message $msg -Ahead ($ahead + 1) -Behind 0 -Dirty $false -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $remoteHead
                Write-SyncLog -Level "ERROR" -Message $msg
                Write-Output $msg
                exit 7
            }
            $newHead = (& git rev-parse --short HEAD 2>$null).Trim()
            $msg = "Alteracoes locais commitadas e enviadas ao GitHub ($newHead)."
            Save-SyncStatus -State "committed-and-pushed" -Message $msg -Ahead 0 -Behind 0 -Dirty $false -CurrentBranch $currentBranch -LocalHead $newHead -RemoteHead $newHead
            Write-SyncLog -Level "INFO" -Message $msg
            Write-Output $msg
            exit 0
        }

        $msg = "Alteracoes locais pendentes nao commitadas (ahead=$ahead). Aguardando commit manual; nada foi sobrescrito."
        Save-SyncStatus -State "dirty-pending" -Message $msg -Ahead $ahead -Behind 0 -Dirty $true -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $remoteHead
        if (-not $Auto -or $null -eq $prevStatus -or $prevStatus.state -ne "dirty-pending") {
            Write-SyncLog -Level "INFO" -Message $msg
        }
        Write-Output $msg
        exit 0
    }

    $msg = "Repositorio sincronizado com $Remote/$Branch ($localHead)."
    Save-SyncStatus -State "in-sync" -Message $msg -Ahead 0 -Behind 0 -Dirty $false -CurrentBranch $currentBranch -LocalHead $localHead -RemoteHead $remoteHead
    if (-not $Auto -or $null -eq $prevStatus -or $prevStatus.state -ne "in-sync") {
        Write-SyncLog -Level "INFO" -Message $msg
    }
    Write-Output $msg
    exit 0
}
finally {
    Pop-Location
    if ($null -ne $lockStream) {
        $lockStream.Close()
    }
    Remove-Item -Path $LockPath -Force -ErrorAction SilentlyContinue
}

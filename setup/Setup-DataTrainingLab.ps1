#Requires -Version 5.1
<#
.SYNOPSIS
    Sets up a local Data Engineering Training Lab on Windows:
    Jupyter (JupyterLab + Notebook), DBeaver Community Edition, and a blank
    local PostgreSQL instance that is pre-registered as a connection in DBeaver.

.DESCRIPTION
    Everything the lab owns lives under one folder (default: %USERPROFILE%\DataTrainingLab):

        DataTrainingLab\
            venv\            Isolated Python environment with JupyterLab, jupysql, pandas, psycopg2
            pgsql\           PostgreSQL binaries (only if no existing Postgres install was found)
            pgdata\          The lab's own, blank Postgres cluster (port 5433 by default)
            notebooks\       Starter notebooks (copied from .\notebooks next to this script)
            logs\            Postgres server log
            lab-config.json  Connection details used by the launcher and the notebooks
            Start-Lab.ps1    Starts Postgres (if needed) and opens JupyterLab
            Stop-Lab.ps1     Stops the lab's Postgres instance

    The script is idempotent: run it again and it skips anything already in place.
    It never touches an existing Postgres server or an existing Jupyter install; the lab
    runs its own cluster on its own port and its own Python environment.

    No administrator rights are needed unless winget has to install DBeaver or Python
    machine-wide (winget will prompt for elevation if so).

.PARAMETER LabRoot
    Folder for everything the lab creates. If omitted, the script asks where to put it,
    suggesting the existing lab's folder or %USERPROFILE%\DataTrainingLab.

.PARAMETER AcceptDefaults
    Don't prompt for the lab folder; use the suggested location (for unattended runs).

.PARAMETER PgPort
    Port for the lab's Postgres instance. Default 5433 (so it never collides with a
    standard Postgres on 5432).

.PARAMETER PgVersion
    EDB binaries version to download when no Postgres binaries exist locally. Default 17.6-1.

.PARAMETER PgBinariesUrl
    Override the full download URL for the Postgres binaries zip.

.PARAMETER PracticeDb
    Name of the empty database created for practice. Default: practice

.PARAMETER AutoStart
    Register a per-user scheduled task that starts the lab's Postgres at logon.

.PARAMETER NoShortcut
    Don't create the "Data Training Lab" Start Menu shortcut.

.PARAMETER SkipJupyter / SkipDBeaver / SkipPostgres
    Skip a component.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\Setup-DataTrainingLab.ps1

.EXAMPLE
    .\Setup-DataTrainingLab.ps1 -LabRoot 'D:\Training\DataLab' -PgPort 5440 -AutoStart
#>
[CmdletBinding()]
param(
    [string]$LabRoot = '',
    [switch]$AcceptDefaults,
    [int]$PgPort = 5433,
    [string]$PgVersion = '17.6-1',
    [string]$PgBinariesUrl = '',
    [string]$PracticeDb = 'practice',
    [switch]$AutoStart,
    [switch]$NoShortcut,
    [switch]$SkipJupyter,
    [switch]$SkipDBeaver,
    [switch]$SkipPostgres
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest is ~10x faster without the progress bar
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$PgUser = 'postgres'
$DBeaverConnectionId = 'postgres-jdbc-datatraininglab'
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false
$Summary = New-Object System.Collections.Generic.List[string]

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
function Write-Step([string]$Text) { Write-Host ""; Write-Host "==> $Text" -ForegroundColor Cyan }
function Write-Ok([string]$Text)   { Write-Host "    [ok] $Text" -ForegroundColor Green }
function Write-Info([string]$Text) { Write-Host "    $Text" -ForegroundColor Gray }
function Write-Warn2([string]$Text){ Write-Host "    [!] $Text" -ForegroundColor Yellow }

function Update-SessionPath {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user    = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = (@($machine, $user) | Where-Object { $_ }) -join ';'
}

# Runs a native exe without letting stderr chatter (pip warnings, etc.) become terminating errors.
function Invoke-Native {
    param([Parameter(Mandatory)][string]$File, [string[]]$ArgList = @(), [switch]$AllowFail, [switch]$Quiet)
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($Quiet) { & $File @ArgList *> $null } else { & $File @ArgList | Out-Host }
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $old }
    if (-not $AllowFail -and $code -ne 0) { throw "'$File $($ArgList -join ' ')' failed with exit code $code" }
    return $code
}

# Captures stdout of a native exe (stderr discarded). Returns $null on failure.
function Get-NativeOutput {
    param([Parameter(Mandatory)][string]$File, [string[]]$ArgList = @())
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = & $File @ArgList 2>$null
        if ($LASTEXITCODE -ne 0) { return $null }
        return (($out | Out-String).Trim())
    } catch { return $null } finally { $ErrorActionPreference = $old }
}

# Starts a process and waits for *that process only*. Needed for pg_ctl: piping its output
# makes PowerShell wait for the postgres server it spawns, which never exits.
function Start-AndWait {
    param([string]$File, [string]$Arguments)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $File
    $psi.Arguments = $Arguments
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    $p.WaitForExit()
    return $p.ExitCode
}

function Test-Winget { return [bool](Get-Command winget -ErrorAction SilentlyContinue) }

function Install-WingetPackage {
    param([string]$Id, [string]$Override = '')
    if (-not (Test-Winget)) { throw "winget is not available. Install 'App Installer' from the Microsoft Store, or install this component manually." }
    $wingetArgs = @('install', '--id', $Id, '-e', '--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity')
    if ($Override) { $wingetArgs += @('--override', $Override) }
    Write-Info "winget install $Id ..."
    # winget returns non-zero for "already installed / no upgrade"; callers re-detect afterwards.
    [void](Invoke-Native -File 'winget' -ArgList $wingetArgs -AllowFail)
    Update-SessionPath
}

function New-RandomPassword([int]$Length = 20) {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'.ToCharArray()
    $bytes = New-Object byte[] $Length
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

function Write-TextFile([string]$Path, [string]$Content) {
    [System.IO.File]::WriteAllText($Path, $Content, $Utf8NoBom)
}

# ---------------------------------------------------------------------------
# Choose the lab folder
# ---------------------------------------------------------------------------
function Resolve-LabPath([string]$Path) {
    $p = [Environment]::ExpandEnvironmentVariables($Path.Trim().Trim('"').Trim("'"))
    if ($p -eq '~' -or $p.StartsWith('~\') -or $p.StartsWith('~/')) { $p = $env:USERPROFILE + $p.Substring(1) }
    if (-not [System.IO.Path]::IsPathRooted($p)) { $p = Join-Path (Get-Location).Path $p }
    return [System.IO.Path]::GetFullPath($p).TrimEnd('\')
}

function Read-LabRoot([string]$Suggested) {
    Write-Host ""
    Write-Host "Where should the Data Training Lab be created?" -ForegroundColor Cyan
    Write-Host "  It holds the Python environment, the Postgres data, the notebooks and the launcher (~1.5 GB)." -ForegroundColor Gray
    while ($true) {
        $answer = Read-Host "  Folder [press Enter for $Suggested]"
        if ([string]::IsNullOrWhiteSpace($answer)) { $answer = $Suggested }
        try { $path = Resolve-LabPath $answer } catch { Write-Warn2 "That doesn't look like a valid path: $($_.Exception.Message)"; continue }

        $drive = [System.IO.Path]::GetPathRoot($path)
        if (-not (Test-Path $drive)) { Write-Warn2 "Drive $drive doesn't exist."; continue }
        if ($path -match '\\OneDrive( - [^\\]+)?(\\|$)') {
            Write-Warn2 "That folder is synced by OneDrive. Syncing a live Postgres data folder can corrupt it."
            if ((Read-Host "  Use it anyway? (y/N)") -notmatch '^(y|yes)$') { continue }
        }
        $isLab = Test-Path (Join-Path $path 'lab-config.json')
        $hasOtherFiles = (Test-Path $path) -and -not $isLab -and @(Get-ChildItem $path -Force -ErrorAction SilentlyContinue).Count -gt 0
        if ($hasOtherFiles) {
            $sub = Join-Path $path 'DataTrainingLab'
            Write-Warn2 "$path already has other files in it."
            $choice = Read-Host "  [S]ubfolder $sub (default), [U]se $path as is, or [C]hoose again"
            if ($choice -match '^(c|choose)') { continue }
            if ($choice -notmatch '^(u|use)') { $path = $sub }
        }
        if ($isLab) { Write-Info "Found an existing lab there; it will be updated, not replaced." }
        Write-Host "  Lab folder: $path" -ForegroundColor Green
        return $path
    }
}

# Suggest the lab from a previous run (remembered in a user environment variable), else the default.
$rememberedLab = [Environment]::GetEnvironmentVariable('DATA_TRAINING_LAB', 'User')
$suggestedRoot = if ($rememberedLab -and (Test-Path (Join-Path $rememberedLab 'lab-config.json'))) { $rememberedLab } else { Join-Path $env:USERPROFILE 'DataTrainingLab' }

if ($LabRoot) {
    $LabRoot = Resolve-LabPath $LabRoot
} elseif ($AcceptDefaults -or -not [Environment]::UserInteractive) {
    $LabRoot = $suggestedRoot
} else {
    $LabRoot = Read-LabRoot $suggestedRoot
}
if ($rememberedLab -and $rememberedLab -ne $LabRoot -and (Test-Path (Join-Path $rememberedLab 'lab-config.json'))) {
    Write-Warn2 "A lab already exists at $rememberedLab. This creates a second, separate lab;"
    Write-Warn2 "the Start Menu shortcut and DBeaver connection will point to the new one."
    # Two labs can't share a Postgres port; give the new one the next port unless one was chosen explicitly.
    $otherCfg = Get-Content (Join-Path $rememberedLab 'lab-config.json') -Raw | ConvertFrom-Json
    if (-not $PSBoundParameters.ContainsKey('PgPort') -and $otherCfg.pgPort -and [int]$otherCfg.pgPort -eq $PgPort) {
        $PgPort = [int]$otherCfg.pgPort + 1
        Write-Info "Using port $PgPort for the new lab's Postgres (the other lab uses $($otherCfg.pgPort))."
    }
}

# ---------------------------------------------------------------------------
# Lab folder + config
# ---------------------------------------------------------------------------
Write-Step "Preparing lab folder: $LabRoot"
foreach ($d in @($LabRoot, (Join-Path $LabRoot 'notebooks'), (Join-Path $LabRoot 'logs'))) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null }
}
$ConfigPath = Join-Path $LabRoot 'lab-config.json'
$Config = $null
if (Test-Path $ConfigPath) {
    $Config = Get-Content $ConfigPath -Raw | ConvertFrom-Json
    Write-Ok "Found existing lab-config.json (re-using its password and settings)"
}
$PgPassword = if ($Config -and $Config.pgPassword) { $Config.pgPassword } else { New-RandomPassword }
if ($Config -and $Config.pgPort) { $PgPort = [int]$Config.pgPort }

# ---------------------------------------------------------------------------
# 1. Jupyter
# ---------------------------------------------------------------------------
function Get-PythonExe {
    $probe = 'import sys; print(sys.executable if sys.version_info >= (3, 9) else "")'
    if (Get-Command py -ErrorAction SilentlyContinue) {
        $p = Get-NativeOutput -File 'py' -ArgList @('-3', '-c', $probe)
        if ($p) { return $p }
    }
    foreach ($name in @('python', 'python3')) {
        $cmd = Get-Command $name -ErrorAction SilentlyContinue
        # Skip the Microsoft Store "python.exe" stub that just opens the Store.
        if ($cmd -and $cmd.Source -notmatch '\\WindowsApps\\') {
            $p = Get-NativeOutput -File $cmd.Source -ArgList @('-c', $probe)
            if ($p) { return $p }
        }
    }
    $found = Get-ChildItem "$env:LOCALAPPDATA\Programs\Python\Python3*\python.exe", "$env:ProgramFiles\Python3*\python.exe" -ErrorAction SilentlyContinue |
             Sort-Object FullName -Descending | Select-Object -First 1
    if ($found) { return $found.FullName }
    return $null
}

$VenvDir = Join-Path $LabRoot 'venv'
$VenvPy  = Join-Path $VenvDir 'Scripts\python.exe'

if (-not $SkipJupyter) {
    Write-Step "Jupyter"
    $existingJupyter = Get-Command jupyter -ErrorAction SilentlyContinue
    if ($existingJupyter) {
        Write-Info "A Jupyter install already exists at $($existingJupyter.Source)."
        Write-Info "The lab still uses its own isolated environment so your existing setup is left untouched."
    }

    # "Installed" means every package the notebooks need actually imports, not just that jupyter-lab.exe exists.
    $importProbe = 'import jupyterlab, ipykernel, sql, sqlalchemy, psycopg2, pandas, matplotlib'
    $venvHealthy = (Test-Path $VenvPy) -and ($null -ne (Get-NativeOutput -File $VenvPy -ArgList @('-c', "$importProbe; print('ok')")))

    if ($venvHealthy) {
        Write-Ok "Lab Jupyter environment already installed"
    } else {
        $python = Get-PythonExe
        if (-not $python) {
            Write-Info "Python 3.9+ not found - installing Python 3.12 with winget"
            Install-WingetPackage -Id 'Python.Python.3.12' -Override '/quiet InstallAllUsers=0 PrependPath=1 Include_launcher=1'
            $python = Get-PythonExe
            if (-not $python) { throw "Python install did not complete. Install Python 3.12 from python.org, then re-run this script." }
        }
        Write-Ok "Using Python: $python"

        if (-not (Test-Path $VenvPy)) {
            Write-Info "Creating virtual environment..."
            [void](Invoke-Native -File $python -ArgList @('-m', 'venv', $VenvDir))
        }
        Write-Info "Installing JupyterLab, Notebook, jupysql, pandas, SQLAlchemy, psycopg2 (a few minutes)..."
        [void](Invoke-Native -File $VenvPy -ArgList @('-m', 'pip', 'install', '--upgrade', 'pip', '-q', '--disable-pip-version-check'))
        [void](Invoke-Native -File $VenvPy -ArgList @('-m', 'pip', 'install', '-q', '--disable-pip-version-check',
            'jupyterlab', 'notebook', 'ipykernel', 'jupysql', 'sqlalchemy', 'psycopg2-binary', 'pandas', 'matplotlib'))
        if ($null -eq (Get-NativeOutput -File $VenvPy -ArgList @('-c', "$importProbe; print('ok')"))) {
            throw "Packages installed but failed to import. Run '$VenvPy -c `"$importProbe`"' to see the error."
        }
        Write-Ok "Jupyter environment ready"
    }

    # Register a uniquely named kernel that points at the lab's Python. A generic "python3" kernel can be
    # served by some other Python (e.g. when the notebooks are opened from another Jupyter or Anaconda),
    # which then lacks psycopg2/jupysql. The starter notebooks ask for this kernel by name.
    [void](Invoke-Native -File $VenvPy -Quiet -ArgList @('-m', 'ipykernel', 'install', '--user',
        '--name', 'datatraininglab', '--display-name', 'Data Training Lab (Python)'))
    Write-Ok "Registered Jupyter kernel 'Data Training Lab (Python)'"
    $Summary.Add("Jupyter     : $VenvDir (JupyterLab + jupysql)")

    # Starter notebooks (never overwrite the trainee's work)
    $srcNotebooks = Join-Path $PSScriptRoot 'notebooks'
    if (Test-Path $srcNotebooks) {
        $copied = 0
        Get-ChildItem $srcNotebooks -Filter *.ipynb | ForEach-Object {
            $dest = Join-Path (Join-Path $LabRoot 'notebooks') $_.Name
            if (-not (Test-Path $dest)) { Copy-Item $_.FullName $dest; $copied++ }
            else {
                # Earlier copies asked for the generic "python3" kernel; point them at the lab kernel.
                # Text edit of the kernelspec block only, so the trainee's cells and outputs are untouched.
                $text = [System.IO.File]::ReadAllText($dest)
                $pattern = '"kernelspec"\s*:\s*\{[^{}]*"name"\s*:\s*"python3"[^{}]*\}'
                if ($text -match $pattern) {
                    $fixed = [regex]::Replace($text, $pattern,
                        '"kernelspec": {"display_name": "Data Training Lab (Python)", "language": "python", "name": "datatraininglab"}')
                    Write-TextFile $dest $fixed
                    Write-Info "Switched $($_.Name) to the 'Data Training Lab (Python)' kernel"
                }
            }
        }
        Write-Ok "Starter notebooks: $copied copied (existing ones kept)"
    } else {
        Write-Warn2 "No .\notebooks folder next to the script - skipping starter notebooks"
    }
}

# ---------------------------------------------------------------------------
# 2. PostgreSQL (the lab's own blank cluster)
# ---------------------------------------------------------------------------
function Find-PgBin {
    $local = Join-Path $LabRoot 'pgsql\bin'
    if (Test-Path (Join-Path $local 'initdb.exe')) { return $local }
    $cmd = Get-Command initdb -ErrorAction SilentlyContinue
    if ($cmd) { return (Split-Path $cmd.Source) }
    $installs = Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin\initdb.exe" -ErrorAction SilentlyContinue |
        Sort-Object { $n = 0; [void][int]::TryParse(($_.Directory.Parent.Name -replace '\..*$', ''), [ref]$n); $n } -Descending
    if ($installs) { return (Split-Path ($installs | Select-Object -First 1).FullName) }
    return $null
}

function Install-VCRuntimeIfMissing {
    if ((Test-Path "$env:windir\System32\vcruntime140.dll") -and (Test-Path "$env:windir\System32\msvcp140.dll")) { return }
    Write-Info "Installing Microsoft Visual C++ runtime (required by Postgres binaries)"
    Install-WingetPackage -Id 'Microsoft.VCRedist.2015+.x64'
}

function Install-PgBinaries {
    $url = if ($PgBinariesUrl) { $PgBinariesUrl } else { "https://get.enterprisedb.com/postgresql/postgresql-$PgVersion-windows-x64-binaries.zip" }
    $zip = Join-Path $env:TEMP "datatraininglab-pg-$PgVersion.zip"
    $tmp = Join-Path $env:TEMP "datatraininglab-pg-extract"
    try {
        Write-Info "Downloading Postgres binaries (~300 MB): $url"
        Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
        if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
        Write-Info "Extracting..."
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $tmp)
        $pgsql = Join-Path $tmp 'pgsql'
        if (-not (Test-Path (Join-Path $pgsql 'bin\initdb.exe'))) { throw "Unexpected zip layout (no pgsql\bin\initdb.exe)" }
        Move-Item $pgsql (Join-Path $LabRoot 'pgsql')
        return $true
    } catch {
        Write-Warn2 "Binary download failed: $($_.Exception.Message)"
        return $false
    } finally {
        Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
}

$PgData = Join-Path $LabRoot 'pgdata'
$PgLog  = Join-Path $LabRoot 'logs\postgres.log'
$PgBin  = $null

if (-not $SkipPostgres) {
    Write-Step "PostgreSQL (lab instance on port $PgPort)"
    $PgBin = Find-PgBin
    if ($PgBin) {
        Write-Ok "Using Postgres binaries in $PgBin"
    } else {
        Install-VCRuntimeIfMissing
        if (-not (Install-PgBinaries)) {
            Write-Info "Falling back to the winget PostgreSQL 17 installer"
            $installerPw = New-RandomPassword
            Install-WingetPackage -Id 'PostgreSQL.PostgreSQL.17' -Override "--mode unattended --unattendedmodeui none --superpassword $installerPw --serverport 5432 --disable-components stackbuilder"
            Write-Warn2 "The EDB installer also created its own 'postgresql-x64-17' service on port 5432."
            Write-Warn2 "The lab does not use it; you can set it to Manual in services.msc if you like."
        }
        $PgBin = Find-PgBin
        if (-not $PgBin) { throw "Could not obtain PostgreSQL binaries. Download the Windows binaries zip from enterprisedb.com and pass -PgBinariesUrl, or install PostgreSQL and re-run." }
        Write-Ok "Postgres binaries ready in $PgBin"
    }

    $initdb = Join-Path $PgBin 'initdb.exe'
    $pgctl  = Join-Path $PgBin 'pg_ctl.exe'
    $psql   = Join-Path $PgBin 'psql.exe'

    if (Test-Path (Join-Path $PgData 'PG_VERSION')) {
        Write-Ok "Lab cluster already initialised at $PgData"
    } else {
        Write-Info "Initialising a blank cluster at $PgData"
        $pwFile = Join-Path $env:TEMP ("pgpw-" + [guid]::NewGuid().ToString('N') + '.txt')
        [System.IO.File]::WriteAllText($pwFile, $PgPassword, [System.Text.Encoding]::ASCII)
        try {
            [void](Invoke-Native -File $initdb -ArgList @('-D', $PgData, '-U', $PgUser, '--pwfile', $pwFile,
                '--auth', 'scram-sha-256', '-E', 'UTF8', '--no-locale'))
        } finally { Remove-Item $pwFile -Force -ErrorAction SilentlyContinue }

        # Local-only, on the lab's own port.
        $conf = Join-Path $PgData 'postgresql.conf'
        Add-Content -Path $conf -Encoding ASCII -Value @(
            '',
            '# --- Data Training Lab ---',
            "port = $PgPort",
            "listen_addresses = 'localhost'",
            "log_statement = 'ddl'"
        )
        Write-Ok "Cluster initialised (superuser '$PgUser', localhost only)"
    }

    $status = Start-AndWait -File $pgctl -Arguments "status -D `"$PgData`""
    if ($status -eq 0) {
        Write-Ok "Postgres is already running"
    } else {
        Write-Info "Starting Postgres..."
        $rc = Start-AndWait -File $pgctl -Arguments "start -w -t 60 -D `"$PgData`" -l `"$PgLog`""
        if ($rc -ne 0) { throw "Postgres failed to start. See $PgLog" }
        Write-Ok "Postgres running on localhost:$PgPort"
    }

    # Create the empty practice database
    $env:PGPASSWORD = $PgPassword
    $exists = Get-NativeOutput -File $psql -ArgList @('-h', 'localhost', '-p', "$PgPort", '-U', $PgUser, '-d', 'postgres', '-tAc',
        "SELECT 1 FROM pg_database WHERE datname = '$PracticeDb'")
    if ($exists -eq '1') {
        Write-Ok "Database '$PracticeDb' exists"
    } else {
        [void](Invoke-Native -File $psql -ArgList @('-h', 'localhost', '-p', "$PgPort", '-U', $PgUser, '-d', 'postgres', '-q', '-c',
            "CREATE DATABASE $PracticeDb"))
        Write-Ok "Created empty database '$PracticeDb'"
    }
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue

    # pgpass so psql (and DBeaver's "use pgpass" option) work without typing the password
    $pgpassDir = Join-Path $env:APPDATA 'postgresql'
    $pgpass = Join-Path $pgpassDir 'pgpass.conf'
    if (-not (Test-Path $pgpassDir)) { New-Item -ItemType Directory -Path $pgpassDir | Out-Null }
    $line = "localhost:${PgPort}:*:${PgUser}:$PgPassword"
    $current = if (Test-Path $pgpass) { Get-Content $pgpass } else { @() }
    if ($current -notcontains $line) {
        $kept = @($current | Where-Object { $_ -notlike "localhost:${PgPort}:*" })
        Set-Content -Path $pgpass -Value (@($kept) + $line) -Encoding ASCII
    }

    if ($AutoStart) {
        $taskName = 'DataTrainingLab Postgres'
        $action  = New-ScheduledTaskAction -Execute $pgctl -Argument "start -D `"$PgData`" -l `"$PgLog`""
        $trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
        $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero)
        Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
        Write-Ok "Scheduled task '$taskName' will start Postgres at logon"
    }

    $Summary.Add("Postgres    : localhost:$PgPort  user=$PgUser  db=$PracticeDb  (data: $PgData)")
}

# ---------------------------------------------------------------------------
# 3. DBeaver Community Edition + pre-configured connection
# ---------------------------------------------------------------------------
function Find-DBeaver {
    $candidates = @(
        "$env:ProgramFiles\DBeaver\dbeaver.exe",
        "$env:LOCALAPPDATA\DBeaver\dbeaver.exe",
        "$env:LOCALAPPDATA\Programs\DBeaver\dbeaver.exe",
        "${env:ProgramFiles(x86)}\DBeaver\dbeaver.exe"
    )
    foreach ($c in $candidates) { if ($c -and (Test-Path $c)) { return $c } }
    $keys = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
            'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
            'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
    $entry = Get-ItemProperty $keys -ErrorAction SilentlyContinue |
             Where-Object { $_.DisplayName -like 'DBeaver*' -and $_.InstallLocation } | Select-Object -First 1
    if ($entry) {
        $exe = Join-Path $entry.InstallLocation 'dbeaver.exe'
        if (Test-Path $exe) { return $exe }
    }
    return $null
}

# DBeaver CE stores saved credentials in credentials-config.json, AES-128-CBC encrypted with a
# fixed key published in DBeaver's own source (it is obfuscation, not security - see README).
# File layout: 16-byte IV followed by the ciphertext of a JSON document.
$DBeaverKey = [byte[]](0xba, 0xbb, 0x4a, 0x9f, 0x77, 0x4a, 0xb8, 0x53, 0xc9, 0x6c, 0x2d, 0x65, 0x3d, 0xfe, 0x54, 0x4a)

function ConvertFrom-DBeaverCredentials([byte[]]$Bytes) {
    $aes = [System.Security.Cryptography.Aes]::Create()
    $aes.Key = $DBeaverKey; $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'
    $aes.IV = $Bytes[0..15]
    $plain = $aes.CreateDecryptor().TransformFinalBlock($Bytes, 16, $Bytes.Length - 16)
    return [System.Text.Encoding]::UTF8.GetString($plain)
}

function ConvertTo-DBeaverCredentials([string]$Json) {
    $aes = [System.Security.Cryptography.Aes]::Create()
    $aes.Key = $DBeaverKey; $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'
    $aes.GenerateIV()
    $plain = [System.Text.Encoding]::UTF8.GetBytes($Json)
    $cipher = $aes.CreateEncryptor().TransformFinalBlock($plain, 0, $plain.Length)
    return [byte[]]($aes.IV + $cipher)
}

function Set-DBeaverConnection {
    $dir = Join-Path $env:APPDATA 'DBeaverData\workspace6\General\.dbeaver'
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

    # --- data-sources.json (merge, keep every other connection) ---
    $dsPath = Join-Path $dir 'data-sources.json'
    if (Test-Path $dsPath) {
        Copy-Item $dsPath "$dsPath.bak" -Force
        $ds = Get-Content $dsPath -Raw | ConvertFrom-Json
    } else {
        $ds = [pscustomobject]@{ folders = [pscustomobject]@{}; connections = [pscustomobject]@{} }
    }
    if (-not ($ds.PSObject.Properties.Name -contains 'folders'))     { $ds | Add-Member -NotePropertyName folders -NotePropertyValue ([pscustomobject]@{}) }
    if (-not ($ds.PSObject.Properties.Name -contains 'connections')) { $ds | Add-Member -NotePropertyName connections -NotePropertyValue ([pscustomobject]@{}) }
    $ds.folders | Add-Member -NotePropertyName 'Training Lab' -NotePropertyValue ([pscustomobject]@{}) -Force

    $connection = [ordered]@{
        provider        = 'postgresql'
        driver          = 'postgres-jdbc'
        name            = 'Training Lab - Local Postgres'
        folder          = 'Training Lab'
        'save-password' = $true
        configuration   = [ordered]@{
            host                  = 'localhost'
            port                  = "$PgPort"
            database              = $PracticeDb
            url                   = "jdbc:postgresql://localhost:$PgPort/$PracticeDb"
            configurationType     = 'MANUAL'
            type                  = 'dev'
            'auth-model'          = 'native'
            'provider-properties' = [ordered]@{ '@dbeaver-show-non-default-db@' = 'true' }
        }
    }
    $ds.connections | Add-Member -NotePropertyName $DBeaverConnectionId -NotePropertyValue ([pscustomobject]$connection) -Force
    Write-TextFile $dsPath ($ds | ConvertTo-Json -Depth 30)

    # --- credentials-config.json (merge, keep every other credential) ---
    $credPath = Join-Path $dir 'credentials-config.json'
    $creds = [pscustomobject]@{}
    if (Test-Path $credPath) {
        try {
            Copy-Item $credPath "$credPath.bak" -Force
            $creds = (ConvertFrom-DBeaverCredentials ([System.IO.File]::ReadAllBytes($credPath))) | ConvertFrom-Json
        } catch {
            Write-Warn2 "Could not read existing DBeaver credentials (master password set?). Leaving them untouched;"
            Write-Warn2 "DBeaver will ask for the password on first connect: $PgPassword"
            return
        }
    }
    $entry = [pscustomobject]@{ '#connection' = [pscustomobject]@{ user = $PgUser; password = $PgPassword } }
    $creds | Add-Member -NotePropertyName $DBeaverConnectionId -NotePropertyValue $entry -Force
    [System.IO.File]::WriteAllBytes($credPath, (ConvertTo-DBeaverCredentials ($creds | ConvertTo-Json -Depth 10 -Compress)))
}

if (-not $SkipDBeaver) {
    Write-Step "DBeaver Community Edition"
    $dbeaver = Find-DBeaver
    if ($dbeaver) {
        Write-Ok "Already installed: $dbeaver"
    } else {
        Install-WingetPackage -Id 'DBeaver.DBeaver.Community'
        $dbeaver = Find-DBeaver
        if (-not $dbeaver) {
            Write-Info "winget did not install DBeaver; trying the official installer"
            $setup = Join-Path $env:TEMP 'dbeaver-ce-setup.exe'
            Invoke-WebRequest -Uri 'https://dbeaver.io/files/dbeaver-ce-latest-x86_64-setup.exe' -OutFile $setup -UseBasicParsing
            Start-Process -FilePath $setup -ArgumentList '/S' -Wait
            Remove-Item $setup -Force -ErrorAction SilentlyContinue
            $dbeaver = Find-DBeaver
        }
        if ($dbeaver) { Write-Ok "Installed: $dbeaver" } else { Write-Warn2 "DBeaver install could not be confirmed - install it from dbeaver.io, then re-run." }
    }

    if (-not $SkipPostgres) {
        # DBeaver rewrites its config on exit, so it must be closed while we edit it.
        $running = Get-Process -Name dbeaver -ErrorAction SilentlyContinue
        if ($running) {
            Write-Warn2 "DBeaver is running. Close it so the lab connection can be added."
            Read-Host "    Press Enter once DBeaver is closed" | Out-Null
        }
        if (Get-Process -Name dbeaver -ErrorAction SilentlyContinue) {
            Write-Warn2 "DBeaver is still open - skipping connection setup. Re-run the script later."
        } else {
            Set-DBeaverConnection
            Write-Ok "Added connection 'Training Lab - Local Postgres' (folder: Training Lab)"
            Write-Info "On first connect DBeaver offers to download the PostgreSQL JDBC driver - click Download."
        }
    }
    if ($dbeaver) { $Summary.Add("DBeaver     : $dbeaver") }
}

# ---------------------------------------------------------------------------
# 4. Config, launchers, shortcut
# ---------------------------------------------------------------------------
Write-Step "Writing launcher scripts"
$cfgOut = [ordered]@{
    labRoot    = $LabRoot
    pgBin      = $PgBin
    pgData     = $PgData
    pgLog      = $PgLog
    pgPort     = $PgPort
    pgUser     = $PgUser
    pgPassword = $PgPassword
    database   = $PracticeDb
    venv       = $VenvDir
    notebooks  = (Join-Path $LabRoot 'notebooks')
}
if ($Config -and $Config.pgBin -and -not $PgBin) { $cfgOut.pgBin = $Config.pgBin }
Write-TextFile $ConfigPath ($cfgOut | ConvertTo-Json)
# Remember where the lab lives: re-runs suggest it, and notebooks use it to find lab-config.json.
[Environment]::SetEnvironmentVariable('DATA_TRAINING_LAB', $LabRoot, 'User')
$env:DATA_TRAINING_LAB = $LabRoot

$startLab = @'
# Starts the lab's Postgres (if needed) and opens JupyterLab in your browser.
$ErrorActionPreference = 'Stop'
$cfg = Get-Content (Join-Path $PSScriptRoot 'lab-config.json') -Raw | ConvertFrom-Json

function Start-AndWait([string]$File, [string]$Arguments) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $File; $psi.Arguments = $Arguments
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi); $p.WaitForExit(); return $p.ExitCode
}

if ($cfg.pgBin) {
    $pgctl = Join-Path $cfg.pgBin 'pg_ctl.exe'
    if ((Start-AndWait $pgctl "status -D `"$($cfg.pgData)`"") -ne 0) {
        Write-Host "Starting Postgres on port $($cfg.pgPort)..." -ForegroundColor Cyan
        if ((Start-AndWait $pgctl "start -w -t 60 -D `"$($cfg.pgData)`" -l `"$($cfg.pgLog)`"") -ne 0) {
            throw "Postgres failed to start. See $($cfg.pgLog)"
        }
    }
    Write-Host "Postgres: localhost:$($cfg.pgPort)  database=$($cfg.database)" -ForegroundColor Green
}

$env:DATA_TRAINING_LAB = $PSScriptRoot
$env:PGHOST = 'localhost'; $env:PGPORT = "$($cfg.pgPort)"; $env:PGUSER = $cfg.pgUser
$env:PGPASSWORD = $cfg.pgPassword; $env:PGDATABASE = $cfg.database
$env:LAB_DATABASE_URL = "postgresql+psycopg2://$($cfg.pgUser):$($cfg.pgPassword)@localhost:$($cfg.pgPort)/$($cfg.database)"

$jlab = Join-Path $cfg.venv 'Scripts\jupyter-lab.exe'
if (-not (Test-Path $jlab)) { throw "JupyterLab not found at $jlab - re-run Setup-DataTrainingLab.ps1" }
Write-Host "Opening JupyterLab (close this window or press Ctrl+C to stop it)..." -ForegroundColor Cyan
& $jlab --notebook-dir "$($cfg.notebooks)" --MappingKernelManager.default_kernel_name=datatraininglab
'@

$stopLab = @'
# Stops the lab's Postgres instance.
$cfg = Get-Content (Join-Path $PSScriptRoot 'lab-config.json') -Raw | ConvertFrom-Json
& (Join-Path $cfg.pgBin 'pg_ctl.exe') stop -D "$($cfg.pgData)" -m fast
'@

Write-TextFile (Join-Path $LabRoot 'Start-Lab.ps1') $startLab
Write-TextFile (Join-Path $LabRoot 'Stop-Lab.ps1') $stopLab
Write-Ok "Start-Lab.ps1 and Stop-Lab.ps1 written to $LabRoot"

if (-not $NoShortcut) {
    try {
        $programs = [Environment]::GetFolderPath('Programs')
        $lnk = Join-Path $programs 'Data Training Lab.lnk'
        $shell = New-Object -ComObject WScript.Shell
        $sc = $shell.CreateShortcut($lnk)
        $sc.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $LabRoot 'Start-Lab.ps1')`""
        $sc.WorkingDirectory = $LabRoot
        $sc.Description = 'Start Postgres and open JupyterLab'
        $sc.Save()
        Write-Ok "Start Menu shortcut: 'Data Training Lab'"
    } catch { Write-Warn2 "Could not create Start Menu shortcut: $($_.Exception.Message)" }
}

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
Write-Host ""
Write-Host "Data Training Lab is ready." -ForegroundColor Green
$Summary | ForEach-Object { Write-Host "  $_" }
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. Start the lab:   Start Menu > 'Data Training Lab'   (or run $LabRoot\Start-Lab.ps1)"
Write-Host "  2. Open DBeaver -> 'Training Lab - Local Postgres' -> Connect (accept the driver download)"
Write-Host "  3. Load the browser extension: chrome://extensions or edge://extensions -> Developer mode -> Load unpacked"
Write-Host "     -> pick the 'extension' folder from this package"
Write-Host "  4. Open 00_welcome_and_connect.ipynb in JupyterLab and click the 'DE Coach' button"
Write-Host ""
Write-Host "Connection details are in $ConfigPath" -ForegroundColor Gray

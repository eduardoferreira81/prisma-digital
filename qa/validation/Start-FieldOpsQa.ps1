# Run only from the disposable Windows account. No process is killed or moved.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^S-1-5-21-(\d+-){3}\d+$')][string] $DisposableSid,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{64}$')][string] $ExeSha256,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{64}$')][string] $AsarSha256,
    [switch] $Launch
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This gate must run in disposable Windows.' }
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if ($identity.User.Value -ne $DisposableSid -or $identity.Name.Split('\')[-1] -notmatch '^PrismaQA[-_][a-zA-Z0-9_-]{1,11}$') {
    throw 'The active account must be the dedicated PrismaQA account with the recorded SID.'
}

function Assert-OrdinaryPath([string] $Path, [string] $Root, [switch] $MayBeMissing) {
    $full = [IO.Path]::GetFullPath($Path)
    $base = [IO.Path]::GetFullPath($Root).TrimEnd('\')
    if ($base -notmatch '^[A-Za-z]:\\' -or
        ($full -ne $base -and -not $full.StartsWith($base+'\',[StringComparison]::OrdinalIgnoreCase))) {
        throw 'Path is outside the expected local account folder.'
    }
    $part = $full
    while ($true) {
        if (Test-Path -LiteralPath $part) {
            $node = Get-Item -Force -LiteralPath $part
            if ($node.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse points are not permitted in QA paths.' }
        } elseif (-not $MayBeMissing -or $part -eq $base) {
            throw 'The expected QA path does not exist.'
        }
        if ($part -eq $base) { break }
        $part = [IO.Path]::GetDirectoryName($part)
    }
}

$local = [Environment]::GetFolderPath('LocalApplicationData')
$roaming = [Environment]::GetFolderPath('ApplicationData')
if (-not $local -or -not $roaming) { throw 'Windows could not resolve the account folders.' }
$version = '0.4.1'
$product = 'Prisma FieldOps 0.4.1 QA'
$profileLabel = 'Prisma FieldOps 0.4.1 QA - First Release Validation'
$profile = Join-Path $roaming $profileLabel
$appFolder = Join-Path $local ('Programs\'+$product+'\app')
$exe = Join-Path $appFolder ($product+'.exe')
$asar = Join-Path $appFolder 'resources\app.asar'
foreach ($file in @($exe,$asar)) { Assert-OrdinaryPath $file $local }
foreach ($dir in @($profile,(Join-Path $profile 'session'),(Join-Path $profile 'workspaces\live'),(Join-Path $profile 'workspaces\demo'))) {
    Assert-OrdinaryPath $dir $roaming -MayBeMissing
}
$metadata = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
if ($metadata.ProductName -ne $product -or $metadata.FileVersion -notmatch '^0\.4\.1(?:\.0)?$') {
    throw 'Unexpected PE product name or version.'
}
$exeHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $exe).Hash
$asarHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $asar).Hash
if ($exeHash -ne $ExeSha256 -or $asarHash -ne $AsarSha256) { throw 'Candidate digest does not match independent evidence.' }

$session = (Get-Process -Id $PID).SessionId
$processFilter = "Name='$product.exe' AND SessionId=$session"
$running = @(Get-CimInstance Win32_Process -Filter $processFilter)
if ($running.Count -ne 0) {
    throw 'Close the matching FieldOps process in this disposable session and repeat. The gate never terminates processes.'
}

$result = [ordered]@{
    candidate = $product
    fileVersion = $metadata.FileVersion
    executable = '%LOCALAPPDATA%\Programs\'+$product+'\app\'+$product+'.exe'
    expectedProfile = '%APPDATA%\'+$profileLabel
    exeSha256 = $exeHash.ToLowerInvariant()
    asarSha256 = $asarHash.ToLowerInvariant()
    executableStarted = $false
    runtimeProfileDirectoriesObserved = $false
    sessionId = $session
    matchingProcesses = @()
}
if ($Launch) {
    $launched = Start-Process -FilePath $exe -WorkingDirectory $appFolder -PassThru
    $deadline = [DateTime]::UtcNow.AddSeconds(25)
    do {
        Start-Sleep -Milliseconds 300
        $launched.Refresh()
        if ($launched.HasExited) { throw 'The exact QA process exited before the window was observed.' }
        $processes = @(Get-CimInstance Win32_Process -Filter $processFilter)
        if (@($processes | Where-Object { -not $_.ExecutablePath -or $_.ExecutablePath -ne $exe }).Count) {
            throw 'An unexpected executable path appeared in the disposable session.'
        }
        $found = @($processes | Where-Object { $_.ProcessId -eq $launched.Id }).Count -eq 1
    } until (($found -and $launched.MainWindowHandle -ne 0) -or [DateTime]::UtcNow -ge $deadline)
    if (-not $found -or $launched.MainWindowHandle -eq 0) { throw 'The exact process/window was not confirmed.' }
    foreach ($dir in @($profile,(Join-Path $profile 'session'),(Join-Path $profile 'workspaces\live'),(Join-Path $profile 'workspaces\demo'))) {
        Assert-OrdinaryPath $dir $roaming
    }
    $result.executableStarted = $true
    $result.runtimeProfileDirectoriesObserved = $true
    $result.matchingProcesses = @($processes | ForEach-Object {
        [pscustomobject]@{ pid=$_.ProcessId; ppid=$_.ParentProcessId; exactPathVerified=$true }
    })
}
[pscustomobject]$result | ConvertTo-Json -Depth 4

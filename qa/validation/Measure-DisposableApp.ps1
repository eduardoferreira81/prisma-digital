# Run only inside a new disposable Windows account, with synthetic workspaces.
# Does not start, stop or modify an app, or touch the workspace. Evidence only.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $ExecutablePath,
    [Parameter(Mandatory)][ValidateSet('idle','operation','soak')] [string] $Phase,
    [Parameter(Mandatory)][string] $OutputCsv,
    [ValidateRange(2, 3600)][int] $Seconds = 30,
    [ValidateRange(1, 15)][int] $IntervalSeconds = 1
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This probe requires Windows.' }
$local = [Environment]::GetFolderPath('LocalApplicationData')
$programs = [IO.Path]::GetFullPath((Join-Path $local 'Programs')) + [IO.Path]::DirectorySeparatorChar
$exact = (Get-Item -LiteralPath $ExecutablePath).FullName
if (-not $exact.StartsWith($programs, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Only a per-user installation under the disposable account Programs directory is supported.'
}
if (([IO.Path]::GetExtension($exact)) -ne '.exe') { throw 'Supply the exact installed exe, not Setup.' }
if (Test-Path -LiteralPath $OutputCsv) { throw 'Choose a new CSV path; this script never overwrites a result.' }
$start = [Diagnostics.Stopwatch]::StartNew()
$rows = [Collections.Generic.List[object]]::new()
$samples = 0
while ($start.Elapsed.TotalSeconds -lt $Seconds) {
    # Match only the exact exe path and this Windows session. Names alone can
    # include unrelated processes. Chromium utility processes also use this exe.
    $name = [IO.Path]::GetFileName($exact).Replace("'", "''")
    $session = (Get-Process -Id $PID).SessionId
    $processRows = @(Get-CimInstance Win32_Process -Filter "Name='$name' AND SessionId=$session" | Where-Object {
        $_.ExecutablePath -and [string]::Equals($_.ExecutablePath, $exact, [StringComparison]::OrdinalIgnoreCase)
    })
    foreach ($proc in $processRows) {
        $p = Get-Process -Id $proc.ProcessId -ErrorAction SilentlyContinue
        if (-not $p) { continue }
        try {
            if (-not [string]::Equals($p.Path, $exact, [StringComparison]::OrdinalIgnoreCase)) { continue }
            $kind = if ($proc.CommandLine -match '(?:^|\s)--type=([a-z-]+)(?:\s|$)') { $Matches[1] } else { 'main-or-unspecified' }
            $rows.Add([pscustomobject] @{
                phase = $Phase
                sample = $samples
                seconds = [math]::Round($start.Elapsed.TotalSeconds, 3)
                pid = $p.Id
                ppid = $proc.ParentProcessId
                startedUtc = $p.StartTime.ToUniversalTime().ToString('o')
                kind = $kind
                privateBytes = $p.PrivateMemorySize64
                workingSetBytes = $p.WorkingSet64
                cpuSecondsCumulative = [math]::Round($p.TotalProcessorTime.TotalSeconds, 3)
            })
        } catch [System.InvalidOperationException] { continue }
    }
    $samples++
    Start-Sleep -Seconds $IntervalSeconds
}
if ($rows.Count -eq 0) { throw 'No process from the exact candidate exe was observed.' }
$rows | Export-Csv -NoTypeInformation -Encoding UTF8 -LiteralPath $OutputCsv -NoClobber
Write-Host "Recorded $($rows.Count) per-process measurements across $samples samples. Do not label sums as exclusive."

param(
  [Parameter(Mandatory=$true)][string]$SetupDirectory,
  [Parameter(Mandatory=$true)][string]$Output
)
$ErrorActionPreference='Stop'
$root=Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$manifest=Get-Content (Join-Path $PSScriptRoot 'evidence/round10/build-manifest.json') -Raw | ConvertFrom-Json
$items=@(
  @{id='fieldops';name='Prisma FieldOps 0.4.1 QA';key='PrismaFieldOpsQA041';mutex='Local\PrismaFieldOpsQA041Setup'},
  @{id='changeorder';name='Prisma ChangeOrder';key='PrismaChangeOrder';mutex='Local\PrismaChangeOrderSetup'},
  @{id='billable';name='Prisma Billable';key='PrismaBillable';mutex='Local\PrismaBillableSetup'}
)
$results=@()
foreach($item in $items){
  $record=@($manifest.records | Where-Object product -eq $item.id)
  if($record.Count -ne 1){throw 'Invalid manifest'}
  $setup=Join-Path $SetupDirectory $record[0].setup
  if((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne $record[0].setupSha256){throw "Hash mismatch: $($item.id)"}
  $source=Get-Content (Join-Path $root "products/$($item.id)/desktop/installer/setup.nsi") -Raw
  if(!$source.Contains('w "'+$item.mutex+'"')){throw "Mutex mismatch: $($item.id)"}
  $target=Join-Path $env:LOCALAPPDATA "Programs/$($item.name)"
  $key="HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$($item.key)"
  $links=@((Join-Path ([Environment]::GetFolderPath('Desktop')) "$($item.name).lnk"),
           (Join-Path ([Environment]::GetFolderPath('Programs')) "$($item.name).lnk"))
  if((Test-Path -LiteralPath $target) -or (Test-Path $key) -or
    @($links | Where-Object {Test-Path -LiteralPath $_}).Count){throw "Existing installation: $($item.id)"}
  $created=$false
  $mutex=[System.Threading.Mutex]::new($true,$item.mutex,[ref]$created)
  try {
    if(!$created){throw "Mutex already exists: $($item.id)"}
    $process=Start-Process -FilePath $setup -ArgumentList '/S' -WindowStyle Hidden -PassThru
    if(!$process.WaitForExit(60000)){throw "Setup still running: PID $($process.Id)"}
    $result=[pscustomobject]@{product=$item.id;setupSha256=$record[0].setupSha256;
      exitCode=$process.ExitCode;directoryPresent=(Test-Path -LiteralPath $target);
      registryPresent=(Test-Path $key);shortcutPresent=@($links | Where-Object {Test-Path -LiteralPath $_}).Count -gt 0}
    $results+=$result
    if($result.exitCode -eq 0 -or $result.directoryPresent -or $result.registryPresent -or $result.shortcutPresent){
      throw "Concurrent setup did not abort cleanly: $($item.id)"
    }
  } finally {
    if($created){$mutex.ReleaseMutex()}
    $mutex.Dispose()
  }
}
$results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $Output -Encoding utf8

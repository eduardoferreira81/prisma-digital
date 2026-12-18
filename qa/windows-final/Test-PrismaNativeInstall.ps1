param(
  [Parameter(Mandatory=$true)][string]$Repository,
  [Parameter(Mandatory=$true)][string]$Report,
  [string]$ChangeOrderRepository,
  [string]$SetupDirectory,
  [string]$BuildManifest,
  [switch]$VerifyOnly,
  [ValidateSet('fieldops','changeorder','billable')][string[]]$Products = @('fieldops','changeorder','billable')
)
$ErrorActionPreference = 'Stop'
$items = @(
  @{ Id='fieldops'; Name='Prisma FieldOps 0.4.1 QA'; Key='PrismaFieldOpsQA041'; Setup='Prisma-FieldOps-0.4.1-Setup-x64.exe' },
  @{ Id='changeorder'; Name='Prisma ChangeOrder'; Key='PrismaChangeOrder'; Setup='Prisma-ChangeOrder-1.1.1-Setup-x64.exe' },
  @{ Id='billable'; Name='Prisma Billable'; Key='PrismaBillable'; Setup='Prisma-Billable-0.3.0-Setup-x64.exe' }
)
$items = @($items | Where-Object { $_.Id -in $Products })
$results = @()
if($VerifyOnly -and !$SetupDirectory) { throw 'VerifyOnly requires SetupDirectory.' }
if($SetupDirectory) {
  if(!$BuildManifest) { $BuildManifest = Join-Path $Repository 'qa/windows-final/evidence/round10/build-manifest.json' }
  $build = Get-Content -LiteralPath $BuildManifest -Raw | ConvertFrom-Json
}
foreach($item in $items) {
  $source = if($item.Id -eq 'changeorder' -and $ChangeOrderRepository) { $ChangeOrderRepository } else { $Repository }
  $out = Join-Path $source "products/$($item.Id)/desktop/out"
  $setup = Join-Path $(if($SetupDirectory) { $SetupDirectory } else { $out }) $item.Setup
  if(!(Test-Path -LiteralPath $setup)) { throw "Missing setup: $setup" }
  if($SetupDirectory) {
    $matches = @($build.records | Where-Object product -eq $item.Id)
    if($matches.Count -ne 1 -or $matches[0].setup -ne $item.Setup) { throw "Invalid manifest: $($item.Id)" }
    $item.Build = $matches[0]
    foreach($field in @('setupSha256','exeSha256','asarSha256')) {
      if([string]$item.Build.$field -notmatch '^[a-fA-F0-9]{64}$') { throw "Invalid $field for $($item.Id)" }
    }
    if((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne $item.Build.setupSha256) {
      throw "Setup hash mismatch: $($item.Id)"
    }
  }
  $item.SetupPath = $setup
  if($VerifyOnly) {
    $results += @{ product=$item.Id; setupSha256=$item.Build.setupSha256; status='verified, not installed' }
    continue
  }
  $target = Join-Path $env:LOCALAPPDATA "Programs/$($item.Name)"
  $key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$($item.Key)"
  $links = @(
    (Join-Path ([Environment]::GetFolderPath('Desktop')) "$($item.Name).lnk"),
    (Join-Path ([Environment]::GetFolderPath('Programs')) "$($item.Name).lnk")
  )
  if((Test-Path -LiteralPath $target) -or (Test-Path $key) -or
     @($links | Where-Object {Test-Path -LiteralPath $_}).Count -gt 0) {
    throw "Existing installation or shortcut: $($item.Name). No changes made to it."
  }
}
if($VerifyOnly) {
  $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $Report -Encoding utf8
  return
}
try {
  foreach($item in $items) {
    $source = if($item.Id -eq 'changeorder' -and $ChangeOrderRepository) { $ChangeOrderRepository } else { $Repository }
    $out = Join-Path $source "products/$($item.Id)/desktop/out"
    $setup = $item.SetupPath
    $target = Join-Path $env:LOCALAPPDATA "Programs/$($item.Name)"
    $uninstaller = Join-Path $target "Uninstall $($item.Name).exe"
    $record = @{ product=$item.Id; setupSha256=(Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash; steps=@() }
    try {
      foreach($round in @(1,2)) {
        $proc = Start-Process -FilePath $setup -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
        if($proc.ExitCode -ne 0) { throw "Setup failed: $($item.Id) $($proc.ExitCode)" }
        foreach($relative in @("$($item.Name).exe",'resources/app.asar')) {
          $expected = if($SetupDirectory) {
            if($relative -eq 'resources/app.asar') { $item.Build.asarSha256 } else { $item.Build.exeSha256 }
          } else {
            (Get-FileHash -LiteralPath (Join-Path $out "win-unpacked/$relative")).Hash
          }
          $actual = (Get-FileHash -LiteralPath (Join-Path $target "app/$relative")).Hash
          if($actual -ne $expected) { throw "Installed hash mismatch: $($item.Id) $relative" }
        }
        foreach($link in @((Join-Path ([Environment]::GetFolderPath('Desktop')) "$($item.Name).lnk"),
                           (Join-Path ([Environment]::GetFolderPath('Programs')) "$($item.Name).lnk"))) {
          if(!(Test-Path -LiteralPath $link)) { throw "Missing shortcut: $link" }
        }
        $record.steps += "Install $round and installed hashes verified"
      }
    } finally {
      if(Test-Path -LiteralPath $uninstaller) {
        $proc = Start-Process -FilePath $uninstaller -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
        # NSIS may launch a temporary uninstaller process which outlives the launcher.
        $deadline = (Get-Date).AddSeconds(30)
        while((Test-Path -LiteralPath $target) -and (Get-Date) -lt $deadline) {
          Start-Sleep -Milliseconds 250
        }
        if($proc.ExitCode -ne 0 -or (Test-Path -LiteralPath $target)) { throw "Uninstall incomplete: $($item.Id)" }
        $record.steps += 'Uninstall completed'
      }
    }
    if(Test-Path -LiteralPath $target) { throw "Uninstall not verified: $($item.Id)" }
    $results += $record
  }
} finally {
  $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $Report -Encoding utf8
}

param(
  [Parameter(Mandatory=$true)][string]$FieldOpsZip,
  [Parameter(Mandatory=$true)][string]$ChangeOrderZip
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Confirm-Archive($Path, $ZipHash, $Member, $MemberHash) {
  $resolved = (Resolve-Path -LiteralPath $Path).ProviderPath
  if ((Get-FileHash -LiteralPath $resolved -Algorithm SHA256).Hash -ne $ZipHash) {
    throw "Unexpected archive SHA-256: $Member"
  }
  $zip = [IO.Compression.ZipFile]::OpenRead($resolved)
  try {
    $entries = @($zip.Entries | Where-Object { $_.FullName -ceq $Member })
    if ($entries.Count -ne 1) { throw "Expected exactly one member: $Member" }
    $stream = $entries[0].Open()
    try { $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
    finally { $stream.Dispose() }
    if ($actual -ne $MemberHash) { throw "Unexpected installer SHA-256: $Member" }
    [PSCustomObject]@{ Installer = $Member; ZipSHA256 = $ZipHash; InstallerSHA256 = $actual }
  } finally { $zip.Dispose() }
}
Confirm-Archive $FieldOpsZip '37a98c8b9668feb2832b7d1f75c58b49947572bb601bf127fa21ffcae3d16e52' 'Prisma-FieldOps-0.4.0-Setup-x64.exe' '5f53fd2929faf82056ac32d2feed1c7e307ef7e02d25c0a3c987eed857dda2b6'
Confirm-Archive $ChangeOrderZip '1a4ee84cf2cea9d8b08da4cbabac68a325079a3d3335e4f46af6f25ca73b3c1a' 'Prisma-ChangeOrder-1.1.0-Setup-x64.exe' '76dd56117f2abc917098ae751038ae36910553cf2b1fde3c8124d3e562934b24'

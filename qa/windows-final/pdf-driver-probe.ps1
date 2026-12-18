param([Parameter(Mandatory)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
$directory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$output = Join-Path $directory 'fictional-driver-probe.pdf'
if (Test-Path -LiteralPath $output) { throw 'Output already exists.' }
Add-Type -AssemblyName System.Drawing
$document = [System.Drawing.Printing.PrintDocument]::new()
try {
    $document.PrinterSettings.PrinterName = 'Microsoft Print to PDF'
    if (-not $document.PrinterSettings.IsValid) { throw 'PDF printer unavailable.' }
    $document.PrinterSettings.PrintToFile = $true
    $document.PrinterSettings.PrintFileName = $output
    $document.PrintController = [System.Drawing.Printing.StandardPrintController]::new()
    $document.add_PrintPage({
        param($sender, $event)
        $font = [System.Drawing.Font]::new('Arial', 12)
        try {
            $event.Graphics.DrawString('Prisma QA - fictional report', $font,
                [System.Drawing.Brushes]::Black, 80, 80)
            $event.HasMorePages = $false
        } finally { $font.Dispose() }
    })
    $document.Print()
    if (-not (Test-Path -LiteralPath $output)) { throw 'PDF output missing.' }
    $bytes = [IO.File]::ReadAllBytes($output)
    if ($bytes.Length -lt 5 -or [Text.Encoding]::ASCII.GetString($bytes, 0, 5) -ne '%PDF-') {
        throw 'Output is not a PDF.'
    }
    Write-Output "PASS PDF driver output; bytes=$($bytes.Length); sha256=$((Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash)"
} finally { $document.Dispose() }

# Independent Windows validation on Dell G7

Use a disposable test profile and fictional fixtures. Do not install over a live profile or change SmartScreen, antivirus or signing policy. Record commit, date, Windows build, Node/npm versions, display scale, executable hash and the installer message before testing.

## Build preflight: pinned Electron runtime

Download `electron-v45.7.0-win32-x64.zip` and `SHASUMS256.txt` from the [official Electron release assets](https://github.com/electron/electron/releases/expanded_assets/v45.7.0). Keep both files together outside the checkout. Do not extract or rename the ZIP. In the same PowerShell session that runs the builds:

```powershell
$cache = Join-Path $env:USERPROFILE 'prisma-build-cache'
$zip = Join-Path $cache 'electron-v45.7.0-win32-x64.zip'
$checksums = Join-Path $cache 'SHASUMS256.txt'
$expected = '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82'
if (!(Test-Path -LiteralPath $zip -PathType Leaf) -or !(Test-Path -LiteralPath $checksums -PathType Leaf)) {
    throw "Put both official Electron files in $cache before building."
}
$pattern = '^' + $expected + '\s+\*?electron-v45\.7\.0-win32-x64\.zip\s*$'
if (!(Select-String -LiteralPath $checksums -Pattern $pattern -Quiet) -or
    (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $expected) {
    throw 'Electron checksum mismatch. Stop and verify both files.'
}
$env:PRISMA_ELECTRON_ZIP = (Resolve-Path -LiteralPath $zip).Path
```

FieldOps requires this variable; its build and Billable's recheck the supplied ZIP. ChangeOrder's build checks the filename but does not hash it. This preflight is not an installer signature or a Windows test result.

## Validation sequence

1. Clone the repository and verify the intended commit. Use Node 24 x64 for the initial source-validation pass; capture the exact runtime embedded in Electron separately. In each product's directory run `node --test tests/*.test.mjs` and any product-specific suites in its QA guide.
2. In each application's `desktop` directory, follow the dependency command in its build guide ([ChangeOrder](../products/changeorder/desktop/BUILD-WINDOWS.md), [Billable](../products/billable/desktop/BUILD-WINDOWS.md), [FieldOps QA](../products/fieldops/desktop/BUILD-WINDOWS.md)), then run `npm run build:win`. The ChangeOrder guide retains a historical 1.0.1 filename; the current 1.1.1 sources produce `out/Prisma-ChangeOrder-1.1.1-Setup-x64.exe`. Keep artifacts local and record SHA-256 using `Get-FileHash -Algorithm SHA256`. Do not treat a rebuilt package as byte-identical to an older installer.
3. Run clean installation, startup, restart, offline operation, file dialogs, printing, PDF export, backup/restore with fictional attachments, update/rollback, uninstallation and reinstall. Cover 100%, 125% and 150% scaling and an uncropped 1920×1080 capture, where available. Use the product QA instructions for signed/unsigned limitations and scenarios.
4. Check ChangeOrder approval/attachment restoration, Billable billing/receipts and timer suspension/resume, and the field service app's schedule, purchasing, inventory and migration in isolated profiles. Restore Billable's plain and password-encrypted `.pbak` files in separate checks with fictional attachments. FieldOps 0.4.1 QA is a parallel install; restoring a test backup is not proof of an in-place production upgrade. Preserve SmartScreen findings without circumventing protections.
5. Open Excel workbook copies in native Microsoft Excel. Record desktop and web separately. Confirm formula values, invalid inputs, edit protection and display of negative/zero cases. Check PDF/EPUB appearance and navigation on actual target readers, identifying OS, app, viewport and display settings.
6. Save cropped previews only as clearly labeled secondary images. Native acceptance evidence must include raw resolution, feature/version, fictional data and exact environment. Redact all device-identifying, account and customer data before submitting evidence. Record actual result or pending status for each case.

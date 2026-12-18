# FieldOps first-release candidate: native Windows validation

Use a fresh disposable Windows account or VM snapshot. Do not launch either
installer from the existing user profile, even when testing upgrade or rollback.
Keep antivirus and SmartScreen enabled. Verify each installer SHA-256 first.
The historical profile is out of scope: do not read, move, or restore it.

## Isolation

Check the Windows account's actual roaming AppData known folder: a process-only
APPDATA override is not proof of Electron isolation. The candidate uses
`Prisma FieldOps 0.4.1 QA - First Release Validation` beneath the known folder.
Its Electron session directory is `session`; the workspace roots are
`workspaces/live` and `workspaces/demo`. Verify through the disposable profile
that the first app launch creates only the candidate namespace. Installer
intermediate directories `.staging` and `.previous` are in its install
directory, not the workspace. Prove isolation with synthetic files only.

## Native gates

- Separately capture clean install, update, rollback from the VM snapshot,
  graphical uninstall, optional launch checked/unchecked, shortcuts and paths,
  observed SmartScreen behavior, and both installer and uninstaller at
  100%, 125%, and 150% DPI.
- Use authenticated historical artifacts only. An upgrade from an older binary
  must not silently import or mutate the previous QA workspace. To test data
  compatibility, export a fictional backup in the historical app and explicitly
  restore it into the new candidate inside the disposable account. Verify
  records, relationships, attachment hashes, restart, and demo/live separation.
- Record cold/warm time to a usable first window separately. Measure all process
  IDs in the correct installer/app process tree; report per-process private
  bytes separately from working set, and label any sums as aggregate counters,
  not exclusive app memory. Record incremental CPU seconds and wall-clock
  interval at idle and under a repeatable workload. Capture baseline, peak and
  steady values during the planned soak. Use only generated records; record
  row counts and attachment sizes, observable commit time and persistence after
  restart. Report environment, number of runs, elapsed time and any missed case.

Local Node tests exercise a synthetic AppData directory and 100,000 fictional
work orders with 24 MiB of attachments. They do not cover native Electron,
Windows junction or shell behavior, working set, or SmartScreen.

From PowerShell **in the disposable account only**, record paths immediately
before and after installing, opening, closing, and reinstalling. Resolve the
account folders through Windows, not an APPDATA override:

```powershell
$roaming = [Environment]::GetFolderPath('ApplicationData')
$local = [Environment]::GetFolderPath('LocalApplicationData')
$qa = Join-Path $roaming 'Prisma FieldOps 0.4.1 QA - First Release Validation'
$install = Join-Path $local 'Programs\Prisma FieldOps 0.4.1 QA'
Test-Path -LiteralPath $qa
Get-ChildItem -LiteralPath $qa -ErrorAction SilentlyContinue |
  Select-Object Name, Attributes
Get-ChildItem -LiteralPath $install -Force -ErrorAction SilentlyContinue |
  Select-Object Name, Attributes
Get-CimInstance Win32_Process -Filter "Name='Prisma FieldOps 0.4.1 QA.exe'" |
  Select-Object ProcessId, ParentProcessId, ExecutablePath
```

Keep the same disposable profile when validating persistence through reinstall.
Never remove or reset its candidate data between the writes and read-back.
Separate clean-install and upgrade paths with independently prepared disposable
accounts or snapshots.

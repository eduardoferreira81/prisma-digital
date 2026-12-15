# Windows x64 development candidate

Prisma Billable uses a self-contained Electron 45.7.0 renderer/runtime and a
current-user, offline NSIS installer. End users do not need Node.js, a separate
browser, a server, an account, or Internet connectivity. Upgrades are manual;
there is no updater, analytics or telemetry. Installer and uninstaller operate
under %LOCALAPPDATA%\Programs\Prisma Billable. A separate
%APPDATA%\Prisma Billable profile, the persist:prisma-billable partition and the
prisma-billable://app/ origin identify data; they must remain stable between
versions. Installer shell entry points include Start and Desktop shortcuts.
Workspace files are not in the install target or uninstaller's cleanup list.

## Maintainer build

With Node.js 24, npm 11 and Internet for initial downloads, from desktop:

    npm ci --ignore-scripts
    npm test
    npm run build:win

The pinned dependencies, Electron runtime and NSIS compiler are public tools.
If using an official cached runtime, set PRISMA_ELECTRON_ZIP to the exact
electron-v45.7.0-win32-x64.zip and place the official SHASUMS256.txt alongside it.
The helper validates its digest against that file and its pinned known hash.
The output for version 0.3.0 is out/Prisma-Billable-0.3.0-Setup-x64.exe.
Inspect before sharing: run node test/verify-bundle.cjs, verify the Setup
archive with 7-Zip, extract it to a fresh scratch directory, and run
python test/verify-windows-package.py SETUP_EXE out/win-unpacked EXTRACTED_DIR.
These confirm packed code and resources, PE machine type, unsigned status and
the presence of installer/third-party files. They are not native execution.
Redistribute the original license files with the app; see THIRD-PARTY-NOTICES.txt.
Do not redistribute npm packages, caches or the unpacked directory as the
buyer package. Packaging never publishes. Rebuilt supported runtime releases
require renewed compatibility and security checks.

## Native acceptance, not yet claimed

Cross-compilation and PE/archive inspection do not validate a native Windows
install. Use an authorized clean Windows x64 VM, with security controls left
intact and no payments or publishing. Record Windows build, CPU, RAM, install
version and SHA-256. Note SmartScreen or Smart App Control as observed. The
candidate is unsigned. A checksum verifies bytes, not identity or reputation;
do not tell a user to bypass system or organization security.

1. Disconnect networking. Verify installer checksum. Install as a standard
   user, open from the shortcut and confirm software runs without other
   prerequisites. Verify Start/Desktop entries launch the same app; opening a
   second instance should focus the first window.
2. Add a fictitious project and time record. Try a PDF export if that feature
   ships in the candidate. Quit, reboot and reopen offline; verify records,
   same timer recovery behavior and native Save dialog using the built version.
3. Export a full Billable .pbak backup to a separate location. Restore in
   another test profile and confirm records and attachments using checksums.
   Backups are not encrypted in the initial design. A CSV is not a backup.
   A ChangeOrder archive is intentionally not a Billable archive.
4. With two distinct versions when available, export backup, quit, install the
   new version and verify update without data changes. A reinstall of the
   same version does not count as upgrade evidence. Test refusal to proceed
   while the app is open and a clean native uninstall/reinstall: workspace
   should remain, installer-owned files and shortcuts should be removed.
5. Compare observations with the release coverage report and record failures
   separately; do not claim native success from Linux or Chromium tests.

### Appearance QA

Settings & Backup → Appearance switches Light, Dark, or System immediately.
The selection belongs to the Billable profile/origin and is absent from
workspace exports and backups. The PDF stylesheet stays print-oriented.
The isolated Electron bridge synchronizes only its app-local nativeTheme;
it does not write Windows settings.
Run `node --test tests/theme-ui.e2e.cjs` from the product directory with
Playwright installed; `EVIDENCE_DIR` enables light/dark screenshots. A native
Windows rerun is still required to verify closing and reopening the packaged
application, upgrading the previous QA candidate, OS preference changes,
native file dialogs and window chrome, and 100%, 125%, and 150% DPI. Browser
results do not prove SmartScreen, signing, or native installer behavior.

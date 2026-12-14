# Windows desktop distribution

## Decision

Use Electron 45.7.0 and a one-click, current-user offline NSIS installer
assembled by the native NSIS 3.12 compiler from the electron-builder\n26.18.0 unpacked application. The release targets 64-bit x86 Windows.
It does not require a browser, a manual Node install, a localhost web listener,
an account, or a network service. The packaged Chromium/Node runtime increases
installer size, but makes the renderer and built-in PDF support consistent,
even if Windows does not already have a WebView runtime. Rebuild periodically
with supported Electron/security updates; the app does not download updates.

A WebView2 shell with an Evergreen runtime is smaller only when the target
already has the compatible runtime. Microsoft's offline standalone option can
install the runtime but adds a prerequisite and platform deployment conditions.
Bundling Fixed Version removes the prerequisite at the cost of another sizable,
separately serviced runtime and a rewrite of the shell/PDF integration. A
browser-installed PWA remains useful for the web edition, but leaves initial
local server setup and browser-dependent installation on the buyer.

References:
- Electron architecture: https://www.electronjs.org/docs/latest/
- WebView2 distribution: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution
- NSIS installer options: https://www.electron.build/docs/nsis/
- SmartScreen and Smart App Control: https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation

## Build reproducibility (maintainers only)

From this directory with Node.js 24 and npm 11:

```sh
npm ci --ignore-scripts
npm test
npm run build:win
```

Initial build downloads public locked npm dependencies, the official Electron
runtime, and the pinned NSIS bundle. Verify any cached official Electron ZIP against the matching upstream SHASUMS256.txt before supplying it via `PRISMA_ELECTRON_ZIP`. The build uses no Wine or Windows VM. No npm dependencies ship in
the runtime app code. Do not change `appId`, product name/profile path,
partition, or origin in an ordinary upgrade. The sole intended Windows
installer output is `out/Prisma-ChangeOrder-1.0.1-Setup-x64.exe` for version
1.0.1. Never ship `out/win-unpacked`, build caches, npm packages, or updater
blockmaps as customer payload. Keep the LICENSE.electron.txt and
LICENSES.chromium.html files in the installed runtime.

## Buyer and release gates

The installer creates Start menu and desktop shortcuts and is configured to
open the app on completion. Close the app normally before running a later
installer over it. The application keeps its IndexedDB under the current
Windows user's `%APPDATA%\Prisma ChangeOrder` profile, outside the installation
directory. A stable persistent partition and `prisma://changeorder/` origin
identify the data. Uninstall is configured not to remove the profile. The installer stages a
second application folder during updates; have at least 800 MiB free. Data and
backups are not encrypted; keep regular backups in a separate location.

Old browser workspaces do not appear automatically in the Windows application.
Open the existing web workspace, export a full JSON backup in Settings & Backup,
verify it, and restore it into the desktop app. CSV is not a full backup.
Separate Windows accounts and browser profiles do not share a workspace.

The installer is intentionally unsigned. Do not tell users to disable or bypass
SmartScreen, Smart App Control or their organization's controls. Only use the
file from the official delivery location; verify its SHA-256. Windows may
display an unknown publisher warning or block an unsigned release. A checksum
does not identify a signer, grant reputation, or supersede local policy.
Cross-building and verifying a package on Linux do not validate installation,
shortcut creation, upgrade, platform notices, or reopening on Windows. These
remain explicit release gates until separate evidence exists.

A real upgrade test needs two different versions. Keep the previously
distributed original 1.0.0 Setup as the baseline. Install it on a clean
Windows x64 VM, create a fictitious order plus attachment and save a backup
outside the app. Quit normally and run the 1.0.1 installer. Verify the
registered version, records, exact attachment bytes, offline reopening and
uninstall behavior using the audit checklist. Testing a same-version
install is only reinstall coverage, not evidence of an upgrade.

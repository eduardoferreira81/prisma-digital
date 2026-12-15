# Reproduce the private QA installer
Install the exact development dependencies in this directory using `npm ci`. Use the Electron 45.7.0 official Windows x64 release ZIP with the official SHASUMS256.txt alongside it. Set `PRISMA_ELECTRON_ZIP` to its absolute path; the build rechecks the pinned SHA-256 before packaging. In restricted Linux build environments, use a writable `ELECTRON_BUILDER_CACHE`. Run `npm run build:win`. Use the installed maker's documented toolchain; never download and run an unverified Setup.

The unsigned offline 0.4.1 QA Setup uses its own user profile, installer path, keys and shortcuts. It does not modify installed 0.1.0, 0.2.0, 0.3.0 or 0.4.0 or auto-migrate real data. Restore a copy of a protected test backup only. This is a parallel QA install, not a tested production upgrade. Windows security policy can refuse unsigned packages; don't bypass it. See the documented Windows checklist.

The packaged desktop validator is a generated CommonJS bundle. Check its input/output manifest with `node ../scripts/verify-validators.cjs`. To regenerate after a domain change use the pinned esbuild 0.27.3: `ESBUILD_BINARY=/path/to/esbuild node ../scripts/build-validators.cjs`. esbuild is needed for regeneration only, not installation or offline usage.

## Appearance QA

Use a **fresh disposable Windows account** or a VM snapshot, and select the
candidate installer only after matching its SHA-256 to the release-gate
manifest. Do not use an existing FieldOps installation or its app-data
directories. Settings & backup → Appearance offers Light, Dark and System.
The Electron renderer uses an ephemeral partition; the selected mode is saved
as a separate atomically written preference beneath the QA app profile, not in
a workspace, backup, or installation directory. System reacts to Windows
appearance through Electron; appearance does not alter the print palette.

The standalone browser smoke takes captures of Overview, settings and the
customer dialog in both themes. It navigates all workspace sections and
tests runtime system-theme changes, reload and a complete browser restart
with a fresh temporary profile. It does not qualify Windows dialogs, display
scaling, SmartScreen or signature trust.

The QA packager includes the staged web runtime under `build/web` inside
`app.asar`. The custom protocol reads it using Electron's ASAR-aware filesystem.
Build verification rejects a loose `resources/web`, checks each archived
resource against the staged bytes and compares the embedded PE integrity
resource (not an Authenticode signature) with the archive header. Retest native
startup, offline navigation, notification tray, update/reinstall and export
using the exact candidate in a disposable Windows account.

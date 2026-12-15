'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { getMakeNsisPath } = require('app-builder-lib/out/toolsets/windows');
const { verifyAsarIntegrity } = require('./verify-asar-integrity.cjs');
const { version, build: config } = require('./package.json');

const root = __dirname;
const builder = require.resolve('electron-builder/cli.js');
const out = path.join(root, 'out');
const artifact = 'Prisma-ChangeOrder-' + version + '-Setup-x64.exe';
const pending = path.join('out', 'Prisma-ChangeOrder-installer.pending.exe');
const opts = { cwd: root, stdio: 'inherit' };
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Version must contain exactly three integers.');

async function build() {
  // Use NSIS directly on the unpacked app. NSIS compiles WriteUninstaller
  // into Setup, so neither Wine nor a Windows VM is needed for the build.
  const compiler = await getMakeNsisPath('1.2.1');
  const buildArgs = [builder, '--win', '--x64', '--dir', '--publish', 'never'];
  if (process.env.PRISMA_ELECTRON_ZIP) {
    const zip = path.resolve(process.env.PRISMA_ELECTRON_ZIP);
    if (!fs.statSync(zip).isFile() || path.basename(zip) !== 'electron-v45.7.0-win32-x64.zip') {
      throw new Error('Use the verified Windows x64 ZIP for the pinned Electron toolchain.');
    }
    buildArgs.push('--config.electronDist=' + zip);
  }
  execFileSync(process.execPath, buildArgs, opts);
  console.log(JSON.stringify(await verifyAsarIntegrity(path.join(out, 'win-unpacked'), config.productName)));
  if (fs.existsSync(path.join(root, pending))) fs.unlinkSync(path.join(root, pending));
  const posix = process.platform !== 'win32';
  const option = posix ? '-' : '/';
  const rawArgs = [option + 'V3', option + 'NOCD', option + 'DAPP_VERSION=' + version,
    option + 'DPROJECT_DIR=' + root,
    option + 'DPAYLOAD=' + path.resolve(root,'out/win-unpacked'),
    option + 'DOUTPUT=' + path.resolve(root,pending), 'installer/setup.nsi'];
  const compilerEnv = { ...process.env, ...compiler.env };
  // The pinned bundle exposes a .cmd on Windows. Run its native binary
  // directly so spaces in the checkout/cache path never require shell quoting.
  const windowsTools = path.join(path.dirname(compiler.path), 'windows');
  const bundledWinExe = path.join(windowsTools, 'Bin', 'makensis.exe');
  const useBundledWinExe = !posix && compiler.path.endsWith('.cmd') && fs.existsSync(bundledWinExe);
  if (useBundledWinExe) compilerEnv.NSISDIR = windowsTools;
  execFileSync(useBundledWinExe ? bundledWinExe : compiler.path, rawArgs, { ...opts, env: compilerEnv });
  if (fs.statSync(path.join(root, pending)).size < 10 * 1024 * 1024) {
    throw new Error('Unexpectedly small installer. The expected runtime payload may be absent.');
  }
  fs.renameSync(path.join(root, pending), path.join(out, artifact));
  console.log('Unsigned offline installer: ' + path.join(out, artifact));
}
build().catch((error) => { console.error(error); process.exitCode = 1; });

'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { bundle } = require('./protocol.cjs');
const { getMakeNsisPath } = require('app-builder-lib/out/toolsets/windows');
const { version, build: config } = require('./package.json');
const { verifyAsarIntegrity } = require('./verify-asar-integrity.cjs');

const root = __dirname;
const builder = require.resolve('electron-builder/cli.js');
const out = path.join(root, 'out');
const artifact = 'Prisma-FieldOps-' + version + '-Setup-x64.exe';
const pending = path.join('out', 'Prisma-FieldOps-installer.pending.exe');
const opts = { cwd: root, stdio: 'inherit' };
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Version must contain exactly three integers.');

const WINDOW_ZIP = 'electron-v45.7.0-win32-x64.zip';
const WINDOW_SHA256 = '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82';
async function verifyRuntime(zip) {
  const dir = path.dirname(zip);
  const checksumList = fs.readFileSync(path.join(dir,'SHASUMS256.txt'),'utf8');
  const row = checksumList.split(/\r?\n/).find(line => line.trim().split(/\s+/)[1]?.replace(/^\*/,'') === WINDOW_ZIP);
  if (row?.trim().split(/\s+/)[0] !== WINDOW_SHA256) throw new Error('Official Electron checksum is absent or unexpected.');
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(zip)) hash.update(chunk);
  if (hash.digest('hex') !== WINDOW_SHA256) throw new Error('Official Electron ZIP SHA-256 mismatch.');
}
async function stageWeb() {
  const original = path.resolve(root,'..');
  const web = path.resolve(root,'build/web');
  fs.rmSync(web,{recursive:true,force:true});
  fs.mkdirSync(web,{recursive:true});
  for(const resource of ['index.html','assets','src']) fs.cpSync(path.join(original,resource),path.join(web,resource),{recursive:true,force:false,errorOnExist:true});
  await bundle(web);
  for(const required of ['index.html','assets/style.css','assets/prisma-digital-original.png','src/app.mjs','src/engine.mjs','src/demo.mjs']) {
    if(!fs.statSync(path.join(web,required)).isFile()) throw new Error('Missing FieldOps runtime asset: '+required);
  }
}
async function build() {
  require('../scripts/verify-validators.cjs').verify();
  await stageWeb();
  // Use NSIS directly on the unpacked app. NSIS compiles WriteUninstaller
  // into Setup, so neither Wine nor a Windows VM is needed for the build.
  const compiler = await getMakeNsisPath('1.2.1');
  const buildArgs = [builder, '--win', '--x64', '--dir', '--publish', 'never'];
  if (!process.env.PRISMA_ELECTRON_ZIP) throw new Error("Set PRISMA_ELECTRON_ZIP to the official pinned Electron x64 ZIP (with SHASUMS256.txt alongside).");
  {
    const zip = path.resolve(process.env.PRISMA_ELECTRON_ZIP);
    if (!fs.statSync(zip).isFile() || path.basename(zip) !== WINDOW_ZIP) {
      throw new Error('Use the verified Windows x64 ZIP for the pinned Electron toolchain.');
    }
    await verifyRuntime(zip);
    buildArgs.push('--config.electronDist=' + zip);
  }
  execFileSync(process.execPath, buildArgs, opts);
  console.log(JSON.stringify(await verifyAsarIntegrity(path.join(out,'win-unpacked'), config.productName)));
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

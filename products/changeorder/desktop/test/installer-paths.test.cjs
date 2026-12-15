'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const build = fs.readFileSync(path.join(root, 'build-windows.cjs'), 'utf8');
const nsis = fs.readFileSync(path.join(root, 'installer', 'setup.nsi'), 'utf8');
const shell = fs.readFileSync(path.resolve(root, '../../../shared/prisma-installer/modern-ui.nsh'), 'utf8');

test('NSIS inputs and outputs are anchored to the desktop project root', () => {
  assert.match(build, /DPROJECT_DIR=' \+ root/);
  assert.match(build, /DPAYLOAD=' \+ path\.resolve\(root,'out\/win-unpacked'\)/);
  assert.match(build, /DOUTPUT=' \+ path\.resolve\(root,pending\)/);
  assert.match(shell, /MUI_ICON "\$\{PROJECT_DIR\}\\build\\icon\.ico"/);
  assert.match(shell, /MUI_UNICON "\$\{PROJECT_DIR\}\\build\\icon\.ico"/);
  assert.match(nsis, /File "\/oname=\$\{MARKER\}" "\$\{PROJECT_DIR\}\\installer\\install-marker\.txt"/);
  assert.match(nsis, /File \/r "\$\{PAYLOAD\}\\\*\.\*"/);
});

test('all marker checks address a file inside the program directory', () => {
  const marker = '$' + '{MARKER}';
  const checks = nsis.split(/\r?\n/).filter(line => line.includes('IfFileExists') && line.includes(marker));
  assert.equal(checks.length, 10);
  for (const line of checks) assert.ok(line.includes(String.fromCharCode(92) + marker), line);
});

test('guided installer uses existing current-user scope and offers opt-in launch', () => {
  assert.ok(nsis.includes('shared\\prisma-installer\\modern-ui.nsh'));
  assert.match(nsis, /^RequestExecutionLevel user$/m);
  assert.match(nsis, /^ManifestDPIAware True$/m);
  assert.match(nsis, /^  Rename "\$INSTDIR\\\.staging" "\$INSTDIR\\app"$/m);
  assert.doesNotMatch(nsis, /^\s*ExecShell /m);
  assert.match(shell, /^!insertmacro MUI_PAGE_WELCOME$/m);
  assert.match(shell, /^!insertmacro MUI_PAGE_INSTFILES$/m);
  assert.match(shell, /^!insertmacro MUI_PAGE_FINISH$/m);
  assert.match(shell, /^!define MUI_FINISHPAGE_RUN_NOTCHECKED$/m);
  assert.match(shell, /^!insertmacro MUI_UNPAGE_FINISH$/m);
});

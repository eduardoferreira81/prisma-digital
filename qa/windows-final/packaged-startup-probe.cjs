// Native Electron smoke test of an unchanged packaged ASAR in a fresh profile.
'use strict';
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const disk = require('original-fs');
process.on('uncaughtException', error => { console.error(error); app.exit(1); });

const { PRISMA_QA_PRODUCT: product, PRISMA_QA_ASAR: asar,
  PRISMA_QA_SHA256: expected, PRISMA_QA_OUTPUT: output } = process.env;
if (!['fieldops', 'changeorder', 'billable'].includes(product) || !path.isAbsolute(asar || '') ||
    !path.isAbsolute(output || '') || !/^[a-f0-9]{64}$/i.test(expected || '')) {
  throw new Error('Set product, absolute ASAR and output paths, and expected SHA-256.');
}
assert.equal(crypto.createHash('sha256').update(disk.readFileSync(asar)).digest('hex'), expected.toLowerCase());
fs.mkdirSync(output, { recursive: true });
const profile = fs.mkdtempSync(path.join(output, product + '-profile-'));
app.setPath('appData', profile);
app.setPath('userData', profile);
app.setPath('sessionData', profile);
Object.defineProperty(app, 'isPackaged', { value: true, configurable: true });
app.getAppPath = () => asar;
const timeout = setTimeout(() => { console.error('Startup timeout'); app.exit(1); }, 20000);
app.on('browser-window-created', (_event, window) => {
  // Keep the test off the desktop while exercising the real packaged main and renderer.
  window.show = () => {};
  window.webContents.once('did-finish-load', async () => {
    try {
      const readState = () => window.webContents.executeJavaScript(`({
        secure: window.isSecureContext, nodeAccess: typeof window.require,
        indexedDB: !!window.indexedDB, heading: document.querySelector('h1')?.textContent?.trim(),
        url: location.href
      })`);
      let state;
      for (let attempt = 0; attempt < 80; attempt++) {
        state = await readState();
        if (state.heading) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.equal(state.secure, true);
      assert.equal(state.nodeAccess, 'undefined');
      assert.equal(state.indexedDB, true);
      assert.ok(state.heading);
      assert.equal(state.url, { fieldops: 'prisma-fieldops://app/', changeorder: 'prisma://changeorder/', billable: 'prisma-billable://app/' }[product]);
      assert.equal(path.dirname(app.getPath('userData')), profile);
      fs.writeFileSync(path.join(output, product + '-startup.json'), JSON.stringify({
        product, asarSha256: expected.toUpperCase(), electron: process.versions.electron,
        isolatedProfile: true, ...state
      }, null, 2));
      clearTimeout(timeout);
      window.close();
      app.quit();
    } catch (error) { console.error(error); app.exit(1); }
  });
});
require(path.join(asar, 'main.cjs'));

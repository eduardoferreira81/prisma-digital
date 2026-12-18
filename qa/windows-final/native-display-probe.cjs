// Run with pinned Electron. Uses hidden production windows on existing displays.
'use strict';
const { app, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const product = process.env.PRISMA_QA_PRODUCT;
const output = process.env.PRISMA_QA_OUTPUT;
if (!['fieldops', 'changeorder', 'billable'].includes(product) ||
    !output || !path.isAbsolute(output)) throw new Error('Set product and absolute QA output.');
fs.mkdirSync(output, { recursive: true });
app.setPath('appData', fs.mkdtempSync(path.join(output, product + '-profile-')));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
app.once('browser-window-created', (_event, window) => {
  window.show = () => {};
  window.webContents.once('did-finish-load', async () => {
    try {
      const results = [];
      for (const display of screen.getAllDisplays()) {
        const b = display.workArea;
        window.setBounds({ x: b.x + 20, y: b.y + 20,
          width: Math.min(1200, b.width - 40), height: Math.min(750, b.height - 40) });
        let layout;
        for (let i = 0; i < 50; i++) {
          await pause(100);
          layout = await window.webContents.executeJavaScript(
            '({ratio:devicePixelRatio,width:innerWidth,scroll:document.documentElement.scrollWidth,text:document.body.innerText.length,ready:!!document.querySelector("#content h1")})');
          if (Math.abs(layout.ratio - display.scaleFactor) < 0.01 && layout.text > 100 && layout.ready) break;
        }
        assert.ok(Math.abs(layout.ratio - display.scaleFactor) < 0.01, JSON.stringify(layout));
        assert.ok(layout.ready && layout.text > 100 && layout.scroll <= layout.width, JSON.stringify(layout));
        await window.webContents.capturePage();
        await pause(150);
        const shot = await window.webContents.capturePage();
        const image = product + '-' + results.length + '.png';
        fs.writeFileSync(path.join(output, image), shot.toPNG());
        results.push({ scale: display.scaleFactor, ...layout, image });
      }
      fs.writeFileSync(path.join(output, product + '-displays.json'), JSON.stringify(results, null, 2));
      console.log('PASS native displays', product, JSON.stringify(results));
      window.close();
      app.quit();
    } catch (error) {
      console.error(error);
      window.destroy();
      app.exit(1);
    }
  });
});
require(path.resolve(__dirname, '../../products', product, 'desktop/main.cjs'));

// Exercise the production tray adapter with a real Windows BrowserWindow and Tray.
'use strict';
const { app, BrowserWindow, Tray, Menu, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { buildTrayAlerts } = require('../../products/fieldops/desktop/notifications-030.cjs');
const output = process.env.PRISMA_QA_OUTPUT;
if (!path.isAbsolute(output || '')) throw new Error('Set absolute QA output.');
fs.mkdirSync(output, { recursive: true });
const profile = fs.mkdtempSync(path.join(output, 'tray-profile-'));
app.setPath('appData', profile);
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.setName('Prisma FieldOps QA tray probe');
const visualMs = Math.min(10000, Math.max(0, Number(process.env.PRISMA_QA_VISUAL_MS) || 0));
const timeout = setTimeout(() => { console.error('Tray probe timeout'); app.exit(1); }, 40000);
app.whenReady().then(async () => {
  let win, tray, menu, quitRequested = false;
  const icon = nativeImage.createFromPath(path.resolve(__dirname, '../../products/fieldops/assets/prisma-digital-original.png'));
  assert.equal(icon.isEmpty(), false);
  const alerts = buildTrayAlerts({
    Tray: function(image) { tray = new Tray(image); return tray; },
    Menu: { buildFromTemplate: items => { menu = Menu.buildFromTemplate(items); return menu; } },
    iconPath: icon, notify: async () => true, quit: () => { quitRequested = true; },
    setClock: () => 1, clearClock: () => {}
  });
  try {
    win = new BrowserWindow({ width: 680, height: 440, show: false, title: 'Prisma QA tray probe' });
    await win.loadURL('data:text/html,<title>Prisma QA tray probe</title><h1>Fictional QA tray test</h1>');
    win.show();
    const minimized = new Promise(resolve => win.once('minimize', resolve));
    win.minimize();
    await minimized;
    assert.equal(win.isMinimized(), true);
    const settings = { alertNotification: true, alertInTray: true };
    assert.equal(alerts.sync(win, 'live', { settings }), true);
    assert.equal(tray.isDestroyed(), false);
    assert.deepEqual(menu.items.map(item => item.label), ['Open Prisma FieldOps', 'Quit Prisma FieldOps']);
    const bounds = tray.getBounds();
    assert.ok(bounds.width > 0 && bounds.height > 0, 'Windows did not return a tray icon rectangle');
    menu.items[1].click();
    assert.equal(quitRequested, true);
    menu.items[0].click();
    assert.equal(win.isMinimized(), false);
    assert.equal(tray.isDestroyed(), true);
    if (visualMs) await new Promise(resolve => setTimeout(resolve, 6000));
    // Electron emits menu-will-show for Menu.popup(), not Tray.popUpContextMenu().
    let menuShown = false;
    menu.once('menu-will-show', () => { menuShown = true; });
    menu.popup({ window: win });
    await new Promise(resolve => setTimeout(resolve, visualMs || 300));
    menu.closePopup(win);
    assert.equal(menuShown, true, 'Native menu did not open');
    const result = { electron: process.versions.electron, realWindow: true, realTray: true,
      bounds, menuShown, menuLabels: menu.items.map(item => item.label), restore: true, quitCallback: true,
      visualShellInspection: false };
    fs.writeFileSync(path.join(output, 'fieldops-tray.json'), JSON.stringify(result, null, 2));
    clearTimeout(timeout);
  } catch (error) { console.error(error); app.exit(1); return; }
  finally { alerts.stop(); if (win && !win.isDestroyed()) win.destroy(); }
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });

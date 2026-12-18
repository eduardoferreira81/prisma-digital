// Run with the pinned Electron executable and an isolated PRISMA_QA_PROBE_DIR.
const { app, BrowserWindow, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const dir = process.env.PRISMA_QA_PROBE_DIR;
if (!dir || !path.isAbsolute(dir) || !fs.existsSync(dir)) {
  throw new Error('Set PRISMA_QA_PROBE_DIR to an existing absolute QA directory.');
}
app.setPath('userData', path.join(dir, 'electron-profile'));
app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false });
  const printers = await window.webContents.getPrintersAsync();
  const result = {
    displays: screen.getAllDisplays().map(d => ({
      scaleFactor: d.scaleFactor, width: d.bounds.width, height: d.bounds.height
    })),
    pdfPrinterAvailable: printers.some(p => /pdf/i.test(p.name)),
    printerCount: printers.length
  };
  fs.writeFileSync(path.join(dir, 'native-resources.json'), JSON.stringify(result, null, 2));
  window.destroy();
  app.quit();
}).catch(error => {
  fs.writeFileSync(path.join(dir, 'native-probe-error.txt'), String(error));
  app.exit(1);
});

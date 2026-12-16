'use strict';

const path = require('node:path');
const { mkdirSync } = require('node:fs');
const { writeFile } = require('node:fs/promises');
const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, protocol, session, powerMonitor } = require('electron');
const { HOME, isAppUrl, isAppDocument, isDownloadUrl, makeBundleHandler } = require('./protocol.cjs');

const NAME = 'Prisma Billable';
const APP_ID = 'digital.prisma.billable';
const PARTITION = 'persist:prisma-billable';
const WEB = app.isPackaged ? path.join(app.getAppPath(), 'web') : path.resolve(__dirname, '../web');

// The distribution version, executable directory and Start shortcut must never define the data path.
app.setName(NAME);
const profileRoot = path.join(app.getPath('appData'), NAME);
mkdirSync(profileRoot, { recursive: true });
app.setPath('userData', profileRoot);
app.setAppUserModelId(APP_ID);
protocol.registerSchemesAsPrivileged([{
  scheme: 'prisma-billable',
  privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

let win = null;
let pendingPdf = false;
let closing = false;

function installSession(workspace) {
  workspace.protocol.handle('prisma-billable', makeBundleHandler(WEB));
  workspace.setPermissionCheckHandler(() => false);
  workspace.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  workspace.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    callback({ cancel: !isAppUrl(details.url) && !isDownloadUrl(details.url) });
  });
  workspace.on('will-download', (event, item, contents) => {
    if (!win || contents !== win.webContents || !isAppDocument(contents.getURL()) || !isDownloadUrl(item.getURL())) {
      event.preventDefault();
      return;
    }
    // Let Electron prompt with a native Save dialog; never use an app-supplied filesystem path.
    item.setSaveDialogOptions({ title: 'Save from Prisma Billable' });
  });
}

function createWindow() {
  if (win) return;
  closing = false;
  const wcPreference = {
    partition: PARTITION,
    preload: path.join(__dirname, 'preload.cjs'),
    nodeIntegration: false,
    contextIsolation: true,
    sandbox: true,
    webSecurity: true,
    devTools: false,
    webviewTag: false
  };
  win = new BrowserWindow({
    title: NAME, backgroundColor: '#081326', icon: path.join(WEB, 'assets', 'prisma-app-icon.png'),
    width: 1440, height: 920, minWidth: 680, minHeight: 440, show: false, autoHideMenuBar: true,
    webPreferences: wcPreference
  });
  const current = win;
  current.on('page-title-updated', event => event.preventDefault());
  current.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  current.webContents.on('will-navigate', (event, url) => { if (!isAppDocument(url)) event.preventDefault(); });
  current.webContents.on('will-frame-navigate', (event, url, _isInPlace, isMainFrame) => {
    // New Electron uses event details; support the legacy positional arguments for this pinned version.
    const dest = event.url ?? url;
    const main = event.isMainFrame ?? isMainFrame;
    if (!main || !isAppDocument(dest)) event.preventDefault();
  });
  current.webContents.on('will-attach-webview', event => event.preventDefault());
  current.once('ready-to-show', () => { if (!current.isDestroyed()) current.show(); });
  current.on('close', () => { closing = true; });
  current.once('closed', () => { if (win === current) win = null; });
  current.loadURL(HOME).catch(() => {
    if (!closing && !current.isDestroyed()) {
      dialog.showErrorBox('Could not open Prisma Billable', 'Reinstall the application without deleting its workspace. If the problem persists, use your latest Billable backup to recover your data.');
      app.quit();
    }
  });
}

let powerEpoch=0;
function markPowerTransition(){
  powerEpoch++;
  if(win&&!win.isDestroyed())win.webContents.send('prisma-billable:power-transition',powerEpoch);
}
// Electron application preference only; never modify the OS or its registry.
ipcMain.handle('prisma-billable:appearance', (event, mode) => {
  const contents = win?.webContents, frame = event.senderFrame;
  if (!contents || event.sender !== contents || !frame || frame !== contents.mainFrame || !isAppDocument(frame.url))
    throw new Error('Appearance is not available to this page.');
  if (mode !== 'light' && mode !== 'dark' && mode !== 'system')
    throw new TypeError('Invalid appearance mode.');
  nativeTheme.themeSource = mode;
});
ipcMain.handle('prisma-billable:read-power-epoch',event=>{
  const contents=win?.webContents, frame=event.senderFrame;
  if(!contents||event.sender!==contents||!frame||frame!==contents.mainFrame||!isAppDocument(frame.url))throw new Error('Power status is not available to this page.');
  return powerEpoch;
});
ipcMain.handle('prisma-billable:save-report-pdf', async (event, landscape) => {
  const current = win;
  const contents = current?.webContents;
  const frame = event.senderFrame;
  if (!contents || event.sender !== contents || !frame || frame !== contents.mainFrame || !isAppDocument(frame.url)) throw new Error('Report export is not permitted from this page.');
  if (typeof landscape !== 'boolean') throw new TypeError('Report orientation is invalid.');
  if (pendingPdf) return false;
  pendingPdf = true;
  try {
    const pdf = await contents.printToPDF({ landscape, printBackground: true, preferCSSPageSize: true });
    if (current.isDestroyed() || closing) return false;
    const result = await dialog.showSaveDialog(current, {
      title: 'Save report as PDF',
      defaultPath: path.join(app.getPath('documents'), 'Prisma-Billable-Report.pdf'),
      filters: [{ name: 'PDF documents', extensions: ['pdf'] }]
    });
    if (result.canceled || !result.filePath) return false;
    if (path.extname(result.filePath).toLowerCase() !== '.pdf') throw new Error('Use the .pdf file extension.');
    await writeFile(result.filePath, pdf);
    return true;
  } finally {
    pendingPdf = false;
  }
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'File', submenu: [{ role: 'quit', label: 'Exit' }] },
      { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] }
    ]));
    powerMonitor.on('suspend',markPowerTransition);
    powerMonitor.on('resume',markPowerTransition);
    installSession(session.fromPartition(PARTITION));
    createWindow();
  }).catch(() => {
    dialog.showErrorBox('Could not start Prisma Billable', 'The local workspace could not be opened. Close the app and try again. Keep your data and backups.');
    app.quit();
  });
}

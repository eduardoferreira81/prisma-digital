'use strict';

const path = require('node:path');
const { mkdirSync } = require('node:fs');
const { writeFile } = require('node:fs/promises');
const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, protocol, session } = require('electron');
const { HOME, isAppUrl, isAppDocument, isDownloadUrl, makeBundleHandler } = require('./protocol.cjs');

const NAME = 'Prisma ChangeOrder';
const APP_ID = 'digital.prisma.changeorder';
const PARTITION = 'persist:changeorder';
const WEB = app.isPackaged ? path.join(app.getAppPath(), 'web') : path.resolve(__dirname, '../web');

// The distribution version, executable directory and Start shortcut must never define the data path.
app.setName(NAME);
const profileRoot = path.join(app.getPath('appData'), NAME);
mkdirSync(profileRoot, { recursive: true });
app.setPath('userData', profileRoot);
app.setAppUserModelId(APP_ID);
protocol.registerSchemesAsPrivileged([{
  scheme: 'prisma',
  privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

let win = null;
let pendingPdf = false;
let closing = false;

function installSession(workspace) {
  workspace.protocol.handle('prisma', makeBundleHandler(WEB));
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
    item.setSaveDialogOptions({ title: 'Save from Prisma ChangeOrder' });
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
    title: NAME, backgroundColor: nativeTheme.shouldUseDarkColors ? '#081326' : '#edf2f6', icon: path.join(WEB, 'assets', 'prisma-app-icon.png'),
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
      dialog.showErrorBox('Could not open Prisma ChangeOrder', 'Reinstall the application without deleting its workspace. If the problem persists, use your latest ChangeOrder backup to recover your data.');
      app.quit();
    }
  });
}

ipcMain.handle('prisma:apply-theme', (event, mode) => {
  const contents = win?.webContents;
  const frame = event.senderFrame;
  if (!contents || event.sender !== contents || !frame || frame !== contents.mainFrame || !isAppDocument(frame.url))
    throw new Error('Appearance changes are not permitted from this page.');
  if (!['system', 'light', 'dark'].includes(mode)) throw new TypeError('Invalid appearance preference.');
  // This changes Electron's appearance for this app process only.
  nativeTheme.themeSource = mode;
  win.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#081326' : '#edf2f6');
});

ipcMain.handle('prisma:save-report-pdf', async (event, landscape) => {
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
      defaultPath: path.join(app.getPath('documents'), 'Prisma-ChangeOrder-Report.pdf'),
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
    installSession(session.fromPartition(PARTITION));
    createWindow();
  }).catch(() => {
    dialog.showErrorBox('Could not start Prisma ChangeOrder', 'The local workspace could not be opened. Close the app and try again. Keep your data and backups.');
    app.quit();
  });
}

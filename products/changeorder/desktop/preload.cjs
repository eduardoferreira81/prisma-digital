'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prismaDesktop', Object.freeze({
  applyTheme: mode => {
    if (!['system', 'light', 'dark'].includes(mode)) throw new TypeError('Invalid appearance preference.');
    return ipcRenderer.invoke('prisma:apply-theme', mode);
  },
  saveReportPdf: (options) => {
    if (typeof options?.landscape !== 'boolean') throw new TypeError('Report orientation is invalid.');
    return ipcRenderer.invoke('prisma:save-report-pdf', options.landscape);
  }
}));

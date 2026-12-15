'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prismaDesktop', Object.freeze({
  saveReportPdf: (options) => {
    if (typeof options?.landscape !== 'boolean') throw new TypeError('Report orientation is invalid.');
    return ipcRenderer.invoke('prisma-billable:save-report-pdf', options.landscape);
  }
}));

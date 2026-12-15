'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prismaDesktop', Object.freeze({
  readPowerEpoch: () => ipcRenderer.invoke('prisma-billable:read-power-epoch'),
  onPowerTransition: (cb) => {
    if(typeof cb!=='function')throw new TypeError('A callback is required.');
    const recv=(_event,epoch)=>{if(Number.isSafeInteger(epoch)&&epoch>=0)cb(epoch);};
    ipcRenderer.on('prisma-billable:power-transition',recv);
    return () => ipcRenderer.removeListener('prisma-billable:power-transition',recv);
  },
  saveReportPdf: (options) => {
    if (typeof options?.landscape !== 'boolean') throw new TypeError('Report orientation is invalid.');
    return ipcRenderer.invoke('prisma-billable:save-report-pdf', options.landscape);
  }
}));

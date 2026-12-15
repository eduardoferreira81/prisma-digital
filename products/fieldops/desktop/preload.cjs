'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const invoke=(op,...values)=>ipcRenderer.invoke('fieldops:'+op,...values);
const backup=(mode,password)=>invoke('backup',mode,password);
const pickBackup=(mode,password)=>invoke('preview',mode,password);
const restore=(mode,token,rev,password)=>invoke('restore',mode,token,rev,password);
contextBridge.exposeInMainWorld('fieldops',Object.freeze({
 themeGet:()=>invoke('theme-get'),themeSet:mode=>invoke('theme-set',mode),
 load:mode=>invoke('load',mode),
 save:(mode,state,expectedRevision)=>invoke('save',mode,state,expectedRevision),
 selectAttachment:()=>invoke('attachment'),
 saveAttachment:(mode,id)=>invoke('attachment-download',mode,id),
 backup,saveBackup:backup,pickBackup,previewBackup:pickBackup,restore,restoreBackup:restore,
 notifyLocalAlerts:()=>invoke('alerts-notice'),
 recoveryCopies:mode=>invoke('recovery-list',mode),
 exportRecovery:(mode,name)=>invoke('recovery-export',mode,name),
 exportFile:data=>invoke('export',data),
 printPdf:name=>invoke('pdf',name),
 print:()=>invoke('print')
}));

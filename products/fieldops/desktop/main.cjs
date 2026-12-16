'use strict';
const path=require('node:path');
const {readFileSync}=require('node:fs');
const crypto=require('node:crypto');
const {app,BrowserWindow,Menu,protocol,session,ipcMain,dialog,Notification,Tray,nativeTheme,nativeImage}=require('electron');
const {appURL,bundle,HOME,isAppDocument}=require('./protocol.cjs');
const {WorkspaceStore,atomicWrite,readBounded,validateAttachment,filenames,mimeFor,MAX_BACKUP,MAX_ATTACHMENT}=require('./storage.cjs');
const {buildLocalAlertNotifier,buildTrayAlerts}=require('./notifications-030.cjs');
const {collectLocalAlerts}=require('./validators.cjs');
const NAME='Prisma FieldOps 0.4.1 QA';
const APP_ID='digital.prisma.fieldops.qa041';
const WEB=app.isPackaged ? path.join(app.getAppPath(),'build','web') : path.resolve(__dirname,'..');
const modeAllowed=mode=>{if(!['live','demo'].includes(mode)) throw new Error('Choose a valid workspace.');};
app.setName(NAME);
app.setAppUserModelId(APP_ID);
// This QA candidate never opens the previous QA profile or installer stage.
const {createQaProfile}=require('./qa-profile.cjs');
const profile=createQaProfile(app.getPath('appData'));
app.setPath('userData',profile.root);
app.setPath('sessionData',profile.session);
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('no-pings');
protocol.registerSchemesAsPrivileged([{scheme:'prisma-fieldops',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const store=new WorkspaceStore(profile.workspaces);
const appearancePath=path.join(profile.root,'appearance-v1.txt');
const themeModes=new Set(['light','dark','system']);
let selectedTheme='system';
async function loadAppearance(){
 try{
  const stored=(await readBounded(appearancePath,16)).toString('utf8');
  if(themeModes.has(stored)) selectedTheme=stored;
 }catch{/* A missing or unreadable preference leaves the system default. */}
 nativeTheme.themeSource=selectedTheme;
}
let win=null;
let gated=false;
let active=0;
let allowingClose=false;
const ext=(name,ext,fallback)=>filenames(name)&&path.extname(name).toLowerCase()==='.'+ext ? name:fallback;
const menu=()=>Menu.buildFromTemplate([
 {label:'File',submenu:[{role:'quit'}]},
 {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
 {label:'View',submenu:[{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]}
]);
function guarded(key,fn,{exclusive=false}={}) {
 ipcMain.handle('fieldops:'+key,async(event,...args)=>{
  const w=win;
  if(!w || w.isDestroyed() || event.sender!==w.webContents || event.senderFrame!==w.webContents.mainFrame || !isAppDocument(event.senderFrame?.url))
   throw new Error('Command denied for this page.');
  if(exclusive && gated) throw new Error('Finish the open file or print dialog first.');
  if(exclusive) gated=true;
  active++;
  try { return await fn(w,...args); }
  catch(e) {
   if(e?.code) throw new Error(({ENOSPC:'There is not enough disk space. Existing workspace data was not replaced.',EACCES:'Access denied. Choose a file you can read or write.',EPERM:'Windows did not allow access. Close other apps using the file and retry.',EBUSY:'The file is in use. Close it and try again.'})[e.code] || 'File operation failed. Check the file location and try again.');
   throw e;
  } finally { if(exclusive) gated=false; active--; }
 });
}
async function saveDialog(w,bytes,name,suffix,description) {
 const {canceled,filePath}=await dialog.showSaveDialog(w,{title:'Save '+description,defaultPath:path.join(app.getPath('documents'),name),filters:[{name:description,extensions:[suffix]}]});
 if(canceled || !filePath) return null;
 if(path.extname(filePath).toLowerCase()!=='.'+suffix) throw new Error('Use the .'+suffix+' extension.');
 await atomicWrite(filePath,bytes);
 return true;
}
async function pick(w,title,extensions) {
 const {canceled,filePaths}=await dialog.showOpenDialog(w,{title,properties:['openFile','dontAddToRecent'],filters:[{name:title,extensions}]});
 return canceled ? null:filePaths[0]??null;
}
let alertMode=null,modeEpoch=0;
const notifyLocal=buildLocalAlertNotifier({Notification,loadWorkspace:mode=>store.load(mode),
 acceptsWindow:w=>w===win&&alertMode==='live',hasDue:(s,day)=>collectLocalAlerts(s,day,0).rows.length>0});
const trayAlerts=buildTrayAlerts({Tray,Menu,iconPath:nativeImage.createFromBuffer(readFileSync(path.join(WEB,'assets','prisma-digital-original.png'))),notify:notifyLocal,quit:()=>app.quit()});
guarded('load',async(w,mode)=>{
 const epoch=++modeEpoch;alertMode=null;trayAlerts.sync(w,null,null);
 const res=await store.load(mode);if(epoch===modeEpoch){alertMode=mode;trayAlerts.sync(w,mode,res?.state);}return res;
});
guarded('theme-get',()=>selectedTheme);
guarded('theme-set',async(_w,mode)=>{
 if(!themeModes.has(mode))throw new Error('Choose a supported appearance.');
 await atomicWrite(appearancePath,Buffer.from(mode,'utf8'));
 selectedTheme=mode;nativeTheme.themeSource=mode;return selectedTheme;
},{exclusive:true});
guarded('alerts-notice',w=>notifyLocal(w));
guarded('save',async(w,mode,state,rev)=>{const res=await store.save(mode,state,rev);if(w===win&&mode===alertMode)trayAlerts.sync(w,mode,state);return res;});
guarded('attachment',async(w)=>{
 const f=await pick(w,'Image or PDF attachments',['png','jpg','jpeg','webp','pdf']);
 if(!f) return null;
 const bytes=await readBounded(f,MAX_ATTACHMENT), name=path.basename(f);
 const a={id:crypto.randomUUID(),name,mime:mimeFor(name),size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.toString('base64')};
 validateAttachment(a);
 return a;
},{exclusive:true});
guarded('attachment-download',async(w,mode,id)=>{
 const data=await store.load(mode);
 const a=data?.state.attachments.find(row=>row.id===id);
 if(!a) throw new Error('Attachment not found.');
 return saveDialog(w,validateAttachment(a),a.name,path.extname(a.name).slice(1).toLowerCase(),'attachment');
},{exclusive:true});
guarded('backup',async(w,mode,password)=>{
 modeAllowed(mode);
 const bytes=await store.backup(mode,password);
 const day=new Date().toISOString().slice(0,10);
 return saveDialog(w,bytes,'Prisma-FieldOps-'+mode+'-'+day+'.pfbak','pfbak','FieldOps backup');
},{exclusive:true});
guarded('preview',async(w,mode,password)=>{
 modeAllowed(mode);
 const f=await pick(w,'FieldOps backup',['pfbak']);
 return f ? store.preview(mode,await readBounded(f,MAX_BACKUP),password):null;
},{exclusive:true});
guarded('restore',async(w,mode,token,expectedRevision,checkpointPassword)=>{
 const res=await store.restore(mode,token,expectedRevision,{protect:true,checkpointPassword});
 if(w===win&&mode===alertMode)trayAlerts.sync(w,mode,res.state);return res;
});
guarded('recovery-list',(_w,mode)=>store.recoveryCopies(mode));
guarded('recovery-export',async(w,mode,name)=>saveDialog(w,await store.recoveryCopy(mode,name),name,'pfbak','FieldOps encrypted safety copy'),{exclusive:true});
guarded('export',(w,data)=>{
 if(!data||data.mime!=='text/csv'||typeof data.content!=='string'||Buffer.byteLength(data.content)>24*1024*1024) throw new Error('Choose CSV with up to 24 MiB of text.');
 return saveDialog(w,Buffer.from(data.content,'utf8'),ext(data.name,'csv','Prisma-FieldOps-Report.csv'),'csv','CSV report');
},{exclusive:true});
guarded('pdf',async(w,name)=>{
 const pdf=await w.webContents.printToPDF({printBackground:true,preferCSSPageSize:true});
 return saveDialog(w,pdf,ext(name,'pdf','Prisma-FieldOps-Report.pdf'),'pdf','PDF report');
},{exclusive:true});
guarded('print',(w)=>new Promise((resolve,reject)=>w.webContents.print({silent:false,printBackground:true},(ok,why)=>ok?resolve(true):/^(?:print job )?cancell?ed$/i.test(why??'')?resolve(null):reject(new Error('Printing did not complete.')))),{exclusive:true});
function makeWindow(partition) {
 win=new BrowserWindow({
  title:NAME,width:1440,height:920,minWidth:800,minHeight:520,show:false,autoHideMenuBar:true,
  backgroundColor:nativeTheme.shouldUseDarkColors?'#0a1220':'#edf3f7',icon:path.join(WEB,'assets','prisma-digital-original.png'),
  webPreferences:{session:partition,preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,devTools:false,webviewTag:false,spellcheck:false}
 });
 const w=win;
 w.on('page-title-updated',e=>e.preventDefault());
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 const block=e=>e.preventDefault();
 w.webContents.on('will-navigate',block);
 w.webContents.on('will-frame-navigate',block);
 w.webContents.on('will-redirect',block);
 w.webContents.on('will-attach-webview',block);
 w.on('close',e=>{
  if(active && !allowingClose) { e.preventDefault(); dialog.showMessageBoxSync(w,{type:'info',message:'Finish the active file operation before closing Prisma FieldOps.'}); }
 });
 for(const event of ['minimize','restore','show'])w.on(event,()=>trayAlerts.reconcile());
 w.once('closed',()=>{if(win===w){win=null;alertMode=null;trayAlerts.stop();}});
 w.once('ready-to-show',()=>{if(!w.isDestroyed()) w.show();});
 return w.loadURL(HOME);
}
if(!app.requestSingleInstanceLock()) app.quit();
else {
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();}});
 app.on('window-all-closed',()=>app.quit());
 app.on('will-quit',()=>trayAlerts.stop());
 app.whenReady().then(async()=>{
  const ses=session.fromPartition('fieldops-isolated');
  ses.protocol.handle('prisma-fieldops',await bundle(WEB));
  ses.setPermissionCheckHandler(()=>false);
  ses.setPermissionRequestHandler((_wc,_perm,callback)=>callback(false));
  ses.setDevicePermissionHandler(()=>false);
  ses.webRequest.onBeforeRequest({urls:['<all_urls>']},(details,cb)=>cb({cancel:!appURL(details.url) && !details.url.startsWith('data:image/') && !details.url.startsWith('blob:prisma-fieldops://app/')}));
  ses.on('will-download',e=>e.preventDefault());
  Menu.setApplicationMenu(menu());
  await store.purgeStages();
  await loadAppearance();
  await makeWindow(ses);
 }).catch(()=>{
  allowingClose=true;
  dialog.showErrorBox('Could not open Prisma FieldOps','Reinstall the application without removing its workspace. Keep any backups for recovery.');
  app.quit();
 });
}

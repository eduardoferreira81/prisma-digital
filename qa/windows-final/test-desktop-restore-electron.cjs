// Integration test for the production ChangeOrder/Billable Electron main and
// renderer. Only the download destination is supplied by the test.
'use strict';
const {app}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const product=process.env.PRISMA_QA_PRODUCT,out=process.env.PRISMA_QA_OUTPUT;
if(!['changeorder','billable'].includes(product)||!out)throw Error('Set QA product and output');
const scale=process.env.PRISMA_QA_SCALE;
if(scale)app.commandLine.appendSwitch('force-device-scale-factor',scale);
fs.mkdirSync(out,{recursive:true});
const scratch=fs.mkdtempSync(path.join(out,product+'-desktop-'));
app.setPath('appData',scratch);
const backup=path.join(scratch,product+(product==='billable'?'.pbak':'.pcobak'));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(w,expr){
 for(let i=0;i<200;i++){if(await w.webContents.executeJavaScript(expr))return;await pause(100);}
 throw Error('Timed out: '+expr);
}
app.once('browser-window-created',(_event,w)=>{
 // Exercise the production window without taking over the user's desktop.
 w.show=()=>{};
 w.webContents.session.on('will-download',(_event,item)=>{
  item.setSavePath(backup);
 });
 w.webContents.once('did-finish-load',()=>run(w).catch(e=>{console.error(e);w.destroy();app.exit(1);}));
});
async function run(w){
 const js=s=>w.webContents.executeJavaScript(s);
 const click=label=>js("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(label)+").click()");
 await wait(w,"!!document.querySelector('nav button')");
 const initial=await js(`(async()=>{
  const storage=await import('/lib/storage.mjs');
  const domain=await import('${product==='billable'?'/lib/workspace.mjs':'/lib/domain.mjs'}');
  const data=domain.${product==='billable'?'demoWorkspace':'demoData'}();
  const attachment=await storage.readAttachment(new File(['Synthetic QA attachment'],'qa.txt',{type:'text/plain'}));
  ${product==='billable'?'data.expenses[0].attachment=attachment;':'data.orders[0].attachments=[attachment];'}
  await storage.save(data,0);
  return true;
 })()`);
 assert.equal(initial,true);
 await w.loadURL(product==='billable'?'prisma-billable://app/':'prisma://changeorder/');
 await wait(w,"!!document.querySelector('nav button')");
 await click(product==='billable'?'Settings & Backup':'Settings & backup');
 await wait(w,"!!Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(product==='billable'?'Download full backup':'Download verified backup')+")");
 if(scale){
  const layout=await js("({ratio:devicePixelRatio,width:innerWidth,scroll:document.documentElement.scrollWidth})");
  assert.ok(Math.abs(layout.ratio-Number(scale))<0.01&&layout.scroll<=layout.width,JSON.stringify(layout));
  await w.webContents.capturePage();await pause(150);
  fs.writeFileSync(path.join(out,product+'-settings-'+scale+'.png'),(await w.webContents.capturePage()).toPNG());
  console.log('Renderer scale',product,scale,JSON.stringify(layout));
 }
 await click(product==='billable'?'Download full backup':'Download verified backup');
 for(let i=0;i<200&&!fs.existsSync(backup);i++)await pause(100);
 assert.ok(fs.existsSync(backup),'Backup download missing');
 await pause(700);
 const snapshot=await js(`(async()=>{
  const s=await import('/lib/storage.mjs'),d=await import('${product==='billable'?'/lib/workspace.mjs':'/lib/domain.mjs'}');
  const current=await s.load();
  const a=${product==='billable'?'current.data.expenses[0].attachment':'current.data.orders[0].attachments[0]'};
  const bytes=await a.data.text();
  await s.save(d.${product==='billable'?'emptyWorkspace':'emptyData'}(),current.revision);
  return bytes;
 })()`);
 assert.equal(snapshot,'Synthetic QA attachment');
 await w.loadURL(product==='billable'?'prisma-billable://app/':'prisma://changeorder/');
 await wait(w,"!!document.querySelector('nav button')");
 await click(product==='billable'?'Settings & Backup':'Settings & backup');
 await wait(w,"!!document.querySelector('input[type=file]')");
 const bytes=fs.readFileSync(backup).toString('base64');
 await js(`(()=>{const b=Uint8Array.from(atob('${bytes}'),c=>c.charCodeAt(0));
  const input=document.querySelector('${product==='billable'?'input[aria-label="Billable backup file"]':'#restore-file'}'),dt=new DataTransfer();
  dt.items.add(new File([b],'${path.basename(backup)}',{type:'application/octet-stream'}));
  input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await click('Verify and restore');
 try{await wait(w,"!!document.querySelector('dialog[open]')");}
 catch(e){
  console.error('Restore UI:',await js("JSON.stringify({text:document.body.innerText.slice(-3500),inputs:Array.from(document.querySelectorAll('input[type=file]')).map(i=>({id:i.id,name:i.name,count:i.files.length}))})"));
  throw e;
 }
 await click(product==='billable'?'Replace workspace':'Replace with backup');
 await wait(w,"document.body.innerText.includes("+JSON.stringify(product==='billable'?'Backup restored.':'Backup restored and saved.')+")");
 await w.loadURL(product==='billable'?'prisma-billable://app/':'prisma://changeorder/');
 await wait(w,"!!document.querySelector('nav button')");
 const restored=await js(`(async()=>{
  const x=await (await import('/lib/storage.mjs')).load();
  const a=${product==='billable'?'x.data.expenses[0]?.attachment':'x.data.orders[0]?.attachments[0]'};
  return a?.data instanceof Blob?await a.data.text():null;
 })()`);
 assert.equal(restored,'Synthetic QA attachment');
 console.log('PASS',product,'production Electron main, backup UI, restore UI, attachment bytes, reload and normal quit');
 w.close();app.quit();
}
require(path.resolve(__dirname,'../../products',product,'desktop/main.cjs'));

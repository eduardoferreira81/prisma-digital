'use strict';
// Native print-dialog integration test with an isolated fictional workspace.
const {app}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const out=process.env.PRISMA_QA_OUTPUT;
if(!out||!path.isAbsolute(out))throw Error('Set an absolute QA output directory.');
fs.mkdirSync(out,{recursive:true});
app.setPath('appData',fs.mkdtempSync(path.join(out,'print-native-')));
const timeout=setTimeout(()=>{console.error('Native print timeout');app.exit(1);},180000);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
app.once('browser-window-created',(_event,w)=>{
 const original=w.webContents.print.bind(w.webContents);
 w.webContents.print=(options,callback)=>original(options,(ok,reason)=>{
  fs.writeFileSync(path.join(out,'native-print-result.json'),JSON.stringify({electron:process.versions.electron,success:ok,reason:reason||null,options},null,2));
  callback(ok,reason);
  clearTimeout(timeout);
  setTimeout(()=>{if(!w.isDestroyed())w.close();app.exit(ok?0:1);},500);
 });
 w.webContents.once('did-finish-load',async()=>{
  try{
   const js=s=>w.webContents.executeJavaScript(s);
   async function wait(s){for(let i=0;i<100;i++){if(await js(s))return;await pause(100);}throw Error('Timed out '+s);}
   await wait("!!document.querySelector('[data-act=\"page:reports\"]')");
   await js("document.getElementById('demo-mode').click()");
   await wait("document.getElementById('breadcrumb').textContent.includes('Fictional demo')");
   await js("document.querySelector('[data-act=\"page:reports\"]').click()");
   await wait("!!document.querySelector('[data-act=\"report-print\"]')");
   await js("document.querySelector('[data-act=\"report-print\"]').click()");
  }catch(e){console.error(e);clearTimeout(timeout);app.exit(1);}
 });
});
require(path.resolve(__dirname,'../../products/fieldops/desktop/main.cjs'));

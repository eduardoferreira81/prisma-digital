'use strict';
// Run with the pinned Electron executable. All app data is redirected to QA.
const {app}=require('electron');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const disk=require('original-fs');
const {PRISMA_QA_PRODUCT:product,PRISMA_QA_ASAR:asar,PRISMA_QA_SHA256:hash,PRISMA_QA_OUTPUT:output}=process.env;
if(!['fieldops','changeorder','billable'].includes(product)||!path.isAbsolute(asar||'')||
   !path.isAbsolute(output||'')||! /^[a-f0-9]{64}$/i.test(hash||'')) throw Error('Invalid QA parameters.');
if(crypto.createHash('sha256').update(disk.readFileSync(asar)).digest('hex')!==hash.toLowerCase())throw Error('ASAR hash mismatch.');
fs.mkdirSync(output,{recursive:true});
const profile=fs.mkdtempSync(path.join(output,product+'-resource-'));
app.setPath('appData',profile);app.setPath('userData',profile);app.setPath('sessionData',profile);
Object.defineProperty(app,'isPackaged',{value:true,configurable:true});
app.getAppPath=()=>asar;
let samples=[],started=Date.now();
function sample(){
 if(!app.isReady())return;
 const metrics=app.getAppMetrics();
 samples.push({ms:Date.now()-started,cpuPercent:metrics.reduce((s,m)=>s+(m.cpu?.percentCPUUsage||0),0),
  workingSetKiB:metrics.reduce((s,m)=>s+(m.memory?.workingSetSize||0),0),processes:metrics.length});
}
function diskSize(dir){let bytes=0,files=0;for(const e of fs.readdirSync(dir,{withFileTypes:true})){
 const f=path.join(dir,e.name);if(e.isDirectory()){const s=diskSize(f);bytes+=s.bytes;files+=s.files;}
 else if(e.isFile()){bytes+=fs.statSync(f).size;files++;}}
 return {bytes,files};}
function workload(p){
 return (async()=>{
  const start=performance.now();let revision=0,records;
  if(p==='fieldops'){
   const {seedDemo}=await import('/src/demo.mjs');const state=seedDemo();records=state.jobs.length;
   for(let i=0;i<40;i++){state.revision=revision+1;const saved=await window.fieldops.save('demo',state,revision);revision=saved.revision;
    const read=await window.fieldops.load('demo');if(read.revision!==revision||read.state.jobs.length!==records)throw Error('FieldOps data mismatch');}
  }else{
   const storage=await import('/lib/storage.mjs');
   const state=p==='changeorder'?(await import('/lib/domain.mjs')).demoData():(await import('/lib/workspace.mjs')).demoWorkspace();
   records=p==='changeorder'?state.orders.length:state.entries.length;
   for(let i=0;i<40;i++){revision=await storage.save(state,revision);const read=await storage.load();
    if(read.revision!==revision||(p==='changeorder'?read.data.orders.length:read.data.entries.length)!==records)throw Error('IndexedDB data mismatch');}
  }
  return {iterations:40,records,revision,elapsedMs:Math.round(performance.now()-start)};
 })();
}
const interval=setInterval(sample,100);
const timeout=setTimeout(()=>{console.error('Resource probe timeout');app.exit(1);},120000);
app.on('browser-window-created',(_e,w)=>{
 w.show=()=>{};
 w.webContents.once('did-finish-load',async()=>{
  try{
   sample();const startupMs=Date.now()-started;
   const result=await w.webContents.executeJavaScript('('+workload.toString()+')('+JSON.stringify(product)+')');
   sample();clearInterval(interval);clearTimeout(timeout);
   const peak={cpuPercent:Math.max(...samples.map(s=>s.cpuPercent)),workingSetKiB:Math.max(...samples.map(s=>s.workingSetKiB)),processes:Math.max(...samples.map(s=>s.processes))};
   fs.writeFileSync(path.join(output,product+'-resources.json'),JSON.stringify({product,electron:process.versions.electron,
    asarSha256:hash.toLowerCase(),startupMs,workload:result,peak,profileDisk:diskSize(profile),samples},null,2)+'\n');
   w.close();app.quit();
  }catch(e){console.error(e);app.exit(1);}
 });
});
require(path.join(asar,'main.cjs'));

'use strict';
// Real, packaged Electron smoke/regression. Run on an isolated Linux virtual
// display. Windows automatic installer checks are separate (docs/QA-WINDOWS.md).
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {test}=require('node:test');
const {execFileSync}=require('node:child_process');
const { _electron }=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const V1=process.env.CO_DESKTOP_EXEC;
const V2=process.env.CO_DESKTOP_UPDATE_EXEC;
const scratchArg=process.env.CO_DESKTOP_DIRECTORY;
if(process.platform!=='linux'||!V1||!scratchArg) throw Error('Run in Linux and supply CO_DESKTOP_EXEC and an empty CO_DESKTOP_DIRECTORY.');

test('bundled desktop process, clean profile, backup PDF and data after new process', {timeout:65000},async()=>{
  const scratch=await fs.mkdtemp(path.join(scratchArg,'changeorder-desktop-'));
  let app;
  async function launch(executable,profile) {
    const home=path.join(scratch,profile);
    await fs.mkdir(home,{recursive:true,mode:0o700});
    app=await _electron.launch({executablePath:executable,args:['--disable-dev-shm-usage','--disable-gpu','--no-sandbox'],env:{...process.env,XDG_CONFIG_HOME:home},timeout:12000});
    const p=await app.firstWindow({timeout:12000});
    p.setDefaultTimeout(8000);
    await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    console.log('Runtime:',await app.evaluate(({app})=>({version:app.getVersion(),runtime:process.versions.electron,userData:app.getPath('userData')})));
    assert.equal(p.url(),'prisma://changeorder/');
    assert.equal(await p.evaluate(()=>window.isSecureContext && !window.require && !!globalThis.indexedDB),true);
    assert.equal(await app.evaluate(({app})=>app.getPath('userData')),path.join(home,'Prisma ChangeOrder'));
    return p;
  }
  const nav=(p,label)=>p.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:label,exact:true}).click();
  const btn=(p,name)=>p.getByRole('button',{name,exact:true}).click();
  async function load(p){return p.evaluate(async()=> {
    const result=await (await import('/lib/storage.mjs')).load();
    for(const order of result.data.orders) for(const item of order.attachments??[]){
      if(item.data instanceof Blob){
        const bytes=new Uint8Array(await item.data.arrayBuffer());
        item.data='data:'+item.type+';base64,'+btoa(String.fromCharCode(...bytes));
      }
    }
    return result;
  });}
  const pdf=path.join(scratch,'report.pdf');
  const backup=path.join(scratch,'downloaded-backup');
  const errors=[];
  try{
    const p=await launch(V1,'profile-one');
    p.on('pageerror',e=>errors.push(e.message));
    assert.equal((await load(p)).revision,0);
    await btn(p,'Explore sample data');await nav(p,'Reports');
    // Stub only native Save dialog selections for unattended test. Actual PDF bytes
    // are produced by Electron IPC printToPDF, not a browser-generated test fixture.
    await app.evaluate(({dialog},dest)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});},pdf);
    await btn(p,'Save as PDF');
    await p.getByText('PDF saved.').waitFor();
    assert.equal((await fs.readFile(pdf)).subarray(0,5).toString(),'%PDF-');
    assert.match(execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'}),/Financial Summary/);
    await btn(p,'Exit demo');assert.equal((await load(p)).revision,0);
    await p.evaluate(async()=>{
      const {demoData}=await import('/lib/domain.mjs');
      const {save,readAttachment,load}=await import('/lib/storage.mjs');
      const data=demoData();
      data.orders[0].attachments=[await readAttachment(new File(['audit photo notes'],'notes.txt',{type:'text/plain'}))];
      await save(data,0);
    });
    const state=await load(p);
    assert.equal(state.data.orders[0].attachments[0].data,'data:text/plain;base64,YXVkaXQgcGhvdG8gbm90ZXM=');
    // Bypass only the unautomatable save-dialog selection in this harness.
    await app.evaluate(({session},dest)=>{
      session.fromPartition('persist:changeorder').on('will-download',(_event,item)=>item.setSavePath(dest));
    },backup);
    await p.reload();
    await nav(p,'Settings & backup');
    await p.getByText('Desktop app: files are available offline.').waitFor();
    await btn(p,'Download verified backup');
    const waitUntil=Date.now()+5000;
    while(Date.now()<waitUntil){if((await fs.stat(backup).catch(()=>null))?.size>50)break;await new Promise(r=>setTimeout(r,100));}
    const bytes=await fs.readFile(backup);
    const binary=bytes.subarray(0,28).toString()==='PRISMA-CHANGEORDER-BACKUP-2\n';
    assert(binary?bytes.includes('audit photo notes'):bytes.includes('YXVkaXQgcGhvdG8gbm90ZXM='));
    await p.getByText('Backup download started.',{exact:false}).first().waitFor();
    const savedBackup=await load(p);
    const namedBackup=backup+(binary?'.pcobak':'.json');
    await fs.rename(backup,namedBackup);
    await app.close();app=undefined;
    const after=await launch(V2||V1,'profile-one');
    assert.deepEqual(await load(after),savedBackup);
    await nav(after,'Change orders');await btn(after,'Move sink supply lines');
    await after.getByText('notes.txt',{exact:true}).waitFor();
    console.log(V2?'Data survived launching a different supplied bundle with the same profile.':'Data survived process exit and relaunch (same bundle; not an upgrade test).');
    await app.close();app=undefined;
    const q=await launch(V2||V1,'profile-two');
    assert.equal((await load(q)).revision,0);
    await nav(q,'Settings & backup');
    await q.locator('#restore-file').setInputFiles(namedBackup);
    await btn(q,'Verify and restore');await q.getByRole('dialog').getByRole('button',{name:'Replace with backup',exact:true}).click();
    await q.getByText('Backup restored and saved.').waitFor();
    assert.deepEqual((await load(q)).data,savedBackup.data);
    assert.deepEqual(errors,[]);
  }finally{
    await app?.close().catch(()=>{});
    await fs.rm(scratch,{recursive:true,force:true});
  }
});

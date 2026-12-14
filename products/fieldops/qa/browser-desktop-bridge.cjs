'use strict';
/* Browser + real workspace store integration; a replaced transport/file dialog is NOT Electron/Windows execution. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const http=require('node:http'),fs=require('node:fs'),fsp=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const {bundle,HOME}=require('../desktop/protocol.cjs');
const ROOT=path.resolve(__dirname,'..');
(async()=>{
 const temp=await fsp.mkdtemp(path.join(os.tmpdir(),'fieldops-bridge-test-'));
 const store=new WorkspaceStore(temp);
 const fixture=fs.readFileSync(path.join(ROOT,'assets','prisma-digital-original.png'));
 const logo={id:'qa-logo',name:'qa-logo.png',mime:'image/png',size:fixture.length,sha256:crypto.createHash('sha256').update(fixture).digest('hex'),bytes:fixture.toString('base64')};
 const handler=await bundle(ROOT);
 const server=http.createServer(async(req,res)=>{
  try {
   const r=await handler({url:new URL(req.url.slice(1),HOME).toString(),method:req.method});
   res.writeHead(r.status,Object.fromEntries(r.headers));
   res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const pg=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];pg.on('pageerror',e=>errors.push(e.message));
  let bytes=null;
  const methods={load:(...a)=>store.load(...a),save:(...a)=>store.save(...a),selectAttachment:()=>logo,
   backup:async(mode,pw)=>{bytes=await store.backup(mode,pw);return true},
   pickBackup:(mode,pw)=>store.preview(mode,bytes,pw),restore:(...a)=>store.restore(...a)};
  await pg.exposeFunction('qaBinding',(op,args)=>methods[op](...args));
  await pg.addInitScript(()=>Object.defineProperty(window,'fieldops',{value:Object.freeze(Object.fromEntries(
   ['load','save','selectAttachment','backup','pickBackup','restore'].map(k=>[k,(...a)=>window.qaBinding(k,a)])))}));
  const by=(name)=>pg.getByRole('button',{name,exact:true});
  const form=pg.locator('#modal-form');
  const fill=(name,text)=>form.locator('[name="'+name+'"]').fill(text);
  const submit=()=>form.locator('button[type=submit]').click();
  await pg.goto('http://127.0.0.1:'+server.address().port);
  await pg.getByText('Offline desktop',{exact:false}).waitFor();
  await by('Customers & locations').click();
  await by('New customer').click();
  await fill('name','Fictional Desktop Bridge Customer');
  await submit();await pg.getByText('Fictional Desktop Bridge Customer',{exact:true}).waitFor();
  assert.equal((await store.load('live')).state.customers[0].name,'Fictional Desktop Bridge Customer');
  await by('Settings & backup').click();
  await by('Set report logo').click();
  await pg.waitForFunction(()=>document.querySelector('#notice').textContent.includes('logo'));
  assert.equal((await store.load('live')).state.attachments[0].sha256,logo.sha256);
  await by('Export backup').click();
  await fill('password','QA password not used with actual data');
  await submit();await pg.getByText('Portable backup saved.',{exact:true}).waitFor();
  await by('Edit workspace').click();await fill('company','Temporary edit');await submit();
  await pg.waitForFunction(()=>!document.querySelector('dialog').open);
  assert.equal((await store.load('live')).state.settings.company,'Temporary edit');
  await by('Inspect & restore').click();
  await fill('password','wrong');
  await submit();await pg.getByText('Incorrect password or damaged backup.',{exact:false}).waitFor();
  await fill('password','QA password not used with actual data');
  await submit();await pg.getByText('Confirm replacement',{exact:true}).waitFor();
  assert.equal((await store.load('live')).state.settings.company,'Temporary edit');
  await fill('confirm','RESTORE');await submit();
  await pg.getByText('Workspace restored after validation.',{exact:true}).waitFor();
  const restored=(await store.load('live')).state;
  assert.equal(restored.settings.company,'');
  assert.equal(restored.attachments[0].sha256,logo.sha256);
  assert.equal(await store.load('demo'),null);
  await pg.reload();await by('Customers & locations').click();await pg.getByText('Fictional Desktop Bridge Customer',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: Chromium + real Node workspace store through test transport: UI save/reopen, isolated workspaces, company logo attachment, encrypted backup, wrong-password error, safe preview and confirmation, restore and SHA-256 preservation.');
  console.log('This substitutes the Electron transport and native dialogs; Windows and Electron runtime were not executed.');
 } finally {
  if(browser) await browser.close();server.close();await fsp.rm(temp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const home='http://127.0.0.1:48732/';
const password='Backup fixture only 🔒';
const receipt='synthetic receipt for security journey';
const nav=p=>p.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'Settings & Backup',exact:true});
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const field=(root,name)=>root.locator('input[type=password][name='+name+']');

test('Password backup UI creates a protected file, verifies it offline and restores only after a successful transaction',{timeout:40000},async t=>{
 let b;
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 try{
  assert.match(String((await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]))[0]),/Prisma Billable:/);
  b=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const from=await b.newContext({acceptDownloads:true}), to=await b.newContext();
  const a=await from.newPage(), r=await to.newPage();
  const errors=[], nonLocal=[];
  for(const p of [a,r]){
   p.setDefaultTimeout(5000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',request=>{if(/^https?:/.test(request.url())&&!request.url().startsWith(home))nonLocal.push(request.url());});
   await p.goto(home);
  }
  await a.evaluate(async value=>{
   const {load,save,readAttachment}=await import('/lib/storage.mjs'),{data,revision}=await load();
   data.clients.push({id:'new',name:'Confidential Studio'});
   data.projects.push({id:'new-project',name:'Source project',clientId:'new',pricing:'hourly'});
   data.expenses.push({id:'new-expense',projectId:'new-project',date:'2026-12-12',cents:4200,category:'Tools',
     description:'Synthetic receipt',reimbursable:false,attachment:await readAttachment(new File([value],'expense.txt',{type:'text/plain'}))});
   await save(data,revision);
  },receipt);
  await r.evaluate(async()=>{
   const {load,save}=await import('/lib/storage.mjs'),{data,revision}=await load();
   data.clients.push({id:'prior',name:'Receiver’s existing client'});
   await save(data,revision);
  });
  for(const p of [a,r]){await p.reload();await nav(p).click();}
  await from.setOffline(true);await to.setOffline(true);
  await button(a,'Back up with password').click();
  const create=a.getByRole('dialog');
  if(process.env.EVIDENCE_DIR){
   await fs.mkdir(process.env.EVIDENCE_DIR,{recursive:true});
   await a.screenshot({path:path.join(process.env.EVIDENCE_DIR,'backup-password-dialog.png')});
  }
  await field(create,'password').fill(password);
  await field(create,'confirm').fill(password);
  const [dl]=await Promise.all([a.waitForEvent('download'),button(create,'Download encrypted backup').click()]);
  assert.match(dl.suggestedFilename(),/\.pbak$/);
  const bytes=await fs.readFile(await dl.path());
  assert.equal(bytes.subarray(0,28).toString(),'PRISMA-BILLABLE-PROTECTED-1\n');
  assert.equal(bytes.includes(receipt),false);
  const load=r=>r.evaluate(async()=>{
   const {data,revision}=await (await import('/lib/storage.mjs')).load();
   return {revision,client:data.clients[0].id,receipt:data.expenses[0]?await data.expenses[0].attachment.data.text():null};
  });
  const open=async()=>{
   await r.locator('[name=backupFile]').setInputFiles({name:'protected.pbak',mimeType:'application/octet-stream',buffer:bytes});
   await button(r,'Verify and restore').click();
   return r.getByRole('dialog');
  };
  let verify=await open();
  await field(verify,'password').fill('incorrect passphrase');
  await button(verify,'Unlock backup').click();
  await verify.getByText(/password is incorrect or the protected backup was altered/i).waitFor();
  assert.deepEqual(await load(r),{revision:1,client:'prior',receipt:null});
  await field(verify,'password').fill(password);
  await button(verify,'Unlock backup').click();
  await button(r.getByRole('dialog'),'Replace workspace').waitFor();
  assert.deepEqual(await load(r),{revision:1,client:'prior',receipt:null});
  await r.evaluate(()=>{
   window.restorePut=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(){throw new DOMException('Injected quota failure','QuotaExceededError');};
  });
  await button(r.getByRole('dialog'),'Replace workspace').click();
  await r.getByRole('dialog').getByText(/no room to save/).waitFor();
  assert.deepEqual(await load(r),{revision:1,client:'prior',receipt:null});
  await r.evaluate(()=>{IDBObjectStore.prototype.put=window.restorePut;delete window.restorePut;});
  await button(r.getByRole('dialog'),'Replace workspace').click();
  await r.getByText('Backup restored.',{exact:true}).waitFor();
  assert.deepEqual(await load(r),{revision:2,client:'new',receipt});
  assert.deepEqual(nonLocal,[]);assert.deepEqual(errors,[]);
  t.diagnostic('Chromium '+b.version()+': protected download and restore worked offline; incorrect password and simulated storage quota kept the prior revision.');
 }finally{await b?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

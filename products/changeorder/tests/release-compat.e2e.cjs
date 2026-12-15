'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),{createServer}=require('node:http');
const fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
test('real 1.1.0 browser workspace and .pcobak independently migrate to 1.1.1',{skip:!process.env.CO_PREVIOUS_WEB,timeout:40000},async()=>{
 const prior=path.resolve(process.env.CO_PREVIOUS_WEB),newWeb=path.resolve(__dirname,'../web');
 let root=prior;
 const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'};
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end();return;}
  try{res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await fs.readFile(file));}
  catch{res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true}).click();
 const control=(page,name)=>page.getByRole('button',{name,exact:true});
 const observe=p=>p.evaluate(async()=> {
  const {data}=await (await import('/lib/storage.mjs')).load(),o=data.orders[0];
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await o.attachments[0].data.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
  return {project:data.projects[0].name,order:o.title,bill:o.bills[0].cents,receipt:o.receipts[0].cents,digest,
    history:o.events.map(({status,at,actor,notes,approvedCents})=>({status,at,actor,notes,approvedCents})),
    priorOptional:Object.hasOwn(o,'actualCostCents')||Object.hasOwn(o,'approvalDueDate'),contract:Object.hasOwn(data.projects[0],'contractRevenueCents')};
 });
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const ctx=await browser.newContext({serviceWorkers:'block',acceptDownloads:true});
  const p=await ctx.newPage();await p.goto(origin);await p.locator('.rail-footer').getByText(/1\.1\.0/).waitFor();
  await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await p.evaluate(async()=>{
   const {demoData}=await import('/lib/domain.mjs'), {save,readAttachment}=await import('/lib/storage.mjs');
   const data=demoData();
   data.orders[0].attachments=[await readAttachment(new File(['prior private fixture'],'before.txt',{type:'text/plain'}))];
   await save(data,0);
  });
  await p.reload();const before=await observe(p);
  assert.ok(before.history.some(e=>e.status==='Approved'&&Number.isSafeInteger(e.approvedCents)));
  assert.ok(before.history.some(e=>e.status==='Completed'));
  assert.equal(before.priorOptional,false);assert.equal(before.contract,false);
  await nav(p,'Settings & backup');
  const [file]=await Promise.all([p.waitForEvent('download'),control(p,'Download verified backup').click()]);
  const bytes=await fs.readFile(await file.path());
  root=newWeb;
  await p.reload();await p.locator('.rail-footer').getByText(/1\.1\.1/).waitFor();
  await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  assert.deepEqual(await observe(p),before);
  await ctx.close();
  const clean=await browser.newContext({serviceWorkers:'block'}),q=await clean.newPage();
  await q.goto(origin);await nav(q,'Settings & backup');
  await q.locator('#restore-file').setInputFiles({name:'from-1-1-0.pcobak',mimeType:'application/octet-stream',buffer:bytes});
  await control(q,'Verify and restore').click();await control(q.getByRole('dialog'),'Replace with backup').click();
  await q.getByText('Backup restored and saved.',{exact:true}).waitFor();
  await q.reload();assert.deepEqual(await observe(q),before);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});

'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),{spawn}=require('node:child_process'),{once}=require('node:events'),f=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:48731/';
test('browser: edit approval target, overdue prioritization, monthly totals, reload, backup and restore',{timeout:60000},async()=>{
 const server=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 let browser;
 try{
  assert.match(await Promise.race([once(server.stdout,'data'),once(server.stderr,'data')]).then(x=>String(x[0])),/Prisma ChangeOrder:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
  const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:980}});
  const page=await ctx.newPage();page.setDefaultTimeout(8000);
  const click=(name,p=page)=>p.getByRole('button',{name,exact:true}).click();
  const nav=(name,p=page)=>click(name,p.getByRole('navigation',{name:'Main navigation'}));
  await page.goto(origin);await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  const fixture=await page.evaluate(async()=>{
   const {load,save}=await import('/lib/storage.mjs'),{demoData,today,transition}=await import('/lib/domain.mjs');
   const data=demoData(),a=data.orders[0], base=data.orders.find(x=>x.status==='Submitted')??data.orders.find(x=>x.status==='Draft');
   if(!base)throw Error('No available fixture');
   const asOf=today(), now=new Date(asOf+'T12:00:00Z');
   const day=n=>new Date(now.getTime()+86400000*n).toISOString().slice(0,10);
   const draft={...base,id:'qa-needs-approval',code:'QA-NEEDS',date:day(-14),title:'Install additional cable',status:'Draft',events:[],bills:[],receipts:[],attachments:[]};
   const target=transition(draft,'Submitted',{at:day(-8)+'T12:00:00Z'});
   data.orders.push(target);
   const {revision}=await load();await save(data,revision);
   return {due:day(-2),month:a.bills[0].date.slice(0,7)};
  });
  await page.reload();await nav('Change orders');await click('Install additional cable');await click('Edit');
  await page.getByText('Scope, reason and internal notes',{exact:true}).waitFor();
  const date=page.locator('[name=approvalDueDate]');
  assert.equal(await date.isVisible(),true);
  await date.fill(fixture.due);await click('Save edits');
  await page.getByText('Approval target',{exact:true}).waitFor();
  await nav('Dashboard');await page.getByText('1 past target.',{exact:false}).waitFor();
  await click('Awaiting approval');const row=page.locator('.co-order-table tbody tr').first();
  await row.getByText('2 d overdue',{exact:true}).waitFor();
  assert.match(await row.innerText(),/Install additional cable/);
  await nav('Dashboard');await page.getByText('Monthly billing and receipts',{exact:true}).click();
  const pivot=page.getByRole('table',{name:'Monthly net billing and receipts'});
  const entry=pivot.getByRole('row').filter({hasText:fixture.month});
  assert.match(await entry.innerText(),/\$/);
  if(process.env.EVIDENCE_DIR){await f.mkdir(process.env.EVIDENCE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.EVIDENCE_DIR,'v111-finance-and-approval.png'),fullPage:true});}
  await page.setViewportSize({width:320,height:780});
  assert.ok(await pivot.isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'expanded finance view keeps 320px layout inside viewport');
  await page.setViewportSize({width:1440,height:980});
  await nav('Settings & backup');
  const [archive]=await Promise.all([page.waitForEvent('download'),click('Download verified backup')]);
  const bytes=await f.readFile(await archive.path());assert.match(archive.suggestedFilename(),/\.pcobak$/);
  const clean=await browser.newContext();const second=await clean.newPage();
  await second.goto(origin);await nav('Settings & backup',second);
  await second.locator('#restore-file').setInputFiles({name:'qa.pcobak',mimeType:'application/octet-stream',buffer:bytes});
  await click('Verify and restore',second);await click('Replace with backup',second.getByRole('dialog'));
  await second.getByText('Backup restored and saved.',{exact:true}).waitFor();
  await second.reload();
  const restored=await second.evaluate(async()=> (await (await import('/lib/storage.mjs')).load()).data.orders.find(o=>o.id==='qa-needs-approval'));
  assert.equal(restored.approvalDueDate,fixture.due);
 }finally{await browser?.close();server.kill();}
});

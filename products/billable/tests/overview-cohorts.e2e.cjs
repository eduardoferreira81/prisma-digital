'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events'),path=require('node:path'),fs=require('node:fs/promises');
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
test('dashboard shows six first-fold indicators; issue-cohort, posting cash, and lifetime drilldowns reconcile separately',{timeout:30000},async()=>{
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});let browser;
 try{
  a.match(String((await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]))[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultTimeout(5000); await p.goto('http://127.0.0.1:48732/');
  await p.getByRole('button',{name:'Explore sample data'}).click();
  for(const [w,h] of [[1280,720],[1366,768],[1920,1080],[1092,614],[910,512]]){
   await p.setViewportSize({width:w,height:h});
   const bounds=await p.locator('.featured .metric').evaluateAll(nodes=>nodes.map(n=>[n.getBoundingClientRect().bottom,innerHeight]));
   a.equal(bounds.length,6);a.ok(bounds.every(([end,height])=>end<=height),JSON.stringify({w,h,bounds}));
  }
  await p.setViewportSize({width:1366,height:768});
  const labels=await p.locator('.plot').first().locator('text[y="169"]').allTextContents();a.ok(labels.length>=4,labels);
  a.ok(await p.locator('.plot-zero').count()>=6);
  a.ok(await p.getByText('View exact values',{exact:true}).count()>=6);
  if(process.env.EVIDENCE_DIR){await fs.mkdir(process.env.EVIDENCE_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,'overview-first-fold.png')});}
  await p.getByRole('button',{name:'Exit demo'}).click();
  await p.evaluate(async()=>{
   const {emptyWorkspace}=await import('/lib/workspace.mjs'),{save}=await import('/lib/storage.mjs');
   const w=emptyWorkspace();w.settings.timeZone='UTC';w.clients=[{id:'c',name:'Example Company'}];
   w.projects=[{id:'p',name:'Example',pricing:'fixed',clientId:'c',contractCents:125000,revenueDate:'2024-01-01'}];
   w.invoices=[
    {id:'old',reference:'NOV-001',projectId:'p',date:'2024-01-10',dueDate:'2024-02-10',lines:[{kind:'fixed',sourceId:'p',cents:100000}],receipts:[
     {id:'r1',date:'2024-02-10',cents:40000},{id:'r2',date:'2024-02-15',cents:-10000,reversesId:'r1'}]},
    {id:'new',reference:'DEC-001',projectId:'p',date:'2024-02-08',dueDate:'2024-03-08',lines:[{kind:'fixed',sourceId:'p',cents:25000}],receipts:[]}];
   await save(w,0);
  });
  await p.reload();
  await p.getByRole('button',{name:'Custom range'}).click();
  await p.getByLabel('From',{exact:true}).fill('2024-02-01');await p.getByLabel('Through',{exact:true}).fill('2024-02-29');
  await p.getByRole('button',{name:'Apply filters'}).click();
  const metric=(label,expected)=>p.locator('.metric').filter({has:p.getByText(label,{exact:true})}).filter({hasText:expected});
  a.equal(await metric('Total receivables','$950.00').count(),1);
  a.equal(await metric('Open on period issues','$250.00').count(),1);
  a.equal(await metric('Period net billing','$250.00').count(),1);
  a.equal(await metric('Period net receipts','$300.00').count(),1);
  await metric('Period net receipts','$300.00').click();
  const receipts=await p.getByRole('table',{name:'Billing Statement'}).innerText();
  a.match(receipts,/NOV-001/);a.match(receipts,/Receipt reversal/);a.doesNotMatch(receipts,/DEC-001/);
  const back=()=>p.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'Overview',exact:true}).click();
  await back(); await metric('Period net billing','$250.00').click();
  const posted=await p.getByRole('table',{name:'Billing Statement'}).innerText();
  a.match(posted,/DEC-001/);a.doesNotMatch(posted,/NOV-001/);
  await back();await metric('Open on period issues','$250.00').click();
  const period=await p.getByRole('table',{name:'Receivables Report'}).innerText();
  a.match(period,/DEC-001/);a.doesNotMatch(period,/NOV-001/);
  await back();await metric('Total receivables','$950.00').click();
  const all=await p.getByRole('table',{name:'Receivables Report'}).innerText();
  a.match(all,/NOV-001/);a.match(all,/DEC-001/);
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

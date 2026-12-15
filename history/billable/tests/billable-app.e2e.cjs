'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process'),{once}=require('node:events'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const home='http://127.0.0.1:48732/';
test('Billable real UI: demo, timer recovery, rate lock, bills, receipts, CSV, PDF and private backup',{timeout:110000},async()=>{
 let browser;
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 try{
  assert.match(String((await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]))[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const ctx=await browser.newContext({viewport:{width:1440,height:1040},acceptDownloads:true});
  const p=await ctx.newPage();p.setDefaultTimeout(6000);
  const unexpected=[],remote=[];
  p.on('pageerror',e=>unexpected.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(home))remote.push(r.url());});
  const heading=(s,q=p)=>q.getByRole('heading',{name:s,exact:true});
  const b=(s,q=p)=>q.getByRole('button',{name:s,exact:true});
  const click=(s,q=p)=>b(s,q).click();
  const go=(s,q=p)=>click(s,q.getByRole('navigation',{name:'Workspace'}));
  const field=(s,q=p)=>q.locator('[name="'+s+'"]').first();
  const dialog=(q=p)=>q.getByRole('dialog');
  const load=(q=p)=>q.evaluate(async()=>{const {data}=await (await import('/lib/storage.mjs')).load();
    return JSON.parse(JSON.stringify(data));});
  const shot=async(n)=>{if(!process.env.EVIDENCE_DIR)return;await fs.mkdir(process.env.EVIDENCE_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,n+'.png'),fullPage:true});};
  await p.goto(home);await heading('Overview').waitFor();
  await click('Explore sample data');await p.getByText('Demo mode · Changes are not saved with your records.').waitFor();
  await shot('overview');
  await go('Profitability');await p.getByText('Deficit:',{exact:false}).first().waitFor();await shot('profitability');
  await click('▶ Design');await b('Stop & save').waitFor();await click('Pause');await click('Resume');await click('Stop & save');
  await click('Exit demo');assert.equal((await load()).entries.length,0);
  await click('Start timer');await click('Pause');await click('Resume');await b('Pause').waitFor();await p.reload();await heading('Overview').waitFor();
  await click('Review interrupted timer');await dialog().getByRole('heading',{name:'Review interrupted timer'}).waitFor();
  await click('Save',dialog());await click('Stop & save');
  await go('Time');await field('kind').selectOption('inbox');
  await p.getByRole('table',{name:'Time entries'}).getByText('Unclassified',{exact:true}).first().waitFor();
  await go('Clients');await click('New client');
  await field('name',dialog()).fill('Synthetic Studio');await field('email',dialog()).fill('fixture@example.invalid');await click('Save',dialog());
  await go('Projects');await click('New project');await field('name',dialog()).fill('Synthetic audit');
  await field('client',dialog()).selectOption({label:'Synthetic Studio'});
  await field('rate',dialog()).fill('100');await field('cost',dialog()).fill('30');await click('Save',dialog());
  const project=(await load()).projects[0].id;
  await go('Time');await click('Add time');
  await field('hours',dialog()).fill('2.5');await field('project',dialog()).selectOption(project);await field('activity',dialog()).fill('Audit writing');await click('Save time',dialog());
  const original=(await load()).entries.find(e=>e.activity==='Audit writing');assert.equal(original.rateCents,10000);assert.equal(original.durationMs,9000000);
  await go('Billing');await click('New charge');await field('project',dialog()).selectOption(project);
  await field('reference',dialog()).fill('BILL-1001');await field('pick0',dialog()).check();await field('val0',dialog()).fill('150');
  await click('Save charge',dialog());await click('BILL-1001');
  await click('Record receipt',dialog());await field('amount',dialog()).fill('100');await click('Save',dialog());
  await click('BILL-1001');await click('Reverse',dialog());await field('amount',dialog()).fill('20');await field('reason',dialog()).fill('Test receipt correction');await click('Save',dialog());
  await p.getByRole('table',{name:'Billing ledger'}).getByText('$70.00',{exact:true}).waitFor();
  await go('Projects');await click('Edit project');await field('rate',dialog()).fill('125');await click('Save',dialog());
  assert.equal((await load()).entries.find(e=>e.id===original.id).rateCents,10000);
  await go('Expenses');await click('New expense');await field('project',dialog()).selectOption(project);
  await field('description',dialog()).fill('Train fare');await field('category',dialog()).fill('Travel');await field('cents',dialog()).fill('15');
  await field('receipt',dialog()).setInputFiles({name:'private-fare.txt',mimeType:'text/plain',buffer:Buffer.from('fictitious receipt bytes')});await click('Save',dialog());
  await go('Settings & Backup');await click('Import CSV');await field('file',dialog()).setInputFiles({name:'clients.csv',mimeType:'text/csv',buffer:Buffer.from('name,email\nImport Fixture,import@example.invalid\n')});
  await click('Preview import',dialog());await dialog().getByText(/1 new rows/).waitFor();
  await click('Import confirmed rows',dialog());assert.equal((await load()).clients.length,2);
  await ctx.setOffline(true);
  await go('Profitability');await p.getByRole('table',{name:'Project profitability'}).getByText('$160.00').waitFor();
  await go('Reports');await field('report').selectOption('Project Profitability');
  await field('external').check();
  assert.ok(await b('Print / Save PDF').isDisabled(),'unscoped client export blocked');
  await field('project').selectOption(project);await click('Apply filters');
  await field('external').check();
  assert.equal(await p.getByRole('columnheader',{name:'Known labor cost'}).count(),0);
  if(process.env.EVIDENCE_DIR){
   const pdf=path.join(process.env.EVIDENCE_DIR,'client-report.pdf');await p.pdf({path:pdf,printBackground:true,preferCSSPageSize:true});
   const sample=execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'});assert.match(sample,/Client copy/);assert.doesNotMatch(sample,/Known labor cost|Economic result/);
  }
  await go('Settings & Backup');
  const [dl]=await Promise.all([p.waitForEvent('download'),click('Download full backup')]);
  const bytes=await fs.readFile(await dl.path());assert.match(dl.suggestedFilename(),/\.pbak$/);
  const qctx=await browser.newContext();const q=await qctx.newPage();await q.goto(home);await go('Settings & Backup',q);
  await field('backupFile',q).setInputFiles({name:'private-audit.pbak',mimeType:'application/octet-stream',buffer:bytes});
  await click('Verify and restore',q);await click('Replace workspace',dialog(q));
  await q.getByText('Backup restored.',{exact:true}).waitFor();
  const copy=await q.evaluate(async()=>{const d=(await(await import('/lib/storage.mjs')).load()).data;return [await d.expenses[0].attachment.data.text(),d.invoices[0].receipts.map(r=>r.cents),d.entries.find(e=>e.activity==='Audit writing').rateCents];});
  assert.deepEqual(copy,['fictitious receipt bytes',[10000,-2000],10000]);
  await p.setViewportSize({width:390,height:830});
  for(const view of ['Overview','Time','Calendar','Clients','Projects','Billing','Expenses','Profitability','Reports','Settings & Backup']){
   await go(view);assert.equal(await p.locator('main > [role=alert]').count(),0,view);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),view+' layout overflow');
  }
  assert.deepEqual(unexpected,[]);assert.deepEqual(remote,[]);
  console.log('Chromium',browser.version(),': local app journey, offline screen changes and backup verified; no remote requests.');
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

test('Billable report PDF: repeated headings, 140 rows, first and final data at large page count',{timeout:40000,skip:!process.env.EVIDENCE_DIR},async()=>{
 let browser;
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 try{
  await once(srv.stdout,'data');
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const p=await browser.newPage({viewport:{width:1400,height:950}});
  await p.goto(home);await p.getByRole('heading',{name:'Overview',exact:true}).waitFor();
  await p.evaluate(async()=>{
   const {demoWorkspace}=await import('/lib/workspace.mjs'),{save}=await import('/lib/storage.mjs');
   const d=demoWorkspace(),base=Date.UTC(2026,4,2,9,0);
   d.entries=Array.from({length:140},(_,i)=>{
    const startMs=base+i*900000,endMs=startMs+480000;
    return {id:'long'+i,date:new Date(startMs).toISOString().slice(0,10),projectId:'brand',activity:'Evidence item '+String(i+1).padStart(3,'0'),notes:'',startMs,endMs,durationMs:480000,billable:true,rateCents:10000,costRateCents:3000,intervals:[{startMs,endMs}]};
   });
   await save(d,0);
  });
  await p.reload();await p.getByRole('navigation').getByRole('button',{name:'Reports',exact:true}).click();
  const pdf=path.join(process.env.EVIDENCE_DIR,'timesheet-140-rows.pdf');
  await p.pdf({path:pdf,printBackground:true,preferCSSPageSize:true});
  const data=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
  const pageCount=Number(execFileSync('pdfinfo',[pdf],{encoding:'utf8'}).match(/Pages:\s+(\d+)/)[1]);
  for(const sample of ['Evidence item 001','Evidence item 140'])assert.ok(data.includes(sample));
  assert.ok(pageCount>=3);assert.equal((data.match(/Work date/g)||[]).length,pageCount);
  assert.equal(data.split('\f').slice(0,-1).filter(page=>page.trim()).length,pageCount);
  assert.doesNotMatch(data,/\b(?:null|undefined)\b/i);
  console.log('Long Chromium PDF:',pageCount,'pages, 140 source rows, repeated table headings verified.');
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

test('all twelve report selectors render with fictitious data; billing status is filterable',{timeout:30000},async()=>{
 let browser;
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 try{
  const r=await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]);assert.match(String(r[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const p=await browser.newPage(),error=[];p.setDefaultTimeout(4500);p.on('pageerror',e=>error.push(e.message));
  await p.goto(home);
  await p.getByRole('button',{name:'Explore sample data',exact:true}).click();
  await p.getByRole('navigation').getByRole('button',{name:'Reports',exact:true}).click();
  const chooser=p.locator('[name=report]'), names=await chooser.locator('option').allTextContents();
  assert.equal(names.length,12);
  for(const n of names){
   await chooser.selectOption({label:n});
   try{await p.locator('.print-sheet').getByRole('heading',{name:n,exact:true}).waitFor();}catch(error){throw Error(n+': '+await p.locator('main').innerText(),{cause:error});}
  }
  await chooser.selectOption('Billing Statement');
  await p.locator('[name=reportStatus]').selectOption('overdue');
  assert.ok(await p.locator('.print-sheet').getByText('AL-011',{exact:true}).isVisible());
  assert.deepEqual(error,[]);
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

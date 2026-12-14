'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs/promises');
const {test}=require('node:test'), {spawn}=require('node:child_process'), {once}=require('node:events'), path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_MODULE || 'playwright'); const browserType=process.env.BROWSER_ENGINE || 'chromium';
const origin=process.env.CO_BASE_URL || 'http://127.0.0.1:48731/';
const evidence=process.env.EVIDENCE_DIR;
const screenshot=async (p,name)=>{ if(evidence){await fs.mkdir(evidence,{recursive:true});await p.screenshot({path:path.join(evidence,name+'.png'),fullPage:true});} };
test('real app: demo, customer/project, order-to-receipt, navigation, backup, offline and mobile', {timeout:110000}, async()=>{
 const server=process.env.CO_BASE_URL ? null : spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 let browser;
 try{
  if(server){
   const outcome=await Promise.race([once(server.stdout,'data').then(x=>x[0].toString()),once(server.stderr,'data').then(x=>x[0].toString())]);
   assert.match(outcome,/Prisma ChangeOrder:/);
  }
  browser=await pw[browserType].launch({executablePath:process.env.BROWSER_EXECUTABLE||process.env.CHROME_EXECUTABLE||undefined,channel:process.env.BROWSER_CHANNEL||undefined,headless:process.env.HEADED!=='1',args:browserType==='chromium'&&process.platform==='linux'?['--no-sandbox']:[]});
  console.log('Browser version:',browser.version(),'engine:',browserType,'platform:',process.platform,'channel:',process.env.BROWSER_CHANNEL||'unspecified');
  const ctx=await browser.newContext({viewport:{width:1440,height:1030},acceptDownloads:true});
  const p=await ctx.newPage(), errors=[], remote=[];
  p.setDefaultTimeout(9000);
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('request',r=>{if(!r.url().startsWith(origin)&&/^https?:/.test(r.url()))remote.push(r.url());});
  const nav=label=>p.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:label,exact:true}).click();
  const btn=(name,container=p)=>container.getByRole('button',{name,exact:true}).click();
  const form=(name)=>p.locator('main form').filter({has:p.getByRole('button',{name,exact:true})});
  const sel=(scope,name)=>scope.locator('[name="'+name+'"]');
  const text=(s,scope=p)=>scope.getByText(s,{exact:true}).first().waitFor();
  await p.goto(origin);await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await btn('Explore sample data');await text('Demo mode.');await text('Orders by status');await screenshot(p,'dashboard');
  await nav('Reports');await text('Financial Summary',p.locator('.co-report-sheet'));await screenshot(p,'report-preview');
  await nav('Change orders');await btn('Move sink supply lines');await text('Status history');await screenshot(p,'order-detail');
  await btn('Exit demo');
  await nav('Customers');await btn('New customer');
  let modal=p.getByRole('dialog');
  await sel(modal,'name').fill('Audit Customer');await sel(modal,'email').fill('audit@example.invalid');
  await modal.getByRole('button',{name:'Create customer',exact:true}).click();await text('Audit Customer');
  await nav('Projects');await btn('New project');
  modal=p.getByRole('dialog');await sel(modal,'name').fill('Kitchen Renovation');await sel(modal,'customerId').selectOption({label:'Audit Customer'});
  await sel(modal,'budget').fill('12000.25');await modal.getByRole('button',{name:'Create project',exact:true}).click();await text('Kitchen Renovation');
  await nav('Change orders');await btn('New change order');
  let ed=form('Save change order');
  await sel(ed,'project').selectOption({label:'Kitchen Renovation · Audit Customer'});
  await sel(ed,'title').fill('Reroute kitchen drain');
  await ed.getByText('Scope, reason and internal notes',{exact:true}).click();
  await sel(ed,'description').fill('Additional plumbing after the kitchen layout revision.');
  await sel(ed,'line-description').first().fill('Pipe and labor');
  await sel(ed,'quantity').first().fill('2');
  await sel(ed,'unit').first().fill('40');
  await sel(ed,'rate').fill('25');
  await text('$100.00',ed);
  await btn('Save change order');await p.getByRole('heading',{name:'Reroute kitchen drain',exact:true}).waitFor();
  const transition=async(target)=>{
    const t=form('Record status');await sel(t,'status').selectOption(target);await sel(t,'actor').fill('Audit operator');await btn('Record status');
    await p.locator('.co-status').filter({hasText:new RegExp('^'+target+'$')}).first().waitFor();
  };
  for(const s of ['Submitted','Approved','In Progress','Completed'])await transition(s);
  let attachment=form('Attach files');
  await attachment.locator('input[type=file]').setInputFiles({name:'site-note.txt',mimeType:'text/plain',buffer:Buffer.from('audit attachment')});
  await btn('Attach files');await text('site-note.txt');
  await text('Add billing entry');await p.getByText('Add billing entry',{exact:true}).click();
  let billing=form('Save billing entry');
  await sel(billing,'amount').fill('60');await sel(billing,'reference').fill('INV-001');await btn('Save billing entry');await text('INV-001');
  await p.getByText('Add receipt',{exact:true}).click();const receipts=form('Save receipt');
  await sel(receipts,'amount').fill('15');await sel(receipts,'reference').fill('REC-001');await btn('Save receipt');await text('REC-001');
  await text('$40.00');await text('$45.00');
  await p.reload();await text('Unbilled work');
  await p.getByRole('searchbox',{name:'Find change orders'}).fill('kitchen drain');await p.locator('#global-search button').click();
  await btn('Reroute kitchen drain');await text('site-note.txt');
  await nav('Settings & backup');
  await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  const [pv]=await Promise.all([p.waitForEvent('download'),btn('Download verified backup')]);
  const bytes=await fs.readFile(await pv.path());assert(bytes.includes('site-note.txt'));
  assert.match(pv.suggestedFilename(), /\.pcobak$/);
  assert(bytes.includes('audit attachment'),'export contains actual attachment bytes');
  const [csv]=await Promise.all([p.waitForEvent('download'),btn('Export order ledger CSV')]);
  const ledger=await fs.readFile(await csv.path(),'utf8');
  assert.match(ledger,/Reroute kitchen drain/);
  assert(ledger.includes('40.00')&&ledger.includes('45.00'),'CSV amounts agree with UI totals');
  const second=await browser.newContext({acceptDownloads:true});
  const q=await second.newPage();await q.goto(origin);await q.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await q.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Settings & backup',exact:true}).click();
  await q.locator('#restore-file').setInputFiles({name:'audit-backup.pcobak',mimeType:'application/octet-stream',buffer:bytes});
  await btn('Verify and restore',q);await btn('Replace with backup',q.getByRole('dialog'));await text('Backup restored and saved.',q);
  await q.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Change orders',exact:true}).click();
  await btn('Reroute kitchen drain',q);await text('REC-001',q);await text('site-note.txt',q);await text('$40.00',q);await text('$45.00',q);
  const getRestored=()=>q.evaluate(async()=> {
    const loaded=await (await import('/lib/storage.mjs')).load();
    const a=loaded.data.orders[0].attachments[0];
    a.data=await a.data.text();
    return loaded;
  });
  const restored=await getRestored();
  assert.equal(restored.data.orders[0].attachments[0].data,'audit attachment');
  await q.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Settings & backup',exact:true}).click();
  const bad=Buffer.from(bytes.toString('utf8').replace('Reroute kitchen drain','CORRUPTED kitchen drain'));
  assert.notDeepEqual(bad,bytes);
  await q.locator('#restore-file').setInputFiles({name:'corrupted.pcobak',mimeType:'application/octet-stream',buffer:bad});
  await btn('Verify and restore',q);
  await q.locator('#notice').getByText(/checksum/i).waitFor();
  assert.deepEqual(await getRestored(),restored,'rejected restore leaves IndexedDB unchanged');
  await q.close();await second.close();
  if(process.env.EVIDENCE_DIR && browserType==='chromium'){
   const cdp=await ctx.newCDPSession(p);
   const info=await cdp.send('Page.getInstallabilityErrors');
   console.log('Installability (browser diagnostics):',JSON.stringify(info.installabilityErrors));
  }
  await ctx.setOffline(true);await p.reload();await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await nav('Change orders');await btn('Reroute kitchen drain');await text('REC-001');
  for(const width of [390,320]){
   await p.setViewportSize({width,height:844});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'mobile horizontal overflow at '+width);
  }
  await screenshot(p,'mobile-order');
  // Maintain Chromium's network-offline flag while saving a new work record,
  // finding it by search, rendering its PDF, and exporting a binary backup.
  await p.setViewportSize({width:1440,height:900});
  await btn('← All change orders');await btn('New change order');
  await p.locator('main form [name=title]').fill('Offline spare conduit');
  await btn('Save change order');await p.getByRole('heading',{name:'Offline spare conduit'}).waitFor();
  await p.getByRole('searchbox',{name:'Find change orders'}).fill('spare conduit');await p.locator('#global-search button').click();
  await btn('Offline spare conduit');
  if(browserType==='chromium'){
   await nav('Reports');await p.getByLabel('Report',{exact:true}).selectOption('order');
   const option=p.getByLabel('Change order',{exact:true}).getByRole('option',{name:/Offline spare conduit/});
   await p.getByLabel('Change order',{exact:true}).selectOption(await option.getAttribute('value'));
   await p.getByRole('article',{name:'Printable report preview'}).getByText('Offline spare conduit',{exact:false}).first().waitFor();
   const pdf=await p.pdf({format:'A4',printBackground:true});assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  }
  await nav('Settings & backup');
  const [offlineArchive]=await Promise.all([p.waitForEvent('download'),btn('Download verified backup')]);
  assert.match(offlineArchive.suggestedFilename(),/\.pcobak$/);
  assert((await fs.readFile(await offlineArchive.path())).includes('Offline spare conduit'));
  assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
  await ctx.close();
 }finally{if(browser)await browser.close();server?.kill();}
});

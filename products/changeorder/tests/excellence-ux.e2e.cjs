'use strict';
const assert=require('node:assert/strict'), {test}=require('node:test'), {spawn}=require('node:child_process'), {once}=require('node:events'), fs=require('node:fs/promises'), path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.CO_BASE_URL||'http://127.0.0.1:48731/';
const evidence=process.env.EVIDENCE_DIR;
test('workflows: first job, real draft recovery, mobile and keyboard access across all screens', {timeout:115000},async()=>{
 const child=process.env.CO_BASE_URL?null:spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 let browser;
 try{
  if(child) assert.match(await Promise.race([once(child.stdout,'data'),once(child.stderr,'data')]).then(x=>String(x[0])),/Prisma ChangeOrder:/);
  browser=await pw.chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const context=await browser.newContext({viewport:{width:1400,height:1024}});
  const p=await context.newPage(); p.setDefaultTimeout(8000);
  const problems=[];p.on('pageerror',e=>problems.push(e.message));
  const shot=async name=>{if(evidence){await fs.mkdir(evidence,{recursive:true});await p.screenshot({path:path.join(evidence,name+'.png'),fullPage:true});}};
  const click=(name,scope=p)=>scope.getByRole('button',{name,exact:true}).click();
  const nav=name=>click(name,p.getByRole('navigation',{name:'Main navigation'}));
  const dialog=p.getByRole('dialog');
  await p.goto(origin);
  await p.getByRole('heading',{name:'Set up your first job'}).waitFor();
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Skip to workspace');
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'content');
  await shot('first-run');
  await click('Add a customer');await click('New customer');
  await dialog.locator('[name=name]').fill('Fern & Frame Construction');
  await click('Create customer',dialog);
  await p.getByText('Fern & Frame Construction',{exact:true}).first().waitFor();
  await nav('Dashboard');await click('Set up a project');await click('New project');
  await dialog.locator('[name=name]').fill('North wing');
  await dialog.locator('[name=customerId]').selectOption({label:'Fern & Frame Construction'});
  await click('Create project',dialog);
  await p.getByText('North wing',{exact:true}).first().waitFor();
  await nav('Dashboard');await click('Record extra work');
  const title=p.locator('main form [name=title]');
  await title.waitFor();
  assert.ok(await p.locator('[name=project]').inputValue(),'sole active project is preselected');
  assert.equal(await p.evaluate(()=>document.activeElement.name),'title');
  await title.fill('Unplanned insulation repair');
  await p.getByText('Unsaved form changes are recoverable on this device. Save to update the record.',{exact:true}).waitFor();
  await p.reload();await click('Record extra work');await click('Recover draft');
  assert.equal(await title.inputValue(),'Unplanned insulation repair');
  await click('Save change order');
  await p.getByRole('heading',{name:'Unplanned insulation repair'}).waitFor();
  await nav('Dashboard');
  assert.equal(await p.getByRole('heading',{name:'Set up your first job'}).count(),0);
  await p.getByRole('heading',{name:'Billing at a glance'}).waitFor();
  await shot('dashboard-cash');
  for(const width of [390,320]){
   await p.setViewportSize({width,height:820});
   for(const name of ['Dashboard','Change orders','Customers','Projects','Reports','Settings & backup']){
    await nav(name);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'horizontal overflow: '+name+' '+width);
    assert.equal(await p.locator('#nav [aria-current=page]').count(),1);
    await shot('screen-'+width+'-'+name.replace(/[^a-zA-Z]+/g,'-'));
   }
  }
  await p.setViewportSize({width:1400,height:1024});
  // Synthetic three-month portfolio: seed the persisted workspace, then find
  // records using the same screens that an office manager uses.
  const seed=await p.evaluate(async()=>{
    const {load,save}=await import('/lib/storage.mjs');
    const {data,revision}=await load();
    const [project]=data.projects; const template=data.orders[0];
    for(let i=1;i<=5;i++)data.projects.push({...project,id:'audit-proj-'+i,name:'Project audit '+i});
    for(let i=0;i<96;i++){
      const date=new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10);
      data.orders.push({...template,id:'audit-order-'+i,code:'QA-'+i,date,title:'Audit installation '+i,
        projectId:data.projects[i%6].id});
    }
    return save(data,revision);
  });
  assert.ok(seed>0);
  await p.reload();await nav('Change orders');
  const pagination=p.locator('.co-pagination');
  await pagination.getByText('Page 1 of 4').waitFor();
  assert.equal(await pagination.getByRole('button',{name:'Previous'}).isDisabled(),true);
  await click('Next',pagination);await pagination.getByText('Page 2 of 4').waitFor();
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Change order results');
  await p.locator('#global-query').fill('QA-95');await p.locator('#global-search button').click();
  await click('Audit installation 95');
  await p.getByRole('heading',{name:'Audit installation 95'}).waitFor();
  await shot('multiple-jobs-order');
  await p.evaluate(async()=>{
   const {load,save}=await import('/lib/storage.mjs');
   const {transition,today}=await import('/lib/domain.mjs');
   const {data,revision}=await load(), end=new Date(today()+'T12:00:00Z');
   for(const [code,days] of [['QA-9',3],['QA-95',12]]){
    const i=data.orders.findIndex(o=>o.code===code);
    const date=new Date(end.valueOf()-days*86400000).toISOString();
    data.orders[i]=transition(data.orders[i],'Submitted',{actor:'Test foreman',at:date});
   }
   return save(data,revision);
  });
  await p.reload();await nav('Dashboard');
  const waiting=p.locator('.approval-age-summary');
  await waiting.getByText('12 calendar days since submission',{exact:true}).waitFor();
  await click('Awaiting approval');
  const orderRows=p.locator('.co-order-table tbody tr');
  assert.match(await orderRows.first().innerText(),/QA-95[\s\S]*12 d waiting/);
  assert.match(await orderRows.last().innerText(),/QA-9[\s\S]*3 d waiting/);
  await shot('approval-age');
  assert.deepEqual(problems,[]);
 }finally{await browser?.close();child?.kill();}
});

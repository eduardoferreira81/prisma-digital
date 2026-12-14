'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.CO_BASE_URL||'http://127.0.0.1:48731/';
test('optional project contract value is separate from budget, filters scope and survives full backup',async()=>{
  const server=process.env.CO_BASE_URL?null:spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','inherit']});
  let browser;
  try{
    if(server) await new Promise((res,rej)=>{server.once('exit',code=>rej(new Error('App server stopped: '+code)));server.stdout.once('data',res);});
    browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox']});
    const ctx=await browser.newContext({acceptDownloads:true});
    const p=await ctx.newPage();p.setDefaultTimeout(7500);
    const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true});
    const go=name=>btn(name,p.getByRole('navigation',{name:'Main navigation'})).click();
    await p.goto(url);await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await go('Customers');await btn('New customer').click();
    const dialog=p.getByRole('dialog');
    await dialog.locator('[name=name]').fill('Contract owner');
    await btn('Create customer',dialog).click();await dialog.waitFor({state:'hidden'});
    await go('Projects');await btn('New project').click();
    await dialog.locator('[name=name]').fill('West workshop');
    await dialog.locator('[name=customerId]').selectOption({label:'Contract owner'});
    // A value signed with the buyer locks the workspace currency on its own.
    await dialog.getByLabel('Original contract value (USD)').fill('20000.01');
    await btn('Create project',dialog).click();await dialog.waitFor({state:'hidden'});
    await go('Settings & backup');assert.equal(await p.getByLabel('Workspace currency').isDisabled(),true);
    await go('Projects');await btn('Edit West workshop').click();
    assert.equal(await dialog.getByLabel('Original contract value (USD)').inputValue(),'20000.01');
    await dialog.getByLabel('Original budget (USD)').fill('11500.30');
    await btn('Save changes',dialog).click();await dialog.waitFor({state:'hidden'});
    await p.evaluate(async()=>{
      const {load,save}=await import('/lib/storage.mjs');
      const {demoData}=await import('/lib/domain.mjs');
      const {data,revision}=await load();
      const d=demoData(); const [first,waiting,,approved]=d.orders;
      data.orders=[first,waiting,{...approved,archived:true}].map(o=>({...o,projectId:data.projects[0].id}));
      await save(data,revision);
    });
    await p.reload();await go('Projects');await btn('View West workshop').click();
    for(const amount of ['$11,500.30','$20,000.01','$725.00 (+3.6%)','$20,725.01']){
      await dialog.getByText(amount,{exact:true}).waitFor();
    }
    if(process.env.EVIDENCE_DIR){
      await fs.mkdir(process.env.EVIDENCE_DIR,{recursive:true});
      await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,'project-contract-impact.png')});
    }
    await dialog.getByRole('button',{name:'Close',exact:true}).first().click();
    await go('Settings & backup');
    const [file]=await Promise.all([p.waitForEvent('download'),btn('Download verified backup').click()]);
    const saved=await file.path();
    const second=await browser.newContext();
    const other=await second.newPage();
    await other.goto(url);await other.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await btn('Settings & backup',other.getByRole('navigation',{name:'Main navigation'})).click();
    await other.locator('#restore-file').setInputFiles(saved);await btn('Verify and restore',other).click();
    await btn('Replace with backup',other.getByRole('dialog')).click();
    await other.getByText('Backup restored and saved.',{exact:true}).waitFor();
    await btn('Projects',other.getByRole('navigation',{name:'Main navigation'})).click();
    await btn('View West workshop',other).click();
    await other.getByRole('dialog').getByText('$20,725.01',{exact:true}).waitFor();
  } finally {await browser?.close();server?.kill();}
});

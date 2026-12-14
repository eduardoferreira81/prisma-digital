'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs/promises'), path=require('node:path');
const {spawn}=require('node:child_process'), {once}=require('node:events');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.join(__dirname,'..');

test('real browser: private actual cost, zero/clear, overrun, full backup and no copy into duplicate',{timeout:60000},async()=>{
  const fixture=(await fs.readFile(path.join(root,'serve.mjs'),'utf8')).replace('port=48731, address=', 'port=0, address=')
    .replace('req.headers.host!==\x60\${host}:\${port}\x60','req.headers.host!==\x60\${host}:\${server.address().port}\x60')
    .replace('\${address}/','http://\${host}:\${server.address().port}/');
  const server=spawn(process.execPath,['--input-type=module','-e',fixture],{cwd:root,stdio:['ignore','pipe','pipe']});
  let browser;
  try {
    const announcement=await Promise.race([once(server.stdout,'data'),once(server.stderr,'data')]);
    const url=String(announcement[0]).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    assert(url,String(announcement[0]));
    browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
    const p=await browser.newPage({acceptDownloads:true,viewport:{width:390,height:844}});
    p.setDefaultTimeout(9000);
    await p.goto(url);
    await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await p.evaluate(async()=>{
      const {load,save}=await import('/lib/storage.mjs');
      const {demoData}=await import('/lib/domain.mjs');
      await save(demoData(),(await load()).revision);
    });
    await p.reload();
    const nav=(name)=>p.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true}).click();
    const name='Move sink supply lines';
    const go=async()=>{
      await nav('Change orders');
      await p.getByRole('button',{name,exact:true}).click();
    };
    await go();
    const card=p.getByRole('region',{name:'Actual job cost'});
    const enter=async(mode,value)=>{
      await card.getByText(mode,{exact:true}).press('Enter');
      await card.getByRole('textbox',{name:/Actual direct cost/}).fill(value);
      await card.getByRole('button',{name:'Save actual cost'}).click();
    };
    await card.getByText('Not recorded',{exact:true}).waitFor();
    await enter('Enter actual cost','abc');
    await card.getByRole('alert').getByText(/nonnegative amount/).waitFor();
    await card.getByRole('textbox',{name:/Actual direct cost/}).fill('0');
    await card.getByRole('button',{name:'Save actual cost'}).click();
    await card.getByText('100.00%',{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.activeElement?.id),'co-actual-cost-heading');
    await enter('Edit actual cost','');
    await card.getByText('Not recorded',{exact:true}).waitFor();
    await enter('Enter actual cost','600,00');
    for(const result of ['$580.00','$600.00','$20.00 over estimate','$725.00','$125.00','17.24%']){
      await card.getByText(result,{exact:true}).waitFor();
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await nav('Settings & backup');
    const [download]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Download verified backup'}).click()]);
    const bytes=await fs.readFile(await download.path());
    const archive=await p.evaluate(async data=>{
      const {parseArchive}=await import('/lib/storage.mjs');
      const {realizedFinancials}=await import('/lib/domain.mjs');
      return realizedFinancials((await parseArchive(new Blob([Uint8Array.from(data)]))).orders[0]);
    }, [...bytes]);
    assert.equal(archive.actualCostCents,60000);
    assert.equal(archive.grossMarginPercent,'17.24');
    const profile=await browser.newContext();
    try {
      const restored=await profile.newPage();
      await restored.goto(url);
      const links=restored.getByRole('navigation',{name:'Main navigation'});
      await links.getByRole('button',{name:'Settings & backup',exact:true}).click();
      await restored.locator('#restore-file').setInputFiles({name:'actual-cost-test.pcobak',mimeType:'application/octet-stream',buffer:bytes});
      await restored.getByRole('button',{name:'Verify and restore',exact:true}).click();
      await restored.getByRole('dialog').getByRole('button',{name:'Replace with backup',exact:true}).click();
      await restored.getByText('Backup restored and saved.',{exact:true}).waitFor();
      await links.getByRole('button',{name:'Change orders',exact:true}).click();
      await restored.getByRole('button',{name,exact:true}).click();
      await restored.getByRole('region',{name:'Actual job cost'}).getByText('17.24%',{exact:true}).waitFor();
    }finally{await profile.close();}
    await p.reload(); await go();
    await card.getByText('17.24%',{exact:true}).waitFor();
    await p.getByRole('button',{name:'Duplicate',exact:true}).click();
    await p.getByRole('heading',{name:name+' (copy)',exact:true}).waitFor();
    await card.getByText('Not recorded',{exact:true}).waitFor();
  }finally{await browser?.close();server.kill();}
});

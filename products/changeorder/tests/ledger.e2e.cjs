'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.join(__dirname,'..');

test('real browser: ledger adjusts by keyboard, blocks paid reversal, reopens billing and persists append-only history',{timeout:60000},async()=>{
  // Reuse the shipping server while selecting an ephemeral, test-only port.
  const fixture=(await fs.readFile(path.join(root,'serve.mjs'),'utf8')).replace('port=48731, address=', 'port=0, address=')
    .replace('req.headers.host!==`${host}:${port}`','req.headers.host!==`${host}:${server.address().port}`')
    .replace('${address}/','http://${host}:${server.address().port}/');
  const server=spawn(process.execPath,['--input-type=module','-e',fixture],{cwd:root,stdio:['ignore','pipe','pipe']});
  let browser;
  try {
    const announcement=await Promise.race([once(server.stdout,'data'),once(server.stderr,'data')]);
    const url=String(announcement[0]).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    assert(url,String(announcement[0]));
    browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(9000);
    await p.goto(url);
    await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await p.evaluate(async()=>{
      const {load,save}=await import('/lib/storage.mjs');
      const {demoData}=await import('/lib/domain.mjs');
      await save(demoData(),(await load()).revision);
    });
    const go=async()=>{
      await p.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Change orders',exact:true}).click();
      await p.getByRole('button',{name:'Replace damaged subfloor',exact:true}).click();
    };
    const adjust=async(kind,ref)=>{
      await p.getByRole('button',{name:`Adjust ${kind} ${ref}`,exact:true}).press('Enter');
      const form=p.getByRole('form',{name:`Adjust ${kind}`,exact:true});
      assert(await form.getByLabel('Adjustment type').evaluate(node=>document.activeElement===node));
      return form;
    };
    const receiptHistory=p.getByRole('table',{name:'Receipt history'});
    const billingHistory=p.getByRole('table',{name:'Billing history'});
    await p.reload();
    await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await go();
    let form=await adjust('billing entry','INV-DEMO-103');
    await form.getByLabel('Adjustment type').selectOption('reverse');
    await form.getByLabel('Reason for adjustment').fill('Duplicate entry');
    assert(await form.getByLabel('Correct amount').isHidden());
    await form.getByRole('button',{name:'Reverse entry',exact:true}).click();
    await p.getByRole('alert').filter({hasText:/reverse or correct the recorded receipt first/i}).first().waitFor();
    assert.equal(await billingHistory.locator('tbody tr').count(),1);
    await form.getByRole('button',{name:'Cancel adjustment'}).click();
    form=await adjust('receipt','DEMO-REC-02');
    await form.getByLabel('Correct amount').fill('500');
    await form.getByLabel('Correct reference').fill('REC-REPLACEMENT');
    await form.getByLabel('Reason for adjustment').fill('The receipt amount was entered incorrectly');
    await form.getByRole('button',{name:'Save correction'}).click();
    await p.getByRole('heading',{name:'Net received · $500.00'}).waitFor();
    assert.equal(await receiptHistory.locator('tbody tr').count(),3);
    assert.equal(await p.getByRole('button',{name:'Adjust receipt DEMO-REC-02',exact:true}).count(),0);
    form=await adjust('billing entry','INV-DEMO-103');
    await form.getByLabel('Correct amount').fill('600');
    await form.getByLabel('Correct reference').fill('INV-REPLACEMENT');
    await form.getByLabel('Reason for adjustment').fill('Applied agreed correction');
    await form.getByRole('button',{name:'Save correction'}).click();
    await p.getByRole('heading',{name:'Net billed · $600.00'}).waitFor();
    await p.getByText(/Billing reopened by an adjustment/).waitFor();
    assert.equal(await billingHistory.locator('tbody tr').count(),3);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.reload();
    await p.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await go();
    assert.equal(await receiptHistory.locator('tbody tr').count(),3);
    assert.equal(await billingHistory.locator('tbody tr').count(),3);
    assert.equal(await p.getByRole('heading',{name:'Net billed · $600.00'}).count(),1);
    form=await adjust('receipt','REC-REPLACEMENT');
    await form.getByLabel('Adjustment type').selectOption('reverse');
    await form.getByLabel('Reason for adjustment').fill('Bank transfer was returned');
    await form.getByRole('button',{name:'Reverse entry',exact:true}).click();
    await p.getByRole('heading',{name:'Net received · $0.00'}).waitFor();
    const saved=await p.evaluate(async()=>{
      const {load,createArchive,parseArchive}=await import('/lib/storage.mjs');
      const {data}=await load();
      const restored=await parseArchive(await createArchive(data));
      const find=d=>d.orders.find(o=>o.id==='demo-order-3');
      return {current:find(data), restored:find(restored)};
    });
    assert.deepEqual(saved.restored,saved.current,'portable v2 archive retains the complete ledger');
    assert.deepEqual(saved.current.receipts.map(r=>r.cents),[66750,-66750,50000,-50000]);
    assert.deepEqual(saved.current.bills.map(r=>r.cents),[66750,-66750,60000]);
    assert.equal(saved.current.events.at(-1).status,'Billed');
  } finally {
    if(browser)await browser.close();
    server.kill();
  }
});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const home='http://127.0.0.1:48732/';
const sections=['Overview','Time','Calendar','Clients','Projects','Billing','Expenses','Profitability','Reports','Settings & Backup'];
test('Screen matrix: six viewport/scale cases, all ten areas, no page overflow and intact financial cells',{timeout:75000},async()=>{
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});let browser;
 try{
  assert.match(String((await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]))[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1920,height:1080}});
  p.setDefaultTimeout(6000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(home);const button=(s)=>p.getByRole('button',{name:s,exact:true});
  await button('Explore sample data').click();
  const go=s=>p.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:s,exact:true}).click();
  for(const [w,h,z] of [[1280,720,1],[1366,768,1],[1920,1080,1],[1366,768,1.25],[1366,768,1.5],[390,830,1]]){
   // Match effective CSS viewport at OS/WebView scale; no claim of native DPI testing.
   await p.setViewportSize({width:Math.floor(w/z),height:Math.floor(h/z)});
   for(const v of sections){
    await go(v);
    assert.equal(await p.locator('main > [role=alert]').count(),0,v);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),v+' overflow '+w+'/'+z);
    if(process.env.EVIDENCE_DIR&&w===1366&&z===1){
     const dir=path.join(process.env.EVIDENCE_DIR,'screens');await fs.mkdir(dir,{recursive:true});
     await p.screenshot({path:path.join(dir,v.toLowerCase().replace(/[^a-z]+/g,'-')+'.jpg'),type:'jpeg',quality:80});
    }
   }
  }
  await p.setViewportSize({width:1050,height:750});
  await go('Overview');
  assert.equal(await p.locator('.plot').count(),6);await button('Today').click();
  await p.getByText(/102\.50 h accumulated/).first().waitFor();
  const budget=await p.locator('.budget-row meter').first().getAttribute('value');
  await button('Last month').click();assert.equal(await p.locator('.budget-row meter').first().getAttribute('value'),budget);
  await go('Profitability');const proj=p.getByRole('table',{name:'Project profitability'});await proj.waitFor();
  await button('Show financial columns').click();assert.equal(await proj.getByRole('columnheader').count(),10);
  for(const css of await proj.locator('td.num').evaluateAll(ns=>ns.map(e=>[getComputedStyle(e).whiteSpace,getComputedStyle(e).textAlign])))assert.deepEqual(css,['nowrap','right']);
  await proj.locator('tbody button').first().click();await p.getByRole('dialog').getByRole('table',{name:'Result components'}).getByText('Economic result',{exact:true}).waitFor();
  await p.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
  await button('Exit demo').click();
  await p.evaluate(async()=>{
    const {emptyWorkspace}=await import('/lib/workspace.mjs'),{save}=await import('/lib/storage.mjs');
    const w=emptyWorkspace();
    w.clients=[{id:'c',name:'International '.repeat(12).trim()}];
    w.projects=[{id:'p',name:'ProfessionalConsultingAndProduction'.repeat(5),clientId:'c',pricing:'fixed',contractCents:88342512345678}];
    w.entries=[{id:'e',projectId:'p',date:'2026-11-20',durationMs:3600000,billable:true,costRateCents:10}];
    await save(w,0);
  });
  await p.reload();await go('Profitability');await p.getByText('Dates & scope',{exact:true}).click();await button('Clear').click();
  const cells=p.getByRole('table',{name:'Project profitability'}).locator('td.num');
  assert.ok((await cells.allTextContents()).includes('$883,425,123,456.68'));
  assert.equal(await cells.evaluateAll(ns=>ns.every(n=>getComputedStyle(n).whiteSpace==='nowrap')),true);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=process.env.FIELDOPS_UI_ROOT||path.resolve(__dirname,'..'), out=path.resolve(__dirname,'evidence');fs.mkdirSync(out,{recursive:true});
const allowed={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const srv=http.createServer((req,res)=>{let file;
 try{const url=new URL(req.url,'http://127.0.0.1');file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!allowed[path.extname(file)])throw Error();
 res.setHeader('Content-Type',allowed[path.extname(file)]);res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});
(async()=>{
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+srv.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:1366,height:768},acceptDownloads:true});
 const p=await ctx.newPage(); const errors=[], external=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:'))external.push(r.url());});
 const open=async(name)=>{await p.locator('nav').getByRole('button',{name,exact:true}).click();await p.locator('main h1').waitFor();assert(!await p.getByText('Unable to show this view').count(),await p.locator('main').innerText());};
 const by=(name)=>p.getByRole('button',{name,exact:true});
 const field=(name)=>p.locator('#modal-form [name="'+name+'"]');
 const opt=async(name,i=1)=>await field(name).selectOption({index:i});
 const save=async()=>{await p.locator('#modal-form').getByRole('button',{name:'Save',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('dialog').open||Boolean(document.querySelector('#form-error')?.textContent));const e=await p.locator('#form-error').allTextContents();assert(!e.some(Boolean),JSON.stringify(e));};
 await p.addInitScript(()=>{
  window.fieldops={
   load:async()=>{
    const {seedDemo}=await import('/src/demo.mjs');
    const s=seedDemo();
    const template=s.jobs.find(j=>j.status==='completed');
    s.visits=[];s.costs=[];s.movements=[];s.invoices=[];s.receipts=[];
    s.jobs=Array.from({length:100000},(_,i)=>({
      ...template,id:'rc-job-'+i,title:'Fixture work order '+String(i).padStart(6,'0'),
      amountCents:10000,status:i===0?'completed':'draft'
    }));
    return {state:s,revision:s.revision};
   }
  };
 });
 await p.goto(base,{timeout:40000});
 await p.locator('main h1').waitFor({timeout:40000});
 assert.equal(await p.getByText('Unable to open workspace',{exact:false}).count(),0);
 const start=performance.now();
 await open('Work orders');
 const status=p.locator('#jobs-page-status');
 const q=p.locator('#quick-search'),filter=p.locator('[data-filter=jobStatus]');
 const rows=p.locator('main tbody tr');
 if(process.env.EXPECT_FROZEN){
  assert.equal(await rows.count(),150);
  await filter.selectOption('completed');assert.equal(await rows.count(),0);
  await q.fill('Fixture work order 000000');assert.equal(await rows.count(),1);
  console.log('REPRO: frozen UI left the only completed work order out of its Completed filter until a unique search.');
  return;
 }
 assert.match(await status.innerText(),/Showing 1–50 of 100000 work orders · Page 1 of 2000/);
 const gridMs=Math.round(performance.now()-start);
 assert.equal(await rows.count(),50);
 const testPage=p.locator('#jobs-page-form [name=page]');
 await testPage.fill('2000');await testPage.press('Enter');
 assert.match(await status.innerText(),/Showing 99951–100000 of 100000 work orders · Page 2000 of 2000/);
 assert(await status.evaluate(x=>x===document.activeElement));
 await p.getByText('Fixture work order 000000',{exact:true}).waitFor();
 await rows.filter({hasText:'Fixture work order 000000'}).getByRole('button',{name:'Open job'}).click();
 await p.getByRole('heading',{name:'Fixture work order 000000'}).waitFor();
 await p.keyboard.press('Escape');
 await filter.selectOption('completed');
 assert.match(await status.innerText(),/Showing 1–1 of 1 work orders/);
 await filter.selectOption('unbilled');
 assert.match(await status.innerText(),/Showing 1–1 of 1 work orders/);
 assert.equal(await rows.count(),1);
 await filter.selectOption('');
 await q.fill('Fixture work order 000000');
 assert.match(await status.innerText(),/Showing 1–1 of 1 work orders/);
 assert.equal(await rows.count(),1);
 await q.fill('Fixture work order 0000');
 assert.equal(await rows.count(),50);
 await p.screenshot({path:path.join(out,'20-work-orders-filtered.png')});
 await q.fill('');
 await p.screenshot({path:path.join(out,'21-work-orders-dense.png')});
 console.log('PASS 100,000 jobs all reachable, 50 DOM rows, correct filtered older job, exact last page and keyboard focus; initial click to result '+gridMs+' ms (Chromium/Linux, not native Windows).');
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);srv.close();process.exitCode=1});

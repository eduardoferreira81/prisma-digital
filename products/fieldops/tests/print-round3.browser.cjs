'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync,mkdtempSync,rmSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const http=require('node:http'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const root=path.resolve(__dirname,'..');
test('desktop report actions use distinct bridges; actual Chromium PDF remains legible',{timeout:40000},async()=>{
 const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.png':'image/png'};
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const f=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  try{
   if(!f.startsWith(root+path.sep)||!types[path.extname(f)])throw Error();
   res.writeHead(200,{'Content-Type':types[path.extname(f)]});res.end(readFileSync(f));
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const dir=mkdtempSync(path.join(os.tmpdir(),'fieldops-print-'));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1366,height:850}});
  page.setDefaultTimeout(7500);
  await page.addInitScript(()=>{
   const states={};
   globalThis.output=[];
   globalThis.fieldops={
    themeGet:async()=>'system',themeSet:async m=>m,load:async m=>states[m]??null,
    save:async (mode,state)=>{states[mode]={state,revision:state.revision};return {revision:state.revision};},
    printPdf:async name=>{output.push(['pdf',name]);return true;},
    print:async ()=>{output.push(['printer',document.querySelector('#print-area h1').textContent]);}
   };
  });
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByRole('button',{name:'Open demo',exact:true}).click();
  await page.getByRole('button',{name:'Back to live workspace',exact:true}).waitFor();
  await page.keyboard.press('Control+p');assert.deepEqual(await page.evaluate(()=>output),[]);
  const nav=label=>page.locator('nav').getByRole('button',{name:label,exact:true}).click();
  await nav('Schedule & dispatch');
  await page.getByRole('button',{name:'Daily dispatch PDF',exact:true}).click();
  await page.waitForFunction(()=>output.length===1);
  await page.keyboard.press('Control+p');
  await page.waitForFunction(()=>output.length===2);
  assert.deepEqual(await page.evaluate(()=>output.map(row=>row[0])),['pdf','printer']);
  const pdf=path.join(dir,'dispatch.pdf');
  await page.pdf({path:pdf,preferCSSPageSize:true,printBackground:true});
  const printed=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
  assert.match(printed,/Daily Dispatch Schedule/);
  assert.match(printed,/Professional/);
  assert.doesNotMatch(printed,/Back to live workspace/);
  await page.emulateMedia({media:'print'});
  assert.deepEqual(await page.locator('#print-area th').evaluateAll(ths=>[...new Set(ths.map(th=>getComputedStyle(th).overflowWrap))]),['break-word']);
  // Extend the actual dispatch table with uniquely numbered fictional rows
  // to test landscape pagination, complete business words and header repeat.
  await page.locator('#print-area table').evaluate(table=>{
   const sample=table.tBodies[0].rows[0];
   const rows=Array.from({length:130},(_,i)=>{
    const row=sample.cloneNode(true);
    row.cells[0].textContent='QA-'+String(i).padStart(3,'0');
    row.cells[1].textContent='Electromechanical maintenance';
    return row;
   });
   table.tBodies[0].replaceChildren(...rows);
   table.closest('#print-area').classList.add('report-wide');
  });
  const wide=path.join(dir,'dispatch-wide.pdf');
  await page.pdf({path:wide,preferCSSPageSize:true,printBackground:true});
  const pages=execFileSync('pdftotext',['-layout',wide,'-'],{encoding:'utf8'}).split('\f').filter(p=>p.trim());
  assert.ok(pages.length>1);
  assert.ok(pages.every(p=>p.includes('Professional')));
  const allText=pages.join(' ');
  assert.equal((allText.match(/Electromechanical/g)||[]).length,130);
  assert.deepEqual([...allText.matchAll(/QA-(\d{3})/g)].map(m=>Number(m[1])),Array.from({length:130},(_,i)=>i));
  await page.emulateMedia({media:'screen'});
  await nav('Reports');
  await page.getByRole('button',{name:'Print…',exact:true}).click();
  await page.waitForFunction(()=>output.length===3);
  await page.getByRole('button',{name:'Export PDF',exact:true}).click();
  await page.waitForFunction(()=>output.length===4);
  assert.deepEqual(await page.evaluate(()=>output.map(row=>row[0])),['pdf','printer','printer','pdf']);
 } finally {await browser?.close();server.close();rmSync(dir,{recursive:true,force:true});}
});

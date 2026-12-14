const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml'};
const serve=http.createServer(async (req,res)=>{
 try{
   const u=new URL(req.url,'http://127.0.0.1');
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();
   res.setHeader('Content-Type',types[path.extname(file)]);res.end(await fs.readFile(file));
 }catch{res.writeHead(404).end();}
});
test('report workspace exports all rows to CSV and repeated-header print PDF, with customer privacy',{timeout:35000},async()=>{
 const {fixture}=await import('./report-fixture-020.mjs');
 const {parseCsv}=await import('../src/domain/extras.mjs');
 const {s,vendor}=fixture(92);
 const evidence=process.env.REPORT_EVIDENCE||path.join(__dirname,'report-020-evidence');
 await fs.mkdir(evidence,{recursive:true});
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));
 const origin='http://127.0.0.1:'+serve.address().port;
 let browser;try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultTimeout(7000);
  const errors=[],externals=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!r.url().startsWith(origin+'/'))externals.push(r.url());});
  let csvDownload=null;
  await p.exposeFunction('qaReportLoad',()=>({state:s,revision:s.revision}));
  await p.exposeFunction('qaReportExport',o=>{csvDownload=o;return true;});
  await p.addInitScript(()=>{
    window.fieldops={load:()=>window.qaReportLoad(),exportFile:x=>window.qaReportExport(x),printPdf:async()=>false};
  });
  await p.goto(origin);
  const page=(name)=>p.locator('nav').getByRole('button',{name,exact:true});
  const button=(name)=>p.getByRole('button',{name,exact:true});
  const filter=(key)=>p.locator('[data-filter="'+key+'"]');
  await page('Reports').click();
  await filter('reportKey').selectOption('purchase-commitments');
  await filter('vendorFilter').selectOption(vendor.id);
  await filter('from').fill('2026-12-12');await filter('from').dispatchEvent('change');
  await filter('to').fill('2026-12-12');await filter('to').dispatchEvent('change');
  await p.getByText(/92 rows/).waitFor();
  await p.screenshot({path:path.join(evidence,'purchase-commitments.png')});

  await button('Export CSV').click();
  for(let i=0;i<15&&!csvDownload;i++)await p.waitForTimeout(50);
  assert.ok(csvDownload);const csv=parseCsv(csvDownload.content);
  assert.equal(csv.length,93);assert.equal(csv[0].cells.at(-1),'Open commitment (cents)');
  assert.equal(csv.slice(1).reduce((n,r)=>n+Number(r.cells.at(-1)),0),274500);
  assert.equal(csv.every(r=>!r.cells.includes('Southern Supply')),true);
  assert.equal(csv[1].cells[1],"'=Harbor \"North\" Supply");
  await fs.writeFile(path.join(evidence,'purchase-commitments.csv'),csvDownload.content);

  await button('PDF / print').click();
  await p.locator('#print-area h1').filter({hasText:'Purchase Commitments'}).waitFor({state:'attached'});
  const pdf=path.join(evidence,'purchase-commitments-92-rows.pdf');
  await p.pdf({path:pdf,printBackground:true,preferCSSPageSize:true});
  const pdfText=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
  const pages=pdfText.split('\f').filter(x=>x.trim());
  assert.ok(pages.length>=3,'Expected at least three pages.');
  const count=Number(execFileSync('pdfinfo',[pdf],{encoding:'utf8'}).match(/^Pages:\s+(\d+)/m)?.[1]);
  assert.equal(pages.length,count,'Expected no blank PDF pages.');
  for(const pg of pages){assert.match(pg,/PO reference/);assert.match(pg,/Open commitment/);}
  assert.equal((pdfText.match(/PO-DEMO-01/g)||[]).length,92);
  assert.match(pdfText,/Supplier:.*Harbor/);
  assert.match(pdfText,/\$15\.00/);assert.match(pdfText,/\$30\.00/);
  assert.doesNotMatch(pdfText,/Southern Supply|PO-DEMO-02|PO-DRAFT|undefined|NaN/);

  await filter('reportKey').selectOption('customer-history');
  const chosen=s.customers.find(r=>r.name==='Harborline Property Group');
  await filter('customerFilter').selectOption(chosen.id);
  await button('PDF / print').click();
  await p.locator('#print-area h1').filter({hasText:'Customer Service History'}).waitFor({state:'attached'});
  const customerPdf=path.join(evidence,'customer-service-history.pdf');
  await p.pdf({path:customerPdf,printBackground:true,preferCSSPageSize:true});
  const customerText=execFileSync('pdftotext',['-layout',customerPdf,'-'],{encoding:'utf8'});
  assert.match(customerText,/Harborline Property Group/);
  assert.doesNotMatch(customerText,/Morgan Residence|Southern Supply|RET-DEMO|Actual cost|Open commitment/);
  assert.deepEqual(errors,[]);assert.deepEqual(externals,[]);
 }finally{if(browser)await browser.close();serve.close();}
});

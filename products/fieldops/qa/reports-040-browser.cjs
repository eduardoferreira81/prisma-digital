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
const {tmpdir}=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
test('joined service report and subtotals have equal scope and amounts in preview, CSV and PDF',{timeout:40000},async()=>{
 const {fixture}=await import('./report-fixture-020.mjs');
 const {parseCsv}=await import('../src/domain/extras.mjs');
 const {s,vendor}=fixture();
 const evidence=process.env.REPORT_EVIDENCE||path.join(__dirname,'report-040-evidence');
 await fs.mkdir(evidence,{recursive:true});const stateDir=await fs.mkdtemp(path.join(tmpdir(),'fo-reports-040-'));
 const store=new WorkspaceStore(stateDir);
 await store.save('live',{...s,revision:1},0);
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));
 const origin='http://127.0.0.1:'+serve.address().port;
 let browser;try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultTimeout(7500);
  const errors=[],externals=[];let download=null;
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!r.url().startsWith(origin+'/'))externals.push(r.url());});
  await p.exposeFunction('qaLoad',m=>store.load(m));
  await p.exposeFunction('qaSave',(m,v,e)=>store.save(m,v,e));
  await p.exposeFunction('qaExport',o=>{download=o;return true;});
  await p.addInitScript(()=>{
    window.fieldops={load:m=>window.qaLoad(m),save:(m,v,e)=>window.qaSave(m,v,e),exportFile:x=>window.qaExport(x),printPdf:async()=>false};
  });
  const button=(name)=>p.getByRole('button',{name,exact:true});
  const filter=(key)=>p.locator('[data-filter="'+key+'"]');
  const field=(key)=>p.locator('dialog [name="'+key+'"]');
  const openReports=async()=>{
   await p.locator('nav').getByRole('button',{name:'Reports',exact:true}).click();
   await filter('reportKey').selectOption('builder');
  };
  const save=async()=>{await button('Save').click();await p.locator('dialog').waitFor({state:'hidden'});};
  const pdf=async (title,filename)=>{
   await button('PDF / print').click();
   await p.locator('#print-area h1').filter({hasText:title}).waitFor({state:'attached'});
   const f=path.join(evidence,filename);await p.pdf({path:f,printBackground:true,preferCSSPageSize:true});
   return execFileSync('pdftotext',['-layout',f,'-'],{encoding:'utf8'});
  };
  const csv=async()=>{
   download=null;await button('Export CSV').click();
   for(let i=0;i<20&&!download;i++)await p.waitForTimeout(35);
   assert.ok(download);return download.content;
  };
  await p.goto(origin);await openReports();
  await filter('rbSource').selectOption('service-performance');
  await button('New template').click();
  await field('name').fill('Service and settlements');
  for(const key of ['professional','visitCount','actualMinutes','varianceMinutes','billedCents','receiptsCents','balanceCents'])await field('col-'+key).selectOption('yes');
  for(const key of ['actualMinutes','billedCents','receiptsCents'])await field('total-'+key).selectOption('yes');
  await field('subtotalBy').selectOption('customer');
  await save();
  const savedId=await filter('rbTemplate').inputValue();assert.ok(savedId);
  const drill=s.customers.find(r=>r.name==='Harborline Property Group');
  await filter('rbCustomer').selectOption(drill.id);
  await p.getByRole('cell',{name:'Subtotal',exact:true}).waitFor();
  await p.getByRole("cell",{name:"Subtotal",exact:true}).scrollIntoViewIfNeeded();
  await p.screenshot({path:path.join(evidence,'joined-service-preview.png')});
  const raw=await csv(), lines=parseCsv(raw);
  assert.equal(lines.length,4);
  assert.deepEqual(lines.slice(1).map(r=>r.cells[0]),['Detail','Subtotal','Total']);
  assert.match(raw,/100000/);assert.match(raw,/30000/);assert.doesNotMatch(raw,/Morgan Residence|Southern Supply/);
  await fs.writeFile(path.join(evidence,'joined-service.csv'),raw);
  const doc=await pdf('Service and settlements','joined-service.pdf');
  assert.match(doc,/Subtotal/);assert.match(doc,/\$1,000\.00/);assert.match(doc,/\$300\.00/);
  assert.doesNotMatch(doc,/Morgan Residence|Southern Supply|NaN|undefined/);
  await p.reload();await openReports();
  await filter('rbTemplate').selectOption(savedId);
  await p.getByRole('cell',{name:'Subtotal',exact:true}).first().waitFor();

  await filter('rbSource').selectOption('customer-service');await button('New template').click();
  await field('name').fill('Private layout nickname');await save();
  await p.getByText(/Select one customer before/).waitFor();
  download=null;await button('Export CSV').click();
  await p.locator('#notice').filter({hasText:/Select one customer before/}).waitFor();
  assert.equal(download,null);
  const customer=s.customers.find(r=>r.name==='Harborline Property Group');
  await filter('rbCustomer').selectOption(customer.id);
  const customerDoc=await pdf('Customer Work Summary','custom-customer-summary.pdf');
  assert.match(customerDoc,/Harborline Property Group/);
  assert.doesNotMatch(customerDoc,/Private layout nickname|Morgan Residence|Southern Supply|Actual cost|costCents|profit/i);
  await button('Delete template').click();await button('Confirm').click();
  const data=(await store.load('live')).state;
  assert.equal(data.settings.reportTemplates.length,1);
  assert.equal(data.purchaseOrders.length,3);
  const encrypted=await store.backup('live','fixture-passphrase-only');
  const recovery=new WorkspaceStore(path.join(stateDir,'restored'));
  const preview=await recovery.preview('live',encrypted,'fixture-passphrase-only');
  await recovery.restore('live',preview.token,0);
  const restored=(await recovery.load('live')).state;
  assert.deepEqual(restored.settings.reportTemplates,data.settings.reportTemplates);
  assert.deepEqual(errors,[]);assert.deepEqual(externals,[]);
 }finally{if(browser)await browser.close();serve.close();await fs.rm(stateDir,{recursive:true,force:true});}
});

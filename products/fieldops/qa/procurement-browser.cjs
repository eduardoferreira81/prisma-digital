const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
for(const transport of ['indexeddb','workspace-store'])test('FieldOps purchase, inventory and job costs via '+transport,async()=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fo-proc-ui-'));
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],external=[];
 if(transport==='workspace-store'){
  const store=new WorkspaceStore(dir);
  await p.exposeFunction('qaLoad',(mode)=>store.load(mode));
  await p.exposeFunction('qaSave',(mode,value,revision)=>store.save(mode,value,revision));
  await p.addInitScript(()=>{window.fieldops={load:(...a)=>window.qaLoad(...a),save:(...a)=>window.qaSave(...a)};});
 }
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
 await p.goto(origin);await p.locator('main h1').waitFor();
 const b=(name)=>p.getByRole('button',{name,exact:true});
 const nav=(name)=>p.locator('nav').getByRole('button',{name,exact:true}).click();
 const f=(name)=>p.locator('#modal-form [name="'+name+'"]');
 const clickSave=()=>p.locator('#modal-form').getByRole('button',{name:'Save',exact:true}).click();
 const saved=async()=>{await clickSave();await p.locator('dialog').waitFor({state:'hidden'});};
 const expectStock=async n=>{
  await nav('Inventory');
  assert.equal(await p.getByRole('row').filter({hasText:'Relay assembly'}).filter({hasText:'Main'}).first().getByRole('cell').nth(2).innerText(),String(n));
 };
 await b('Open demo').click();await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
 await expectStock(90);await nav('Purchasing');await b('Activate in this workspace').click();await b('Confirm').click();
 await b('Add supplier').click();await f('name').fill('Harbor Parts QA');await saved();
 await b('New purchase order').click();await f('vendorId').selectOption({index:1});await f('reference').fill('PO-TEST-01');
 await f('catalogId').selectOption({label:'Relay assembly'});await f('quantity').fill('10');await f('unitCostCents').fill('2.99');await saved();
 await b('Issue locally').click();await b('Confirm').click();
 await b('Record delivery').click();await f('quantity').fill('11');await f('deliveryRef').fill('BOX-A');await clickSave();
 await p.getByText('Receipt exceeds quantity still on order.',{exact:true}).waitFor();
 await f('quantity').fill('6');await f('unitCostCents').fill('3.14');await saved();
 assert.match(await p.getByRole('row').filter({hasText:'BOX-A'}).innerText(),/\$3\.14\s+Recorded rate/);
 assert.match(await p.getByRole('row').filter({hasText:'Harbor Parts QA'}).filter({hasText:'PO-TEST-01'}).innerText(),/10\s+6\s+4/);
 await p.screenshot({path:path.join(__dirname,'purchasing-'+transport+'.png')});
 await expectStock(96);await b('Post material to job').click();
 await f('catalogId').selectOption({label:'Relay assembly'});await f('jobId').selectOption({label:'Annex electrical service'});
 await f('quantity').fill('2');await f('unitCostCents').fill('3.14');await f('reference').fill('USE-TEST-1');await saved();
 await expectStock(94);await nav('Profitability');await p.getByText('$643.72',{exact:true}).first().waitFor();
 await nav('Expenses');await b('Record cost').click();await f('jobId').selectOption({label:'Annex electrical service'});
 await f('kind').selectOption('material');await f('amountCents').fill('6.28');await f('reference').fill('USE-TEST-1');await clickSave();
 await p.getByText(/already recorded as stock or an expense/).waitFor();
 await b('Cancel').click();
 await p.reload();await b('Open demo').click();await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
 await expectStock(94);await nav('Purchasing');await b('Return to supplier').click();await f('quantity').fill('1');await f('returnRef').fill('RMA-01');await f('note').fill('Defective part');await saved();
 await expectStock(93);await nav('Profitability');await p.getByText('$643.72',{exact:true}).first().waitFor();
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();await new Promise(ok=>serve.close(ok)); await fs.promises.rm(dir,{recursive:true,force:true});}
});

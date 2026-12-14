const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
test('stock controls and capacity in FieldOps through the actual Node disk store',async()=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fo-stock-ui-'));
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],external=[],store=new WorkspaceStore(dir);
 await p.exposeFunction('qaLoad',mode=>store.load(mode));await p.exposeFunction('qaSave',(mode,value,revision)=>store.save(mode,value,revision));
 await p.addInitScript(()=>{window.fieldops={load:(...a)=>window.qaLoad(...a),save:(...a)=>window.qaSave(...a)};});
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
 await p.goto(origin);await p.locator('main h1').waitFor();
 const b=name=>p.getByRole('button',{name,exact:true}),nav=name=>p.locator('nav').getByRole('button',{name,exact:true}).click();
 const f=name=>p.locator('#modal-form [name="'+name+'"]');
 const clickSave=()=>p.locator('#modal-form').getByRole('button',{name:'Save',exact:true}).click();
 const saved=async()=>{await clickSave();await p.locator('dialog').waitFor({state:'hidden'});};
 const mat=()=>f('catalogId').selectOption({label:'Relay assembly'});
 const row=label=>p.locator('main table').first().getByRole('row').filter({hasText:'Relay assembly'}).filter({hasText:label});
 await b('Open demo').click();await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
 await nav('Purchasing');await b('Activate in this workspace').click();await b('Confirm').click();
 await nav('Inventory');await b('Reserve for job').click();await mat();await f('jobId').selectOption({label:'Annex electrical service'});await f('quantity').fill('10');await saved();
 assert.match(await row('Main').innerText(),/Main\s+90\s+10\s+80/);
 await b('Transfer stock').click();await mat();await f('to').fill('Van 1');await f('quantity').fill('81');await f('note').fill('Stage for service');
 await clickSave();await p.getByText('Not enough unreserved stock.',{exact:true}).waitFor();
 await f('quantity').fill('8');await saved();assert.match(await row('Van 1').innerText(),/Van 1\s+8\s+0\s+8/);
 await b('Use reserved').click();await f('quantity').fill('2');await f('unitCostCents').fill('3.14');await f('reference').fill('QA-R1');await saved();
 assert.match(await row('Main').innerText(),/Main\s+80\s+8\s+72/);
 await b('Release').click();await f('quantity').fill('4');await f('note').fill('Reduced scope');await saved();
 await b('Count & reconcile').click();await mat();await f('expectedOnHand').fill('81');await f('counted').fill('79');await f('note').fill('Bin audit');
 await clickSave();await p.getByText(/Stock changed since the count began/).waitFor();await f('expectedOnHand').fill('80');await saved();
 assert.match(await row('Main').innerText(),/Main\s+79\s+4\s+75/);
 await p.screenshot({path:path.join(__dirname,'stock-controls.png')});
 await nav('Profitability');await p.getByText('$643.72',{exact:true}).first().waitFor();
 await nav('Team');await p.getByRole('row').filter({hasText:'Casey Brooks'}).getByRole('button',{name:'Working hours'}).click();await saved();
 await nav('Capacity');const visitCount=(await store.load('demo')).state.visits.length;
 await p.locator('[data-filter=date]').fill('2026-12-14');await p.locator('[data-filter=date]').dispatchEvent('change');
 await p.getByRole('row').filter({hasText:'Casey Brooks'}).filter({hasText:'480'}).first().waitFor();
 await p.screenshot({path:path.join(__dirname,'capacity.png')});
 assert.equal((await store.load('demo')).state.visits.length,visitCount);
 await p.reload();await b('Open demo').click();await p.getByText('Fictional demonstration.',{exact:false}).waitFor();await nav('Inventory');
 assert.match(await row('Main').innerText(),/Main\s+79\s+4\s+75/);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();await new Promise(ok=>serve.close(ok));await fs.promises.rm(dir,{recursive:true,force:true});}
});

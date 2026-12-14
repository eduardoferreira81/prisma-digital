const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});


test('workspace currency selects JPY/KWD from Settings, preserves display, rejects excess precision and relabeling', {timeout:29000},async()=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fo-money-ui-'));
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const errors=[],external=[];
  for(const c of [
   {code:'JPY',input:'1234',incorrect:'1234.1',minor:1234,visible:'¥1,234'},
   {code:'KWD',input:'12.345',incorrect:'12.3456',minor:12345,visible:/KWD\s12\.345/}
  ]){
   const page=await browser.newPage({viewport:{width:1366,height:768}}),store=new WorkspaceStore(path.join(dir,c.code));
   page.setDefaultTimeout(5000);page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
   await page.exposeFunction('qaLoad',mode=>store.load(mode));await page.exposeFunction('qaSave',(mode,value,revision)=>store.save(mode,value,revision));
   await page.addInitScript(()=>{window.fieldops={load:(...a)=>window.qaLoad(...a),save:(...a)=>window.qaSave(...a),printPdf:async()=>false};});
   const b=name=>page.getByRole('button',{name,exact:true});
   const f=name=>page.locator('#modal-form [name="'+name+'"]');
   const save=async()=>{await b('Save').click();await page.waitForFunction(()=>!document.querySelector('dialog').open||Boolean(document.querySelector('#form-error')?.textContent));if(await page.locator('dialog').isVisible())throw Error(await page.locator('#form-error').textContent());};
   const nav=name=>page.locator('nav').getByRole('button',{name,exact:true}).click();
   await page.goto(origin);await page.locator('main h1').waitFor();
   await nav('Settings & backup');await b('Edit workspace').click();
   await f('currency').selectOption(c.code);await save();
   assert.match(await page.locator('#scope').innerText(),new RegExp(c.code+'$'));
   await nav('Inventory'); await b('New catalog item').click();
   await f('name').fill('Pressure fitting');await f('priceCents').fill(c.incorrect);
   await b('Save').click();await page.locator('#form-error').getByText(/without commas/).waitFor();
   await f('priceCents').fill(c.input);await save();
   assert.equal((await store.load('live')).state.catalog[0].priceCents,c.minor);
   await nav('Reports');
   await page.locator('[data-filter=reportKey]').selectOption('catalog');
   const table=page.locator('main table');
   const visible=c.visible instanceof RegExp?c.visible:new RegExp(c.visible.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&'));
   assert.match(await table.innerText(),visible);
   await b('PDF / print').click();
   assert.match(await page.locator('#print-area').textContent(),visible);
   assert.match(await page.locator('#print-area').textContent(),new RegExp('· '+c.code));
   await nav('Settings & backup');await b('Edit workspace').click();
   await f('currency').selectOption('USD');await b('Save').click();
   await page.locator('#form-error').getByText(/cannot change currency/).waitFor();
   await page.getByRole('button',{name:'Cancel',exact:true}).click();
   await page.reload();await page.locator('main h1').waitFor();
   assert.match(await page.locator('#scope').innerText(),new RegExp(c.code+'$'));
   await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();serve.close();await fs.promises.rm(dir,{recursive:true,force:true});}
});

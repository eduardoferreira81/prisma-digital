const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});

test('long estimate adds and removes real rows, reuses a package and prints every line', {timeout:90000},async()=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fo-long-estimate-'));
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok)); const origin='http://127.0.0.1:'+serve.address().port;
 let browser;try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}}),store=new WorkspaceStore(dir),errors=[];
  await p.exposeFunction('qaLoad',mode=>store.load(mode));await p.exposeFunction('qaSave',(mode,value,revision)=>store.save(mode,value,revision));
  await p.addInitScript(()=>{window.fieldops={load:(...a)=>window.qaLoad(...a),save:(...a)=>window.qaSave(...a),printPdf:async()=>false};});
  p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.locator('main h1').waitFor();
  const b=name=>p.getByRole('button',{name,exact:true}),f=name=>p.locator('#modal-form [name="'+name+'"]');
  const save=async()=>{await b('Save').click();await p.locator('dialog').waitFor({state:'hidden'});};
  await b('Open demo').click();await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
  await p.locator('nav').getByRole('button',{name:'Estimates',exact:true}).click();
  async function start(title){
   await b('New estimate').click();
   await f('customerId').selectOption({label:'Harborline Property Group'});
   await f('locationId').selectOption({label:'Commercial Annex · Harborline Property Group'});
   await f('title').fill(title);
  }
  await start('Extended service proposal');
  for(let n=0;n<=65;n++){
   if(n)await b('Add line').click();
   await f('ld'+n).fill('Fixture line '+String(n+1).padStart(3,'0'));
   await f('lp'+n).fill('12.50');await f('lk'+n).fill('6.00');
  }
  await p.getByRole('button',{name:'Remove line 3',exact:true}).click();
  assert.equal(await f('ld2').count(),0);await save();
  const row=t=>p.locator('main table').first().getByRole('row').filter({hasText:t});
  const first=row('Extended service proposal');
  assert.match(await first.innerText(),/\$812\.50/);
  await first.getByRole('button',{name:'Save package'}).click();await f('name').fill('Reusable 65-line scope');await save();
  await start('Reused service proposal');await f('ld0').fill('Separate diagnostic visit');await f('lp0').fill('50');await f('lk0').fill('20');await save();
  const second=row('Reused service proposal');
  await second.getByRole('button',{name:'Add package'}).click();await f('packageId').selectOption({label:'Reusable 65-line scope · 65 lines'});await save();
  assert.match(await second.innerText(),/\$862\.50/);
  await second.getByRole('button',{name:'PDF / print'}).click();
  await p.locator('#print-area').getByText('Fixture line 066',{exact:true}).waitFor({state:'attached'});
  const dom=await p.locator('#print-area').textContent();
  assert.doesNotMatch(dom,/Fixture line 003|\$6\.00|\$20\.00/);
  const file=path.join(root,'qa/estimate-020-multipage.pdf');
  await p.pdf({path:file,printBackground:true,preferCSSPageSize:true});
  const output=require('node:child_process').execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
  assert.equal([...output.matchAll(/Fixture line [0-9]{3}/g)].length,65);
  assert.ok([...output.matchAll(/Description +Quantity +Unit price/g)].length>=2,'table header repeats');
  assert.match(output,/Customer total \$862\.50/);
  for(const region of output.trim().split('\f'))assert.match(region,/Fixture line [0-9]{3}/,'Every page must contain line items, not just a footer');
  assert.equal((await store.load('demo')).state.estimates.find(r=>r.title==='Reused service proposal').lines.length,66);
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();serve.close();await fs.promises.rm(dir,{recursive:true,force:true});}
});

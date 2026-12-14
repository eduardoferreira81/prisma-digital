const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
test('Analytics controls, source records, calculator labels and persistent opt-in Overview cards', {timeout:25000},async()=>{
 const server=http.createServer((req,res)=>{
  try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
   browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
   const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],external=[];
   await p.addInitScript(()=>{const seed=Date.parse('2026-12-12T19:34:00Z'),DateImpl=Date;window.Date=class extends DateImpl{constructor(...a){super(...(a.length?a:[seed]));}static now(){return seed;}};});
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
   const nav=x=>p.locator('nav').getByRole('button',{name:x,exact:true});
   const click=x=>p.getByRole('button',{name:x,exact:true}).click();
   await p.goto(origin);await click('Open demo');
   await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
   assert.equal(await p.locator('.dash-tiles button').count(),6);
   assert.equal(await p.getByRole('region',{name:'Optional analytics'}).count(),0);
   await nav('Operational intelligence').click();
   await p.getByRole('heading',{name:'Operational intelligence',exact:true}).waitFor();
   assert.match(await p.locator('.ana-overview').innerText(),/Quote conversion.*100\.0%/s);
   if(process.env.FIELDOPS_ANALYTICS_SCREENSHOT) await p.screenshot({path:process.env.FIELDOPS_ANALYTICS_SCREENSHOT});
   await p.getByText('Selected quote source records',{exact:true}).click();
   await click('Annex electrical service');
   await p.getByRole('dialog').getByRole('heading',{name:'Annex electrical service',exact:true}).waitFor();
   await p.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
   await p.locator('[data-filter="anaGroup"]').selectOption('customer');
   assert.match(await p.getByRole('region',{name:'Selected period profitability'}).innerText(),/Juniper Studio/);
   await p.locator('[data-filter="anaGroup"]').selectOption('professional');
   assert.match(await p.getByRole('region',{name:'Selected period profitability'}).innerText(),/Casey Brooks/);
   assert.match(await p.getByRole('region',{name:'Selected period profitability'}).innerText(),/Unassigned work/);
   await click('Add Quote conversion');
   await p.getByRole('button',{name:'Remove Quote conversion',exact:true}).waitFor();
   assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Remove Quote conversion');
   await nav('Overview').click();
   assert.equal(await p.locator('.dash-tiles button').count(),6);
   assert.match(await p.getByRole('region',{name:'Optional analytics'}).innerText(),/Quote conversion.*100\.0%/s);
   await p.reload();await click('Open demo');await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
   assert.match(await p.getByRole('region',{name:'Optional analytics'}).innerText(),/Quote conversion/);
   await nav('Operational intelligence').click();await click('Remove Quote conversion');await p.getByRole('button',{name:'Add Quote conversion',exact:true}).waitFor();await nav('Overview').click();
   assert.equal(await p.getByRole('region',{name:'Optional analytics'}).count(),0);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();server.close();}
});

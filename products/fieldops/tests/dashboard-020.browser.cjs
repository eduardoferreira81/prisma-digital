const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
test('integrated dashboard: six figures above fold, period update, real record drill-down and no external input', {timeout:25000},async()=>{
 const serve=http.createServer((req,res)=>{
  try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fo-dash020-'));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],external=[];
  await p.addInitScript(()=>{const seed=Date.parse('2026-12-12T19:34:00Z'),DateImpl=Date;window.Date=class extends DateImpl{constructor(...a){super(...(a.length?a:[seed]));}static now(){return seed;}};});
  p.on('pageerror', e=>errors.push(e.message));
  p.on('request', r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
  await p.goto(origin);
  await p.getByRole('button',{name:'Open demo',exact:true}).click();
  await p.getByText('Fictional demonstration.',{exact:false}).waitFor();
  await p.getByRole('heading',{name:'Dispatch overview'}).waitFor();
  for(const [width,height] of [[1366,768],[1280,720],[1000,640]]){
   await p.setViewportSize({width,height});
   const cards= p.locator('.dash-tiles .metric');
   assert.equal(await cards.count(),6);
   for(const card of await cards.all()){
    const b=await card.boundingBox();
    assert.ok(b.x>=0&&b.x+b.width<=width&&b.y>=0&&b.y+b.height<=height,`Priority card outside viewport ${width}: ${JSON.stringify(b)}`);
   }
  }
  await p.setViewportSize({width:1366,height:768});
  if(process.env.FIELDOPS_DASH_SCREENSHOT) await p.screenshot({path:process.env.FIELDOPS_DASH_SCREENSHOT});
  const act=x=>p.locator('[data-act="dash020"][data-id="'+x+'"]').first();
  await act('open').focus();await p.keyboard.press('Enter');
  await p.getByRole('heading',{name:'Open requests',exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'dash020-detail-title');
  await p.getByText('Intermittent garage outlet',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Open request',exact:true}).click();
  await p.getByRole('dialog').getByRole('heading',{name:'Intermittent garage outlet'}).waitFor();
  await p.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
  await act('close').click();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'dash020-title');
  await p.locator('[data-filter="dashRange"]').selectOption('28');
  assert.match(await p.locator('.dash-analysis').innerText(),/2026-11-15 through 2026-12-12/);
  await p.locator('[data-filter="dashRange"]').selectOption('custom');
  await p.locator('[data-filter="dashFrom"]').fill('2026-12-12');
  assert.match(await p.locator('.dash-analysis').innerText(),/2026-12-12 through 2026-12-12/);
  await act('finance').click();
  assert.match(await p.locator('.dash-finance-sources').innerText(),/DEMO-R02.*−\$100\.00/s);
  await act('close').click();
  await p.getByText('Exact values for financial trends',{exact:true}).click();
  assert.match(await p.getByRole('region',{name:'Financial trends',exact:true}).innerText(),/\$1,500\.00.+\$1,000\.00.+\$300\.00/s);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();serve.close();await fs.promises.rm(dir,{recursive:true,force:true});}
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
test('Customer and catalog details edit persisted records without creating duplicates', {timeout:25000},async()=>{
 const server=http.createServer((req,res)=>{
  try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const button=(s,name)=>s.getByRole('button',{name,exact:true});
  const nav=name=>button(p.locator('nav'),name).click();
  const dialog=p.locator('dialog'), field=name=>dialog.locator('[name="'+name+'"]');
  const row=name=>p.locator('main').getByRole('row').filter({hasText:name});
  const save=async()=>{await button(dialog,'Save').click();await dialog.waitFor({state:'hidden',timeout:5000});};
  await p.goto('http://127.0.0.1:'+server.address().port);
  await nav('Customers & locations');
  await button(p.locator('main'),'New customer').click();
  await field('name').fill('Fictional Kite Shop');await field('billingAddress').fill('123 Test Street');
  await field('contactName').fill('Fictional Primary Contact');await save();
  await button(row('Fictional Kite Shop'),'Open').click();
  await button(dialog,'Edit customer').click();
  assert.equal(await field('name').inputValue(),'Fictional Kite Shop');
  await field('name').fill('Fictional Summit Shop');await field('billingAddress').fill('');
  await field('kind').selectOption('commercial');await save();
  await row('Fictional Summit Shop').waitFor();assert.equal(await row('Fictional Kite Shop').count(),0);
  assert.match(await row('Fictional Summit Shop').innerText(),/Fictional Primary Contact/);
  await button(row('Fictional Summit Shop'),'Open').click();
  await button(dialog,'Edit customer').click();assert.equal(await field('billingAddress').inputValue(),'');
  await p.keyboard.press('Escape');
  await nav('Inventory');await button(p.locator('main'),'New catalog item').click();
  await field('name').fill('Fictional Bolt');await field('sku').fill('FIC-BOLT');
  await field('costCents').fill('10');await field('priceCents').fill('18.50');await save();
  await button(row('Fictional Bolt'),'Open').click();
  await button(dialog,'Edit catalog item').click();
  assert.equal(await field('costCents').inputValue(),'10.00');
  assert.equal(await field('kind').count(),0);
  await field('name').fill('Fictional Nut');await field('sku').fill('');await field('costCents').fill('');
  await field('priceCents').fill('20.25');await save();
  await p.reload();await nav('Inventory');await button(row('Fictional Nut'),'Open').waitFor();
  assert.equal(await row('Fictional Bolt').count(),0);
  await button(row('Fictional Nut'),'Open').click();await button(dialog,'Edit catalog item').click();
  assert.equal(await field('costCents').inputValue(),'');assert.equal(await field('sku').inputValue(),'');
  assert.equal(await field('priceCents').inputValue(),'20.25');assert.deepEqual(errors,[]);
 } finally {if(browser)await browser.close();server.close();}
});

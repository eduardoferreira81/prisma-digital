const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(bytes);}catch{res.writeHead(404).end();}
});
test('minimized tray preference requires explicit opt-in, persists and does not carry into demo', {timeout:25000},async()=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fo-alerts-ui-'));
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;
 try{
  const {seedDemo}=await import('../src/demo.mjs');
  const fixture={...seedDemo(),revision:1};fixture.settings.company='Fictional Alerts QA';
  const store=new WorkspaceStore(dir);await store.save('live',fixture,0);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],external=[],native=[];
  p.setDefaultTimeout(5500);
  await p.exposeFunction('qaLoad',mode=>store.load(mode));
  await p.exposeFunction('qaSave',(mode,value,revision)=>store.save(mode,value,revision));
  await p.exposeFunction('qaNotify',(...args)=>{native.push(args);return true;});
  await p.addInitScript(()=>{window.fieldops={load:(...a)=>window.qaLoad(...a),save:(...a)=>window.qaSave(...a),notifyLocalAlerts:(...a)=>window.qaNotify(...a)};});
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
  const b=n=>p.getByRole('button',{name:n,exact:true}), go=n=>p.locator('nav').getByRole('button',{name:n,exact:true}).click();
  const f=n=>p.locator('#modal-form [name="'+n+'"]');
  await p.goto(origin);await p.locator('main h1').waitFor();
  await go('Local alerts');assert.match(await p.locator('main').innerText(),/Minimized tray alerts: off/);
  assert.deepEqual((await store.load('live')).state,fixture);assert.deepEqual(native,[]);
  await b('Notification settings').click();
  await f('notify').selectOption('on');await f('minimized').selectOption('on');
  await b('Save').click();
  await p.getByText(/Minimized tray alerts: enabled/).waitFor();
  assert.equal((await store.load('live')).state.settings.alertInTray,true);
  assert.deepEqual(native,[[]]); // browser bridge substitutes real OS IPC
  await p.reload();await go('Local alerts');
  await p.getByText(/Minimized tray alerts: enabled/).waitFor();
  await p.screenshot({path:path.join(root,'qa/tray-040-settings.png')});
  await b('Open demo').click();await go('Local alerts');
  await p.getByText(/Minimized tray alerts: off/).waitFor();
  await b('Back to live workspace').click();await go('Local alerts');
  await b('Notification settings').click();await f('minimized').selectOption('off');
  await b('Save').click();await p.getByText(/Minimized tray alerts: off/).waitFor();
  assert.equal((await store.load('live')).state.settings.alertInTray,false);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();serve.close();await fs.promises.rm(dir,{recursive:true,force:true});}
});

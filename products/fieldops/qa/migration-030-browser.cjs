const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {WorkspaceStore}=require('../desktop/storage.cjs');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
test('restore UI previews old archive, demands safety-copy passphrase, and exports checkpoint',{timeout:15000},async()=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'fieldops-ui-migrate-'));
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;
 try{
  const {seedDemo}=await import('../src/demo.mjs'),{unpack}=require('../desktop/storage.cjs');
  const store=new WorkspaceStore(dir), initial={...seedDemo(new Date('2026-12-12T17:00:00Z')),revision:1};
  initial.settings.company='Fictional record before upgrade';
  await store.save('live',initial,0);
  const raw=await fs.promises.readFile(path.join(root,'qa/fixtures/fieldops-020-fictional.pfbak'));
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  let independentExport=null;
  const calls={
   load:mode=>store.load(mode),
   pickBackup:(mode,password)=>store.preview(mode,raw,password),
   restore:(mode,token,rev,password)=>store.restore(mode,token,rev,{protect:true,checkpointPassword:password}),
   recoveryCopies:mode=>store.recoveryCopies(mode),
   exportRecovery:async(mode,name)=>{independentExport=await store.recoveryCopy(mode,name);return true;}
  };
  for(const [k,v] of Object.entries(calls))await p.exposeFunction('migrate_'+k,v);
  await p.addInitScript(()=>window.fieldops=Object.fromEntries(['load','pickBackup','restore','recoveryCopies','exportRecovery'].map(k=>[k,(...a)=>window['migrate_'+k](...a)])));
  await p.goto(origin);await p.locator('main h1').waitFor();
  await p.locator('nav').getByRole('button',{name:'Settings & backup',exact:true}).click();
  const b=name=>p.getByRole('button',{name,exact:true});
  await b('Inspect & restore').click();await p.locator('input[name=password]').fill('previous version');await b('Save').click();
  await p.getByRole('heading',{name:'Confirm replacement'}).waitFor();
  assert.match(await p.locator('dialog').innerText(),/USD.*work orders.*encrypted safety copy/s);
  assert.deepEqual((await store.load('live')).state,initial);
  await p.locator('input[name=confirm]').fill('RESTORE');
  await p.locator('input[name=checkpointPassword]').fill(' with whitespace ');
  await b('Save').click();await p.getByText('Workspace restored. Previous workspace preserved as an encrypted safety copy.').waitFor();
  assert.notEqual((await store.load('live')).state.settings.company,initial.settings.company);
  await b('Export safety copy').click();
  await p.locator('select[name=file]').selectOption({index:1});await b('Save').click();
  await p.getByText('Encrypted safety copy exported.').waitFor();
  assert.deepEqual((await unpack(independentExport,' with whitespace ')).state,initial);
  assert.equal((await store.recoveryCopies('live')).length,1);
 }finally{if(browser)await browser.close();serve.close();await fs.promises.rm(dir,{recursive:true,force:true});}
});

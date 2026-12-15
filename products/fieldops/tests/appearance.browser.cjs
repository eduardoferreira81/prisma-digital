const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
test('FieldOps Light/Dark/System themes across workspace routes and profile restarts',{timeout:65000},async()=>{
 const server=http.createServer((req,res)=>{
  try{const u=new URL(req.url,'http://127.0.0.1');const f=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
   if(!f.startsWith(root+path.sep)||!types[path.extname(f)])throw Error();
   res.writeHead(200,{'Content-Type':types[path.extname(f)]});res.end(fs.readFileSync(f));
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'prisma-fieldops-theme-browser-')),url='http://127.0.0.1:'+server.address().port;
 const launch=()=>chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_EXECUTABLE,
  args:['--no-sandbox'],viewport:{width:1366,height:850},colorScheme:'light'});
 let ctx;
 try{
  ctx=await launch();
  let page=ctx.pages()[0],errors=[];page.setDefaultTimeout(7000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const color=mode=>page.waitForFunction(m=>getComputedStyle(document.documentElement).colorScheme===m,mode);
  const nav=name=>page.locator('nav').getByRole('button',{name,exact:true}).click();
  const settings=()=>nav('Settings & backup');
  const choice=()=>page.getByLabel('Color theme');
  const capture=async name=>{if(process.env.FIELDOPS_THEME_CAPTURES){
   fs.mkdirSync(process.env.FIELDOPS_THEME_CAPTURES,{recursive:true});
   await page.screenshot({path:path.join(process.env.FIELDOPS_THEME_CAPTURES,name+'.png'),fullPage:true});
  }};
  await page.goto(url);await settings();assert.equal(await choice().inputValue(),'system');await color('light');
  await page.emulateMedia({colorScheme:'dark'});await color('dark');
  await choice().selectOption('light');await color('light');
  await page.getByRole('button',{name:'Open demo',exact:true}).click();
  await page.getByRole('button',{name:'Back to live workspace',exact:true}).waitFor();
  const links=await page.locator('nav button').evaluateAll(nodes=>nodes.map(node=>node.lastChild.textContent));
  for(const mode of ['light','dark']){
   await settings();await choice().selectOption(mode);await color(mode);await capture('fieldops-'+mode+'-settings');
   const violations=await page.evaluate(()=>{
    const palette=getComputedStyle(document.documentElement);
    const linear=n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
    function luminance(token){const str=palette.getPropertyValue('--'+token).trim().slice(1);
     const v=[0,2,4].map(i=>linear(parseInt(str.slice(i,i+2),16)/255));return v[0]*.2126+v[1]*.7152+v[2]*.0722;}
    return [['ink','bg'],['muted','surface'],['cyan','selected'],['nav-ink','rail'],
     ['action-ink','aqua'],['field-label','dialog'],['ink','input'],['notice-ink','notice'],
     ['error-ink','error-surface'],['good','badge'],['warn','badge'],['bad','badge']].filter(([fg,bg])=>{
       const a=luminance(fg),b=luminance(bg);
       return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)<4.5;
     });
   });
   assert.deepEqual(violations,[],mode+' targeted WCAG AA text contrast');
   for(const label of links){
    await nav(label);await color(mode);
    assert.equal(await page.getByText('Unable to show this view',{exact:true}).count(),0,label);
   }
   await nav('Overview');await capture('fieldops-'+mode+'-overview');
   await nav('Customers & locations');
   await page.locator('main').getByRole('button',{name:'New customer',exact:true}).click();
   const dialog=page.getByRole('dialog');
   await dialog.waitFor();
   assert.equal(await dialog.evaluate(el=>getComputedStyle(el).colorScheme),mode);
   await capture('fieldops-'+mode+'-dialog');
   await page.keyboard.press('Escape');
  }
  assert.deepEqual(errors,[]);
  await page.reload();await color('dark');await settings();assert.equal(await choice().inputValue(),'dark');
  await ctx.close();ctx=await launch();page=ctx.pages()[0];await page.goto(url);await color('dark');
  await settings();assert.equal(await choice().inputValue(),'dark');
  await choice().selectOption('system');await color('light');await page.emulateMedia({colorScheme:'dark'});await color('dark');
 }finally{await ctx?.close();await new Promise(r=>server.close(r));fs.rmSync(profile,{recursive:true,force:true});}
});

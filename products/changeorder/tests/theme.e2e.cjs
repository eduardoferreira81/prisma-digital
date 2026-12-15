'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {test}=require('node:test');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const {tmpdir}=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

test('appearance follows the device, switches on every view and stays local to the profile', {timeout:65_000}, async()=>{
 const server=process.env.CO_BASE_URL?null:spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 const origin=process.env.CO_BASE_URL||'http://127.0.0.1:48731/';
 let browser,persistent,profile;
 try {
  if(server)assert.match((await once(server.stdout,'data'))[0].toString(),/Prisma ChangeOrder:/);
  browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE, args:['--no-sandbox']});
  const ctx=await browser.newContext({colorScheme:'light',viewport:{width:1440,height:950}});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  const nav=name=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true}).click();
  const scheme=async s=>{
   await page.waitForFunction(expected=>document.documentElement.dataset.theme===expected,s);
   assert.equal(await page.locator('html').evaluate(x=>getComputedStyle(x).colorScheme),s);
  };
  const appearance=page.getByLabel('Color theme');
  await scheme('light');
  await page.getByRole('button',{name:'Explore sample data',exact:true}).click();
  const evidence=process.env.EVIDENCE_DIR;
  if(evidence)await fs.mkdir(evidence,{recursive:true});
  for(const theme of ['light','dark']){
   await nav('Settings & backup');
   await appearance.selectOption(theme);
   await scheme(theme);
   for(const [label,slug] of [['Dashboard','dashboard'],['Change orders','orders'],['Customers','customers'],['Projects','projects'],['Reports','reports'],['Settings & backup','settings']]){
    await nav(label);
    await scheme(theme);
    const colors=await page.locator('body').evaluate(x=>[getComputedStyle(x).backgroundColor,getComputedStyle(x).color]);
    assert.deepEqual(colors[0],theme==='light'?'rgb(237, 242, 246)':'rgb(8, 19, 38)');
    if(label==='Reports')assert.equal(await page.locator('.co-report-sheet').evaluate(x=>getComputedStyle(x).backgroundColor),'rgb(255, 255, 255)');
    if(evidence)await page.screenshot({path:path.join(evidence,slug+'-'+theme+'.png')});
   }
  }
  await page.reload();await scheme('dark');
  await nav('Settings & backup');
  assert.equal(await appearance.inputValue(),'dark');
  await page.emulateMedia({colorScheme:'light'});await scheme('dark');
  await appearance.selectOption('system');await scheme('light');
  await page.emulateMedia({colorScheme:'dark'});await scheme('dark');
  await page.reload();await scheme('dark');
  await nav('Settings & backup');assert.equal(await appearance.inputValue(),'system');
  const fresh=await browser.newContext({colorScheme:'light'}),other=await fresh.newPage();
  await other.goto(origin);await other.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  profile=await fs.mkdtemp(path.join(tmpdir(),'changeorder-theme-profile-'));
  const launch=()=>chromium.launchPersistentContext(profile,{executablePath:process.env.BROWSER_EXECUTABLE,
   colorScheme:'light',args:['--no-sandbox'],acceptDownloads:false});
  persistent=await launch();const first=persistent.pages()[0];
  await first.goto(origin);
  await first.getByRole('button',{name:'Settings & backup',exact:true}).click();
  await first.getByLabel('Color theme').selectOption('dark');
  await persistent.close();persistent=await launch();
  const reopened=persistent.pages()[0];await reopened.goto(origin);
  await reopened.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  await reopened.getByRole('button',{name:'Settings & backup',exact:true}).click();
  assert.equal(await reopened.getByLabel('Color theme').inputValue(),'dark');

 }finally{await persistent?.close();await browser?.close();server?.kill();if(profile)await fs.rm(profile,{recursive:true,force:true});}
});

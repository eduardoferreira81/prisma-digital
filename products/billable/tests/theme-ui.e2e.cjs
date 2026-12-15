'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),
 {once}=require('node:events'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
test('Billable appearance is immediate, profile-local, responsive to System and usable on every main screen',{timeout:80000},async()=>{
 const home='http://127.0.0.1:48732/', srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 let browser;
 try{
  assert.match(String((await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]))[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:process.platform==='linux'?['--no-sandbox']:[]});
  const context=await browser.newContext({colorScheme:'light',viewport:{width:1360,height:940}}), p=await context.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const relLuminance=raw=>raw.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
   .map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4))
   .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
  const contrast=async()=>{
   const tokens=['ink','bg','text','muted','panel','surface','accent','on-accent','warning','good','chrome'];
   const css=await p.locator('html').evaluate((e,tokens)=>Object.fromEntries(tokens.map(n=>[n,getComputedStyle(e).getPropertyValue('--'+n).trim()])),tokens);
   for(const [fg,bg] of [['text','panel'],['text','surface'],['muted','panel'],['accent','bg'],
      ['on-accent','accent'],['warning','panel'],['good','chrome']]){
    const a=relLuminance(css[fg]),b=relLuminance(css[bg]);
    assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,fg+' on '+bg);
   }
  };
  const nav=p.getByRole('navigation',{name:'Workspace'});
  const go=label=>nav.getByRole('button',{name:label,exact:true}).click();
  const control=p.getByRole('combobox',{name:'Appearance theme'});
  const mode=async expected=>{
   await p.waitForFunction(expected=>document.documentElement.dataset.theme===expected,expected);
   assert.equal(await p.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),expected);
  };
  const image=async name=>{
   if(!process.env.EVIDENCE_DIR)return;
   await fs.mkdir(process.env.EVIDENCE_DIR,{recursive:true});
   await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,name+'.png'),fullPage:true});
  };
  await p.goto(home);await p.getByRole('heading',{name:'Overview',exact:true}).waitFor();
  await mode('light');
  await go('Settings & Backup');
  assert.equal(await control.inputValue(),'system');
  await control.selectOption('dark');await mode('dark');
  await p.emulateMedia({colorScheme:'light'});await mode('dark');
  await p.reload();await mode('dark');await go('Settings & Backup');
  assert.equal(await control.inputValue(),'dark');
  const independent=await browser.newContext({colorScheme:'light'});
  const q=await independent.newPage();await q.goto(home);
  assert.equal(await q.locator('html').getAttribute('data-theme'),'light');
  await independent.close();
  await control.selectOption('system');await mode('light');
  await p.emulateMedia({colorScheme:'dark'});await mode('dark');
  await p.emulateMedia({colorScheme:'light'});await mode('light');
  await go('Overview');await p.getByRole('button',{name:'Explore sample data'}).click();
  for(const scheme of ['light','dark']){
   await go('Settings & Backup');await control.selectOption(scheme);await mode(scheme);await contrast();await image(scheme+'-settings');
   for(const section of ['Overview','Time','Calendar','Clients','Projects','Billing','Expenses','Profitability','Reports','Settings & Backup']){
    await go(section);assert.ok(await p.locator('main h1').isVisible(),section);
    assert.equal(await p.locator('main').evaluate(el=>getComputedStyle(el).color),scheme==='light'?'rgb(24, 40, 62)':'rgb(245, 247, 250)',section);
    if(['Overview','Calendar','Profitability'].includes(section))await image(scheme+'-'+section.toLowerCase());
   }
   await go('Clients');await p.getByRole('button',{name:'New client'}).click();
   const dialog=p.getByRole('dialog');
   assert.equal(await dialog.evaluate(e=>getComputedStyle(e).backgroundColor),scheme==='light'?'rgb(249, 251, 253)':'rgb(16, 30, 52)');
   await image(scheme+'-dialog');await p.keyboard.press('Escape');
  }
  assert.deepEqual(errors,[]);
  const profile=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'billable-theme-profile-'));
  const launch=()=>chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_EXECUTABLE,
   args:process.platform==='linux'?['--no-sandbox']:[],colorScheme:'light'});
  let persistent;
  try{
   persistent=await launch();
   let page=persistent.pages()[0]??await persistent.newPage();
   await page.goto(home);await page.getByRole('button',{name:'Settings & Backup',exact:true}).click();
   await page.getByRole('combobox',{name:'Appearance theme'}).selectOption('dark');
   await persistent.close();persistent=await launch();
   page=persistent.pages()[0]??await persistent.newPage();
   await page.goto(home);
   assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  }finally{if(persistent)await persistent.close();await fs.rm(profile,{recursive:true,force:true});}

 }finally{if(browser)await browser.close();srv.kill();}
});

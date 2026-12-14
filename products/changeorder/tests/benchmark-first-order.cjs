'use strict';
// A reproducible UI interaction count, not a human usability test.
const {performance}=require('node:perf_hooks'), {spawn}=require('node:child_process');
const {once}=require('node:events'), assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin='http://127.0.0.1:48731/';
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
async function run(browser,dir,modern){
 const proc=spawn(process.execPath,['serve.mjs'],{cwd:dir,stdio:['ignore','pipe','pipe']});
 const elapsed=[];
 let trace;
 try {
  assert.match(await Promise.race([once(proc.stdout,'data'),once(proc.stderr,'data')]).then(x=>String(x[0])),/Prisma ChangeOrder:/);
  for(let i=-1;i<5;i++){
   const context=await browser.newContext({viewport:{width:1440,height:1024}});
   try{
    const page=await context.newPage();
    await page.goto(origin);await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await page.evaluate(async()=>{
     const {load,save}=await import('/lib/storage.mjs'),{demoData}=await import('/lib/domain.mjs');
     const {data,revision}=await load();const fixture=demoData();
     data.customers=[fixture.customers[0]];
     data.projects=[fixture.projects[0]];
     await save(data,revision);
    });
    await page.reload();
    await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    const edits=[];
    const click=async label=>{edits.push(['click',label]);await page.getByRole('button',{name:label,exact:true}).click();};
    const t=performance.now();
    if(modern)await click('Record extra work');
    else{
     await click('View change orders');await click('New change order');
     edits.push(['select','Project']);
     await page.locator('[name=project]').selectOption({index:1});
    }
    edits.push(['type','Title']);
    await page.locator('[name=title]').fill('Extra soffit closure');
    await click('Save change order');
    await page.getByRole('heading',{name:'Extra soffit closure',exact:true}).waitFor();
    if(i>=0)elapsed.push(Math.round(performance.now()-t));
    trace=edits;
   }finally{await context.close();}
  }
  return {trace,pointerClicks:trace.filter(x=>x[0]==='click').length,actions:trace.length,timesMs:elapsed.slice(),medianMs:median(elapsed)};
 }finally{const closed=once(proc,'close');proc.kill();await closed;}
}
(async()=>{
 const baseline=process.argv[2];if(!baseline)throw Error('Pass a private checkout of the 1.0.1 baseline as argv[2].');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
 try{
  const prior=await run(browser,baseline,false), candidate=await run(browser,process.cwd(),true);
  assert.deepEqual([prior.actions,candidate.actions],[5,3]);
  console.log(JSON.stringify({engine:browser.version(),machine:process.platform,case:'One customer and one active project. Capture first extra as draft; no price or photos.',baseline:prior,candidate},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

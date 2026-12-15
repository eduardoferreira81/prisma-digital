'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'), {spawn}=require('node:child_process'),{once}=require('node:events'),{performance}=require('node:perf_hooks'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
test('100,000 synthetic rows: real Chromium saves, reloads, aggregates, paginates and preserves IDs',{timeout:50000},async()=>{
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});let browser;
 try{
  const r=await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]);assert.match(String(r[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:process.platform==='linux'?['--no-sandbox']:[]});
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  await p.goto('http://127.0.0.1:48732/');
  await p.getByRole('heading',{name:'Overview',exact:true}).waitFor();
  const indexed=await p.evaluate(async()=>{
   const {emptyWorkspace}=await import('/lib/workspace.mjs'),{save}=await import('/lib/storage.mjs');
   const state=emptyWorkspace(), base=Date.UTC(2026,5,1);
   state.clients=[{id:'client-qa',name:'Scale QA'}];state.projects=[{id:'project-qa',name:'100k fixture',clientId:'client-qa',pricing:'hourly'}];
   const a=performance.now();
   state.entries=Array.from({length:100000},(_,i)=>{const startMs=base+60000*i,endMs=startMs+60000;
    return {id:'row-'+i,projectId:'project-qa',activity:'Minute '+i,startMs,endMs,durationMs:60000,
      intervals:[{startMs,endMs}],rateCents:6000,costRateCents:3000,billable:true,date:new Date(startMs).toISOString().slice(0,10)};});
   const b=performance.now(),rev=await save(state,0);
   return [rev,Math.round(b-a),Math.round(performance.now()-b)];
  });
  const start=performance.now();await p.reload();
  await p.getByText('$100,000.00',{exact:true}).first().waitFor();
  const reload=Math.round(performance.now()-start);
  const listStart=performance.now();await p.getByRole('navigation').getByRole('button',{name:'Time',exact:true}).click();
  await p.getByText('100000 entries · page 1 of 1000',{exact:true}).waitFor();
  const rows=p.getByRole('table',{name:'Time entries'}).locator('tbody tr');
  assert.equal(await rows.count(),100);
  const list=Math.round(performance.now()-listStart);
  const ids=await p.evaluate(async()=>{const {data}=await (await import('/lib/storage.mjs')).load();return [data.entries.length,new Set(data.entries.map(x=>x.id)).size,data.entries[0].id,data.entries.at(-1).id];});
  assert.deepEqual(ids,[100000,100000,'row-0','row-99999']);
  assert.equal(indexed[0],1);
  console.log(JSON.stringify({engine:browser.version(),platform:process.platform,architecture:process.arch,records:100000,generateMs:indexed[1],validateAndSaveIndexedDbMs:indexed[2],reloadDiagramMs:reload,openPaginatedTimeMs:list,visibleRows:100}));
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}}
});

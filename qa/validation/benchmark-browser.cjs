'use strict';
// Linux Chromium comparison only. Uses one disposable Chromium per run.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.argv[2],output=process.argv[3], dwell=Math.max(0, Number(process.env.PRISMA_SOAK_SECONDS||30));
if(!root||!output||!Number.isSafeInteger(dwell)||dwell>600)throw Error('Usage: benchmark-browser.cjs REPO OUTPUT [PRISMA_SOAK_SECONDS=0..600]');
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));const ms=t=>Math.round(performance.now()-t);
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const products=[
 {key:'fieldops',dir:'',ready:'Open demo',ops:['Schedule & dispatch','Team'],prepare:async p=>p.getByRole('button',{name:'Open demo',exact:true}).click()},
 {key:'changeorder',dir:'web',ready:'Add a customer',ops:['Change orders','Projects','Dashboard']},
 {key:'billable',dir:'web',ready:'Explore sample data',ops:['Time','Profitability','Overview'],prepare:async p=>p.getByRole('button',{name:'Explore sample data',exact:true}).click()},
];
async function start(dir) {
 const srv=http.createServer(async(req,res)=>{
  try{const route=new URL(req.url,'http://127.0.0.1').pathname;const file=path.resolve(dir,'.'+(route==='/'?'/index.html':route));
   const mime=types[path.extname(file)];if(req.method!=='GET'||!file.startsWith(dir+path.sep)||!mime)throw Error();
   const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise((r,j)=>{srv.once('error',j);srv.listen(0,'127.0.0.1',r)});
 return [srv,'http://127.0.0.1:'+srv.address().port];
}
async function snapshot(cdp){
 const result={};
 for(const p of (await cdp.send('SystemInfo.getProcessInfo')).processInfo){
  if(p.type!=='browser'&&p.type!=='renderer')continue;
  const raw=await fs.readFile('/proc/'+p.id+'/smaps_rollup','utf8').catch(()=>null);if(!raw)continue;
  const map=Object.fromEntries([...raw.matchAll(/^([A-Za-z_]+):\s+(\d+) kB/gm)].map(x=>[x[1],Number(x[2])]));
  (result[p.type]??=[]).push({pid:p.id,cpuSeconds:p.cpuTime,rssKiB:map.Rss,
     privateResidentKiB:map.Private_Clean+map.Private_Dirty});
 }
 assert(result.browser?.length===1 && result.renderer?.length>0,'Per-process measurements unavailable');
 return result;
}
async function run(config,origin,soak){
 const t=performance.now(),b=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,headless:true});
 try{
  const cold={chromeLaunchMs:ms(t)}, ctx=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const cdp=await b.newBrowserCDPSession();
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const problems=[];p.on('pageerror',e=>problems.push(e.message));
  const navStart=performance.now();await p.goto(origin+'/');await p.getByRole('button',{name:config.ready,exact:true}).first().waitFor();
  cold.navigationUntilVisibleMs=ms(navStart);cold.browserStartThroughVisibleMs=ms(t);
  await config.prepare?.(p);
  const main=p.locator('main');const action=async label=>{
   const before=performance.now();await p.locator('nav').getByRole('button',{name:label,exact:true}).first().click();
   await main.locator('h1:visible, h2:visible').first().waitFor();return {label,elapsedMs:ms(before),heading:await main.locator('h1:visible, h2:visible').first().innerText()};};
  await sleep(750);
  const idle=await snapshot(cdp);
  const interactions=[];for(const label of config.ops)interactions.push(await action(label));
  const afterActions=await snapshot(cdp);
  const started=performance.now();let completedCycles=0;const samples=[];
  if(soak) while(performance.now()-started<dwell*1000){
   for(const label of config.ops)await action(label);
   if(completedCycles%5===0)samples.push({elapsedMs:ms(started),processes:await snapshot(cdp)});
   completedCycles++;await sleep(750);
  }
  const afterSoak=await snapshot(cdp);
  assert.deepEqual(problems,[]);
  return {browser:b.version(),cold,idle,interactions,afterActions,soak:{elapsedMs:ms(started),cycles:completedCycles,samples},afterSoak};
 }finally{await b.close();}
}
(async()=>{
 assert.equal(process.platform,'linux');const result={platform:process.platform,arch:process.arch,node:process.version,
  cpuModel:os.cpus()[0].model,logicalCpus:os.cpus().length,prismaSoakSeconds:dwell,products:{}};
 for(const config of products){
  console.error('benchmark',config.key);
  const dir=path.resolve(root,'products',config.key,config.dir);
  const [srv,origin]=await start(dir);
  try{result.products[config.key]=[];for(let i=0;i<3;i++) result.products[config.key].push(await run(config,origin,i===2));}
  finally{await new Promise(r=>srv.close(r));}
  await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
  await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
 }
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
// Automated accessibility checks on local, fictional product pages.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const axePath=process.env.AXE_CORE_PATH||require.resolve('axe-core/axe.min.js');
const axe=fs.readFileSync(axePath,'utf8');
const executablePath=process.env.CHROME_EXECUTABLE;
const output=process.env.PRISMA_QA_OUTPUT;
if(!executablePath||!output||!path.isAbsolute(output))throw Error('Set browser and absolute output paths.');
const root=path.resolve(__dirname,'../..');
const dirs={fieldops:'products/fieldops',changeorder:'products/changeorder/web',billable:'products/billable/web'};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const results=[];
 for(const [product,relative] of Object.entries(dirs)){
  const base=path.resolve(root,relative);
  const server=http.createServer((req,res)=>{
   try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file=path.resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(base+path.sep)||!mime[path.extname(file)])throw Error('Invalid asset');
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]});res.end(fs.readFileSync(file));
   }catch{res.writeHead(404).end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{
   const origin='http://127.0.0.1:'+server.address().port;
   browser=await chromium.launch({executablePath,headless:true});
   const context=await browser.newContext({viewport:{width:1440,height:920},serviceWorkers:'block'});
   await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   const page=await context.newPage();
   await page.goto(origin+'/');await page.locator('main h1').first().waitFor({timeout:15000});
   if(process.env.PRISMA_QA_DEMO==='1'){
    await page.getByRole('button',{name:/^(Open demo|Explore sample data)$/}).click();
    await page.waitForTimeout(600);
   }
   const count=await page.locator('nav button').count();
   async function scan(view){
    if(process.env.PRISMA_QA_FAST==='1'&&!/Schedule & dispatch|Calendar/.test(view))return;
    await page.evaluate(axe);
    const data=await page.evaluate(async()=>await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
    const debug=process.env.PRISMA_QA_DEBUG==='1'?await page.evaluate(selectors=>selectors.map(selector=>{const e=document.querySelector(selector);return e?{text:e.innerText,name:e.getAttribute('aria-label'),html:e.outerHTML}:null;}),data.violations.flatMap(v=>v.nodes.slice(0,2).map(n=>n.target[0]))):undefined;
    results.push({product,view,debug,violations:data.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>process.env.PRISMA_QA_DEBUG==='1'?{target:n.target,html:n.html,summary:n.failureSummary}:n.target)})),incomplete:data.incomplete.map(v=>v.id)});
   }
   await scan('initial');
   for(let i=0;i<count;i++){
    const button=page.locator('nav button').nth(i);
    if(!await button.isVisible())continue;
    const label=(await button.innerText()).trim().replace(/\s+/g,' ').slice(0,80);
    await button.click();await page.waitForTimeout(150);
    await scan(label||'nav-'+i);
   }
   await context.close();
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
 }
 fs.writeFileSync(path.join(output,'accessibility.json'),JSON.stringify({axeVersion:require(path.join(path.dirname(axePath),'package.json')).version,results},null,2)+'\n');
 console.log(JSON.stringify(results.map(r=>({product:r.product,view:r.view,violations:r.violations.map(v=>v.id)}))));
})().catch(e=>{console.error(e);process.exitCode=1;});

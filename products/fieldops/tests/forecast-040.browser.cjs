const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
test('Local planning controls show measured history, modeled capacity and explicit limits', {timeout:25000},async()=>{
 const server=http.createServer((req,res)=>{
  try{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
   browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
   const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],external=[];
   await p.addInitScript(()=>{const seed=Date.parse('2026-12-12T19:34:00Z'),DateImpl=Date;window.Date=class extends DateImpl{constructor(...a){super(...(a.length?a:[seed]));}static now(){return seed;}};});
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
   const {seedDemo}=await import('../src/demo.mjs');
   const fixture=seedDemo(new Date('2026-12-12T19:34:00Z'));
   const job=fixture.jobs[0], base=fixture.visits[0], person=fixture.team[0];
   job.category='Pump "A" & valves';
   person.workingHours={0:[['09:00','13:00']]};
   for(let i=0;i<8;i++){
    const day='2026-12-0'+(6+i%3);
    fixture.visits.push({...base,id:'qa-history-'+i,jobId:job.id,status:'completed',start:day+'T12:00:00Z',end:day+'T13:00:00Z',completedAt:day+'T13:00:00Z',actualMinutes:30+i*10});
   }
   await p.addInitScript(fixture=>{window.fieldops={load:async()=>({state:fixture,revision:fixture.revision})};},fixture);
   await p.goto(origin);
   await p.locator('nav').getByRole('button',{name:'Operational intelligence',exact:true}).click();
   const panel=p.locator('section').filter({has:p.getByRole('heading',{name:'Planning estimates',exact:true})});
   await panel.getByLabel('Service sample').selectOption(job.category);
   await panel.getByLabel('Historical window').selectOption('30');
   await panel.getByText(/2026-11-12 through 2026-12-11.*8 valid durations on 3/).waitFor();
   await panel.getByRole('row',{name:/Median 65 min/}).waitFor();
   await panel.getByText(/Modeled appointment capacity:/).waitFor();
   assert.match(await panel.innerText(),/not a confidence interval, seasonal prediction or guarantee/);
   assert.equal(await p.locator('option:checked').filter({hasText:job.category}).count(),1);
   if(process.env.FIELDOPS_PLANNING_SCREENSHOT)await panel.screenshot({path:process.env.FIELDOPS_PLANNING_SCREENSHOT});
   const sparse=fixture.jobs.find(j=>j.category&&j.category!==job.category);
   assert.ok(sparse);
   await panel.getByLabel('Service sample').selectOption(sparse.category);
   await panel.getByText('Insufficient historic data.',{exact:true}).waitFor();
   await panel.getByText('No modeled appointment capacity.',{exact:true}).waitFor();
   await panel.getByLabel('Planning date').fill('2026-12-14');
   await panel.getByText('2026-12-14',{exact:true}).waitFor();
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{if(browser)await browser.close();server.close();}
});

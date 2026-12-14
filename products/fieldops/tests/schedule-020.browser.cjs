const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=process.env.FIELDOPS_ROOT||path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const serve=http.createServer((req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1'),file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
  if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw Error();
  const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(bytes);
 }catch{res.writeHead(404).end()}
});
test('Dispatch calendar reassigns by keyboard, rejects a conflicting drop, moves by time and reopens', {timeout:30000}, async()=>{
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultTimeout(5000);const errors=[], network=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!r.url().startsWith(origin+'/'))network.push(r.url())});
  await p.clock.setFixedTime(new Date('2026-12-14T16:00:00Z'));
  await p.goto(origin);
  const nav=()=>p.locator('nav').getByRole('button',{name:'Schedule & dispatch',exact:true}).click();
  const demo=()=>p.getByRole('button',{name:'Open demo',exact:true}).click();
  await p.locator('main h1').waitFor();await demo();await p.getByRole('button',{name:'Back to live workspace',exact:true}).waitFor();
  await p.locator('nav').getByRole('button',{name:'Team',exact:true}).click();
  const casey=p.getByRole('row').filter({hasText:'Casey Brooks'});
  await casey.getByRole('button',{name:'Working hours',exact:true}).click();
  const save=async()=>{await p.getByRole('button',{name:'Save',exact:true}).click();await p.locator('dialog').waitFor({state:'hidden'}).catch(async e=>{throw Error((await p.locator('#form-error').textContent())||e.message)});};
  await save();
  await casey.getByRole('button',{name:'Time off',exact:true}).click();
  await p.locator('dialog [name=start]').fill('2026-12-14T15:00');
  await p.locator('dialog [name=end]').fill('2026-12-14T16:00');
  await p.locator('dialog [name=reason]').fill('Fictional training');
  await save();
  await nav();
  await p.locator('[data-filter=calendar]').selectOption('day');
  const card=(title)=>p.getByRole('button',{name:new RegExp('^Move '+title)});
  const lane=label=>p.locator('.dispatch-column').filter({has:p.getByRole('heading',{name:label,exact:true})}).locator('.dispatch-lane');
  const job='Workshop fixture check', fixture=card(job), garage=card('Garage outlet diagnostics');
  assert.ok(await lane('Unassigned').locator(fixture).count());
  assert.ok(await lane('Casey Brooks').locator('.dispatch-band.working').count());
  assert.ok(await lane('Casey Brooks').locator('.dispatch-band.leave').count());
  assert.match(await lane('Casey Brooks').locator('..').innerText(),/7.0 h net/);
  const h1=(await fixture.boundingBox()).height,h2=(await garage.boundingBox()).height;
  assert.ok(Math.abs(h2/h1-70/60)<0.04,[h1,h2]);
  await fixture.focus();await p.keyboard.press('Enter');
  await p.getByRole('heading',{name:'Move or reassign visit'}).waitFor();
  await p.locator('dialog [name=teamId]').selectOption({label:'Casey Brooks'});
  await save();
  assert.ok(await lane('Casey Brooks').locator(fixture).count());
  const to=lane('Ren Patel');
  await p.evaluate(()=>{window.drops=[];document.addEventListener('drop',e=>{const l=e.target.closest('[data-dispatch-lane]');window.drops.push({y:e.clientY,top:l?.getBoundingClientRect().top,height:l?.getBoundingClientRect().height,date:l?.dataset.dropStart});},true)});
  const pos=async(h,m)=>to.evaluate((el,[hh,mm])=>{
   const t=Number(el.dataset.dropStart),e=Number(el.dataset.dropEnd);
   const d=new Date(t);d.setUTCHours(hh,mm,0,0);return{ x:75,y:(d.getTime()-t)/(e-t)*el.getBoundingClientRect().height };
  },[h,m]);
  const ref=(await to.locator(garage).getAttribute('aria-label')).match(/10:00 AM ([A-Z]+)/)?.[1];
  const offset=ref==='EDT'?4:5;
  await fixture.dragTo(to,{targetPosition:await pos(10+offset,15)});
  await p.getByRole('status').filter({hasText:'conflicts with another visit'}).waitFor();
  assert.ok(await lane('Casey Brooks').locator(fixture).count());
  await to.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-95));
  await fixture.dragTo(to,{targetPosition:await pos(14+offset,0)});
  await p.getByRole('status').filter({hasText:'Saved locally.'}).waitFor().catch(async e=>{throw Error(((await p.locator('#notice').textContent())||e.message)+' '+JSON.stringify(await p.evaluate(()=>window.drops)))});
  await to.locator(fixture).waitFor();
  assert.match(await fixture.getAttribute('aria-label'),/2:00 PM/);
  await p.screenshot({path:path.join(root,'qa/dispatch-020-day.png')});
  await p.locator('[data-filter=calendar]').selectOption('week');
  assert.equal(await p.locator('.week-dispatch thead th time').count(),7);
  await p.locator('[data-filter=teamFilter]').selectOption({label:'Ren Patel'});
  assert.ok(await card(job).count());
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.screenshot({path:path.join(root,'qa/dispatch-020-week.png')});
  await p.reload();await p.locator('main h1').waitFor();await demo();await p.getByRole('button',{name:'Back to live workspace',exact:true}).waitFor();await nav();
  await p.locator('[data-filter=calendar]').selectOption('day');await to.locator(fixture).waitFor();
  assert.match(await fixture.getAttribute('aria-label'),/2:00 PM/);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 }finally{if(browser)await browser.close();serve.close()}
});

test('weekly professional matrix navigates dates and confirms cross-row drag before writing', {timeout:30000}, async()=>{
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(5500);
  const errors=[], network=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin+'/'))network.push(r.url())});
  await p.clock.setFixedTime(new Date('2026-12-14T16:00:00Z'));
  const nav=()=>p.locator('nav').getByRole('button',{name:'Schedule & dispatch',exact:true}).click();
  const demo=async()=>{await p.getByRole('button',{name:'Open demo',exact:true}).click();await p.getByRole('button',{name:'Back to live workspace',exact:true}).waitFor()};
  const monday='2026-12-14', tuesday='2026-12-15';
  const table=p.locator('.week-dispatch');
  const row=(label)=>table.getByRole('row').filter({has:p.getByRole('rowheader',{name:new RegExp('^'+label+'(?: |$)')})});
  const cell=(person,date)=>row(person).locator('[data-week-dispatch="'+date+'"]');
  const move=(name)=>p.getByRole('button',{name:new RegExp('^Move '+name)});
  const job='Workshop fixture check', fixture=move(job);
  await p.goto(origin);await p.locator('main h1').waitFor();await demo();await nav();
  await table.waitFor();assert.equal(await table.locator('thead time').count(),7);
  for(const name of ['Unassigned','Casey Brooks','Ren Patel'])assert.equal(await row(name).count(),1);
  assert.equal(await cell('Ren Patel',monday).locator(move('Garage outlet diagnostics')).count(),1);
  assert.equal(await cell('Unassigned',monday).locator(fixture).count(),1);
  await p.getByRole('button',{name:'Next week',exact:true}).click();
  assert.equal(await table.locator('thead time').first().getAttribute('datetime'),'2026-12-21');
  assert.equal(await fixture.count(),0);
  await p.getByRole('button',{name:'Previous week',exact:true}).click();
  assert.equal(await table.locator('thead time').first().getAttribute('datetime'),monday);
  await p.getByRole('button',{name:'Today',exact:true}).click();
  assert.equal(await table.locator('thead th.today time').getAttribute('datetime'),monday);
  const dest=cell('Casey Brooks',tuesday);
  await fixture.dragTo(dest);
  const confirm=p.getByRole('heading',{name:'Confirm schedule change'});await confirm.waitFor();
  const dialog=p.locator('dialog');
  assert.match(await dialog.innerText(),/Casey Brooks · Tue, Dec 15 · 1:00 PM EST–2:00 PM EST/);
  assert.equal(await cell('Unassigned',monday).locator(fixture).count(),1);
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await cell('Unassigned',monday).locator(fixture).count(),1);
  await fixture.dragTo(dest);await confirm.waitFor();
  await dialog.getByRole('button',{name:'Confirm',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await dest.locator(fixture).waitFor();
  assert.equal(await cell('Unassigned',monday).locator(fixture).count(),0);
  await p.screenshot({path:path.join(root,'qa/dispatch-030-week.png')});
  await fixture.focus();await p.keyboard.press('Enter');
  await p.getByRole('heading',{name:'Move or reassign visit'}).waitFor();
  assert.equal(await p.locator('dialog [name=start]').inputValue(),'2026-12-15T13:00');
  await p.reload();await p.locator('main h1').waitFor();await demo();await nav();await dest.locator(fixture).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 }finally{if(browser)await browser.close();await new Promise(ok=>serve.close(ok))}
});

test('dense dispatch exposes all appointments and professionals across keyboard-accessible pages', {timeout:40000}, async t=>{
 await new Promise(ok=>serve.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+serve.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultTimeout(5500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const now='2026-12-14T16:00:00Z';
  await p.clock.setFixedTime(new Date(now));await p.goto(origin);await p.locator('main h1').waitFor();
  await p.evaluate(async fixed=>{
   const {seedDemo}=await import('/src/demo.mjs'),s=seedDemo(new Date(fixed)),ref=s.visits.at(-1),job=s.jobs.find(j=>j.id===ref.jobId);
   const member=s.team[0], id='dense-tech-84';
   s.team.push(...Array.from({length:85},(_,i)=>({...member,id:'dense-tech-'+i,name:'Dense Professional '+String(i).padStart(2,'0')})));
   for(let i=0;i<203;i++){
    const token=String(i).padStart(3,'0'), key='dense-job-'+token;
    s.jobs.push({...job,id:key,title:'Dense Service '+token});
    s.visits.push({...ref,id:'dense-visit-'+token,jobId:key,teamId:id,start:'2026-12-14T16:00:00Z',end:'2026-12-14T16:30:00Z',travelMinutes:0});
   }
   await new Promise((resolve,reject)=>{
    const q=indexedDB.open('prisma-fieldops-041-qa-v1',1);
    q.onsuccess=()=>{const tx=q.result.transaction('workspaces','readwrite');
     tx.objectStore('workspaces').put({state:s,revision:s.revision},'live');
     tx.oncomplete=()=>{q.result.close();resolve()};tx.onerror=()=>reject(tx.error);};
    q.onerror=()=>reject(q.error);
   });
  },now);
  await p.reload();await p.locator('main h1').waitFor();
  const start=Date.now();await p.locator('nav').getByRole('button',{name:'Schedule & dispatch',exact:true}).click();
  const pager=(key)=>p.locator('[data-act=dispatch-page][data-pager="'+key+'"]');
  const status=(key)=>p.locator('[id="dispatch-page-'+encodeURIComponent(key)+'"]');
  const advance=async(key)=>{
   const b=pager(key).getByText('Next',{exact:true});
   await b.focus();await p.keyboard.press('Enter');
   assert.equal(await status(key).evaluate(el=>el===document.activeElement),true);
  };
  let pages=1;
  while(await pager('week-roster').getByText('Next',{exact:true}).count()){await advance('week-roster');pages++;}
  assert.equal(pages,8);assert.match(await status('week-roster').textContent(),/85–88 of 88/);
  const weekKey='week-cards:2026-12-14:dense-tech-84';
  const target=p.getByRole('button',{name:/^Move Dense Service 202.*Conflict/});
  const summary=p.getByText('Review all 203 visits',{exact:true});
  await summary.focus();await p.keyboard.press('Enter');
  for(let i=0;i<8;i++)await advance(weekKey);
  assert.match(await status(weekKey).textContent(),/193–203 of 203/);
  await target.focus();await p.keyboard.press('Enter');
  await p.getByRole('heading',{name:'Move or reassign visit'}).waitFor();
  await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'});
  await p.locator('[data-filter=calendar]').selectOption('day');
  await p.locator('[data-filter=teamFilter]').selectOption('dense-tech-84');
  const dayKey='day-cards:2026-12-14:dense-tech-84';
  for(let i=0;i<4;i++)await advance(dayKey);
  assert.match(await status(dayKey).textContent(),/193–203 of 203/);
  assert.equal(await p.getByRole('button',{name:/^Move Dense Service 202.*Overlapping visit/}).count(),1);
  await p.locator('[data-filter=calendar]').selectOption('agenda');
  for(let i=0;i<2;i++)await advance('agenda');
  assert.match(await status('agenda').textContent(),/161–203 of 203/);
  assert.equal(await p.getByRole('row').filter({hasText:'Dense Service 202'}).count(),1);
  await p.locator('[data-filter=calendar]').selectOption('month');
  const monthKey='month-cards:2026-12-14';
  for(let i=0;i<16;i++)await advance(monthKey);
  assert.match(await status(monthKey).textContent(),/193–203 of 203/);
  assert.equal(await p.getByRole('button',{name:/^Dense Service 202/}).count(),1);
  assert.deepEqual(errors,[]);
  t.diagnostic(JSON.stringify({professionals:87,collidingVisits:203,weeklyPages:8,throughAllViewsMs:Date.now()-start,viewport:[1366,768]}));
  await p.screenshot({path:path.join(root,'qa/dispatch-040-dense.png')});
 }finally{if(browser)await browser.close();await new Promise(ok=>serve.close(ok))}
});

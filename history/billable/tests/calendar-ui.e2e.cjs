'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {spawn}=require('node:child_process'),{once}=require('node:events'),path=require('node:path');
const url='http://127.0.0.1:48732/';

test('Calendar UI: new timed entry, focus/edit, drag, resize, locked records and narrow viewport',async()=>{
 let browser;
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 try{
  assert.match(String((await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]))[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const p=await browser.newPage({viewport:{width:1280,height:720},timezoneId:'UTC'});
  await p.route(url,route=>route.fulfill({status:200,contentType:'text/html',body:`<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self'; script-src 'self'"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/calendar.css"><main id="calendar"></main>`}));
  await p.goto(url);
  await p.evaluate(async()=>{
   const {renderCalendar}=await import('/lib/calendar.mjs');
   const base=Date.parse('2026-11-03T00:00:00Z'),h=3600000;
   const create=(id,start,duration,activity,projectId='p')=>({id,startMs:base+start*h,endMs:base+(start+duration)*h,durationMs:duration*h,activity,projectId});
   const entries=[create('move',9,1,'Design workflow'),create('lock',11,1,'Already billed'),create('over',11.5,1,'Conflicting hour'),{id:'floating',localDate:'2026-11-03',durationMs:h,activity:'Duration-only time'}];
   window.events=[];const event=(type,...items)=>events.push([type,...items]);
   const show=(selectedDay,span)=>document.querySelector('#calendar').replaceChildren(renderCalendar({entries,projects:[{id:'p',name:'Product design'}],zone:'UTC',selectedDay,span,
    isLocked:id=>id==='lock',onNavigate:show,
    onCreate:value=>event('create',value),onEdit:x=>event('edit',x.id),onChange:x=>event('move',x),notify:value=>event('notice',value)}));
   document.addEventListener('securitypolicyviolation',e=>event('security',e.violatedDirective));
   show('2026-11-03',1);
  });
  const design=p.getByRole('button',{name:/Design workflow/});
  const frame=p.getByRole('region',{name:/Hourly calendar grid/});
  await design.waitFor();
  await design.focus();await p.keyboard.press('Enter');
  assert.equal((await p.evaluate(()=>events)).at(-1)[0],'edit');
  await p.getByRole('button',{name:/Add time on Tue/}).focus();await p.keyboard.press('Enter');
  assert.deepEqual((await p.evaluate(()=>events)).at(-1),['create',{date:'2026-11-03',startMs:null,endMs:null}]);
  await design.scrollIntoViewIfNeeded();
  const box=await design.boundingBox();
  assert.equal(Math.round(box.height),64,'one hour is visibly proportional and CSP does not suppress geometry');
  const base=Date.parse('2026-11-03T00:00:00Z'),h=3600000;
  await p.mouse.move(box.x+15,box.y+16);await p.mouse.down();await p.mouse.move(box.x+15,box.y+48,{steps:4});await p.mouse.up();
  assert.deepEqual((await p.evaluate(()=>events)).at(-1),['move',{id:'move',startMs:base+9.5*h,endMs:base+10.5*h,originalStartMs:base+9*h,originalEndMs:base+10*h}]);
  const grip=p.locator('[data-calendar-row=move] .pb-cal-grip'),gb=await grip.boundingBox();
  await p.mouse.move(gb.x+20,gb.y+4);await p.mouse.down();await p.mouse.move(gb.x+20,gb.y+20,{steps:4});await p.mouse.up();
  assert.deepEqual((await p.evaluate(()=>events)).at(-1),['move',{id:'move',startMs:base+9*h,endMs:base+10.25*h,originalStartMs:base+9*h,originalEndMs:base+10*h}]);
  const track=p.locator('.pb-cal-tick').filter({hasText:'13:00'}).first();
  await track.scrollIntoViewIfNeeded();const slot=await track.boundingBox();
  await p.mouse.click(slot.x+60,slot.y+5);
  assert.deepEqual((await p.evaluate(()=>events)).at(-1),['create',{date:'2026-11-03',startMs:base+13*h,endMs:base+13.5*h}]);
  const locked=p.getByRole('button',{name:/Already billed.*Overlapping time.*Billed; locked/});
  await locked.click();assert.equal((await p.evaluate(()=>events)).at(-1)[0],'notice');
  assert.equal(await p.locator('[data-calendar-row=lock] .pb-cal-grip').count(),0);
  assert.equal(await p.locator('[data-calendar-row=floating]').count(),0);
  assert.match(await p.getByRole('button',{name:/Duration-only time/}).innerText(),/1.00 h/);
  await p.setViewportSize({width:390,height:830});
  await p.getByRole('button',{name:'Week',exact:true}).click();
  assert.equal(await p.locator('.pb-cal-date').count(),7);
  assert.ok(await frame.evaluate(el=>el.scrollWidth>el.clientWidth),'week scroll remains inside calendar');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(await p.evaluate(()=>events.filter(e=>e[0]==='security')),[]);

  // Enter through the production UI for persistence and ledger integration.
  await p.unroute(url);await p.setViewportSize({width:1280,height:720});await p.goto(url);
  await p.getByRole('heading',{name:'Overview',exact:true}).waitFor();
  const appNav=p.getByRole('navigation',{name:'Workspace'});
  await appNav.getByRole('button',{name:'Calendar',exact:true}).click();
  await p.getByRole('button',{name:'Day',exact:true}).click();
  const dateField=p.getByRole('textbox',{name:'Calendar date'});
  if(await dateField.count())await dateField.fill('2026-11-03');
  else await p.getByLabel('Calendar date',{exact:true}).fill('2026-11-03');
  await p.getByRole('button',{name:/Add time on Tue/}).waitFor();
  const field=p.locator('.pb-cal-tick').filter({hasText:'09:00'}).first();
  await field.scrollIntoViewIfNeeded();const point=await field.boundingBox();
  await p.mouse.click(point.x+70,point.y+5);
  const dialog=p.getByRole('dialog');
  assert.match(await dialog.locator('[name=start]').inputValue(),/^2026-11-03T09:00/);
  assert.match(await dialog.locator('[name=end]').inputValue(),/^2026-11-03T09:30/);
  await dialog.locator('[name=activity]').fill('Calendar persistence fixture');
  await dialog.getByRole('button',{name:'Save time',exact:true}).click();
  const entry=p.getByRole('button',{name:/Calendar persistence fixture/});
  await entry.waitFor();await entry.scrollIntoViewIfNeeded();
  const real=await entry.boundingBox();
  await p.mouse.move(real.x+12,real.y+9);await p.mouse.down();await p.mouse.move(real.x+12,real.y+25,{steps:4});await p.mouse.up();
  await p.getByText('Calendar edit saved.',{exact:true}).waitFor();
  await p.reload();await p.getByRole('heading',{name:'Overview',exact:true}).waitFor();
  const saved=await p.evaluate(async()=>{
   const d=(await (await import('/lib/storage.mjs')).load()).data;
   return {entries:d.entries,audit:d.audit};
  });
  assert.equal(saved.entries[0].startMs,base+9.25*h);
  assert.equal(saved.entries[0].endMs,base+9.75*h);
  assert.equal(saved.entries[0].durationMs,h/2);
  assert.ok(saved.audit.filter(x=>x.ref===saved.entries[0].id).length>=2,'both changes entered the local audit trail');
 }finally{if(browser)await browser.close();srv.kill();}
});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

test('CSV wizard reviews mapped values, downloads rejections and imports one Clockify time transaction',{timeout:45000},async()=>{
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','pipe']});
 let browser;
 try{
  await once(srv.stdout,'data');
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const p=await browser.newPage({acceptDownloads:true,viewport:{width:1366,height:768}});
  const d=p.getByRole('dialog'),button=s=>d.getByRole('button',{name:s,exact:true});
  async function csv(bytes){await d.locator('[name=file]').setInputFiles({name:'time.csv',mimeType:'text/csv',buffer:Buffer.from(bytes)});}
  const load=()=>p.evaluate(async()=>((await (await import('/lib/storage.mjs')).load()).data));
  await p.goto('http://127.0.0.1:48732/');
  await p.evaluate(async()=>{
   const {data}=await (await import('/lib/storage.mjs')).load();
   const {save}=await import('/lib/storage.mjs');
   data.clients.push({id:'migrate-client',name:'Import Studio',email:''});
   data.projects.push({id:'migrate-project',clientId:'migrate-client',name:'Project A',pricing:'hourly'});
   await save(data,0);
  });
  await p.reload();
  await p.getByRole('navigation').getByRole('button',{name:'Settings & Backup',exact:true}).click();
  const open=()=>p.getByRole('button',{name:'Import CSV',exact:true}).click();
  await open();
  await csv('Customer name,Contact email\nAda,a@example.invalid\nZed,not-an-email');
  assert.equal(await d.locator('[name=name]').inputValue(),'Customer name');
  await button('Preview import').click();
  await d.getByText(/1 valid but blocked/).waitFor();
  await d.getByText('Line 2: Ada').waitFor();
  assert.equal(await button('Import confirmed rows').isDisabled(),true);
  const [dl]=await Promise.all([p.waitForEvent('download'),button('Download validation report').click()]);
  assert.match(await fs.readFile(await dl.path(),'utf8'),/"3","invalid","Invalid commercial email."/);
  assert.equal((await load()).clients.length,1);
  await button('Cancel').click();
  await open();
  await d.locator('[name=kind]').selectOption('entries');
  await d.locator('[name=preset]').selectOption('clockify');
  await csv('Project,Client,Description,Task,User,Email,Tags,Billable,Start Date,Start Time,End Date,End Time,Duration (h),Duration (decimal),Billable Rate (USD),Billable Amount (USD)\nProject A,Import Studio,Review,Support,One Person,one@example.invalid,,Yes,10/12/2026,11:30 PM,11/12/2026,12:45 AM,1:15,1.25,95.25,119.06');
  await d.locator('[name=dateOrder]').selectOption('dmy');
  await d.locator('[name=utcOffset]').fill('-03:00');
  await button('Preview import').click();
  await d.getByRole('status').getByText(/Confirm the file/).waitFor();
  await d.locator('[name=unbilled]').check();
  await button('Preview import').click();
  await d.getByText(/1 ready/).waitFor();
  await d.getByText(/Rate \$95.25/).waitFor();
  assert.equal((await load()).entries.length,0);
  if(process.env.EVIDENCE_DIR){await fs.mkdir(process.env.EVIDENCE_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,'import-validation.png')});}
  await button('Import confirmed rows').click();
  await p.getByText('1 rows imported.').waitFor();
  await p.reload();
  const [row]=(await load()).entries;
  assert.equal(row.rateCents,9525);
  assert.equal(row.durationMs,4500000);
  assert.equal(row.startMs,Date.parse('2026-12-11T02:30:00Z'));
  assert.equal(row.costRateCents,null);
 }finally{await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const closed=once(srv,'close');srv.kill();await closed;}}
});

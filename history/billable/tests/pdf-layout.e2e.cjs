const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const home='http://127.0.0.1:48732';
const toolsOk=['pdfinfo','pdftotext','pdftoppm'].every(cmd=>{try{execFileSync(cmd,['-v'],{stdio:'ignore'});return true;}catch{return false;}});
const baselinePng='iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAA4UlEQVR4nO3YOw7CQAwE0AniClyNhoKOKsdJRc89KVaKVkGJtfaMMMLTbpEXx/vLdLlfkSmnbwO2KZCVAlkpkJV0oPPB2Ou5iJ56e8x7Qz9VoZaDt3HErHq6Cv0ZyDEthKCmGTWpQL1jyCQBbQRD85QPimigbmrHGkYG9eXxrahMEGXvo4GCrbOGA2JpQAERNYiDuBoEQXQNIiCFBqymJh7inKD4ArgXD0h3+IcDJGqdNWMgtQajoF6g0MDxyZpDpIGvqXUaJLwG2TdX6ST/TLoKTfVb2EiBrBTISoGspAO9AVk9Qsyy3c8/AAAAAElFTkSuQmCC';
const slug=text=>text.toLowerCase().replace(/[^a-z]+/g,'-');
function validatePdf(file,{count=1,landscape=false}={}){
 const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
 assert.equal(Number(info.match(/Pages:\s+(\d+)/)[1]),count,file+' page count');
 const sizes=info.match(/Page size:\s+([\d.]+) x ([\d.]+)/);
 assert.ok((+sizes[1]>+sizes[2])===landscape,file+' orientation');
 const layout=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
 const pages=layout.split('\f').slice(0,-1);
 assert.equal(pages.length,count);
 assert.ok(pages.every(x=>x.trim().length>0),file+' blank page');
 assert.doesNotMatch(layout,/\b(?:null|undefined)\b/i);
 return layout;
}

test('twelve native-layout PDF templates and client copies: pagination, amounts, branding and isolation', {timeout:60000,skip:!toolsOk},async()=>{
 const root=path.join(__dirname,'..');
 const work = process.env.PDF_EVIDENCE_DIR || await fs.mkdtemp(path.join(os.tmpdir(),'billable-pdf-'));
 const srv=spawn(process.execPath,['serve.mjs'],{cwd:root,stdio:['ignore','pipe','pipe']});
 let browser;
 try{
  await fs.mkdir(work,{recursive:true});
  const r=await Promise.race([once(srv.stdout,'data'),once(srv.stderr,'data')]);assert.match(String(r[0]),/Prisma Billable:/);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:process.platform==='linux'?['--no-sandbox']:[]});
  const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
  p.setDefaultTimeout(4500);
  await p.goto(home);await p.getByRole('heading',{name:'Overview',exact:true}).waitFor();
  await p.evaluate(async logo=>{
   const {emptyWorkspace}=await import('/lib/workspace.mjs'), {save}=await import('/lib/storage.mjs');
   const d=emptyWorkspace();
   const dt=new Date();dt.setUTCDate(10);const date=dt.toISOString().slice(0,10);
   const client='Studio North Archive Sample';
   const project='North Documentation Project With Extremely Long Name';
   d.settings={...d.settings,companyName:'Example Document Studio',companyContact:'contact@example.invalid',companyLogo:'data:image/png;base64,'+logo,timeZone:'America/Sao_Paulo'};
   d.clients=[{id:'selected-client',name:client},{id:'other-client',name:'DO NOT LEAK OTHER CLIENT'}];
   d.projects=[{id:'selected',clientId:'selected-client',name:project,pricing:'hourly',budgetMs:20*36e5,budgetCents:400000}, {id:'other',clientId:'other-client',name:'DO NOT LEAK OTHER PROJECT',pricing:'hourly'}];
   d.entries=[{id:'e1',projectId:'selected',localDate:date,durationMs:2*36e5,billable:true,rateCents:2999999999,costRateCents:3710,activity:'North sample task',notes:'SECRET PRIVATE NOTES'},
      {id:'e2',projectId:'selected',localDate:date,durationMs:36e5,billable:false,rateCents:null,costRateCents:null,activity:'North planning'},
      {id:'other-entry',projectId:'other',localDate:date,durationMs:36e5,billable:true,rateCents:800,costRateCents:300,activity:'SECRET OUTSIDE TASK'}];
   const startMs=Date.parse('2026-11-30T02:30:00Z'),endMs=startMs+36e5;
   d.entries.push({id:'cross-week',projectId:'other',startMs,endMs,durationMs:36e5,billable:true,rateCents:20000,costRateCents:2000,activity:'SECRET OUTSIDE MIDNIGHT TASK'});
   d.expenses=[{id:'exp',projectId:'selected',date,cents:1630,reimbursable:true,description:'North reimbursable travel',category:'Travel'},{id:'exp-private',projectId:'selected',date,cents:1240,reimbursable:false,description:'PRIVATE LABOR MISCELLANEOUS',category:'Materials'}];
   d.invoices=[{id:'inv',reference:'BILL-237',projectId:'selected',date,dueDate:date,discountCents:20,lines:[{kind:'time',sourceId:'e1',cents:12345}],receipts:[{id:'r1',date,cents:5000}]}];
   await save(d,0);
  },baselinePng);
  await p.reload();
  const click=(name)=>p.getByRole('button',{name,exact:true}).click();
  const goReports=()=>p.getByRole('navigation').getByRole('button',{name:'Reports',exact:true}).click();
  const choose=p.locator('[name=report]');
  await goReports();
  const names=await choose.locator('option').allTextContents();
  assert.equal(names.length,12);
  // Missing personalization from stored workspaces rendered as bare "null" on 0.1.0.
  // Reproduce the exact prior condition with an isolated clean browser profile.
  const blank=await browser.newPage({viewport:{width:1280,height:720}});
  await blank.goto(home);await blank.getByRole('navigation').getByRole('button',{name:'Reports',exact:true}).click();
  const blankFile=path.join(work,'empty-workspace.pdf');
  await blank.pdf({path:blankFile,printBackground:true,preferCSSPageSize:true});
  assert.match(validatePdf(blankFile),/No matching records/);
  await blank.close();
  await p.emulateMedia({media:'print'});
  const printDesign=await p.locator('.report-table tbody tr').nth(1).evaluate(row=>({
   stripe:getComputedStyle(row).backgroundColor,color:getComputedStyle(row).color,
   logo:document.querySelector('.report-brand img')?.naturalWidth
  }));
  assert.equal(printDesign.logo,48);
  assert.equal(printDesign.stripe,'rgb(244, 247, 252)');
  assert.equal(printDesign.color,'rgb(21, 36, 58)');
  await p.emulateMedia({media:null});
  for(const external of [false,true]){
   if(external){
    await p.locator('[name=external]').check();
    assert.ok(await p.getByRole('button',{name:'Print / Save PDF',exact:true}).isDisabled());
    await p.locator('select[name=project]').selectOption('selected');
    await click('Apply filters');
    assert.ok(await p.locator('[name=external]').isChecked(),'client copy selection unexpectedly reset');
   }
   for(const name of names){
    await choose.selectOption({label:name});
    await p.locator('.print-sheet').getByRole('heading',{name,exact:true}).waitFor();
    const file=path.join(work,(external?'client-':'internal-')+slug(name)+'.pdf');
    await p.pdf({path:file,printBackground:true,preferCSSPageSize:true});
    const x=validatePdf(file,{landscape:/^(?:Billing Statement|Receivables Report)$/.test(name)});
    assert.match(x,new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    assert.match(x,/Example Document Studio/);assert.match(x,/contact@example.invalid/);
    assert.doesNotMatch(x,/SECRET PRIVATE NOTES/);
    if(external)assert.doesNotMatch(x,/DO NOT LEAK|SECRET OUTSIDE TASK|PRIVATE LABOR|Known labor cost|Record(?:ed)? direct labor|Cost budget|Economic result|Margin\b/);
    if(name==='Billing Statement'||name==='Receivables Report')for(const expected of ['BILL-237','$123.25','$50.00','$73.25'])assert.ok(x.includes(expected),name+' missing '+expected);
    if(name==='Project Profitability')assert.ok(x.includes('$59,999,999.98'),name+' should preserve large amount');
    if(name==='Client Profitability'&&external)assert.ok(x.includes('Studio North Archive Sample'));
    if(process.env.PDF_EVIDENCE_DIR)execFileSync('pdftoppm',['-r','105','-f','1','-l','1','-png','-singlefile',file,file.slice(0,-4)]);
   }
  }
  await choose.selectOption({label:'Client Profitability'});
  const [dl]=await Promise.all([p.waitForEvent('download'),click('Export report CSV')]);
  const csv=await fs.readFile(await dl.path(),'utf8');
  assert.match(csv,/Studio North Archive Sample/);assert.doesNotMatch(csv,/DO NOT LEAK|Economic result|Known labor cost|Margin\b/);
  await p.locator('[name=external]').uncheck();
  await p.locator('select[name=project]').selectOption('other');
  await p.locator('input[name=from]').fill('2026-11-29');
  await p.locator('input[name=to]').fill('2026-11-30');
  await click('Apply filters');
  await choose.selectOption({label:'Weekly Timesheet'});
  const rangeRows=await p.locator('.report-table tbody tr').allTextContents();
  assert.deepEqual(rangeRows,['2026-11-230.50 h0.00 h0.00 h','2026-11-300.50 h0.00 h0.00 h']);
  await p.locator('input[name=from]').fill('2026-11-30');
  await click('Apply filters');
  await choose.selectOption({label:'Detailed Timesheet'});
  assert.match(await p.locator('.report-table tbody').innerText(),/2026-11-30.*0\.50 h/s);
  await choose.selectOption({label:'Unbilled Work Report'});
  assert.match(await p.locator('.report-table tbody').innerText(),/MIDNIGHT TASK.*\$100\.00/s);
  console.log('Billable PDFs checked: 12 internal + 12 client + 1 empty. Client CSV checks included.');
 }finally{
  await browser?.close();if(srv.exitCode===null&&srv.signalCode===null){const done=once(srv,'close');srv.kill();await done;}
  if(!process.env.PDF_EVIDENCE_DIR)await fs.rm(work,{recursive:true,force:true});
 }
});

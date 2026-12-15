'use strict';
// Dependencies belong to the test environment only: Playwright, Chrome/Chromium, Poppler.
// The app itself requires no browser tooling or report server.
const assert = require('node:assert/strict');
const {execFileSync, spawn} = require('node:child_process');
const {mkdtempSync, mkdirSync, copyFileSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const here = join(__dirname, '..');
const base = process.env.CO_BASE_URL || 'http://127.0.0.1:48731/';
const tmp = mkdtempSync(join(tmpdir(), 'prisma-report-e2e-'));
const heading = {
  order:'Change Order Report', project:'Project Summary', approved:'Approved Extras',
  unbilled:'Unbilled Services', finance:'Financial Summary', customer:'Customer History'
};
const pdfText = file => execFileSync('pdftotext', [file, '-'], {encoding:'utf8'});
const pdfInfo = file => execFileSync('pdfinfo', [file], {encoding:'utf8'});
async function startServer() {
  if (process.env.CO_BASE_URL) return null;
  const server=spawn(process.execPath,['serve.mjs'],{cwd:here,stdio:['ignore','pipe','inherit']});
  await new Promise((resolve,reject)=>{
    const cancel=setTimeout(()=>{server.kill();reject(new Error('Loopback launcher did not start.'));},5000);
    server.once('error',e=>{clearTimeout(cancel);reject(e);});
    server.once('exit',code=>{clearTimeout(cancel);reject(new Error('Loopback launcher exited: '+code));});
    server.stdout.once('data',()=>{clearTimeout(cancel);resolve();});
  });
  return server;
}
(async()=>{
  let server,browser;
  try{
    server=await startServer();
    browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1100,height:840}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(base);
    await page.getByRole('button',{name:'Explore sample data',exact:true}).click();
    await page.getByRole('button',{name:'Reports',exact:true}).click();
    for(const [kind,title] of Object.entries(heading)){
      await page.getByLabel('Report',{exact:true}).selectOption(kind);
      await page.getByRole('heading',{name:title,exact:true}).waitFor();
      if(kind==='order') await page.getByLabel('Change order',{exact:true}).selectOption({label:'CO-2026-001 · Move sink supply lines'});
      const brand=await page.locator('.co-report-logo').evaluate(async el=>{await el.decode();return el.naturalWidth});
      assert.equal(brand,250,'approved logo loads');
      const file=join(tmp,kind+'.pdf');
      await page.pdf({path:file,format:'Letter',printBackground:true,preferCSSPageSize:true});
      const pdf=pdfText(file);
      assert(pdf.includes(title),title);
      assert(pdf.includes('Operational record only.'));
      assert(!pdf.includes('Exit demo'));
      assert(!pdf.includes('Print / Save as PDF'));
      assert(!pdf.includes('Use current order filters'));
      if(kind==='order')assert(pdf.includes('Status history')&&pdf.includes('Billing records')&&pdf.includes('Estimate breakdown')&&pdf.includes('$350.00')&&pdf.includes('$150.00'));
      if(kind==='project')assert(pdf.includes('Original budget'));
      if(kind==='customer')assert(pdf.includes('Project history'));
      if(kind==='unbilled')assert(pdf.includes('$375.00'));
      if(kind==='finance'){
        assert(pdf.includes('$375.00')&&pdf.includes('$200.00'));
        assert.match(pdfInfo(file),/Page size:\s+792 x 612 pts/);
      }
      console.log('PDF verified:',title);
    }
    if(process.env.CO_PDF_EVIDENCE){
      mkdirSync(process.env.CO_PDF_EVIDENCE,{recursive:true});
      for(const kind of ['finance','order'])
        copyFileSync(join(tmp,kind+'.pdf'),join(process.env.CO_PDF_EVIDENCE,'reports-demo-'+kind+'.pdf'));
    }

    // Real settings and scope filters: opt in per document and leave the app identity untouched.
    const nav=page.getByRole('navigation',{name:'Main navigation'});
    const btn=name=>page.getByRole('button',{name,exact:true});
    await nav.getByRole('button',{name:'Settings & backup',exact:true}).click();
    await page.getByLabel('Company name',{exact:true}).fill('Northline Builders');
    await page.getByLabel('Business email',{exact:true}).fill('office@example.invalid');
    await page.getByLabel('Business phone',{exact:true}).fill('+1 555 0100');
    await page.getByLabel('Business website',{exact:true}).fill('northline.example.invalid');
    await page.getByLabel('Business address',{exact:true}).fill('123 Fixture Road\nSuite B');
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNgmFnt4ODC4OLg0JE2EwAaOAQkl7TjFAAAAABJRU5ErkJggg==', 'base64');
    await page.getByLabel('Company logo',{exact:true}).setInputFiles({name:'buyer-logo.png',mimeType:'image/png',buffer:png});
    await btn('Save report branding').click();
    await page.getByText('Report branding saved.',{exact:true}).waitFor().catch(async err=>{throw new Error((await page.locator('#notice').textContent())||err.message);});
    assert((await page.locator('.identity img').getAttribute('src')).includes('prisma-digital.png'));
    await nav.getByRole('button',{name:'Change orders',exact:true}).click();
    await btn('Move sink supply lines').click();
    await page.getByLabel('Choose local files').setInputFiles([
      {name:'include-job-photo.png',mimeType:'image/png',buffer:png},
      {name:'exclude-private-photo.png',mimeType:'image/png',buffer:png},
      {name:'not-an-image.txt',mimeType:'text/plain',buffer:Buffer.from('private text')},
    ]);
    await btn('Attach files').click();
    await page.getByText('include-job-photo.png',{exact:true}).waitFor();
    await nav.getByRole('button',{name:'Reports',exact:true}).click();
    await page.getByLabel('Report',{exact:true}).selectOption('order');
    await page.getByLabel('Change order',{exact:true}).selectOption({label:'CO-2026-001 · Move sink supply lines'});
    const picker=page.locator('.co-report-photo-picker');
    assert.equal(await page.locator('.co-report-photo').count(),0);
    await picker.locator('summary').click();
    assert.equal(await picker.getByRole('checkbox').count(),2,'non-image attachments cannot be selected');
    await picker.getByRole('checkbox',{name:/include-job-photo/}).check();
    assert.equal(await page.locator('.co-report-photo').count(),1);
    await page.waitForFunction(()=>[...document.querySelectorAll('.co-report-sheet img')].every(img=>img.complete && img.naturalWidth>0));
    const branded=join(tmp,'branded-photo.pdf');
    await page.pdf({path:branded,format:'Letter',printBackground:true,preferCSSPageSize:true});
    const brandedText=pdfText(branded);
    for(const wanted of ['Northline Builders','office@example.invalid','123 Fixture Road','Suite B','Selected job photographs','include-job-photo.png'])
      assert(brandedText.includes(wanted),'PDF missing '+wanted);
    assert(!brandedText.includes('Prisma Digital'),'branded document should not emit the fallback logo and name');
    assert(!brandedText.includes('exclude-private-photo.png') && !brandedText.includes('not-an-image.txt'), 'unselected attachment names must not leak into client-facing documents');
    const pdfImages=execFileSync('pdfimages',['-list',branded],{encoding:'utf8'});
    assert.equal(pdfImages.split('\n').filter(line=>/^\s*\d+\s+\d+\s+image/.test(line)).length,2,'buyer logo and selected image are embedded in PDF');
    if(process.env.CO_PDF_EVIDENCE)copyFileSync(branded,join(process.env.CO_PDF_EVIDENCE,'reports-company-and-photo.pdf'));
    await page.getByLabel('Change order',{exact:true}).selectOption({index:1});
    assert.equal(await page.locator('.co-report-photo').count(),0,'changing order clears selection');
    assert.equal(await picker.isVisible(),false);
    await nav.getByRole('button',{name:'Settings & backup',exact:true}).click();
    await page.getByLabel('Remove saved logo',{exact:true}).check();
    await btn('Save report branding').click();
    await page.getByText('Report branding saved.',{exact:true}).waitFor().catch(async err=>{throw new Error((await page.locator('#notice').textContent())||err.message);});
    await nav.getByRole('button',{name:'Reports',exact:true}).click();
    assert.equal(await page.locator('.co-report-sheet .co-report-logo').count(),0,'company name without logo uses no fallback mark');
    // Setting must persist in a real local profile and not depend on the demo state.
    const live=await browser.newPage();
    await live.goto(base);
    const liveNav=live.getByRole('navigation',{name:'Main navigation'});
    await live.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await liveNav.getByRole('button',{name:'Settings & backup',exact:true}).click();
    await live.getByLabel('Company name',{exact:true}).fill('Persistent Trades');
    await live.getByLabel('Company logo',{exact:true}).setInputFiles({name:'company-logo.png',mimeType:'image/png',buffer:png});
    await live.getByRole('button',{name:'Save report branding',exact:true}).click();
    await live.getByText('Report branding saved.',{exact:true}).waitFor();
    await live.reload();
    await live.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
    await liveNav.getByRole('button',{name:'Reports',exact:true}).click();
    assert.match(await live.locator('.co-report-kicker').textContent(),/Persistent Trades/);
    await live.waitForFunction(()=>document.querySelector('.co-report-logo--buyer')?.naturalWidth===2);
    await live.close();
    // Long-lived project: many binary attachments remain unrendered until specifically selected.
    await page.evaluate(async()=>{
      const {demoData}=await import('/lib/domain.mjs');
      const {renderReports}=await import('/lib/reports.mjs');
      const data=demoData(), photo=await (await fetch('/assets/icon-192.png')).blob();
      data.orders[0].attachments=Array.from({length:60},(_,i)=>({
        id:'long-photo-'+i,type:'image/png',name:'site-evidence-'+String(i+1).padStart(2,'0')+'.png',data:photo,
      }));
      renderReports(document.querySelector('main'),{data});
    });
    const loadPick=page.locator('.co-report-photo-picker');
    await loadPick.locator('summary').click();
    assert.equal(await loadPick.getByRole('checkbox').count(),60);
    for(const n of [1,9,12,18,21,29,36,42,48,53,56,60])
      await loadPick.getByRole('checkbox',{name:new RegExp('site-evidence-'+String(n).padStart(2,'0'))}).check();
    assert.equal(await page.locator('.co-report-photo img').count(),12);
    await page.waitForFunction(()=>[...document.querySelectorAll('.co-report-photo img')].every(x=>x.complete&&x.naturalWidth>0));
    const longPhotos=join(tmp,'site-photo-load.pdf');
    await page.pdf({path:longPhotos,format:'Letter',printBackground:true,preferCSSPageSize:true});
    const photoText=pdfText(longPhotos);
    assert(photoText.includes('site-evidence-01.png') && photoText.includes('site-evidence-60.png') && !photoText.includes('site-evidence-50.png'));
    assert(Number(pdfInfo(longPhotos).match(/Pages:\s+(\d+)/)?.[1])>1,'12 chosen photos paginate');
    console.log('60 stored Blob photographs: 12 selectively loaded and printed across multiple pages.');
    console.log('Company branding, logo removal, scoped photo selection and two embedded PDF images verified.');

    // Real report view, no write to IndexedDB. Inject a synthetic large dataset
    // in its own scratch mount to verify print pagination and escaping.
    await page.evaluate(async()=>{
      const {demoData}=await import('/lib/domain.mjs');
      const {renderReports}=await import('/lib/reports.mjs');
      const data=demoData();
      const sample=data.orders[0];
      data.orders=Array.from({length:96},(_,i)=>({...sample,
        code:'LOAD-'+String(i+1).padStart(3,'0'),id:'test-'+i,
        title:i===95?'literal <b onfocus="throw Error()"> text':'Illustrative extra scope '+i,
      }));
      const root=document.querySelector('main');
      renderReports(root,{data,filters:{q:'absent-string-428'}});
    });
    const r=page.locator('.co-report-module');
    await r.getByText('No records match this report.').waitFor();
    await r.getByLabel('Use current order filters').uncheck();
    assert.equal(await r.locator('tbody tr').count(),96);
    assert.equal(await r.locator('b[onfocus]').count(),0,'user text must not become markup');
    await page.evaluate(()=>{window.__printCalls=0;window.print=()=>{window.__printCalls++;};});
    await r.getByRole('button',{name:'Print / Save as PDF'}).click();
    await page.waitForFunction(()=>window.__printCalls===1);
    const longfile=join(tmp,'finance-paginated.pdf');
    await page.pdf({path:longfile,format:'Letter',printBackground:true,preferCSSPageSize:true});
    const pages=Number(pdfInfo(longfile).match(/Pages:\s+(\d+)/)?.[1]);
    const long=pdfText(longfile);
    assert(pages>1);
    assert(long.includes('LOAD-001')&&long.includes('LOAD-096'));
    const extractedPages=long.split('\f');
    if(extractedPages.at(-1)==='')extractedPages.pop();
    assert.equal(extractedPages.length,pages);
    assert(extractedPages.every(p=>p.trim()),'no blank page in the paginated report');
    for(const p of extractedPages.filter(p=>/LOAD-\d{3}/.test(p)))
      assert(p.includes('Order date'),'header must repeat on each page containing order rows');
    assert.deepEqual(long.match(/LOAD-\d{3}/g),Array.from({length:96},(_,i)=>'LOAD-'+String(i+1).padStart(3,'0')),'all 96 order rows appear once and in sequence');
    await page.setViewportSize({width:360,height:780});
    await r.getByRole('heading',{name:'Financial Summary'}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
    assert.deepEqual(errors,[]);
    console.log('Native print control, 96-row report ('+pages+' pages), repeated headings, filters, HTML escaping and 360px layout verified. Browser '+browser.version());
  } finally {
    await browser?.close();
    server?.kill();
    rmSync(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

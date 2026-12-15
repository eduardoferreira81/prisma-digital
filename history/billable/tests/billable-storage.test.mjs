import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { emptyWorkspace } from '../web/lib/workspace.mjs';
import { BACKUP_EXTENSION, MAX_ATTACHMENT_BYTES, readAttachment, createArchive, parseArchive, csvCell } from '../web/lib/storage.mjs';

const text = 'Private, reversible storage test \u00b7 \u20ac';
const magic = new TextEncoder().encode('PRISMA-BILLABLE-BACKUP-1\n');
function workspace() {
  const data = emptyWorkspace();
  data.clients.push({id:'client-1',name:'Studio'});
  data.projects.push({id:'project-1',name:'Research',clientId:'client-1',pricing:'hourly'});
  return data;
}

test('Billable backup binds format and preserves binary expense files byte-for-byte', async ()=>{
  const data=workspace(), bytes=new TextEncoder().encode(text);
  const receipt=await readAttachment(new File([bytes],'CON.txt',{type:'text/plain'}));
  assert.equal(receipt.name,'_CON.txt');
  data.expenses.push({id:'expense-1',projectId:'project-1',date:'2026-12-12',cents:1234,category:'Tools',description:'Receipt',reimbursable:false,attachment:receipt});
  const archive=await createArchive(data);
  assert.equal(BACKUP_EXTENSION,'.pbak');
  assert.deepEqual(new Uint8Array(await archive.slice(0,magic.length).arrayBuffer()),magic);
  const restored=await parseArchive(archive);
  assert.equal(restored.expenses[0].attachment.id,receipt.id);
  assert.deepEqual(new Uint8Array(await restored.expenses[0].attachment.data.arrayBuffer()),bytes);
  assert.equal(restored.expenses[0].cents,1234);
  assert.equal(restored.projects[0].name,'Research');
});

test('Damaged, trailing, truncated and foreign backup files fail closed', async ()=>{
  const data=workspace();
  data.expenses.push({id:'expense-1',projectId:'project-1',date:'2026-12-12',cents:165,category:'Tools',description:'Receipt',reimbursable:true,attachment:await readAttachment(new File([text],'sample.txt',{type:'text/plain'}))});
  const blob=await createArchive(data);
  const bytes=new Uint8Array(await blob.arrayBuffer());
  for(const i of [magic.length+8+64+5,bytes.length-1]){
    const bad=bytes.slice();bad[i]^=1;
    await assert.rejects(parseArchive(new Blob([bad])), /checksum/i);
  }
  await assert.rejects(parseArchive(blob.slice(0,blob.size-1)), /invalid|truncated/i);
  await assert.rejects(parseArchive(new Blob([blob,'junk'])), /unexpected/i);
  await assert.rejects(parseArchive(new Blob(['PRISMA-CHANGEORDER-BACKUP-2\n','a'.repeat(128)])), /not a prisma billable/i);
  await assert.rejects(parseArchive(new Blob(['{"format":"prisma-changeorder-backup"}'])), /not a prisma billable/i);
});

test('Unsafe metadata, false file type, oversize file and formula cells are constrained', async ()=>{
  const data=workspace();
  data.settings.extra=JSON.parse('{"__proto__":{"polluted":true}}');
  await assert.rejects(createArchive(data), /portable|unsupported|invalid|unsafe/i);
  assert.equal({}.polluted,undefined);
  await assert.rejects(readAttachment(new File(['not PNG'],'receipt.png',{type:'image/png'})), /contents/i);
  await assert.rejects(readAttachment(new File([new Uint8Array(MAX_ATTACHMENT_BYTES+1)],'large.txt',{type:'text/plain'})), /5 MiB/i);
  await assert.rejects(readAttachment(new File(['<!doctype html>'],'receipt.html',{type:'text/html'})), /JPEG/i);
  assert.equal(csvCell(' =SUM(1,2)'),'"\' =SUM(1,2)"');
  assert.equal(csvCell('-risk'),'"\'-risk"');
  assert.equal(csvCell(-300),'"-300"');
  assert.equal(csvCell('He said "yes"'),'"He said ""yes"""');
});

test('Ledger invariants reject duplicate allocations even inside a correctly checksummed backup', async()=>{
  const data=workspace();
  data.entries.push({id:'hour-1',projectId:'project-1',date:'2026-12-12',
    durationMs:3_600_000,billable:true,rateCents:10_000,costRateCents:3000});
  for(const id of ['first','second']){
    data.invoices.push({id,projectId:'project-1',date:'2026-12-12',dueDate:'2026-12-13',
      lines:[{kind:'time',sourceId:'hour-1',cents:10_000}],discountCents:0,receipts:[]});
  }
  await assert.rejects(createArchive(data),/duplicate or excessive charge/i);
  const manifest=new TextEncoder().encode(JSON.stringify({
    format:'prisma-billable-backup',version:1,createdAt:'2026-12-12T00:00:00.000Z',data,files:[]
  }));
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',manifest)).toString('hex');
  const blob=new Blob([magic,manifest.length.toString(16).padStart(8,'0'),hash,manifest]);
  await assert.rejects(parseArchive(blob),/records failed integrity checks/i);
});

test('100,000 time records match exactly across portable backup', async t=>{
  const stamp=performance.now();
  const data=workspace(), length=100_000, base=Date.UTC(2026,11,12);
  data.entries=Array.from({length},(_,n)=>({id:'time-'+n,projectId:'project-1',date:new Date(base+n*2000).toISOString().slice(0,10),
     startMs:base+n*2000,endMs:base+n*2000+1000,durationMs:1000,roundedMs:1000,
     billable:true,rateCents:10000,costRateCents:3000,notes:'Synthetic benchmark'}));
  const createAt=performance.now();
  const file=await createArchive(data);
  const parseAt=performance.now();
  const records=(await parseArchive(file)).entries;
  const done=performance.now();
  assert.equal(records.length,length);
  assert.deepEqual(records,data.entries);
  assert.equal(records.reduce((sum,row)=>sum+row.durationMs,0),100_000_000);
  t.diagnostic(`node ${process.version}, ${process.platform}/${process.arch}; ${file.size} B; prepare ${(createAt-stamp).toFixed(0)} ms; serialize/hash ${(parseAt-createAt).toFixed(0)} ms; restore/validate ${(done-parseAt).toFixed(0)} ms`);
});

const browserEnabled=process.env.CHROME_EXECUTABLE&&process.env.PLAYWRIGHT_MODULE;
test('Chromium IndexedDB preserves optimistic revisions, receipt blobs and clean-profile restoration', {skip:!browserEnabled,timeout:35000}, async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const server=createServer(async (req,res)=>{
    try {
      if(req.url==='/'){res.end('<!doctype html><meta charset="utf-8"><title>Local storage fixture</title>');return;}
      if(!/^\/lib\/[a-z-]+\.mjs$/i.test(req.url)){res.writeHead(404).end();return;}
      const module=await readFile(new URL('../web'+req.url,import.meta.url));
      res.writeHead(200,{'Content-Type':'text/javascript'}).end(module);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
    const session=await browser.newContext(), page=await session.newPage(), second=await session.newPage();
    await Promise.all([page.goto(url),second.goto(url)]);
    const initialize=await page.evaluate(async()=>{
      const {load,save,readAttachment}=await import('/lib/storage.mjs');
      const {data,revision}=await load();
      data.clients.push({id:'client-1',name:'Studio'});
      data.projects.push({id:'project-1',name:'Research',clientId:'client-1',pricing:'hourly'});
      data.expenses.push({id:'x',projectId:'project-1',date:'2026-12-12',cents:42,category:'Tools',description:'Receipt',reimbursable:false,attachment:await readAttachment(new File(['Receipt'], 'receipt.txt',{type:'text/plain'}))});
      return save(data,revision);
    });
    assert.equal(initialize,1);
    const competing=(p,name)=>p.evaluate(async n=>{
      const {load,save}=await import('/lib/storage.mjs');
      const {data}=await load();
      data.projects[0].name=n;
      try{return await save(data,1);}
      catch(error){return error.name;}
    },name);
    const attempts=await Promise.all([competing(page,'Bid A'),competing(second,'Bid B')]);
    assert.equal(attempts.filter(x=>x===2).length,1);
    assert.equal(attempts.filter(x=>x==='RevisionConflictError').length,1);
    await page.reload();
    const exported=await page.evaluate(async()=>{
      const {load,createArchive}=await import('/lib/storage.mjs');
      const {data,revision}=await load();
      return {revision,project:data.projects[0].name,bytes:[...new Uint8Array(await (await createArchive(data)).arrayBuffer())]};
    });
    assert.equal(exported.revision,2);
    const clean=await browser.newContext(), restored=await clean.newPage();await restored.goto(url);
    const verify=await restored.evaluate(async b=>{
      const {load,save,parseArchive}=await import('/lib/storage.mjs');
      const initial=await load();
      const data=await parseArchive(new Blob([new Uint8Array(b)]));
      await save(data,initial.revision);
      const after=await load();
      return [initial.revision,after.revision,after.data.projects[0].name, await after.data.expenses[0].attachment.data.text()];
    },exported.bytes);
    assert.deepEqual(verify,[0,1,exported.project,'Receipt']);
    const quota=await restored.evaluate(async b=>{
      const {load,save,parseArchive}=await import('/lib/storage.mjs');
      const before=await load(),d=await parseArchive(new Blob([new Uint8Array(b)]));
      d.projects[0].name='Replacement cannot fit';
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(){throw new DOMException('Injected quota failure','QuotaExceededError');};
      let failure;
      try{await save(d,before.revision);}catch(error){failure=error.name;}
      finally{IDBObjectStore.prototype.put=put;}
      const after=await load();
      return [failure,after.revision,after.data.projects[0].name,await after.data.expenses[0].attachment.data.text()];
    },exported.bytes);
    assert.deepEqual(quota,['StorageQuotaError',1,exported.project,'Receipt']);
    t.diagnostic('Chromium '+browser.version()+' / Node '+process.version+'; injected IndexedDB quota failure preserves prior revision and bytes.');

  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test('Restores a real .pbak produced by the frozen 0.1.0 authoring code',async()=>{
 const original=await readFile(new URL('./fixtures/from-billable-010.pbak',import.meta.url));
 const data=await parseArchive(new Blob([original]));
 assert.equal(data.settings.timeZone,undefined);
 assert.equal(data.entries[0].startMs,1797031800000);
 assert.equal(data.entries[0].rateCents,10000);
 assert.equal(await data.expenses[0].attachment.data.text(),'synthetic baseline receipt v0.1.0');
 const again=await parseArchive(await createArchive(data));
 assert.deepEqual(again.entries,data.entries);
});

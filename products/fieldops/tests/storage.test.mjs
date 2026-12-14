import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,readdir,rm,mkdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {empty} from '../src/engine.mjs';
import storage from '../desktop/storage.cjs';
import protocol from '../desktop/protocol.cjs';
const {WorkspaceStore,encodeState,decodeState,pack,unpack,readBounded,atomicWrite,MAX_ATTACHMENT,MAGIC}=storage;
const digest=b=>createHash('sha256').update(b).digest('hex');
const fixture=(company='Fictional Field Services',revision=1)=>({...empty(),revision,settings:{company,currency:'USD',zone:'America/New_York'}});
const customer={id:'c-1',name:'Fictional customer'};
function image(n=128) {
 const bytes=Buffer.alloc(n,254);
 Buffer.from('89504e470d0a1a0a','hex').copy(bytes);
 return {id:'a-1',name:'test.png',mime:'image/png',size:bytes.length,bytes:bytes.toString('base64'),sha256:digest(bytes),entityType:'customers',entityId:customer.id};
}
async function temp(t) {
 const dir=await mkdtemp(path.join(tmpdir(),'prisma-fieldops-test-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}

test('fresh, durable reopen, and separate live/demo workspaces',async t=>{
 const root=await temp(t), a=new WorkspaceStore(root);
 assert.equal(await a.load('live'),null);
 const s=fixture();
 assert.deepEqual(await a.save('live',s,0),{revision:1});
 assert.equal(await a.load('demo'),null);
 await a.save('demo',fixture('Demo'),0);
 const b=new WorkspaceStore(root);
 assert.deepEqual(await b.load('live'),{revision:1,state:s});
 assert.equal((await b.load('demo')).state.settings.company,'Demo');
 await assert.rejects(b.load('not-a-workspace'),/Invalid workspace/);
});
test('stale and concurrent writes rejected without overwriting committed file',async t=>{
 const root=await temp(t), store=new WorkspaceStore(root);
 await store.save('live',fixture(),0);
 const a=fixture('First wins',2), b=fixture('Second',2);
 const outcomes=await Promise.allSettled([store.save('live',a,1),store.save('live',b,1)]);
 assert.deepEqual(outcomes.map(x=>x.status),['fulfilled','rejected']);
 assert.equal((await store.load('live')).state.settings.company,'First wins');
 await assert.rejects(store.save('live',fixture('Invalid revision',4),2),/next workspace revision/);
});
test('bad schemas, duplicates, malformed IDs, orphan records, and unsafe keys rejected',()=>{
 assert.throws(()=>encodeState({...fixture(),schema:3}),/schema/);
 assert.throws(()=>encodeState({...fixture(),customers:[customer,customer]}),/duplicate/);
 assert.throws(()=>encodeState({...fixture(),customers:[{id:'c\0'}]}),/identifier/);
 assert.throws(()=>encodeState({...fixture(),jobs:[{id:'j-1',customerId:'missing'}]}),/related record/);
 assert.throws(()=>encodeState({...fixture(),customers:[JSON.parse('{"id":"c","__proto__":true}')]}),/unsafe/i);
 assert.throws(()=>encodeState({...fixture(),costs:[{id:'z',value:Infinity}]}),/number/);
 assert.throws(()=>encodeState({...fixture(),settings:{...fixture().settings,zone:'not/a/zone'}}),/zone/);
 assert.throws(()=>decodeState(Buffer.from([0xc3,0x28])),/rejected/);
});
test('valid attachment and SHA; invalid format/hash/owner/path/oversize are blocked',()=>{
 const a=image(), s={...fixture(),customers:[{...customer,attachmentIds:[a.id]}],attachments:[a]};
 assert.deepEqual(decodeState(encodeState(s)),s);
 for(const overrides of [{sha256:'f'.repeat(64)},{name:'../bad.png'},{name:'CON.png'},{name:'bad.svg'},{entityId:'other'},{size:MAX_ATTACHMENT+1},{mime:'text/html'}, {bytes:a.bytes.replace(/.$/,'a')}]) {
  assert.throws(()=>encodeState({...s,attachments:[{...a,...overrides}]}));
 }
});
test('plain and authenticated backup round-trip attachments and distinguish source mode',async t=>{
 const root=await temp(t), store=new WorkspaceStore(root);
 const a=image(1_100_000), initial={...fixture(),customers:[{...customer,attachmentIds:[a.id]}],attachments:[a]};
 await store.save('live',initial,0);
 const p=await store.backup('live'), enc=await store.backup('live','Nåivé password 🔒 with spaces');
 assert.equal((await unpack(p)).encrypted,false);
 const result=await unpack(enc,'Nåivé password 🔒 with spaces');
 assert.equal(result.encrypted,true);
 assert.equal(result.state.attachments[0].sha256,a.sha256);
 assert.equal(result.state.attachments[0].bytes,a.bytes);
 await assert.rejects(unpack(enc),/password/);
 await assert.rejects(unpack(enc,'wrong passphrase'),/Incorrect/);
 await assert.rejects(store.preview('demo',enc,'Nåivé password 🔒 with spaces'),/original workspace type/);
 await assert.rejects(unpack(await pack(encodeState(initial),'x'.repeat(1024)), 'x'.repeat(1025)),/1,024/);
});
test('modified, truncated, extended, wrong-product, or mode-flipped backup rejected',async()=>{
 const clear=encodeState(fixture());
 for(const password of [undefined,'fixture passphrase']) {
  const packed=await pack(clear,password);
  for(const modified of [packed.subarray(0,-4),Buffer.concat([packed,Buffer.from([0])]),Buffer.from(packed),Buffer.from(packed)]) {
   if(modified.length===packed.length) modified[MAGIC.length+1] ^= 1;
   await assert.rejects(unpack(modified,password));
  }
  const forged=Buffer.from(packed); forged[forged.length-1]^=5;
  await assert.rejects(unpack(forged,password));
 }
 await assert.rejects(unpack(Buffer.from('Billable backup, not FieldOps')));
});
test('backup preview does not mutate; restore is bound to fresh token and destination revision',async t=>{
 const root=await temp(t), store=new WorkspaceStore(root);
 await store.save('live',fixture('First'),0);
 const backup=await store.backup('live');
 await store.save('live',fixture('Second',2),1);
 const {token,summary}=await store.preview('live',backup);
 assert.equal(summary.company,'First');
 assert.equal(summary.sourceRevision,1);
 assert.equal(summary.targetRevision,2);
 assert.equal((await store.load('live')).state.settings.company,'Second');
 await assert.rejects(store.restore('live','not-token',2),/preview/);
 await assert.rejects(store.restore('demo',token,0),/preview/);
 await assert.rejects(store.restore('live',token,1),/changed/);
 await store.save('live',fixture('Third',3),2);
 await assert.rejects(store.restore('live',token,3),/changed/);
 const fresh=await store.preview('live',backup);
 assert.equal((await store.restore('live',fresh.token,3)).revision,4);
 assert.equal((await store.load('live')).state.settings.company,'First');
 await assert.rejects(store.restore('live',fresh.token,4),/preview/);
});
test('write interrupted before rename leaves previous data; retry succeeds and stale stages purge safely',async t=>{
 const root=await temp(t);
 const fsStage=path.join(root,'live','workspace.json');
 const store=new WorkspaceStore(root);
 await store.save('live',fixture(),0);
 const original=await readFile(fsStage);
 const output=new WorkspaceStore(root,{writeStage:()=>{throw Object.assign(new Error('Simulated disk full before rename'),{code:'ENOSPC'});}});
 await assert.rejects(output.save('live',fixture('Not committed',2),1),{code:'ENOSPC'});
 assert.equal(digest(await readFile(fsStage)),digest(original));
 const backup=await store.backup('live');
 const preview=await output.preview('live',backup);
 await assert.rejects(output.restore('live',preview.token,1),{code:'ENOSPC'});
 assert.equal(digest(await readFile(fsStage)),digest(original));
 const orphan='.workspace.json.stage-3e646740-3290-495a-bf19-e49b15468094';
 await writeFile(path.join(root,'live',orphan),'interrupted');
 await writeFile(path.join(root,'live','keep.txt'),'unrelated');
 await output.purgeStages();
 assert.deepEqual((await readdir(path.join(root,'live'))).sort(),['keep.txt','workspace.json']);
 assert.deepEqual(await store.save('live',fixture('Retry',2),1),{revision:2});
});
test('bounded native file reads and staged writes do not follow selected symbolic links on Linux',async t=>{
 const root=await temp(t), source=path.join(root,'native.txt');
 await atomicWrite(source,Buffer.from('abc'));
 assert.deepEqual(await readBounded(source,3),Buffer.from('abc'));
 await assert.rejects(readBounded(source,2),/large/);
 if(process.platform!=='win32'){
  const linked=path.join(root,'linked.txt'); await symlink(source,linked);
  await assert.rejects(readBounded(linked,3),{code:'ELOOP'});
 }
});
test('packaged protocol serves exact bundled modules and rejects unknown origins, paths, and methods',async t=>{
 const root=await temp(t);
 await mkdir(path.join(root,'assets')); await mkdir(path.join(root,'src'));
 await writeFile(path.join(root,'index.html'),'<!doctype html><title>FieldOps</title>');
 await writeFile(path.join(root,'src','app.mjs'),'export const version="0.1.0"');
 const handler=await protocol.bundle(root);
 let result=await handler({url:protocol.HOME,method:'GET'});
 assert.equal(result.status,200);
 assert.match(result.headers.get('content-security-policy'),/connect-src 'none'/);
 assert.equal((await handler({url:protocol.HOME+'src/app.mjs',method:'GET'})).status,200);
 for(const url of ['https://example.com/','prisma-fieldops://unknown/','prisma-fieldops://app/desktop/main.cjs','prisma-fieldops://app/src/%2e%2e/workspace.json','prisma-fieldops://app/index.html?redirect=true'])
  assert.equal((await handler({url,method:'GET'})).status,404);
 assert.equal((await handler({url:protocol.HOME,method:'POST'})).status,405);
});
test('100,000 synthetic work orders with associations and 24 MiB attachments back up and restore intact',async t=>{
 const root=await temp(t), source=new WorkspaceStore(path.join(root,'a')), dest=new WorkspaceStore(path.join(root,'b'));
 const a=fixture();
 a.customers=[{...customer,attachmentIds:[]}];
 a.locations=[{id:'l-01',customerId:customer.id,address:'1 Example Way'}];
 a.jobs=Array.from({length:100_000},(_,i)=>({id:'job-'+i,title:'Repair call '+i,customerId:customer.id,locationId:'l-01',status:'completed',amountCents:12_000,estimatedCostCents:7_000,completedAt:'2026-12-11T17:45:00.000Z',category:'Repair'}));
 for(let n=0;n<6;n++) {
  const pic={...image(4*1024*1024),id:'photo-'+n};
  a.attachments.push(pic); a.customers[0].attachmentIds.push(pic.id);
 }
 const start=performance.now(); await source.save('live',a,0); const saved=performance.now();
 const packed=await source.backup('live','bench-fixture'); const backed=performance.now();
 const preview=await dest.preview('live',packed,'bench-fixture'); const previewed=performance.now();
 const restored=await dest.restore('live',preview.token,0); const finished=performance.now();
 assert.equal(preview.summary.jobs,100_000);
 assert.equal(restored.state.jobs[99_999].id,'job-99999');
 assert.deepEqual(restored.state.attachments,a.attachments);
 assert.equal(restored.state.jobs.reduce((sum,row)=>sum+row.amountCents,0),1_200_000_000);
 t.diagnostic(JSON.stringify({OS:process.platform,arch:process.arch,node:process.version,recordCount:100_000,attachmentMiB:24,archiveBytes:packed.length,saveMs:Math.round(saved-start),encryptBackupMs:Math.round(backed-saved),decryptPreviewMs:Math.round(previewed-backed),restoreMs:Math.round(finished-previewed),maxRssKiB:process.resourceUsage().maxRSS}));
});

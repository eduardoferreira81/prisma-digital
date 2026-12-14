import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {empty,apply} from '../src/engine.mjs';
import {seedDemo} from '../src/demo.mjs';
import {inventory,jobMetrics} from '../src/domain/finance.mjs';
import {purchaseProgress} from '../src/domain/procurement.mjs';
import {WorkspaceStore,encodeState,pack} from '../desktop/storage.cjs';
const at='2026-12-12T17:00:00.000Z';
function fixture(){
 let x=0,s=seedDemo(new Date(at));const initial=s;
 const ctx={id:()=> 'matrix-'+(++x),now:()=>at};
 const run=(name,d={})=>(s=apply(s,'purchase.'+name,d,ctx));
 const act=(name,d={})=>(s=apply(s,name,d,ctx));
 const sku=s.catalog.find(i=>i.sku==='RELAY-01').id, job=s.jobs.find(i=>i.status==='completed').id;
 const balance=(location='Main')=>inventory(s).find(i=>i.catalogId===sku&&i.storage===location)?.quantity;
 return {initial,sku,job,run,act,get:()=>s,balance};
}
function prep(){
 const f=fixture();f.run('activate');f.run('vendor',{name:'Fictional Valve Company'});
 const vendorId=f.get().vendors[0].id;
 f.run('order',{vendorId,reference:'PO-07',storage:'main',jobId:f.job,lines:[{catalogId:f.sku,quantity:10,unitCostCents:299}]});
 const p=f.get().purchaseOrders[0],d={orderId:p.id,lineId:p.lines[0].id,deliveryRef:'DEL-11',quantity:6,originKey:'post-1',unitCostCents:314};
 return {...f,p,d};
}
test('migration preserves movement identities, snapshots, balances by SKU/location, and job costs',()=>{
 const f=fixture(), a=f.initial, old=structuredClone(a), out=f.run('activate');
 assert.equal(out.schema,2);assert.equal(out.revision,a.revision+1);
 assert.deepEqual(a,old);assert.deepEqual(out.movements,a.movements);
 assert.deepEqual(inventory(out),inventory(a));assert.deepEqual(jobMetrics(out,f.job),jobMetrics(a,f.job));
 assert.throws(()=>f.run('activate'),/schema 1/);
});
test('partial receipt touches one existing stock ledger and never becomes a job cost',()=>{
 const f=prep();assert.equal(f.p.orderedCents,2990);
 assert.throws(()=>f.run('receive',f.d),/Issue locally/);
 f.run('issue',{orderId:f.p.id});
 const before=f.balance(), cost=jobMetrics(f.get(),f.job).knownCostCents, n=f.get().movements.length;
 f.run('receive',f.d);
 assert.equal(f.get().movements.length,n+1);assert.equal(f.balance(),before+6);
 assert.equal(purchaseProgress(f.get(),f.p)[0].remaining,4);
 assert.equal(jobMetrics(f.get(),f.job).knownCostCents,cost);
 assert.equal(f.get().movements.at(-1).procurement.amountCents,1884);
 f.run('receive',{...f.d,quantity:4,originKey:'finish',deliveryRef:'DEL-12',unitCostCents:undefined});
 assert.equal(f.get().movements.at(-1).procurement.costBasis,'ordered');
 assert.equal(f.balance(),before+10);
});
test('duplicate and excessive receipts roll back; return retains original cost and cannot double-post',()=>{
 const f=prep();f.run('issue',{orderId:f.p.id});f.run('receive',f.d);const before=f.get();
 assert.throws(()=>f.run('receive',{...f.d,quantity:1,originKey:'new',deliveryRef:' del-11 '}),/already recorded/);
 assert.throws(()=>f.run('receive',{...f.d,quantity:1,deliveryRef:'new'}),/Duplicate/);
 assert.throws(()=>f.run('receive',{...f.d,quantity:5}),/exceeds/);
 assert.deepEqual(f.get(),before);
 const id=f.get().movements.at(-1).id;
 const d={receiptId:id,quantity:2,note:'Damaged in transit',returnRef:'RMA-1',originKey:'return1'};
 f.run('return',d);assert.equal(purchaseProgress(f.get(),f.p)[0].remaining,6);
 assert.equal(f.get().movements.at(-1).procurement.amountCents,628);
 assert.throws(()=>f.run('return',{...d,originKey:'try-2'}),/already recorded/);
 assert.throws(()=>f.run('return',{...d,quantity:5,originKey:'try-3',returnRef:'RMA-2'}),/exceeds/);
 assert.equal(f.balance(),94);
});
test('consumption is the one cost source, expense fallback cannot repost its reference',()=>{
 const f=prep(), b=f.balance(), m=jobMetrics(f.get(),f.job).knownCostCents;
 const d={catalogId:f.sku,jobId:f.job,storage:'Main',quantity:2,unitCostCents:314,originKey:'use-1',reference:'USE-1'};
 f.run('consume',d);
 assert.equal(f.balance(),b-2);assert.equal(jobMetrics(f.get(),f.job).knownCostCents,m+628);
 assert.throws(()=>f.run('consume',{...d,reference:'USE-2'}),/Duplicate/);
 assert.throws(()=>f.act('cost.add',{jobId:f.job,kind:'material',amountCents:628,reference:' use-1 '}),/already recorded/);
 assert.throws(()=>f.run('consume',{...d,quantity:b,originKey:'other',reference:'USE-3'}),/negative/);
 assert.equal(f.balance(),b-2);
});
test('independent sites stay separate and existing SKU movements remain intact',()=>{
 const f=fixture();f.run('activate');f.run('vendor',{name:'Fictional Supplier'});
 const vendorId=f.get().vendors[0].id;
 f.run('order',{vendorId,reference:'PO-L',storage:'Truck 1',lines:[{catalogId:f.sku,quantity:5,unitCostCents:55}]});
 const p=f.get().purchaseOrders[0];f.run('issue',{orderId:p.id});
 f.run('receive',{orderId:p.id,lineId:p.lines[0].id,quantity:2,deliveryRef:'1A',originKey:'loc-1'});
 assert.equal(f.balance(),90);assert.equal(f.balance('Truck 1'),2);
});
test('storage rejects forged order links, altered cents, and duplicate procurement origins',()=>{
 const f=prep();f.run('issue',{orderId:f.p.id});f.run('receive',f.d);
 const altered=structuredClone(f.get());altered.movements.at(-1).procurement.amountCents++;
 assert.throws(()=>encodeState(altered),/receipt link.*cost/);
 const dangling=structuredClone(f.get());dangling.movements.at(-1).procurement.orderId='missing';
 assert.throws(()=>encodeState(dangling),/receipt link/);
 const dup=structuredClone(f.get());const m=structuredClone(dup.movements.at(-1));m.id='dupe-row';dup.movements.push(m);
 assert.throws(()=>encodeState(dup),/Duplicate or invalid procurement/);
});
test('legacy archive restores with exact historical data, activated store roundtrips protected backups and rejects a downgrade',async t=>{
 const root=await mkdtemp(join(tmpdir(),'fo-proc-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const f=fixture(), old={...f.initial,revision:1};const ctx={id:()=> 'activation-test',now:()=>at};
 const store=new WorkspaceStore(root);await store.save('live',old,0);
 const legacy=await store.backup('live');const s=apply(old,'purchase.activate',{},ctx);await store.save('live',s,1);
 assert.equal((await store.load('live')).state.schema,2);
 const current=await store.backup('live','fictional secret');
 await assert.rejects(()=>store.preview('live',current,'wrong'),/Incorrect password/);
 const p=await store.preview('live',current,'fictional secret');assert.equal(p.summary.originalSchema,2);
 assert.equal((await store.load('live')).revision,2);
 await store.restore('live',p.token,2);
 const l=await store.preview('live',legacy);assert.equal(l.summary.originalSchema,1);assert.equal(l.summary.schema,2);
 const after=await store.restore('live',l.token,3);
 assert.deepEqual(inventory(after.state),inventory(old));assert.deepEqual(after.state.movements,old.movements);
 await assert.rejects(()=>store.save('live',{...old,revision:5},4),/downgraded/);
});
test('failed disk publication and invalid authenticated snapshot preserve the previous revision',async t=>{
 const root=await mkdtemp(join(tmpdir(),'fo-proc-'));t.after(()=>rm(root,{recursive:true,force:true}));
 let interrupt=false;const store=new WorkspaceStore(root,{writeStage:()=>{if(interrupt)throw Error('synthetic failure');}});
 const f=prep();f.run('issue',{orderId:f.p.id});const before={...f.get(),revision:1};
 await store.save('live',before,0);const fn=join(root,'live','workspace.json'), raw=await readFile(fn);
 f.run('receive',f.d);interrupt=true;
 await assert.rejects(()=>store.save('live',{...f.get(),revision:2},1),/synthetic failure/);
 assert.deepEqual(await readFile(fn),raw);
 const bad=structuredClone(f.get());bad.movements.at(-1).procurement.orderId='missing';
 const packed=await pack(Buffer.from(JSON.stringify(bad)),'test-credential');
 await assert.rejects(()=>store.preview('live',packed,'test-credential'),/receipt link/);
 assert.deepEqual(await readFile(fn),raw);
 interrupt=false;await store.save('live',{...f.get(),revision:2},1);
 const edited=structuredClone((await store.load('live')).state);edited.revision=3;edited.movements[0].note='changed';
 await assert.rejects(()=>store.save('live',edited,2),/cannot be edited or removed/);
});

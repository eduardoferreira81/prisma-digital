import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {seedDemo} from '../src/demo.mjs';import {apply} from '../src/engine.mjs';import {jobMetrics} from '../src/domain/finance.mjs';
import {scanStockControls,onOrderByLocation} from '../src/domain/stock-control.mjs';
import {WorkspaceStore,encodeState} from '../desktop/storage.cjs';
const at='2026-12-12T17:00:00.000Z';
function fixture(){let s=seedDemo(new Date(at)),i=0;const ctx={now:()=>at,id:()=> 'stock-qa-'+(++i)};const cmd=(type,data={})=>s=apply(s,type,data,ctx);cmd('purchase.activate');
 const catalogId=s.catalog.find(x=>x.sku==='RELAY-01').id,jobId=s.jobs.find(x=>x.status==='completed').id,storage='Main';
 const inv=(type,originKey,d={})=>cmd('inventory.'+type,{catalogId,jobId,storage,originKey,...d});
 return {s:()=>s,cmd,inv,catalogId,jobId,balances:(label=storage)=>scanStockControls(s).at(catalogId,label),reserve:(qty=10)=>{inv('reserve','RES-01',{quantity:qty});return s.movements.at(-1).id;}};
}
test('transfers conserve totals across Main and vehicle and never post job cost',()=>{
 const f=fixture(),cost=jobMetrics(f.s(),f.jobId).knownCostCents;
 f.inv('transfer','trans1',{to:'Truck 1',quantity:8,note:'Stage for service'});
 assert.deepEqual(f.balances(),{physical:82,held:0,available:82});assert.equal(f.balances('truck 1').physical,8);
 assert.equal(jobMetrics(f.s(),f.jobId).knownCostCents,cost);
 assert.throws(()=>f.inv('transfer','trans1',{to:'Truck 1',quantity:8,note:'Replay'}),/already recorded/);
 assert.throws(()=>f.inv('transfer','diff',{to:' main ',quantity:1,note:'Same location'}),/different/);
});
test('reservations reduce availability not stock; normal moves cannot bypass reservation protections',()=>{
 const f=fixture();f.reserve(89);
 assert.deepEqual(f.balances(),{physical:90,held:89,available:1});
 const before=f.s();
 assert.throws(()=>f.inv('transfer','short',{to:'Truck 1',quantity:2,note:'Stage'}),/unreserved/);
 assert.throws(()=>f.cmd('stock.move',{kind:'consume',catalogId:f.catalogId,storage:'Main',jobId:f.jobId,quantity:2,unitCostCents:123,reference:'OTHER'}),/unreserved/);
 assert.deepEqual(f.s(),before);
});
test('one reserved consumption reduces physical and held and posts exact cost once',()=>{
 const f=fixture(),id=f.reserve(),old=jobMetrics(f.s(),f.jobId).knownCostCents;
 const d={reservationId:id,quantity:2,unitCostCents:314,reference:'JOB-RES-01'};
 f.inv('consume-reserved','used',d);
 assert.deepEqual(f.balances(),{physical:88,held:8,available:80});
 assert.equal(jobMetrics(f.s(),f.jobId).knownCostCents,old+628);
 assert.throws(()=>f.inv('consume-reserved','used',d),/already recorded/);
 assert.throws(()=>f.cmd('cost.add',{jobId:f.jobId,kind:'material',amountCents:628,reference:'JOB-RES-01'}),/already recorded/);
 f.inv('release','rel1',{reservationId:id,quantity:4,note:'Service scope reduced'});
 assert.deepEqual(f.balances(),{physical:88,held:4,available:84});
 assert.throws(()=>f.inv('release','rel2',{reservationId:id,quantity:5,note:'Too much'}),/reservation balance/);
});
test('count compares displayed physical baseline, preserves reserve and records zero variance',()=>{
 const f=fixture();f.reserve(80);
 const before=f.s();
 assert.throws(()=>f.inv('count','stale',{expectedOnHand:89,counted:89,note:'Count'}),/changed/);
 assert.throws(()=>f.inv('count','below',{expectedOnHand:90,counted:79,note:'Count'}),/reserved/);
 assert.deepEqual(f.s(),before);
 f.inv('count','audit',{expectedOnHand:90,counted:90,note:'No discrepancy'});
 assert.equal(f.s().movements.at(-1).quantity,0);
 f.inv('count','ok',{expectedOnHand:90,counted:88,note:'Two fewer available in the bin'});
 assert.deepEqual(f.balances(),{physical:88,held:80,available:8});
});
test('purchase balance includes only issued unreceived quantity at matching stock location',()=>{
 const f=fixture();f.cmd('purchase.vendor',{name:'QA Supply'});
 f.cmd('purchase.order',{vendorId:f.s().vendors.at(-1).id,reference:'PO-Stock',storage:'main',lines:[{catalogId:f.catalogId,quantity:10,unitCostCents:299}]});
 const po=f.s().purchaseOrders.at(-1);
 assert.equal(onOrderByLocation(f.s())(f.catalogId,'Main'),0);
 f.cmd('purchase.issue',{orderId:po.id});
 f.cmd('purchase.receive',{orderId:po.id,lineId:po.lines[0].id,quantity:6,originKey:'rec',deliveryRef:'DOCK'});
 assert.equal(onOrderByLocation(f.s())(f.catalogId,'MAIN'),4);assert.equal(onOrderByLocation(f.s())(f.catalogId,'Truck 1'),0);
});
test('tampered snapshots reject incomplete transfer and forged reservation consumption',()=>{
 const f=fixture(),r=f.reserve();f.inv('transfer','t1',{to:'Van QA',quantity:3,note:'Bundle'});
 const incomplete=structuredClone(f.s());incomplete.movements.pop();
 assert.throws(()=>encodeState(incomplete),/incomplete/);
 f.inv('consume-reserved','use',{reservationId:r,quantity:2,unitCostCents:100,reference:'Original'});
 const broken=structuredClone(f.s());broken.movements.at(-1).procurement.reservationId='missing';
 assert.throws(()=>encodeState(broken),/Reservation link/);
});
test('entire transfer is durable across protected backup and failed write keeps both locations unchanged',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'fo-stock-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const f=fixture(),b={...f.s(),revision:1};let fail=false;
 const store=new WorkspaceStore(dir,{writeStage:()=>{if(fail)throw Error('Interrupted write');}});
 await store.save('live',b,0);f.inv('transfer','t1',{to:'Van QA',quantity:3,note:'Deployment'});fail=true;
 await assert.rejects(()=>store.save('live',{...f.s(),revision:2},1),/Interrupted/);
 assert.equal(scanStockControls((await store.load('live')).state).at(f.catalogId,'Van QA').physical,0);
 fail=false;await store.save('live',{...f.s(),revision:2},1);
 const bytes=await store.backup('live','test-only');const p=await store.preview('live',bytes,'test-only');const restored=await store.restore('live',p.token,2);
 assert.equal(scanStockControls(restored.state).at(f.catalogId,'Van QA').physical,3);assert.equal(scanStockControls(restored.state).at(f.catalogId,'Main').physical,87);
});
test('a supplier return cannot spend a job reservation',()=>{
 const f=fixture();f.cmd('purchase.vendor',{name:'QA Supply'});
 f.cmd('purchase.order',{vendorId:f.s().vendors.at(-1).id,reference:'PO-RES',storage:'Main',lines:[{catalogId:f.catalogId,quantity:1,unitCostCents:299}]});
 const po=f.s().purchaseOrders.at(-1);f.cmd('purchase.issue',{orderId:po.id});
 f.cmd('purchase.receive',{orderId:po.id,lineId:po.lines[0].id,quantity:1,originKey:'received-1',deliveryRef:'DOCK-1'});const receiptId=f.s().movements.at(-1).id;
 f.reserve(91);const before=f.s();
 assert.throws(()=>f.cmd('purchase.return',{receiptId,quantity:1,originKey:'rma-1',returnRef:'RMA-1',note:'Supplier approved'}),/unreserved/);
 assert.deepEqual(f.s(),before);
});

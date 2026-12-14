import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { empty, apply } from '../src/engine.mjs';
import { assuranceRegister, validateAssurance } from '../src/domain/service-assurance-020.mjs';
import storeModule from '../desktop/storage.cjs';

const timestamp='2026-05-01T15:00:00.000Z';
function seed(){
 let id=0; const ctx={id:()=>String(++id),now:()=>timestamp};
 let s=empty();
 const commit=(type,data)=>{s=apply(s,type,data,ctx);return s;};
 const record=(type,data,key)=>commit(type,data)[key].at(-1).id;
 const customerId=record('customer.add',{name:'Example customer'},'customers');
 const locationId=record('location.add',{customerId,name:'Turbine room',address:'100 Example Street'},'locations');
 const assetId=record('asset.add',{customerId,locationId,name:'Cooling unit'},'assets');
 const planId=record('plan.add',{assetId,startDate:'2026-05-10',interval:10,unit:'days',title:'Cooling service',amountCents:12000},'plans');
 const order=(title='Original service')=>{
  const jobId=record('job.add',{customerId,locationId,assetId,title,amountCents:20000},'jobs');
  commit('job.transition',{jobId,status:'in_progress'});
  commit('job.complete',{jobId,actualMinutes:65});
  return jobId;
 };
 return {state:()=>s,commit,record,planId,order};
}
const term={start:'2026-05-01',end:'2026-05-25',services:'Clean cooling filters',conditions:'Exclude replacement equipment',maxOrders:2};

test('Agreement blocks an out-of-term occurrence and preserves original cursor and entire workspace',()=>{
 const f=seed(), id=f.record('assurance.add-agreement',{...term,planId:f.planId,title:'Spring agreement'},'history');
 assert.ok(id);
 assert.equal(assuranceRegister(f.state(),'2026-05-01').agreements[0].status,'expiring');
 const saved=f.state();
 assert.throws(()=>f.commit('plan.generate',{id:f.planId,through:'2026-05-30'}),/outside the recorded agreement/);
 assert.deepEqual(f.state(),saved);
 assert.equal(f.state().plans[0].cursor,0);
 f.commit('plan.generate',{id:f.planId,through:'2026-05-20'});
 f.commit('plan.generate',{id:f.planId,through:'2026-05-20'});
 assert.equal(f.state().jobs.length,2);
 assert.equal(assuranceRegister(f.state(),'2026-05-20').agreements[0].pending,2);
});
test('Agreement order limit rejects an entire batch; consecutive renewals preserve immutable prior terms',()=>{
 const f=seed(); f.commit('assurance.add-agreement',{...term,planId:f.planId,title:'Cooling plan',maxOrders:1});
 const id=f.state().serviceAssurance.agreements[0].id;
 const initial=structuredClone(f.state().serviceAssurance.agreements[0].terms[0]);
 let before=f.state();
 assert.throws(()=>f.commit('plan.generate',{id:f.planId,through:'2026-05-20'}),/agreement order limit/);
 assert.deepEqual(f.state(),before);
 assert.throws(()=>f.commit('assurance.renew',{...term,id,start:'2026-05-27',end:'2026-07-01'}),/day after/);
 assert.throws(()=>f.commit('assurance.renew',{...term,id,start:'2026-05-24',end:'2026-07-01'}),/day after/);
 f.commit('assurance.renew',{...term,id,start:'2026-05-26',end:'2026-07-01',services:'Check coolant level'});
 assert.deepEqual(f.state().serviceAssurance.agreements[0].terms[0],initial);
 assert.equal(assuranceRegister(f.state(),'2026-06-01').agreements[0].term.services,'Check coolant level');
});
test('Explicit warranty links its original service; returning creates a separate auditable cost track',()=>{
 const f=seed(), source=f.order(), elsewhere=f.order('Different service');
 f.commit('assurance.add-warranty',{jobId:source,reference:'QA 01',start:'2026-05-01',end:'2026-05-31',scope:'Recorded supplier terms'});
 const warrantyId=f.state().serviceAssurance.warranties[0].id, d={warrantyId,reference:'RETURN 01',title:'Return visit',reportedOn:'2026-06-01',reason:'Follow up after fault',amountCents:0};
 assert.throws(()=>f.commit('assurance.return',{...d,originalJobId:elsewhere}),/different work order/);
 f.commit('assurance.return',{...d,originalJobId:source});
 assert.throws(()=>f.commit('assurance.return',{...d,reference:'return    01',originalJobId:source}),/already exists/);
 const ret=f.state().serviceAssurance.returns[0].jobId;
 assert.equal(f.state().costs.length,0);
 assert.equal(f.state().invoices.length,0);
 f.commit('job.transition',{jobId:ret,status:'in_progress'});
 f.commit('cost.add',{jobId:ret,kind:'travel',amountCents:3500,reference:'RET-COST-1'});
 f.commit('job.complete',{jobId:ret,actualMinutes:30});
 const view=()=>assuranceRegister(f.state(),'2026-06-01');
 assert.equal(view().returns[0].metrics.knownCostCents,3500);
 assert.equal(view().returns[0].metrics.actualCostCents,null);
 f.commit('cost.complete',{jobId:ret,note:'Costs reviewed'});
 assert.equal(view().returns[0].metrics.grossResultCents,-3500);
 assert.equal(view().warranties[0].status,'expired');
 assert.equal(f.state().costs.filter(c=>c.jobId===source).length,0);
});
test('Valid assurance records survive protected backup; forged work-order ownership is rejected',async()=>{
 const {WorkspaceStore, validateState}=storeModule;
 const f=seed(), jobId=f.order();
 f.commit('assurance.add-agreement',{...term,planId:f.planId,title:'Cooling plan'});
 f.commit('assurance.add-warranty',{jobId,reference:'QA backup',start:'2026-05-01',end:'2026-09-01',scope:'Local notes'});
 f.commit('assurance.return',{originalJobId:jobId,reference:'RET-B',title:'Rework',reportedOn:'2026-06-01',reason:'Follow up'});
 const original={...f.state(),revision:1};
 assert.doesNotThrow(()=>validateAssurance(original));
 const invalid=structuredClone(original);
 invalid.serviceAssurance.returns[0].originalJobId='missing';
 assert.throws(()=>validateState(invalid),/Invalid original/);
 const root=await mkdtemp(join(tmpdir(),'fo-assure-'));
 try{
  const store=new WorkspaceStore(join(root,'a')), other=new WorkspaceStore(join(root,'b'));
  await store.save('live',original,0);
  const bytes=await store.backup('live','fieldops qa only');
  const preview=await other.preview('live',bytes,'fieldops qa only');
  await other.restore('live',preview.token,0);
  assert.deepEqual((await other.load('live')).state,original);
 }finally{await rm(root,{recursive:true,force:true});}
});

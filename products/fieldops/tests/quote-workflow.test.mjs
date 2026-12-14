import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {empty,apply} from '../src/engine.mjs';
import {scenarioPrice,validateQuoteManifest} from '../src/domain/work.mjs';
import storage from '../desktop/storage.cjs';

const item=(description,quantity,unitPriceCents,unitCostCents)=>({description,quantity,unitPriceCents,unitCostCents});
const options=[{label:'Repair',line:item('Seal',1,23000,12000)},{label:'Replace',line:item('Pump',1.5,36001,23000)}];
const extras=[item('Transfer',1,12000,3000)];
const selection={options:['option-1'],extras:['extra-0']};
function setup(){
 let s=empty();const act=(x,d)=>s=apply(s,x,d),current=()=>s.estimates[0];
 act('customer.add',{name:'Test'});
 act('location.add',{name:'Service site',address:'11 Test Street',customerId:s.customers[0].id});
 act('estimate.add',{title:'Water pump',customerId:s.customers[0].id,locationId:s.locations[0].id,
  lines:[item('Diagnosis',1,20000,5000)],taxBps:500,discountCents:1000,contingencyCents:500});
 const cmd=(x,d={})=>act(x,{estimateId:current().id,version:current().version,...d});
 const config=(d={})=>cmd('estimate.options',{options,extras,reason:'Customer asked about alternatives',...d});
 return {cmd,config,current,state:()=>s};
}
test('Selected fractional line, opt-in add-on, tax, discount and costs reconcile before conversion',()=>{
 const {cmd,config,current,state}=setup();config();
 const preview=scenarioPrice(current().quote,selection,current());
 assert.equal(preview.subtotalCents,86002);
 assert.equal(preview.amountCents,85502);assert.equal(preview.taxCents,4275);
 assert.equal(preview.totalCents,89777);assert.equal(preview.estimatedCostCents,42500);
 assert.equal(preview.estimatedResultCents,43002);
 cmd('estimate.accept-options',{selection});assert.equal(current().totalCents,89777);
 cmd('estimate.convert');validateQuoteManifest(state());
 const [job]=state().jobs;assert.deepEqual(job.estimateLines.map(r=>r.description),['Diagnosis','Transfer','Pump']);
 assert.equal(job.amountCents,85502);assert.equal(job.estimatedCostCents,42500);
 assert.throws(()=>cmd('estimate.convert'),/not already/);assert.equal(state().jobs.length,1);
});
test('No default acceptance, duplicate choice, malformed selection or stale version can change a quote',()=>{
 const {cmd,config,current}=setup();config();const initial=structuredClone(current());
 for(const d of [{},{selection:{options:[],extras:[]}},{selection:{options:['option-0','option-1'],extras:[]}},{selection,version:1}]){
  assert.throws(()=>cmd('estimate.accept-options',d));
  assert.deepEqual(current(),initial);
 }
 assert.throws(()=>cmd('estimate.accept'));assert.throws(()=>cmd('estimate.convert'));
});
test('Revising after acceptance preserves accepted price, version, costs and selected lines, and resets acceptance',()=>{
 const {cmd,config,current,state}=setup();config();cmd('estimate.accept-options',{selection});
 const original=structuredClone(current());config({options:[options[0],{label:'Replace',line:item('Pump',1,70000,null)}]});
 assert.equal(current().status,'draft');assert.equal(current().quoteSelection,null);
 const {revisions,...old}=original;assert.deepEqual(current().revisions.at(-1).snapshot,old);
 cmd('estimate.accept-options',{selection});assert.equal(current().estimatedCostCents,null);
 assert.equal(current().margin,null);validateQuoteManifest(state());
});
test('Protected backup restores historical and converted quote, rejecting forged amounts and a second linked job',async()=>{
 const {cmd,config,state}=setup();config();cmd('estimate.accept-options',{selection});cmd('estimate.convert');
 const before=state(), dir=await mkdtemp(join(tmpdir(),'fieldops-quotes-'));
 try {
  const a=new storage.WorkspaceStore(join(dir,'a')),b=new storage.WorkspaceStore(join(dir,'b'));
  await a.save('live',{...before,revision:1},0);
  const bytes=await a.backup('live','quote QA password');
  await assert.rejects(b.preview('live',bytes,'incorrect'));
  const p=await b.preview('live',bytes,'quote QA password');
  await b.restore('live',p.token,0);
  assert.deepEqual((await b.load('live')).state,{...before,revision:1});
  for(const mutate of [
   q=>q.estimates[0].totalCents++,
   q=>q.estimates[0].quote.choices[1].lines[0].entry.costCents++,
   q=>q.estimates[0].quoteSelection.options.push('option-0'),
   q=>q.jobs.push({...q.jobs[0],id:'duplicate-conversion'}),
   q=>q.jobs[0].estimateLines.pop(),
   q=>q.jobs[0].amountCents++
  ]) {
   const copy=structuredClone(before);mutate(copy);
   const damaged=await storage.pack(Buffer.from(JSON.stringify(copy)),'','live');
   await assert.rejects(b.preview('live',damaged,''),/reconcile|historical|alternative|match/i);
   assert.deepEqual((await b.load('live')).state,{...before,revision:1});
  }
 } finally{await rm(dir,{recursive:true,force:true});}
});

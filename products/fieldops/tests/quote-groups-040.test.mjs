import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedDemo} from '../src/demo.mjs';
import {apply,validateBasic} from '../src/engine.mjs';
import {quoteCombinations,scenarioPrice} from '../src/domain/work.mjs';
const line=(description,p,c)=>({description,quantity:1,unitPriceCents:p,unitCostCents:c});
function setup(){
 let s=seedDemo(new Date('2026-12-12T17:00:00Z'));
 const groups=[{label:'Pump',options:[{label:'Repair',lines:[line('Repair item',10000,5000)]},{label:'Replace',lines:[line('Replacement item',30000,14000)]}]},{label:'Controls',options:[{label:'Manual',lines:[line('Manual control',5000,2000)]},{label:'Digital',lines:[line('Digital control',20000,7000)]}]}];
 const extras=[line('Insulation extra',10000,3500)];
 const run=(t,p)=>s=apply(s,'estimate.'+t,p);
 run('add',{customerId:s.customers[0].id,locationId:s.locations[0].id,title:'Grouped estimate',lines:[line('Base scope',100000,40000)],discountCents:5000,contingencyCents:2500,taxBps:800});
 const get=()=>s.estimates.at(-1);
 const call=(t,p={})=>run(t,{estimateId:get().id,version:get().version,...p});
 return {get,call,groups,extras,state:()=>s};
}
test('four group combinations times independent extra match 8 independent expected ledgers',()=>{
 const {get,call,groups,extras,state}=setup();
 call('options',{groups,extras,reason:'Offer pump and control choices'});
 const r=get(),before=structuredClone(r);
 const expected=[
   [112500,9000,121500,47000],[122500,9800,132300,50500],
   [127500,10200,137700,52000],[137500,11000,148500,55500],
   [132500,10600,143100,56000],[142500,11400,153900,59500],
   [147500,11800,159300,61000],[157500,12600,170100,64500]
 ];
 const out=[];
 for(const cs of quoteCombinations(r.quote))for(const x of [[],['extra-0']]){
  const p=scenarioPrice(r.quote,{options:cs.map(o=>o.id),extras:x},r);
  out.push([p.amountCents,p.taxCents,p.totalCents,p.estimatedCostCents]);
  assert.equal(p.margin,(p.amountCents-p.estimatedCostCents)/p.amountCents);
 }
 assert.deepEqual(out,expected);assert.deepEqual(r,before);
 const selected=['g0-option-1','g1-option-0'];
 for(const options of [[],[selected[0]],['g0-option-0',selected[0]],['g1-option-0','g1-option-0'],[...selected,'unknown']])
  assert.throws(()=>scenarioPrice(r.quote,{options,extras:[]},r));
 assert.throws(()=>scenarioPrice(r.quote,{options:selected,extras:['extra-0','extra-0']},r));
 call('accept-options',{selection:{options:selected,extras:['extra-0']}});
 call('convert');
 const job=state().jobs.at(-1);
 assert.deepEqual(job.estimateLines.map(l=>l.description),['Base scope','Insulation extra','Replacement item','Manual control']);
 assert.equal(job.estimatedCostCents,59500);
 assert.throws(()=>call('convert'));
 validateBasic(state());
});
test('unknown cost propagates only in chosen combination and V1 acceptance survives grouped revision',()=>{
 const {get,call,groups,extras,state}=setup();
 call('options',{options:groups[0].options,extras,reason:'Legacy'});
 call('accept-options',{selection:{options:['option-0'],extras:[]}});
 const old=structuredClone(get());
 groups[1].options[1].lines[0].unitCostCents=null;
 call('options',{groups,extras,reason:'Offer independent controls'});
 const r=get(),snap=r.revisions.at(-1).snapshot;
 assert.equal(snap.quote.format,1);assert.deepEqual(snap.quote,old.quote);
 assert.equal(snap.amountCents,old.amountCents);
 assert.equal(scenarioPrice(r.quote,{options:['g0-option-0','g1-option-1'],extras:[]},r).margin,null);
 assert.notEqual(scenarioPrice(r.quote,{options:['g0-option-0','g1-option-0'],extras:[]},r).margin,null);
 assert.throws(()=>call('options',{groups:[...groups,groups[0]],reason:'Duplicate groups'}),/unique|duplicate/i);
 validateBasic(state());
});

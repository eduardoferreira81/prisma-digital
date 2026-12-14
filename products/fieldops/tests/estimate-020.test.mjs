import test from 'node:test';
import assert from 'node:assert/strict';
import {seedDemo} from '../src/demo.mjs';
import {apply,validateBasic} from '../src/engine.mjs';
import {scenarioPrice} from '../src/domain/work.mjs';
function seed(){
 let s=seedDemo(new Date('2026-12-12T17:00:00Z'));
 const customerId=s.customers[0].id,locationId=s.locations[0].id;
 const line=(i=1)=>({description:'Component '+i,quantity:'1.125',unitPriceCents:1100,unitCostCents:400});
 const run=(type,payload)=>s=apply(s,type,payload);
 const add=(rows=[])=>{run('estimate.add',{customerId,locationId,title:'Fixture',lines:rows});return s.estimates.at(-1);};
 const call=(type,r,d={})=>run('estimate.'+type,{estimateId:r.id,version:r.version,...d});
 return {run,add,line,call,get:()=>s};
}
test('Large draft accepts 175 lines, snapshots as a reusable package, and applies without repricing',()=>{
 const {add,line,call,get}=seed();
 const a=add(Array.from({length:175},(_,i)=>line(i)));
 call('save-package',a,{name:'Large package'});
 assert.throws(()=>call('save-package',a,{name:'large package'}),/already/);
 const b=add([line(900)]);
 call('apply-package',b,{packageId:get().settings.estimatePackages[0].id});
 const r=get().estimates.at(-1);
 assert.equal(r.lines.length,176);
 assert.equal(r.totalCents,176*1238);assert.equal(r.estimatedCostCents,176*450);
 assert.equal(r.revisions.at(-1).snapshot.lines.length,1);
 assert.throws(()=>call('apply-package',b,{packageId:get().settings.estimatePackages[0].id}),/current standard/);
 validateBasic(get());
});
test('Six multiline alternatives coexist with independent add-ons; only the selected scenario enters the job',()=>{
 const {add,line,call,get}=seed(),start=add([line(999)]);
 const options=Array.from({length:6},(_,i)=>({label:'Option '+i,lines:[line(i*10),line(i*10+1)]}));
 call('options',start,{options,extras:[line(700),line(701),line(702)],reason:'Original alternatives'});
 const r=get().estimates.at(-1),selection={options:['option-5'],extras:['extra-1']};
 assert.equal(scenarioPrice(r.quote,selection,r).totalCents,4*1238);
 call('accept-options',r,{selection});call('convert',get().estimates.at(-1));
 const j=get().jobs.at(-1);
 assert.deepEqual(j.estimateLines.map(x=>x.description),['Component 999','Component 701','Component 50','Component 51']);
 assert.throws(()=>call('convert',get().estimates.at(-1)));
 validateBasic(get());
});
test('Revised option terms persist scope, discount, tax and former acceptance without changing won history',()=>{
 const {add,line,call,get}=seed(),draft=add([line(999)]);
 const options=[{label:'Basic',lines:[line(30)]},{label:'Premium',lines:[line(40)]}];
 const selection={options:['option-0'],extras:[]};
 call('options',draft,{options,reason:'Quote versions one',scope:'Base and travel'});
 const first=get().estimates.at(-1);call('accept-options',first,{selection});
 const accepted=get().estimates.at(-1);
 assert.equal(accepted.amountCents,2476);
 call('options',accepted,{options,reason:'Updated terms',scope:'Base only',discountCents:200,contingencyCents:100,taxBps:500});
 const current=get().estimates.at(-1);
 assert.equal(current.scope,'Base only');
 assert.equal(current.revisions.at(-1).snapshot.amountCents,2476);
 assert.equal(current.revisions.at(-1).snapshot.status,'accepted');
 const p=scenarioPrice(current.quote,selection,current);
 assert.equal(p.amountCents,2376);assert.equal(p.taxCents,119);assert.equal(p.totalCents,2495);
 validateBasic(get());
});

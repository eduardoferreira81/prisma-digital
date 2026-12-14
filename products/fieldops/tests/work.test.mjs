import test from 'node:test';
import assert from 'node:assert/strict';
import {reduce,getJobVisits} from '../src/domain/work.mjs';
function setup() {
  let counter=0;
  const state=Object.fromEntries('customers locations requests estimates jobs team visits assets plans templates inspections catalog movements costs invoices receipts history attachments'.split(' ').map(k=>[k,[]]));
  const ctx={id:()=>String(++counter),now:()=> '2026-12-12T21:00:00.000Z'};
  const cmd=(type,data)=>{const draft=structuredClone(state); const ok=reduce(draft,{type,data},ctx); if(ok) Object.assign(state,draft); return ok;};
  cmd('customer.add',{name:'Test Services',kind:'commercial',contacts:[{name:'A',email:'a@example.test'},{name:'B',phone:'555-0100'}],billingAddress:'First Ave.'});
  const customerId=state.customers[0].id;
  cmd('location.add',{customerId,name:'Warehouse',address:'11 First Ave.'});
  const place={customerId,locationId:state.locations[0].id};
  const estimate=(extra={})=>{cmd('estimate.add',{...place,title:'Fixture replacement',lines:[{description:'Labor',kind:'labor',quantity:1,unitCostCents:500,unitPriceCents:1000}],...extra});return state.estimates.at(-1).id;};
  const job=(extra={})=>{cmd('job.add',{...place,title:'Fixture replacement',...extra});return state.jobs.at(-1).id;};
  const request=(extra={})=>{cmd('request.add',{...place,title:'Fixture replacement',description:'Reported leak',...extra});return state.requests.at(-1).id;};
  return {state,cmd,place,estimate,job,request};
}
test('Workflow dispatch leaves foreign commands alone',()=>{
  const {state,cmd}=setup(), before=structuredClone(state);
  assert.equal(cmd('visit.add',{}),false);
  assert.deepEqual(state,before);
});
test('Contacts persist; duplicate customer and location detection normalize case and spacing',()=>{
  const {state,cmd,place}=setup();
  assert.deepEqual(state.customers[0].contacts.map(i=>i.name),['A','B']);
  assert.throws(()=>cmd('customer.add',{name:' TEST  services ',billingAddress:' FIRST AVE. '}),/duplicate/i);
  assert.throws(()=>cmd('location.add',{...place,name:' Warehouse ',address:'11 first ave.'}),/duplicate/i);
  cmd('location.add',{...place,name:'Other site',address:'12 First Ave.'});
  assert.equal(state.locations.length,2);
});
test('Changing customer contacts retains ID and avoids self-duplication',()=>{
  const {state,cmd,place}=setup();
  cmd('customer.edit',{...place,contacts:[{name:'New',email:'valid@example.test'}]});
  assert.equal(state.customers[0].id,place.customerId);
  assert.equal(state.customers[0].contacts[0].name,'New');
  assert.throws(()=>cmd('customer.edit',{...place,contacts:[{name:'New',email:'not-email'}]}),/email/i);
});
test('Customer archiving preserves prior operational records and gates new work',()=>{
  const {state,cmd,place,job}=setup(); const id=job();
  cmd('customer.archive',{...place,reason:'No longer active'});
  assert.equal(state.jobs[0].id,id);
  assert.throws(()=>job(),/archived/i);
  cmd('customer.restore',{...place,reason:'Returned'});
  job();
  assert.equal(state.jobs.length,2);
});
test('Cannot create a work order against another customer’s location',()=>{
  const {state,cmd,place}=setup();
  cmd('customer.add',{name:'Second Customer'});
  assert.throws(()=>cmd('job.add',{...place,customerId:state.customers[1].id,title:'Crossed lines'}),/location/i);
});
test('Request dates reject rollover and bad UTC values; invalid update is atomic',()=>{
  const {state,cmd,request}=setup();
  assert.throws(()=>request({followUpDate:'2026-02-30'}),/date/i);
  assert.throws(()=>request({preferredAt:'2026-11-01T24:00Z'}),/appointment/i);
  const id=request({followUpDate:'2028-02-29',preferredAt:'2026-11-01T01:30Z'});
  const before=structuredClone(state);
  assert.throws(()=>cmd('request.update',{requestId:id,status:'follow_up',preferredAt:'nonsense'}),/appointment/i);
  assert.deepEqual(state,before);
});
test('Request-to-job conversion retains scope and forbids duplicate conversion',()=>{
  const {state,cmd,request}=setup(); const requestId=request();
  cmd('request.convert',{requestId,to:'job'});
  assert.equal(state.jobs[0].scope,'Reported leak');
  assert.equal(state.jobs[0].requestId,requestId);
  assert.equal(state.requests[0].jobId,state.jobs[0].id);
  assert.throws(()=>cmd('request.convert',{requestId,to:'estimate'}),/twice/i);
});
test('Request-estimate-job chain retains all lineage and amount snapshots',()=>{
  const {state,cmd,request}=setup(); const requestId=request();
  cmd('request.convert',{requestId,to:'estimate',lines:[{description:'Callout',unitPriceCents:10000,unitCostCents:3000}],taxBps:500});
  const estimateId=state.estimates[0].id;
  assert.throws(()=>cmd('estimate.convert',{estimateId}),/accepted/i);
  cmd('estimate.accept',{estimateId});
  cmd('estimate.convert',{estimateId});
  const [j]=state.jobs;
  assert.equal(j.amountCents,10000);
  assert.equal(j.estimatedCostCents,3000);
  assert.equal(j.requestId,requestId);
  assert.equal(j.estimateId,estimateId);
  assert.equal(state.requests[0].jobId,j.id);
  assert.throws(()=>cmd('estimate.revise',{estimateId,reason:'Changed mind'}),/locked/i);
  assert.throws(()=>cmd('estimate.convert',{estimateId}),/converted/i);
});
test('Tax applies to discounted taxable portion, contingency included, exact half-up cents',()=>{
  const {state,estimate}=setup();
  estimate({lines:[{description:'Taxable',unitPriceCents:101,unitCostCents:20},{description:'Exempt',unitPriceCents:99,unitCostCents:30,taxable:false}],contingencyCents:20,discountCents:55,taxBps:1000});
  const [r]=state.estimates;
  assert.equal(r.subtotalCents,200);
  assert.equal(r.amountCents,165);
  assert.equal(r.taxCents,9);
  assert.equal(r.totalCents,174);
  assert.equal(r.estimatedResultCents,115);
  assert.equal(r.markup,2.3);
  assert.equal(r.margin,115/165);
  estimate({lines:[{description:'Half cent',unitPriceCents:5}],taxBps:1000});
  assert.equal(state.estimates[1].taxCents,1);
});
test('Unknown and zero costs are distinct; missing cost poisons margin, not price',()=>{
  const {state,estimate}=setup();
  estimate({lines:[{description:'No cost provided',unitPriceCents:102},{description:'Explicit zero',unitCostCents:0,unitPriceCents:2}]});
  estimate({lines:[{description:'Explicit zero',unitCostCents:0,unitPriceCents:2}]});
  assert.equal(state.estimates[0].estimatedCostCents,null);
  assert.equal(state.estimates[0].margin,null);
  assert.equal(state.estimates[0].amountCents,104);
  assert.equal(state.estimates[1].estimatedCostCents,0);
  assert.equal(state.estimates[1].margin,1);
  assert.equal(state.estimates[1].markup,null);
});
test('Rejected estimate inputs: overflow, zero quantities, high discount, tax over 100%',()=>{
  const {estimate}=setup();
  assert.throws(()=>estimate({lines:[{description:'Overflow',quantity:2,unitPriceCents:Number.MAX_SAFE_INTEGER}]}),/range/i);
  assert.throws(()=>estimate({lines:[{description:'Zero quantity',quantity:0}]}),/positive/i);
  assert.throws(()=>estimate({discountCents:1001}),/discount/i);
  assert.throws(()=>estimate({taxBps:10001}),/rate/i);
});
test('Historical catalog snapshots do not change on catalog edits or metadata-only estimate revision',()=>{
  const {state,cmd,estimate}=setup();
  state.catalog.push({id:'a',name:'Filter',kind:'material',unitPriceCents:999,unitCostCents:500});
  const estimateId=estimate({lines:[{catalogId:'a',quantity:2}]});
  state.catalog[0].unitPriceCents=1234;
  cmd('estimate.accept',{estimateId});
  cmd('estimate.revise',{estimateId,reason:'Changed title',title:'New title'});
  const [r]=state.estimates;
  assert.equal(r.status,'draft');
  assert.equal(r.amountCents,1998);
  assert.equal(r.version,2);
  assert.equal(r.revisions[0].snapshot.amountCents,1998);
  assert.equal(r.revisions[0].snapshot.status,'accepted');
  cmd('estimate.revise',{estimateId,reason:'Requote with current prices',lines:[{catalogId:'a',quantity:2}]});
  assert.equal(state.estimates[0].amountCents,2468);
});
test('Multi-visit work remains one revenue record; scheduled and assigned require visits',()=>{
  const {state,cmd,job}=setup();const jobId=job({amountCents:120000});
  assert.throws(()=>cmd('job.transition',{jobId,status:'scheduled'}),/visit/i);
  state.visits.push({id:'first',jobId,teamId:null,status:'scheduled'});
  cmd('job.transition',{jobId,status:'scheduled'});
  assert.throws(()=>cmd('job.transition',{jobId,status:'assigned'}),/professional/i);
  state.visits.push({id:'second',jobId,teamId:'technician',status:'scheduled'},{id:'third',jobId:'other',teamId:'technician',status:'cancelled'});
  cmd('job.transition',{jobId,status:'assigned'});
  cmd('job.transition',{jobId,status:'in_progress'});
  cmd('job.complete',{jobId,actualMinutes:160,acknowledgment:{name:'Site contact'}});
  assert.equal(getJobVisits(state,jobId).length,2);
  assert.equal(state.jobs.length,1);
  assert.equal(state.jobs[0].amountCents,120000);
  assert.equal(state.jobs[0].acknowledgment.method,'manual_record');
  assert.equal(state.jobs[0].actualMinutes,160);
  assert.throws(()=>cmd('job.transition',{jobId,status:'billed'}),/billing records/i);
});
test('Completion gates required checks and records audited corrections without changing estimate',()=>{
  const {state,cmd,job}=setup();const jobId=job({estimatedCostCents:30,checklist:[{label:'Photograph condition',required:true}]});
  cmd('job.transition',{jobId,status:'in_progress'});
  assert.throws(()=>cmd('job.complete',{jobId}),/checklist/i);
  assert.throws(()=>cmd('job.correct',{jobId,checklist:['checked']}),/reason/i);
  assert.throws(()=>cmd('job.transition',{jobId,status:'on_hold'}),/reason/i);
  cmd('job.correct',{jobId,reason:'Photo saved',checklist:[{label:'Photograph condition',required:true,done:true}]});
  cmd('job.complete',{jobId,actualMinutes:40});
  cmd('job.correct',{jobId,reason:'Added setup time',actualMinutes:52,estimatedCostCents:100});
  assert.equal(state.jobs[0].estimatedCostCents,30);
  assert.deepEqual(state.history.at(-1).before,{actualMinutes:40});
  assert.deepEqual(state.history.at(-1).after,{actualMinutes:52});
});
test('Maintenance generation rejects duplicate plan occurrence and mismatched asset',()=>{
  const {state,place,job}=setup();
  state.assets.push({id:'asset',...place},{id:'other',...place,locationId:'other'});
  state.plans.push({id:'plan',...place,assetId:'asset'});
  const extras={assetId:'asset',maintenancePlanId:'plan',maintenanceDate:'2028-02-29'};
  assert.throws(()=>job({...extras,assetId:'other'}),/asset/i);
  job(extras);
  assert.throws(()=>job(extras),/duplicate/i);
});
test('Attachment references must exist; duplicates do not propagate across request and job',()=>{
  const {state,cmd,request}=setup();
  assert.throws(()=>request({attachmentIds:['missing']}),/attachment/i);
  state.attachments.push({id:'photo'});
  const requestId=request({attachmentIds:['photo','photo']});
  cmd('request.convert',{to:'job',requestId});
  assert.deepEqual(state.jobs[0].attachmentIds,['photo']);
  assert.deepEqual(state.requests[0].attachmentIds,['photo']);
});
test('Integrated intake, estimate, two assigned visits, costs, billing, receipt and reversal', async ()=>{
  const {empty,apply}=await import('../src/engine.mjs');
  const {jobMetrics,receivables}=await import('../src/domain/finance.mjs');
  let id=0, now='2026-12-12T12:00:00.000Z', s=empty();
  const ctx={id:()=>String(++id),now:()=>now};
  const tx=(type,data)=>s=apply(s,type,data,ctx);
  const latest=t=>s[t].at(-1).id;
  tx('customer.add',{name:'North Point Offices',kind:'commercial'});
  const customerId=latest('customers');
  tx('location.add',{customerId,name:'Cooling plant',address:'100 Test Ave.'});
  tx('request.add',{customerId,locationId:latest('locations'),title:'Cooling callout',description:'Replace filters and test startup'});
  const requestId=latest('requests');
  tx('request.convert',{requestId,to:'estimate',lines:[
    {description:'Labor',kind:'labor',unitCostCents:30000,unitPriceCents:80000},
    {description:'Filter casing',kind:'material',unitCostCents:20000,unitPriceCents:30000},
    {description:'Travel',kind:'travel',unitCostCents:5000,unitPriceCents:10000}
  ],taxBps:500});
  const estimateId=latest('estimates');
  tx('estimate.accept',{estimateId});
  tx('estimate.convert',{estimateId});
  const jobId=latest('jobs');
  tx('team.add',{name:'Cam',rateCents:6000});
  const teamId=latest('team');
  tx('visit.add',{jobId,teamId,start:'2026-12-14T14:00:00.000Z',durationMinutes:180});
  tx('visit.add',{jobId,teamId,start:'2026-12-15T14:00:00.000Z',durationMinutes:120});
  assert.equal(s.jobs[0].status,'assigned');
  now='2026-12-14T14:00:00.000Z';
  tx('job.transition',{jobId,status:'in_progress'});
  now='2026-12-14T17:00:00.000Z';
  tx('visit.complete',{id:s.visits[0].id,actualMinutes:180});
  now='2026-12-15T16:00:00.000Z';
  tx('visit.complete',{id:s.visits[1].id,actualMinutes:120});
  tx('job.complete',{jobId,actualMinutes:300});
  for(const v of s.visits) tx('cost.add',{kind:'labor',jobId,visitId:v.id,minutes:v.actualMinutes});
  tx('cost.add',{kind:'material',jobId,amountCents:20000});
  tx('cost.add',{kind:'travel',jobId,amountCents:5000});
  tx('cost.complete',{jobId});
  const job=jobMetrics(s,jobId);
  assert.deepEqual([job.revenueCents,job.actualCostCents,job.grossResultCents,job.grossMarginPercent],[120000,55000,65000,54.1667]);
  tx('invoice.add',{jobId,amountCents:100000});
  tx('receipt.add',{invoiceId:latest('invoices'),amountCents:40000});
  tx('receipt.reverse',{receiptId:latest('receipts'),amountCents:10000,note:'Duplicate tender corrected'});
  assert.equal(receivables(s)[0].balanceCents,70000);
  assert.equal(jobMetrics(s,jobId).unbilledCents,20000);
  assert.equal(s.estimates[0].totalCents,126000);
  assert.equal(s.requests[0].jobId,jobId);
  const before=structuredClone(s);
  assert.throws(()=>tx('invoice.add',{jobId,amountCents:20001}),/exceeds/);
  assert.deepEqual(s,before);
});
test('Fractional units extend using exact thousandths, rounding once per line',()=>{
  const {state,estimate}=setup();
  estimate({lines:[{description:'Labor',unit:'h',kind:'labor',quantity:'1.005',unitPriceCents:100,unitCostCents:500},
    {description:'Parts',quantity:0.5,unitPriceCents:3,unitCostCents:0}]});
  assert.equal(state.estimates[0].lines[0].quantityThousandths,1005);
  assert.equal(state.estimates[0].amountCents,103);
  assert.equal(state.estimates[0].estimatedCostCents,503);
  assert.throws(()=>estimate({lines:[{description:'Invalid units',quantity:1.0001,unitPriceCents:5}]}),/decimal places/i);
});

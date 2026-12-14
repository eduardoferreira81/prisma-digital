import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reduce,catalogSnapshot,inventory,jobMetrics,receivables,financialSummary} from '../src/domain/finance.mjs';
function setup(){
  const tables=['jobs','visits','team','catalog','movements','costs','invoices','receipts','history'];
  const s=Object.fromEntries(tables.map(t=>[t,[]]));
  s.settings={zone:'America/New_York'};
  s.jobs.push({id:'J',status:'completed',customerId:'C',locationId:'L',amountCents:120000,estimatedCostCents:60000,completedAt:'2026-12-01T04:50:00Z'});
  let n=0, instant='2026-12-02T00:00:00Z';
  const ctx={id:()=>String(++n),now:()=>instant};
  return {s,setDate:x=>instant=x,cmd:(type,data)=>reduce(s,{type,data},ctx),
    addCost:(kind,amountCents)=>reduce(s,{type:'cost.add',data:{jobId:'J',kind,amountCents}},ctx)};
}
test('A: exact direct cost, result and margin; overhead stays separate',()=>{
  const {s,cmd,addCost}=setup();
  addCost('labor',30000); addCost('material',20000); addCost('travel',5000); addCost('overhead',1200);
  assert.equal(jobMetrics(s,'J').actualCostCents,null);
  cmd('cost.complete',{jobId:'J'});
  const r=jobMetrics(s,'J');
  assert.deepEqual([r.actualCostCents,r.grossResultCents,r.grossMarginPercent,r.operatingResultCents],[55000,65000,54.1667,63800]);
  cmd('cost.incomplete',{jobId:'J'});
  assert.equal(jobMetrics(s,'J').grossResultCents,null);
});
test('B: estimates and actuals reconcile separately',()=>{
  const {s,cmd,addCost}=setup();
  Object.assign(s.jobs[0],{amountCents:100000,estimatedCostCents:80000});
  addCost('labor',95000);cmd('cost.complete',{jobId:'J'});
  const r=jobMetrics(s,'J');
  assert.deepEqual([r.estimatedResultCents,r.grossResultCents,r.grossMarginPercent,r.costVarianceCents],[20000,5000,5,15000]);
});
test('C: receipts and reversals, original preserved, overpayment and duplicate rejected',()=>{
  const {s,cmd}=setup();
  cmd('invoice.add',{jobId:'J',amountCents:100000,reference:'INV-01', dueDate:'2026-12-21'});
  let invoiceId=s.invoices[0].id;
  assert.throws(()=>cmd('invoice.add',{jobId:'J',amountCents:10000,reference:'inv-01'}),/already/);
  cmd('receipt.add',{invoiceId,amountCents:40000,reference:'RC-01'});
  const receiptId=s.receipts[0].id;
  assert.throws(()=>cmd('receipt.add',{invoiceId,amountCents:70000}),/exceeds/);
  assert.throws(()=>cmd('receipt.add',{invoiceId,amountCents:10000,reference:'rc-01'}),/already/);
  cmd('receipt.reverse',{receiptId,amountCents:10000,note:'Partial refund'});
  assert.throws(()=>cmd('receipt.reverse',{receiptId,amountCents:31000,note:'Excess'}),/exceeds/);
  let [r]=receivables(s,{today:'2026-12-22'});
  assert.deepEqual([r.receivedCents,r.balanceCents,r.overdue,s.receipts[0].amountCents],[30000,70000,true,40000]);
  assert.throws(()=>cmd('invoice.credit',{invoiceId,amountCents:75000,note:'Too much'}),/exceeds/);
  cmd('invoice.credit',{invoiceId,amountCents:10000,note:'Credit against open invoice'});
  assert.equal(receivables(s)[0].balanceCents,60000);
});
test('D: 100 - 12 + 2; stock snapshots, negative stock and mismatched return',()=>{
  const {s,cmd}=setup();
  cmd('catalog.add',{kind:'material',name:'Wire',sku:'W-1',costCents:120,minimum:5});
  const catalogId=s.catalog[0].id;
  const at=(kind,quantity,more={})=>cmd('stock.move',{catalogId,storage:'Van A',kind,quantity,...more});
  const original=catalogSnapshot(s,catalogId);
  at('receipt',100);
  assert.throws(()=>at('consume',101,{jobId:'J'}),/negative/);
  at('consume',12,{jobId:'J',reference:'wiring'});
  cmd('catalog.update',{id:catalogId,costCents:200});
  const sourceId=s.movements[1].id;
  assert.throws(()=>at('return',13,{sourceId}),/exceeds/);
  assert.throws(()=>at('return',2,{sourceId,storage:'Van B'}),/not found/);
  at('return',2,{sourceId});
  assert.equal(original.costCents,120);
  assert.equal(s.movements.at(-1).unitCostCents,120);
  assert.equal(inventory(s)[0].quantity,90);
  assert.equal(jobMetrics(s,'J').knownCostCents,1200);
  assert.throws(()=>cmd('cost.add',{jobId:'J',kind:'material',amountCents:1200,reference:'Wiring'}),/already/);
});
test('E: multiple visits allocate labor once, preserve original rates and never duplicate revenue/billing',()=>{
  const {s,cmd}=setup();
  s.team.push({id:'T1',rateCents:5000},{id:'T2',rateCents:3700});
  s.visits.push({id:'V1',jobId:'J',teamId:'T1',rateCents:2000,status:'completed'},
    {id:'V2',jobId:'J',teamId:'T2',rateCents:2500,status:'completed'});
  cmd('cost.add',{jobId:'J',kind:'labor',visitId:'V1',minutes:90});
  cmd('cost.add',{jobId:'J',kind:'labor',visitId:'V2',minutes:45});
  assert.throws(()=>cmd('cost.add',{jobId:'J',kind:'labor',visitId:'V2',minutes:45}),/already/);
  cmd('cost.complete',{jobId:'J'});
  cmd('invoice.add',{jobId:'J',amountCents:80000,reference:'I1'});
  assert.throws(()=>cmd('invoice.add',{jobId:'J',amountCents:41000,reference:'I2'}),/exceeds/);
  cmd('invoice.add',{jobId:'J',amountCents:40000,reference:'I2'});
  const r=jobMetrics(s,'J');
  assert.deepEqual([r.actualCostCents,r.revenueCents,r.billedCents,r.unbilledCents,r.billingStatus,s.jobs[0].status],
    [4875,120000,120000,0,'fully_billed','completed']);
  cmd('cost.reverse',{jobId:'J',sourceId:s.costs[0].id,note:'Review timesheet'});
  assert.equal(jobMetrics(s,'J').actualCostCents,1875);
  cmd('cost.add',{jobId:'J',kind:'labor',visitId:'V1',minutes:87});
  assert.equal(jobMetrics(s,'J').actualCostCents,4775);
});
test('missing unit cost differs from zero and a full physical return resolves the unknown exposure',()=>{
  const {s,cmd}=setup();
  cmd('catalog.add',{kind:'material',name:'Seal'});
  const catalogId=s.catalog[0].id;
  cmd('stock.move',{kind:'receipt',catalogId,quantity:2});
  cmd('stock.move',{kind:'consume',catalogId,jobId:'J',quantity:1});
  cmd('cost.complete',{jobId:'J'});
  assert.equal(jobMetrics(s,'J').actualCostCents,null);
  cmd('stock.move',{kind:'return',catalogId,sourceId:s.movements[1].id,quantity:1});
  assert.equal(jobMetrics(s,'J').actualCostCents,0);
});
test('discount closes gross allocation, only net is receivable; full credit releases allocation',()=>{
  const {s,cmd}=setup();
  cmd('invoice.add',{jobId:'J',amountCents:120000,discountCents:15000});
  const invoiceId=s.invoices[0].id;
  const r=jobMetrics(s,'J');
  assert.deepEqual([r.unbilledCents,r.billedCents,r.revenueCents],[0,105000,105000]);
  assert.throws(()=>cmd('invoice.add',{jobId:'J',amountCents:15000}),/exceeds/);
  cmd('invoice.credit',{invoiceId,amountCents:105000,note:'Invoice canceled, redo requested'});
  assert.equal(jobMetrics(s,'J').unbilledCents,120000);
});
test('period revenue, billing, cash, cohort balance and global balance remain distinct at local midnight',()=>{
  const {s,cmd,setDate}=setup();
  setDate('2026-12-01T04:55:00Z');
  cmd('invoice.add',{jobId:'J',amountCents:40000});
  const older=s.invoices[0].id;
  setDate('2026-12-01T05:03:00Z');
  cmd('receipt.add',{invoiceId:older,amountCents:10000});
  cmd('invoice.add',{jobId:'J',amountCents:50000});
  const r=financialSummary(s,{from:'2026-12-01',to:'2026-12-01'});
  assert.deepEqual([r.recognizedRevenueCents,r.billedActivityCents,r.cashActivityCents,r.issuanceCohortBalanceCents,r.outstandingCents],
    [0,50000,10000,50000,80000]);
});
test('guard invalid amounts/dates/ownership; explicit zero revenue and negative result',()=>{
  const {s,cmd,addCost}=setup();
  for(const n of [NaN,Infinity,0.01,'123',-1,Number.MAX_SAFE_INTEGER+1]) assert.throws(()=>addCost('labor',n),/whole number/);
  assert.throws(()=>cmd('cost.add',{jobId:'not-J',kind:'labor',amountCents:1}),/not found/);
  assert.throws(()=>cmd('invoice.add',{jobId:'J',amountCents:1000,dueDate:'2026-02-29'}),/valid calendar/);
  s.jobs[0].status='draft';
  assert.throws(()=>cmd('invoice.add',{jobId:'J',amountCents:1000}),/completed/);
  Object.assign(s.jobs[0],{status:'completed',amountCents:0});
  addCost('labor',1);cmd('cost.complete',{jobId:'J'});
  const r=jobMetrics(s,'J');
  assert.deepEqual([r.revenueCents,r.grossResultCents,r.grossMarginPercent],[0,-1,null]);
  assert.equal(cmd('none',{}),false);
});
test('safe-integer overflow is rejected without writing the business record',()=>{
  const {s,addCost}=setup();
  addCost('labor',Number.MAX_SAFE_INTEGER);
  assert.throws(()=>addCost('labor',1),/range/);
  assert.equal(s.costs.length,1);
});
test('different labor minutes require justification and preserve visit detail',()=>{
  const {s,cmd}=setup();
  s.team.push({id:'T',rateCents:8750});
  s.visits.push({id:'V',jobId:'J',teamId:'T',rateCents:63,status:'completed',actualMinutes:30});
  assert.throws(()=>cmd('cost.add',{kind:'labor',jobId:'J',visitId:'V',minutes:25}),/Explain/);
  cmd('cost.add',{kind:'labor',jobId:'J',visitId:'V'});
  assert.deepEqual([s.costs[0].amountCents,s.costs[0].minutes,s.costs[0].rateCents],[32,30,63]);
  assert.equal(s.visits[0].actualMinutes,30);
  cmd('cost.reverse',{jobId:'J',sourceId:s.costs[0].id,note:'Use confirmed 25 working minutes'});
  cmd('cost.add',{kind:'labor',jobId:'J',visitId:'V',minutes:25,note:'Five minutes of personal break'});
  assert.equal(jobMetrics(s,'J').knownCostCents,26);
  assert.equal(s.visits[0].actualMinutes,30);
});

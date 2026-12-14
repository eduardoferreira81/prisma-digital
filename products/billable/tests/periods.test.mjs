import test from 'node:test';
import assert from 'node:assert/strict';
import {localDay,dayStart,shiftDay,workspaceTimeZone,periodPreset,isTimeZone,periodInstants} from '../web/lib/periods.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/lib/workspace.mjs';
import {financeView,financials,entryPeriodSlice} from '../web/lib/finance.mjs';
const H=3600000, at=Date.parse;
const zones=['America/Sao_Paulo','America/Los_Angeles','Australia/Brisbane'];
const month='2026-02-01';
function positioned(id,zone,before=H,after=H){
 const mid=dayStart(month,zone);
 return {id,projectId:'p',startMs:mid-before,endMs:mid+after,durationMs:before+after,billable:true,rateCents:10001,costRateCents:5001};
}
function data(zone='UTC'){
 const w=emptyWorkspace();w.settings.timeZone=zone;
 w.clients.push({id:'c',name:'Client'});
 w.projects.push({id:'p',clientId:'c',name:'Work',pricing:'hourly',budgetMs:10*H,budgetCents:100000,costRateCents:4000,remainingMs:4*H});
 return w;
}
test('UTC−3, UTC−8 and UTC+10: local month boundaries slice positioned time, but not civil event dates',()=>{
 for(const [i,zone] of zones.entries()){
  assert.equal(dayStart(month,zone),at(['2026-02-01T03:00Z','2026-02-01T08:00Z','2026-01-31T14:00Z'][i]));
  const w=data(zone);w.entries.push(positioned('cross',zone));
  w.entries.push({id:'duration',date:month,projectId:'p',durationMs:2*H,billable:true,rateCents:10000,costRateCents:5000});
  w.expenses.push({id:'item',date:month,projectId:'p',description:'Supplies',reimbursable:true,cents:500});
  w.invoices.push({id:'bill',date:month,dueDate:month,projectId:'p',lines:[{kind:'expense',sourceId:'item',cents:500}],receipts:[{id:'partial',date:month,cents:200}]});
  const s=financeView(w), jan=s({from:'2026-01-01',to:'2026-01-31',asOf:month}),feb=s({from:month,to:'2026-02-28',asOf:month}),all=s({asOf:month});
  assert.equal(jan.workedMs,H);assert.equal(feb.workedMs,3*H);
  for(const k of ['producedCents','workedMs','laborCostCents','expenseCents','billedCents','receivedCents','unbilledCents'])assert.equal(jan[k]+feb[k],all[k],zone+' '+k);
  assert.equal(jan.receivedCents,0);assert.equal(feb.receivedCents,200);
 }
});
test('25-hour fold, 23-hour gap and skipped civil day have explicit boundaries',()=>{
 const zone='America/Los_Angeles';
 for(const [day,hours] of [['2026-03-08',23],['2026-11-01',25]]){
  const startMs=dayStart(day,zone),endMs=dayStart(shiftDay(day,1),zone),durationMs=endMs-startMs;
  assert.equal(durationMs,hours*H);
  const w=data(zone);w.entries.push({id:day,projectId:'p',startMs,endMs,durationMs,billable:true,rateCents:10000,costRateCents:3000});
  assert.equal(financials(w,{from:day,to:day}).producedCents,hours*10000);
  assert.equal(financials(w,{from:shiftDay(day,1)}).workedMs,0);
 }
 const skipped='2011-12-30',apia='Pacific/Apia';
 assert.equal(dayStart(skipped,apia),dayStart(shiftDay(skipped,1),apia));
 const w=data(apia);w.entries.push({id:'date-only',date:skipped,projectId:'p',durationMs:H,billable:true,rateCents:10000,costRateCents:5000});
 assert.equal(financials(w,{from:skipped,to:skipped}).workedMs,H);
});
test('Zone changes reclassify immutable instants, not historical snapshots or business dates',()=>{
 const w=data('UTC');
 const e=positioned('at-midnight','UTC',H,2*H);w.entries.push(e);
 const bytes=JSON.stringify(e);
 assert.equal(financials(w,{from:month,to:month}).workedMs,2*H);
 w.settings.timeZone=zones[0];
 assert.equal(financials(w,{from:month,to:month}).workedMs,0);
 assert.equal(financials(w).producedCents,30003);
 assert.equal(JSON.stringify(w.entries[0]),bytes);
 delete w.settings.timeZone;
 assert.equal(workspaceTimeZone(validateWorkspace(w)),'UTC');
 assert.equal(financials(w,{from:month,to:month}).workedMs,2*H);
 w.settings.timeZone='+03:00';assert.throws(()=>validateWorkspace(w),/Invalid workspace time zone/);
 assert.equal(isTimeZone('Australia/Brisbane'),true);
});
test('Budget Watch lifetime consumption, cost and forecast are independent of period',()=>{
 const w=data(zones[0]);w.entries.push(positioned('cross',zones[0]));
 w.entries.push({id:'older',date:'2026-01-15',projectId:'p',durationMs:7*H,billable:false,rateCents:null,costRateCents:5000});
 w.expenses.push({id:'e',date:'2026-01-15',projectId:'p',description:'Tools',reimbursable:false,cents:1500});
 const view=financeView(w),whole=view({projectId:'p'}),narrow=view({projectId:'p',from:month,to:month});
 const expected={accumulatedWorkedMs:9*H,hourBudgetMs:10*H,costBudgetCents:100000,accumulatedLaborCostCents:45002,accumulatedExpenseCents:1500,accumulatedCostCents:46502,remainingMs:4*H,estimatedFinalCostCents:62502,percentUsedBasisPoints:9000,timeIncomplete:false};
 assert.deepEqual(whole.budget,{...expected,periodWorkedMs:9*H});
 assert.deepEqual(narrow.budget,{...expected,periodWorkedMs:H});
 w.entries[1].costRateCents=null;const missing=financials(w,{projectId:'p',from:month,to:month}).budget;
 assert.equal(missing.accumulatedCostCents,null);
 assert.equal(missing.estimatedFinalCostCents,null);
 assert.equal(missing.percentUsedBasisPoints,9000);
});
test('Quick calendar filters are inclusive, Monday-first, and support adjacent month/year',()=>{
 assert.equal(localDay(at('2026-01-01T02:59Z'),zones[0]),'2025-12-31');
 for(const [key,pair] of Object.entries({
  today:['2026-01-01','2026-01-01'],yesterday:['2025-12-31','2025-12-31'],
  'this-week':['2025-12-29','2026-01-04'],'last-week':['2025-12-22','2025-12-28'],
  'this-month':['2026-01-01','2026-01-31'],'last-month':['2025-12-01','2025-12-31'],
 })){
  assert.deepEqual(periodPreset(key,'2026-01-01'),{from:pair[0],to:pair[1]});
 }
});
test('Rollback after midnight attributes disconnected time slices to their correct civil date',()=>{
 const zone='America/St_Johns',d='2006-10-29',a=at('2006-10-29T02:30Z'),b=at('2006-10-29T02:31Z'),c=at('2006-10-29T03:30Z');
 const w=data(zone);
 const [startMs,endMs]=[a-H,c+H],durationMs=endMs-startMs;
 const e={id:'cross',projectId:'p',billable:true,startMs,endMs,durationMs,rateCents:10007,costRateCents:3007};
 w.entries.push(e);assert.equal(dayStart(d,zone),a);
 assert.deepEqual(periodInstants(d,d,zone),[[a,b],[c,at('2006-10-30T03:30Z')]]);
 const first=financials(w,{from:'2006-10-28',to:'2006-10-28'}),second=financials(w,{from:d,to:d}),all=financials(w);
 assert.equal(first.workedMs,119*60000);assert.equal(second.workedMs,61*60000);
 for(const k of ['workedMs','producedCents','laborCostCents','unbilledCents','resultCents'])assert.equal(first[k]+second[k],all[k],k);
 const slice=entryPeriodSlice(e,{from:d,to:d},zone);
 assert.equal(slice.durationMs,61*60000);assert.deepEqual(slice.offsets,[[H,H+60000],[2*H,3*H]]);
});

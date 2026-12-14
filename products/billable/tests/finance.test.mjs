import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUR_MS as H,financials,workAmount,roundedDuration,snapshotRates,validateFinance,
 postInvoice,appendReceipt,voidInvoice,replaceInvoice,rateQuote,fixedQuote} from '../web/lib/finance.mjs';

const d='2026-10-11', now={asOf:'2026-11-20'}, s=Date.parse(d+'T00:00:00Z');
function dataset(mode='hourly',more={}){
 return {projects:[{id:'p',clientId:'c',pricing:mode, ...(mode==='fixed'?{contractCents:100000}:{}),...more}],entries:[],expenses:[],invoices:[]};
}
const entry=(id,hours,billable=true,more={})=>({id,projectId:'p',date:d,durationMs:hours*H,billable,rateCents:10000,costRateCents:3000,...more});
const invoice=(id,lines,more={})=>({id,projectId:'p',date:d,dueDate:'2026-10-31',lines,...more});
const line=(kind,sourceId,cents)=>({kind,sourceId,cents});

test('A: ten billable hours, two nonbillable, historical economic result',()=>{
 const w=dataset();
 w.entries.push(entry('a',10),entry('b',2,false));
 const x=financials(w,now);
 assert.equal(x.workedMs,12*H); assert.equal(x.billableMs,10*H);assert.equal(x.nonbillableMs,2*H);
 assert.equal(x.utilizationBasisPoints,8333);assert.equal(x.producedCents,100000);
 assert.equal(x.unbilledCents,100000);assert.equal(x.laborCostCents,36000);
 assert.equal(x.effectiveRateCents,8333);assert.equal(x.resultCents,64000);assert.equal(x.marginBasisPoints,6400);
});
test('B: fixed price does not multiply by hours and detects deficit',()=>{
 const w=dataset('fixed');
 w.entries.push(entry('a',40));
 w.expenses.push({id:'e',projectId:'p',date:d,cents:10000,reimbursable:false});
 const x=financials(w,now);
 assert.equal(x.producedCents,0);assert.equal(x.contractCents,100000);assert.equal(x.attributedCents,100000);
 assert.equal(x.effectiveRateCents,2500);assert.equal(x.resultCents,-30000);assert.equal(x.marginBasisPoints,-3000);
});
test('C: partial receipt and linked reversal give 300 received and 700 balance',()=>{
 const w=postInvoice(dataset('fixed'),invoice('x',[line('fixed','p',100000)]));
 const a=appendReceipt(w,'x',{id:'r',date:d,cents:40000});
 const b=appendReceipt(a,'x',{id:'r2',date:'2026-10-12',cents:-10000,reversesId:'r'});
 assert.equal(financials(b,now).receivedCents,30000);assert.equal(financials(b,now).outstandingCents,70000);
 assert.equal(financials(b,now).overdueCount,1);assert.equal(a.invoices[0].receipts.length,1);
 assert.throws(()=>appendReceipt(b,'x',{id:'r3',date:'2026-10-12',cents:-30001,reversesId:'r'}),/exceeds/);
 assert.throws(()=>voidInvoice(b,'x',{date:'2026-10-13',reason:'test'}),/Reverse receipts/);
});
test('protect known historical snapshots, hierarchy, independent cost and valid zero',()=>{
 const snap=snapshotRates(d,{activity:[{from:d,rateCents:15000}],project:[{from:d,costRateCents:4500}],
   client:[{from:'2026-10-12',rateCents:90000}],defaults:[{from:d,rateCents:5000,costRateCents:1000}]});
 assert.deepEqual(snap,{rateCents:15000,costRateCents:4500});
 const w=dataset('hourly',{rateCents:90000});w.entries.push(entry('a',1,true,snap));
 assert.equal(financials(w,now).producedCents,15000);
 assert.deepEqual(snapshotRates(d,{override:{costRateCents:0}}),{rateCents:null,costRateCents:0});
 assert.equal(financials({...w,entries:[entry('empty',1,false,{costRateCents:null})]},now).resultCents,null);
 assert.equal(financials({...w,entries:[entry('zero',1,false,{costRateCents:0})]},now).resultCents,0);
 assert.equal(financials({...w,entries:[entry('rate',1,true,{rateCents:null})]},now).marginBasisPoints,null);
});
test('partial lines only allocate exact leftover; discounts do not reopen work; credits stay separate',()=>{
 const w=dataset();w.entries.push(entry('a',1));
 const a=postInvoice(w,invoice('i1',[line('time','a',4000)],{discountCents:500}));
 const b=postInvoice(a,invoice('i2',[line('time','a',6000)]));
 assert.throws(()=>postInvoice(b,invoice('i3',[line('time','a',1)])),/Duplicate/);
 assert.equal(financials(b,now).unbilledCents,0);assert.equal(financials(b,now).billedCents,9500);
 const c=appendReceipt(b,'i1',{id:'r',date:d,cents:5000});
 assert.equal(financials(c,now).outstandingCents,6000);assert.equal(financials(c,now).creditCents,1500);
});
test('reimbursements are not counted twice; fractional payment shares exact and nonreimbursable stays a cost',()=>{
 const w=dataset();w.entries.push(entry('a',1));
 w.expenses.push({id:'e',projectId:'p',date:d,cents:2500,reimbursable:true},{id:'f',projectId:'p',date:d,cents:500,reimbursable:false});
 assert.throws(()=>postInvoice(w,invoice('bad',[line('expense','f',500)])),/not eligible/);
 const a=postInvoice(w,invoice('inv',[line('time','a',10000),line('expense','e',2500)]));
 const b=appendReceipt(a,'inv',{id:'r',date:d,cents:6250});
 const x=financials(b,now);
 assert.equal(x.recoveredExpenseCents,1250);assert.equal(x.unrecoveredExpenseCents,1750);
 assert.equal(x.resultCents,5250);assert.equal(x.attributedCents,10000);
 assert.throws(()=>postInvoice(b,invoice('duplicate',[line('expense','e',1)])),/Duplicate/);
});
test('void and replacement are atomic; earlier financial period retains original posting',()=>{
 const w=dataset();w.entries.push(entry('a',1));
 const prior=postInvoice(w,invoice('a',[line('time','a',10000)]));
 const correction={date:'2026-11-01',reason:'Correct hourly allocation'};
 const next=replaceInvoice(prior,'a',invoice('b',[line('time','a',8000)],{date:'2026-11-01',dueDate:null}),correction);
 assert.equal(next.invoices[1].replacesId,'a');assert.equal(next.invoices[0].voidReason,correction.reason);
 assert.equal(financials(prior,now).billedCents,10000); assert.equal(financials(next,now).billedCents,8000);
 assert.equal(financials(next,{...now,from:d,to:'2026-10-31'}).billedCents,10000);
 assert.equal(financials(next,{...now,from:'2026-11-01',to:'2026-11-30'}).billedCents,-2000);
 assert.throws(()=>replaceInvoice(prior,'a',invoice('bad',[line('time','a',10001)],{date:'2026-11-01',dueDate:null}),correction),/Duplicate/);
 assert.equal(prior.invoices.length,1);
});
test('ambiguous and overlapping records never count double; paused gaps do not overlap',()=>{
 const w=dataset();
 w.entries.push(entry('a',2,true,{startMs:s,endMs:s+3*H,intervals:[{startMs:s,endMs:s+H},{startMs:s+2*H,endMs:s+3*H}]}),
   entry('b',1,false,{startMs:s+H,endMs:s+2*H}),entry('c',1,true,{startMs:s+4*H,endMs:s+5*H,reviewRequired:true}));
 let x=financials(w,now); assert.equal(x.workedMs,3*H);assert.equal(x.overlapCount,0);
 assert.equal(x.reviewCount,1);assert.equal(x.resultCents,null);
 w.entries.push(entry('d',1,true,{startMs:s+H/2,endMs:s+H*1.5}));
 x=financials(w,now);assert.equal(x.overlapCount,3);assert.equal(x.workedMs,0);
 assert.throws(()=>postInvoice(w,invoice('i',[line('time','a',1)])),/Review time/);
});
test('period clipping preserves cents across adjacent days; price quotes round up',()=>{
 const w=dataset();w.entries.push(entry('a',1,true,{startMs:s-H/2,endMs:s+H/2,rateCents:1,costRateCents:1}));
 const a=financials(w,{...now,to:'2026-10-10'}),b=financials(w,{...now,from:d});
 assert.equal(a.producedCents+b.producedCents,1);assert.equal(a.laborCostCents+b.laborCostCents,1);
 assert.equal(workAmount(H/2,1),1);assert.equal(roundedDuration(126000,300000,'up'),300000);
 assert.equal(rateQuote({availableMs:160*H,billableBasisPoints:7500,desiredPayCents:500000,fixedCostCents:100000,marginBasisPoints:2000}),6250);
 assert.deepEqual(fixedQuote({estimatedMs:10*H,costRateCents:3000,directCents:5000,riskBasisPoints:1000,marginBasisPoints:3000}),
  {laborCents:30000,baseCents:35000,breakEvenCents:38500,priceCents:55000});
 assert.throws(()=>rateQuote({availableMs:160*H,billableBasisPoints:0,desiredPayCents:1}),/positive/);
});
test('financials and indexing on 100,000 deterministic records',t=>{
 const w=dataset(),start=performance.now();
 const min=60_000;
 for(let i=0;i<100_000;i++){w.entries.push({id:String(i),projectId:'p',startMs:s+i*min,endMs:s+(i+1)*min,
   durationMs:min,billable:i%2===0,rateCents:6000,costRateCents:3000})}
 const x=financials(w,{asOf:'2027-05-20'});
 assert.equal(x.workedMs,6_000_000_000);assert.equal(x.producedCents,5_000_000);
 assert.equal(x.laborCostCents,5_000_000);assert.equal(x.resultCents,0);assert.equal(x.reviewCount,0);
 t.diagnostic('100,000 entries incl. generation, indexing and financials: '+Math.round(performance.now()-start)+' ms, Node '+process.version+' '+process.arch);
});
test('historical date windows and explicit currencies cannot hide double billing or mixed money',()=>{
 const w=dataset();w.settings={currency:'USD'};w.entries.push(entry('a',1));
 assert.throws(()=>postInvoice(w,invoice('cad',[line('time','a',1000)],{currency:'CAD'})),/Currency/);
 const prior=postInvoice(w,invoice('first',[line('time','a',10000)]));
 const reversed=voidInvoice(prior,'first',{date:'2026-11-01',reason:'Replace amount'});
 assert.throws(()=>postInvoice(reversed,invoice('backdated',[line('time','a',10000)])),/posting history/);
 assert.throws(()=>postInvoice(prior,invoice('price',[line('fixed','p',10)])),/fixed contract/);
});

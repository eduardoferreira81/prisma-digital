import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeDashboard,dateRange} from '../src/domain/dashboard-020.mjs';
import {renderDashboard020} from '../src/dashboard-020.mjs';

const today='2026-12-12', now=new Date('2026-12-12T20:00:00.000Z');
const selection={dashRange:'custom',dashFrom:'2026-12-10',dashTo:'2026-12-11',dashDate:'2026-12-11'};
function seed(){
 return {settings:{zone:'America/New_York'},requests:[
   {id:'r1',title:'Customer <one>',status:'open',priority:'normal'},
   {id:'r2',title:'Closed',status:'converted'}
  ],jobs:[
   {id:'j1',title:'Winter upgrade',status:'completed',amountCents:10000,estimatedCostCents:4500,completedAt:'2026-12-12T02:00:00Z'},
   {id:'j2',title:'Earlier paid work',status:'completed',amountCents:5000,completedAt:'2026-12-08T17:00:00Z'},
   {id:'j3',title:'New filter',status:'assigned',amountCents:3000},
   {id:'j4',title:'Cancelled',status:'cancelled',amountCents:10000},
   {id:'j5',title:'Still waiting',status:'in_progress'}
  ],visits:[
   {id:'v1',jobId:'j1',teamId:'t1',status:'completed',start:'2026-12-11T14:00:00Z',end:'2026-12-11T15:00:00Z',travelMinutes:15},
   {id:'v2',jobId:'j1',teamId:'t1',status:'completed',start:'2026-12-11T15:00:00Z',end:'2026-12-11T16:00:00Z',travelMinutes:15},
   {id:'v3',jobId:'j3',status:'scheduled',start:'2026-12-11T17:00:00Z',end:'2026-12-11T18:00:00Z'},
   {id:'v4',jobId:'j4',status:'scheduled',start:'2026-12-11T17:00:00Z',end:'2026-12-11T18:00:00Z'},
   {id:'v5',jobId:'j5',status:'completed',start:'2026-12-11T01:00:00Z',end:'2026-12-11T05:00:00Z'},
   {id:'v6',jobId:'j5',status:'scheduled',start:'2026-12-11T03:00:00Z',end:'2026-12-11T07:00:00Z'}
  ],team:[{id:'t1',name:'Alex',workingHours:{5:[['09:00','17:00']]},timeOff:[
   {start:'2026-12-11T15:00:00Z',end:'2026-12-11T15:30:00Z'}
  ]},{id:'t2',name:'Unavailable settings',workingHours:null},{id:'t3',name:'Retired',archived:true}],
  plans:[],catalog:[],movements:[],
  costs:[{jobId:'j1',kind:'labor',amountCents:4000},{jobId:'j1',kind:'completeness',complete:true}],
  invoices:[
   {id:'old',kind:'invoice',jobId:'j2',reference:'Older invoice',amountCents:4000,at:'2026-12-08T12:00:00Z'},
   {id:'cur',kind:'invoice',jobId:'j1',reference:'Current invoice',amountCents:8000,discountCents:1000,at:'2026-12-11T15:00:00Z',dueDate:'2026-12-11'},
   {id:'credit',kind:'credit',jobId:'j1',sourceId:'cur',amountCents:500,at:'2026-12-11T18:00:00Z'}
  ],receipts:[
   {id:'receipt',kind:'receipt',jobId:'j2',invoiceId:'old',amountCents:1500,at:'2026-12-11T19:00:00Z'},
   {id:'reverse',kind:'reversal',jobId:'j2',invoiceId:'old',amountCents:500,at:'2026-12-11T20:00:00Z'}
  ]};
}

test('Inclusive analytics span and immediately preceding equal calendar span',()=>{
 assert.deepEqual(dateRange(selection,today),{range:'custom',from:'2026-12-10',to:'2026-12-11',length:2,priorFrom:'2026-12-08',priorTo:'2026-12-09'});
 assert.equal(dateRange({dashRange:'28'},today).length,28);
 for(const [dashFrom,dashTo] of [['2026-02-30','2026-03-05'],['2026-12-12','2026-12-10'],['2026-10-12','2026-12-10']])
  assert.throws(()=>dateRange({dashRange:'custom',dashFrom,dashTo},today),/1 to 31 days/);
});

test('Dispatch day scope is separate from analytics; cross-midnight counted only with overlap',()=>{
 const r=summarizeDashboard(seed(),selection,today,now);
 assert.deepEqual(r.appts.map(v=>v.id),['v6','v1','v2','v3']);
 assert.deepEqual(r.unassigned.map(v=>v.id),['v6','v3']);
 assert.deepEqual(r.overdue.map(j=>j.id),['j3','j5']);
 assert.deepEqual(r.open.map(v=>v.id),['r1']);
 assert.deepEqual(r.trend.map(({visits,complete})=>[visits,complete]),[[2,1],[3,2]]);
 assert.equal(r.completedCurrent.length,1);
 assert.equal(r.completedPrior.length,1);
});

test('Period finance follows local completion, invoice activity and cash posting separately',()=>{
 const r=summarizeDashboard(seed(),selection,today,now);
 assert.equal(r.current.recognizedRevenueCents,9000);
 assert.equal(r.current.resultCents,5000);
 assert.equal(r.current.billedActivityCents,7500);
 assert.equal(r.current.cashActivityCents,1000);
 assert.equal(r.prior.recognizedRevenueCents,5000);
 assert.equal(r.prior.resultCents,null);
 assert.equal(r.prior.billedActivityCents,4000);
 assert.equal(r.prior.cashActivityCents,0);
 assert.equal(r.outstanding,10500);
 assert.deepEqual(r.unbilled.map(x=>[x.jobId,x.unbilledCents]),[['j1',1500],['j2',1000]]);
 assert.deepEqual(r.billedCurrent.map(x=>x.id),['cur','credit']);
 assert.deepEqual(r.cashCurrent.map(x=>x.id),['receipt','reverse']);
});

test('Capacity unions buffered appointments, subtracts leave and distinguishes unknown',()=>{
 const r=summarizeDashboard(seed(),selection,today,now);
 assert.equal(r.currentCapacity.available,450);
 assert.equal(r.currentCapacity.occupied,105);
 assert.equal(r.currentCapacity.outside,45);
 assert.equal(r.currentCapacity.unknown,1);
 assert.equal(r.currentCapacity.known,1);
 assert.equal(r.priorCapacity.percent,null);
 assert.equal(r.currentCapacity.rows.find(x=>x.id==='t2').occupied,null);
});

test('Six first indicators, two accessible data charts, exact finance and source controls render safely',()=>{
 const html=renderDashboard020(seed(),{...selection,dashDetail:'finance'},today);
 assert.equal((html.match(/class="metric"/g)||[]).length,6);
 assert.match(html,/Exact values for financial trends/);
 assert.match(html,/Completed work contributing operational revenue/);
 assert.match(html,/data-act="detail:jobs" data-id="j1"/);
 assert.match(html,/data-act="detail:invoices" data-id="credit"/);
 assert.match(html,/data-act="detail:receipts" data-id="reverse"/);
 assert.match(html,/−\$5\.00/);
 assert.match(html,/Not available/);
 assert.doesNotMatch(html,/undefined|NaN|javascript:/);
 assert.match(renderDashboard020(seed(),{...selection,dashDetail:'open'},today),/Customer &lt;one&gt;/);
 assert.match(renderDashboard020(seed(),{...selection,dashFrom:'2026-12-30'},today),/role="alert".*Choose a valid period/);
});

test('Local midnight handles a spring-forward day, using real minutes rather than a nominal day',()=>{
 const d=seed();d.jobs=[];d.visits=[];d.costs=[];d.invoices=[];d.receipts=[];
 d.team=[{id:'t1',name:'Alex',workingHours:{0:[['00:00','04:00']]}}];
 const r=summarizeDashboard(d,{dashRange:'custom',dashFrom:'2026-03-08',dashTo:'2026-03-08'},'2026-03-08',new Date('2026-03-08T20:00:00Z'));
 assert.equal(r.currentCapacity.available,180);
});

test('A later credit is kept in the ledger for a selected older completion; it is not a current-period posting',()=>{
 const d=seed();
 d.invoices.push({id:'later-credit',jobId:'j1',kind:'credit',amountCents:7500,sourceId:'cur',at:'2026-12-29T01:00:00Z'});
 const r=summarizeDashboard(d,selection,today,now);
 assert.equal(r.current.recognizedRevenueCents,10000);
 assert.equal(r.current.billedActivityCents,7500);
 assert.deepEqual(r.billedCurrent.map(x=>x.id),['cur','credit']);
 assert.equal(r.outstanding,3000);
});

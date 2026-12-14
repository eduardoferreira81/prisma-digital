import test from 'node:test';
import assert from 'node:assert/strict';
import {analyticsSupplementValues,reduceAnalytics,sampleFloor,summarizeAnalytics,validateAnalyticsSettings} from '../src/domain/analytics-030.mjs';
import {empty,apply} from '../src/engine.mjs';
import {renderAnalytics030} from '../src/analytics-030.mjs';
import {renderDashboard020} from '../src/dashboard-020.mjs';

const today='2026-12-12',now=new Date(today+'T19:00:00Z');
const options={dashFrom:'2026-12-10',dashTo:today,dashRange:'custom'};
const current='2026-12-11T19:00:00Z';
const visit=(id,jobId,t,actual,timestamp=current)=>({id,jobId,teamId:t,status:'completed',start:'2026-12-10T14:00:00Z',end:'2026-12-10T15:00:00Z',completedAt:timestamp,actualMinutes:actual});
function fixture(){
 const s=empty();
 s.settings.currency='BRL';
 s.customers=[{id:'c1',name:'Acme'},{id:'c2',name:'Acme'}];
 s.team=[{id:'t',name:'Alex',workingHours:{4:[['09:00','17:00']]}},{id:'x',name:'Alex',workingHours:null}];
 const common={createdAt:current,completedAt:current,amountCents:10000,estimatedCostCents:3500};
 s.jobs=[{id:'j1',title:'Boiler tune-up',status:'completed',category:'HVAC',customerId:'c1',...common},
  {id:'j2',title:'Cooling',status:'billed',category:'HVAC',customerId:'c2',...common},
  {id:'j3',title:'Pump seal',status:'completed',category:'Plumbing',customerId:'c2',...common},
  {id:'j4',title:'Return appointment',status:'scheduled',customerId:'c1',category:'Service return',createdAt:current},
  {id:'j5',title:'Cancelled appointment',status:'cancelled',customerId:'c1',createdAt:current},
  {id:'j6',title:'Earlier job',status:'completed',amountCents:0,createdAt:'2025-09-10T14:30:00Z',completedAt:'2025-10-11T14:30:00Z'}];
 s.visits=[...[35,60,65,95,110].map((actual,i)=>visit('v'+i,i%2?'j1':'j2','t',actual)),
  visit('v5','j1','t',null),visit('v6','j3','x',70),visit('v7','j1','t',85,null),visit('v8','j5','t',80)];
 s.estimates=[{id:'e1',title:'First estimate',createdAt:current,status:'converted',jobId:'j1',revisions:[{version:1}]},
  {id:'e2',title:'Accepted scope',createdAt:current,status:'accepted'},
  {id:'old',title:'Dec 8 estimate',createdAt:'2026-12-08T20:00:00Z',status:'draft'}];
 s.costs=[{jobId:'j1',kind:'labor',amountCents:4000},{jobId:'j1',kind:'completeness',complete:true},
  {jobId:'j2',kind:'material',amountCents:5500},{jobId:'j3',kind:'labor',amountCents:11000},{jobId:'j3',kind:'completeness',complete:true},
  {jobId:'j4',kind:'travel',amountCents:890}];
 s.serviceAssurance={format:1,agreements:[],warranties:[{id:'w1',jobId:'j1',reference:'W01',start:'2026-11-04',end:'2026-12-31'}],returns:[{id:'r1',originalJobId:'j1',jobId:'j4',warrantyId:'w1',reference:'R01',reportedOn:'2026-12-11'}]};
 return s;
}

test('Paired samples reconcile and median is only available at five observations',()=>{
 const r=summarizeAnalytics(fixture(),options,today,now),hvac=r.byCategory.find(x=>x.name==='HVAC'),plumb=r.byCategory.find(x=>x.name==='Plumbing');
 assert.equal(sampleFloor,5);
 assert.equal(hvac.paired,5);assert.equal(hvac.omitted,1);assert.equal(hvac.planned,300);assert.equal(hvac.actual,365);assert.equal(hvac.variance,65);assert.equal(hvac.medianActual,65);
 assert.equal(plumb.paired,1);assert.equal(plumb.medianActual,null);
 assert.equal(r.totalDuration.paired,6);assert.equal(r.lackingCompletionDate,1);
 assert.equal(r.byTeam.filter(g=>g.label==='Alex').length,2);
});

test('Quote current cohort, cancellations, union utilization and incomplete financial groups are distinct',()=>{
 const r=summarizeAnalytics(fixture(),options,today,now);
 assert.deepEqual([r.quote.total,r.quote.converted,r.quote.awaitingConversion,r.quote.rate],[2,1,1,.5]);
 assert.deepEqual([r.priorQuote.total,r.priorQuote.converted,r.priorQuote.rate],[1,0,0]);
 assert.deepEqual(r.cancelled,{created:5,count:1});
 assert.equal(r.capacity.available,480);assert.equal(r.capacity.occupied,60);assert.equal(r.capacity.unknown,1);
 const hvac=r.earnings.find(g=>g.label==='HVAC'),plumb=r.earnings.find(g=>g.label==='Plumbing');
 assert.equal(hvac.revenue,20000);assert.equal(hvac.cost,null);assert.equal(hvac.result,null);assert.equal(hvac.missingCost,1);
 assert.equal(plumb.result,-1000);assert.equal(plumb.margin,-.1);
 const byCustomer=summarizeAnalytics(fixture(),{...options,anaGroup:'customer'},today,now);
 assert.deepEqual(byCustomer.earnings.map(x=>x.name),['c1','c2']);
 assert.deepEqual(byCustomer.earnings.map(x=>x.label),['Acme','Acme']);
});

test('Return counts and known partial costs are not presented as reviewed totals',()=>{
 const r=summarizeAnalytics(fixture(),options,today,now);
 assert.deepEqual(r.returnCosts,{reported:1,linkedWarranty:1,reviewed:0,partial:true,knownCost:890,reviewedCost:null,priorReported:0});
 assert.match(renderAnalytics030(fixture(),options,today),/R\$8\.90/);
 assert.equal(r.activeWarranties,1);assert.deepEqual(r.expiringWarranties.map(x=>x.id),['w1']);
});

test('Monthly history excludes partial current month and does not invent zero before coverage',()=>{
 const r=summarizeAnalytics(fixture(),options,today,now),first=r.monthly[0],oct=r.monthly.find(x=>x.month==='2026-10');
 assert.equal(first.month,'2025-12');assert.equal(first.completed,0);assert.equal(first.previousCompleted,null);assert.equal(first.returns,null);
 assert.equal(oct.previousCompleted,1);assert.equal(oct.completed,0);
 assert.equal(r.monthly.at(-1).month,'2026-11');
 assert.equal(r.monthly.length,12);
});

test('Validated opt-in widgets persist through engine state and do not replace the six primary cards',()=>{
 const s=fixture();
 assert.equal(reduceAnalytics(s,{type:'unknown'}),false);
 assert.throws(()=>reduceAnalytics(s,{type:'analytics.widget',data:{key:'other',visible:true}}),/Invalid dashboard supplement/);
 assert.deepEqual(analyticsSupplementValues(s,options,today),[]);
 const r=reduceAnalytics(s,{type:'analytics.widget',data:{key:'conversion',visible:true}});
 assert.equal(r,true);
 assert.deepEqual(analyticsSupplementValues(s,options,today),[{key:'conversion',label:'Quote conversion',value:'50.0%'}]);
 const html=renderDashboard020(s,options,today);
 assert.equal((html.match(/data-act="dash020"/g)||[]).length>=6,true);assert.match(html,/Analytics supplements/);
 assert.match(html,/Quote conversion.*50\.0%/s);
 const e=apply(empty(),'analytics.widget',{key:'returns',visible:true});
 assert.deepEqual(e.settings.analyticsWidgets,['returns']);
 const erased=apply(e,'analytics.widget',{key:'returns',visible:false});
 assert.deepEqual(erased.settings.analyticsWidgets,[]);
 assert.throws(()=>validateAnalyticsSettings({settings:{analyticsWidgets:['capacity','capacity']}}),/Invalid analytics widgets/);
});

test('Dashboard and profitability retain the workspace minor units for 0/2/3 exponent currencies',()=>{
 const s=fixture();const all=a=>({overview:renderDashboard020(s,{...options,dashDetail:'finance'},today),analytics:renderAnalytics030(s,{...options,anaGroup:'customer'},today)});
 s.settings.currency='JPY';let a=all();
 assert.match(a.overview,/¥10,000/);assert.match(a.analytics,/¥10,000/);assert.doesNotMatch(a.analytics,/\$100\.00/);
 s.settings.currency='KWD';a=all();
 assert.match(a.overview,/KWD\s*10\.000/);assert.match(a.analytics,/KWD\s*10\.000/);
 s.settings.currency='BRL';a=all();assert.match(a.analytics,/R\$100\.00/);
});

test('Professional profitability attributes whole jobs once, including shared and unassigned buckets',()=>{
 const s=fixture();
 s.visits.push({id:'teams-1',jobId:'j1',teamId:'x',status:'scheduled'});
 s.visits.push({id:'ignored-team',jobId:'j2',teamId:'x',status:'cancelled'});
 s.visits=s.visits.filter(v=>v.jobId!=='j3');
 const r=summarizeAnalytics(s,{...options,anaGroup:'professional'},today,now);
 const by=new Map(r.earnings.map(x=>[x.name,x]));
 assert.deepEqual(by.get('shared').jobIds,['j1']);assert.deepEqual(by.get('staff:t').jobIds,['j2']);assert.deepEqual(by.get('unassigned').jobIds,['j3']);
 assert.equal(r.earnings.reduce((a,g)=>a+g.revenue,0),30000);
 assert.match(renderAnalytics030(s,{...options,anaGroup:'professional'},today),/Shared work/);
 const h=r.byCategory.find(x=>x.name==='HVAC');
 assert.deepEqual([h.typicalLow,h.medianActual,h.typicalHigh],[60,65,95]);
});

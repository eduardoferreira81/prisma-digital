import {SHIFT,dateRange,summarizeDashboard} from './dashboard-020.mjs';
import {jobMetricsAll} from './finance.mjs';
import {readAssurance} from './service-assurance-020.mjs';

export const widgets=Object.freeze({capacity:'Working capacity used',conversion:'Quote conversion',returns:'Service returns reported',duration:'Paired visit duration variance'});
export const sampleFloor=5;
const finite=x=>Number.isSafeInteger(x)&&x>=0;
const activeEnd=new Set(['completed','billed']);
const compare=(a,b)=>String(a).localeCompare(String(b),'en-US');
const rate=(n,d)=>d>0?n/d:null;
const validRange=(d,a,b)=>d&&d>=a&&d<=b;
const sumMoney=x=>{const sum=x.reduce((n,i)=>n+BigInt(i),0n);if(sum>BigInt(Number.MAX_SAFE_INTEGER)||sum<BigInt(Number.MIN_SAFE_INTEGER))throw RangeError('Analytics amount exceeds workbook range.');return Number(sum);};
const groupBy=(rows,key)=>{const g=new Map();for(const r of rows){const k=key(r);if(!g.has(k))g.set(k,[]);g.get(k).push(r);}return g;};
const orderGroup=([a],[b])=>compare(a,b);

export function validateAnalyticsSettings(s){
 const list=s.settings.analyticsWidgets;
 if(list===undefined)return s;
 if(!Array.isArray(list)||list.length>Object.keys(widgets).length||
  list.some(k=>!Object.hasOwn(widgets,k))||new Set(list).size!==list.length)throw Error('Invalid analytics widgets.');
 return s;
}
export function reduceAnalytics(s,{type,data:d}){
 if(type!=='analytics.widget')return false;
 if(!d||!Object.hasOwn(widgets,d.key)||typeof d.visible!=='boolean')throw Error('Invalid dashboard supplement.');
 validateAnalyticsSettings(s);
 const set=new Set(s.settings.analyticsWidgets??[]);
 if(d.visible)set.add(d.key);else set.delete(d.key);
 s.settings.analyticsWidgets=Object.keys(widgets).filter(k=>set.has(k));
 return true;
}

const orderedDurations=xs=>[...xs].sort((a,b)=>a-b);
function percentile(sorted,p){
 if(sorted.length<sampleFloor)return null;
 const at=(sorted.length-1)*p,i=Math.floor(at),weight=at-i;
 return sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*weight;
}
function durationGroups(items,key){
 return [...groupBy(items,key)].sort(orderGroup).map(([name,rows])=>{
  const paired=rows.filter(x=>x.planned!=null&&x.actual!=null);
  const observed=orderedDurations(paired.map(r=>r.actual));
  const planned=paired.reduce((n,x)=>n+x.planned,0), actual=paired.reduce((n,x)=>n+x.actual,0);
  return {name,count:rows.length,paired:paired.length,omitted:rows.length-paired.length,
    planned:paired.length?planned:null,actual:paired.length?actual:null,variance:paired.length?actual-planned:null,
    medianActual:percentile(observed,.5),typicalLow:percentile(observed,.25),typicalHigh:percentile(observed,.75),visitIds:rows.map(r=>r.id)};
 });
}
const monthKey=(d,shift)=>{
 const m=new Date(d.slice(0,7)+'-01T12:00:00Z');m.setUTCMonth(m.getUTCMonth()+shift);return m.toISOString().slice(0,7);
};

function ledgerRows(rows,metric,outcomes){
 return [...groupBy(rows,outcomes)].sort(orderGroup).map(([name,jobs])=>{
  const ms=jobs.map(j=>metric.get(j.id));
  const missingRevenue=ms.filter(m=>m.revenueCents==null).length;
  const missingCost=ms.filter(m=>m.actualCostCents==null).length;
  const revenue=missingRevenue?null:sumMoney(ms.map(m=>m.revenueCents));
  const result=missingRevenue||missingCost?null:sumMoney(ms.map(m=>m.grossResultCents));
  return {name,jobIds:jobs.map(j=>j.id),count:jobs.length,revenue,
   cost:missingCost?null:sumMoney(ms.map(m=>m.actualCostCents)),result,margin:revenue>0&&result!=null?rate(result,revenue):null,missingRevenue,missingCost};
 });
}

export function summarizeAnalytics(s,u,today,now=new Date(),overrides={}){
 const dates=dateRange(u,today),{from,to,priorFrom,priorTo}=dates;
 const zone=s.settings.zone, fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}), localCache=new Map();
 const local=x=>{if(!x)return '';if(x.length===10)return x;if(localCache.has(x))return localCache.get(x);
   const t=Date.parse(x),d=Number.isFinite(t)?fmt.format(t):'';localCache.set(x,d);return d;};
 const jobs=new Map(s.jobs.map(j=>[j.id,j])),team=new Map(s.team.map(p=>[p.id,p]));
 const names=new Map(s.customers.map(c=>[c.id,c.name]));
 const inNow=x=>validRange(local(x),from,to), inPrior=x=>validRange(local(x),priorFrom,priorTo);
 const currentDone=s.jobs.filter(j=>activeEnd.has(j.status)&&inNow(j.completedAt));
 const visitBase=s.visits.filter(v=>v.status==='completed'&&jobs.has(v.jobId)&&jobs.get(v.jobId).status!=='cancelled');
 const lackingCompletionDate=visitBase.filter(v=>!local(v.completedAt)).length;
 const visits=visitBase.filter(v=>inNow(v.completedAt)).map(v=>{
  const j=jobs.get(v.jobId),planned=(Date.parse(v.end)-Date.parse(v.start))/60_000;
  return {id:v.id,jobId:j.id,category:j.category||'Uncategorized',team:v.teamId?team.get(v.teamId)?.name??'Professional record unavailable':'Unassigned',
   categoryLabel:j.category||'Uncategorized',professionalId:v.teamId??null,
   planned:finite(planned)&&planned>0?planned:null,actual:finite(v.actualMinutes)?v.actualMinutes:null,completedAt:v.completedAt};
 });
 const totalDuration=durationGroups(visits,()=> 'All completed visits')[0]??{count:0,paired:0,omitted:0,planned:null,actual:null,variance:null,medianActual:null,typicalLow:null,typicalHigh:null,visitIds:[]};
 const quote=(condition)=>{
  const rows=s.estimates.filter(e=>condition(e.createdAt)).map(e=>({id:e.id,title:e.title,status:e.status,jobId:e.jobId,createdAt:e.createdAt}));
  const converted=rows.filter(e=>e.status==='converted'&&jobs.has(e.jobId)), accepted=rows.filter(e=>e.status==='accepted');
  return {rows,total:rows.length,converted:converted.length,awaitingConversion:accepted.length,rate:rate(converted.length,rows.length)};
 };
 const assurance=readAssurance(s);
 const expiry=SHIFT(today,30);
 const warranties=assurance.warranties.filter(w=>w.start&&w.end&&w.start<=today&&today<=w.end);
 const expiringWarranties=warranties.filter(w=>w.end<=expiry).sort((a,b)=>compare(a.end,b.end));
 const relevant=assurance.returns.filter(x=>inNow(x.reportedOn)), relevantPrior=assurance.returns.filter(x=>inPrior(x.reportedOn));
 const resultJobs=new Map(currentDone.map(j=>[j.id,j]));
 for(const r of relevant){const j=jobs.get(r.jobId);if(j)resultJobs.set(j.id,j);}
 const metric= new Map(jobMetricsAll(s,[...resultJobs.values()]).map(x=>[x.jobId,x]));
 const returns=relevant.map(r=>({...r,status:jobs.get(r.jobId)?.status??'—',category:jobs.get(r.originalJobId)?.category||'Uncategorized',
  knownCost:metric.get(r.jobId)?.knownCostCents??null,reviewedCost:metric.get(r.jobId)?.actualCostCents??null}));
 const knownReturnCost=returns.filter(x=>x.knownCost!=null);
 const costs={reported:returns.length,linkedWarranty:returns.filter(r=>!!r.warrantyId).length,
  reviewed:returns.filter(r=>r.reviewedCost!=null).length,
  partial:returns.some(r=>r.reviewedCost==null),knownCost:knownReturnCost.length?sumMoney(knownReturnCost.map(r=>r.knownCost)):null,
  reviewedCost:returns.length&&!returns.some(r=>r.reviewedCost==null)?sumMoney(returns.map(r=>r.reviewedCost)):null,
  priorReported:relevantPrior.length};
 const groupsBy=['customer','professional'].includes(u.anaGroup)?u.anaGroup:'category';
 const contributors=new Map(), finishedIds=new Set(currentDone.map(j=>j.id));
 // Whole-job revenue never follows two people. Use all assigned,
 // non-cancelled visits for the job, not just one selected visit.
 if(groupsBy==='professional')for(const v of s.visits){
  if(v.status==='cancelled'||!v.teamId||!finishedIds.has(v.jobId))continue;
  if(!contributors.has(v.jobId))contributors.set(v.jobId,new Set());
  contributors.get(v.jobId).add(v.teamId);
 }
 const keyFor=j=>{
  if(groupsBy==='category')return j.category||'Uncategorized';
  if(groupsBy==='customer')return j.customerId;
  const ids=contributors.get(j.id);
  return !ids?'unassigned':ids.size>1?'shared':'staff:'+ids.values().next().value;
 };
 // Keys preserve IDs even if customer or employee names are shared.
 const label=key=>groupsBy==='category'?key:groupsBy==='customer'?(names.get(key)??'Customer record unavailable'):
  key==='unassigned'?'Unassigned work':key==='shared'?'Shared work':team.get(key.slice(6))?.name??'Professional record unavailable';
 const earnings=ledgerRows(currentDone,metric,keyFor).map(x=>({...x,label:label(x.name)}));
 const canceled=(condition)=>{
  const cohort=s.jobs.filter(j=>condition(j.createdAt));
  return {created:cohort.length,count:cohort.filter(j=>j.status==='cancelled').length};
 };
 const months=new Map(), first=new Map();
 for(const [key,rows,date] of [
  ['completed',s.jobs.filter(j=>activeEnd.has(j.status)),x=>x.completedAt],
  ['started',s.jobs,x=>x.createdAt],
  ['returns',assurance.returns,x=>x.reportedOn]
 ]){
  for(const r of rows){const d=local(date(r));if(!d||d>today)continue;const mo=d.slice(0,7);if(!first.has(key)||mo<first.get(key))first.set(key,mo);
   if(!months.has(mo))months.set(mo,{completed:0,started:0,returns:0});months.get(mo)[key]++;
  }
 }
 // Keep the currently incomplete civil month out of month-over-month counts.
 const monthly=Array.from({length:12},(_,i)=>{
  const m=monthKey(today,i-12),prior=monthKey(today,i-24);
  const value=(mo,k)=>first.has(k)&&mo>=first.get(k)?months.get(mo)?.[k]??0:null;
  return {month:m,prior,completed:value(m,'completed'),started:value(m,'started'),returns:value(m,'returns'),previousCompleted:value(prior,'completed')};
 });
 const dash=overrides.dashboard??summarizeDashboard(s,u,today,now);
 return {dates,totalDuration,byCategory:durationGroups(visits,x=>x.category),byTeam:durationGroups(visits,x=>x.professionalId||'').map(r=>({...r,label:team.get(r.name)?.name??'Unassigned'})),
  lackingCompletionDate,visits,quote:quote(inNow),priorQuote:quote(inPrior),returns,returnCosts:costs,activeWarranties:warranties.length,expiringWarranties,earnings,groupsBy,
  cancelled:canceled(inNow),priorCancelled:canceled(inPrior),monthly,capacity:dash.currentCapacity,priorCapacity:dash.priorCapacity};
}

export function analyticsSupplementValues(s,u,today,dashboard){
 const selected=(s.settings.analyticsWidgets??[]).filter(x=>Object.hasOwn(widgets,x));
 if(!selected.length)return [];
 const r=summarizeAnalytics(s,u,today,new Date(),{dashboard});
 return selected.map(key=>({key,label:widgets[key],value:({
  capacity:r.capacity.percent==null?'Not available':r.capacity.percent.toFixed(1)+'%',
  conversion:r.quote.rate==null?'Not available':(r.quote.rate*100).toFixed(1)+'%',
  returns:String(r.returnCosts.reported),
  duration:r.totalDuration.variance==null?'Not available':(r.totalDuration.variance>0?'+':'')+r.totalDuration.variance+' min'
 })[key]}));
}

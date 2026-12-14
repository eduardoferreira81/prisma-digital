import {inventory,jobMetricsAll,receivables,financialSummary} from './finance.mjs';
import {maintenanceSummary,workWindows,resolveLocalTime} from './schedule.mjs';
import {capacity} from './planning-core.mjs';

const MS=86400000, MIN=60000;
const CLOSED=new Set(['completed','billed','cancelled']);
export const SHIFT=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*MS).toISOString().slice(0,10);
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&SHIFT(d,0)===d;
const dayBetween=(d,a,b)=>d&&d>=a&&d<=b;
const mkDays=(from,count)=>Array.from({length:count},(_,i)=>SHIFT(from,i));
const countDays=(a,b)=>(Date.parse(b)-Date.parse(a))/MS+1;
const localDateTime=(zone,opts)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',...opts});
function safeSum(arr){
 let sum=0n;for(const cents of arr)sum+=BigInt(cents);
 if(sum>BigInt(Number.MAX_SAFE_INTEGER)||sum<BigInt(Number.MIN_SAFE_INTEGER))throw new RangeError('Dashboard total exceeds currency limits.');
 return Number(sum);
}
export function dateRange(u,today){
 const days=u.dashRange==='28'?28:7;
 const range=u.dashRange==='custom'?'custom':String(days);
 const from=range==='custom'&&u.dashFrom?u.dashFrom:SHIFT(today,1-days), to=range==='custom'&&u.dashTo?u.dashTo:today;
 if(!validDay(from)||!validDay(to)||from<'1901-01-01'||to>'9998-12-31'||countDays(from,to)<1||countDays(from,to)>31)
  throw new RangeError('Choose a valid period of 1 to 31 days, with the start on or before the end.');
 const length=countDays(from,to);
 return {range,from,to,length,priorFrom:SHIFT(from,-length),priorTo:SHIFT(from,-1)};
}
export function summarizeDashboard(s,u,today,now=new Date()){
 const dates=dateRange(u,today);
 const {from,to,length,priorFrom,priorTo}=dates;
 const day=validDay(u.dashDate)?u.dashDate:today;
 const zone=s.settings.zone, fmt=localDateTime(zone,{});
 const memo=new Map();
 const local=d=>{if(typeof d!=='string'||!d)return '';if(validDay(d))return d;if(memo.has(d))return memo.get(d);const t=Date.parse(d);const x=Number.isFinite(t)?fmt.format(t):'';memo.set(d,x);return x;};
 const jobs=new Map(s.jobs.map(j=>[j.id,j]));
 const people=new Map(s.team.map(t=>[t.id,t]));
 const active=s.team.filter(t=>!t.archived);
 const liveVisits=s.visits.filter(v=>v.status!=='cancelled'&&jobs.has(v.jobId)&&jobs.get(v.jobId).status!=='cancelled');
 const boundaries=new Map();
 const midnight=d=>{
  if(boundaries.has(d))return boundaries.get(d);
  // Midnight can be skipped by a civil-clock transition. Find the first
  // representable minute without assigning a UTC instant to a nonexistent wall time.
  for(let i=0;i<1440;i++){
   const hm=String(Math.floor(i/60)).padStart(2,'0')+':'+String(i%60).padStart(2,'0');
   try{const value=Date.parse(resolveLocalTime(d+'T'+hm,zone,'earlier'))/MIN;boundaries.set(d,value);return value;}
   catch{}
  }
  const value=Date.parse(resolveLocalTime(SHIFT(d,1)+'T00:00',zone,'earlier'))/MIN;
  boundaries.set(d,value);return value;
 };
 const dayLow=midnight(day)*MIN, dayHigh=midnight(SHIFT(day,1))*MIN;
 const appts=dayHigh>dayLow?liveVisits.filter(v=>Date.parse(v.start)<dayHigh&&Date.parse(v.end)>dayLow).sort((a,b)=>a.start.localeCompare(b.start)):[];
 const unassigned=appts.filter(v=>!v.teamId&&v.status!=='completed');
 const open=s.requests.filter(r=>r.status==='open'||r.status==='follow_up');
 const openPast=new Set(liveVisits.filter(v=>v.status!=='completed'&&Date.parse(v.end)<+now).map(v=>v.jobId));
 const overdue=s.jobs.filter(j=>!CLOSED.has(j.status)&&((j.maintenanceDueDate&&j.maintenanceDueDate<today)||openPast.has(j.id)));
 const done=s.jobs.filter(j=>j.status==='completed'||j.status==='billed');
 const ar=receivables(s,{today}).filter(i=>i.balanceCents!==0);
 const metrics=jobMetricsAll(s,done), metricsByJob=new Map(metrics.map(m=>[m.jobId,m]));
 const unbilled=metrics.filter(m=>m.unbilledCents>0);
 const billedCurrent=s.invoices.filter(x=>dayBetween(local(x.at),from,to));
 const cashCurrent=s.receipts.filter(x=>dayBetween(local(x.at),from,to));
 // Keep every ledger row for jobs with completions or activity in either
 // window, including out-of-period reversals needed for cohort balances.
 const financeIds=new Set(done.filter(j=>dayBetween(local(j.completedAt),priorFrom,to)).map(j=>j.id));
 for(const x of [...s.invoices,...s.receipts]) if(dayBetween(local(x.at),priorFrom,to))financeIds.add(x.jobId);
 const financeState={...s,jobs:s.jobs.filter(j=>financeIds.has(j.id)),
  invoices:s.invoices.filter(r=>financeIds.has(r.jobId)),receipts:s.receipts.filter(r=>financeIds.has(r.jobId)),
  costs:s.costs.filter(r=>financeIds.has(r.jobId)),movements:s.movements.filter(r=>financeIds.has(r.jobId))};
 // This local subset intentionally computes period-only indicators. Global
 // outstanding shown at the top is independently calculated from full AR.
 const finance=(a,b)=>{
  const {recognizedRevenueCents,resultCents,missingCostJobs,billedActivityCents,cashActivityCents}=financialSummary(financeState,{from:a,to:b});
  return {recognizedRevenueCents,resultCents,missingCostJobs,billedActivityCents,cashActivityCents};
 };
 const current=finance(from,to),prior=finance(priorFrom,priorTo);
 const groups=new Map(),ops=new Map(),minTime=midnight(priorFrom)*MIN,maxTime=midnight(SHIFT(to,1))*MIN;
 for(const v of liveVisits){
  const a=Date.parse(v.start),b=Date.parse(v.end),pad=(v.travelMinutes??0)*MIN;
  if(v.teamId&&a-pad<maxTime&&b+pad>minTime){
   const g=groups.get(v.teamId)??[];if(!groups.has(v.teamId))groups.set(v.teamId,g);
   const lo=Math.floor((a-pad)/MIN), hi=Math.ceil((b+pad)/MIN);
   if(Number.isSafeInteger(lo)&&Number.isSafeInteger(hi)&&lo<hi)g.push([lo,hi]);
  }
  if(a>=midnight(from)*MIN&&a<maxTime){
   const d=local(v.start),g=ops.get(d)??{visits:0,complete:0};g.visits++;g.complete+=v.status==='completed'?1:0;ops.set(d,g);
  }
 }
 const capacityFor=(a,b)=>{
  const days=mkDays(a,countDays(a,b));
  let available=0,occupied=0,outside=0,known=0,unknown=0;
  const rows=[];
  for(const person of active){
   if(person.workingHours==null){unknown++;rows.push({id:person.id,name:person.name,available:null,occupied:null,outside:null});continue;}
   known++;
   const leave=(person.timeOff??[]).map(x=>[Math.floor(Date.parse(x.start)/MIN),Math.ceil(Date.parse(x.end)/MIN)]).filter(([x,y])=>Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&x<y);
   const assigned=groups.get(person.id)??[];
   let aMinutes=0,oMinutes=0,over=0;
   for(const d of days){
    const low=midnight(d),high=midnight(SHIFT(d,1));
    if(low>=high)continue;
    const slots=workWindows(person,d,zone).map(([x,y])=>[Math.ceil(x/MIN),Math.floor(y/MIN)]).filter(([x,y])=>x<y);
    const inDay=assigned.filter(([x,y])=>x<high&&y>low);
    const windows=capacity({period:[low,high],working:slots,leave,assigned:inDay});
    aMinutes+=windows.net;oMinutes+=windows.occupied;over+=windows.overhang;
   }
   available+=aMinutes;occupied+=oMinutes;outside+=over;
   rows.push({id:person.id,name:person.name,available:aMinutes,occupied:oMinutes,outside:over});
  }
  return {available:known?available:null,occupied:known?occupied:null,outside:known?outside:null,known,unknown,percent:available?100*occupied/available:null,rows};
 };
 const currentCapacity=capacityFor(from,to),priorCapacity=capacityFor(priorFrom,priorTo);
 const bucketSize=Math.ceil(length/7),trend=[];
 for(let i=0;i<length;i+=bucketSize){
  const dates=mkDays(SHIFT(from,i),Math.min(bucketSize,length-i));
  const period={from:dates[0],to:dates.at(-1)};
  const m=length<=bucketSize?current:finance(period.from,period.to);
  trend.push({...period,visits:dates.reduce((n,d)=>n+(ops.get(d)?.visits??0),0),
    complete:dates.reduce((n,d)=>n+(ops.get(d)?.complete??0),0),
    recognizedRevenueCents:m.recognizedRevenueCents,billedActivityCents:m.billedActivityCents,cashActivityCents:m.cashActivityCents});
 }
 const completed=(a,b)=>done.filter(j=>dayBetween(local(j.completedAt),a,b));
 return {dates,day,zone,jobs,people,appts,unassigned,open,overdue,ar,unbilled,current,prior,trend,currentCapacity,priorCapacity,
  completedCurrent:completed(from,to),completedPrior:completed(priorFrom,priorTo),metricsByJob,
  billedCurrent,cashCurrent,outstanding:safeSum(ar.map(r=>r.balanceCents)),
  lowStock:inventory(s).filter(r=>r.lowStock),
  maintenance:maintenanceSummary(s,today).filter(r=>r.status==='active'&&r.nextDate&&r.nextDate<=SHIFT(today,14))};
}

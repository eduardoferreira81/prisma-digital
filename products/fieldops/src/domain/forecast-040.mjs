import {SHIFT,validDay} from './dashboard-020.mjs';
import {reviewDispatch} from './dispatch-planning.mjs';
export const planningSampleMinimum=8, planningDayMinimum=3;
export const planningHorizonOptions=Object.freeze([30,90,180]);
const DAY=86_400_000;
const quantile=(a,p)=>{const at=(a.length-1)*p,i=Math.floor(at);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(at-i);};
const units=(w,n)=>w.reduce((sum,[a,b])=>sum+Math.floor((b-a)/n),0);
export function localPlanningEstimate(s,{today,days=90,category='',planningDay=SHIFT(today,1)}){
 if(!validDay(today)||!validDay(planningDay)||!planningHorizonOptions.includes(days)||
    planningDay<=today||Date.parse(planningDay)-Date.parse(today)>30*DAY||typeof category!=='string'||category.length>120)
   throw Error('Choose a planning day between tomorrow and 30 days from now, and a supported historical window.');
 const to=SHIFT(today,-1),from=SHIFT(to,1-days);
 const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:s.settings.zone,year:'numeric',month:'2-digit',day:'2-digit'});
 const jobs=new Map(s.jobs.map(j=>[j.id,j]));
 const observations=[], observedDays=new Set();
 let missingTime=0,invalidDuration=0;
 for(const v of s.visits){
   const j=jobs.get(v.jobId);
   if(v.status!=='completed'||!j||j.status==='cancelled'||(category&&category!==(j.category||'Uncategorized')))continue;
   const stamp=Date.parse(v.completedAt);
   if(!Number.isFinite(stamp)){missingTime++;continue;}
   const day=formatter.format(stamp);
   if(day<from||day>to)continue;
   if(!Number.isInteger(v.actualMinutes)||v.actualMinutes<=0||v.actualMinutes>1440){invalidDuration++;continue;}
   observations.push(v.actualMinutes);observedDays.add(day);
 }
 const n=observations.length, distinctDays=observedDays.size;
 observations.sort((a,b)=>a-b);
 const duration=n>=planningSampleMinimum&&distinctDays>=planningDayMinimum?
   Object.fromEntries(Object.entries({median:.5,p25:.25,p75:.75,low:.1,high:.9}).map(([k,p])=>[k,quantile(observations,p)])):null;
 if(duration)duration.iqr=duration.p75-duration.p25;
 const staff=reviewDispatch(s,{date:planningDay}).available;
 const known=staff.filter(p=>p.known);
 const freeMinutes=known.length?known.reduce((sum,p)=>sum+p.free,0):null;
 const scenario=known.length&&duration?{
   low:known.reduce((n,p)=>n+units(p.windows,Math.ceil(duration.high)),0),
   median:known.reduce((n,p)=>n+units(p.windows,Math.ceil(duration.median)),0),
   high:known.reduce((n,p)=>n+units(p.windows,Math.ceil(duration.low)),0)
 }:null;
 return {from,to,days,planningDay,n,distinctDays,missingTime,invalidDuration,duration,scenario,freeMinutes,staff:staff.length,knownStaff:known.length};
}

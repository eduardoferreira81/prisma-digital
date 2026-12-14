import {reduce as work} from './work.mjs';
import {recurrenceDate} from './schedule.mjs';
import {jobMetricsAll} from './finance.mjs';

const blank=()=>({format:1,agreements:[],warranties:[],returns:[]});
const ensure=(condition,message)=>{if(!condition)throw Error(message)};
const txt=(v,n,max,required=true)=>{
  if(v==null&&!required)return '';
  ensure(typeof v==='string'&&v.trim().length<=max&&(!required||v.trim()),'Invalid '+n+'.');
  return v.trim();
};
const day=(v,n)=>{
  ensure(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&v<='9998-12-30'&&
    Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Invalid '+n+'.');
  return v;
};
const integer=(v,n,min=0,max=Number.MAX_SAFE_INTEGER)=>{
  ensure(Number.isSafeInteger(v)&&v>=min&&v<=max,'Invalid '+n+'.');return v;
};
const usageKey=v=>v.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const find=(rows,id,n)=>{const e=rows.find(x=>x.id===id);ensure(e,n+' not found.');return e;};
const isDone=j=>['completed','billed'].includes(j.status);
const assertKeys=(x,allowed,message)=>{
  ensure(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===allowed.length&&
    allowed.every(k=>Object.hasOwn(x,k)),message);
};
const isoStamp=v=>ensure(typeof v==='string'&&/Z$/.test(v)&&Number.isFinite(Date.parse(v))&&
  new Date(v).toISOString()===v,'Invalid audit timestamp.');
const belongs=(a,b)=>a.customerId===b.customerId&&a.locationId===b.locationId&&
  (!a.assetId||!b.assetId||a.assetId===b.assetId);
const note=(s,ctx,type,id,detail)=>s.history.push({id:ctx.id(),at:ctx.now(),type,entityId:id,note:detail});
export const readAssurance=s=>s.serviceAssurance??blank();
const populated=s=>s.serviceAssurance??=blank();
const termFor=(record,due)=>record.terms.find(t=>t.start<=due&&t.end>=due);
const planned=j=>j.maintenanceDueDate??j.maintenanceDate;

function agreementTerm(d,ctx){
  const start=day(d.start,'agreement start date'),end=day(d.end,'agreement end date');
  ensure(end>=start,'Agreement end cannot precede its start.');
  return {start,end,services:txt(d.services,'included services',2000),conditions:txt(d.conditions,'recorded conditions',3000,false),
    maxOrders:d.maxOrders==null?null:integer(d.maxOrders,'maximum orders',1,10000),recordedAt:ctx.now()};
}
function warrantyFields(d,job,ctx){
  const start=day(d.start,'warranty start date'),end=day(d.end,'warranty end date');
  ensure(end>=start,'Warranty end cannot precede its start.');
  return {id:ctx.id(),jobId:job.id,reference:txt(d.reference,'warranty reference',100),start,end,
    scope:txt(d.scope,'warranty note',2500),recordedAt:ctx.now()};
}
export function reduceAssurance(s,{type,data:d={}},ctx) {
  if(!type.startsWith('assurance.'))return false;
  const data=populated(s);
  switch(type){
   case 'assurance.add-agreement': {
    const plan=find(s.plans,d.planId,'Maintenance plan');
    ensure(plan.status!=='cancelled','Cannot attach an agreement to a canceled plan.');
    ensure(!data.agreements.some(x=>x.planId===plan.id),'This maintenance plan already has an agreement.');
    const first=agreementTerm(d,ctx);
    // Initial terms must accommodate the next unprocessed occurrence; no hidden cursor edit.
    const upcoming=recurrenceDate(plan.startDate,plan.interval,plan.unit,plan.cursor);
    const plannedUpcoming=plan.exceptions.find(e=>e.date===upcoming)?.nextDate??upcoming;
    ensure(first.start<=plannedUpcoming&&first.end>=plannedUpcoming,'Choose a term that includes the plan’s next unprocessed occurrence.');
    const row={id:ctx.id(),planId:plan.id,title:txt(d.title,'agreement title',150),terms:[first]};
    data.agreements.push(row);note(s,ctx,type,row.id,'Recorded maintenance agreement for plan '+plan.id+'.');break;
   }
   case 'assurance.renew': {
    const row=find(data.agreements,d.id,'Maintenance agreement');
    const plan=find(s.plans,row.planId,'Maintenance plan');
    ensure(plan.status!=='cancelled','Cannot renew against a canceled plan.');
    ensure(row.terms.length<200,'Agreement renewal history limit reached.');
    const renewal=agreementTerm(d,ctx),latest=row.terms.at(-1);
    const next=recurrenceDate(latest.end,1,'days',1);
    ensure(renewal.start===next,'A renewal must begin the day after the previous term. Use a new maintenance plan for a gap.');
    row.terms.push(renewal);note(s,ctx,type,row.id,'Renewed through '+renewal.end+'.');break;
   }
   case 'assurance.add-warranty': {
    const origin=find(s.jobs,d.jobId,'Original work order');
    ensure(isDone(origin),'Warranty records require a completed original work order.');
    ensure(!data.returns.some(r=>r.jobId===origin.id),'Select an original service, not a return order.');
    const row=warrantyFields(d,origin,ctx);
    ensure(!data.warranties.some(x=>usageKey(x.reference)===usageKey(row.reference)),'Warranty reference already exists.');
    data.warranties.push(row);note(s,ctx,type,row.id,'Recorded warranty information; coverage not determined.');break;
   }
   case 'assurance.return': {
    const origin=find(s.jobs,d.originalJobId,'Original work order');
    ensure(isDone(origin)&&!data.returns.some(r=>r.jobId===origin.id),'Select a completed original service, not a return order.');
    const warranty=d.warrantyId?find(data.warranties,d.warrantyId,'Warranty record'):null;
    ensure(!warranty||warranty.jobId===origin.id,'Warranty record belongs to a different work order.');
    const reference=txt(d.reference,'return reference',100),reason=txt(d.reason,'return reason',2500);
    ensure(!data.returns.some(r=>usageKey(r.reference)===usageKey(reference)),'Return reference already exists.');
    const reportedOn=day(d.reportedOn,'reported date');
    ensure(!origin.completedAt||reportedOn>=localDate(s,origin.completedAt),'Reported date cannot precede completion of the original service.');
    work(s,{type:'job.add',data:{title:txt(d.title,'return title',150),customerId:origin.customerId,locationId:origin.locationId,
      assetId:origin.assetId,category:'Service return',scope:reason,amountCents:d.amountCents==null?null:integer(d.amountCents,'estimated return revenue')}},ctx);
    const job=s.jobs.at(-1);
    const row={id:ctx.id(),jobId:job.id,originalJobId:origin.id,warrantyId:warranty?.id??null,reference,reportedOn,reason,recordedAt:ctx.now()};
    data.returns.push(row);note(s,ctx,type,row.id,'Created return work order '+job.id+'; no expense or invoice recorded.');break;
   }
   default:return false;
  }
  validateAssurance(s);
  return true;
}
function localDate(s,value){
 return new Intl.DateTimeFormat('en-CA',{timeZone:s.settings.zone,calendar:'gregory',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
}
/** Called after domain actions and before committing. If a request exceeds a term or an order cap,
    reject the entire batch, including the maintenance-plan cursor update. */
export function guardAssuranceAction(before,after,type,d){
 if(!before.serviceAssurance||!['plan.generate','job.add'].includes(type))return;
 const affected=type==='plan.generate'?d.id:d.maintenancePlanId;
 const record=before.serviceAssurance.agreements.find(a=>a.planId===affected);
 if(!record)return;
 const known=new Set(before.jobs.map(j=>j.id));
 const generated=after.jobs.filter(j=>!known.has(j.id)&&j.maintenancePlanId===affected);
 for(const j of generated){
   ensure(termFor(record,planned(j)),'A generated occurrence is outside the recorded agreement terms. Use a cutoff within the term or record a renewal.');
 }
 checkAgreementCaps(after.jobs.filter(j=>j.maintenancePlanId===affected),record);
}
function checkAgreementCaps(jobs,a){
 const counts=new Map();
 for(const j of jobs) if(j.status!=='cancelled'){
   const term=termFor(a,planned(j));
   if(term?.maxOrders!=null){
    const count=(counts.get(term)??0)+1;
    ensure(count<=term.maxOrders,'This action exceeds the recorded agreement order limit. No work orders were saved.');
    counts.set(term,count);
   }
 }
}
export function validateAssurance(s){
 if(!Object.hasOwn(s,'serviceAssurance'))return s;
 const d=s.serviceAssurance;
 assertKeys(d,['format','agreements','warranties','returns'],'Invalid service assurance workspace.');
 ensure(d.format===1&&[d.agreements,d.warranties,d.returns].every(x=>Array.isArray(x)&&x.length<=150000),'Invalid service assurance workspace.');
 const jobs=new Map(s.jobs.map(j=>[j.id,j])), plans=new Map(s.plans.map(p=>[p.id,p])), byPlan=new Map();
 for(const j of s.jobs) if(j.maintenancePlanId){if(!byPlan.has(j.maintenancePlanId))byPlan.set(j.maintenancePlanId,[]);byPlan.get(j.maintenancePlanId).push(j);}
 const idset=new Set(), planIds=new Set(), refs=new Set(), linked=new Set();
 const idCheck=id=>{txt(id,'service assurance ID',100);ensure(!idset.has(id),'Duplicate assurance record.');idset.add(id);};
 for(const a of d.agreements){
   assertKeys(a,['id','planId','title','terms'],'Invalid maintenance agreement.');
   idCheck(a.id);txt(a.title,'agreement title',150);
   ensure(plans.has(a.planId)&&!planIds.has(a.planId)&&Array.isArray(a.terms)&&a.terms.length>0&&a.terms.length<=200,'Invalid agreement plan or terms.');
   planIds.add(a.planId);
   for(const [i,t] of a.terms.entries()){
     assertKeys(t,['start','end','services','conditions','maxOrders','recordedAt'],'Invalid agreement term.');
     isoStamp(t.recordedAt);
     agreementTerm(t,{now:()=>t.recordedAt});
     if(i)ensure(recurrenceDate(a.terms[i-1].end,1,'days',1)===t.start,'Agreement terms must be consecutive.');
   }
   checkAgreementCaps(byPlan.get(a.planId)??[],a);
 }
 for(const w of d.warranties){
   assertKeys(w,['id','jobId','reference','start','end','scope','recordedAt'],'Invalid warranty record.');
   idCheck(w.id);isoStamp(w.recordedAt);
   const job=jobs.get(w.jobId);
   ensure(job&&isDone(job),'Warranty original work order is missing.');
   warrantyFields(w,job,{id:()=>w.id,now:()=>w.recordedAt});
   const ref='w:'+usageKey(w.reference);ensure(!refs.has(ref),'Duplicate warranty reference.');refs.add(ref);
 }
 const warrantyMap=new Map(d.warranties.map(w=>[w.id,w]));
 for(const r of d.returns){
   assertKeys(r,['id','jobId','originalJobId','warrantyId','reference','reportedOn','reason','recordedAt'],'Invalid service return record.');
   idCheck(r.id);isoStamp(r.recordedAt);day(r.reportedOn,'reported date');txt(r.reason,'return reason',2500);txt(r.reference,'return reference',100);
   const job=jobs.get(r.jobId),source=jobs.get(r.originalJobId);
   ensure(job&&source&&job!==source&&isDone(source)&&belongs(source,job)&&job.assetId===source.assetId&&job.category==='Service return','Invalid original or return work order.');
   ensure(!r.warrantyId||warrantyMap.get(r.warrantyId)?.jobId===source.id,'Invalid linked warranty record.');
   const ref='r:'+usageKey(r.reference);ensure(!refs.has(ref),'Duplicate service return reference.');refs.add(ref);
   ensure(!linked.has(r.jobId),'Return work order already linked.');linked.add(r.jobId);
 }
 for(const r of d.returns)ensure(!linked.has(r.originalJobId),'A return order must point to an original service.');
 for(const w of d.warranties)ensure(!linked.has(w.jobId),'Warranty must point to an original service.');
 return s;
}
export function assuranceRegister(s,today){
 day(today,'reporting date');
 const data=readAssurance(s), plans=new Map(s.plans.map(r=>[r.id,r]));
 const jobsByPlan=new Map(),jobs=new Map();
 for(const j of s.jobs){
   jobs.set(j.id,j);
   if(j.maintenancePlanId){if(!jobsByPlan.has(j.maintenancePlanId))jobsByPlan.set(j.maintenancePlanId,[]);jobsByPlan.get(j.maintenancePlanId).push(j);}
 }
 const upcoming=d=>Date.parse(d)-Date.parse(today)<=30*86400000;
 const marker=(start,end)=>today<start?'not_started':today>end?'expired':upcoming(end)?'expiring':'active';
 const agreements=data.agreements.map(a=>{
   const plan=plans.get(a.planId),term=termFor(a,today)??(today<a.terms[0].start?a.terms[0]:a.terms.at(-1));
   const tracked=(jobsByPlan.get(a.planId)??[]).filter(j=>planned(j)>=term.start&&planned(j)<=term.end);
   const completed=tracked.filter(isDone).length,pending=tracked.filter(j=>!isDone(j)&&j.status!=='cancelled').length;
   return {...a,plan,term,status:plan?.status==='cancelled'?'cancelled':marker(term.start,term.end),completed,pending};
 });
 const warranties=data.warranties.map(w=>({...w,job:jobs.get(w.jobId),status:marker(w.start,w.end)}));
 const returnIds=new Set(data.returns.map(r=>r.jobId));
 const metrics=new Map((returnIds.size?jobMetricsAll(s,s.jobs.filter(j=>returnIds.has(j.id))):[]).map(m=>[m.jobId,m]));
 const returns=data.returns.map(r=>({...r,job:jobs.get(r.jobId),original:jobs.get(r.originalJobId),metrics:metrics.get(r.jobId)}));
 return {agreements,warranties,returns};
}

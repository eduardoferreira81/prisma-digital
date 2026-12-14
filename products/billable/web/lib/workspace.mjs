import {validateGapSchedule} from './calendar.mjs';
import {isTimeZone,localDay,workspaceTimeZone} from './periods.mjs';
const arrays=['clients','projects','entries','expenses','invoices','activities','favorites','rates','scenarios','audit'];
const currencies=['USD','CAD','GBP','EUR','AUD','NZD','BRL'];
export const newId=()=>crypto.randomUUID();
export function emptyWorkspace(){return {schema:1,settings:{currency:'USD',timeZone:'UTC',defaultRateCents:null,defaultCostRateCents:null},timer:null,...Object.fromEntries(arrays.map(k=>[k,[]]))};}
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const qty=x=>Number.isSafeInteger(x)&&x>=0;
const money=x=>x==null||qty(x);
const text=(v,n=4000)=>typeof v==='string'&&v.length<=n;
function need(ok,why){if(!ok)throw new Error(why);}
export function validateWorkspace(data){
 need(obj(data)&&data.schema===1&&obj(data.settings)&&currencies.includes(data.settings.currency),'Unsupported Billable workspace.');
 if(data.settings.timeZone!=null)need(isTimeZone(data.settings.timeZone),'Invalid workspace time zone.');
 need(money(data.settings.defaultRateCents)&&money(data.settings.defaultCostRateCents)&&money(data.settings.targetRateCents),'Invalid workspace rates.');
 if(data.settings.companyLogo!=null)need(text(data.settings.companyLogo,700000)&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.settings.companyLogo),'Invalid company logo.');
 if(data.settings.rounding!=null)need(obj(data.settings.rounding)&&['none','nearest','up','down'].includes(data.settings.rounding.mode)&&qty(data.settings.rounding.incrementMs)&&data.settings.rounding.incrementMs>0,'Invalid rounding setting.');
 if(data.settings.gapSchedule!=null)validateGapSchedule(data.settings.gapSchedule);
 for(const key of arrays)need(Array.isArray(data[key])&&data[key].length<=(key==='entries'?250000:100000),'Invalid '+key+' list.');
 const ids=Object.fromEntries(['clients','projects','entries','expenses','invoices','activities'].map(key=>{
  const set=new Set();
  for(const item of data[key]){need(obj(item)&&text(item.id,200)&&item.id!==''&&!set.has(item.id),'Duplicate or invalid '+key+' identifier.');set.add(item.id);}
  return [key,set];
 }));
 for(const x of data.clients)need(text(x.name,200)&&x.name.trim(),'Client name is required.');
 for(const x of data.projects)need(ids.clients.has(x.clientId)&&text(x.name,200)&&x.name.trim()&&['hourly','fixed','nonbillable'].includes(x.pricing)&&[x.contractCents,x.rateCents,x.costRateCents,x.budgetMs,x.budgetCents].every(money),'Invalid project or contract.');
 for(const x of data.activities)need((!x.projectId||ids.projects.has(x.projectId))&&text(x.name,200)&&x.name.trim()&&money(x.rateCents)&&money(x.costRateCents),'Invalid activity.');
 for(const x of data.entries){
  need((x.projectId==null||x.projectId===''||ids.projects.has(x.projectId))&&qty(x.durationMs)&&x.durationMs>0&&money(x.rateCents)&&money(x.costRateCents)&&money(x.roundedMs),'Invalid time entry.');
  if(x.startMs!=null||x.endMs!=null)need(qty(x.startMs)&&qty(x.endMs)&&x.endMs>=x.startMs,'Invalid time interval.');
  if(x.intervals!=null){need(Array.isArray(x.intervals)&&x.intervals.length<=10000,'Invalid intervals.');let end=-1,sum=0;for(const i of x.intervals){need(obj(i)&&qty(i.startMs)&&qty(i.endMs)&&i.startMs>=end&&i.endMs>i.startMs,'Invalid interval sequence.');end=i.endMs;sum+=i.endMs-i.startMs;}if(x.intervals.length&&!x.reviewRequired)need(sum===x.durationMs&&x.startMs===x.intervals[0].startMs&&x.endMs===x.intervals.at(-1).endMs,'Time does not match its intervals.');}
 }
 for(const x of data.expenses)need(ids.projects.has(x.projectId)&&qty(x.cents)&&text(x.description)&&validDay(x.date)&&typeof x.reimbursable==='boolean','Invalid expense.');
 for(const x of data.invoices)need(ids.projects.has(x.projectId)&&validDay(x.date)&&validDay(x.dueDate)&&Array.isArray(x.lines)&&x.lines.length&&money(x.discountCents)&&Array.isArray(x.receipts),'Invalid billing record.');
 if(data.timer!=null){const t=data.timer;
  need(obj(t)&&['running','paused','review'].includes(t.status)&&obj(t.meta)&&(!t.meta.projectId||ids.projects.has(t.meta.projectId))&&qty(t.createdAtMs)&&Array.isArray(t.intervals)&&t.intervals.length<=10000,'Invalid timer.');
  if(t.status==='running')need(obj(t.active)&&qty(t.active.startMs)&&qty(t.active.durationMs)&&obj(t.active.last)&&qty(t.active.last.wallMs)&&qty(t.active.last.monoMs)&&text(t.active.last.sessionId,200)&&(t.active.last.powerEpoch==null||qty(t.active.last.powerEpoch)),'Invalid running timer checkpoint.');
  if(t.status!=='running')need(t.active==null,'Invalid stopped timer checkpoint.');
  let prior=-1;for(const i of t.intervals){need(obj(i)&&qty(i.startMs)&&qty(i.endMs)&&i.startMs>=prior&&i.endMs>i.startMs,'Invalid timer interval.');prior=i.endMs;}
 }
 return data;
}
function validDay(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;}
export function snapshotRates(data,projectId,activity='',day=localDay(Date.now(),workspaceTimeZone(data))){
 const p=data.projects.find(x=>x.id===projectId),c=data.clients.find(x=>x.id===p?.clientId),a=data.activities.find(x=>x.projectId===projectId&&x.name===activity);
 const find=(k)=>[a,p,c].find(x=>x?.[k]!=null)?.[k]??data.settings[k==='rateCents'?'defaultRateCents':'defaultCostRateCents']??null;
 const valid=data.rates.filter(x=>x.effectiveFrom<=day).sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom));
 return Object.fromEntries(['rateCents','costRateCents'].map(k=>{
  for(const [scope,id] of [['activity',a?.id],['project',p?.id],['client',c?.id],['workspace','']]){
   const values=valid.find(x=>x.scope===scope&&(x.scopeId??'')===id&&x[k]!=null);
   const base=scope==='activity'?a:scope==='project'?p:scope==='client'?c:null;
   if(values)return [k,values[k]];
   if(base?.[k]!=null)return [k,base[k]];
  }
  return [k,find(k)];
 }));
}
export function demoWorkspace(){
 const d=emptyWorkspace(),ms=Date.now(), day=new Date(ms).toISOString().slice(0,10);
 d.clients=[{id:'studio',name:'Northstar Studio'},{id:'alder',name:'Alder & Co.'}];
 d.projects=[{id:'brand',clientId:'studio',name:'Brand strategy',pricing:'hourly',rateCents:10000,costRateCents:3000,budgetMs:72e6},
 {id:'launch',clientId:'alder',name:'Launch retainer',pricing:'fixed',contractCents:100000,costRateCents:3000,budgetMs:126e6}];
 let cursor=ms-7*864e5;
 function work(id,projectId,h,billable,rateCents,activity){
  const startMs=cursor,endMs=cursor+h*36e5;cursor=endMs+36e5;
  d.entries.push({id,projectId,startMs,endMs,durationMs:endMs-startMs,intervals:[{startMs,endMs}],billable,rateCents,costRateCents:3000,activity,notes:''});
 }
 work('e1','brand',10,true,10000,'Design');work('e2','brand',2,false,10000,'Planning');work('e3','launch',40,true,null,'Delivery');
 d.expenses=[{id:'e-cost',projectId:'launch',date:day,cents:10000,reimbursable:false,description:'Research materials',category:'Materials'}];
 d.favorites=[{projectId:'brand',activity:'Design',billable:true}];
 return d;
}

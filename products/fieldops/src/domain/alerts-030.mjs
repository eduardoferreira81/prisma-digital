import {maintenanceSummary} from './schedule.mjs';
import {inventory} from './finance.mjs';
import {onOrderByLocation,scanStockControls} from './stock-control.mjs';

const groups=['maintenance','stock','warranty','pending'];
const dateStamp=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const inactive=new Set(['closed','converted','cancelled','completed','billed']);
function addDay(d,n){const at=new Date(d+'T12:00:00Z'); at.setUTCDate(at.getUTCDate()+n);return at.toISOString().slice(0,10);}
export function collectLocalAlerts(s,today,days=14){
 if(!dateStamp(today)||today<'1900-01-01'||today>'9998-12-01'||!Number.isInteger(days)||days<0||days>90)throw Error('Invalid alert horizon.');
 const end=addDay(today,days), due=d=>dateStamp(d)&&d<=end, openJobs=new Set(s.jobs.filter(j=>!inactive.has(j.status)).map(j=>j.id));
 const out=[];
 const add=(group,id,title,detail,date,page,entity=null)=>out.push({
  group,id:String(id),title:String(title??'Untitled record'),detail,date:date??null,
  severity:date&&date<today?'overdue':date===today?'today':date?'upcoming':'review',page,entity
 });
 for(const p of maintenanceSummary(s,today)){
  if(p.status==='active'&&due(p.nextDate))add('maintenance',p.id,p.title,'Next service due',p.nextDate,'maintenance','plans');
 }
 const stocks=s.schema===2?scanStockControls(s):null, onOrder=s.schema===2?onOrderByLocation(s):()=>0, liveMaterial=new Set(s.catalog.filter(x=>x.kind==='material'&&!x.archived).map(x=>x.id));
 for(const row of inventory(s)){
  if(!liveMaterial.has(row.catalogId))continue;
  const held=stocks?.at(row.catalogId,row.storage).held??0, free=row.quantity-held;
  if(free<=row.minimum){
   const incoming=onOrder(row.catalogId,row.storage);
   add('stock',row.catalogId+' '+row.storage,row.name,row.storage+' · '+free+' available · '+held+' reserved · '+incoming+' on order · minimum '+row.minimum,null,'inventory');
  }
 }
 for(const w of s.serviceAssurance?.warranties??[]){
  if(w.start<=today&&due(w.end))add('warranty',w.id,'Warranty '+w.reference,'Recorded expiry; not a determination of coverage',w.end,'assurance');
 }
 const plans=new Map(s.plans.map(p=>[p.id,p]));
 for(const a of s.serviceAssurance?.agreements??[]){
  if(plans.get(a.planId)?.status==='cancelled')continue;
  // A future recorded renewal resolves the older term; alert only on the last known expiry.
  const term=a.terms.at(-1);
  if(term&&term.start<=today&&due(term.end))add('warranty',a.id,a.title,'Agreement term ends; review renewal',term.end,'assurance');
 }
 for(const r of s.requests)if(!inactive.has(r.status)&&due(r.followUpDate))add('pending',r.id,r.title,'Request follow-up',r.followUpDate,'requests','requests');
 const local=new Intl.DateTimeFormat('en-CA',{timeZone:s.settings.zone,year:'numeric',month:'2-digit',day:'2-digit'});
 for(const v of s.visits){
  if(v.status!=='scheduled'||v.teamId||!openJobs.has(v.jobId))continue;
  const d=local.format(new Date(v.start));
  if(due(d))add('pending',v.id,'Unassigned visit','Assign a professional',d,'schedule');
 }
 const priority={overdue:0,today:1,review:2,upcoming:3};
 out.sort((a,b)=>priority[a.severity]-priority[b.severity]||(a.date??'').localeCompare(b.date??'')||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
 return {rows:out,counts:Object.fromEntries(groups.map(g=>[g,out.filter(x=>x.group===g).length]))};
}

import {jobMetricsAll} from './finance.mjs';
import {report as stockReport} from './reports-020.mjs';

const text=(key,label)=>({key,label});
const amount=(key,label)=>({key,label,kind:'cents'});
const integer=(key,label)=>({key,label,kind:'integer'});
const definitions={
 'service-performance':{
   label:'Service Performance and Settlement',audience:'internal',filters:['from','to','customerId','jobId'],
   columns:[text('date','Completion date'),text('month','Completion month'),text('job','Work order'),text('customer','Customer'),text('location','Location'),
     text('category','Category'),text('professional','Completed by'),integer('visitCount','Completed visits'),integer('plannedMinutes','Planned minutes'),
     integer('actualMinutes','Actual minutes'),integer('varianceMinutes','Duration variance (min)'),amount('estimatedCents','Estimated cost'),
     amount('costCents','Reviewed direct cost'),amount('varianceCents','Direct cost variance'),amount('revenueCents','Recognized revenue'),
     amount('resultCents','Gross result'),amount('billedCents','Net billed for work'),amount('receiptsCents','Net cash for work'),amount('balanceCents','Current balance')],
   group:['month','customer','location','category','professional'],
   totals:['visitCount','plannedMinutes','actualMinutes','varianceMinutes','estimatedCents','costCents','varianceCents','revenueCents','resultCents','billedCents','receiptsCents','balanceCents'],
   note:'One row per completed work order. Related completed visits and lifetime net billing and cash are aggregated before joining. Shared and unassigned work are grouped once. Missing inputs suppress their dependent sums.'
 },
 'work-economics':{
   label:'Work Order Economics', audience:'internal',filters:['from','to','customerId','jobId'],
   columns:[text('date','Completion date'),text('job','Work order'),text('customer','Customer'),text('location','Service location'),
    text('category','Service category'),text('status','Status'),amount('revenueCents','Recognized revenue'),amount('costCents','Actual direct cost'),
    amount('resultCents','Gross result'),amount('unbilledCents','Unbilled'),amount('balanceCents','Balance currently outstanding')],
   group:['customer','location','category','status'],totals:['revenueCents','costCents','resultCents','unbilledCents','balanceCents'],
   note:'One row per completed work order. Date filters select the completion cohort; outstanding is the current balance for those jobs. Unknown financial values never become zero.'
 },
 'open-procurement':{
   label:'Open Supplier Commitments', audience:'internal', filters:['from','to','vendorId','storage','jobId'],
   columns:[text('date','Issue date'),text('vendor','Supplier'),text('reference','PO reference'),text('storage','Stock location'),text('material','Material'),text('job','Work order'),
    integer('ordered','Ordered units'),integer('received','Net received units'),integer('remaining','Remaining units'),
    amount('unitCostCents','Ordered unit cost'),amount('outstandingCents','Open commitment')],
   group:['vendor','storage'],totals:['outstandingCents'],
   note:'Open lines use the price recorded on the order. Commitment is not a payable or job cost; quantities across unlike materials are not totaled.'
 },
 'customer-service':{
   label:'Customer Work Summary', audience:'customer',filters:['from','to','customerId','jobId'],
   columns:[text('date','Completion date'),text('job','Work order'),text('customer','Customer'),text('location','Service location'),text('status','Status')],
   group:['status'],totals:[],note:'Only completed work for the selected customer. Drafts, notes, prices, costs and files are not included.'
 }
};
const source=(id)=>Object.hasOwn(definitions,id)?definitions[id]:null;
const check=(condition,message)=>{if(!condition)throw new Error(message);};
const cleanLabel=(v)=>typeof v==='string'&&v.trim()===v&&v.length>=1&&v.length<=80&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v);
const cleanId=v=>typeof v==='string'&&/^[A-Za-z0-9-]{1,100}$/.test(v);
const namedKeys=['id','name','source','columns','groupBy','sortBy','sortDirection','totals'];
export const reportBuilderSources=Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id,v])=>[id,v.label])));
export function reportBuilderConfig(id){
 const d=source(id);check(d,'Choose a supported report source.');
 return structuredClone(d);
}
export function reportTemplates(s){return s.settings.reportTemplates??[];}
function validateTemplate(t){
 check(t&&Object.keys(t).every(k=>namedKeys.includes(k)||k==='subtotalBy')&&namedKeys.every(k=>Object.hasOwn(t,k))&&cleanId(t.id)&&cleanLabel(t.name),'Invalid report template.');
 const d=source(t.source);check(d,'Report source is not allowed.');
 const keys=new Set(d.columns.map(c=>c.key));
 check(Array.isArray(t.columns)&&t.columns.length>0&&t.columns.length<=12&&new Set(t.columns).size===t.columns.length&&t.columns.every(k=>keys.has(k)),'Select unique permitted columns.');
 check(typeof t.groupBy==='string'&&(!t.groupBy||d.group.includes(t.groupBy)),'Grouping field is not allowed.');
 if(t.groupBy)check(t.columns.length===1&&t.columns[0]===t.groupBy,'Grouped reports use their category and approved sum columns only.');
 check(Array.isArray(t.totals)&&new Set(t.totals).size===t.totals.length&&t.totals.every(k=>d.totals.includes(k)&&(t.groupBy||t.columns.includes(k))),'Total field is not permitted.');
 check(typeof t.sortBy==='string'&&(!t.sortBy||(t.groupBy?[t.groupBy,'rowCount',...t.totals].includes(t.sortBy):t.columns.includes(t.sortBy)))&&['asc','desc'].includes(t.sortDirection),'Sort field is not allowed.');
 const subtotal=t.subtotalBy??'';
 check(typeof subtotal==='string'&&(!subtotal||!t.groupBy&&d.audience==='internal'&&d.group.includes(subtotal)&&t.columns.includes(subtotal)&&t.totals.length),'Subtotal requires a visible internal group column and at least one permitted total.');
 return d;
}
export function validateReportBuilder(s){
 const saved=reportTemplates(s);check(Array.isArray(saved)&&saved.length<=100,'Invalid saved report list.');
 const ids=new Set(),names=new Set();
 for(const t of saved){
  validateTemplate(t);const normalized=t.name.normalize('NFKC').toLocaleLowerCase('en-US');
  check(!ids.has(t.id)&&!names.has(normalized),'Duplicate report template.');
  ids.add(t.id);names.add(normalized);
 }
 return s;
}
export function reduceReportBuilder(s,{type,data},ctx){
 if(type!=='report-template.save'&&type!=='report-template.delete')return false;
 const list=reportTemplates(s);
 if(type==='report-template.delete'){
   check(list.some(x=>x.id===data.id),'Report template was not found.');
   s.settings.reportTemplates=list.filter(x=>x.id!==data.id);
 }else{
   const previous=data.id?list.find(x=>x.id===data.id):null;
   check(!data.id||previous,'Report template was not found.');
   check(!previous||previous.source===data.source,'Create a new template to change the source.');
   const item={id:previous?.id??ctx.id(),name:typeof data.name==='string'?data.name.trim():'',source:data.source,
     columns:data.columns,groupBy:data.groupBy??'',sortBy:data.sortBy??'',sortDirection:data.sortDirection??'asc',totals:data.totals??[]};
   if(data.subtotalBy!==undefined)item.subtotalBy=data.subtotalBy;
   validateTemplate(item);
   s.settings.reportTemplates=previous?list.map(x=>x.id===previous.id?item:x):[...list,item];
 }
 validateReportBuilder(s);return true;
}
const dateISO=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const exactTotal=(rows,k)=>{
 if(rows.some(r=>r[k]==null))return null;
 const val=rows.reduce((n,r)=>n+BigInt(r[k]),0n);
 check(val>=BigInt(Number.MIN_SAFE_INTEGER)&&val<=BigInt(Number.MAX_SAFE_INTEGER),'Report total exceeds supported precision.');
 return Number(val);
};
const collator=new Intl.Collator('en-US',{numeric:true,sensitivity:'base'});
function sortRows(rows,key,direction){
 if(!key)return rows;
 const dir=direction==='desc'?-1:1;
 return rows.sort((a,b)=>{
  const x=a[key],y=b[key];
  if(x==null||y==null)return x==null?(y==null?0:1):-1;
  return dir*(typeof x==='number'&&typeof y==='number'?(x>y?1:x<y?-1:0):collator.compare(String(x),String(y)));
 });
}
function splitGroups(rows,key){
 const groups=new Map();
 for(const row of rows){
  const label=row[key]||'Unspecified';
  const identity=key==='customer'?row._customerId:key==='location'?row._locationId:key==='professional'?row._professionalId:key==='storage'?label.toLocaleLowerCase('en-US'):label;
  if(!groups.has(identity))groups.set(identity,{label,entries:[]});
  groups.get(identity).entries.push(row);
 }
 return [...groups.values()];
}
function performanceRows(s,jobs){
 const byJob=new Map(), target=new Set(jobs.map(j=>j.id)), professionals=new Map(s.team.map(t=>[t.id,t.name]));
 for(const v of s.visits){
  if(v.status!=='completed'||!target.has(v.jobId))continue;
  if(!byJob.has(v.jobId))byJob.set(v.jobId,[]);
  byJob.get(v.jobId).push(v);
 }
 const duration=v=>{const minutes=(Date.parse(v.end)-Date.parse(v.start))/60000;return Number.isSafeInteger(minutes)&&minutes>0?minutes:null;};
 return jobs.map(j=>{
  const visits=byJob.get(j.id)??[], ids=new Set(visits.map(v=>v.teamId).filter(Boolean));
  const id=ids.size===1?[...ids][0]:null;
  const pendingTeam=visits.some(v=>!v.teamId);
  const key=ids.size>1||id&&pendingTeam?'shared':id?'team:'+id:'unassigned';
  const plannedMinutes=visits.length?exactTotal(visits.map(v=>({n:duration(v)})),'n'):null;
  const actualMinutes=visits.length?exactTotal(visits.map(v=>({n:Number.isSafeInteger(v.actualMinutes)&&v.actualMinutes>=0?v.actualMinutes:null})),'n'):null;
  return {professional:key==='shared'?'Shared work':id?professionals.get(id)??'Professional unavailable':'Unassigned work',_professionalId:key,
   visitCount:visits.length,plannedMinutes,actualMinutes,varianceMinutes:plannedMinutes==null||actualMinutes==null?null:actualMinutes-plannedMinutes};
 });
}
export function buildCustomReport(s,templateId,filters={}){
 const template=reportTemplates(s).find(t=>t.id===templateId);
 check(template,'Choose a saved report template.');
 const def=validateTemplate(template);
 const scope=Object.fromEntries(def.filters.map(k=>[k,filters[k]??'']));
 check(Object.values(scope).every(v=>typeof v==='string'),'Invalid report scope.');
 const {from='',to='',customerId='',jobId=''}=scope;
 check((!from||dateISO(from))&&(!to||dateISO(to))&&(!from||!to||from<=to),'Invalid report date range.');
 const customers=new Map(s.customers.map(c=>[c.id,c.name])), locations=new Map(s.locations.map(l=>[l.id,l]));
 const job=jobId?s.jobs.find(j=>j.id===jobId):null;
 check(!jobId||job,'Work order scope not found.');
 check(!customerId||customers.has(customerId),'Customer scope not found.');
 if(def.audience==='customer')check(customerId,'Select one customer before previewing or exporting.');
 check(!job||!customerId||job.customerId===customerId,'The work order is not part of the selected customer.');
 let rows=[], context='';
 if(template.source==='open-procurement'){
  const native=stockReport(s,'purchase-commitments',scope);
  rows=native.rows;context=native.context;
 }else{
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:s.settings.zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const date=v=>formatter.format(new Date(v));
  const jobs=s.jobs.filter(j=>['completed','billed'].includes(j.status)&&j.completedAt&&
       (!customerId||j.customerId===customerId)&&(!jobId||j.id===jobId)&&
       (!from||date(j.completedAt)>=from)&&(!to||date(j.completedAt)<=to));
  const metrics=def.audience==='internal'?jobMetricsAll(s,jobs):[];
  const performance=template.source==='service-performance'?performanceRows(s,jobs):null;
  // Build external rows directly from explicit nonfinancial values; do not redact a wider row.
  rows=jobs.map((j,i)=>{
   const loc=locations.get(j.locationId);
   const common={date:date(j.completedAt),job:j.title,customer:customers.get(j.customerId)??'',location:loc?.customerId===j.customerId?loc.name:'',status:j.status};
   if(def.audience==='customer')return common;
   const m=metrics[i];
   return {...common,_customerId:j.customerId,_locationId:j.locationId,category:j.category??'',revenueCents:m.revenueCents,costCents:m.actualCostCents,resultCents:m.grossResultCents,unbilledCents:m.unbilledCents,balanceCents:m.outstandingCents,
    ...(performance?{...performance[i],month:common.date.slice(0,7),estimatedCents:m.estimatedCostCents,varianceCents:m.costVarianceCents,billedCents:m.billedCents,receiptsCents:m.receiptsCents}:{})};
  });
  context=[from&&'From '+from,to&&'Through '+to,customerId&&'Customer: '+customers.get(customerId),job&&'Work order: '+job.title].filter(Boolean).join(' · ');
 }
 const labels=new Map(def.columns.map(x=>[x.key,x]));
 let columns=template.columns.map(k=>({...labels.get(k)}));
 const totals=Object.fromEntries(template.totals.map(k=>[k,rows.length?exactTotal(rows,k):null]));
 const sourceRows=rows.length;
 if(template.groupBy){
  const k=template.groupBy,groups=splitGroups(rows,k);
  columns=[{...labels.get(k)},integer('rowCount','Rows'),...template.totals.map(k=>({...labels.get(k)}))];
  rows=groups.map(({label,entries})=>({[k]:label,rowCount:entries.length,
     ...Object.fromEntries(template.totals.map(c=>[c,exactTotal(entries,c)]))}));
 }
 sortRows(rows,template.sortBy||columns[0].key,template.sortDirection);
 if(template.totals.length&&sourceRows){
  columns=[text('rowType','Row type'),...columns];
  if(template.subtotalBy){
   const k=template.subtotalBy,groups=splitGroups(rows,k).sort((a,b)=>collator.compare(a.label,b.label));
   rows=groups.flatMap(({label,entries})=>[
    ...entries.map(row=>({...row,rowType:'Detail'})),
    {rowType:'Subtotal',[k]:label,...Object.fromEntries(template.totals.map(c=>[c,exactTotal(entries,c)]))}
   ]);
  }else rows=rows.map(row=>({...row,rowType:template.groupBy?'Group':'Detail'}));
  rows.push({rowType:'Total',...(template.groupBy?{rowCount:sourceRows}:{}),...totals});
 }
 rows=rows.map(row=>Object.fromEntries(columns.map(c=>[c.key,row[c.key]??null])));
 return {title:def.audience==='customer'?def.label:template.name,audience:def.audience,columns,rows,parameters:scope,context,
  note:def.note+(template.subtotalBy?' Subtotals and grand total are summaries; do not add them to detail.':''),totals,sourceRows,currency:s.settings.currency};
}

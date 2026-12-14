import {formatMinor} from './domain/currency-030.mjs';
import {assuranceRegister,readAssurance} from './domain/service-assurance-020.mjs';

const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>entities[c]);
const button=(act,label,id='',style='tiny')=>'<button type="button" class="button '+style+'" data-act="'+esc(act)+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+esc(label)+'</button>';
const localState=v=>'<span class="badge '+(v==='active'?'good':v==='expired'?'bad':v==='expiring'?'warn':'')+'">'+esc(v.replaceAll('_',' '))+'</span>';
const section=(title,body)=>'<section class="panel"><h2>'+esc(title)+'</h2>'+body+'</section>';
const table=(heading,rows,empty)=>rows.length?'<div class="table-wrap" role="region" aria-label="'+esc(heading[0]+' register')+'" tabindex="0"><table><thead><tr>'+
 heading.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':
 '<div class="empty"><strong>No records yet</strong>'+esc(empty)+'</div>';
const strong=v=>'<strong>'+esc(v)+'</strong>';
const help=v=>'<span class="helper">'+esc(v)+'</span>';
const date=v=>'<time class="num" datetime="'+esc(v)+'">'+esc(v)+'</time>';
const termRange=(start,end)=>date(start)+' to '+date(end);
const quantity=(n,label)=>n+' '+label+(n===1?'':'s');
const selectionLimit=250;
export function renderAssurance(s,ui,today) {
 const money=v=>formatMinor(v,s.settings.currency);
 const day=ui.assureDate||today;
 let data;
 try{data=assuranceRegister(s,day);}catch(e){return '<h1>Service assurance</h1><p role="alert">'+esc(e.message)+'</p>';}
 const {agreements,warranties,returns}=data;
 const find=r=>!ui.search||r.join(' ').toLowerCase().includes(ui.search.toLowerCase());
 const toolbar='<div class="toolbar"><label class="helper">Check as of <input data-filter="assureDate" class="filter" type="date" value="'+esc(day)+'"></label>'+
 '<label class="helper">Search <input id="quick-search" class="filter" type="search" placeholder="Name or reference" value="'+esc(ui.search)+'"></label>'+
 button('page:maintenance','Open maintenance planner')+'</div>';
 const recommendations=help('Records and reminders are local. They do not determine legal coverage, send reminders to customers, or post charges or expenses.');
 const rowsAgreement=agreements.filter(r=>find([r.title,r.plan?.title,r.term.services,r.status])).slice(-selectionLimit).reverse().map(r=>[
  strong(r.title)+'<br>'+help(r.plan?.title),localState(r.status),termRange(r.term.start,r.term.end),
  esc(r.term.services)+(r.term.conditions?'<br>'+help(r.term.conditions):''),esc(r.completed)+' completed; '+esc(r.pending)+' pending'+(r.term.maxOrders==null?'':'<br>'+help(r.term.maxOrders+' order limit')),
  '<div class="list-actions">'+button('assure:agreement-history','Terms history',r.id)+button('detail:plans','Open plan',r.planId)+(r.status!=='cancelled'?button('assure:renew','Renew',r.id):'')+'</div>'
 ]);
 const rowsWarranty=warranties.filter(r=>find([r.reference,r.job?.title,r.scope,r.status])).slice(-selectionLimit).reverse().map(r=>[
  strong(r.reference)+'<br>'+help(r.job?.title),localState(r.status),termRange(r.start,r.end),esc(r.scope),
  '<div class="list-actions">'+button('detail:jobs','Original order',r.jobId)+button('assure:return-warranty','Log return',r.id)+'</div>'
 ]);
 const warrantyRefs=new Map(warranties.map(w=>[w.id,w.reference]));
 const rowsReturn=returns.filter(r=>find([r.reference,r.job?.title,r.original?.title,r.reason])).slice(-selectionLimit).reverse().map(r=>[
  strong(r.reference)+'<br>'+help(r.job?.title),esc(r.original?.title),date(r.reportedOn),
  r.warrantyId?esc(warrantyRefs.get(r.warrantyId))+'<br>'+help('Linked record; no coverage assessment'):help('Not linked'),
  '<span class="num">'+esc(money(r.metrics?.knownCostCents))+'</span> recorded<br>'+help(r.metrics?.actualCostCents==null?'Cost review incomplete':money(r.metrics.actualCostCents)+' after review'),
  esc(money(r.metrics?.grossResultCents))+'<br>'+help(r.metrics?.grossResultCents==null?'Unavailable until revenue and costs are known':'Recognized revenue less direct costs'),
  '<div class="list-actions">'+button('detail:jobs','Open return order',r.jobId)+button('detail:jobs','Original order',r.originalJobId)+'</div>'
 ]);
 const expiring=agreements.filter(x=>x.status==='expiring').length,wSoon=warranties.filter(x=>x.status==='expiring').length;
 return '<div class="page-head"><div><span class="eyebrow">Field operations</span><h1>Service assurance</h1>'+
 '<p>Track maintenance terms, warranty records and return visits without losing their work-order history.</p></div>'+
 '<div class="toolbar">'+button('assure:add-agreement','Record agreement','','primary')+button('assure:add-warranty','Record warranty')+button('assure:return','Log service return')+'</div></div>'+
 section('Local reminders',toolbar+'<p>'+esc(quantity(expiring,'agreement term'))+' and '+esc(quantity(wSoon,'warranty record'))+' expire within 30 days.</p>'+recommendations)+
 section('Maintenance agreements',table(['Agreement','Status','Selected term','Services and conditions','Recorded work','Actions'],rowsAgreement,'Create a maintenance plan, then record its first term.'))+
 section('Warranty records',table(['Warranty reference','Date status','Recorded dates','Scope note','Actions'],rowsWarranty,'Record dates and scope against a completed original service.'))+
 section('Service returns',table(['Target order','Original service','Reported on','Warranty record','Direct costs only','Gross result','Actions'],rowsReturn,'Log return work to track repeat service or rework costs separately. No charge or cost is created automatically.'));
}
const field=(name,label,kind='text',required=true,value='')=>({name,label,kind,required,value});
const choose=(name,label,options,required=true)=>({...field(name,label,'select',required),options});
const tomorrow=d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10);};
const termFields=(start='',term={})=>[
 field('start','Term start','date',true,start),
 field('end','Term end','date',true),
 field('services','Included services','textarea',true,term.services),
 field('conditions','Recorded conditions and exclusions','textarea',false,term.conditions),
 field('maxOrders','Order limit in this term (optional)','int',false,term.maxOrders)
];
export function assuranceAction(kind,id,s,{showNewAction,showQuestion,change,today}){
 const data=readAssurance(s);
 const returnIds=new Set(data.returns.map(x=>x.jobId));
 const origins=s.jobs.filter(j=>['completed','billed'].includes(j.status)&&!returnIds.has(j.id)).slice(-800);
 const jobs=origins.map(j=>[j.id,j.title+' · '+(s.customers.find(c=>c.id===j.customerId)?.name??'Customer')]);
 const agreement=data.agreements.find(x=>x.id===id);
 if(kind==='add-agreement'){
   const linked=new Set(data.agreements.map(x=>x.planId));
   const eligible=s.plans.filter(p=>p.status!=='cancelled'&&!linked.has(p.id));
   if(!eligible.length)throw Error('Create an active or paused maintenance plan that has no recorded agreement.');
   return showNewAction('Record maintenance agreement',[
     field('title','Agreement name'),
     choose('planId','Existing maintenance plan',eligible.map(p=>[p.id,p.title])),
     ...termFields(today)
   ],d=>change('assurance.add-agreement',d),'Record operational terms only. The end date and optional order limit gate generation of new work. This is not a contract or legal document.');
 }
 if(kind==='renew'){
   if(!agreement)throw Error('Agreement not found.');
   const term=agreement.terms.at(-1);
   return showNewAction('Record agreement renewal',termFields(tomorrow(term.end),term),d=>change('assurance.renew',{...d,id}),
     'Renewal is a new term. Prior dates, limits and conditions are preserved. If there is a gap, create a new maintenance plan.');
 }
 if(kind==='agreement-history'){
   if(!agreement)throw Error('Agreement not found.');
   const summary=agreement.terms.map(x=>x.start+' through '+x.end+': '+x.services+(x.conditions?' · '+x.conditions:'')+(x.maxOrders==null?'':' · '+x.maxOrders+' orders')+' (recorded '+x.recordedAt.slice(0,10)+')').join('\n');
   // read-only render via the ordinary form capability; button closes without any write.
   return showNewAction('Agreement terms history',[],()=>{},summary,'Close');
 }
 if(kind==='add-warranty'){
   if(!jobs.length)throw Error('Complete an original work order before recording a warranty.');
   return showNewAction('Record warranty information',[
     choose('jobId','Completed original work order',jobs),field('reference','Unique warranty reference'),field('start','Recorded start','date',true,today),
     field('end','Recorded end','date'),field('scope','Recorded scope and terms','textarea')
   ],d=>change('assurance.add-warranty',d),'These are dates and notes you entered. FieldOps does not determine legal coverage.');
 }
 if(kind==='return'||kind==='return-warranty'){
   if(!jobs.length)throw Error('Complete an original work order before logging a service return.');
   const w=kind==='return-warranty'?data.warranties.find(x=>x.id===id):null;
   if(kind==='return-warranty'&&!w)throw Error('Warranty record not found.');
   const source=w?s.jobs.find(j=>j.id===w.jobId):null;
   return showNewAction('Log service return',[
     ...(w?[]:[choose('originalJobId','Completed original work order',jobs)]),field('reference','Unique return reference'),field('title','New work-order title'),
     field('reportedOn','Reported on','date',true,today),field('reason','Reason and scope','textarea'),
     field('amountCents','Estimated return revenue (blank if unknown)','usd',false)
   ],d=>change('assurance.return',{...d,originalJobId:w?.jobId??d.originalJobId,warrantyId:w?.id}),
   (source?'Original order: '+source.title+'. ':'')+'Creates a separate work order. Add actual expenses and material use to that new order. Enter zero revenue only if recorded as no-charge.');
 }
 throw Error('Service assurance action unavailable.');
}

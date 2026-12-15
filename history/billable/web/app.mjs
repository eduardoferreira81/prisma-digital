import {emptyWorkspace,validateWorkspace,newId,demoWorkspace,snapshotRates} from './lib/workspace.mjs';
import {load,save,createArchive,parseArchive,readAttachment,ATTACHMENT_ACCEPT} from './lib/storage.mjs';
import {startTimer,pauseTimer,resumeTimer,stopTimer,inspectTimer,checkpointTimer,resolveTimerReview,clockSample,createManualEntry,resolveLocalDateTime,overlapPairs,findGaps,splitEntry,billableDurationMs} from './lib/time.mjs';
import {financials,financeView,validateFinance,workAmount,rateQuote,fixedQuote} from './lib/finance.mjs';
import {previewImport,applyImport,exportImportCsv,parseCsv,toCsv,IMPORT_FIELDS} from './lib/imports.mjs';
const $=s=>document.querySelector(s), m=$('#content'), toolbar=$('#timer'),nav=$('#nav'),note=$('#notice');
const sections=['Overview','Time','Calendar','Clients','Projects','Billing','Expenses','Profitability','Reports','Settings & Backup'];
const session=newId(), zone=Intl.DateTimeFormat().resolvedOptions().timeZone, now=()=>clockSample(session);
let saved=null, demo=null, revision=0, busy=false, view='Overview', timerProject='', recent=null, timeFilter='', report='Detailed Timesheet', sortProfit='result',lastUndo=null,reportStatus='',reportInvoiceId=null;
const scope={from:'',to:'',clientId:'',projectId:''};
const state=()=>demo??saved;
const E=(t,a={},...cs)=>{const n=document.createElement(t);for(const [k,v] of Object.entries(a)){if(v==null||v===false)continue;if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':String(v));}n.append(...cs.flat(Infinity).filter(x=>x!=null&&x!==false));return n;};
const B=(s,f,cls='')=>E('button',{type:'button',class:cls,onclick:()=>{try{Promise.resolve(f()).catch(err=>notify(err.message,true));}catch(err){notify(err.message,true);}}},s);
const F=(name,input,help)=>E('label',{class:'field'},E('span',{},name),input,help?E('small',{},help):null);
function I(name,type='text',value='',a={}){const c=E('input',{name,type,...a});if(type==='checkbox')c.checked=Boolean(value);else if(type!=='file')c.value=value??'';return c;}
function S(name,options,value=''){const s=E('select',{name},options.map(([id,t])=>E('option',{value:id},t)));s.value=value??'';return s;}
const P=(title,...xs)=>E('section',{class:'panel'},E('h2',{},title),xs);
const empty=s=>E('p',{class:'empty'},s);
const T=(headers,rows,label='')=>E('div',{class:'overflow',tabindex:0,'aria-label':label||'Results'},E('table',{'aria-label':label},E('thead',{},E('tr',{},headers.map(x=>E('th',{scope:'col'},x)))),E('tbody',{},rows.map(row=>E('tr',{},row.map(x=>E('td',{},x)))))));
const cur=()=>state().settings.currency;
function money(x){if(x==null)return 'Not known';const n=BigInt(x),f=(n<0n?-n:n)%100n,w=n/100n;return new Intl.NumberFormat('en-US',{style:'currency',currency:cur(),minimumFractionDigits:2,maximumFractionDigits:2}).formatToParts(w===0n&&n<0n?-0:w).map(p=>p.type==='fraction'?String(f).padStart(2,'0'):p.value).join('');}
const percent=x=>x==null?'Not available':(x/100).toFixed(1)+'%';
const duration=x=>x==null?'—':(x/3600000).toFixed(2)+' h';
const day=(ms=Date.now())=>new Date(ms).toISOString().slice(0,10);
const clock=x=>new Date(x).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
const name=(collection,id)=>state()[collection].find(x=>x.id===id)?.name??'Unclassified';
const project=id=>state().projects.find(p=>p.id===id);
const client=id=>state().clients.find(c=>c.id===id);
const fieldAmount=x=>x==null?'':(x/100).toFixed(2);
const projectOptions=(includeNone=true,selected='')=>[...(includeNone?[['','Unclassified']]:[['','Select a project']]),...state().projects.filter(p=>!p.archived||p.id===selected).map(p=>[p.id,p.name+' · '+name('clients',p.clientId)])];
const dateOf=x=>x.date??x.localDate??(x.startMs!=null?day(x.startMs):'');
const shortDate=ms=>ms==null?'Unpositioned':clock(ms);
function cents(input){const s=String(input??'').trim();if(!s)return null;const v=s.replace(',','.');if(!/^\d{1,12}(?:\.\d{1,2})?$/.test(v))throw Error('Enter a nonnegative monetary amount with up to two decimals.');const [i,d='']=v.split('.');const n=Number(i)*100+Number(d.padEnd(2,'0'));if(!Number.isSafeInteger(n))throw Error('Amount is too large.');return n;}
function hours(x){const n=Number(x),v=Math.round(n*3600000);if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(v))throw Error('Enter valid nonnegative hours.');return v;}
function timestamp(date){return Intl.DateTimeFormat('sv-SE',{timeZone:zone,dateStyle:'short',timeStyle:'short'}).format(new Date(date)).replace(' ','T');}
function notify(s,err=false){note.textContent=s;note.hidden=!s;if(err)note.dataset.error='';else delete note.dataset.error;}
function go(next){if(view!==next&&next==='Reports')reportInvoiceId=null;view=next;notify('');render();m.focus();window.scrollTo(0,0);}
function heading(title,detail,...tools){m.append(E('header',{class:'head'},E('div',{},E('p',{class:'eyebrow'},'PRISMA BILLABLE  /  OPERATIONS'),E('h1',{},title),E('p',{class:'muted'},detail)),E('div',{class:'row'},tools)));}
async function change(update,{refresh=true,check=true,undo=null}={}){
 if(busy)throw Error('A save is in progress. Try again.');
 busy=true;
 try{
  let d=structuredClone(state());d=await update(d)??d;
  validateWorkspace(d);if(check)validateFinance(d);
  if(demo)demo=d;else{revision=await save(d,revision);saved=d;}
  if(undo)lastUndo=undo;else if(refresh)lastUndo=null;
  if(refresh)render();
 }finally{busy=false;}
}
function audit(d,action,ref){d.audit.push({action,ref,at:new Date().toISOString()});}
function dialog(title,fields,onSave,submit='Save'){
 const box=E('dialog',{'aria-labelledby':'dialog-title'},E('h2',{id:'dialog-title'},title));
 const message=E('p',{role:'alert',class:'warning'});
 const button=E('button',{type:'submit',class:'primary'},submit);
 const form=E('form',{onsubmit:async event=>{event.preventDefault();button.disabled=true;message.textContent='';try{await onSave(new FormData(form));box.close();}catch(e){message.textContent=e.message??String(e);}finally{button.disabled=false;}}},fields,message,E('div',{class:'row'},button,B('Cancel',()=>box.close())));
 box.append(form);document.body.append(box);box.addEventListener('close',()=>box.remove(),{once:true});box.showModal();return box;
}
function download(content,filename,type='text/csv;charset=utf-8'){
 const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
 const a=E('a',{href:url,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function filterBar(){
 const c=S('client',[['','All clients'],...state().clients.map(x=>[x.id,x.name])],scope.clientId);
 const p=S('project',[['','All projects'],...state().projects.filter(x=>!scope.clientId||x.clientId===scope.clientId).map(x=>[x.id,x.name])],scope.projectId);
 const from=I('from','date',scope.from),to=I('to','date',scope.to);
 m.append(E('form',{class:'panel filter no-print',onsubmit:e=>{e.preventDefault();Object.assign(scope,{from:from.value,to:to.value,clientId:c.value,projectId:p.value});if(scope.from&&scope.to&&scope.from>scope.to){notify('The start date must be on or before the end date.',true);return;}notify('');render();}},
   E('div',{class:'grid'},F('Client',c),F('Project',p),F('From (UTC dates)',from),F('Through (UTC dates)',to)),
   E('div',{class:'row'},E('button',{type:'submit'},'Apply filters'),B('Clear',()=>{Object.assign(scope,{from:'',to:'',clientId:'',projectId:''});render();}))));
 c.addEventListener('change',()=>{p.replaceChildren(E('option',{value:''},'All projects'),...state().projects.filter(x=>!c.value||x.clientId===c.value).map(x=>E('option',{value:x.id},x.name)));});
}
function inScope(x){const d=dateOf(x);return (!scope.projectId||x.projectId===scope.projectId)&&(!scope.clientId||project(x.projectId)?.clientId===scope.clientId)&&(!scope.from||d>=scope.from)&&(!scope.to||d<=scope.to);}
function billableMeta(projectId,activity,label,dt=day()){
 const id=projectId||null,p=project(id);
 return {id:newId(),projectId:id,activity:activity.trim(),billable:id?label&&p?.pricing!=='nonbillable':null,...snapshotRates(state(),id,activity.trim(),dt)};
}
function start(meta){return change(d=>{if(d.timer)throw Error('Stop or review the current timer first.');d.timer=startTimer(billableMeta(meta.projectId,meta.activity??'',meta.billable??true),now());});}
function displayTimer(){
 toolbar.replaceChildren();const t=state().timer;
 if(!t){
  const proj=S('timerProject',projectOptions(),timerProject);proj.setAttribute('aria-label','Quick project');
  proj.addEventListener('change',()=>{timerProject=proj.value;});
  toolbar.append(E('strong',{id:'elapsed'},'00:00:00'),proj,B('Start timer',()=>start({projectId:proj.value}), 'primary'));
  for(const f of state().favorites.slice(0,3))if(project(f.projectId)&&!project(f.projectId).archived)toolbar.append(B('▶ '+(f.activity||project(f.projectId).name),()=>start(f)));
  if(recent&&(!recent.projectId||!project(recent.projectId)?.archived))toolbar.append(B('Start recent',()=>start(recent)));
 }else{
  const info=inspectTimer(t,now());
  toolbar.append(E('strong',{id:'elapsed'},clockString(info.elapsedMs)),E('span',{class:'timer-text'},t.meta.activity||name('projects',t.meta.projectId)));
  if(t.status==='review'||info.reviewRequired){
   toolbar.append(B('Review interrupted timer',async()=>{
    if(state().timer.status!=='review')await change(d=>{d.timer=checkpointTimer(d.timer,now());});
    const choice=S('action',[['keep','Keep only confirmed time'],['manual','Enter a reviewed duration'],['discard','Discard timer']],'keep');
    const h=I('hours','number','',{min:0,step:0.001});
    dialog('Review interrupted timer',[E('p',{class:'muted'},'The clock changed or the session was interrupted. Uncertain time was not added.'),F('Resolution',choice),F('Reviewed hours (manual only)',h)],async f=>{
     await change(d=>{d.timer=resolveTimerReview(d.timer,{action:f.get('action'),durationMs:f.get('action')==='manual'?hours(f.get('hours')):undefined},now());});notify('Review saved. Resume or stop the timer.');});
   },'primary'));
  }else{
   toolbar.append(B('Timer details',()=>editTimerDetails(t)),B(t.status==='running'?'Pause':'Resume',()=>change(d=>{d.timer=t.status==='running'?pauseTimer(d.timer,now()):resumeTimer(d.timer,now());})),
    B('Stop & save',async()=>{let result;await change(d=>{result=stopTimer(d.timer,now());d.timer=result.timer;if(result.entry){result.entry.date=day(result.entry.startMs);result.entry.roundedMs=billableDurationMs(result.entry.durationMs,d.settings.rounding);d.entries.push(result.entry);audit(d,'timer saved',result.entry.id);recent=result.entry;}});if(result.entry)notify(result.entry.projectId?'Time saved.':'Time saved to the unclassified inbox.');},'primary'));
  }
 }
}
function editTimerDetails(t){
 const proj=S('project',projectOptions(true,t.meta.projectId),t.meta.projectId??'');
 const activity=I('activity','text',t.meta.activity,{maxlength:200});
 const bill=I('billable','checkbox',t.meta.billable??true);
 const notes=E('textarea',{name:'notes',maxlength:4000},t.meta.notes??'');
 dialog('Timer details',[F('Project',proj),F('Activity',activity),F('Billable',bill),F('Notes',notes)],async()=>{
  await change(d=>{
   if(!d.timer||d.timer.meta.id!==t.meta.id)throw Error('This timer is no longer active.');
   const p=proj.value||null,a=activity.value.trim();
   const rates=t.meta.projectId===p&&t.meta.activity===a?{rateCents:t.meta.rateCents,costRateCents:t.meta.costRateCents}:snapshotRates(d,p,a,day(t.createdAtMs));
   d.timer.meta={...d.timer.meta,projectId:p,activity:a,billable:p?bill.checked&&project(p)?.pricing!=='nonbillable':null,notes:notes.value,...rates};
  });notify('Timer details saved.');
 });
}
function clockString(ms){const s=Math.floor(ms/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');}
function render(){
 if(!saved)return;nav.replaceChildren(...sections.map(s=>{const b=B(s,()=>go(s));if(view===s)b.setAttribute('aria-current','page');return b;}));
 displayTimer();m.replaceChildren();
 if(demo)m.append(E('div',{class:'panel no-print'},'Demo mode · Changes are not saved with your records. ',B('Exit demo',()=>{demo=null;recent=null;go('Overview');})));
 try{({Overview:overview,Time:timeView,Calendar:calendar,Clients:clients,Projects:projects,Billing:billing,Expenses:expenses,Profitability:profitability,Reports:reportView,'Settings & Backup':settings})[view]();}
 catch(err){m.append(E('h1',{},view),E('p',{class:'warning',role:'alert'},err.message));}
}
function metric(label,value,hint,action){const children=[E('span',{},label),E('strong',{},value),E('small',{},hint)];return action?E('button',{type:'button',class:'metric actionable',onclick:action},children):E('div',{class:'metric'},children);}
function overview(){
 heading('Overview','Track your time. Recover lost revenue. Know your real profit.',!demo&&B('Explore sample data',()=>{if(saved.timer)throw Error('Finish or review your active timer before opening the demo.');demo=demoWorkspace();recent=null;render();}),B('Add time',()=>editTime(), 'primary'));
 filterBar();const summary=financeView(state());const f=summary(scope);
 m.append(E('div',{class:'cards'},
 metric('Hours worked',duration(f.workedMs),'Excludes unresolved overlaps'),metric('Billable time',duration(f.billableMs),percent(f.utilizationBasisPoints)+' utilization'),
 metric('Non-billable time',duration(f.nonbillableMs),'Eligible classified work'),metric('Unclassified time',duration(f.unclassifiedMs),'Review the inbox',()=>{timeFilter='inbox';go('Time');}),
 metric('Unbilled work',money(f.unbilledCents),'Open the source list',()=>{report='Unbilled Work Report';go('Reports');}),
 metric('Net billed',money(f.billedCents),'Less voids and discounts',()=>go('Billing')),metric('Net received',money(f.receivedCents),'Less reversals',()=>go('Billing')),
 metric('Receivables',money(f.outstandingCents),f.overdueCount+' overdue',()=>go('Billing')),metric('Revenue per worked hour',money(f.effectiveRateCents),'Includes non-billable hours'),metric('Economic result',money(f.resultCents),'Not an accounting profit',()=>go('Profitability'))));
 if(f.reviewCount||f.unknownRateCount||f.unknownCostCount||f.fixedPeriodNotAttributed)m.append(P('Review before relying on these figures',E('p',{class:'warning'},f.reviewCount+' time entries to review · '+f.unknownRateCount+' missing rates · '+f.unknownCostCount+' missing costs · '+f.fixedPeriodNotAttributed+' undated fixed contracts excluded from period revenue.')));
 const risk=state().projects.filter(x=>!x.archived&&x.budgetMs>0&&(!scope.clientId||x.clientId===scope.clientId)&&(!scope.projectId||x.id===scope.projectId)).map(x=>[x,summary({...scope,projectId:x.id}).workedMs]).filter(([x,h])=>h>=x.budgetMs*(state().settings.budgetAlert??.8));
 if(risk.length)m.append(P('Budget watch',E('p',{class:'muted'},'Hours in the selected scope versus each project’s total budget.'),risk.slice(0,8).map(([p,h])=>E('p',{},B(p.name,()=>{scope.projectId=p.id;go('Profitability');}),' '+Math.round(100*h/p.budgetMs)+'% of hours used.'))));
 if(!state().clients.length)m.append(P('Set up your first engagement',E('p',{class:'muted'},'Create a client and project to classify time and compare its costs with revenue. The timer also works before setup.'),B('Add a client',()=>editClient(),'primary')));
 const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-5+i);const from=day(+d);d.setUTCMonth(d.getUTCMonth()+1);const to=day(+d-864e5);return [from.slice(0,7),summary({...scope,from,to})];});
 if(state().entries.length||state().invoices.length){
  const scale=Math.max(1,...months.flatMap(([_,x])=>[x.billableMs,x.nonbillableMs]));
  m.append(P('Six-month activity and billing',E('p',{class:'muted'},'Posting months in UTC for the selected client and project; this trend is independent of the dashboard date range.'),
   T(['Month','Billable','Non-billable','Net billed','Net received'],months.map(([d,x])=>[d,E('div',{class:'chart'},duration(x.billableMs),E('meter',{value:x.billableMs,max:scale,'aria-hidden':true})),E('div',{class:'chart'},duration(x.nonbillableMs),E('meter',{value:x.nonbillableMs,max:scale,'aria-hidden':true})),money(x.billedCents),money(x.receivedCents)]),'Monthly activity')));
 }
}
function linkedEntry(id){return state().invoices.some(x=>x.lines.some(l=>l.kind==='time'&&l.sourceId===id));}
function saveTimeRow(d,old,row){
 if(old){if(linkedEntry(old.id))throw Error('Billed time is locked. Correct the charge before creating a new historical record.');const i=d.entries.findIndex(x=>x.id===old.id);if(i<0)throw Error('Entry no longer exists.');d.entries[i]=row;}
 else d.entries.push(row);
 audit(d,old?'time edited':'time created',row.id);
}
function editTime(old=null,{duplicate=false,initialDay='' }={}){
 if(old&&!duplicate&&linkedEntry(old.id))throw Error('This record is linked to a charge and is read-only.');
 const previous=old&&!duplicate?old:null;
 const proj=S('project',projectOptions(true,old?.projectId),old?.projectId??scope.projectId??'');
 const acts=state().activities.filter(a=>!a.projectId||a.projectId===proj.value);
 const activity=I('activity','text',old?.activity??'',{list:'activity-options',maxlength:200});
 const choices=E('datalist',{id:'activity-options'},acts.map(a=>E('option',{value:a.name})));
 proj.addEventListener('change',()=>choices.replaceChildren(...state().activities.filter(a=>!a.projectId||a.projectId===proj.value).map(a=>E('option',{value:a.name}))));
 const bill=I('billable','checkbox',old?.billable??true);
 const method=S('method',[['duration','Duration and date'],['clock','Start and end in local time']],old?.startMs!=null?'clock':'duration');
 const date=I('date','date',initialDay||dateOf(old??{})||day(),{required:true}), h=I('hours','number',old?(old.durationMs/3600000).toFixed(6):'',{min:.000001,step:'any'});
 const start=I('start','datetime-local',old?.startMs!=null?timestamp(old.startMs):''),end=I('end','datetime-local',old?.endMs!=null?timestamp(old.endMs):'');
 const fold=S('fold',[['reject','Ask when ambiguous'],['earlier','Use the earlier offset'],['later','Use the later offset']],'reject');
 const modeInfo=E('div',{class:'grid'},F('Start ('+zone+')',start),F('End ('+zone+')',end),F('DST ambiguity',fold));
 const durInfo=E('div',{class:'grid'},F('Work date',date),F('Hours',h,'For example 1.5 = 1 h 30 min.'));
 const refresh=()=>{modeInfo.hidden=method.value!=='clock';durInfo.hidden=!modeInfo.hidden;date.required=modeInfo.hidden;h.required=modeInfo.hidden;start.required=end.required=!modeInfo.hidden;};method.addEventListener('change',refresh);refresh();
 const notes=E('textarea',{name:'notes',maxlength:4000},old?.notes??'');
 const override=E('details',{},E('summary',{},'Historical rate and cost overrides'),F('Hourly rate',I('rate','text','',{inputmode:'decimal'})),F('Internal hourly cost',I('cost','text','',{inputmode:'decimal'})),E('p',{class:'muted'},'Blank preserves the historical snapshot on an edit or uses the current precedence for a new entry. Enter zero only if the rate is actually zero.'));
 const localHint=old?.intervals?.length>1?E('p',{class:'warning'},'Only change the envelope if you intend to replace the original pause intervals with one new interval.'):null;
 dialog(duplicate?'Duplicate time':old?'Edit time':'Add time',[F('Time entry mode',method),durInfo,modeInfo,localHint,
  E('div',{class:'grid'},F('Project',proj),F('Activity',activity),choices),F('Billable',bill),F('Notes',notes),override],async f=>{
  const id=String(f.get('project')||'');const activity=String(f.get('activity')||'').trim();
  const nextDay=method.value==='clock'?start.value.slice(0,10):date.value;
  let meta=billableMeta(id,activity,bill.checked,nextDay);meta.notes=notes.value;meta.id=previous?.id??meta.id;
  if(previous){meta.rateCents=previous.rateCents;meta.costRateCents=previous.costRateCents;}
  const r=cents(f.get('rate')),c=cents(f.get('cost'));
  if(r!==null)meta.rateCents=r;if(c!==null)meta.costRateCents=c;
  let row;
  if(previous?.intervals?.length>1&&method.value==='clock'&&start.value===timestamp(previous.startMs)&&end.value===timestamp(previous.endMs))row={...previous,...meta};
  else if(method.value==='clock')row=createManualEntry(meta,{startMs:resolveLocalDateTime(start.value,zone,fold.value),endMs:resolveLocalDateTime(end.value,zone,fold.value)});
  else row=createManualEntry(meta,{durationMs:hours(h.value),localDate:date.value});
  row.date=row.startMs==null?date.value:day(row.startMs);
  row.roundedMs=previous&&previous.durationMs===row.durationMs&&previous.roundedMs!=null?previous.roundedMs:billableDurationMs(row.durationMs,state().settings.rounding);
  await change(d=>saveTimeRow(d,previous,row),{undo:{id:row.id,old:previous}});recent=row;notify('Time saved.');
 },'Save time');
}
let pageIndex=0;
function timeView(){
 heading('Time','Find, correct and classify your entries. Timestamped overlaps are held out of financial totals.',B('Add time',()=>editTime(),'primary'));
 filterBar();
 const warning=validateFinance(state()).blocked;
 const search=I('search','search','',{placeholder:'Project, activity or notes','aria-label':'Search time'});
 const kind=S('kind',[['','All entries'],['inbox','Unclassified inbox'],['review','Overlaps / review'],['billable','Billable'],['non','Non-billable']],timeFilter);
 kind.setAttribute('aria-label','Time classification');
 const list=E('section',{class:'panel'});const picked=new Set();
 function print(){
  timeFilter=kind.value;
  const q=search.value.trim().toLowerCase();
  const selected=state().entries.filter(x=>inScope(x)&&(!q||[x.activity,x.notes,name('projects',x.projectId)].some(v=>String(v??'').toLowerCase().includes(q)))&&
    (!kind.value||kind.value==='inbox'&&(!x.projectId||x.billable==null)||kind.value==='review'&&(x.reviewRequired||warning.has(x.id))||kind.value==='billable'&&x.billable===true||kind.value==='non'&&x.billable===false))
    .sort((a,b)=>(b.startMs??Date.parse(dateOf(b)))-(a.startMs??Date.parse(dateOf(a))));
  const pages=Math.max(1,Math.ceil(selected.length/100));pageIndex=Math.max(0,Math.min(pageIndex,pages-1));
  const rows=selected.slice(pageIndex*100,(pageIndex+1)*100).map(x=>{
   const pick=I('select','checkbox',picked.has(x.id),{'aria-label':'Select '+(x.activity||x.id)});
   pick.addEventListener('change',()=>pick.checked?picked.add(x.id):picked.delete(x.id));
   return [pick,dateOf(x),E('strong',{},x.activity||'(No activity)'),name('projects',x.projectId),duration(x.durationMs),
    x.reviewRequired||warning.has(x.id)?E('span',{class:'warning'},'Review'):x.billable==null?'Unclassified':x.billable?'Billable':'Non-billable',
    E('div',{class:'row'},B(linkedEntry(x.id)?'Billed · locked':'Edit',()=>editTime(x)),B('Duplicate',()=>editTime(x,{duplicate:true})),
    x.startMs!=null&&!linkedEntry(x.id)?B('Split',()=>splitTime(x)):null,
    x.projectId?B('Favorite',async()=>{await change(d=>{if(!d.favorites.some(f=>f.projectId===x.projectId&&f.activity===x.activity))d.favorites.push({projectId:x.projectId,activity:x.activity,billable:x.billable===true});});notify('Favorite saved.');}):null)];
  });
  list.replaceChildren(E('p',{class:'muted'},selected.length+' entries · page '+(pageIndex+1)+' of '+pages),
   selected.length?T(['Select','Date','Activity','Project','Elapsed','Class','Actions'],rows,'Time entries'):empty('No entries match these filters.'),
   pages>1?E('div',{class:'row'},B('Previous',()=>{pageIndex--;print();}),B('Next',()=>{pageIndex++;print();})):null);
 }
 search.addEventListener('input',()=>{pageIndex=0;print();});kind.addEventListener('change',()=>{pageIndex=0;print();});
 m.append(E('div',{class:'panel row'},search,kind,B('Classify selected',()=>{if(!picked.size)throw Error('Select the entries to classify.');classify([...picked]);}),
  lastUndo?B('Undo last time edit',async()=>{const undo=lastUndo;if(linkedEntry(undo.id))throw Error('Entry is already charged.');await change(d=>{const i=d.entries.findIndex(x=>x.id===undo.id);if(i<0)throw Error('Entry not found.');if(undo.old)d.entries[i]=undo.old;else d.entries.splice(i,1);audit(d,'time edit undone',undo.id);});notify('Time edit undone.');}):null),list);print();
}
function classify(ids){
 const p=S('project',projectOptions(false));p.required=true;
 dialog('Classify selected time',[F('Project',p),F('Billable',I('billable','checkbox',true)),E('p',{class:'muted'},'Unclassified rows receive an explicit snapshot. Previously classified rows keep their recorded rates; the rebilling rules are unchanged.')],async f=>{
  if(ids.some(linkedEntry))throw Error('A selected record is already charged; nothing changed.');
  await change(d=>{for(const id of ids){const row=d.entries.find(x=>x.id===id);if(!row)throw Error('Entry not found.');if(!row.projectId)Object.assign(row,snapshotRates(d,p.value,row.activity,dateOf(row)));row.projectId=p.value;row.billable=f.has('billable')&&project(p.value)?.pricing!=='nonbillable';audit(d,'time classified',id);}});notify(ids.length+' entries updated.');
 });
}
function splitTime(x){
 dialog('Split time',[F('Split at ('+zone+')',I('at','datetime-local','',{required:true}))],async f=>{
  const at=resolveLocalDateTime(f.get('at'),zone);
  const [a,b]=splitEntry(x,at,{leftId:newId(),rightId:newId()});
  await change(d=>{if(linkedEntry(x.id))throw Error('Billed entry cannot be split.');const i=d.entries.findIndex(y=>y.id===x.id);if(i<0)throw Error('Entry missing.');for(const row of [a,b]){row.date=day(row.startMs);row.roundedMs=billableDurationMs(row.durationMs,d.settings.rounding);}d.entries.splice(i,1,a,b);audit(d,'time split',x.id);});notify('Split saved as two records.');
 });
}
let calendarDay=day(), calendarSpan=7;
function calendar(){
 heading('Calendar','Review recorded time and potential gaps. Empty calendar space does not prove unrecorded work.',B('Add time',()=>editTime(null,{initialDay:calendarDay}),'primary'));
 const select=I('date','date',calendarDay);const span=S('span',[['1','Day'],['7','Week']],String(calendarSpan));span.setAttribute('aria-label','Calendar period');
 select.setAttribute('aria-label','Calendar start');
 select.addEventListener('change',()=>{if(select.value){calendarDay=select.value;render();}});span.addEventListener('change',()=>{calendarSpan=Number(span.value);render();});
 const first=Date.parse(calendarDay+'T00:00:00Z');
 m.append(E('div',{class:'panel row'},B('Previous period',()=>{calendarDay=day(first-calendarSpan*864e5);render();}),select,span,B('Next period',()=>{calendarDay=day(first+calendarSpan*864e5);render();})));
 const active=state().entries.filter(x=>dateOf(x)>=calendarDay&&dateOf(x)<day(first+calendarSpan*864e5));
 const windows=Array.from({length:calendarSpan},(_,i)=>{
  const d=day(first+i*864e5);const entries=active.filter(x=>dateOf(x)===d).sort((a,b)=>(a.startMs??Infinity)-(b.startMs??Infinity));
  const gaps=findGaps(entries,first+i*864e5+9*36e5,first+i*864e5+17*36e5,{minimumMs:60*60000});
  return P(d,entries.length?T(['Activity','Start (local)','Elapsed'],entries.map(x=>[B(x.activity||'Unclassified',()=>editTime(x)),shortDate(x.startMs),duration(x.durationMs)]),'Calendar day'):empty('No time recorded on this date.'),
    E('p',{class:'muted'},gaps.length+' unrepresented window(s) of at least one hour in the illustrative 09:00–17:00 UTC span.'));
 });
 m.append(E('div',{class:'grid'},windows));
}
function editClient(old=null){
 dialog(old?'Edit client':'New client',[F('Client name',I('name','text',old?.name,{required:true,maxlength:200})),F('Contact email',I('email','email',old?.email,{maxlength:200})),F('Default billing rate',I('rate','text',fieldAmount(old?.rateCents))),F('Default internal cost',I('cost','text',fieldAmount(old?.costRateCents)))],async f=>{
  const row={...old,id:old?.id??newId(),name:String(f.get('name')).trim(),email:f.get('email'),rateCents:cents(f.get('rate')),costRateCents:cents(f.get('cost'))};
  await change(d=>{if(old)d.clients[d.clients.findIndex(x=>x.id===old.id)]=row;else d.clients.push(row);audit(d,old?'client edited':'client added',row.id);});notify('Client saved.');
 });
}
function archive(kind,x){return change(d=>{d[kind].find(y=>y.id===x.id).archived=!x.archived;audit(d,x.archived?'restored':'archived',x.id);});}
function clients(){
 heading('Clients','Keep contact details and historical work together. Archiving does not remove records.',B('New client',()=>editClient(),'primary'));
 const get=financeView(state());const rows=state().clients.map(c=>{
  const s=get({clientId:c.id});return [c.name,c.email||'—',money(c.rateCents),duration(s.workedMs),money(s.receivedCents),money(s.resultCents),E('div',{class:'row'},B('Edit',()=>editClient(c)),B(c.archived?'Restore':'Archive',()=>archive('clients',c)),B('Projects',()=>{scope.clientId=c.id;scope.projectId='';go('Projects');}))];
 });
 m.append(rows.length?P('Client directory',T(['Client','Contact','Default rate','Hours','Received','Result','Actions'],rows,'Clients')):empty('Add a client to group projects and reporting.'));
}
function editProject(old=null){
 const d=state();const c=S('client',[['','Select a client'],...d.clients.filter(x=>!x.archived||x.id===old?.clientId).map(x=>[x.id,x.name])],old?.clientId??scope.clientId??'');c.required=true;
 const pricing=S('pricing',[['hourly','Hourly'],['fixed','Fixed price'],['nonbillable','Non-billable']],old?.pricing??'hourly');
 dialog(old?'Edit project':'New project',[F('Project name',I('name','text',old?.name,{required:true,maxlength:200})),E('div',{class:'grid'},F('Client',c),F('Pricing',pricing),
  F('Hourly billing rate',I('rate','text',fieldAmount(old?.rateCents))),F('Internal hourly cost',I('cost','text',fieldAmount(old?.costRateCents))),
  F('Fixed contract value',I('contract','text',fieldAmount(old?.contractCents))),F('Date to attribute fixed revenue (optional)',I('revenueDate','date',old?.revenueDate)),
  F('Hours budget',I('budget','number',old?.budgetMs!=null?old.budgetMs/3600000:'',{min:0,step:'any'})),F('Cost budget',I('budgetCost','text',fieldAmount(old?.budgetCents))),
  F('Target delivery',I('deadline','date',old?.deadline)),F('Hours remaining estimate',I('remaining','number',old?.remainingMs!=null?old.remainingMs/3600000:'',{min:0,step:'any'})))],async f=>{
  const before=old,mode=String(f.get('pricing'));
  const row={...old,id:old?.id??newId(),name:String(f.get('name')).trim(),clientId:c.value,pricing:mode,rateCents:cents(f.get('rate')),costRateCents:cents(f.get('cost')),
   contractCents:mode==='fixed'?cents(f.get('contract')):null,revenueDate:f.get('revenueDate')||null,budgetMs:f.get('budget')===''?null:hours(f.get('budget')),
   budgetCents:cents(f.get('budgetCost')),deadline:f.get('deadline')||null,remainingMs:f.get('remaining')===''?null:hours(f.get('remaining'))};
  await change(x=>{if(before){
   if(x.invoices.some(i=>i.projectId===before.id)&&(before.pricing!==row.pricing||before.clientId!==row.clientId||before.contractCents!==row.contractCents))throw Error('Billing history locks project ownership, pricing type and contract value.');
   x.projects[x.projects.findIndex(p=>p.id===row.id)]=row;
  }else x.projects.push(row);audit(x,before?'project edited':'project added',row.id);});notify('Project saved.');
 });
}
function editActivity(p){
 dialog('Add project activity',[F('Activity',I('name','text','',{required:true,maxlength:200})),F('Hourly rate (optional)',I('rate')),F('Internal hourly cost (optional)',I('cost'))],async f=>{
  const n=String(f.get('name')).trim();await change(d=>{if(d.activities.some(x=>x.projectId===p.id&&x.name.toLowerCase()===n.toLowerCase()))throw Error('This activity already exists.');d.activities.push({id:newId(),projectId:p.id,name:n,rateCents:cents(f.get('rate')),costRateCents:cents(f.get('cost'))});});notify('Activity added.');
 });
}
function projects(){
 heading('Projects','Compare worked time, estimates and contract amounts without turning this workspace into project management.',B('New project',()=>editProject(),'primary'));filterBar();
 const get=financeView(state());const rows=state().projects.filter(p=>(!scope.clientId||p.clientId===scope.clientId)&&(!scope.projectId||p.id===scope.projectId)).map(p=>{
  const x=get({projectId:p.id});const estimated=p.remainingMs!=null&&p.costRateCents!=null&&!x.unknownCostCount&&!x.reviewCount?x.laborCostCents+workAmount(p.remainingMs,p.costRateCents)+x.expenseCents:null;
  return P(p.name+(p.archived?' · Archived':''),E('p',{class:'muted'},name('clients',p.clientId)+' · '+p.pricing+(p.deadline?' · target '+p.deadline:'')),
   T(['Worked','Hours target','Cost target','Contract','Estimated final cost'],[[duration(x.workedMs),duration(p.budgetMs),money(p.budgetCents),money(p.contractCents),estimated==null?'Insufficient data':money(estimated)]],'Project estimates'),
   estimated!=null?E('p',{class:'muted'},'Projection = recorded labor and expenses + remaining hours × recorded project internal rate. Not a cash forecast.'):null,
   E('div',{class:'row'},B('Edit project',()=>editProject(p)),B(p.archived?'Restore':'Archive',()=>archive('projects',p)),B('Add activity',()=>editActivity(p)),
    B('View profitability',()=>{scope.projectId=p.id;scope.clientId='';go('Profitability');})),
   E('p',{class:'muted'},state().activities.filter(a=>a.projectId===p.id).map(a=>a.name).join(' · ')||'No preset activities.'));
 });
 m.append(rows.length?E('div',{class:'stack'},rows):empty('Add a project after creating a client.'));
}
function expenseLinked(id){return state().invoices.some(x=>x.lines.some(l=>l.kind==='expense'&&l.sourceId===id));}
function editExpense(old=null){
 if(old&&expenseLinked(old.id))throw Error('Expenses attached to billing history are read-only.');
 const proj=S('project',projectOptions(false,old?.projectId),old?.projectId??scope.projectId??'');proj.required=true;
 const attachment=I('receipt','file',null,{accept:ATTACHMENT_ACCEPT});
 dialog(old?'Edit expense':'New expense',[F('Project',proj),F('Date',I('date','date',old?.date??day(),{required:true})),
  F('Description',I('description','text',old?.description,{required:true,maxlength:200})),F('Category',I('category','text',old?.category,{maxlength:100})),
  F('Amount',I('cents','text',fieldAmount(old?.cents),{required:true,inputmode:'decimal'})),F('Reimbursable',I('reimbursable','checkbox',old?.reimbursable)),
  F('Optional receipt',attachment,'Up to 5 MiB. Kept on this device and included in full backups.')],async f=>{
  const value=cents(f.get('cents'));if(value==null||value<=0)throw Error('Enter a positive expense.');
  const row={...old,id:old?.id??newId(),projectId:proj.value,date:f.get('date'),description:String(f.get('description')).trim(),category:String(f.get('category')).trim(),cents:value,reimbursable:f.has('reimbursable')};
  if(attachment.files[0])row.attachment=await readAttachment(attachment.files[0]);
  await change(d=>{if(old)d.expenses[d.expenses.findIndex(x=>x.id===row.id)]=row;else d.expenses.push(row);audit(d,old?'expense edited':'expense added',row.id);});notify('Expense saved.');
 });
}
function expenses(){
 heading('Expenses','Separate directly absorbed expenses from items eligible for reimbursement.',B('New expense',()=>editExpense(),'primary'));filterBar();
 const {allocated}=validateFinance(state());
 const rows=state().expenses.filter(inScope).map(x=>[x.date,x.description,x.category??'—',name('projects',x.projectId),money(x.cents),x.reimbursable?'Reimbursable · '+money(allocated.get('expense:'+x.id)??0)+' billed':'Non-reimbursable',
   E('div',{class:'row'},B(expenseLinked(x.id)?'Billed · locked':'Edit',()=>editExpense(x)),x.attachment?B('Download receipt',()=>download(x.attachment.data,x.attachment.name)):null)]);
 m.append(rows.length?P('Expense ledger',T(['Date','Description','Category','Project','Value','Recovery','Actions'],rows,'Expenses')):empty('No expenses in this view.'));
}
function billSources(p,prepared=validateFinance(state())){
 if(!p)return [];
 const {allocated,blocked}=prepared;
 const remaining=(kind,id,n)=>n-(allocated.get(kind+':'+id)??0);
 const lines=[];
 if(p.pricing==='fixed'&&p.contractCents!=null)lines.push({kind:'fixed',sourceId:p.id,cents:remaining('fixed',p.id,p.contractCents),label:'Fixed contract · '+p.name});
 if(p.pricing==='hourly')for(const x of state().entries)if(x.projectId===p.id&&x.billable===true&&x.rateCents!=null&&!x.reviewRequired&&!blocked.has(x.id))lines.push({kind:'time',sourceId:x.id,cents:remaining('time',x.id,workAmount(x.roundedMs??x.durationMs,x.rateCents)),label:(x.activity||'Time')+' · '+dateOf(x)});
 for(const x of state().expenses)if(x.projectId===p.id&&x.reimbursable===true)lines.push({kind:'expense',sourceId:x.id,cents:remaining('expense',x.id,x.cents),label:x.description+' · reimbursement'});
 return lines.filter(l=>l.cents>0);
}
function editInvoice(){
 const p=S('project',projectOptions(false),scope.projectId);p.required=true;const lines=E('div',{class:'stack'});let picks=[];
 const mount=()=>{picks=billSources(project(p.value)).map((x,i)=>{
  const include=I('pick'+i,'checkbox'),value=I('val'+i,'text',fieldAmount(x.cents),{inputmode:'decimal'});
  return {x,include,value,view:E('div',{class:'grid'},F('Include '+x.label,include),F('Charge amount · max '+money(x.cents),value))};
 });lines.replaceChildren(...(picks.length?picks.map(x=>x.view):[empty('No eligible unbilled sources in this project.')]));};
 p.addEventListener('change',mount);mount();
 dialog('Record a charge',[F('Project',p),F('Commercial reference',I('reference','text','',{required:true,maxlength:100})),
  E('div',{class:'grid'},F('Issue date',I('date','date',day(),{required:true})),F('Due date',I('due','date',day(),{required:true})),F('Discount',I('discount','text','',{inputmode:'decimal'}))),
  E('p',{class:'muted'},'Select eligible sources. You can enter a partial amount. This does not send a document or move money.'),lines],async f=>{
  const selected=picks.filter(x=>x.include.checked).map(({x,value})=>{const n=cents(value.value);if(!n||n>x.cents)throw Error('Charge each source by no more than its available amount.');return {kind:x.kind,sourceId:x.sourceId,cents:n};});
  if(!selected.length)throw Error('Select one or more sources.');const x={id:newId(),projectId:p.value,reference:String(f.get('reference')).trim(),date:f.get('date'),dueDate:f.get('due'),discountCents:cents(f.get('discount'))??0,lines:selected,receipts:[]};
  await change(d=>{if(d.invoices.some(i=>i.reference===x.reference))throw Error('This commercial reference already exists.');d.invoices.push(x);audit(d,'charge posted',x.id);});notify('Charge recorded.');
 },'Save charge');
}
function invoiceReceipt(i,r=null){
 const date=I('date','date',day(),{required:true});
 const amount=I('amount','text','',{inputmode:'decimal',required:true});
 dialog(r?'Reverse receipt':'Record receipt',[F('Date',date),F('Amount',amount),F('Reason / reference',I('reason','text','',{required:!!r,maxlength:200})),r?E('p',{class:'muted'},'Partial reversals are supported. Original receipt remains in history and this does not move money.'):null],async f=>{
  const n=cents(f.get('amount'));if(!n)throw Error('Enter a positive amount.');
  await change(d=>{const inv=d.invoices.find(v=>v.id===i.id);inv.receipts.push({id:newId(),date:date.value,cents:r?-n:n,...(r?{reversesId:r.id}:{}),reference:f.get('reason')});audit(d,r?'receipt reversed':'receipt recorded',i.id);});notify(r?'Reversal recorded.':'Receipt recorded.');
 });
}
function voidInvoice(i){
 dialog('Void charge',[F('Correction date',I('date','date',day(),{required:true})),F('Reason',I('reason','text','',{required:true,maxlength:220})),E('p',{class:'warning'},'The original charge stays in the ledger. Its sources become available for a new charge. Reverse any received amount first.')],async f=>{
  await change(d=>{const x=d.invoices.find(w=>w.id===i.id);if(x.receipts.reduce((n,r)=>n+r.cents,0)!==0)throw Error('Reverse the net receipts first.');x.voided=true;x.voidDate=f.get('date');x.voidReason=f.get('reason');audit(d,'charge voided',i.id);});notify('Charge voided. Its history was retained.');
 });
}
function invoiceDetail(i){
 const total=i.lines.reduce((n,r)=>n+r.cents,0)-(i.discountCents??0);
 const paid=i.receipts.reduce((n,r)=>n+r.cents,0);
 const d=E('dialog',{'aria-labelledby':'charge-detail'},E('h2',{id:'charge-detail'},i.reference||'Billing record'),
  E('p',{class:'muted'},'Issue '+i.date+' · due '+i.dueDate+(i.voided?' · Void '+i.voidDate+' · '+(i.voidReason||''):'')+' · '+money(total)+' posted · '+money(paid)+' received net'),
  T(['Source','Identifier','Amount'],i.lines.map(x=>[x.kind,x.sourceId,money(x.cents)]),'Charge sources'),
  E('h3',{},'Receipt history'),i.receipts.length?T(['Date','Value','Reason','Action'],i.receipts.map(r=>[r.date,money(r.cents),r.reference||'—',r.cents>0&&!i.voided?B('Reverse',()=>{d.close();invoiceReceipt(i,r);}):'—']),'Receipts'):empty('No receipts.'),
  E('div',{class:'row'},B('Close',()=>d.close()),!i.voided?B('Record receipt',()=>{d.close();invoiceReceipt(i);},'primary'):null,!i.voided?B('Void charge',()=>{d.close();voidInvoice(i);}):null,B('Open billing document',()=>{
   d.close();Object.assign(scope,{clientId:project(i.projectId)?.clientId??'',projectId:i.projectId,from:'',to:''});
   view='Reports';report='Billing Statement';reportStatus='';reportInvoiceId=i.id;render();m.focus();window.scrollTo(0,0);
  })));
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
}
function billing(){
 heading('Billing','Allocate valid time, fixed contracts or expenses. Record receipts and corrections without changing the original history.',B('New charge',()=>editInvoice(),'primary'));filterBar();
 const rows=state().invoices.filter(inScope).map(i=>{const n=i.voided?0:i.lines.reduce((x,r)=>x+r.cents,0)-(i.discountCents??0),paid=i.receipts.reduce((x,r)=>x+r.cents,0);return [B(i.reference||'View charge',()=>invoiceDetail(i)),name('projects',i.projectId),i.date,i.dueDate,money(n),money(paid),money(Math.max(n-paid,0)),money(Math.max(paid-n,0)),i.voided?'Void':n>paid&&i.dueDate<day()?E('span',{class:'warning'},'Overdue'):'Current'];});
 m.append(rows.length?P('Billing ledger',T(['Reference','Project','Issued','Due','Net billed','Net received','Outstanding','Credit','State'],rows,'Billing ledger')):empty('There are no charges in this view.'));
}
function profitability(){
 heading('Profitability','See what work produced, what it cost and why a result is missing. Economic results are not cash.',B('Pricing calculator',()=>$('#pricing-tools')?.scrollIntoView(),'primary'));filterBar();
 const get=financeView(state()), g=get(scope);
 const order=S('sort',[['result','Lowest result first'],['hours','Most hours first'],['revenue','Most revenue first']],sortProfit);order.setAttribute('aria-label','Sort profitability');
 order.addEventListener('change',()=>{sortProfit=order.value;render();});
 const rows=(xs,type)=>{
  const dataset=xs.map(a=>[a,get({...scope,[type+'Id']:a.id})]);
  dataset.sort((a,b)=>sortProfit==='hours'?b[1].workedMs-a[1].workedMs:sortProfit==='revenue'?b[1].attributedCents-a[1].attributedCents:(a[1].resultCents??Infinity)-(b[1].resultCents??Infinity));
  return dataset.map(([a,f])=>{const total=f.workedMs, budget=a.budgetMs;const reasons=[];
   if(f.resultCents!=null&&f.resultCents<0)reasons.push('Costs exceed attributed revenue');
   if(f.effectiveRateCents!=null&&total&&!f.unknownCostCount&&f.effectiveRateCents<Math.round(f.laborCostCents*3600000/total))reasons.push('Realized rate below direct labor per hour');
   if(budget>0&&total>=budget*(state().settings.budgetAlert??.8))reasons.push('Used '+(100*total/budget).toFixed(0)+'% of hours');
   if(f.unbilledCents>0)reasons.push(money(f.unbilledCents)+' unbilled');
   if(f.unrecoveredExpenseCents>0)reasons.push(money(f.unrecoveredExpenseCents)+' reimbursable not recovered');
   if(f.unknownCostCount||f.unknownRateCount||f.reviewCount)reasons.push('Incomplete financial inputs');
   return [B(a.name,()=>{scope[type+'Id']=a.id;render();}),duration(total),duration(f.nonbillableMs),money(f.attributedCents),money(f.expenseCents),
     money(f.effectiveRateCents),total&&!f.unknownCostCount?money(Math.round(f.laborCostCents*3600000/total)):'Not known',money(f.resultCents),percent(f.marginBasisPoints),
     reasons.length?E('span',{class:'warning'},reasons.join(' · ')):'—'];
  });
 };
 const headers=['Name','Worked','Non-billable','Revenue','Expenses','Revenue / h','Labor / h','Result','Margin','Why flagged'];
 const list=state().projects.filter(p=>(!scope.clientId||p.clientId===scope.clientId)&&(!scope.projectId||p.id===scope.projectId));
 m.append(E('div',{class:'cards'},metric('Economic result',money(g.resultCents),'Based on attributable revenue'),metric('Revenue per hour',money(g.effectiveRateCents),'Total relevant work'),metric('Margin',percent(g.marginBasisPoints),'Available with complete data')),
 E('div',{class:'panel row'},E('span',{},'Sort analyses'),order),
 P('Projects',list.length?T(headers,rows(list,'project'),'Project profitability'):empty('No projects in scope.')),
 P('Clients',state().clients.length?T(headers,rows(state().clients.filter(c=>!scope.clientId||c.id===scope.clientId),'client'),'Client profitability'):empty('No clients in scope.')),
 pricingTools(g));
}
function pricingTools(f){
 const box=P('Pricing calculator');box.id='pricing-tools';
 function form(title,inputs,calculate){
  const output=E('p',{role:'status',class:'muted'});let last=null;
  const controls=inputs.map(([k,label,val])=>F(label,I(k,'number',val,{min:0,step:'any',required:true})));
  const node=E('form',{class:'stack',onsubmit:ev=>{ev.preventDefault();try{const form=Object.fromEntries(new FormData(node));last=calculate(form);output.className='good';output.textContent=last.text;}catch(err){last=null;output.className='warning';output.textContent=err.message;}}}, controls,E('button',{type:'submit',class:'primary'},'Calculate'),output,
   B('Save scenario',async()=>{if(!last)throw Error('Calculate a scenario before saving.');await change(d=>{d.scenarios.push({...last,id:newId(),label:title,date:day()});});notify('Scenario saved locally.');}));
  return P(title,node);
 }
 const basis=n=>Math.round(Number(n)*100);
 const h=form('Hourly target',[['hours','Available hours',160],['billable','Billable utilization %',f.utilizationBasisPoints==null?65:f.utilizationBasisPoints/100],['pay','Desired compensation',4000],['fixed','Fixed overhead',500],['operating','Other operating expenses',200],['margin','Target margin %',20]],v=>{
  const rate=rateQuote({availableMs:hours(v.hours),billableBasisPoints:basis(v.billable),desiredPayCents:cents(v.pay),fixedCostCents:cents(v.fixed),operatingCents:cents(v.operating),marginBasisPoints:basis(v.margin)});
  return {kind:'hourly',text:'Required rate: '+money(rate)+' per billable hour.',rateCents:rate};
 });
 const fixed=form('Fixed project',[['hours','Estimated hours',40],['cost','Internal cost / hour',30],['direct','Direct expenses',100],['risk','Risk reserve %',10],['margin','Target margin %',25]],v=>{
  const a={estimatedMs:hours(v.hours),costRateCents:cents(v.cost),directCents:cents(v.direct),riskBasisPoints:basis(v.risk),marginBasisPoints:basis(v.margin)};
  const s=fixedQuote(a),u=fixedQuote({...a,estimatedMs:Math.round(a.estimatedMs*1.25)}),q=fixedQuote({...a,estimatedMs:Math.round(a.estimatedMs*1.5)});
  return {kind:'fixed',text:'Price '+money(s.priceCents)+' · risk-adjusted break-even '+money(s.breakEvenCents)+' · quote at +25% hours '+money(u.priceCents)+' · at +50% '+money(q.priceCents),contractCents:s.priceCents,budgetMs:a.estimatedMs};
 });
 box.append(E('p',{class:'muted'},'Margin is a share of selling price, not markup. Estimates exclude automatic taxes.'),E('div',{class:'grid'},h,fixed),
  ...state().scenarios.slice(-8).map(s=>E('p',{},s.label+' · '+s.text+' ',B('Copy into project draft',()=>transferScenario(s)))));
 return box;
}
function transferScenario(s){
 const p=S('project',projectOptions(false));p.required=true;
 dialog('Confirm scenario transfer',[F('Project',p),E('p',{class:'muted'},'This changes the default hourly rate or the unbilled fixed contract. Existing time snapshots will not change.')],async()=>{
  await change(d=>{const row=d.projects.find(x=>x.id===p.value);if(!row)throw Error('Select a project.');
   if(row.pricing!==s.kind)throw Error('The scenario must match the project billing type.');
   if(s.kind==='fixed'&&d.invoices.some(x=>x.projectId===row.id))throw Error('This contract has billing history.');
   if(s.kind==='fixed'){row.contractCents=s.contractCents;row.budgetMs=s.budgetMs;}else row.rateCents=s.rateCents;
   audit(d,'pricing scenario applied',row.id);});notify('Scenario applied.');
 });
}
const reportNames=['Detailed Timesheet','Weekly Timesheet','Client Activity Report','Project Activity Report','Unbilled Work Report','Project Profitability','Client Profitability','Budget vs Actual','Expenses Report','Billing Statement','Receivables Report','Monthly Financial Summary'];
function reportData(type,external=false){
 const d=state(), get=financeView(d), blocked=validateFinance(d).blocked;
 const selected=d.entries.filter(x=>inScope(x)&&(!reportStatus||reportStatus==='billable'&&x.billable===true||reportStatus==='nonbillable'&&x.billable===false||reportStatus==='review'&&(x.reviewRequired||blocked.has(x.id))));
 const invoiceInView=i=>{
  if(reportInvoiceId&&i.id!==reportInvoiceId)return false;
  if(!inScope(i)||!reportStatus)return inScope(i);
  const net=i.voided?0:i.lines.reduce((n,l)=>n+l.cents,0)-(i.discountCents??0),paid=i.receipts.reduce((n,r)=>n+r.cents,0);
  return reportStatus==='overdue'?!i.voided&&net>paid&&i.dueDate<day():reportStatus==='open'?!i.voided&&net>paid:reportStatus==='paid'?!i.voided&&net>0&&net<=paid:reportStatus==='void'&&i.voided;
 };
 if(type==='Detailed Timesheet'||type==='Client Activity Report'||type==='Project Activity Report')return [['UTC / work date','Client','Project','Activity','Hours','Classification'],selected.map(x=>[dateOf(x),name('clients',project(x.projectId)?.clientId),name('projects',x.projectId),x.activity||'—',duration(x.durationMs),x.reviewRequired||blocked.has(x.id)?'Review · excluded from totals':x.billable==null?'Unclassified':x.billable?'Billable':'Non-billable'])];
 if(type==='Weekly Timesheet'){
  const rows={};
  for(const x of selected){if(x.reviewRequired||blocked.has(x.id))continue;const n=Date.parse(dateOf(x)+'T00:00:00Z');if(!Number.isFinite(n))continue;const weekday=(new Date(n).getUTCDay()+6)%7;const w=day(n-weekday*864e5);(rows[w]??=[]).push(x);}
  return [['Week beginning (Monday)','Billable hours','Non-billable hours','Unclassified'],Object.entries(rows).sort().map(([x,ys])=>[x,...[true,false,null].map(b=>duration(ys.filter(e=>(e.billable??null)===b).reduce((sum,e)=>sum+e.durationMs,0)))])];
 }
 if(type==='Unbilled Work Report')return [['Project','Source','Description','Available'],d.projects.filter(p=>(!scope.projectId||p.id===scope.projectId)&&(!scope.clientId||p.clientId===scope.clientId)).flatMap(p=>billSources(p).filter(x=>{const src=x.kind==='time'?d.entries.find(e=>e.id===x.sourceId):x.kind==='expense'?d.expenses.find(e=>e.id===x.sourceId):null;return !src||inScope(src);}).map(l=>[p.name,l.kind,l.label,money(l.cents)]))];
 if(type.endsWith('Profitability')){
  const key=type.startsWith('Project')?'projectId':'clientId', list=type.startsWith('Project')?d.projects:d.clients;
  const values=list.filter(x=>(!scope[key]||scope[key]===x.id)&&(!x.clientId||!scope.clientId||x.clientId===scope.clientId)).map(x=>[x,get({...scope,[key]:x.id})]);
  return [['Name','Worked hours','Attributed revenue',...(external?[]:['Known labor cost','Expenses','Economic result','Margin'])],values.map(([x,f])=>[x.name,duration(f.workedMs),money(f.attributedCents),...(external?[]:[f.unknownCostCount?'Not known':money(f.laborCostCents),money(f.expenseCents),money(f.resultCents),percent(f.marginBasisPoints)])])];
 }
 if(type==='Budget vs Actual')return [['Project','Worked','Hours budget',...(external?[]:['Cost budget','Recorded direct labor'])],d.projects.filter(p=>(!scope.projectId||scope.projectId===p.id)&&(!scope.clientId||scope.clientId===p.clientId)).map(p=>{const f=get({...scope,projectId:p.id});return [p.name,duration(f.workedMs),duration(p.budgetMs),...(external?[]:[money(p.budgetCents),f.unknownCostCount?'Not known':money(f.laborCostCents)])];})];
 if(type==='Expenses Report')return [['Date','Project','Description','Reimbursable','Amount'],d.expenses.filter(x=>inScope(x)&&(!external||x.reimbursable)).map(x=>[x.date,name('projects',x.projectId),x.description,x.reimbursable?'Yes':'No',money(x.cents)])];
 if(type==='Billing Statement'||type==='Receivables Report')return [['Reference','Project','Issued','Due','Amount due','Received','Outstanding','Credit','State'],d.invoices.filter(i=>invoiceInView(i)&&(type!=='Receivables Report'||!i.voided&&i.lines.reduce((n,l)=>n+l.cents,0)-(i.discountCents??0)>i.receipts.reduce((n,r)=>n+r.cents,0))).map(i=>{const total=i.voided?0:i.lines.reduce((s,x)=>s+x.cents,0)-(i.discountCents??0), paid=i.receipts.reduce((s,x)=>s+x.cents,0);return [i.reference,name('projects',i.projectId),i.date,i.dueDate,money(total),money(paid),money(Math.max(total-paid,0)),money(Math.max(paid-total,0)),i.voided?'Void':'Open'];})];
 return [['Month','Net billed','Net received',...(external?[]:['Economic result'])],Array.from({length:12},(_,i)=>{const x=new Date();x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()-11+i);const from=day(+x);x.setUTCMonth(x.getUTCMonth()+1);const to=day(+x-864e5);if(scope.from&&to<scope.from||scope.to&&from>scope.to)return null;const f=get({...scope,from:scope.from>from?scope.from:from,to:scope.to&&scope.to<to?scope.to:to});return [from.slice(0,7),money(f.billedCents),money(f.receivedCents),...(external?[]:[money(f.resultCents)])];}).filter(Boolean)];
}
function reportView(){
 heading('Reports','Choose an operational report and preview the rows before sharing.');filterBar();
 const choose=S('report',reportNames.map(x=>[x,x]),report), outside=I('external','checkbox',Boolean(reportInvoiceId)), paper=E('article',{class:'panel print-sheet'});
 const status=S('reportStatus',[]);const targeted=()=>Boolean(scope.clientId||scope.projectId);
 const guard=()=>{if(outside.checked&&!targeted())throw Error('Select a client or project before exporting a client copy.');};
 const csv=B('Export report CSV',()=>{guard();const [heads,rows]=reportData(report,outside.checked);download(toCsv(heads,rows),'prisma-billable-report-'+day()+'.csv');});
 const pdf=B('Print / Save PDF',async()=>{guard();if(window.prismaDesktop?.saveReportPdf){if(await window.prismaDesktop.saveReportPdf({landscape:reportData(report,outside.checked)[0].length>7}))notify('PDF saved.');}
  else window.print();},'primary');
 function options(){
  const timing=report==='Weekly Timesheet'||report==='Detailed Timesheet'||report.endsWith('Activity Report');
  const billing=report==='Billing Statement'||report==='Receivables Report';
  const valid=[['','All'],...(timing?[['billable','Billable'],['nonbillable','Non-billable'],['review','Needs review']]:billing?[['open','Outstanding'],['overdue','Overdue'],['paid','Paid'],['void','Void']]:[])];
  if(!valid.some(([x])=>x===reportStatus))reportStatus='';
  status.replaceChildren(...valid.map(([value,label])=>E('option',{value},label)));status.value=reportStatus;status.disabled=valid.length===1;
 }
 function print(){
  options();csv.disabled=pdf.disabled=outside.checked&&!targeted();
  if(outside.checked&&!targeted()){paper.replaceChildren(empty('Select a client or project above to preview a client copy. Internal costs and records for other clients are not included in a scoped client copy.'));return;}
  const [heads,rows]=reportData(report,outside.checked), b=state().settings;
  paper.replaceChildren(b.companyLogo?E('img',{src:b.companyLogo,alt:'Company logo',width:55}):null,E('h2',{},report),b.companyName?E('p',{},b.companyName):null,b.companyContact?E('p',{class:'muted'},b.companyContact):null,
    E('p',{class:'muted'},(outside.checked?'Client copy · costs omitted':'Internal workspace copy')+' · '+cur()+(scope.from||scope.to?' · '+(scope.from||'start')+' to '+(scope.to||'present'):'')),
    rows.length?T(heads,rows.slice(0,5000),report):empty('No matching records.'),
    rows.length>5000?E('p',{class:'warning'},'Preview / PDF limited to 5,000 rows. CSV includes all filtered rows.'):null);}
 choose.addEventListener('change',()=>{if(report!==choose.value){reportStatus='';reportInvoiceId=null;}report=choose.value;print();});
 status.addEventListener('change',()=>{reportStatus=status.value;print();});outside.addEventListener('change',print);
 m.append(E('section',{class:'panel row no-print'},F('Report',choose),F('Status',status),F('Client copy · omit internal costs',outside),csv,pdf,reportInvoiceId?B('Clear charge selection',()=>{reportInvoiceId=null;render();}):null),paper);print();
}
function csvWizard(){
 const kind=S('kind',Object.keys(IMPORT_FIELDS).map(x=>[x,x]),'clients'), file=I('file','file',null,{accept:'.csv,text/csv'});
 const map=E('div',{class:'grid'}),result=E('div',{class:'stack',role:'status'}), d=E('dialog',{'aria-labelledby':'csv-title'},E('h2',{id:'csv-title'},'Import CSV'));
 let source=null,picks=[],plan=null;
 const apply=B('Import confirmed rows',async()=>{if(!plan||plan.issues.length)throw Error('Preview a valid CSV first.');
  await change(x=>{const y=applyImport(plan,x);audit(y,'CSV import',kind.value);return y;});d.close();notify('Import saved.');},'primary');apply.disabled=true;
 const preview=B('Preview import',()=>{if(!source)throw Error('Choose a CSV first.');const mapping=Object.fromEntries(picks.filter(([,v])=>v.value).map(([k,v])=>[k,v.value]));
  plan=previewImport(source,{kind:kind.value,mapping},state());
  result.replaceChildren(E('p',{},plan.count+' new rows · '+plan.duplicates+' duplicate(s) · '+plan.issues.length+' issue(s). Nothing written.'),...plan.issues.slice(0,6).map(x=>E('p',{class:'warning'},typeof x==='string'?x:(x.message??JSON.stringify(x)))));
  apply.disabled=plan.issues.length>0||!plan.count;
 });
 function mapping(){map.replaceChildren();picks=[];plan=null;apply.disabled=true;result.replaceChildren();if(!source)return;const {headers}=parseCsv(source);for(const {key,required} of IMPORT_FIELDS[kind.value]){const s=S(key,[['','Not mapped'],...headers.map(h=>[h,h])],headers.find(h=>h.toLowerCase()===key.toLowerCase())??'');s.addEventListener('change',()=>{plan=null;apply.disabled=true;result.replaceChildren();});picks.push([key,s]);map.append(F(key+(required?' · required':''),s));}}
 kind.addEventListener('change',()=>{try{mapping();}catch(e){result.textContent=e.message;}});file.addEventListener('change',async()=>{const chosen=file.files[0];source=null;plan=null;apply.disabled=true;if(!chosen)return;try{if(chosen.size>32*1024*1024)throw Error('Choose a CSV up to 32 MiB.');source=new TextDecoder('utf-8',{fatal:true}).decode(await chosen.arrayBuffer());mapping();}catch(e){result.textContent=e.message;}});
 d.append(E('p',{class:'muted'},'Review column mapping and validated records before committing. Files are not sent anywhere. No verified vendor-specific preset is currently offered.'),F('Data type',kind),F('UTF-8 CSV file',file),map,result,E('div',{class:'row'},preview,apply,B('Cancel',()=>d.close())));
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
}
function addDatedRate(){
 const data=state(),kind=S('scope',[['workspace','Workspace'],['client','Client'],['project','Project'],['activity','Activity']],'workspace');
 const target=S('target',[['','Workspace']],''), date=I('date','date',day(),{required:true});
 kind.addEventListener('change',()=>{const options=kind.value==='workspace'?[['','Workspace']]:[['','Select a record'],...(data[kind.value==='activity'?'activities':kind.value+'s']??[]).filter(x=>!x.archived).map(x=>[x.id,x.name])];
  target.replaceChildren(...options.map(([id,label])=>E('option',{value:id},label)));target.required=kind.value!=='workspace';});
 dialog('Add dated rate',[E('p',{class:'muted'},'Effective for new snapshots only. Changing an old time entry is never automatic.'),F('Rate scope',kind),F('Target',target),F('Effective from',date),F('Billing per hour',I('rate')),F('Internal cost per hour',I('cost'))],async f=>{
  const row={id:newId(),scope:kind.value,scopeId:target.value,effectiveFrom:date.value,rateCents:cents(f.get('rate')),costRateCents:cents(f.get('cost'))};
  if(row.rateCents==null&&row.costRateCents==null)throw Error('Enter a billing rate or internal cost.');
  await change(d=>{if(d.rates.some(x=>x.scope===row.scope&&x.scopeId===row.scopeId&&x.effectiveFrom===row.effectiveFrom))throw Error('There is already a rate with this target and date.');d.rates.push(row);audit(d,'dated rate added',row.id);});notify('Dated rate added.');
 });
}
function settings(){
 heading('Settings & Backup','The workspace is stored on this device. Keep a verified backup outside the app.');
 const d=state(), s=d.settings;
 const c=S('currency',['USD','CAD','GBP','EUR','AUD','NZD','BRL'].map(x=>[x,x]),s.currency);
 c.disabled=!!(d.entries.length||d.expenses.length||d.invoices.length||d.timer||d.rates.length||d.projects.length||d.clients.length||d.activities.length||d.scenarios.length);
 const logo=I('logo','file',null,{accept:'image/png'});let removeLogo=false;
 const form=E('form',{class:'stack',onsubmit:async ev=>{ev.preventDefault();try{const f=new FormData(form);let dataUri=null;if(logo.files[0]){
  const chosen=logo.files[0];if(chosen.type!=='image/png'||chosen.size>512*1024)throw Error('Use a PNG company logo up to 512 KiB.');
  const a=await readAttachment(chosen);const x=new Uint8Array(await a.data.arrayBuffer());let b='';for(let i=0;i<x.length;i+=8192)b+=String.fromCharCode(...x.subarray(i,i+8192));dataUri='data:image/png;base64,'+btoa(b);
 }
 await change(x=>{x.settings.currency=c.value;x.settings.defaultRateCents=cents(f.get('rate'));x.settings.defaultCostRateCents=cents(f.get('cost'));x.settings.rounding={mode:f.get('rounding'),incrementMs:Number(f.get('increment'))*60000};
  x.settings.companyName=String(f.get('company')).trim();x.settings.companyContact=String(f.get('contact')).trim();if(removeLogo)delete x.settings.companyLogo;if(dataUri)x.settings.companyLogo=dataUri;x.settings.budgetAlert=Number(f.get('budget'))/100;});notify('Settings saved.');}catch(e){notify(e.message,true);}}},
  E('div',{class:'grid'},F('Currency',c,'Currency is locked once business records exist.'),F('Default hourly billing rate',I('rate','text',fieldAmount(s.defaultRateCents))),F('Default internal hourly cost',I('cost','text',fieldAmount(s.defaultCostRateCents))),
  F('Billable rounding',S('rounding',[['none','Preserve exact time'],['nearest','Nearest increment'],['up','Up'],['down','Down']],s.rounding?.mode??'none')),
  F('Increment (minutes)',I('increment','number',(s.rounding?.incrementMs??60000)/60000,{min:1,max:60,required:true})),F('Hours budget warning %',I('budget','number',Math.round((s.budgetAlert??.8)*100),{min:1,max:100,required:true})),
  F('Document company',I('company','text',s.companyName,{maxlength:180})),F('Document contact',I('contact','text',s.companyContact,{maxlength:220})),F('Document logo (PNG)',logo)),
  s.companyLogo?B('Remove saved logo on save',()=>{removeLogo=true;notify('Logo will be removed when settings are saved.');}):null,E('button',{type:'submit',class:'primary'},'Save settings'));
 const restore=I('backupFile','file',null,{accept:'.pbak'});restore.setAttribute('aria-label','Billable backup file');
 const backup=P('Portable backup',E('p',{class:'muted'},'A full .pbak includes workspace data and expense receipts. It has integrity checks and is not encrypted. Restoring replaces this workspace; CSV is not a backup.'),
  E('div',{class:'row'},B('Download full backup',async()=>{download(await createArchive(state()),'prisma-billable-'+day()+'.pbak');notify('Download started. Save a copy away from this device.');},'primary'),restore,
  B('Verify and restore',async()=>{if(demo)throw Error('Exit the demo before restoring.');if(!restore.files[0])throw Error('Select a .pbak file first.');
   const original=revision, data=await parseArchive(restore.files[0]);
   dialog('Replace this workspace?',[E('p',{class:'warning'},'Verified '+data.entries.length+' time entries and '+data.expenses.length+' expenses. Restore replaces existing records and cannot merge them.')],async()=>{if(revision!==original)throw Error('Workspace changed while the backup was verified. Start again.');await change(()=>data);notify('Backup restored.');},'Replace workspace');
  })));
 const type=S('kind',Object.keys(IMPORT_FIELDS).map(x=>[x,x]),'entries');type.setAttribute('aria-label','CSV export data type');
 const csv=P('CSV migration',E('p',{class:'muted'},'CSV imports are previewed, checked and committed together. Time rows without timestamps need a date and duration.'),E('div',{class:'row'},B('Import CSV',()=>csvWizard(),'primary'),type,B('Export migration CSV',()=>download(exportImportCsv(type.value,state()),'prisma-billable-'+type.value+'.csv'))));
 const auditPanel=P('Change history',d.audit.length?T(['When','Action','Record'],d.audit.slice(-40).reverse().map(x=>[x.at,x.action??x.type??'Change',x.ref??x.kind??'—']),'Local change history'):empty('No tracked edits.'));
 m.append(E('div',{class:'grid'},P('Workspace and document branding',form),E('div',{class:'stack'},backup,csv,P('Local privacy',E('p',{class:'muted'},'No account or telemetry. This version does not monitor applications or window titles. Ctrl+Shift+T starts or pauses the global timer.')))),
 P('Dated rates',B('Add dated rate',()=>addDatedRate(),'primary'),d.rates.length?T(['Scope','Effective from','Billing / h','Cost / h'],d.rates.slice(-50).reverse().map(x=>[x.scope+(x.scopeId?' · '+name(x.scope==='activity'?'activities':x.scope+'s',x.scopeId):''),x.effectiveFrom,money(x.rateCents),money(x.costRateCents)]),'Rate schedules'):E('p',{class:'muted'},'No dated schedules. Defaults and explicit record overrides still work.')),auditPanel);
}
document.addEventListener('keydown',ev=>{
 if(ev.ctrlKey&&ev.shiftKey&&ev.code==='KeyT'&&!ev.repeat&&!document.querySelector('dialog[open]')){
  ev.preventDefault();
  if(!saved||busy)return;
  const fn=state().timer?.status==='running'?()=>change(d=>{d.timer=pauseTimer(d.timer,now());}):!state().timer?()=>start({projectId:timerProject}):null;
  if(fn)fn().catch(e=>notify(e.message,true));
 }
});
setInterval(()=>{if(!saved)return;const p=$('#elapsed');if(p&&state().timer){const i=inspectTimer(state().timer,now());p.textContent=clockString(i.elapsedMs);if(i.reviewRequired&&!toolbar.querySelector('button.primary')?.textContent.includes('Review'))displayTimer();}},1000);
setInterval(()=>{if(saved&&!busy&&!demo&&saved.timer?.status==='running')change(d=>{d.timer=checkpointTimer(d.timer,now());},{refresh:false,check:false}).catch(e=>notify(e.message,true));},30000);
(async()=>{try{
 ({data:saved,revision}=await load());recent=saved.entries.findLast(x=>x.projectId&&!saved.projects.find(p=>p.id===x.projectId)?.archived)??null;render();
 if(saved.timer?.status==='running')await change(d=>{d.timer=checkpointTimer(d.timer,now());});
}catch(err){m.replaceChildren(E('h1',{},'Workspace unavailable'),empty(err.message),B('Try opening again',()=>location.reload()));}})();

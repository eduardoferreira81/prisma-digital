import {renderCalendar,rescheduleCalendarEntry,DEFAULT_GAP_SCHEDULE,validateGapSchedule} from './lib/calendar.mjs';
import {localDay,workspaceTimeZone,periodPreset} from './lib/periods.mjs';
import {trendRanges,previousPeriod,splitKnown} from './lib/analytics.mjs';
import {richDemo} from './lib/demo.mjs';
import {emptyWorkspace,validateWorkspace,newId,demoWorkspace,snapshotRates} from './lib/workspace.mjs';
import {load,save,createArchive,parseArchive,readAttachment,ATTACHMENT_ACCEPT} from './lib/storage.mjs';
import {isProtectedBackup,createProtectedArchive,parseProtectedArchive} from './lib/backup-crypto.mjs';
import {startTimer,pauseTimer,resumeTimer,stopTimer,inspectTimer,checkpointTimer,resolveTimerReview,clockSample,createManualEntry,resolveLocalDateTime,overlapPairs,findGaps,splitEntry,billableDurationMs} from './lib/time.mjs';
import {financials,financeView,validateFinance,workAmount,rateQuote,fixedQuote} from './lib/finance.mjs';
import {previewImport,applyImport,exportImportCsv,exportImportReview,suggestMapping,parseCsv,toCsv,IMPORT_FIELDS} from './lib/imports.mjs';
import {entryPeriodSlice} from './lib/finance.mjs';
import {localDay as workspaceDay} from './lib/periods.mjs';
const $=s=>document.querySelector(s), m=$('#content'), toolbar=$('#timer'),nav=$('#nav'),note=$('#notice');
const sections=['Overview','Time','Calendar','Clients','Projects','Billing','Expenses','Profitability','Reports','Settings & Backup'];
const session=newId(), zone=()=>state()?workspaceTimeZone(state()):'UTC';
let epoch=0;
const now=()=>({...clockSample(session),...(globalThis.prismaDesktop?.readPowerEpoch?{powerEpoch:epoch}:{})});
async function timerNow(){
 const captured=clockSample(session),bridge=globalThis.prismaDesktop;
 if(!bridge?.readPowerEpoch)return captured;
 try{
  const latest=await bridge.readPowerEpoch();
  if(!Number.isSafeInteger(latest)||latest<0)throw Error('Invalid power observation.');
  epoch=Math.max(epoch,latest);return {...captured,powerEpoch:epoch};
 }catch{throw Error('Power status could not be verified. Time was not changed; close and reopen the app to review this timer.');}
}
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
const numeric=x=>typeof x==='string'&&/^(?:[-−]?[$€£\d]|Not known$|Not available$)/.test(x)&&!/^\d{4}-\d{2}-\d{2}$/.test(x);
const T=(headers,rows,label='',options={})=>{
 const cls=(i,x)=>options.classes?.[i]??(numeric(x)?'num':'');
 return E('div',{class:'overflow '+(options.kind??''),tabindex:0,role:'region','aria-label':label||'Results'},E('table',{'aria-label':label},E('thead',{},E('tr',{},headers.map((x,i)=>E('th',{scope:'col',class:options.classes?.[i]??''},x)))),E('tbody',{},rows.map(row=>E('tr',{},row.map((x,i)=>E('td',{class:cls(i,x)},x)))))));
};
const cur=()=>state().settings.currency;
function money(x){if(x==null)return 'Not known';const n=BigInt(x),f=(n<0n?-n:n)%100n,w=n/100n;return new Intl.NumberFormat('en-US',{style:'currency',currency:cur(),minimumFractionDigits:2,maximumFractionDigits:2}).formatToParts(w===0n&&n<0n?-0:w).map(p=>p.type==='fraction'?String(f).padStart(2,'0'):p.value).join('');}
const percent=x=>x==null?'Not available':(x/100).toFixed(1)+'%';
const duration=x=>x==null?'—':(x/3600000).toFixed(2)+' h';
const day=(ms=Date.now())=>localDay(ms,zone());
const clock=x=>new Date(x).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:zone()});
const name=(collection,id)=>state()[collection].find(x=>x.id===id)?.name??'Unclassified';
const project=id=>state().projects.find(p=>p.id===id);
const client=id=>state().clients.find(c=>c.id===id);
const fieldAmount=x=>x==null?'':(x/100).toFixed(2);
const projectOptions=(includeNone=true,selected='')=>[...(includeNone?[['','Unclassified']]:[['','Select a project']]),...state().projects.filter(p=>!p.archived||p.id===selected).map(p=>[p.id,p.name+' · '+name('clients',p.clientId)])];
const dateOf=x=>x.startMs!=null?day(x.startMs):x.localDate??x.date??'';
const shortDate=ms=>ms==null?'Unpositioned':clock(ms);
function cents(input){const s=String(input??'').trim();if(!s)return null;const v=s.replace(',','.');if(!/^\d{1,12}(?:\.\d{1,2})?$/.test(v))throw Error('Enter a nonnegative monetary amount with up to two decimals.');const [i,d='']=v.split('.');const n=Number(i)*100+Number(d.padEnd(2,'0'));if(!Number.isSafeInteger(n))throw Error('Amount is too large.');return n;}
function hours(x){const n=Number(x),v=Math.round(n*3600000);if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(v))throw Error('Enter valid nonnegative hours.');return v;}
function timestamp(date){return Intl.DateTimeFormat('sv-SE',{timeZone:zone(),dateStyle:'short',timeStyle:'medium'}).format(new Date(date)).replace(' ','T');}
function notify(s,err=false){note.textContent=s;note.hidden=!s;if(err)note.dataset.error='';else delete note.dataset.error;}
function go(next){if(view!==next&&next==='Reports')reportInvoiceId=null;view=next;notify('');render();m.focus();window.scrollTo(0,0);}
function heading(title,detail,...tools){m.append(E('header',{class:title==='Overview'?'head overview-head':'head'},E('div',{},E('p',{class:'eyebrow'},'PRISMA BILLABLE  /  OPERATIONS'),E('h1',{},title),E('p',{class:'muted'},detail)),E('div',{class:'row'},tools)));}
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
function filterBar(quick=false){
 const c=S('client',[['','All clients'],...state().clients.map(x=>[x.id,x.name])],scope.clientId);
 const p=S('project',[['','All projects'],...state().projects.filter(x=>!scope.clientId||x.clientId===scope.clientId).map(x=>[x.id,x.name])],scope.projectId);
 const from=I('from','date',scope.from),to=I('to','date',scope.to);
 const presets=[['today','Today'],['yesterday','Yesterday'],['this-week','This week'],['last-week','Last week'],['this-month','This month'],['last-month','Last month']];
 const row=E('div',{class:'row presets'},presets.map(([key,label])=>{
  const selected=periodPreset(key,day()),b=B(label,()=>{Object.assign(scope,selected);notify('');render();});
  b.setAttribute('aria-pressed',String(selected.from===scope.from&&selected.to===scope.to));
  return b;
 }),B('Custom range',()=>{details.open=true;from.focus();}));
 const active=[scope.from&&scope.to?scope.from+' to '+scope.to:scope.from?'From '+scope.from:scope.to?'Through '+scope.to:'All dates',scope.clientId?name('clients',scope.clientId):'',scope.projectId?name('projects',scope.projectId):''].filter(Boolean).join(' · ');
 const grid=E('div',{class:'grid'},F('Client',c),F('Project',p),F('From',from),F('Through',to));
 const actions=E('div',{class:'row'},E('button',{type:'submit'},'Apply filters'),B('Clear',()=>{Object.assign(scope,{from:'',to:'',clientId:'',projectId:''});render();}),E('small',{},'Work calendar: '+zone()));
 const details=E('details',{class:'filter-details'},E('summary',{},'Dates & scope'),grid,actions);
 m.append(E('form',{class:quick?'filter compact-filter no-print':'panel filter no-print',onsubmit:e=>{e.preventDefault();if(from.value&&to.value&&from.value>to.value){notify('The start date must be on or before the end date.',true);return;}Object.assign(scope,{from:from.value,to:to.value,clientId:c.value,projectId:p.value});notify('');render();}},
  ...(quick?[row,E('div',{class:'scope-caption'},E('span',{},active),details)]:[grid,actions])));
 c.addEventListener('change',()=>{p.replaceChildren(E('option',{value:''},'All projects'),...state().projects.filter(x=>!c.value||x.clientId===c.value).map(x=>E('option',{value:x.id},x.name)));});
}
function inScope(x){const d=dateOf(x);return (!scope.projectId||x.projectId===scope.projectId)&&(!scope.clientId||project(x.projectId)?.clientId===scope.clientId)&&(!scope.from||d>=scope.from)&&(!scope.to||d<=scope.to);}
function billableMeta(projectId,activity,label,dt=day()){
 const id=projectId||null,p=project(id);
 return {id:newId(),projectId:id,activity:activity.trim(),billable:id?label&&p?.pricing!=='nonbillable':null,...snapshotRates(state(),id,activity.trim(),dt)};
}
function start(meta){return change(async d=>{if(d.timer)throw Error('Stop or review the current timer first.');d.timer=startTimer(billableMeta(meta.projectId,meta.activity??'',meta.billable??true),await timerNow());});}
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
    if(state().timer.status!=='review')await change(async d=>{d.timer=checkpointTimer(d.timer,await timerNow());});
    const choice=S('action',[['keep','Keep only confirmed time'],['manual','Enter a reviewed duration'],['discard','Discard timer']],'keep');
    const h=I('hours','number','',{min:0,step:0.001});
    dialog('Review interrupted timer',[E('p',{class:'muted'},'The clock changed or the session was interrupted. Uncertain time was not added.'),F('Resolution',choice),F('Reviewed hours (manual only)',h)],async f=>{
     await change(async d=>{d.timer=resolveTimerReview(d.timer,{action:f.get('action'),durationMs:f.get('action')==='manual'?hours(f.get('hours')):undefined},await timerNow());});notify('Review saved. Resume or stop the timer.');});
   },'primary'));
  }else{
   toolbar.append(B('Timer details',()=>editTimerDetails(t)),B(t.status==='running'?'Pause':'Resume',()=>change(async d=>{const sample=await timerNow();d.timer=t.status==='running'?pauseTimer(d.timer,sample):resumeTimer(d.timer,sample);})),
    B('Stop & save',async()=>{let result;await change(async d=>{result=stopTimer(d.timer,await timerNow());d.timer=result.timer;if(result.entry){result.entry.date=day(result.entry.startMs);result.entry.roundedMs=billableDurationMs(result.entry.durationMs,d.settings.rounding);d.entries.push(result.entry);audit(d,'timer saved',result.entry.id);recent=result.entry;}});if(result.entry)notify(result.entry.projectId?'Time saved.':'Time saved to the unclassified inbox.');},'primary'));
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
 if(demo)m.append(E('div',{class:'panel no-print demo-strip'},'Demo mode · Changes are not saved with your records. ',B('Exit demo',()=>{demo=null;recent=null;go('Overview');})));
 try{({Overview:overview,Time:timeView,Calendar:calendar,Clients:clients,Projects:projects,Billing:billing,Expenses:expenses,Profitability:profitability,Reports:reportView,'Settings & Backup':settings})[view]();}
 catch(err){m.append(E('h1',{},view),E('p',{class:'warning',role:'alert'},err.message));}
}
function metric(label,value,hint,action){
 const children=[E('span',{},label),E('div',{class:'metric-value-scroll'},E('strong',{},value)),E('small',{},hint)];
 return action?E('button',{type:'button',class:'metric actionable',onclick:action},children):E('div',{class:'metric'},children);
}
function openReport(key,status=''){report=key;reportStatus=status;go('Reports');}
const hasUnknownRevenue=f=>!!(f.unknownContractCount||f.unknownRateCount||f.fixedPeriodNotAttributed);
const target=()=>state().settings.targetRateCents??null;
const attributed=f=>hasUnknownRevenue(f)?null:f.attributedCents;
function svg(tag,attrs={},value=''){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(value)n.textContent=value;return n;
}
function chartPanel(title,detail,labels,series,format,{bars=false,onOpen=null}={}){
 const values=series.flatMap(s=>s.values).filter(v=>v!=null);
 const display=series.map(s=>s.label);
 const plot=svg('svg',{class:'plot',viewBox:'0 0 520 184','aria-hidden':'true'});
 const left=bars?145:91, right=505, width=right-left, top=15, bottom=145;
 const low=Math.min(0,...values),high=Math.max(0,...values);
 const scale=high===low?1:high-low,x=i=>left+(labels.length<2?width/2:width*i/(labels.length-1)),y=v=>bottom-(v-low)*(bottom-top)/scale;
 const append=(tag,attrs,str)=>plot.append(svg(tag,attrs,str));
 const spacing=(high-low)/4, power=10**Math.floor(Math.log10(Math.max(1,spacing)));
 const tick=Math.max(1,[1,2,5,10].map(x=>x*power).find(x=>x>=spacing)??power);
 const gridTicks=values.length&&high!==low?Array.from({length:Math.floor(high/tick)-Math.ceil(low/tick)+1},(_,i)=>(Math.ceil(low/tick)+i)*tick):[0];
 const bounds=[...new Set([low,0,high])].sort((a,b)=>b-a);
 const compact=v=>{const value=format(v);if(value.length<=12)return value;
  if(format===money)return new Intl.NumberFormat('en-US',{style:'currency',currency:cur(),notation:'compact',maximumFractionDigits:1}).format(v/100);
  if(format===duration)return new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(v/3600000)+' h';return value;};
 if(bars&&labels.length<=7&&values.length){
  const length=width,zero=left+length*(0-low)/scale,rowHeight=(bottom-top)/labels.length;
  for(const v of gridTicks){const a=left+length*(v-low)/scale;append('line',{x1:a,x2:a,y1:top,y2:bottom,class:v===0?'plot-zero':'plot-grid'});}
  labels.forEach((label,i)=>{
   const labelNode=svg('text',{x:left-9,y:top+(i+.56)*rowHeight,'text-anchor':'end',class:'plot-txt'},label.length>17?label.slice(0,16)+'…':label);labelNode.append(svg('title',{},label));plot.append(labelNode);
   series.forEach((s,j)=>{const v=s.values[i];if(v==null)return;const end=left+length*(v-low)/scale;
    const point=svg('rect',{x:Math.min(zero,end),y:top+i*rowHeight+2+j*(rowHeight-5)/series.length,width:Math.max(1,Math.abs(end-zero)),height:Math.max(1,(rowHeight-5)/series.length-2),rx:2,class:'dot-'+j+(v<0?' plot-negative':''),...(v<0?{'stroke-dasharray':'3 2'}:{})});
    point.append(svg('title',{},label+' · '+s.label+': '+format(v)));plot.append(point);
   });
  });
  const axisLabels=low===high?[0]:bounds.filter(v=>v!==0||v===low||v===high||(zero-left>=94&&right-zero>=94));
  axisLabels.forEach(v=>append('text',{x:left+length*(v-low)/scale,y:170,'text-anchor':v===low?'start':v===high?'end':'middle',class:'plot-txt'},compact(v)));
 }else if(values.length){
  gridTicks.forEach(v=>{append('line',{x1:left,x2:right,y1:y(v),y2:y(v),class:v===0?'plot-zero':'plot-grid'});append('text',{x:left-8,y:y(v)+4,'text-anchor':'end',class:'plot-txt'},compact(v));});
  series.forEach((s,j)=>splitKnown(s.values).forEach(run=>{
   if(run.length>1)append('polyline',{points:run.map(([i,v])=>x(i)+','+y(v)).join(' '),class:'plot-line plot-'+j,'stroke-dasharray':['','8 3','4 4','2 4'][j]||''});
   run.forEach(([i,v])=>{const a=x(i),b=y(v),p=v<0?svg('path',{d:`M${a-4},${b-3}h8l-4,7Z`,class:'plot-dot plot-negative dot-'+j}):svg('circle',{cx:a,cy:b,r:3.5,class:'plot-dot dot-'+j});p.append(svg('title',{},labels[i]+' · '+s.label+': '+format(v)));plot.append(p);});
  }));
  const marks=Math.min(labels.length,6), indexes=new Set(Array.from({length:marks},(_,i)=>marks===1?0:Math.round(i*(labels.length-1)/(marks-1))));
  labels.forEach((l,i)=>{if(indexes.has(i)){
   append('line',{x1:x(i),x2:x(i),y1:bottom,y2:bottom+5,class:'plot-grid'});
   append('text',{x:x(i),y:169,'text-anchor':i===0?'start':i===labels.length-1?'end':'middle',class:'plot-txt'},l);
  }});
 }
 const negative=values.some(v=>v<0), legend=E('ul',{class:'legend','aria-label':'Series'},display.map((s,i)=>{
  const k=svg('svg',{width:13,height:10,viewBox:'0 0 13 10','aria-hidden':'true'});
  k.append(svg('line',{x1:0,x2:13,y1:5,y2:5,class:'plot-line plot-'+i,'stroke-dasharray':['','8 3','4 4','2 4'][i]||''}));return E('li',{},k,s);
 }));
 const data=E('details',{class:'chart-table'},E('summary',{},'View exact values'),T(['Period or scope',...display],labels.map((l,i)=>[l,...series.map(s=>s.values[i]==null?'Not known':format(s.values[i]))]),title+' data'));
 return P(title,E('p',{class:'muted'},detail),legend,values.length?plot:empty('Not enough recorded data for this chart.'),data,
  negative?E('small',{class:'plot-key'},bars?'Dashed bars show negative results.':'Downward triangles mark negative values.'):null,
  onOpen?E('p',{class:'section-gap'},B('Open source report',onOpen,'table-link')):null);
}
function scopedProjects(){return state().projects.filter(p=>(!scope.clientId||p.clientId===scope.clientId)&&(!scope.projectId||p.id===scope.projectId));}
function scopedClients(){return state().clients.filter(c=>(!scope.clientId||c.id===scope.clientId)&&(!scope.projectId||project(scope.projectId)?.clientId===c.id));}
function recordDetails(type,id){if(type==='client'){scope.clientId=id;scope.projectId='';}else{scope.projectId=id;scope.clientId=project(id)?.clientId??'';}go('Profitability');}
function budgetWatch(get){
 const records=scopedProjects().filter(p=>!p.archived).map(p=>[p,get({...scope,projectId:p.id}).budget]).filter(([,b])=>b?.hourBudgetMs>0).sort((a,b)=>b[1].percentUsedBasisPoints-a[1].percentUsedBasisPoints);
 return P('Budget watch',E('p',{class:'muted'},'Lifetime consumption does not change with the selected dates. Date filters affect only the period-hours figure.'),
  records.length?records.slice(0,7).map(([p,b])=>{
   const warn=b.percentUsedBasisPoints>=Math.round((state().settings.budgetAlert??.8)*10000);
   return E('div',{class:'budget-row'},B(p.name,()=>recordDetails('project',p.id),'table-link'),
    E('strong',{class:warn?'warning':''},percent(b.percentUsedBasisPoints)+(warn?(b.percentUsedBasisPoints>=10000?' · Over budget':' · Near limit'):' · On track')),
    E('meter',{min:0,max:Math.max(10000,b.percentUsedBasisPoints),value:b.percentUsedBasisPoints,'aria-label':p.name+' budget consumption'}),
    E('small',{},duration(b.accumulatedWorkedMs)+' accumulated / '+duration(b.hourBudgetMs)+' budget · '+duration(b.periodWorkedMs)+' this period · '+duration(b.remainingMs)+' estimated remaining'),
    E('small',{},'Estimated final cost: '+money(b.estimatedFinalCostCents)+(b.timeIncomplete?' · entries require review':'')));
  }):empty('Add a project hours budget to track consumption.'),B('Budget vs Actual',()=>openReport('Budget vs Actual'),'table-link'));
}
function overview(){
 heading('Overview','Track your time. Recover lost revenue. Know your real profit.',!demo&&B('Explore sample data',()=>{if(saved.timer)throw Error('Finish or review your active timer before opening the demo.');demo=richDemo(zone());recent=null;render();}),B('Add time',()=>editTime(),'primary'));
 filterBar(true);const get=financeView(state()),f=get(scope),has=state().entries.length||state().projects.length||state().invoices.length;
 const result=has?money(f.resultCents):'Not available';
 const lifetime=get({...scope,from:'',to:''});
 const goAllReceivables=()=>{scope.from=scope.to='';openReport('Receivables Report','open');};
 m.append(E('div',{class:'cards featured'},
  metric('Unbilled work',hasUnknownRevenue(f)?'Not known':money(f.unbilledCents),'Eligible sources not yet charged',()=>openReport('Unbilled Work Report')),
  metric('Economic result',result,'Attributed revenue less economic cost',()=>go('Profitability')),
  metric('Effective revenue / h',money(f.effectiveRateCents),'Across billable and non-billable work',()=>go('Profitability')),
  metric('Economic margin',percent(f.marginBasisPoints),'On positive attributable revenue',()=>go('Profitability')),
  metric('Total receivables',money(lifetime.outstandingCents),lifetime.overdueCount+' overdue · all issue dates',goAllReceivables),
  metric('Billable hours',duration(f.billableMs),percent(f.utilizationBasisPoints)+' utilization',()=>{timeFilter='billable';go('Time');})),
 E('div',{class:'cards secondary'},
  metric('Hours worked',duration(f.workedMs),'Excludes unresolved overlaps',()=>{timeFilter='';go('Time');}),
  metric('Non-billable time',duration(f.nonbillableMs),'Classified work',()=>{timeFilter='non';go('Time');}),
  metric('Unclassified time',duration(f.unclassifiedMs),'Open the review inbox',()=>{timeFilter='inbox';go('Time');}),
  metric('Period net billing',money(f.billedCents),'Charges and voids by posting date',()=>openReport('Billing Statement','billing-postings')),
  metric('Period net receipts',money(f.receivedCents),'Receipts and reversals by posting date',()=>openReport('Billing Statement','cash-postings')),
  metric('Open on period issues',money(f.outstandingCents),'Current balance by original issue date',()=>openReport('Receivables Report','open'))),
 E('details',{class:'financial-definitions'},E('summary',{},'How period and current balances differ'),
  E('p',{class:'muted'},'Revenue here is attributed by work date for hourly services or by the fixed project’s attribution date. Net billing tracks issue and void dates. Net receipts track actual receipt and reversal dates, including cash from older charges. Open on period issues is today’s balance of charges first issued in the selected period, including later payments. Total receivables uses all issue dates and still honors the client/project selection. Credits are separate; subtracting receipts from billing for a period does not reconcile either balance.')));
 if(f.reviewCount||f.unknownRateCount||f.unknownCostCount||f.fixedPeriodNotAttributed||f.unknownContractCount)m.append(P('Review incomplete inputs',E('p',{class:'warning'},f.reviewCount+' time entries to review · '+f.unknownRateCount+' missing rates · '+f.unknownCostCount+' missing costs · '+f.fixedPeriodNotAttributed+' undated fixed contracts · '+f.unknownContractCount+' missing contract amounts.')));
 if(!has){m.append(P('Set up your first engagement',E('p',{class:'muted'},'Create a client and project to classify time and compare its costs with revenue. The timer also works before setup.'),B('Add a client',()=>editClient(),'primary')));return;}
 const ranges=trendRanges(day(),scope), fs=ranges.map(x=>get({...scope,from:x.from,to:x.to})), labs=ranges.map(x=>x.label);
 const series=(label,fn)=>({label,values:fs.map(fn)});
 const p=scopedProjects().slice(0,7),c=scopedClients().slice(0,7);
 const pRows=p.map(x=>get({...scope,projectId:x.id})),cRows=c.map(x=>get({...scope,clientId:x.id}));
 const chartH=()=>{timeFilter='';go('Time');};
 m.append(E('div',{class:'chart-grid'},
  chartPanel('Revenue and cash flow','Hourly production, attributed revenue, net billing and cash are separate. Fixed revenue is included only in attribution on its recorded date.',labs,[series('Hourly production',x=>x.unknownRateCount?null:x.producedCents),series('Attributed revenue',attributed),series('Net billed',x=>x.billedCents),series('Net received',x=>x.receivedCents)],money,{onOpen:()=>openReport('Monthly Financial Summary')}),
  chartPanel('Economic result','Complete financial inputs only. A missing value breaks the line; the horizontal rule is zero.',labs,[series('Economic result',x=>x.workedMs||x.attributedCents||x.expenseCents?x.resultCents:null)],money,{onOpen:()=>go('Profitability')}),
  chartPanel('Billable time mix','Classified, eligible time in each period; overlaps aren’t counted twice.',labs,[series('Billable',x=>x.billableMs),series('Non-billable',x=>x.nonbillableMs)],duration,{onOpen:chartH}),
  chartPanel('Effective rate vs. target','The workspace goal is compared with revenue earned per total relevant hour.',labs,[series('Effective rate',x=>x.effectiveRateCents),series('Workspace target',()=>target())],money,{onOpen:()=>go('Profitability')}),
  chartPanel('Client profitability','Economic result for the first seven matching clients. See the center for all clients.',c.map(x=>x.name),[{label:'Economic result',values:cRows.map(x=>x.resultCents)}],money,{bars:true,onOpen:()=>openReport('Client Profitability')}),
  chartPanel('Project profitability','Economic result for the first seven matching projects. See the center for all projects.',p.map(x=>x.name),[{label:'Economic result',values:pRows.map(x=>x.resultCents)}],money,{bars:true,onOpen:()=>openReport('Project Profitability')})),budgetWatch(get));
}
function linkedEntry(id){return state().invoices.some(x=>x.lines.some(l=>l.kind==='time'&&l.sourceId===id));}
function saveTimeRow(d,old,row){
 if(old){if(linkedEntry(old.id))throw Error('Billed time is locked. Correct the charge before creating a new historical record.');const i=d.entries.findIndex(x=>x.id===old.id);if(i<0)throw Error('Entry no longer exists.');d.entries[i]=row;}
 else d.entries.push(row);
 audit(d,old?'time edited':'time created',row.id);
}
function editTime(old=null,{duplicate=false,initialDay='',initialStartMs=null,initialEndMs=null }={}){
 if(old&&!duplicate&&linkedEntry(old.id))throw Error('This record is linked to a charge and is read-only.');
 const previous=old&&!duplicate?old:null;
 const proj=S('project',projectOptions(true,old?.projectId),old?.projectId??scope.projectId??'');
 const acts=state().activities.filter(a=>!a.projectId||a.projectId===proj.value);
 const activity=I('activity','text',old?.activity??'',{list:'activity-options',maxlength:200});
 const choices=E('datalist',{id:'activity-options'},acts.map(a=>E('option',{value:a.name})));
 proj.addEventListener('change',()=>choices.replaceChildren(...state().activities.filter(a=>!a.projectId||a.projectId===proj.value).map(a=>E('option',{value:a.name}))));
 const bill=I('billable','checkbox',old?.billable??true);
 const presetStart=old?.startMs??initialStartMs,presetEnd=old?.endMs??initialEndMs;
 const method=S('method',[['duration','Duration and date'],['clock','Start and end in local time']],presetStart!=null?'clock':'duration');
 const date=I('date','date',initialDay||dateOf(old??{})||day(),{required:true}), h=I('hours','number',old?(old.durationMs/3600000).toFixed(6):'',{min:.000001,step:'any'});
 const start=I('start','datetime-local',presetStart!=null?timestamp(presetStart):'',{step:1}),end=I('end','datetime-local',presetEnd!=null?timestamp(presetEnd):'',{step:1});
 const originalStart=start.value,originalEnd=end.value,originalHours=h.value;
 const fold=S('fold',[['reject','Ask when ambiguous'],['earlier','Use the earlier offset'],['later','Use the later offset']],'reject');
 const modeInfo=E('div',{class:'grid'},F('Start ('+zone()+')',start),F('End ('+zone()+')',end),F('DST ambiguity',fold));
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
  if(previous?.startMs!=null&&method.value==='clock'&&start.value===originalStart&&end.value===originalEnd)row={...previous,...meta};
  else if(method.value==='clock')row=createManualEntry(meta,{startMs:presetStart!=null&&start.value===originalStart?presetStart:resolveLocalDateTime(start.value,zone(),fold.value),endMs:presetEnd!=null&&end.value===originalEnd?presetEnd:resolveLocalDateTime(end.value,zone(),fold.value)});
  else row=createManualEntry(meta,{durationMs:old?.startMs==null&&old?.durationMs!=null&&h.value===originalHours?old.durationMs:hours(h.value),localDate:date.value});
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
 const list=E('section',{class:'panel'});const picked=new Set(),pickedCount=E('output',{role:'status'},'0 selected');const updateSelection=()=>{pickedCount.textContent=picked.size+' selected';};
 function print(){
  timeFilter=kind.value;
  const q=search.value.trim().toLowerCase();
  const selected=state().entries.filter(x=>inScope(x)&&(!q||[x.activity,x.notes,name('projects',x.projectId)].some(v=>String(v??'').toLowerCase().includes(q)))&&
    (!kind.value||kind.value==='inbox'&&(!x.projectId||x.billable==null)||kind.value==='review'&&(x.reviewRequired||warning.has(x.id))||kind.value==='billable'&&x.billable===true||kind.value==='non'&&x.billable===false))
    .sort((a,b)=>(b.startMs??Date.parse(dateOf(b)))-(a.startMs??Date.parse(dateOf(a))));
  const pages=Math.max(1,Math.ceil(selected.length/100));pageIndex=Math.max(0,Math.min(pageIndex,pages-1));
  const segment=selected.slice(pageIndex*100,(pageIndex+1)*100);
  const rows=segment.map(x=>{
   const pick=I('select','checkbox',picked.has(x.id),{'aria-label':'Select '+(x.activity||x.id)});
   pick.disabled=linkedEntry(x.id);pick.addEventListener('change',()=>{pick.checked?picked.add(x.id):picked.delete(x.id);updateSelection();});
   return [pick,dateOf(x),E('strong',{},x.activity||'(No activity)'),name('projects',x.projectId),duration(x.durationMs),
    x.reviewRequired||warning.has(x.id)?E('span',{class:'warning'},'Review'):x.billable==null?'Unclassified':x.billable?'Billable':'Non-billable',
    E('div',{class:'row'},B(linkedEntry(x.id)?'Billed · locked':'Edit',()=>editTime(x)),B('Duplicate',()=>editTime(x,{duplicate:true})),
    x.startMs!=null&&!linkedEntry(x.id)?B('Split',()=>splitTime(x)):null,
    x.projectId?B('Favorite',async()=>{await change(d=>{if(!d.favorites.some(f=>f.projectId===x.projectId&&f.activity===x.activity))d.favorites.push({projectId:x.projectId,activity:x.activity,billable:x.billable===true});});notify('Favorite saved.');}):null)];
  });
  list.replaceChildren(E('p',{class:'muted'},selected.length+' entries · page '+(pageIndex+1)+' of '+pages),
   E('div',{class:'row'},B('Select editable rows on this page',()=>{for(const x of segment)if(!linkedEntry(x.id))picked.add(x.id);updateSelection();print();}),B('Clear selection',()=>{picked.clear();updateSelection();print();})),
   selected.length?T(['Select','Date','Activity','Project','Elapsed','Class','Actions'],rows,'Time entries'):empty('No entries match these filters.'),
   ...(pages>1?[E('div',{class:'row'},B('Previous',()=>{pageIndex--;print();}),B('Next',()=>{pageIndex++;print();}))]:[]));
 }
 search.addEventListener('input',()=>{pageIndex=0;print();});kind.addEventListener('change',()=>{pageIndex=0;print();});
 m.append(E('div',{class:'panel row'},search,kind,pickedCount,B('Classify selected',()=>{if(!picked.size)throw Error('Select the entries to classify.');classify([...picked]);}),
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
 dialog('Split time',[F('Split at ('+zone()+')',I('at','datetime-local','',{required:true}))],async f=>{
  const at=resolveLocalDateTime(f.get('at'),zone());
  const [a,b]=splitEntry(x,at,{leftId:newId(),rightId:newId()});
  await change(d=>{if(linkedEntry(x.id))throw Error('Billed entry cannot be split.');const i=d.entries.findIndex(y=>y.id===x.id);if(i<0)throw Error('Entry missing.');for(const row of [a,b]){row.date=day(row.startMs);row.roundedMs=billableDurationMs(row.durationMs,d.settings.rounding);}d.entries.splice(i,1,a,b);audit(d,'time split',x.id);});notify('Split saved as two records.');
 });
}
let calendarDay=null, calendarSpan=7;
function setGapSchedule(){
 const current=state().settings.gapSchedule??DEFAULT_GAP_SCHEDULE;
 const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const box=dialog('Calendar work hours',[
  E('p',{class:'muted'},'Highlight possible gaps only on selected workdays. Clear all days to turn highlighting off. These settings never change saved time or treat gaps as worked time.'),
  E('fieldset',{class:'pb-cal-workdays'},E('legend',{},'Workdays'),[1,2,3,4,5,6,0].map(i=>E('label',{},I('weekday','checkbox',current.days.includes(i),{value:String(i)}),weekdays[i]))),
  E('div',{class:'grid'},F('Workday starts',I('workStart','time',current.start,{required:true})),F('Workday ends',I('workEnd','time',current.end,{required:true})),F('Minimum gap (minutes)',I('workGap','number',current.minimumMinutes,{min:15,max:240,step:1,required:true})))
 ],async f=>{
  const gapSchedule=validateGapSchedule({days:f.getAll('weekday').map(Number),start:f.get('workStart'),end:f.get('workEnd'),minimumMinutes:Number(f.get('workGap'))});
  await change(d=>{d.settings.gapSchedule=gapSchedule;audit(d,'calendar work hours updated','workspace');});
 },'Save work hours');
 box.addEventListener('close',()=>document.querySelector('#calendar-work-hours')?.focus(),{once:true});
}
function calendar(){
 calendarDay??=day();
 heading('Calendar','One workspace calendar for positioned time, potential gaps and records that still need review.',E('button',{type:'button',id:'calendar-work-hours',onclick:setGapSchedule},'Work hours'),B('Add time',()=>editTime(null,{initialDay:calendarDay}),'primary'));
 m.append(renderCalendar({entries:state().entries,projects:state().projects,zone:zone(),selectedDay:calendarDay,span:calendarSpan,gapSchedule:state().settings.gapSchedule??DEFAULT_GAP_SCHEDULE,notify,
  onNavigate:(d,span)=>{calendarDay=d;calendarSpan=span;render();},
  isLocked:linkedEntry,onCreate:({date,startMs,endMs})=>editTime(null,{initialDay:date,initialStartMs:startMs,initialEndMs:endMs}),onEdit:row=>editTime(row),
  onChange:async ({id,originalStartMs,originalEndMs,startMs,endMs})=>{
   const old=state().entries.find(x=>x.id===id);if(!old||old.startMs!==originalStartMs||old.endMs!==originalEndMs)throw Error('The entry has changed. Reopen it before editing.');
   await change(d=>{const row=rescheduleCalendarEntry(old,{startMs,endMs,zone:zone(),rounding:d.settings.rounding,locked:linkedEntry(id)});saveTimeRow(d,old,row);},{undo:{id,old}});notify('Calendar edit saved.');
  }}));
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
 const p=S('project',projectOptions(false),scope.projectId);p.required=true;const lines=E('div',{class:'stack charge-lines'}),find=I('sources','search','',{placeholder:'Find eligible sources'}), subtotal=E('output',{role:'status'});let picks=[];
 const mount=()=>{picks=billSources(project(p.value)).map((x,i)=>{
  const include=I('pick'+i,'checkbox'),value=I('val'+i,'text',fieldAmount(x.cents),{inputmode:'decimal'});
  const card=E('div',{class:'grid'},F('Include '+x.label,include),F('Charge amount · max '+money(x.cents),value));
  include.addEventListener('change',sum);value.addEventListener('input',sum);return {x,include,value,view:card};
 });lines.replaceChildren(...(picks.length?picks.map(x=>x.view):[empty('No eligible unbilled sources in this project.')]));filter();sum();};
 function sum(){try{subtotal.textContent='Selected subtotal: '+money(picks.filter(q=>q.include.checked).reduce((n,q)=>n+(cents(q.value.value)??0),0));}catch{subtotal.textContent='Review the invalid charge amount.';}}
 function filter(){const q=find.value.trim().toLowerCase();for(const a of picks)a.view.hidden=!a.x.label.toLowerCase().includes(q);}
 find.addEventListener('input',filter);
 p.addEventListener('change',mount);mount();
 dialog('Record a charge',[F('Project',p),F('Commercial reference',I('reference','text','',{required:true,maxlength:100})),
  E('div',{class:'grid'},F('Issue date',I('date','date',day(),{required:true})),F('Due date',I('due','date',day(),{required:true})),F('Discount',I('discount','text','',{inputmode:'decimal'}))),
  E('p',{class:'muted'},'Select eligible sources. You can enter a partial amount. This does not send a document or move money.'),F('Find sources',find),E('div',{class:'row'},B('Select visible',()=>{for(const q of picks)if(!q.view.hidden)q.include.checked=true;sum();}),B('Clear selection',()=>{for(const q of picks)q.include.checked=false;sum();}),subtotal),lines],async f=>{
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
 heading('Billing','Allocate valid time, fixed contracts or expenses. Record receipts and corrections without changing the original history.',B('Unbilled work',()=>openReport('Unbilled Work Report')),B('New charge',()=>editInvoice(),'primary'));filterBar();
 const rows=state().invoices.filter(inScope).map(i=>{const n=i.voided?0:i.lines.reduce((x,r)=>x+r.cents,0)-(i.discountCents??0),paid=i.receipts.reduce((x,r)=>x+r.cents,0);return [B(i.reference||'View charge',()=>invoiceDetail(i)),name('projects',i.projectId),i.date,i.dueDate,money(n),money(paid),money(Math.max(n-paid,0)),money(Math.max(paid-n,0)),i.voided?'Void':n>paid&&i.dueDate<day()?E('span',{class:'warning'},'Overdue'):'Current'];});
 m.append(rows.length?P('Billing ledger',T(['Reference','Project','Issued','Due','Net billed','Net received','Outstanding','Credit','State'],rows,'Billing ledger')):empty('There are no charges in this view.'));
}
let showFinancialColumns=false;
function profitability(){
 heading('Profitability','Find low-margin work and review why. Economic results are not cash.',B('Pricing calculator',()=>$('#pricing-tools')?.scrollIntoView(),'primary'));filterBar(true);
 const get=financeView(state()),g=get(scope), goal=target(), periods=previousPeriod(scope,day());
 const order=S('sort',[['result','Lowest result first'],['margin','Lowest margin first'],['rate','Lowest effective rate first'],['hours','Most hours first'],['revenue','Most revenue first']],sortProfit);order.setAttribute('aria-label','Sort profitability');
 order.addEventListener('change',()=>{sortProfit=order.value;render();order.focus();});
 const model=(xs,type)=>xs.map(a=>({a,f:get({...scope,[type+'Id']:a.id}),prev:periods?get({...scope,...periods[1],[type+'Id']:a.id}):null,type}));
 const projectsModel=model(scopedProjects(),'project'),clientsModel=model(scopedClients(),'client');
 const classify=(a,f,type)=>{
  const out=[];
  const add=(key,text)=>out.push({key,text});
  if(f.resultCents!=null&&f.resultCents<0)add('deficit','Deficit: '+money(f.resultCents));
  if(goal!=null&&f.effectiveRateCents!=null&&f.effectiveRateCents<goal)add('target','Below target: '+money(f.effectiveRateCents)+' vs '+money(goal));
  if(a.pricing==='fixed'&&a.contractCents>0&&f.budget?.estimatedFinalCostCents!=null&&f.budget.estimatedFinalCostCents>a.contractCents)add('fixed','Projected cost '+money(f.budget.estimatedFinalCostCents)+' exceeds '+money(a.contractCents)+' contract');
  if(f.unbilledCents>0)add('unbilled',money(f.unbilledCents)+' unbilled'+(hasUnknownRevenue(f)?' (known only)':''));
  if(f.reimbursableCents>f.recoveredExpenseCents)add('expense',money(f.reimbursableCents-f.recoveredExpenseCents)+' reimbursement outstanding');
  if(f.budget?.percentUsedBasisPoints!=null&&f.budget.percentUsedBasisPoints>=Math.round((state().settings.budgetAlert??.8)*10000))add('budget',percent(f.budget.percentUsedBasisPoints)+' of lifetime hours budget');
  if(f.unknownCostCount||hasUnknownRevenue(f)||f.reviewCount||f.unclassifiedMs)add('missing','Incomplete inputs');
  if(!out.length&&type==='project'&&a.archived)add('archived','Archived');
  return out;
 };
 function drill(a,f,type,alerts){
  const b=f.budget;
  const row=(l,v)=>E('tr',{},E('th',{scope:'row'},l),E('td',{class:'num'},v));
  const dlg=E('dialog',{'aria-labelledby':'profit-detail'},E('h2',{id:'profit-detail'},a.name),E('p',{class:'muted'},'Composition for your selected work period. Financial estimates are not tax or accounting profit.'),
   E('table',{'aria-label':'Result components'},E('tbody',{},[
   ['Hourly work produced',f.unknownRateCount?'Not known':money(f.producedCents)],['Total contract committed (not cash)',f.unknownContractCount?'Not known':money(f.contractCents)],['Revenue attributed',money(attributed(f))],
   ['Worked',duration(f.workedMs)],['Unclassified',duration(f.unclassifiedMs)],['Historical labor cost',f.unknownCostCount?'Not known':money(f.laborCostCents)],
   ['Recorded expenses',money(f.expenseCents)],['Reimbursement recovered',money(f.recoveredExpenseCents)],['Economic result',money(f.resultCents)],
   ['Economic margin',percent(f.marginBasisPoints)],['Effective revenue / h',money(f.effectiveRateCents)],['Net billed',money(f.billedCents)],['Net received',money(f.receivedCents)],
   ...(b?[['Lifetime hours',duration(b.accumulatedWorkedMs)],['Period hours',duration(b.periodWorkedMs)],['Hours budget',duration(b.hourBudgetMs)],['Estimated remaining',duration(b.remainingMs)],['Estimated final cost',money(b.estimatedFinalCostCents)]]:[])
   ].map(([l,v])=>row(l,v)))),
   E('ul',{class:'section-gap'},alerts.map(x=>E('li',{},x.text))),
   E('div',{class:'row'},B('Close',()=>dlg.close()),B('Time sources',()=>{dlg.close();scope[type+'Id']=a.id;timeFilter='';go('Time');}),B('Unbilled sources',()=>{dlg.close();scope[type+'Id']=a.id;openReport('Unbilled Work Report');}),B('Expense sources',()=>{dlg.close();scope[type+'Id']=a.id;go('Expenses');})));
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});document.body.append(dlg);dlg.showModal();
 }
 const rankField={result:'resultCents',margin:'marginBasisPoints',rate:'effectiveRateCents',hours:'workedMs',revenue:'attributedCents'};
 const rank=(a,b)=>{const v=x=>x.f[rankField[sortProfit]];return v(a)==null?(v(b)==null?0:1):v(b)==null?-1:sortProfit==='hours'||sortProfit==='revenue'?v(b)-v(a):v(a)-v(b);};
 const extras=['Non-billable','Attributed','Expenses','Labor / h'];
 const headers=['Name','Worked','Effective / h','Result','Margin',...(showFinancialColumns?extras:[]),'Status and cause'];
 const classes=['name-cell','num','num','num','num',...(showFinancialColumns?extras.map(()=> 'num'):[]),'alert-cell'];
 const rows=xs=>xs.sort(rank).map(({a,f,type})=>{
  const alerts=classify(a,f,type);
  return [B(a.name,()=>drill(a,f,type,alerts),'table-link'),duration(f.workedMs),money(f.effectiveRateCents),money(f.resultCents),percent(f.marginBasisPoints),
   ...(showFinancialColumns?[duration(f.nonbillableMs),money(attributed(f)),money(f.expenseCents),f.workedMs&&!f.unknownCostCount?money(Math.round(f.laborCostCents*3600000/f.workedMs)):'Not known']:[]),
   alerts.length?E('div',{},alerts.map(z=>E('span',{class:'tag '+(z.key==='archived'?'':'attention')},z.text))):E('span',{class:'tag'},'No alerts')];
 });
 const compare=periods?.map(p=>get({...scope,...p}));
 const diff=(field,fmt)=>compare[0][field]==null||compare[1][field]==null?'Not known':(compare[0][field]>compare[1][field]?'+':'')+fmt(compare[0][field]-compare[1][field]);
 const risk=[...projectsModel,...clientsModel].map(({a,f,type})=>[a,f,type,classify(a,f,type)]).filter(([, , ,alerts])=>alerts.some(x=>['deficit','fixed','target','budget','expense'].includes(x.key))).slice(0,8);
 m.append(E('div',{class:'cards featured'},metric('Economic result',money(g.resultCents),'Attributed revenue minus costs'),metric('Effective revenue / h',money(g.effectiveRateCents),'Goal '+money(goal)),metric('Economic margin',percent(g.marginBasisPoints),'Requires complete data'),metric('Known unbilled',money(g.unbilledCents),'Review eligible sources',()=>openReport('Unbilled Work Report'))),
  P('Period comparison',compare?E('div',{},E('p',{class:'muted'},periods[0].from+' to '+periods[0].to+' vs '+periods[1].from+' to '+periods[1].to),T(['Measure','Selected comparison','Previous','Change'],[['Economic result','resultCents',money],['Effective revenue / h','effectiveRateCents',money],['Margin','marginBasisPoints',percent],['Worked hours','workedMs',duration]].map(([label,key,fmt])=>[label,fmt(compare[0][key]),fmt(compare[1][key]),diff(key,fmt)]),'Period comparison')):empty('Select both a start and an end date to compare equal-length periods.')),
  P('Needs attention',risk.length?risk.map(([a,f,t,alerts])=>E('div',{class:'budget-row'},B(a.name,()=>drill(a,f,t,alerts),'table-link'),E('span',{class:'tag attention'},t==='project'?'Project':'Client'),E('small',{},alerts.map(x=>x.text).join(' · ')))):empty('No project or client has a financial alert in this view.')),
  E('div',{class:'panel row'},E('span',{},'Sort analyses'),order,B(showFinancialColumns?'Show fewer columns':'Show financial columns',()=>{showFinancialColumns=!showFinancialColumns;render();})),
  P('Projects',projectsModel.length?T(headers,rows(projectsModel),'Project profitability',{kind:'profit-table',classes}):empty('No projects in scope.')),
  P('Clients',clientsModel.length?T(headers,rows(clientsModel),'Client profitability',{kind:'profit-table',classes}):empty('No clients in scope.')),
  budgetWatch(get),pricingTools(g));
}
function pricingTools(f){
 const box=P('Pricing calculator');box.id='pricing-tools';
 function form(title,inputs,calculate){
  const output=E('output',{role:'status'},'Enter assumptions and calculate.');let last=null;
  const controls=inputs.map(([k,label,val])=>F(label,I(k,'number',val,{min:0,step:'any',required:true})));
  const node=E('form',{class:'stack',onsubmit:ev=>{ev.preventDefault();try{const form=Object.fromEntries(new FormData(node));last=calculate(form);output.className='good';output.textContent=last.text;}catch(err){last=null;output.className='warning';output.textContent=err.message;}}}, controls,E('button',{type:'submit',class:'primary'},'Calculate'),E('div',{class:'quote-result'},E('small',{},'Scenario estimate'),output),
   B('Save scenario',async()=>{if(!last)throw Error('Calculate a scenario before saving.');await change(d=>{d.scenarios.push({...last,id:newId(),label:title,date:day()});});notify('Scenario saved locally.');}));
  return P(title,node);
 }
 const basis=n=>Math.round(Number(n)*100);
 const h=form('Hourly target',[['hours','Available hours',160],['billable','Billable utilization %',f.utilizationBasisPoints==null?65:f.utilizationBasisPoints/100],['pay','Desired compensation',4000],['fixed','Fixed overhead',500],['operating','Other operating expenses',200],['margin','Target margin %',20]],v=>{
  const rate=rateQuote({availableMs:hours(v.hours),billableBasisPoints:basis(v.billable),desiredPayCents:cents(v.pay),fixedCostCents:cents(v.fixed),operatingCents:cents(v.operating),marginBasisPoints:basis(v.margin)});
  return {kind:'hourly',text:'Required rate: '+money(rate)+' per billable hour. '+(f.effectiveRateCents==null?'No complete observed rate in scope.':'Observed: '+money(f.effectiveRateCents)+' per total hour. The two rates have different denominators.'),rateCents:rate};
 });
 const fixed=form('Fixed project',[['hours','Estimated hours',40],['cost','Internal cost / hour',30],['direct','Direct expenses',100],['risk','Risk reserve %',10],['margin','Target margin %',25]],v=>{
  const a={estimatedMs:hours(v.hours),costRateCents:cents(v.cost),directCents:cents(v.direct),riskBasisPoints:basis(v.risk),marginBasisPoints:basis(v.margin)};
  const s=fixedQuote(a),u=fixedQuote({...a,estimatedMs:Math.round(a.estimatedMs*1.25)}),q=fixedQuote({...a,estimatedMs:Math.round(a.estimatedMs*1.5)});
  return {kind:'fixed',text:'Price '+money(s.priceCents)+' · risk-adjusted break-even '+money(s.breakEvenCents)+' · quote at +25% hours '+money(u.priceCents)+' · at +50% '+money(q.priceCents)+' · target margin '+v.margin+'%',contractCents:s.priceCents,budgetMs:a.estimatedMs};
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
function reportWeek(day){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}
function reportShift(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function reportData(type,external=false){
 const d=state(), get=financeView(d), blocked=validateFinance(d).blocked, tz=d.settings.timeZone||'UTC';
 const projectInView=id=>(!scope.projectId||scope.projectId===id)&&(!scope.clientId||project(id)?.clientId===scope.clientId);
 const entryView=()=>d.entries.flatMap(x=>{
  if(!projectInView(x.projectId))return [];
  const review=x.reviewRequired||blocked.has(x.id), billable=project(x.projectId)?.pricing==='nonbillable'?false:x.billable;
  if(reportStatus&&(!['billable','nonbillable','review'].includes(reportStatus)||reportStatus==='billable'&&billable!==true||reportStatus==='nonbillable'&&billable!==false||reportStatus==='review'&&!review))return [];
  const slice=entryPeriodSlice(x,scope,tz);
  if(!slice.durationMs){
   if(!review||(scope.from||scope.to)&&!inScope(x))return [];
   return [{x,review,billable,slice:{day:dateOf(x)||null,durationMs:0}}];
  }
  return [{x,review,billable,slice}];
 });
 const invoiceInView=i=>{
  if(reportInvoiceId&&i.id!==reportInvoiceId)return false;
  if(!inScope(i)||!reportStatus)return inScope(i);
  const asOf=day(), live=i.date<=asOf&&(!i.voided||i.voidDate>asOf);
  const net=live?i.lines.reduce((n,l)=>n+l.cents,0)-(i.discountCents??0):0,paid=i.receipts.filter(r=>r.date<=asOf).reduce((n,r)=>n+r.cents,0);
  return reportStatus==='overdue'?live&&net>paid&&i.dueDate<asOf:reportStatus==='open'?live&&net>paid:reportStatus==='paid'?live&&net>0&&net<=paid:reportStatus==='void'&&i.voided;
 };
 if(type==='Detailed Timesheet'||type==='Client Activity Report'||type==='Project Activity Report')return [['Work date','Client','Project','Activity','Hours','Classification'],entryView().map(({x,review,billable,slice})=>[slice.day??'No work date',name('clients',project(x.projectId)?.clientId),name('projects',x.projectId),x.activity||'—',slice.durationMs?duration(slice.durationMs):'Not verified',review?'Review · excluded from totals':billable==null?'Unclassified':billable?'Billable':'Non-billable'])];
 if(type==='Weekly Timesheet'){
  const rows=new Map();
  for(const {x,review,billable,slice} of entryView()){
   if(review||!slice.day)continue;
   const initial=reportWeek(slice.day);
   const bucket=!x.projectId||billable==null?2:billable?0:1;
   if(x.endMs==null||reportWeek(workspaceDay(x.endMs-1,tz))===initial){
    if(!rows.has(initial))rows.set(initial,[0,0,0]);
    rows.get(initial)[bucket]+=slice.durationMs;
    continue;
   }
   // Iterate only while there are remaining worked milliseconds, skipping empty
   // weeks precisely without moving work onto an invented day.
   let remaining=slice.durationMs, at=initial;
   while(remaining>0){
    const end=reportShift(at,6), range={from:scope.from&&scope.from>at?scope.from:at,to:scope.to&&scope.to<end?scope.to:end};
    if(range.from>range.to)break;
    const n=entryPeriodSlice(x,range,tz).durationMs;
    if(n){if(!rows.has(at))rows.set(at,[0,0,0]);rows.get(at)[bucket]+=n;remaining-=n;}
    if(!remaining||at==='9999-12-27')break;
    at=reportShift(at,7);
   }
  }
  return [['Week beginning (Monday)','Billable hours','Non-billable hours','Unclassified'],[...rows].sort(([a],[b])=>a.localeCompare(b)).map(([date,times])=>[date,...times.map(duration)])];
 }
 if(type==='Unbilled Work Report'){
  const asOf=workspaceDay(Date.now(),tz), allocated=new Map();
  for(const i of d.invoices){
   if(i.date>asOf||(i.voided&&(!i.voidDate||i.voidDate<=asOf)))continue;
   for(const l of i.lines){const key=l.kind+':'+l.sourceId;allocated.set(key,(allocated.get(key)||0)+l.cents);}
  }
  const rows=[], periods=Boolean(scope.from||scope.to);
  const dayIncluded=x=>Boolean(x)&&(!scope.from||x>=scope.from)&&(!scope.to||x<=scope.to);
  const remaining=(kind,id,total)=>total-(allocated.get(kind+':'+id)||0);
  for(const p of d.projects)if(projectInView(p.id)&&p.pricing==='fixed'&&p.contractCents!=null&&(!periods||dayIncluded(p.revenueDate))){
   const value=remaining('fixed',p.id,p.contractCents);
   if(value>0)rows.push([p.name,'Fixed contract',p.revenueDate??'No attribution date',money(value)]);
  }
  for(const {x,review,billable,slice} of entryView())if(!review&&billable===true&&x.rateCents!=null&&project(x.projectId)?.pricing==='hourly'){
   const available=remaining('time',x.id,workAmount(x.roundedMs??x.durationMs,x.rateCents));
   if(available<=0)continue;
   const den=BigInt(x.durationMs)*2n, scaled=BigInt(available)*2n;
   const cumulative=ms=>(scaled*BigInt(ms)+BigInt(x.durationMs))/den;
   const cents=Number(slice.offsets.reduce((n,[a,b])=>n+cumulative(b)-cumulative(a),0n));
   if(cents>0)rows.push([name('projects',x.projectId),'Billable time',(x.activity||'Time')+(slice.day?' · '+slice.day:''),money(cents)]);
  }
  for(const x of d.expenses)if(projectInView(x.projectId)&&x.reimbursable&&(!periods||dayIncluded(x.date))){
   const value=remaining('expense',x.id,x.cents);
   if(value>0)rows.push([name('projects',x.projectId),'Reimbursement',x.description,money(value)]);
  }
  return [['Project','Source','Description',periods?'Available in period':'Available'],rows];
 }
 if(type.endsWith('Profitability')){
  const key=type.startsWith('Project')?'projectId':'clientId', list=type.startsWith('Project')?d.projects:d.clients;
  const scopedProject=project(scope.projectId);
  const values=list.filter(x=>(!scope[key]||scope[key]===x.id)&&(!x.clientId||!scope.clientId||x.clientId===scope.clientId)&&
    (key!=='clientId'||!scope.projectId||scopedProject?.clientId===x.id)).map(x=>[x,get({...scope,[key]:x.id})]);
  return [['Name','Worked hours','Attributed revenue',...(external?[]:['Known labor cost','Expenses','Economic result','Margin'])],values.map(([x,f])=>[x.name,duration(f.workedMs),money(f.attributedCents),...(external?[]:[f.unknownCostCount?'Not known':money(f.laborCostCents),money(f.expenseCents),money(f.resultCents),percent(f.marginBasisPoints)])])];
 }
 if(type==='Budget vs Actual')return [['Project','Worked','Hours budget',...(external?[]:['Cost budget','Recorded direct labor'])],d.projects.filter(p=>(!scope.projectId||scope.projectId===p.id)&&(!scope.clientId||scope.clientId===p.clientId)).map(p=>{const f=get({...scope,projectId:p.id});return [p.name,duration(f.workedMs),duration(p.budgetMs),...(external?[]:[money(p.budgetCents),f.unknownCostCount?'Not known':money(f.laborCostCents)])];})];
 if(type==='Expenses Report')return [['Date','Project','Description','Reimbursable','Amount'],d.expenses.filter(x=>inScope(x)&&(!external||x.reimbursable)).map(x=>[x.date,name('projects',x.projectId),x.description,x.reimbursable?'Yes':'No',money(x.cents)])];
 if(type==='Billing Statement'&&['billing-postings','cash-postings'].includes(reportStatus)){
  const asOf=day(), cash=reportStatus==='cash-postings';
  const within=date=>date&&date<=asOf&&(!scope.from||date>=scope.from)&&(!scope.to||date<=scope.to);
  const rows=d.invoices.filter(i=>projectInView(i.projectId)&&(!reportInvoiceId||i.id===reportInvoiceId)&&i.date<=asOf&&(!i.voided||i.voidDate)).flatMap(i=>{
   const base=[i.reference,name('projects',i.projectId)], net=i.lines.reduce((a,l)=>a+l.cents,0)-(i.discountCents??0);
   return cash?i.receipts.filter(x=>within(x.date)).map(x=>[x.date,...base,x.cents<0?'Receipt reversal':'Receipt',money(x.cents)]):
    [[i.date,...base,'Charge issued',money(net)],...(i.voided?[[i.voidDate,...base,'Charge voided',money(-net)]]:[])].filter(x=>within(x[0]));
  }).sort((a,b)=>b[0].localeCompare(a[0]));
  return [['Date','Reference','Project','Posting','Amount'],rows];
 }
 if(type==='Billing Statement'||type==='Receivables Report')return [['Reference','Project','Issued','Due','Amount due','Received','Outstanding','Credit','State'],d.invoices.filter(invoiceInView).filter(i=>{
  if(type!=='Receivables Report')return true;
  const asOf=day();
  return i.date<=asOf&&(!i.voided||i.voidDate>asOf)&&i.lines.reduce((n,l)=>n+l.cents,0)-(i.discountCents??0)>i.receipts.filter(r=>r.date<=asOf).reduce((n,r)=>n+r.cents,0);
 }).map(i=>{
  const asOf=day(),snapshot=type==='Receivables Report',isVoid=i.voided&&(!snapshot||!i.voidDate||i.voidDate<=asOf);
  const total=isVoid?0:i.lines.reduce((sum,x)=>sum+x.cents,0)-(i.discountCents??0),paid=i.receipts.filter(r=>!snapshot||r.date<=asOf).reduce((sum,x)=>sum+x.cents,0);
  return [i.reference,name('projects',i.projectId),i.date,i.dueDate,money(total),money(paid),money(Math.max(total-paid,0)),money(Math.max(paid-total,0)),isVoid?'Void':paid>=total?'Paid':'Open'];
 })];
 return [['Month','Net billed','Net received',...(external?[]:['Economic result'])],Array.from({length:12},(_,i)=>{const x=new Date((scope.to||workspaceDay(Date.now(),tz)).slice(0,7)+'-01T00:00:00Z');x.setUTCMonth(x.getUTCMonth()-11+i);const from=x.toISOString().slice(0,10);x.setUTCMonth(x.getUTCMonth()+1);const to=reportShift(x.toISOString().slice(0,10),-1);if(scope.from&&to<scope.from||scope.to&&from>scope.to)return null;const f=get({...scope,from:scope.from>from?scope.from:from,to:scope.to&&scope.to<to?scope.to:to});return [from.slice(0,7),money(f.billedCents),money(f.receivedCents),...(external?[]:[money(f.resultCents)])];}).filter(Boolean)];
}
function reportTable(heads,rows,label){
 const kinds=heads.map(h=>/^(?:.* hours|hours|worked|hours budget|known labor cost|expenses|economic result|margin|.* revenue|.* billed|.* received|received|cost budget|recorded direct labor|available(?: in period)?|amount(?: due)?|outstanding|credit)$/i.test(h)?'num':/^(?:work date|workspace date|.* \/ work date|date|issued|due|month|week beginning.*|source|state|reimbursable)$/i.test(h)?'report-date':'report-text');
 const row=(values,header)=>E('tr',{},values.map((value,i)=>E(header?'th':'td',{class:kinds[i],scope:header?'col':null},value??'—')));
 return E('div',{class:'overflow report-table',tabindex:0,role:'region','aria-label':label+' preview'},
   E('table',{'aria-label':label},E('thead',{},row(heads,true)),E('tbody',{},rows.map(values=>row(values,false)))));
}
let clientCopy=false;
function reportView(){
 heading('Reports','Choose an operational report and preview the rows before sharing.');filterBar();
 const choose=S('report',reportNames.map(x=>[x,x]),report), outside=I('external','checkbox',Boolean(reportInvoiceId)||clientCopy), paper=E('article',{class:'panel print-sheet'});
 const status=S('reportStatus',[]);const targeted=()=>Boolean(scope.clientId||scope.projectId);
 const guard=()=>{if(outside.checked&&!targeted())throw Error('Select a client or project before exporting a client copy.');};
 const csv=B('Export report CSV',()=>{guard();const [heads,rows]=reportData(report,outside.checked);download(toCsv(heads,rows),'prisma-billable-report-'+day()+'.csv');});
 const pdf=B('Print / Save PDF',async()=>{guard();if(window.prismaDesktop?.saveReportPdf){if(await window.prismaDesktop.saveReportPdf({landscape:paper.classList.contains('print-wide')}))notify('PDF saved.');}
  else window.print();},'primary');
 function options(){
  const timing=report==='Weekly Timesheet'||report==='Detailed Timesheet'||report.endsWith('Activity Report');
  const billing=report==='Billing Statement'||report==='Receivables Report';
  const valid=[['','All'],...(timing?[['billable','Billable'],['nonbillable','Non-billable'],['review','Needs review']]:billing?[['open','Outstanding'],['overdue','Overdue'],['paid','Paid'],['void','Void'],...(report==='Billing Statement'?[['billing-postings','Charge and void postings'],['cash-postings','Receipt and reversal postings']]:[])]:[])];
  if(!valid.some(([x])=>x===reportStatus))reportStatus='';
  status.replaceChildren(...valid.map(([value,label])=>E('option',{value},label)));status.value=reportStatus;status.disabled=valid.length===1;
 }
 function print(){
  options();csv.disabled=pdf.disabled=outside.checked&&!targeted();
  if(outside.checked&&!targeted()){paper.classList.remove('print-wide');paper.replaceChildren(empty('Select a client or project above to preview a client copy. Internal costs and records for other clients are not included in a scoped client copy.'));return;}
  const [heads,rows]=reportData(report,outside.checked), b=state().settings;
  paper.classList.toggle('print-wide',heads.length>7);
  const reportProject=project(scope.projectId), reportClient=client(scope.clientId||reportProject?.clientId);
  paper.replaceChildren(E('div',{class:'report-head'},
    (b.companyLogo||b.companyName||b.companyContact)?E('div',{class:'report-brand'},b.companyLogo?E('img',{src:b.companyLogo,alt:'Company logo',width:55}):null,
    E('div',{},b.companyName?E('p',{class:'report-company'},b.companyName):null,b.companyContact?E('p',{class:'muted'},b.companyContact):null)):null,
    E('h2',{},report),E('p',{class:'report-meta'},outside.checked?'Client copy · costs omitted':'Internal workspace copy',' · ',cur(),' · ',b.timeZone||'UTC',
    scope.from||scope.to?' · '+(scope.from||'start')+' to '+(scope.to||'present'):null),
    reportClient||reportProject?E('p',{class:'report-scope'},[reportClient?.name,reportProject?.name].filter(Boolean).join(' · ')):null),
    ...(rows.length?[reportTable(heads,rows.slice(0,5000),report)]:[empty('No matching records.')]),
    ...(rows.length>5000?[E('p',{class:'warning'},'Preview / PDF limited to 5,000 rows. CSV includes all filtered rows.')]:[]));}
 choose.addEventListener('change',()=>{if(report!==choose.value){reportStatus='';reportInvoiceId=null;}report=choose.value;print();});
 status.addEventListener('change',()=>{reportStatus=status.value;print();});outside.addEventListener('change',()=>{clientCopy=outside.checked;print();});
 m.append(E('section',{class:'panel row no-print'},F('Report',choose),F('Status',status),F('Client copy · omit internal costs',outside),csv,pdf,reportInvoiceId?B('Clear charge selection',()=>{reportInvoiceId=null;render();}):null),paper);print();
}
function csvWizard(){
 const kind=S('kind',Object.keys(IMPORT_FIELDS).map(x=>[x,x]),'clients'), file=I('file','file',null,{accept:'.csv,text/csv'});
 const preset=S('preset',[['generic','Generic column mapping'],['clockify','Clockify Detailed Report · English / fixed UTC offset']],'generic');
 const dateOrder=S('dateOrder',[['','Select order'],['iso','YYYY-MM-DD'],['dmy','DD/MM/YYYY (day first)'],['mdy','MM/DD/YYYY (month first)']]);
 const offset=I('utcOffset','text','',{placeholder:'-03:00 or +00:00',maxLength:6});
 const verified=I('unbilled','checkbox');
 const presetControls=E('div',{},F('Mapping mode',preset));
 const presetCriteria=E('div',{class:'stack'},F('Date order in the file',dateOrder),F('Fixed UTC offset used for every row',offset),
  F('I verified that this file contains only one person’s uninvoiced time at the selected offset',verified),
  E('p',{class:'muted'},'Export unrounded time with Billable, Project, Start/End Date and Time, and Duration (h). If the offset changed, split the export first. Invoice history and costs are not migrated by this preset.'));
 const usingClockify=()=>kind.value==='entries'&&preset.value==='clockify';
 const map=E('div',{class:'grid'}),result=E('div',{class:'stack'}), status=E('p',{role:'status'}),d=E('dialog',{'aria-labelledby':'csv-title'},E('h2',{id:'csv-title'},'Import CSV'));
 let source=null,picks=[],plan=null,readId=0;
 const apply=B('Import confirmed rows',async()=>{if(!plan||plan.batchBlocked)throw Error('Preview a valid CSV first.');
  const confirmed=plan;
  await change(x=>{const y=applyImport(confirmed,x);audit(y,'CSV import',confirmed.kind);return y;});d.close();notify(confirmed.count+' rows imported.');},'primary');
 const review=B('Download validation report',()=>download(exportImportReview(plan),'prisma-billable-import-review.csv'));
 const preview=B('Preview import',()=>{
  if(!source)throw Error('Choose a CSV first.');
  reset();
  const mapping=Object.fromEntries(picks.map(([k,v])=>[k,v.value]));
  const clockify=usingClockify()?{order:dateOrder.value,utcOffset:offset.value.trim(),verifiedUnbilled:verified.checked}:undefined;
  try{plan=previewImport(source,{kind:kind.value,mapping,clockify},state());}
  catch(e){status.textContent=e.message;return;}
  const invalid=plan.disposition.reduce((n,r)=>n+(r.status==='invalid'),0);
  const readiness=plan.batchBlocked?plan.count+' valid but blocked':plan.count+' ready';
  status.textContent=readiness+' · '+plan.duplicates+' duplicate(s) · '+invalid+' invalid. '+(plan.batchBlocked?'No rows can be saved until validation passes.':'Nothing written.');
  for(const entry of plan.issues.slice(0,6))result.append(E('p',{class:'warning'},(entry.line?'Line '+entry.line+': ':'')+entry.message));
  if(plan.issues.length>6||invalid>6)result.append(E('p',{class:'muted'},'Download the validation report to see the rest.'));
  const info=x=>{
    const pieces=[x.name??x.description??x.activity??'',x.startMs==null?(x.date??''):new Date(x.startMs).toISOString(),
      x.durationMs==null?'':(x.durationMs/3600000).toLocaleString('en-US',{maximumFractionDigits:4})+' h',
      x.rateCents==null?'':'Rate '+money(x.rateCents),x.costRateCents==null?'':'Cost '+money(x.costRateCents),
      x.cents==null?'':money(x.cents),x.contractCents==null?'':'Contract '+money(x.contractCents)];
    return pieces.filter(Boolean).join(' · ')||'Valid record';
  };
  if(plan.rows.length)result.append(E('details',{open:true},E('summary',{},'First '+plan.rows.length+' validated rows'),
    E('ul',{},plan.rows.map((x,i)=>E('li',{},'Line '+plan.rowLines[i]+': '+info(x))))));
  review.disabled=false;apply.disabled=plan.batchBlocked||!plan.count;
 });
 function reset(){plan=null;apply.disabled=review.disabled=true;result.replaceChildren();status.textContent='';}
 function mapping(){
  map.replaceChildren();picks=[];reset();
  presetControls.hidden=kind.value!=='entries';presetCriteria.hidden=!usingClockify();
  if(!source){preview.disabled=true;return;}
  const {headers}=parseCsv(source);preview.disabled=false;
  if(usingClockify()){map.append(E('p',{class:'muted'},'Using the Clockify field names where available. Review the parsed sample before saving.'));return;}
  const draft=suggestMapping(kind.value,headers);
  for(const {key,required} of IMPORT_FIELDS[kind.value]){
    const s=S(key,[['','Not mapped'],...headers.map(h=>[h,h])],draft[key]??'');
    s.addEventListener('change',reset);picks.push([key,s]);map.append(F(key+(required?' · required':''),s));
  }
  preview.disabled=false;
 }
 function refresh(){try{mapping();}catch(e){preview.disabled=true;status.textContent=e.message;}}
 kind.addEventListener('change',refresh);
 preset.addEventListener('change',refresh);
 for(const field of [dateOrder,offset,verified])field.addEventListener('input',reset);
 file.addEventListener('change',async()=>{
  const chosen=file.files[0],thisRead=++readId;source=null;mapping();
  verified.checked=false;if(!chosen)return;
  try{
    if(chosen.size>32*1024*1024)throw Error('Choose a CSV up to 32 MiB.');
    const decoded=new TextDecoder('utf-8',{fatal:true}).decode(await chosen.arrayBuffer());
    if(thisRead!==readId||!d.open)return;
    source=decoded;mapping();
  }catch(e){if(thisRead===readId)status.textContent=e.message;}
 });
 mapping();
 d.append(E('p',{class:'muted'},'Confirm the suggested column matches before previewing. Imports are local and all-or-nothing. Generic dates use YYYY-MM-DD and timestamps need an explicit offset. The Clockify preset supports only the format described below.'),F('Data type',kind),F('UTF-8 CSV file',file),presetControls,presetCriteria,map,status,result,E('div',{class:'row'},preview,apply,review,B('Cancel',()=>d.close())));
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
 const appearance=globalThis.billableAppearance;
 const theme=S('appearanceMode',[['system','System (device preference)'],['light','Light'],['dark','Dark']],appearance.mode);
 theme.setAttribute('aria-label','Appearance theme');
 const outcome=E('small',{'aria-live':'polite'});
 theme.addEventListener('change',()=>{outcome.textContent=appearance.set(theme.value)
  ? 'Appearance saved on this device.' : 'Appearance changed for this session; this device could not save it.';});
 const appearancePanel=P('Appearance',F('Appearance theme',theme,
  'Changes immediately. System follows this device; this preference is not stored in backups.'),outcome);
 const c=S('currency',['USD','CAD','GBP','EUR','AUD','NZD','BRL'].map(x=>[x,x]),s.currency);
 c.disabled=!!(d.entries.length||d.expenses.length||d.invoices.length||d.timer||d.rates.length||d.projects.length||d.clients.length||d.activities.length||d.scenarios.length);
 const logo=I('logo','file',null,{accept:'image/png'});let removeLogo=false;
 const form=E('form',{class:'stack',onsubmit:async ev=>{ev.preventDefault();try{const f=new FormData(form);let dataUri=null;if(logo.files[0]){
  const chosen=logo.files[0];if(chosen.type!=='image/png'||chosen.size>512*1024)throw Error('Use a PNG company logo up to 512 KiB.');
  const a=await readAttachment(chosen);const x=new Uint8Array(await a.data.arrayBuffer());let b='';for(let i=0;i<x.length;i+=8192)b+=String.fromCharCode(...x.subarray(i,i+8192));dataUri='data:image/png;base64,'+btoa(b);
 }
 await change(x=>{x.settings.currency=c.value;
  const nextZone=String(f.get('timeZone')).trim(); if(x.settings.timeZone!==nextZone){x.settings.timeZone=nextZone;audit(x,'workspace time zone changed',nextZone);}
  x.settings.targetRateCents=cents(f.get('targetRate'));x.settings.defaultRateCents=cents(f.get('rate'));x.settings.defaultCostRateCents=cents(f.get('cost'));x.settings.rounding={mode:f.get('rounding'),incrementMs:Number(f.get('increment'))*60000};
  x.settings.companyName=String(f.get('company')).trim();x.settings.companyContact=String(f.get('contact')).trim();if(removeLogo)delete x.settings.companyLogo;if(dataUri)x.settings.companyLogo=dataUri;x.settings.budgetAlert=Number(f.get('budget'))/100;});notify('Settings saved.');}catch(e){notify(e.message,true);}}},
  E('div',{class:'grid'},F('Currency',c,'Currency is locked once business records exist.'),F('Workspace time zone',I('timeZone','text',s.timeZone??'UTC',{required:true,list:'time-zones',maxlength:100}),'Reports reassign positioned time using this zone; stored instants and historical rates stay unchanged.'),
  E('datalist',{id:'time-zones'},['UTC',...Intl.supportedValuesOf('timeZone')].map(value=>E('option',{value}))),
  F('Target effective rate / hour',I('targetRate','text',fieldAmount(s.targetRateCents)), 'Optional goal compared with revenue per total hour.'),
  F('Default hourly billing rate' ,I('rate','text',fieldAmount(s.defaultRateCents))),F('Default internal hourly cost',I('cost','text',fieldAmount(s.defaultCostRateCents))),
  F('Billable rounding',S('rounding',[['none','Preserve exact time'],['nearest','Nearest increment'],['up','Up'],['down','Down']],s.rounding?.mode??'none')),
  F('Increment (minutes)',I('increment','number',(s.rounding?.incrementMs??60000)/60000,{min:1,max:60,required:true})),F('Hours budget warning %',I('budget','number',Math.round((s.budgetAlert??.8)*100),{min:1,max:100,required:true})),
  F('Document company',I('company','text',s.companyName,{maxlength:180})),F('Document contact',I('contact','text',s.companyContact,{maxlength:220})),F('Document logo (PNG)',logo)),
  s.companyLogo?B('Remove saved logo on save',()=>{removeLogo=true;notify('Logo will be removed when settings are saved.');}):null,E('button',{type:'submit',class:'primary'},'Save settings'));
 const restore=I('backupFile','file',null,{accept:'.pbak'});restore.setAttribute('aria-label','Billable backup file');
 const passInput=name=>I(name,'password','',{required:true,autocomplete:'off',spellcheck:'false'});
 const exportName=()=> 'prisma-billable-'+day()+'.pbak';
 const encrypt=()=>{
  const pass=passInput('password'),confirm=passInput('confirm');
  const box=dialog('Back up with password',[E('p',{class:'warning'},'Keep this password separately. Losing it can permanently prevent recovery. The active workspace is not encrypted by this option.'),F('Password',pass,'Use at least 12 characters.'),F('Confirm password',confirm)],async f=>{
   const key=f.get('password'),copy=f.get('confirm');pass.value=confirm.value='';f.delete('password');f.delete('confirm');
   if(key!==copy)throw Error('Passwords do not match. Enter both again.');
   const archive=await createProtectedArchive(state(),key);if(!box.open)return;
   download(archive,exportName());
   notify('Encrypted backup download started. Retain the password separately.');
  },'Download encrypted backup');
 };
 const afterVerify=(data,original)=>{
  dialog('Replace this workspace?',[E('p',{class:'warning'},'Verified '+data.entries.length+' time entries and '+data.expenses.length+' expenses. Restore replaces existing records and cannot merge them.')],async()=>{
   if(demo||revision!==original)throw Error('Workspace changed while the backup was verified. Start again.');
   await change(()=>data);notify('Backup restored.');
  },'Replace workspace');
 };
 const backup=P('Portable backup',E('p',{class:'muted'},'Both backup types include records and expense receipts. The plain backup has integrity checks but no password. Restoring replaces this workspace; CSV is not a backup.'),
  E('div',{class:'row'},B('Download full backup',async()=>{download(await createArchive(state()),exportName());notify('Download started. Save a copy away from this device.');}),B('Back up with password',encrypt,'primary')),
  E('div',{class:'row section-gap'},restore,B('Verify and restore',async()=>{
   if(demo)throw Error('Exit the demo before restoring.');
   const file=restore.files[0],original=revision;if(!file)throw Error('Select a .pbak file first.');
   if(await isProtectedBackup(file)){
    let verified=null;const pass=passInput('password');
    const unlock=dialog('Unlock backup',[E('p',{class:'muted'},'Enter the password used when this backup was created.'),F('Password',pass)],async f=>{
     const key=f.get('password');pass.value='';f.delete('password');const data=await parseProtectedArchive(file,key);if(unlock.open)verified=data;
    },'Unlock backup');
    unlock.addEventListener('close',()=>{if(verified)afterVerify(verified,original);},{once:true});
   }else{const data=await parseArchive(file);if(restore.isConnected)afterVerify(data,original);}
  })));
 const type=S('kind',Object.keys(IMPORT_FIELDS).map(x=>[x,x]),'entries');type.setAttribute('aria-label','CSV export data type');
 const csv=P('CSV migration',E('p',{class:'muted'},'CSV imports are previewed, checked and committed together. Time rows without timestamps need a date and duration.'),E('div',{class:'row'},B('Import CSV',()=>csvWizard(),'primary'),type,B('Export migration CSV',()=>download(exportImportCsv(type.value,state()),'prisma-billable-'+type.value+'.csv'))));
 const auditPanel=P('Change history',d.audit.length?T(['When','Action','Record'],d.audit.slice(-40).reverse().map(x=>[x.at,x.action??x.type??'Change',x.ref??x.kind??'—']),'Local change history'):empty('No tracked edits.'));
 m.append(E('div',{class:'grid'},P('Workspace and document branding',form),E('div',{class:'stack'},appearancePanel,backup,csv,P('Local privacy',E('p',{class:'muted'},'No account or telemetry. This version does not monitor applications or window titles. Ctrl+Shift+T starts or pauses the global timer.')))),
 P('Dated rates',B('Add dated rate',()=>addDatedRate(),'primary'),d.rates.length?T(['Scope','Effective from','Billing / h','Cost / h'],d.rates.slice(-50).reverse().map(x=>[x.scope+(x.scopeId?' · '+name(x.scope==='activity'?'activities':x.scope+'s',x.scopeId):''),x.effectiveFrom,money(x.rateCents),money(x.costRateCents)]),'Rate schedules'):E('p',{class:'muted'},'No dated schedules. Defaults and explicit record overrides still work.')),auditPanel);
}
document.addEventListener('keydown',ev=>{
 if(ev.ctrlKey&&ev.shiftKey&&ev.code==='KeyT'&&!ev.repeat&&!document.querySelector('dialog[open]')){
  ev.preventDefault();
  if(!saved||busy)return;
  const fn=state().timer?.status==='running'?()=>change(async d=>{d.timer=pauseTimer(d.timer,await timerNow());}):!state().timer?()=>start({projectId:timerProject}):null;
  if(fn)fn().catch(e=>notify(e.message,true));
 }
});
globalThis.prismaDesktop?.onPowerTransition?.(n=>{
 epoch=Math.max(epoch,n);if(!saved||!state().timer)return;
 displayTimer();if(!busy&&!demo&&state().timer.status==='running')change(async d=>{d.timer=checkpointTimer(d.timer,await timerNow());},{refresh:false,check:false}).catch(e=>notify(e.message,true));
});
setInterval(()=>{if(!saved)return;const p=$('#elapsed');if(p&&state().timer){const i=inspectTimer(state().timer,now());p.textContent=clockString(i.elapsedMs);if(i.reviewRequired&&!toolbar.querySelector('button.primary')?.textContent.includes('Review'))displayTimer();}},1000);
setInterval(()=>{if(saved&&!busy&&!demo&&saved.timer?.status==='running')change(async d=>{d.timer=checkpointTimer(d.timer,await timerNow());},{refresh:false,check:false}).catch(e=>notify(e.message,true));},30000);
(async()=>{try{
 ({data:saved,revision}=await load());if(revision===0){saved.settings.timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}
 recent=saved.entries.findLast(x=>x.projectId&&!saved.projects.find(p=>p.id===x.projectId)?.archived)??null;render();
 if(saved.timer?.status==='running')await change(async d=>{d.timer=checkpointTimer(d.timer,await timerNow());});
}catch(err){m.replaceChildren(E('h1',{},'Workspace unavailable'),empty(err.message),B('Try opening again',()=>location.reload()));}})();

addEventListener('billable-appearance-change',()=>{const theme=$('[name=appearanceMode]');if(theme)theme.value=globalThis.billableAppearance.mode;});

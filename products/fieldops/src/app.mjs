import {getTheme,setTheme,initTheme} from './theme.mjs';
import {parseMinor,editMinor,formatMinor} from './domain/currency-030.mjs';
import {maybeNotifyAlerts030} from './alerts-030.mjs';
import {builderAction} from './report-builder-030.mjs';
import {enhanceTimeline,timelineDrop,weeklyDrop,dispatchPageAction} from './schedule-020.mjs';
import {mountTemplateEditor,mountInspectionAnswers} from './inspections-020.mjs';
import {inspectionVisibleFields,eligibleInspectionPhotos} from './domain/inspections-020.mjs';
import {assuranceAction} from './assurance-020.mjs';
import {reportCsv} from './domain/reports-020.mjs';
import {scenarioPrice,quoteGroups,quoteCombinations} from './domain/work.mjs';
import {empty,apply,validateBasic} from './engine.mjs';
import {seedDemo} from './demo.mjs';
import {config} from './forms.mjs';
import {groups,labels,renderPage,details,button,esc,fmtDate,localStamp,makeReport,dayPlus} from './views.mjs';
import {csvExport,previewImport,csvImportFields,report} from './domain/extras.mjs';
const desktop=globalThis.fieldops;
const $=id=>document.getElementById(id);
const d=$('dialog'), main=$('content'), notice=$('notice');
let ui={page:'overview',mode:'live',search:''},state=empty(),mod=null,busy=false,drag=null;

const money=n=>formatMinor(n,state.settings.currency);
let sourceFocus=null;
const labDb=()=>new Promise((resolve,reject)=>{const q=indexedDB.open('prisma-fieldops-041-qa-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('workspaces');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
async function labLoad(m){const db=await labDb();try{return await new Promise((ok,no)=>{const q=db.transaction('workspaces').objectStore('workspaces').get(m);q.onsuccess=()=>ok(q.result??null);q.onerror=()=>no(q.error);});}finally{db.close()}}
async function labSave(m,s,expected){const db=await labDb();try{return await new Promise((ok,no)=>{const tx=db.transaction('workspaces','readwrite'), store=tx.objectStore('workspaces'),q=store.get(m);let stale=false;q.onsuccess=()=>{if((q.result?.revision??0)!==expected){stale=true;tx.abort();return;}store.put({state:s,revision:s.revision},m);};tx.oncomplete=()=>ok({revision:s.revision});tx.onabort=()=>no(new Error(stale?'Workspace changed in another window. Reopen it before editing.':'Local write interrupted.'));tx.onerror=()=>no(tx.error);});}finally{db.close()}}
function message(t,error=false){notice.textContent=t;notice.hidden=!t;notice.classList.toggle('error',error);}
const status=async(s,txt)=>{if(busy)throw new Error('A local write is already in progress.');busy=true;
 try{
  const before=state.revision; const result=desktop?await desktop.save(ui.mode,s,before):await labSave(ui.mode,s,before);
  state=s; if(result?.revision!=null)state.revision=result.revision;message(txt||'Saved locally.');render();return state;
 }finally{busy=false}};
const change=(type,data,txt)=>status(apply(state,type,data),txt);
async function openMode(mode){
 if(busy)throw new Error('Wait for the current operation to finish.');
 const res=desktop?await desktop.load(mode):await labLoad(mode);
 const stateNow=res?.state??(mode==='demo'?seedDemo():empty());
 validateBasic(stateNow);state=stateNow;state.revision=res?.revision??state.revision;
 ui={page:'overview',mode,search:''};message(mode==='demo'?'Fictional demonstration. Changes cannot enter your live workspace.':'');render();
}
function render(keepSearch=false){
 $('breadcrumb').textContent=(ui.mode==='demo'?'Fictional demo':'Live workspace')+' / '+labels[ui.page];
 $('scope').textContent=(desktop?'Desktop integration QA · ':'Browser integration QA · ')+state.settings.zone+' · '+state.settings.currency;
 $('demo-mode').textContent=ui.mode==='demo'?'Back to live workspace':'Open demo';
 $('navigation').innerHTML=groups.map(([title,entries])=>'<section class="navgroup"><h2>'+esc(title)+'</h2>'+entries.map(([k,l,icon])=>'<button class="navitem" type="button" data-act="page:'+k+'"'+(ui.page===k?' aria-current="page"':'')+'><span class="navglyph" aria-hidden="true">'+icon+'</span>'+l+'</button>').join('')+'</section>').join('');
 try{main.innerHTML=renderPage(state,ui);if($('appearance-theme'))$('appearance-theme').value=getTheme();enhanceTimeline(main);void maybeNotifyAlerts030(state,ui,desktop,fmtDate(state.settings.zone))}catch(e){main.innerHTML='<div class="empty"><strong>Unable to show this view</strong>'+esc(e.message)+'</div>';}
 if(keepSearch){const inp=$('quick-search');if(inp){inp.focus();inp.setSelectionRange(inp.value.length,inp.value.length)}}
}
function navigate(page,filters={}){if(!labels[page])throw new Error('Unknown workspace page.');const oldDate=ui.date;ui={page,mode:ui.mode,search:'',date:oldDate,...filters};render();main.focus({preventScroll:true});scrollTo(0,0);}
function field(x){
 const lower=x.required?' required':'';
 const hint=x.hint?'<span class="hint">'+esc(x.hint)+'</span>':'';
 const prefix='<label class="field'+(x.kind==='textarea'?' full':'')+'"><span>'+esc(x.kind==='usd'?x.label.replace(/\s*\$/g,'')+' ('+state.settings.currency+')':x.label)+'</span>';
 const n=esc(x.name),v=esc(x.value??'');
 if(x.kind==='textarea')return prefix+'<textarea name="'+n+'"'+lower+'>'+v+'</textarea>'+hint+'</label>';
 if(x.kind==='select'||x.kind==='multiselect')return prefix+'<select name="'+n+'"'+lower+(x.kind==='multiselect'?' multiple size="3"':'')+'>'+
  (x.kind==='select'?'<option value="">'+(x.required?'Choose…':'None')+'</option>':'')+
  x.options.map(([k,l])=>'<option value="'+esc(k)+'"'+(x.value===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'+hint+'</label>';
 const kind=['int','usd','decimal'].includes(x.kind)?'text':x.kind;
 return prefix+'<input type="'+esc(kind)+'" name="'+n+'" value="'+v+'"'+lower+(x.kind==='int'?' inputmode="numeric"':x.kind==='usd'||x.kind==='decimal'?' inputmode="decimal"':'')+(x.kind==='password'?' autocomplete="new-password"':'')+'>'+hint+'</label>';
}
function parse(x,b){
 if(x.kind==='multiselect')return b.getAll(x.name);
 if(x.kind==='password')return String(b.get(x.name)??'');
 const v=String(b.get(x.name)??'').trim();
 if(!v)return x.kind==='select'?'':x.kind==='textarea'?'':undefined;
 if(x.kind==='usd')return parseMinor(v,state.settings.currency);
 if(x.kind==='decimal'){
  if(!/^-?\d{1,12}(?:\.\d{1,3})?$/.test(v))throw new Error(x.label+' must have at most three decimal places.');
  return Number(v);
 }
 if(x.kind==='int'){
  if(!/^-?\d{1,12}$/.test(v))throw new Error(x.label+' must be a whole number.');
  return Number(v);
 }
 return v;
}
function dialogOpen(title,html,actions=''){
 if(!d.open){sourceFocus=document.activeElement;d.showModal();}
 d.innerHTML='<header class="dialog-head"><h2 id="dialog-title">'+esc(title)+'</h2>'+button('close','Close')+'</header>'+html+actions;
 const focus=d.querySelector('input:not([type=hidden]),textarea,select');(focus??d.querySelector('button'))?.focus();
}
function modalClose(){
 mod=null;if(d.open)d.close();
 const trigger=sourceFocus;sourceFocus=null;
 if(trigger?.isConnected){trigger.focus();return;}
 // Saving rerenders the workspace before closing the editor. Return to the
 // replacement trigger only when unambiguous; never focus a different record.
 const action=trigger?.dataset?.act;
 const candidates=action?[...main.querySelectorAll('[data-act]')].filter(node=>
  node.dataset.act===action&&node.dataset.id===trigger.dataset.id&&
  (node.getAttribute('aria-label')??node.textContent)===(trigger.getAttribute('aria-label')??trigger.textContent)&&
  !node.disabled&&node.getClientRects().length>0):[];
 (candidates.length===1?candidates[0]:main).focus();
}
d.addEventListener('cancel',()=>{mod=null;});
const record=(table,id)=>state[table]?.find(x=>x.id===id);
const tables={'customer-edit':'customers','catalog-edit':'catalog',contact:'customers',archive:'customers',location:'customers','request-status':'requests','convert-request-job':'requests','convert-request-estimate':'requests',revision:'estimates','job-transition':'jobs','job-correct':'jobs','job-complete':'jobs','job-checklist':'jobs','team-timeoff':'team',plan:'assets','plan-generate':'plans','plan-exception':'plans',stock:'catalog','cost-reverse':'costs',receipt:'invoices',credit:'invoices',reverse:'receipts','template-revise':'templates'};
function renderForm(p){
 const groups=p.rowGroups??[];
 const rowArea=groups.map(g=>'<fieldset class="editable-lines" data-lines="'+esc(g.key)+'"><legend>'+esc(g.label)+'</legend><div data-list></div><button type="button" class="button" data-add-row>'+esc(g.addLabel??'Add line')+'</button></fieldset>').join('');
 dialogOpen(p.title,'<form id="modal-form"><div class="dialog-body"><p class="helper">'+esc(p.description??'')+'</p><div class="form-grid">'+p.fields.map(field).join('')+'</div>'+rowArea+'<div id="dynamic-form" class="form-grid spacer"></div><div id="form-error" class="form-error" role="alert"></div></div><footer class="dialog-foot">'+button('close','Cancel')+'<button type="submit" class="button primary">'+esc(p.submitLabel??'Save')+'</button></footer></form>');
 p.rowFields=[];
 const mount=g=>{
  const box=d.querySelector('[data-lines="'+g.key+'"]'), list=box.querySelector('[data-list]'),btn=box.querySelector('[data-add-row]');
  let next=0;
  const add=(focus=false)=>{
   if(list.children.length>=g.max)return;
   const i=next++,fields=g.make(i),fieldset=document.createElement('fieldset');
   p.rowFields.push(...fields);
   fieldset.className='line-grid';fieldset.innerHTML='<legend>Line '+(i+1)+'</legend>'+fields.map(field).join('')+
    '<button type="button" class="button secondary" aria-label="Remove line '+(i+1)+'">Remove</button>';
   list.append(fieldset);btn.disabled=list.children.length>=g.max;
   fieldset.querySelector('button').onclick=()=>{
    const names=new Set(fields.map(f=>f.name));p.rowFields=p.rowFields.filter(f=>!names.has(f.name));fieldset.remove();
    btn.disabled=false;btn.focus();
   };
   if(focus)fieldset.querySelector('input,select')?.focus();
  };
  for(let i=0;i<g.initial;i++)add();
  btn.onclick=()=>add(true);
 };
 groups.forEach(mount);
}
function showForm(key,id){
 if(key==='template'||key==='template-revise'){
  const initial=key==='template-revise'?record('templates',id):null;mod={kind:'template-editor'};
  dialogOpen(initial?'Revise inspection template':'Inspection template','<div id="template-editor"></div>');
  mountTemplateEditor($('template-editor'),{initial,templates:state.templates,save:data=>change(initial?'template.revise':'template.add',data),close:modalClose,esc});
  return;
 }
 const row=record(tables[key],id)??{};
 const visit=key.startsWith('visit-')?record('visits',id):null;
 const focusVisit=visit?{...visit,localStart:localStamp(state.settings.zone,visit.start),durationMinutes:(Date.parse(visit.end)-Date.parse(visit.start))/60000}:null;
 const cfg=config(key,state,{row,focusJob:['visit','invoice','expense'].includes(key)?id:undefined,focusVisit,today:fmtDate(state.settings.zone)});
 if(!cfg)throw new Error('This form is unavailable.');
 mod={kind:'form',cfg,key,dynamic:[]};renderForm(cfg);
}
function showDetail(key,id){const item=details(state,key,id);mod={kind:'detail',key,id};dialogOpen(item.title,'<div class="dialog-body">'+item.html+'</div>');}
function showQuestion(title,description,action){mod={kind:'confirm',action};dialogOpen(title,'<div class="dialog-body"><p>'+esc(description)+'</p></div>','<footer class="dialog-foot">'+button('close','Cancel')+button('confirm-go','Confirm','','primary')+'</footer>');}
function showNewAction(title,fields,action,note='',submitLabel='Save'){mod={kind:'custom',action,cfg:{title,fields,description:note,submitLabel}};renderForm(mod.cfg);}
function editQuote(r){
 const usd=c=>editMinor(c,state.settings.currency);
 const fresh=(k,i,l)=>[
  {name:k+i+'Description',label:'Description',kind:'text',value:l?.description},
  {name:k+i+'Qty',label:'Quantity',kind:'decimal',value:l?.quantity??''},
  {name:k+i+'Price',label:'Unit price',kind:'usd',value:usd(l?.unitPriceCents)},
  {name:k+i+'Cost',label:'Unit cost (leave blank if unknown)',kind:'usd',value:usd(l?.unitCostCents)}
 ];
 const groups=quoteGroups(r.quote), choices=groups[0]?.options??[];
 const cfg={
  title:'Edit quote alternatives',description:'Keep the base scope and enter at least two alternatives per group. Optional add-ons are independent. Saving creates a new draft version.',
  fields:[{name:'group0',label:'First group name (optional for a single group)',kind:'text',value:r.quote?.format===2?groups[0]?.label:undefined},...Array.from({length:6},(_,i)=>({name:'label'+i,label:'Alternative '+(i+1)+' name',kind:'text',value:choices[i]?.label,required:i<2})),
    {name:'discountCents',label:'Discount',kind:'usd',value:usd(r.discountCents)},
    {name:'contingencyCents',label:'Contingency',kind:'usd',value:usd(r.contingencyCents)},
    {name:'taxBps',label:'Entered tax (basis points)',kind:'int',value:r.taxBps},
    {name:'scope',label:'Scope and exclusions',kind:'textarea',value:r.scope},
    {name:'reason',label:'Revision reason',kind:'textarea',required:true}],
  rowGroups:[...Array.from({length:6},(_,i)=>({key:'opt'+i,label:'Alternative '+(i+1)+' lines',initial:choices[i]?.lines.length??(i<2?1:0),max:250,make:j=>fresh('o'+i+'_',j,choices[i]?.lines[j]?.entry)})),
    {key:'extra',label:'Optional add-ons',initial:Math.max(1,r.quote?.extras.length??0),max:50,make:j=>fresh('x_',j,r.quote?.extras[j]?.entry)}]
 };
 for(let g=1;g<=2;g++){
  const extraChoices=groups[g]?.options??[];
  cfg.fields.push({name:'group'+g,label:'Group name',kind:'text',value:groups[g]?.label});
  cfg.fields.push(...Array.from({length:6},(_,i)=>({name:'g'+g+'label'+i,label:'Alternative '+(i+1)+' name',kind:'text',value:extraChoices[i]?.label})));
  cfg.rowGroups.push(...Array.from({length:6},(_,i)=>({
    key:'g'+g+'opt'+i,label:'Alternative '+(i+1)+' lines',initial:extraChoices[i]?.lines.length??0,max:250,
    make:j=>fresh('g'+g+'_o'+i+'_',j,extraChoices[i]?.lines[j]?.entry)
  })));
 }
 function read(x,k){
  const ids=[...new Set(Object.keys(x).filter(p=>p.startsWith(k)).map(p=>Number(p.slice(k.length).match(/^\d+/)?.[0])))].sort((a,b)=>a-b);
  return ids.map(i=>{
    const p=k+i, description=x[p+'Description'];
    if(!description)throw Error('Enter a description for each filled line.');
    return {description,quantity:x[p+'Qty']??1,unitPriceCents:x[p+'Price'],unitCostCents:x[p+'Cost']??null};
  });
 }
 mod={kind:'custom',cfg,action:x=>{
  const options=[];
  for(let i=0;i<6;i++){
    const label=x['label'+i],lines=read(x,'o'+i+'_');
    if(!label&&!lines.length)continue;
    if(!label||!lines.length)throw Error('Give each alternative a name and at least one line.');
    options.push({label,lines});
  }
  const selectedGroups=[{label:x.group0||'Primary alternatives',options}];
  for(let g=1;g<=2;g++){
   const next=[];
   for(let i=0;i<6;i++){
    const label=x['g'+g+'label'+i],lines=read(x,'g'+g+'_o'+i+'_');
    if(!label&&!lines.length)continue;
    if(!label||!lines.length)throw Error('Give each alternative a name and at least one line.');
    next.push({label,lines});
   }
   if(!x['group'+g]&&!next.length)continue;
   if(!x['group'+g]||next.length<2)throw Error('Give each additional group a name and at least two alternatives.');
   selectedGroups.push({label:x['group'+g],options:next});
  }
  return change('estimate.options',{estimateId:r.id,version:r.version,reason:x.reason,
    ...(selectedGroups.length>1||x.group0||r.quote?.format===2?{groups:selectedGroups}:{options}),
    extras:read(x,'x_'),scope:x.scope,discountCents:x.discountCents??0,taxBps:x.taxBps??0,contingencyCents:x.contingencyCents??0});

 }};
 renderForm(cfg);
 // Hide unused independent groups without removing their keyboard-accessible inputs.
 for(let g=1;g<=2;g++){
  const details=document.createElement('details');
  details.className='editable-lines';
  details.open=!!groups[g];
  const summary=document.createElement('summary');summary.textContent='Alternative group '+(g+1)+' (optional to configure)';details.append(summary);
  const grid=document.createElement('div');grid.className='form-grid';details.append(grid);
  for(const field of d.querySelectorAll('[name="group'+g+'"],[name^="g'+g+'label"]'))grid.append(field.closest('label'));
  for(const area of d.querySelectorAll('[data-lines^="g'+g+'opt"]'))details.append(area);
  d.querySelector('[data-lines="extra"]').before(details);
 }

}
function quotePackage(act,r){
 if(act==='quote-package-save')return showNewAction('Save reusable package',[
   {name:'name',label:'Package name',kind:'text',required:true}
 ],x=>change('estimate.save-package',{estimateId:r.id,version:r.version,name:x.name}),'Saves base estimate lines with their current prices and costs. Customer details are not copied.');
 const options=(state.settings.estimatePackages??[]).map(b=>[b.id,b.name+' · '+b.lines.length+' lines']);
 return showNewAction('Add reusable package',[{name:'packageId',label:'Package',kind:'select',options,required:true}],
  x=>change('estimate.apply-package',{estimateId:r.id,version:r.version,packageId:x.packageId}),'Creates a revision of this draft using the package’s saved prices.');
}
function chooseGroupedQuote(r){
 const q=r.quote,groups=quoteGroups(q);
 const fields=[...groups.map(g=>({name:g.id,label:'Required: '+g.label,kind:'select',required:true,
  options:g.options.map(o=>[o.id,o.label+' · '+money(o.lines.reduce((n,x)=>n+x.entry.sellCents,0))+' before terms'])})),
  ...q.extras.map((o,i)=>({name:'extra'+i,label:o.entry.description+' (optional)',kind:'select',options:[['yes','Include'],['no','Exclude']]}))];
 const refresh=()=>{
  const data=new FormData($('modal-form'));
  const selection={options:groups.map(g=>data.get(g.id)),extras:q.extras.filter((_,i)=>data.get('extra'+i)==='yes').map(o=>o.id)};
  const target=$('dynamic-form');
  if(selection.options.some(i=>!i)){
   target.innerHTML='<p class="helper" aria-live="polite">Choose one option per group to see exact combined totals. Nothing is preselected.</p>';return;
  }
  const renderPrice=(name,v,selected)=>'<li><strong>'+esc(name)+(selected?' · Current':'')+'</strong><span class="quote-total">'+esc(money(v.totalCents))+'</span><span class="muted">Customer total</span>'+
   '<dl><dt>Estimated cost</dt><dd>'+(v.estimatedCostCents==null?'Not known':esc(money(v.estimatedCostCents)))+'</dd><dt>Estimated margin</dt><dd>'+
     (v.margin==null?'Not available':esc((v.margin*100).toFixed(2)+'%'))+'</dd></dl></li>';
  let cards=renderPrice('Selected combination',scenarioPrice(q,selection,r),true);
  for(const [i,g] of groups.entries()){
   for(const o of g.options.filter(o=>o.id!==selection.options[i])){
    const options=[...selection.options];options[i]=o.id;
    cards+=renderPrice(g.label+' · '+o.label,scenarioPrice(q,{options,extras:selection.extras},r),false);
   }
  }
  target.innerHTML='<ul class="quote-comparison" aria-live="polite" aria-label="Combined prices and margins">'+cards+'</ul>';
 };
 showNewAction('Compare quote alternatives',fields,x=>{
   const selection={options:groups.map(g=>x[g.id]),extras:q.extras.filter((_,i)=>x['extra'+i]==='yes').map(o=>o.id)};
   const v=scenarioPrice(q,selection,r);
   const labels=groups.map((g,i)=>g.label+': '+g.options.find(o=>o.id===selection.options[i]).label);
   showQuestion('Record customer acceptance',labels.join(' · ')+' · '+selection.extras.length+' add-on(s) · Customer total '+money(v.totalCents)+'. Confirm only if the customer accepted this scope.',
     ()=>change('estimate.accept-options',{estimateId:r.id,version:r.version,selection}));
 },'Change one group at a time to see its effect with the other selections and add-ons fixed. Nothing is recorded until you confirm.','Review selection');
 $('modal-form').addEventListener('change',refresh);refresh();
}
function chooseQuote(r){
 const q=r.quote;
 if(q.format===2)return chooseGroupedQuote(r);
 const refresh=()=>{
  const data=new FormData($('modal-form'));
  const extras=q.extras.filter((_,i)=>data.get('extra'+i)==='yes').map(o=>o.id);
  const cards=q.choices.map(o=>{
   let v;try{v=scenarioPrice(q,{options:[o.id],extras},r);}catch(e){
     return '<li><strong>'+esc(o.label)+'</strong><p>'+esc(e.message)+'</p></li>';
   }
   return '<li><strong>'+esc(o.label)+'</strong><span class="quote-total">'+esc(money(v.totalCents))+'</span><span class="muted">Customer total</span>'+
    '<dl><dt>Estimated cost</dt><dd>'+(v.estimatedCostCents==null?'Not known':esc(money(v.estimatedCostCents)))+
    '</dd><dt>Estimated margin</dt><dd>'+(v.margin==null?'Not available':esc((v.margin*100).toFixed(2)+'%'))+'</dd></dl></li>';
  }).join('');
  $('dynamic-form').innerHTML='<ul class="quote-comparison" aria-live="polite" aria-label="Alternative price and cost comparison">'+cards+'</ul>';
 };
 showNewAction('Compare quote alternatives',[
  {name:'option',label:'Alternative to review',kind:'select',required:true,options:q.choices.map(o=>[o.id,o.label])},
  ...q.extras.map((o,i)=>({name:'extra'+i,label:o.entry.description+' (optional)',kind:'select',options:[['yes','Include'],['no','Exclude']]}))
 ],x=>{
  const selection={options:[x.option],extras:q.extras.filter((_,i)=>x['extra'+i]==='yes').map(o=>o.id)};
  const v=scenarioPrice(q,selection,r), choice=q.choices.find(o=>o.id===x.option);
  showQuestion('Record customer acceptance',
   choice.label+' · '+(selection.extras.length?'With selected add-ons':'No add-ons')+
   ' · Customer total '+money(v.totalCents)+'. Confirm only if the customer accepted this scope.',
   ()=>change('estimate.accept-options',{estimateId:r.id,version:r.version,selection}));
 },'Totals include base scope and any add-on you select. Review opens a confirmation before acceptance is recorded.','Review selection');
 $('modal-form').addEventListener('change',refresh);refresh();
}
function dynamicFields(){
 if(mod?.cfg?.dynamic!=='inspection')return;
 const form=$('modal-form'),chosen=form.elements.templateId.value;
 mod.readInspection=mountInspectionAnswers($('dynamic-form'),{template:record('templates',chosen),jobId:form.elements.jobId.value,attachments:state.attachments,field,parse,esc});
}
function chooseCsv(entity){
 mod={kind:'csv',entity,source:'',mapping:null};
 dialogOpen('Import '+entity+' from CSV','<div class="dialog-body"><p class="helper">Select or paste a UTF-8 CSV, preview the mapped values, then commit the entire batch. No rows are saved on errors. '+(entity==='catalog'?('Money uses integer minor units. For non-USD, map a matching currency column. Workspace: '+esc(state.settings.currency)+'.'):'')+'</p><label class="field">CSV file<input type="file" id="csv-file" accept=".csv,text/csv"></label><label class="field">Or paste CSV<textarea id="csv-text" placeholder="'+esc(csvImportFields[entity].join(','))+'"></textarea></label><div id="csv-result" class="spacer"></div></div>','<footer class="dialog-foot">'+button('close','Cancel')+button('csv-preview','Preview','','secondary')+button('csv-commit','Import valid batch','','primary',' disabled')+'</footer>');
}
function showCsvPreview(remap=false){
 const data=$('csv-text').value;
 const prev=previewImport(state,data,{entity:mod.entity,...(remap&&mod.mapping?{map:mod.mapping}:{})});
 const headers=prev.headers??[], m=prev.map??{};
 const options=(k)=>'<label class="field">'+esc(k)+'<select data-map="'+esc(k)+'"><option value="">Do not import</option>'+headers.map((h,i)=>'<option value="'+i+'"'+(m[k]===i?' selected':'')+'>'+esc(h)+'</option>').join('')+'</select></label>';
 mod.preview={...prev,source:data,mapping:m};mod.mapping=m;
 $('csv-result').innerHTML=(headers.length?'<div class="form-grid">'+csvImportFields[mod.entity].map(options).join('')+'</div><p class="helper">Preview is restricted to the first 8 rows below. All rows were validated.</p>':'')+
  '<div class="form-error" role="status">'+(prev.errors??[]).slice(0,12).map(a=>esc('Line '+a.line+': '+a.message)).join('<br>')+'</div>'+
  '<ul class="alert-list">'+(prev.rows??[]).slice(0,8).map(r=>'<li>'+esc('Line '+r.line+' · '+Object.values(r.values).join(' | '))+'</li>').join('')+'</ul>';
 d.querySelector('[data-act="csv-commit"]').disabled=!prev.canImport;
}
function exportText(name,text){
 if(desktop)return desktop.exportFile({name,mime:'text/csv',content:text});
 const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),200);
}
function printDoc(rep,appendix=''){
 $('print-area').classList.toggle('report-wide',rep.columns.length>=9);
 const reportBrand=record('attachments',state.settings.logoId);
 const logo=reportBrand&&['image/png','image/webp','image/jpeg'].includes(reportBrand.mime)?'data:'+reportBrand.mime+';base64,'+reportBrand.bytes:'./assets/prisma-digital-original.png';
 const escapeMoney=(c,v)=>c.kind==='cents'?formatMinor(v,rep.currency??state.settings.currency):c.kind==='percent'&&typeof v==='number'?v.toFixed(2)+'%':v??'—';
 if(rep.rows.length>10000)throw new Error('For print, narrow this report to 10,000 rows or use CSV.');
 const table=rep.rows.length?'<table><thead><tr>'+rep.columns.map(x=>'<th>'+esc(x.kind==='cents'?x.label.replace(/ \((?:cents|[A-Z]{3} minor units)\)$/i,''):x.label)+'</th>').join('')+'</tr></thead><tbody>'+
   rep.rows.map(row=>'<tr>'+rep.columns.map(c=>'<td'+(c.kind==='cents'?' class="amount"':((/date$/i.test(c.key)&&/^\d{4}-\d{2}-\d{2}$/.test(row[c.key]))||(c.key==='reference'&&typeof row[c.key]==='string'&&row[c.key].length<=20))?' class="report-no-split"':'')+'>'+esc(escapeMoney(c,row[c.key]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>No rows matched these filters.</p>';
 $('print-area').innerHTML='<header><img alt="Report logo" src="'+esc(logo)+'"><h1>'+esc(rep.title)+'</h1><p>'+esc(state.settings.company||'FieldOps workspace')+' · '+esc(rep.audience??'internal')+' · '+esc(state.settings.zone)+' · '+esc(rep.currency??state.settings.currency)+'</p></header>'+
  appendix+'<p>FieldOps operational document. Not a tax invoice or a regulatory certification.</p>'+table;
}
let reportOutputActive=false;
async function doPrint(rep,appendix='',destination='pdf'){
 if(reportOutputActive)return;
 reportOutputActive=true;
 try{
  printDoc(rep,(rep.context?'<p>'+esc(rep.context)+'</p>':'')+(rep.note?'<p>'+esc(rep.note)+'</p>':'')+appendix);
  await Promise.all([...$('print-area').querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
  if(!desktop){window.print();return;}
  if(destination==='printer'){
   await desktop.print();
   return;
  }
  const res=await desktop.printPdf('FieldOps-'+rep.title.replace(/[^A-Za-z0-9]+/g,'-').slice(0,68)+'.pdf');
  if(res)message('PDF saved locally.');
 } finally {reportOutputActive=false;}
}
function dailyDispatchReport(){
 return report(state,'daily-dispatch',{from:ui.date||fmtDate(state.settings.zone),teamId:ui.teamFilter??''});
}
document.addEventListener('keydown',e=>{
 if(!desktop||e.defaultPrevented||e.isComposing||!e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||e.key.toLowerCase()!=='p')return;
 e.preventDefault();
 if(e.repeat||d.open||reportOutputActive)return;
 Promise.resolve().then(()=>{
  if(ui.page==='reports')return doPrint(makeReport(state,ui),'','printer');
  if(ui.page==='schedule')return doPrint(dailyDispatchReport(),'','printer');
  message('Open Reports or Schedule & dispatch to print.');
 }).catch(error=>message(error.message,true));
});
function estimateReport(id){
 const e=record('estimates',id);if(!e)throw new Error('Estimate not found.');
 if(e.quote&&e.status==='draft')throw Error('Only an accepted option can be exported in this version.');
 const cust=record('customers',e.customerId),loc=record('locations',e.locationId);
 return doPrint({title:'Estimate · '+e.title,audience:'customer copy',columns:[{key:'description',label:'Description'},{key:'quantity',label:'Quantity'},{key:'price',label:'Unit price',kind:'cents'}],
   rows:e.lines.map(l=>({description:l.description,quantity:l.quantity,price:l.unitPriceCents}))},
 '<p>Version '+esc(e.version)+' · '+esc(cust?.name)+' · '+esc(loc?.address)+'</p><p>'+esc(e.scope)+'</p>'+(e.quoteSelection?'<p>Selected: '+esc(quoteGroups(e.quote).map(g=>g.label+': '+g.options.find(o=>e.quoteSelection.options.includes(o.id)).label).join(' · '))+'</p>':'')+'<p>Subtotal '+esc(money(e.subtotalCents))+
 ' · Discount '+esc(money(e.discountCents))+' · Contingency '+esc(money(e.contingencyCents))+' · Entered tax '+esc(money(e.taxCents))+
 '<br><strong>Customer total '+esc(money(e.totalCents))+'</strong></p>');
}
function quoteComparisonReport(id){
 const e=record('estimates',id);if(!e?.quote||e.status!=='draft')throw Error('Only a draft with alternatives can be exported here.');
 const rows=[];
 const columns=[{key:'alternative',label:'Scenario'},{key:'description',label:'Description'},{key:'quantity',label:'Quantity'},{key:'price',label:'Unit price',kind:'cents'},{key:'extended',label:'Line amount',kind:'cents'}];
 if(e.quote.format===2){
  const q=e.quote,groups=quoteGroups(q);
  const add=(group,lines)=>rows.push(...lines.map(({entry:l})=>({alternative:group,description:l.description,quantity:l.quantity,price:l.unitPriceCents,extended:l.sellCents})));
  add('Base scope',q.base);
  for(const g of groups)for(const o of g.options)add(g.label+': '+o.label,o.lines);
  add('Optional add-on',q.extras);
  const possible=quoteCombinations(q).map(cs=>scenarioPrice(q,{options:cs.map(o=>o.id),extras:[]},e).totalCents);
  const cust=record('customers',e.customerId),loc=record('locations',e.locationId);
  return doPrint({title:'Estimate alternatives · '+e.title,audience:'customer copy · proposal, not acceptance',columns,rows},
   '<p>Version '+esc(e.version)+' · '+esc(cust?.name)+' · '+esc(loc?.address)+'</p><p>'+esc(e.scope)+'</p>'+
   '<p>Choose one option from each group; base scope is always included. Optional add-ons are separate. Line amounts are before discount, contingency and entered tax. This comparison does not record acceptance.</p>'+
   '<p>Without add-ons: customer total '+esc(money(Math.min(...possible)))+' to '+esc(money(Math.max(...possible)))+
   ' (discount '+esc(money(e.discountCents))+', contingency '+esc(money(e.contingencyCents))+', entered tax '+esc((e.taxBps/100).toFixed(2))+'%).</p>');
 }
 for(const o of e.quote.choices){
  const v=scenarioPrice(e.quote,{options:[o.id],extras:[]},e);
  rows.push(...v.lines.map(l=>({alternative:o.label,description:l.description,quantity:l.quantity,price:l.unitPriceCents,extended:l.sellCents})));
  rows.push({alternative:o.label,description:'Customer total (discount, contingency and entered tax included)',extended:v.totalCents});
 }
 for(const r of e.quote.extras){
  const l=r.entry;
  rows.push({alternative:'Optional add-on',description:l.description,quantity:l.quantity,price:l.unitPriceCents,extended:l.sellCents});
 }
 const cust=record('customers',e.customerId),loc=record('locations',e.locationId);
 return doPrint({title:'Estimate alternatives · '+e.title,audience:'customer copy · proposal, not acceptance',columns,rows},
   '<p>Version '+esc(e.version)+' · '+esc(cust?.name)+' · '+esc(loc?.address)+'</p><p>'+esc(e.scope)+'</p>'+
   '<p>Choose one alternative. Each includes the base scope. Add-ons are excluded from scenario totals and shown before any entered tax. This comparison does not record acceptance.</p>');
}
function passwordPrompt(kind){
 if(!desktop)throw new Error('Use the standalone desktop app for private backup, restore and native file dialogs.');
 showNewAction(kind==='backup'?'Export portable backup':'Inspect a portable backup',
 [{name:'password',label:'Backup password (leave blank for unencrypted)',kind:'password'}],async data=>{
  const pw=data.password||undefined;
  if(kind==='backup'){const r=await desktop.backup(ui.mode,pw);if(r)message('Portable backup saved.');}
  else {const r=await desktop.pickBackup(ui.mode,pw); if(!r)return; const x=r.summary??{};
   showNewAction('Confirm replacement',[{name:'confirm',label:'Type RESTORE to replace the current workspace',kind:'text',required:true},...(x.requiresCheckpoint?[{name:'checkpointPassword',label:'New safety-copy password (at least 8 characters)',kind:'password',required:true}]:[])],async b=>{
    if(b.confirm!=='RESTORE')throw new Error('Type RESTORE exactly.');
    const result=await desktop.restore(ui.mode,r.token,state.revision,b.checkpointPassword);
    validateBasic(result.state);state=result.state;state.revision=result.revision;render();message(result.checkpointName?'Workspace restored. Previous workspace preserved as an encrypted safety copy.':'Workspace restored after validation.');
   },'Preview: '+[x.destination,x.currency,x.jobs+' work orders',x.attachments+' attachments'].filter(Boolean).join(' · ')+'. The restore replaces this workspace only.'+(x.requiresCheckpoint?' An encrypted safety copy must be written and verified first. Keep its password.':''));
  }
 },'Files are local. A password protects the backup, not the active database. Do not share unencrypted backups of customer data.');
}
function purchasingAction(kind,id,node){
 const fld=(name,label,type='text',required=true,value='')=>({name,label,kind:type,required,value});
 const sel=(name,label,rows,required=true)=>({...fld(name,label,'select',required),options:rows.map(r=>[r.id,r.name??r.title??r.id])});
 const materials=state.catalog.filter(r=>r.kind==='material'&&!r.archived);
 const originKey=crypto.randomUUID();
 const send=(type,fields,title,make=x=>x,note='')=>showNewAction(title,fields,data=>change('purchase.'+type,{...make(data),originKey}),note);
 if(kind==='activate')return showQuestion('Activate purchasing?','This retains all existing balances and historical stock movements in this copy.',()=>change('purchase.activate',{}));
 if(kind==='vendor')return send('vendor',[fld('name','Supplier name')],'Add supplier');
 if(kind==='order')return send('order',[
    sel('vendorId','Supplier',state.vendors),fld('reference','Purchase order reference'),fld('storage','Storage location','text',true,'Main'),
    sel('catalogId','Material',materials),fld('quantity','Ordered quantity','int'),fld('unitCostCents','Quoted unit cost $','usd'),sel('jobId','Related work order (optional)',state.jobs,false)
 ],'New purchase order',x=>({vendorId:x.vendorId,reference:x.reference,storage:x.storage,jobId:x.jobId,lines:[{catalogId:x.catalogId,quantity:x.quantity,unitCostCents:x.unitCostCents}]}),'One order line per form in this evaluation build.');
 if(kind==='issue')return showQuestion('Issue locally?','Record that the order was placed. FieldOps will not contact the supplier.',()=>change('purchase.issue',{orderId:id}));
 if(kind==='receive')return send('receive',[fld('quantity','Received quantity','int'),fld('deliveryRef','Delivery reference'),fld('unitCostCents','Received unit cost $ (optional)','usd',false)],
   'Record delivery',x=>({...x,orderId:node.dataset.order,lineId:id}),'If the cost is not entered, history marks the purchase order rate as an assumption.');
 if(kind==='return')return send('return',[fld('quantity','Return quantity','int'),fld('returnRef','Supplier return reference'),fld('note','Return reason')],
   'Return to supplier',x=>({...x,receiptId:id}),'Stock decreases; the returned amount retains the original receipt rate. No job cost is created.');
 if(kind==='consume')return send('consume',[sel('catalogId','Material',materials),sel('jobId','Work order',state.jobs.filter(r=>r.status!=='cancelled')),fld('storage','Storage location','text',true,'Main'),
   fld('quantity','Used quantity','int'),fld('unitCostCents','Internal unit cost $','usd'),fld('reference','Material-use reference')],
   'Post material to job',x=>x,'Posts stock consumption and the job cost together. Do not post the material again as a direct expense.');
 throw new Error('Purchasing action unavailable.');
}
function stockControlAction(kind,id){
 const fld=(name,label,type='text',value='')=>({name,label,kind:type,required:true,value});
 const sel=(name,label,rows)=>({...fld(name,label,'select'),options:rows.map(x=>[x.id,x.name??x.title])});
 const material=sel('catalogId','Material',state.catalog.filter(c=>c.kind==='material'&&!c.archived));
 const qty=fld('quantity','Quantity','int'), source=fld('storage','Storage location','text','Main');
 const originKey=crypto.randomUUID();
 const send=(title,fields,note='')=>showNewAction(title,fields,x=>change('inventory.'+kind,{...x,reservationId:id,originKey}),note);
 if(kind==='transfer')return send('Transfer stock',[material,source,fld('to','Destination'),qty,fld('note','Transfer reason')],'Use a new or existing location, including a vehicle name. Transfers cannot move reserved units.');
 if(kind==='reserve')return send('Reserve for job',[material,source,sel('jobId','Work order',state.jobs.filter(j=>j.status!=='cancelled')),qty]);
 if(kind==='count')return send('Count & reconcile',[material,source,fld('expectedOnHand','On-hand quantity before count','int'),fld('counted','Observed physical count','int'),fld('note','Count reason')],'Compare with the on-hand quantity in the table. A stale count is rejected; a count cannot remove reserved stock.');
 if(kind==='release')return send('Release reservation',[qty,fld('note','Release reason')]);
 if(kind==='consume-reserved')return send('Use reserved material',[qty,fld('unitCostCents','Internal unit cost $','usd'),fld('reference','Material-use reference')],'One stock entry reduces on-hand and reserved units together and records the job cost.');
 throw new Error('Stock control action unavailable.');
}
function showJobsPage(value){
 const page=Number(value);if(ui.page!=='jobs'||!Number.isSafeInteger(page)||page<1)return;
 ui.jobsPage=page;render();$('jobs-page-status')?.focus();
}
main.addEventListener('submit',e=>{
 if(e.target.id!=='jobs-page-form')return;
 e.preventDefault();showJobsPage(new FormData(e.target).get('page'));
});
async function route(act,id,node){
 if(act==='jobs-page'){showJobsPage(id);return;}
 if(act==='dispatch-page'){
  dispatchPageAction(ui,node);render();document.getElementById(node.dataset.focus)?.focus();return;
 }
 if(act==='schedule-date'){
  ui.dispatchPages=undefined;ui.date=id;render();[...main.querySelectorAll('[data-act="schedule-date"]')].find(x=>x.dataset.nav===node.dataset.nav)?.focus();return;
 }
 if(act==='analytics-widget'){
  await change('analytics.widget',{key:id,visible:node.dataset.visible==='true'});
  [...document.querySelectorAll('[data-act="analytics-widget"]')].find(x=>x.dataset.id===id)?.focus();
  return;
 }
 if(act==='alerts:settings')return showNewAction('Local alert settings',[
  {name:'notify',label:'Native notification',kind:'select',options:[['off','Off'],['on','On']],value:state.settings.alertNotification?'on':'off',required:true},
  {name:'minimized',label:'Keep alerts while minimized',kind:'select',options:[['off','Off'],['on','On']],value:state.settings.alertInTray?'on':'off',required:true}
 ],x=>change('alerts.settings',{enabled:x.notify==='on',minimized:x.minimized==='on'}),'Both are off by default. Minimizing can enable a local tray reminder. Closing always exits; no customer data is shown in a notification.');
 if(act.startsWith('rbuild:'))return builderAction(act.slice(7),id,state,{ui,render,showNewAction,showQuestion,change});
 if(act==='dash020'){
  ui.dashDetail=id==='close'?'':id;render();document.querySelector(ui.dashDetail?'#dash020-detail-title':'#dash020-title')?.focus();return;
 }
 if(act.startsWith('assure:'))return assuranceAction(act.slice(7),id,state,{showNewAction,showQuestion,change,today:fmtDate(state.settings.zone)});
 if(act==='capacity:hours'){
  const person=record('team',id);
  if(!person)throw new Error('Professional not found.');
  showNewAction('Set weekday working hours',[
   {name:'open',label:'Start',kind:'time',required:true,value:'09:00'},
   {name:'close',label:'End',kind:'time',required:true,value:'17:00'}
  ],x=>change('team.edit',{id,workingHours:{...person.workingHours,...Object.fromEntries([1,2,3,4,5].map(k=>[k,[[x.open,x.close]]]))}}),'Sets one shared interval on Monday–Friday. Existing Saturday and Sunday settings are preserved.');
  return;
 }
 if(act.startsWith('stockctl:')){stockControlAction(act.slice(9),id);return;}
 if(act.startsWith('proc:')){purchasingAction(act.slice(5),id,node);return;}
 if(act==='quote-package-save'||act==='quote-package-apply'){
  const r=record('estimates',id);if(!r)throw new Error('Estimate not found.');return quotePackage(act,r);
 }
 if(act==='quote-options'||act==='quote-accept'){
  const r=record('estimates',id);if(!r)throw Error('Estimate not found.');
  if(act==='quote-options')editQuote(r);else chooseQuote(r);
  return;
 }
 if(act==='close'){modalClose();return;}
 if(act.startsWith('page:')){modalClose();navigate(act.split(':')[1]);return;}
 if(act.startsWith('form:')){showForm(act.slice(5),id);return;}
 if(act.startsWith('detail:')){showDetail(act.slice(7),id);return;}
 if(act.startsWith('confirm:')){
  const type=act.slice(8);const k=type.startsWith('estimate')?'estimateId':'jobId';
  const titles={'estimate.accept':'Record acceptance','estimate.convert':'Create work order','cost.complete':'Mark job costs reviewed','cost.incomplete':'Reopen cost review'};
  showQuestion(titles[type]??'Confirm change','This action is recorded in the local audit history.',()=>change(type,{[k]:id,note:'Reviewed by local operator'}));return;
 }
 if(act==='confirm-go'){const f=mod.action;await f();modalClose();return;}
 if(act.startsWith('plan:')){await change('plan.setStatus',{id,status:act.slice(5)});return;}
 if(act==='csv-import:catalog'||act==='csv-import:customers'){chooseCsv(act.slice(11));return;}
 if(act==='csv-preview'){showCsvPreview(Boolean(mod.mapping));return;}
 if(act==='csv-commit'){
  if(!mod.preview?.canImport||mod.preview.source!==$('csv-text').value)throw new Error('Preview the current CSV before importing.');
  await change('csv.import',{entity:mod.entity,csv:mod.preview.source,map:mod.preview.mapping});modalClose();return;
 }
 if(act==='report-csv'){const rp=makeReport(state,ui);await exportText('FieldOps-Report.csv',reportCsv(rp));return;}
 if(act==='report-pdf'){await doPrint(makeReport(state,ui));return;}
 if(act==='report-print'){await doPrint(makeReport(state,ui),'','printer');return;}
 if(act==='calendar-print'){await doPrint(dailyDispatchReport());return;}
 if(act==='calendar-printer'){await doPrint(dailyDispatchReport(),'','printer');return;}
 if(act==='print-quote-options'){modalClose();await quoteComparisonReport(id);return;}
 if(act==='print-estimate'){modalClose();await estimateReport(id);return;}
 if(act==='print-inspection'){
   const i=record('inspections',id);
   if(!i)throw new Error('Inspection not found.');
   const job=record('jobs',i.jobId), customer=record('customers',i.customerId);
   const text='<p>'+esc(customer?.name)+' · '+esc(job?.title)+' · template v'+esc(i.templateVersion)+'</p>';
   const visible=inspectionVisibleFields(i.templateFields??[],i.values,i.customerFacing?'customer':'internal');
   const eligible=new Map(eligibleInspectionPhotos(state.attachments,i.jobId).map(a=>[a.id,a]));
   const pics=[...new Set(visible.filter(f=>f.type==='photos').flatMap(f=>i.values[f.key]??[]))].map(x=>eligible.get(x)).filter(Boolean);
   const imgs=pics.map(a=>'<figure class="proof-photo"><img alt="Inspection photograph" src="'+esc('data:'+a.mime+';base64,'+a.bytes)+'"><figcaption>'+esc(a.name)+'</figcaption></figure>').join('');
   const rp={title:'Inspection · '+i.templateName,audience:i.customerFacing?'customer copy':'internal',columns:[{key:'f',label:'Field'},{key:'v',label:'Observation'}],rows:visible.map(f=>({f:f.label,v:Array.isArray(i.values[f.key])?i.values[f.key].length+' photograph(s)':i.values[f.key]}))};
   modalClose();await doPrint(rp,text+imgs);return;
 }
 if(act==='company-logo'){
   if(!desktop)throw new Error('Native file selection is only available in the standalone desktop app.');
   const a=await desktop.selectAttachment();if(a)await change('settings.logo',{logo:a},'Company report logo set.');
   return;
 }
 if(act==='recovery-copy'){
  if(!desktop?.recoveryCopies)throw Error('Safety-copy export requires the desktop application.');
  const names=await desktop.recoveryCopies(ui.mode);
  if(!names.length)throw Error('No safety copies exist in this profile.');
  showNewAction('Export encrypted safety copy',[{name:'file',label:'Safety copy',kind:'select',required:true,options:names.map(n=>[n,n])}],
   async x=>{if(await desktop.exportRecovery(ui.mode,x.file))message('Encrypted safety copy exported.');},
   'Use the password chosen during replacement. To recover, inspect this file under Settings & backup.');
  return;
 }
 if(act==='backup'||act==='restore'){passwordPrompt(act);return;}
 if(act==='reset-demo'){
  if(ui.mode!=='demo')throw new Error('Live workspaces cannot be reset here.');
  showQuestion('Reset the fictional demo?','This clears changes to fictional records only. It will not touch the live workspace.',async()=>{const s=seedDemo();s.revision=state.revision+1;await status(s,'Fictional demo reset.');});return;
 }
 if(act==='add-attachment'){
  if(!desktop)throw new Error('Attachments require the standalone desktop app.');
  const part=await desktop.selectAttachment();if(!part)return;
  await change('attachment.add',{entityType:node.dataset.entity,entityId:id,attachment:part},'Attachment stored locally.');
  showDetail(node.dataset.entity,id);return;
 }
 if(act==='save-attachment'){
  if(!desktop)throw new Error('Native file dialogs require the standalone desktop app.');
  await desktop.saveAttachment(ui.mode,id);return;
 }
 throw new Error('Action unavailable.');
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 try{await route(el.dataset.act,el.dataset.id,el)}catch(e){message(e.message,true);const target=$('form-error');if(target)target.textContent=e.message;}
});
document.addEventListener('input',e=>{if(e.target.id==='quick-search'){ui.search=e.target.value;if(ui.page==='jobs')ui.jobsPage=1;render(true)}
 if(e.target.id==='csv-text'&&mod?.kind==='csv'){mod.preview=null;d.querySelector('[data-act="csv-commit"]').disabled=true;}
});
document.addEventListener('change',async e=>{
 const el=e.target;if(el.id==='appearance-theme'){if(!await setTheme(el.value)){el.value=getTheme();message('Appearance could not be saved.',true);}return;}
 const k=el.dataset.filter;if(k){if(k==='rbTemplate'){for(const key of ['rbFrom','rbTo','rbCustomer','rbJob','rbVendor','rbStorage'])delete ui[key];}else if(k==='rbCustomer')delete ui.rbJob;if(ui.page==='schedule')ui.dispatchPages=undefined;if(k==='jobStatus')ui.jobsPage=1;ui[k]=el.value;render();const control=main.querySelector('[data-filter="'+k+'"]');control?.focus();return;}
 if(el.name==='templateId'||el.name==='jobId')dynamicFields();
 if(el.id==='csv-file'&&el.files?.[0]){if(el.files[0].size>2000000){message('Use a CSV no larger than 2 MB.',true);return;} $('csv-text').value=await el.files[0].text();mod.preview=null;mod.mapping=null;d.querySelector('[data-act="csv-commit"]').disabled=true;}
 if(el.dataset.map&&mod?.kind==='csv'){if(el.value==='')delete mod.mapping[el.dataset.map];else mod.mapping[el.dataset.map]=Number(el.value);showCsvPreview(true);}
});
d.addEventListener('submit',async e=>{
 e.preventDefault();if(!mod?.cfg)return;
 const form=e.target, data=new FormData(form), current=mod, saved=form.querySelector('button[type=submit]');
 const previousError=$('form-error');if(previousError)previousError.textContent='';
 try{
  if(saved)saved.disabled=true;
  const out={};for(const f of [...current.cfg.fields,...(current.cfg.rowFields??[])]){const v=parse(f,data);if(v!==undefined)out[f.name]=v;}
  if(current.cfg.dynamic==='inspection'){
   out.customerFacing=out.customerFacing==='customer';out.values=current.readInspection?.()??{};
  }
  if(current.kind==='custom')await current.action(out);
  else await change(current.cfg.type,current.cfg.transform?.(out)??out);
  if(mod===current)modalClose();
 }catch(e){if($('form-error'))$('form-error').textContent=e.message;else message(e.message,true);}
 finally{if(saved?.isConnected)saved.disabled=false;}
});
$('demo-mode').addEventListener('click',()=>openMode(ui.mode==='demo'?'live':'demo').catch(e=>message(e.message,true)));
$('quick-add').addEventListener('click',()=>showForm('request'));
main.addEventListener('dragstart',e=>{const c=e.target.closest('[data-visit]');if(c){drag=c.dataset.visit;e.dataTransfer?.setData('text/plain','FieldOps visit');}});
main.addEventListener('dragover',e=>{const c=e.target.closest('[data-week-dispatch],[data-dispatch-lane],[data-day]');if(c&&drag){e.preventDefault();c.classList.add('over');}});
main.addEventListener('dragleave',e=>e.target.closest('[data-week-dispatch],[data-dispatch-lane],[data-day]')?.classList.remove('over'));
main.addEventListener('dragend',()=>{drag=null;main.querySelectorAll('.day.over,.dispatch-lane.over,.week-dispatch-cell.over').forEach(el=>el.classList.remove('over'));});
main.addEventListener('drop',async e=>{
 const cell=e.target.closest('[data-week-dispatch]'),sourceVisit=record('visits',drag);
 if(cell&&sourceVisit){
  e.preventDefault();cell.classList.remove('over');drag=null;
  try{const move=weeklyDrop(cell,sourceVisit,state.settings.zone);if(move)showQuestion('Confirm schedule change',move.summary,()=>change('visit.move',{id:sourceVisit.id,...move.change}));}
  catch(e){message(e.message,true);}return;
 }

 const lane=e.target.closest('[data-dispatch-lane]');
 if(lane&&drag){
  e.preventDefault();lane.classList.remove('over');const id=drag;drag=null;
  try{await change('visit.move',{id,...timelineDrop(lane,e.clientY,state.settings.zone)});}catch(err){message(err.message,true);}
  return;
 }
const c=e.target.closest('[data-week-dispatch],[data-dispatch-lane],[data-day]');const v=record('visits',drag);if(!c||!v)return;e.preventDefault();drag=null;c.classList.remove('over');
 try{await change('visit.move',{id:v.id,start:c.dataset.day+localStamp(state.settings.zone,v.start).slice(10),local:true,zone:state.settings.zone});}
 catch(e){message(e.message,true);}
});
initTheme().then(()=>openMode('live')).catch(e=>{message(e.message,true);render();});

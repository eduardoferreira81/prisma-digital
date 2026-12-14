import {orderTotals, realizedFinancials, transition, filterOrders, money, id, today, statuses, nextStatuses, adjustLedger, approvalSchedule, compareApprovalSchedule, COST_KINDS} from './domain.mjs';
import {readAttachment, ATTACHMENT_ACCEPT} from './storage.mjs';

const kinds = COST_KINDS;
const labels = {estimatedCents:'Estimated',approvedCents:'Approved',completedCents:'Completed',billedCents:'Billed',unbilledCents:'Unbilled',outstandingCents:'Outstanding'};

function el(tag, attrs={}, ...children) {
  const n=document.createElement(tag);
  for(const [key,v] of Object.entries(attrs)) {
    if(v==null || v===false) continue;
    if(key==='class') n.className=v;
    else if(key.startsWith('on')) n.addEventListener(key.slice(2),v);
    else if(v===true) n.setAttribute(key,'');
    else n.setAttribute(key,String(v));
  }
  n.append(...children.flat().filter(x=>x!=null && x!==false));
  return n;
}
const button=(label,action,klass='')=>el('button',{type:'button',class:klass,onclick:action},label);
const field=(label,control,help)=>el('label',{class:'co-field'},el('span',{},label),control,help&&el('small',{},help));
const asList=(items=[])=>items??[];
const rowKey=s=>s.toLowerCase().replaceAll(' ','-');
const badge=s=>el('span',{class:'co-status co-status--'+rowKey(s)},s);
const showError=(target,e)=>{target.textContent=e instanceof Error?e.message:String(e||'The change could not be saved.');};
function input(name,value='',opts={}){
  const control=el('input',{name,...opts});
  control.value=value??'';
  return control;
}
function textarea(name,value='',opts={}) {
  const control=el('textarea',{name,rows:3,maxlength:4000,...opts});
  control.value=value??'';
  return control;
}
function select(name,options,value,attrs={}) {
  const control=el('select',{name,...attrs});
  for(const [k,label] of options) control.append(el('option',{value:k},label));
  control.value=value??'';
  return control;
}
function currencyInput(name,value='',opts={}) {
  return input(name,value,{type:'number',min:0,step:'.01',inputmode:'decimal',...opts});
}
function cents(v) {
  if(v==='' || v==null) return 0;
  const n=Number(v), m=Math.round(n*100);
  if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(m)||Math.abs(n*100-m)>.00001) throw new Error('Use a nonnegative amount with at most two decimals.');
  return m;
}
const amount=n=>(n/100).toFixed(2);
function dateLabel(iso) {
  if(!iso) return '—';
  const dt=new Date(iso.length===10 ? iso+'T12:00:00' : iso);
  return Number.isFinite(dt.valueOf())?dt.toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'}):iso;
}
const actions=(...children)=>el('div',{class:'co-actions'},children);
function notice(text){return el('p',{class:'co-muted'},text);}
function errLine(){return el('p',{class:'co-error',role:'alert'});}
function formSubmit(form, error, work) {
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(form.dataset.busy) return;
    form.dataset.busy='1';
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    error.textContent='';
    try { await work(); }
    catch(err){showError(error,err);}
    finally {delete form.dataset.busy; submit.disabled=false;}
  });
}
function submit(label){return el('button',{type:'submit',class:'co-primary'},label);}
const shortText=(name,v,opts={})=>input(name,v,{maxlength:200,...opts});
const titleOf=p=>p?.name||'Unknown project';
const clientOf=(data,p)=>data.customers.find(x=>x.id===p?.customerId);
const activeProjectOptions=(data,keep)=>data.projects.filter(x=>!x.archived||x.id===keep).map(p=>[p.id,p.name+(clientOf(data,p)?.name?' · '+clientOf(data,p).name:'')+(p.archived?' (archived)':'')]);
const lookup=(draft,orderId)=>{
  const order=draft.orders.find(x=>x.id===orderId);
  if(!order) throw new Error('This change order no longer exists. Refresh and try again.');
  return order;
};
function nextCode(data){
  const used=new Set(data.orders.map(x=>String(x.code||'').toLowerCase()));
  let i=1; while(used.has('co-'+String(i).padStart(4,'0')))i++;
  return 'CO-'+String(i).padStart(4,'0');
}
function attachmentBlob(a){
  if(a.data instanceof Blob)return a.data;
  if(!/^data:(?:image\/(?:png|jpeg|webp|gif)|application\/pdf|text\/plain)(?:;charset=utf-8)?;base64,/i.test(a.data)) throw new Error('This file format cannot be downloaded here.');
  const [header, payload]=a.data.split(',',2);
  const type=header.slice(5).split(';')[0];
  const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
  return new Blob([bytes],{type});
}
function openDownload(a){
  const url=URL.createObjectURL(attachmentBlob(a));
  const n=el('a',{href:url,download:a.name||'attachment'});
  document.body.append(n); n.click(); n.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
// Form recovery is local to this browser and origin and is separate from saved
// business records. Recovery snapshots, unlike saved records, are not backed up.
let draftDb;
function openDraftDb(){
  if(draftDb)return draftDb;
  draftDb=new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('IndexedDB is not available.'));return;}
    const request=indexedDB.open('prisma-changeorder-form-drafts',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('forms');
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>{db.close();draftDb=null;};
      resolve(db);
    };
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Another tab is blocking draft storage.'));
  }).catch(e=>{draftDb=null;throw e;});
  return draftDb;
}
async function readDraft(key){
  const db=await openDraftDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('forms','readonly'), r=tx.objectStore('forms').get(key);
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
    tx.onabort=()=>reject(tx.error);
  });
}
async function writeDraft(key, expected, value){
  const db=await openDraftDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('forms','readwrite'), store=tx.objectStore('forms');
    const r=store.get(key);
    let conflict=false;
    r.onsuccess=()=>{
      if((r.result?.version??null)!==expected){conflict=true;tx.abort();return;}
      if(value)store.put(value,key);else store.delete(key);
    };
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(conflict?new Error('Recovery was changed in another tab. Reopen the form to review it.'):tx.error||new Error('Autosave did not finish.'));
  });
}
function setupDraft({ctx,existing,form,panel,snapshot,restore,baseline}){
  if(ctx.isDemo || existing&&existing.status!=='Draft')return{schedule(){},clear:async()=>{}};
  const key=existing?'edit:'+existing.id:'new';
  const state=el('p',{class:'co-muted',role:'status'},'Checking for a local recovery draft…');
  const controls=actions();
  panel.append(state,controls);
  let expected=null, dirty=false, ready=false, blocked=false, clearing=false, pending=null;
  const notice=message=>{if(form.isConnected)state.textContent=message;};
  const unpackError=e=>notice(e?.message||'Form recovery is unavailable. Save manually.');
  const clear=async()=>{
    if(clearing)return;
    clearing=true;
    try {
      await boot;
      if(pending)await pending;
      if(expected)await writeDraft(key,expected,null);
      expected=null;
      blocked=false;
      dirty=false;
      controls.replaceChildren();
      notice('Recovery copy discarded. Changes on screen are still here.');
    }catch(e){unpackError(e);}
    finally{clearing=false;}
  };
  const discard=()=>button('Discard recovery copy',clear,'co-quiet');
  const schedule=()=>{
    dirty=true;
    if(!ready||blocked||clearing||pending)return;
    pending=(async()=>{
      while(dirty&&!clearing){
        dirty=false;
        const value={version:id(),baseline,values:snapshot()};
        if(new TextEncoder().encode(JSON.stringify(value)).length>256*1024)throw new Error('Recovery copy is too large. Save the record directly.');
        await writeDraft(key,expected,value);
        expected=value.version;
        notice('Unsaved form changes are recoverable on this device. Save to update the record.');
        if(form.isConnected&&!controls.childElementCount)controls.replaceChildren(discard());
      }
    })().catch(e=>{blocked=true;unpackError(e);}).finally(()=>{pending=null;if(dirty&&!blocked&&!clearing)schedule();});
  };
  const boot=readDraft(key).then(prior=>{
    ready=true;
    if(!prior){
      notice('Unsaved form changes can be recovered on this device.');
      if(dirty)schedule();
      return;
    }
    expected=prior.version;
    blocked=true;
    if(!form.isConnected)return;
    const canRestore=prior.baseline===baseline;
    notice(canRestore?'A local recovery copy exists. Recover it or discard it before autosaving new changes.':'The saved record changed after this recovery copy was made. Discard the outdated recovery copy to continue autosaving.');
    controls.replaceChildren(...(canRestore?[button('Recover draft',()=>{
      try{restore(prior.values);blocked=false;controls.replaceChildren(discard());schedule();}catch(e){unpackError(e);}
    },'co-quiet')]:[]),discard());
  }).catch(e=>{blocked=true;unpackError(e);});
  return{schedule,clear};
}
function orderEditor(host,ctx,existing,back) {
  const isNew=!existing;
  const active=ctx.data.projects.filter(p=>!p.archived);
  const selected=active.find(p=>p.id===ctx.filters.projectId)?.id||(active.length===1?active[0].id:'');
  const base=existing??{code:nextCode(ctx.data),projectId:selected,date:today(),title:'',description:'',reason:'',notes:'',items:[],pricingMode:'markup',rate:0,status:'Draft'};
  const budgetLocked=!isNew && !['Draft','Submitted'].includes(base.status);
  const sameProjectOnly=!isNew && base.status!=='Draft';
  const form=el('form',{class:'co-editor'});
  const title=shortText('title',base.title,{required:true});
  const date=input('date',base.date,{type:'date',required:true});
  const pname=select('project',[['','Select a project'],...activeProjectOptions(ctx.data,base.projectId)],base.projectId,{required:true,disabled:sameProjectOnly});
  const approvalDue=input('approvalDueDate',base.approvalDueDate??'',{type:'date'});
  const description=textarea('description',base.description);
  const reason=shortText('reason',base.reason);
  const notes=textarea('notes',base.notes);
  const mode=select('pricingMode',[['markup','Markup on cost'],['margin','Margin on final price']],base.pricingMode,{disabled:budgetLocked});
  const rate=input('rate',base.rate,{type:'number',step:'.01',min:0,max:100000,inputmode:'decimal',disabled:budgetLocked,required:true});
  const lines=el('div',{class:'co-line-list'});
  const moneyFor=n=>money(n,ctx.data.settings.currency);
  const cost=el('span',{},moneyFor(0));
  const estimate=el('span',{},moneyFor(0));
  const calcNote=el('p',{class:'co-muted','aria-live':'polite'});
  const saveError=errLine(), draftPanel=el('div',{class:'co-recovery'});
  let draftRecovery;
  const model=asList(base.items).map(x=>({...x}));
  if(!model.length&&!budgetLocked)model.push({kind:kinds[0],description:'',quantity:1,unitCents:0});
  let controls=[];
  const capture=()=>controls.map(x=>({kind:x.kind.value,description:x.description.value.trim(),quantity:Number(x.quantity.value),unitCents:cents(x.unit.value)})).filter(x=>x.description || x.unitCents);
  function calculate(){
    try {
      const now=model.length ? capture() : model;
      const totals=orderTotals({...base,items:now,pricingMode:mode.value,rate:Number(rate.value)});
      cost.textContent=moneyFor(totals.costCents); estimate.textContent=moneyFor(totals.estimatedCents);
      calcNote.textContent=mode.value==='margin'
        ? 'Margin: divide the line cost total by (1 − rate). Each amount is rounded to cents.'
        : 'Markup: multiply the line cost total by (1 + rate). Each amount is rounded to cents.';
    } catch(e) {cost.textContent=estimate.textContent='—';showError(calcNote,e);}
  }
  function printLines(){
    lines.replaceChildren();
    controls=model.map((x,i)=>{
      const kl=[...new Set([...kinds,x.kind])].filter(Boolean).map(k=>[k,k]);
      const kind=select('kind',kl,x.kind,{disabled:budgetLocked});
      const description=shortText('line-description',x.description,{disabled:budgetLocked});
      const qty=input('quantity',x.quantity,{type:'number',step:'.001',min:'.001',max:1000000,required:true,inputmode:'decimal',disabled:budgetLocked});
      const unit=currencyInput('unit',amount(x.unitCents),{required:true,disabled:budgetLocked});
      const label=el('span',{},'Qty / hours');
      const remove=budgetLocked?null:button('Remove',()=>{
        try{pullLines(); model.splice(i,1); printLines(); calculate(); draftRecovery?.schedule();}catch(e){showError(saveError,e);}
      },'co-quiet');
      remove?.setAttribute('aria-label','Remove cost line '+(i+1));
      lines.append(el('div',{class:'co-line'},
        field('Type',kind),field('Line description',description),el('label',{class:'co-field'},label,qty),
        field('Unit cost',unit),remove));
      return {kind,description,quantity:qty,unit};
    });
  }
  function pullLines(){
    const result=controls.map(x=>({kind:x.kind.value,description:x.description.value.trim(),quantity:Number(x.quantity.value)||1,unitCents:cents(x.unit.value)}));
    model.splice(0,model.length,...result);
  }
  form.addEventListener('input',()=>{calculate();draftRecovery?.schedule();});
  printLines(); calculate();
  const catalog=budgetLocked?[]:[...(ctx.data.settings.costCatalog??[])].sort((a,b)=>
    kinds.indexOf(a.kind)-kinds.indexOf(b.kind)||a.description.localeCompare(b.description));
  let catalogControl;
  if(catalog.length) {
    const pick=select('catalog-item',[['','Choose a saved cost'],...catalog.map(x=>[x.id,x.kind+' · '+x.description+' · '+moneyFor(x.unitCents)])],'');
    const add=button('Copy to estimate',()=>{
      const item=catalog.find(x=>x.id===pick.value);
      if(!item)return;
      try {
        pullLines();
        const blank=model.findIndex(x=>!x.description&&!x.unitCents&&x.quantity===1);
        const snapshot={kind:item.kind,description:item.description,unitCents:item.unitCents,quantity:1};
        const index=blank<0?model.push(snapshot)-1:blank;
        if(blank>=0)model[blank]=snapshot;
        printLines();calculate();draftRecovery?.schedule();
        pick.value='';add.disabled=true;controls[index]?.description.focus();
      } catch(e) {showError(saveError,e);}
    });
    add.disabled=true;pick.addEventListener('change',()=>{add.disabled=!pick.value;});
    catalogControl=el('details',{class:'co-expand co-catalog-picker'},el('summary',{},'Use cost catalog'),
      el('div',{class:'co-form-grid'},field('Saved cost',pick,'Copies a price you can adjust on this order.'),actions(add)));
  }
  const optional=el('details',{class:'co-expand',open:!isNew},el('summary',{},'Scope, reason and internal notes'),
    field('Detailed description',description),field('Reason for change',reason),field('Internal notes',notes),
    field('Approval target (optional)',approvalDue,'Internal follow-up date only. Nothing is sent to your customer.'));
  if(isNew)description.addEventListener('focus',()=>{optional.open=true;});
  form.append(el('div',{class:'co-card'},
    el('h3',{},'Work details'),
    isNew&&notice('Start with a title and project. Add pricing now, or return to the draft later.'),
    el('div',{class:'co-form-grid'},
      field('Title',title),field('Project',pname,'The customer comes from the project.'),
      field('Record date',date),field('Change order ID',input('code',base.code,{readonly:true}),'Assigned automatically.')),
    optional),
    el('div',{class:'co-card'},
      el('div',{class:'co-section-head'},el('div',{},el('h3',{},'Estimate'),notice('Use hours for a labor line, and units for materials or other costs.')),
        !budgetLocked&&button('Add cost line',()=>{try{pullLines(); model.push({kind:kinds[0],description:'',quantity:1,unitCents:0}); printLines(); calculate(); draftRecovery?.schedule(); controls.at(-1)?.description.focus();}catch(e){showError(saveError,e);}})),
      budgetLocked&&notice('Estimate inputs are locked following approval or closure. Duplicate this record to prepare a revised estimate.'),
      catalogControl,lines,
      el('div',{class:'co-form-grid'},field('Pricing calculation',mode),field('Rate (%)',rate)),
      el('div',{class:'co-value-row'},el('div',{},notice('Cost subtotal'),cost),el('div',{},notice('Final estimated price'),estimate)),calcNote),
    draftPanel,saveError,actions(submit(isNew?'Save change order':'Save edits'),button('Cancel',back)));
  host.replaceChildren(el('div',{class:'co-section-head'},
    el('div',{},button('← All change orders',back,'co-quiet'),el('h2',{},isNew?'New change order':'Edit change order'))),form);
  const recoverable=[title,date,pname,description,reason,notes,mode,rate,approvalDue];
  const baseline=existing?JSON.stringify([base.title,base.date,base.projectId,base.description,base.reason,base.notes,base.pricingMode,base.rate,base.items]):'';
  draftRecovery=setupDraft({ctx,existing,form,panel:draftPanel,baseline,
    snapshot:()=>({values:recoverable.map(x=>x.value),rows:controls.map(x=>({kind:x.kind.value,description:x.description.value,quantity:x.quantity.value,unitCents:cents(x.unit.value)}))}),
    restore:copy=>{
      recoverable.forEach((x,i)=>{x.value=copy.values[i]??'';});
      if(description.value||reason.value||notes.value||approvalDue.value)optional.open=true;
      model.splice(0,model.length,...copy.rows);printLines();calculate();
    }});
  title.focus();
  formSubmit(form,saveError,async()=>{
    const updated={
      projectId:pname.value,title:title.value.trim(),date:date.value,approvalDueDate:approvalDue.value||null,
      description:description.value.trim(),reason:reason.value.trim(),notes:notes.value.trim(),
      ...(!budgetLocked?{items:capture(),pricingMode:mode.value,rate:Number(rate.value)}:{})
    };
    if(!updated.title)throw new Error('Enter a title for the extra work.');
    if(!updated.projectId)throw new Error('Select a project.');
    for(const x of updated.items??[]){
      if(!x.description)throw new Error('Enter a description for every cost line.');
      if(!Number.isFinite(x.quantity)||x.quantity<=0)throw new Error('Each line needs a positive quantity or hours.');
    }
    if(!budgetLocked) orderTotals({...base,...updated});
    const orderId=existing?.id||id();
    const previous=ctx.filters.orderId;
    ctx.filters.orderId=orderId;
    try {
      await ctx.update(draft=>{
        if(existing)Object.assign(lookup(draft,orderId),updated);
        else draft.orders.push({id:orderId,code:nextCode(draft),...updated,status:'Draft',events:[],bills:[],receipts:[],attachments:[],archived:false});
      });
    } catch(e){ctx.filters.orderId=previous;throw e;}
    await draftRecovery.clear();
    ctx.notify?.(isNew?'Change order saved.':'Changes saved.');
  });
}
function historyPanel(order,ctx){
  const list=asList(order.events);
  return el('section',{class:'co-card'},el('h3',{},'Status history'),
    notice('An approval entry records what you observed. It is not an electronic signature or a legal certification.'),
    !list.length?notice('No status changes recorded.'):el('ol',{class:'co-timeline'},
      [...list].reverse().map(event=>el('li',{},
        el('div',{class:'co-actions'},badge(event.status),el('strong',{},event.actor||'Workspace user'),
          el('time',{datetime:event.at},dateLabel(event.at))),
        event.status==='Approved'&&el('p',{},'Approved amount: '+money(event.approvedCents||0,ctx.data.settings.currency)),
        event.notes&&el('p',{class:'co-wrap'},event.notes)))));
}
function statusPanel(order,ctx){
  const panel=el('section',{class:'co-card'},el('h3',{},'Record status change'));
  const candidates=nextStatuses(order);
  if(order.archived||!candidates.length){
    panel.append(notice(order.archived?'Restore the record before adding changes.':'There are no further status changes from this stage.'));
    return panel;
  }
  const form=el('form',{class:'co-compact-form'});
  const state=select('status',[['','Select status'],...candidates.map(x=>[x,x])],'',{required:true});
  const actor=shortText('actor',ctx.data.settings.actor||'',{required:true});
  const stamp=input('date',today(),{type:'date',required:true});
  const notes=textarea('note','');
  const appr=currencyInput('approved',amount(orderTotals(order).estimatedCents),{min:0,required:true});
  const apprField=field('Approved amount',appr,'Record the amount approved outside the app.'); apprField.hidden=true; appr.disabled=true;
  state.addEventListener('change',()=>{apprField.hidden=state.value!=='Approved';appr.disabled=apprField.hidden;});
  const error=errLine();
  form.append(el('div',{class:'co-form-grid'},field('Next status',state),field('Recorded by',actor),field('Date',stamp),apprField),
    field('Notes',notes),error,actions(submit('Record status')));
  formSubmit(form,error,async()=>{
    if(!actor.value.trim())throw new Error('Enter the person recording this status.');
    const date=stamp.value;
    const now=new Date();
    const recordedAt=date===today()?now.toISOString():new Date(date+'T12:00:00').toISOString();
    const fields={actor:actor.value.trim(),notes:notes.value.trim(),at:recordedAt};
    if(state.value==='Approved')fields.approvedCents=cents(appr.value);
    await ctx.update(draft=>{
      const n=draft.orders.findIndex(x=>x.id===order.id);
      if(n<0)throw new Error('This order no longer exists.');
      draft.orders[n]=transition(draft.orders[n],state.value,fields);
    });
    ctx.notify?.('Status recorded.');
  });
  panel.append(form);
  return panel;
}
function financeRows(order,ctx,type) {
  const records=asList(order[type]), isBill=type==='bills';
  if(!records.length)return notice('None recorded.');
  const reversed=new Set(records.filter(r=>r.reversesId).map(r=>r.reversesId));
  const editor=el('div');
  const table=el('table',{class:'co-table','aria-label':isBill?'Billing history':'Receipt history'},
    el('thead',{},el('tr',{},['Date','Reference','Amount','History','Actions'].map(x=>el('th',{scope:'col'},x)))),
    el('tbody',{},records.map((r,i)=>el('tr',{},el('td',{},dateLabel(r.date)),el('td',{},r.reference||'—'),
      el('td',{class:'co-num'},money(r.cents,ctx.data.settings.currency)),
      el('td',{class:'co-wrap'},[r.reversesId?'Reversal':r.replacesId?'Corrected entry':'Original entry',
        reversed.has(r.id)?'Reversed':null,r.notes||null,r.actor&&r.recordedAt?(r.actor+' · '+dateLabel(r.recordedAt)):null].filter(Boolean).join(' · ')),
      el('td',{},!order.archived&&!r.reversesId&&!reversed.has(r.id)?
        el('button',{type:'button',class:'co-quiet','aria-label':'Adjust '+(isBill?'billing entry':'receipt')+' '+(r.reference||'row '+(i+1)),onclick:e=>{
          editor.replaceChildren(financeAdjustment(order,ctx,type,r,()=>{
            editor.replaceChildren();
            e.target.focus();
          }));
          editor.querySelector('select').focus();
        }},'Adjust'):'—')))));
  return el('div',{class:'co-ledger-rows'},el('div',{class:'co-table-scroll'},table),editor);
}
function financeAdjustment(order,ctx,type,entry,onCancel) {
  const kind=type==='bills'?'billing entry':'receipt';
  const form=el('form',{class:'co-compact-form co-adjustment','aria-label':'Adjust '+kind});
  const mode=select('adjustment',[['correct','Correct this entry'],['reverse','Reverse without replacement']],'correct');
  const stamp=input('reversal-date',today(),{type:'date',required:true});
  const reason=textarea('reason','',{rows:2,required:true});
  const value=currencyInput('corrected-amount',amount(entry.cents),{min:'.01',required:true});
  const date=input('replacement-date',entry.date,{type:'date',required:true});
  const reference=shortText('replacement-reference',entry.reference??'');
  const notes=textarea('replacement-notes',entry.notes??'',{rows:2});
  const replacement=el('fieldset',{},el('legend',{},'Replacement entry'),
    el('div',{class:'co-form-grid'},field('Correct amount',value),field('Correct date',date),field('Correct reference',reference)),field('Correct notes',notes));
  const err=errLine();
  const save=submit('Save correction');
  mode.addEventListener('change',()=>{
    replacement.disabled=replacement.hidden=mode.value==='reverse';
    save.textContent=replacement.hidden?'Reverse entry':'Save correction';
  });
  form.append(el('h4',{},'Adjust '+kind+' · '+(entry.reference||dateLabel(entry.date))),
    notice('The original stays in the history. The app records an offset and, for a correction, a replacement. Nothing is sent or refunded.'),
    el('div',{class:'co-form-grid'},field('Adjustment type',mode),field('Reversal date',stamp)),
    field('Reason for adjustment',reason),replacement,err,actions(button('Cancel adjustment',onCancel,'co-quiet'),save));
  formSubmit(form,err,async()=>{
    const correct=mode.value==='correct';
    await ctx.update(draft=>{
      const index=draft.orders.findIndex(o=>o.id===order.id);
      if(index<0)throw new Error('This order no longer exists.');
      draft.orders[index]=adjustLedger(draft.orders[index],type,entry.id,{date:stamp.value,reason:reason.value,
        actor:draft.settings.actor?.trim()||'Workspace user',
        replacement:correct?{date:date.value,cents:cents(value.value),reference:reference.value.trim(),notes:notes.value.trim()}:null});
    });
    ctx.notify?.(correct?'Correction recorded. The original entry remains in the history.':'Reversal recorded. The original entry remains in the history.');
  });
  return form;
}
function financeEditor(order,ctx,type){
  const bill=type==='bills';
  const form=el('form',{class:'co-compact-form'});
  const stamp=input('date',today(),{type:'date',required:true});
  const value=currencyInput('amount','',{min:'.01',required:true});
  const ref=shortText('reference','');
  const notes=textarea('note','',{rows:2});
  const err=errLine();
  const c=el('details',{class:'co-expand'},el('summary',{},bill?'Add billing entry':'Add receipt'));
  form.append(el('div',{class:'co-form-grid'},field('Date',stamp),field('Amount',value),field('Reference',ref)),field('Notes',notes),err,
    actions(submit(bill?'Save billing entry':'Save receipt')));
  formSubmit(form,err,async()=>{
    const n=cents(value.value);
    await ctx.update(draft=>{
      const live=lookup(draft,order.id), t=orderTotals(live);
      if(!n)throw new Error('Record an amount greater than zero.');
      if(live.archived)throw new Error('Restore this record before recording financial activity.');
      if(bill&&(!['Completed','Billed'].includes(live.status)||n>t.unbilledCents))
        throw new Error('Billing must be for completed work and cannot exceed the approved unbilled amount.');
      if(!bill&&n>t.outstandingCents)throw new Error('The receipt cannot exceed the billed outstanding amount.');
      const list=live[type]??(live[type]=[]);
      list.push({id:id(),date:stamp.value,cents:n,reference:ref.value.trim(),notes:notes.value.trim()});
    });
    ctx.notify?.(bill?'Billing entry recorded.':'Receipt recorded.');
  });
  c.append(form);
  return c;
}
function attachmentThumb(a) {
  if(!/^image\/(png|jpeg|webp|gif)$/.test(a.type))return null;
  const src=a.data instanceof Blob?URL.createObjectURL(a.data):a.data;
  const img=el('img',{src,alt:'',width:44,height:44,decoding:'async'});
  if(a.data instanceof Blob) {
    const release=()=>URL.revokeObjectURL(src);
    img.addEventListener('load',release,{once:true});img.addEventListener('error',release,{once:true});
  }
  return img;
}
function actualCostPanel(order,ctx){
  const totals=realizedFinancials(order), fmt=value=>value===null?'—':money(value,ctx.data.settings.currency);
  const title=el('h3',{id:'co-actual-cost-heading',tabindex:'-1'},'Actual job cost');
  const variance=totals.varianceCents;
  const varianceText=variance===null?'—':variance===0?'On estimate':
    fmt(Math.abs(variance))+(variance>0?' over estimate':' under estimate');
  const rows=[
    ['Estimated direct cost',fmt(totals.estimatedCostCents)],
    ['Actual direct cost',totals.actualCostCents===null?'Not recorded':fmt(totals.actualCostCents)],
    ['Cost variance',varianceText],
    ['Approved value of completed work',fmt(totals.revenueCents)],
    ['Gross result',fmt(totals.grossResultCents)],
    ['Gross margin',totals.grossMarginPercent===null?'—':totals.grossMarginPercent+'%']
  ];
  const panel=el('section',{class:'co-card','aria-labelledby':'co-actual-cost-heading'},title,
    notice('Optional, internal only. Record labor, materials, equipment and other direct job costs. This does not change estimates, invoices or receipts.'),
    el('dl',{class:'co-defs'},rows.map(([label,value])=>el('div',{},el('dt',{},label),el('dd',{class:'co-wrap'},value)))),
    notice(totals.revenueCents===null?'Gross result and margin are available once the work is completed.':
      totals.revenueCents===0?'With zero approved revenue, a margin percentage cannot be calculated.':
      'Gross margin uses the approved value of completed work, not amounts invoiced or received. It excludes overhead and taxes.'));
  if(order.archived)return panel;
  const details=el('details',{class:'co-expand'},el('summary',{},totals.actualCostCents===null?'Enter actual cost':'Edit actual cost'));
  const value=totals.actualCostCents;
  const fixed=value===null?'':String(BigInt(value)/100n)+'.'+String(BigInt(value)%100n).padStart(2,'0');
  const control=input('actualCost',fixed,{type:'text',inputmode:'decimal',maxlength:24,autocomplete:'off'});
  const error=errLine(), form=el('form',{class:'co-compact-form','aria-label':'Record actual job cost'});
  form.append(field('Actual direct cost ('+ctx.data.settings.currency+')',control,
    'Use a period or comma for decimals, with no thousands separators. Leave blank to clear the entry; enter 0 for a measured zero cost.'),
    error,actions(submit('Save actual cost')));
  formSubmit(form,error,async()=>{
    const raw=control.value.trim();
    let next=null;
    if(raw){
      if(!/^\d+(?:[.,]\d{1,2})?$/.test(raw))throw new Error('Enter a nonnegative amount with at most two decimals and no thousands separators.');
      const [whole,fraction='']=raw.split(/[.,]/);
      const exact=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
      if(exact>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('This amount is outside the supported range.');
      next=Number(exact);
    }
    await ctx.update(draft=>{
      const live=lookup(draft,order.id);
      if(live.archived)throw new Error('Restore this record first.');
      if(next===null)delete live.actualCostCents;
      else live.actualCostCents=next;
    });
    ctx.notify?.(next===null?'Actual cost cleared.':'Actual cost saved.');
    document.getElementById('co-actual-cost-heading')?.focus({preventScroll:true});
  });
  details.append(form);
  panel.append(details);
  return panel;
}
function filesPanel(order,ctx){
  const errors=errLine();
  const card=el('section',{class:'co-card'},el('h3',{},'Photos & attachments'),errors);
  const files=asList(order.attachments);
  if(!files.length)card.append(notice('No files attached.'));
  if(files.length)card.append(el('ul',{class:'co-files'},files.map(a=>
    el('li',{},el('span',{class:'co-file-name co-wrap'},attachmentThumb(a),a.name),actions(button('Download',()=>{
      try {openDownload(a);}catch(e){showError(errors,e);}
    },'co-quiet'),!order.archived&&button('Remove',async()=>{
      if(!window.confirm('Remove this attachment from the local change order?'))return;
      try{
        await ctx.update(draft=>{
          const live=lookup(draft,order.id);
          live.attachments=asList(live.attachments).filter(x=>x.id!==a.id);
        });ctx.notify?.('Attachment removed.');
      }catch(e){showError(errors,e);}
    },'co-quiet'))))));
  if(!order.archived){
    const form=el('form',{class:'co-compact-form'});
    const filesControl=input('files','',{type:'file',multiple:true,required:true,accept:ATTACHMENT_ACCEPT});
    form.append(field('Choose local files',filesControl,'JPEG, PNG, WebP, GIF, PDF or plain text. Max 5 MiB each.'),actions(submit('Attach files')));
    formSubmit(form,errors,async()=>{
      const added=[];
      for(const f of filesControl.files||[])added.push(await readAttachment(f));
      if(!added.length)throw new Error('Choose at least one file.');
      await ctx.update(draft=>{
        const live=lookup(draft,order.id);
        if(live.archived)throw new Error('Restore this record first.');
        live.attachments=[...asList(live.attachments),...added];
      });
      ctx.notify?.(added.length===1?'File attached.':added.length+' files attached.');
    });
    card.append(form);
  }
  return card;
}
function detail(host,ctx,order,back){
  const project=ctx.data.projects.find(p=>p.id===order.projectId);
  const client=clientOf(ctx.data,project);
  const fmt=n=>money(n,ctx.data.settings.currency);
  const t=orderTotals(order);
  const error=errLine();
  async function duplicate(){
    const previous=ctx.filters.orderId, copyId=id();
    ctx.filters.orderId=copyId;
    try {
      await ctx.update(draft=>{
        const original=lookup(draft,order.id);
        if(draft.projects.find(x=>x.id===original.projectId)?.archived) throw new Error('Restore the project before duplicating this record.');
        const copy=structuredClone(original);
        delete copy.actualCostCents;
        draft.orders.push({...copy,id:copyId,code:nextCode(draft),title:(original.title.slice(0,193)+' (copy)'),date:today(),
          status:'Draft',approvalDueDate:null,events:[],bills:[],receipts:[],attachments:[],archived:false});
      });
      ctx.notify?.('Duplicated as a new draft. History, billing, actual cost and attachments were not copied.');
    } catch(e){ctx.filters.orderId=previous;showError(error,e);}
  }
  async function archive(){
    if(!order.archived&&!window.confirm('Archive this change order? It will be retained, but hidden from active lists and totals.'))return;
    try {
      await ctx.update(draft=>{lookup(draft,order.id).archived=!order.archived;});
      ctx.notify?.(order.archived?'Change order restored.':'Change order archived.');
    }catch(e){showError(error,e);}
  }
  const tools=actions(!order.archived&&button('Edit',()=>orderEditor(host,ctx,order,()=>detail(host,ctx,order,back))),
    button('Duplicate',duplicate),button(order.archived?'Restore':'Archive',archive,'co-quiet'),
    button('Reports',()=>ctx.navigate?.('reports')));
  const totalCards=el('div',{class:'co-metrics'},Object.keys(labels).map(k=>el('div',{class:'co-metric'},notice(labels[k]),el('strong',{},fmt(t[k])))));
  const descriptive=el('section',{class:'co-card'},el('h3',{},'Work details'),
    el('dl',{class:'co-defs'},[['Record date',dateLabel(order.date)],['Approval target',order.approvalDueDate?dateLabel(order.approvalDueDate):'Not set'],['Customer',client?.name||'—'],['Project',titleOf(project)],
      ['Description',order.description],['Reason for change',order.reason],['Internal notes',order.notes]].map(([k,v])=>el('div',{},el('dt',{},k),el('dd',{class:'co-wrap'},v||'—')))));
  const price=el('section',{class:'co-card'},el('h3',{},'Estimate breakdown'),notice(asList(order.items).length?'The audit trail records approved value independently of the estimate.':'No cost lines. This can be a zero-value change order.'),
    asList(order.items).length&&el('div',{class:'co-table-scroll'},el('table',{class:'co-table'},
      el('thead',{},el('tr',{},['Type','Line description','Qty / hours','Unit cost','Line cost'].map(k=>el('th',{scope:'col'},k)))),
      el('tbody',{},order.items.map(i=>el('tr',{},el('td',{},i.kind),el('td',{},i.description),el('td',{class:'co-num'},String(i.quantity)),el('td',{class:'co-num'},fmt(i.unitCents)),el('td',{class:'co-num'},fmt(orderTotals({items:[i]}).costCents))))))),
    el('div',{class:'co-value-row'},el('div',{},notice('Cost subtotal'),el('strong',{},fmt(t.costCents))),
      el('div',{},notice((order.pricingMode==='margin'?'Margin':'Markup')+' '+order.rate+'%'),el('strong',{},fmt(t.estimatedCents)))));
  const invoice=el('section',{class:'co-card'},el('h3',{},'Billing and receipts'),
    notice('Track external invoices and receipts manually. No payments or tax calculations take place here.'),
    order.status==='Billed'&&t.unbilledCents>0&&notice('Billing reopened by an adjustment. The original Billed milestone remains in status history.'),
    el('h4',{},'Net billed · '+fmt(t.billedCents)),financeRows(order,ctx,'bills'),
    !order.archived&&t.unbilledCents>0&&financeEditor(order,ctx,'bills'),
    el('h4',{},'Net received · '+fmt(t.receivedCents)),financeRows(order,ctx,'receipts'),
    !order.archived&&t.outstandingCents>0&&financeEditor(order,ctx,'receipts'));
  host.replaceChildren(
    button('← All change orders',back,'co-quiet'),
    el('div',{class:'co-section-head'},el('div',{},notice((order.code||order.id)+' · '+titleOf(project)),el('h2',{class:'co-wrap'},order.title),actions(badge(order.status),order.archived&&el('span',{class:'co-status'},'Archived'))),tools),
    error,totalCards,el('div',{class:'co-detail-grid'},descriptive,price,actualCostPanel(order,ctx),invoice,filesPanel(order,ctx),statusPanel(order,ctx),historyPanel(order,ctx)));
}
export function renderOrders(root,ctx) {
  const host=el('section',{class:'co-workspace','aria-label':'Change orders workspace'});
  root.replaceChildren(host);
  const {data,filters}=ctx;
  const showList=()=>{
    delete filters.orderId;
    const matched=el('p',{class:'co-muted',role:'status','aria-live':'polite'});
    const list=el('div',{class:'co-list'});
    const query=shortText('q',filters.q||'',{type:'search',placeholder:'Search title, ID, project or customer'});
    const customer=select('customerId',[['','All customers'],...data.customers.map(c=>[c.id,c.name])],filters.customerId||'');
    const project=select('projectId',[['','All projects'],...activeProjectOptions(data,filters.projectId)],filters.projectId||'');
    const state=select('status',[['','All statuses'],...statuses.map(x=>[x,x])],filters.status||'');
    const from=input('from',filters.from||'',{type:'date'});
    const to=input('to',filters.to||'',{type:'date'});
    const low=currencyInput('minCents',filters.minCents==null||filters.minCents===''?'':amount(filters.minCents));
    const high=currencyInput('maxCents',filters.maxCents==null||filters.maxCents===''?'':amount(filters.maxCents));
    const unbilled=input('unbilled','',{type:'checkbox'});
    const pending=input('pending','',{type:'checkbox'});
    const archived=input('archived','',{type:'checkbox'});
    unbilled.checked=!!filters.unbilled; pending.checked=!!filters.pending; archived.checked=!!filters.includeArchived;
    const check=(control,text)=>el('label',{class:'co-check'},control,text);
    const error=errLine();
    const form=el('form',{class:'co-card co-filters'},
      el('div',{class:'co-filter-grid'},
        field('Search',query),field('Customer',customer),field('Project',project),field('Status',state),
        field('From',from),field('Through',to),field('Min. estimate',low),field('Max. estimate',high)),
      el('div',{class:'co-filter-bottom'},
        actions(check(unbilled,'Unbilled only'),check(pending,'Awaiting approval'),check(archived,'Show archived')),
        button('Clear filters',()=>{
          for(const x of [query,customer,project,state,from,to,low,high])x.value='';
          unbilled.checked=pending.checked=archived.checked=false;
          change();query.focus();
        },'co-quiet')),
      error);
    let page=1;
    const step=25;
    function print(){
      list.replaceChildren();
      error.textContent='';
      if(filters.from && filters.to && filters.from>filters.to){matched.textContent='';error.textContent='The start date must be on or before the end date.';return;}
      if(filters.minCents!=null && filters.maxCents!=null && filters.minCents>filters.maxCents){matched.textContent='';error.textContent='The minimum estimate must not exceed the maximum.';return;}
      const orders=filterOrders(data,filters);
      const asOf=today();
      const ages=filters.pending ? new Map(orders.map(o=>[o.id,approvalSchedule(o,asOf)])):null;
      orders.sort((a,b)=>
        (ages ? compareApprovalSchedule(ages.get(a.id),ages.get(b.id)) : 0)||
        b.date.localeCompare(a.date)||String(a.code||'').localeCompare(String(b.code||'')));
      matched.textContent=orders.length===1?'1 change order':orders.length+' change orders';
      if(!orders.length){
        list.append(el('div',{class:'co-card co-empty'},el('h3',{},data.orders.length?'No matching change orders':'No change orders yet'),
          notice(data.orders.length?'Try clearing a filter or searching a different term.':'Create a record for work outside the original scope.')));
        return;
      }
      const pages=Math.max(1,Math.ceil(orders.length/step)); page=Math.min(pages,page);
      const projectById=new Map(data.projects.map(x=>[x.id,x]));
      const customerById=new Map(data.customers.map(x=>[x.id,x]));
      const fmt=n=>money(n,data.settings.currency);
      const table=el('table',{class:'co-table co-order-table'},
        el('thead',{},el('tr',{},['Change order','Project / Customer','Record date','Status','Estimated','Unbilled','Outstanding'].map(s=>el('th',{scope:'col'},s)))),
        el('tbody',{},orders.slice((page-1)*step,page*step).map(o=>{
          const p=projectById.get(o.projectId), c=customerById.get(p?.customerId), t=orderTotals(o), schedule=ages?.get(o.id), age=schedule?.age;
          return el('tr',{},
            el('td',{},button(o.title,()=>{filters.orderId=o.id;detail(host,ctx,o,showList);},'co-order-name'),el('small',{class:'co-muted'},o.code+(o.archived?' · Archived':''))),
            el('td',{},titleOf(p),el('small',{class:'co-muted'},c?.name||'')),el('td',{},dateLabel(o.date)),el('td',{},badge(o.status),
              ages && el('small',{class:'co-muted'},age===0?'Submitted today':age==null?'Submission date unavailable':age+' d waiting'),
              schedule?.due && el('small',{class:schedule.days<0?'co-overdue':'co-muted'},
                schedule.days<0?(-schedule.days)+' d overdue':schedule.days===0?'Due today':'Due '+dateLabel(schedule.due))),
            el('td',{class:'co-num'},fmt(t.estimatedCents)),el('td',{class:'co-num'},fmt(t.unbilledCents)),el('td',{class:'co-num'},fmt(t.outstandingCents)));
        })));
      list.append(el('div',{class:'co-table-scroll',tabindex:'0','aria-label':'Change order results'},table));
      if(pages>1){
        const focusResults=()=>list.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
        const previous=button('Previous',()=>{page--;print();focusResults();});previous.disabled=page===1;
        const next=button('Next',()=>{page++;print();focusResults();});next.disabled=page===pages;
        list.append(el('div',{class:'co-pagination','aria-label':'Results pages'},previous,notice('Page '+page+' of '+pages),next));
      }
    }
    function change(){
      try {
        Object.assign(filters,{q:query.value,customerId:customer.value,projectId:project.value,status:state.value,
          from:from.value,to:to.value,minCents:low.value===''?undefined:cents(low.value),maxCents:high.value===''?undefined:cents(high.value),
          unbilled:unbilled.checked,pending:pending.checked,includeArchived:archived.checked,archived:undefined});
        page=1;print();
      }catch(e){matched.textContent='';list.replaceChildren();showError(error,e);}
    }
    form.addEventListener('submit',e=>{e.preventDefault();change();});
    form.addEventListener('input',change);
    const available=data.projects.some(x=>!x.archived);
    const heading=el('div',{class:'co-section-head'},
      el('div',{},el('h2',{},'Change orders'),notice('Track extra work from request to invoice.')),
      available?button('New change order',()=>orderEditor(host,ctx,null,showList),'co-primary'):button('Create a project first',()=>ctx.navigate?.('projects'),'co-primary'));
    host.replaceChildren(heading,form,matched,list); print();
  };
  const selected=ctx.data.orders.find(o=>o.id===filters.orderId);
  if(filters.createOrder){
    delete filters.createOrder;
    if(data.projects.some(p=>!p.archived)){orderEditor(host,ctx,null,showList);return;}
  }
  if(selected)detail(host,ctx,selected,showList); else showList();
}

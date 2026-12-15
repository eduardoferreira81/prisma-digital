import {demoData,validateData,filterOrders,summarize,money,today,statuses,id,COST_KINDS,COST_CATALOG_LIMIT,approvalSchedule,compareApprovalSchedule,monthlyLedger} from './lib/domain.mjs';
import {load,save,createArchive,parseArchive,requestPersistence,toCsv,catalogToCsv,previewCatalogCsv,CATALOG_CSV_MAX_BYTES} from './lib/storage.mjs';
import {renderCustomers,renderProjects} from './lib/directory.mjs';
import {renderOrders} from './lib/orders.mjs';
import {renderReports,renderDocumentBrandSettings} from './lib/reports.mjs';

const content=document.querySelector('#content'), notice=document.querySelector('#notice'), crumb=document.querySelector('#crumb');
const nav=document.querySelector('#nav'), globalQuery=document.querySelector('#global-query');
const titles={dashboard:'Dashboard',orders:'Change orders',customers:'Customers',projects:'Projects',reports:'Reports',settings:'Settings & backup'};
const renderers={dashboard:renderDashboard,orders:renderOrders,customers:renderCustomers,projects:renderProjects,reports:renderReports,settings:renderSettings};
const filters={};
const desktopApp=location.protocol==='prisma:';
let vault=null, sandbox=null, revision=0, view='dashboard', saving=false, installPrompt=null, localInfo='Preparing offline support…';
const state=()=>sandbox??vault;

function e(tag,attrs={},...children){
  const node=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v==null||v===false)continue;
    if(k.startsWith('on'))node.addEventListener(k.slice(2),v);
    else node.setAttribute(k,v===true?'':String(v));
  }
  node.append(...children.flat(Infinity).filter(x=>x!=null&&x!==false));return node;
}
function button(label,click,klass=''){return e('button',{type:'button',class:klass,onclick:click},label);}
function notify(message,kind='info'){notice.dataset.kind=kind;notice.textContent=String(message);notice.hidden=!message;}
function navigate(next,{focus=true}={}){
  if(!Object.hasOwn(titles,next))return;
  view=next;notify('');render();
  if(focus){content.focus({preventScroll:true});window.scrollTo({top:0});}
}
async function update(mutator){
  if(saving)throw new Error('A save is already in progress. Please try again.');
  saving=true;
  const isDemo=!!sandbox;
  try {
    const draft=structuredClone(state());
    await mutator(draft);
    const checked=validateData(draft)??draft;
    if(isDemo)sandbox=checked;
    else{const nextRevision=await save(checked,revision);vault=checked;revision=nextRevision;}
    render();
    return true;
  } catch(err){
    notify(err.message??String(err),'error');
    throw err;
  } finally { saving=false; }
}
function clearFilters(){for(const key of Object.keys(filters))delete filters[key];}
function render(){
  if(!vault)return;
  crumb.textContent=titles[view];document.title=titles[view]+' · Prisma ChangeOrder';
  nav.querySelectorAll('button[data-page]').forEach(b=>b.dataset.page===view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  globalQuery.value=filters.q??'';
  const section=e('section',{'aria-label':titles[view]});
  content.replaceChildren();
  if(sandbox)content.append(e('div',{class:'banner'},e('b',{},'Demo mode. '),'Fictional workspace. Edits here are not stored with your records. ',button('Exit demo',()=>{if(saving)return;sandbox=null;clearFilters();navigate('dashboard');notify('Returned to your workspace.');})));
  content.append(section);
  try { renderers[view](section,{data:state(),isDemo:!!sandbox,filters,update,notify,navigate,notifyConflict:()=>location.reload()}); }
  catch(err){console.error(err);section.replaceChildren(e('h1',{},titles[view]),e('p',{class:'empty'},'This screen could not load. Your saved records were not changed. Try reloading or restoring a verified backup.'),button('Reload workspace',()=>location.reload()));}
}
function heading(title,desc,...actions){return e('header',{class:'page-head'},e('div',{},e('p',{class:'eyebrow'},'PRISMA CHANGEORDER'),e('h1',{},title),e('p',{class:'lead'},desc)),actions.length?e('div',{class:'actions'},actions):null);}
function selectField(label,values,key,change){
  const sel=e('select',{onchange:(ev)=>change(ev.target.value)},values.map(([value,name])=>e('option',{value},name)));
  sel.value=filters[key]??'';return e('label',{},label,sel);
}
function setFilter(key,value){
  if(value==='')delete filters[key];else filters[key]=value;
  // Controls stay accessible through DOM updates.
  const active=document.activeElement;
  const index=[...content.querySelectorAll('.filters input,.filters select')].indexOf(active);
  render();if(index>=0)content.querySelectorAll('.filters input,.filters select')[index]?.focus();
}
function drill(settings){
  const preserved=Object.fromEntries(['customerId','projectId','from','to'].filter(k=>filters[k]).map(k=>[k,filters[k]]));
  clearFilters();Object.assign(filters,preserved,settings);navigate('orders');
}
function setupCard(data){
  const activeCustomers=data.customers.some(x=>!x.archived);
  const activeProjects=data.projects.some(x=>!x.archived);
  const steps=[
    ['Add a customer','Start with the person or company authorizing the work.','customers',activeCustomers],
    ['Set up a project','Connect the job to a customer so your totals stay organized.','projects',activeProjects],
    ['Record extra work','A draft can start with just a title, project, and date.','orders',false],
  ];
  const next=!activeCustomers?0:!activeProjects?1:2;
  return e('section',{class:'panel first-run','aria-labelledby':'start-heading'},
    e('div',{},e('p',{class:'eyebrow'},'FIRST CHANGE ORDER'),e('h2',{id:'start-heading'},'Set up your first job'),
      e('p',{class:'muted'},'Nothing is sent to your customer from this workspace. You can add pricing and evidence after saving a draft.')),
    e('ol',{class:'setup-steps'},steps.map(([title,desc,dest,done],i)=>
      e('li',{'aria-current':i===next?'step':null},e('span',{class:'step-num','aria-hidden':'true'},done?'✓':String(i+1)),
        e('div',{},e('strong',{},title+(done?' · Done':'')),e('p',{},desc)),
        i===next?button(title,()=>{
          if(dest==='orders'){clearFilters();filters.createOrder=true;}
          navigate(dest,{focus:dest!=='orders'});
        },'primary'):null))));
}
function ledgerTrend(rows,currency,asOf){
  const months=monthlyLedger(rows,asOf);
  if(!months.some(x=>x.count))return null;
  const cap=Math.max(1,...months.flatMap(x=>[Math.abs(x.billedCents??0),Math.abs(x.receivedCents??0)]));
  const figure=(n,label)=>e('div',{class:'ledger-cell'},
    e('span',{class:n<0?'ledger-negative':null},money(n,currency)),
    n===null?e('small',{},'Outside display range'):e('meter',{class:label,min:0,max:cap,value:Math.abs(n),'aria-hidden':'true'}));
  return e('details',{class:'panel ledger-trend'},e('summary',{},'Monthly billing and receipts'),
    e('p',{class:'muted'},'Last six months, grouped by posting date for orders in this view. Reversals reduce the month in which they were recorded. Negative totals show net reversals; bars show magnitude.'),
    e('table',{'aria-label':'Monthly net billing and receipts'},e('thead',{},e('tr',{},['Month','Net billed','Net received'].map(v=>e('th',{scope:'col'},v)))),
      e('tbody',{},months.map(x=>e('tr',{},e('th',{scope:'row'},x.month),
          e('td',{},figure(x.billedCents,'ledger-billed')),e('td',{},figure(x.receivedCents,'ledger-received')))))));
}
function renderDashboard(root,{data}){
  const hasDemo=!!sandbox;
  root.append(heading('Dashboard','Track work outside the original scope, from first estimate to final payment.',
    !hasDemo?button('Explore sample data',()=>{if(saving)return;sandbox=demoData();clearFilters();navigate('dashboard');notify('Opened an isolated demo. Real records are unchanged.');}):null,
    button('View change orders',()=>navigate('orders'),'primary')
  ));
  if(!hasDemo&&!data.orders.length) root.append(setupCard(data));
  const scoped=Object.fromEntries(['customerId','projectId','from','to'].filter(k=>filters[k]).map(k=>[k,filters[k]]));
  const rows=filterOrders(data,scoped);
  const hasScope=Object.keys(scoped).length>0;
  const tally=hasScope?summarize(data,rows,scoped):summarize(data);
  const m=n=>money(n,data.settings.currency);
  const clients=data.customers.filter(x=>!x.archived||x.id===filters.customerId);
  const projects=data.projects.filter(x=>(!x.archived||x.id===filters.projectId)&&(!filters.customerId||x.customerId===filters.customerId));
  const date=(name,key)=>e('label',{},name,e('input',{type:'date',value:filters[key]??'',onchange:ev=>setFilter(key,ev.target.value)}));
  root.append(e('div',{class:'panel filters'},
    selectField('Customer',[['','All customers'],...clients.map(c=>[c.id,c.name])],'customerId',val=>{delete filters.projectId;setFilter('customerId',val);}),
    selectField('Project',[['','All projects'],...projects.map(p=>[p.id,p.name])],'projectId',val=>setFilter('projectId',val)),
    date('Order date from','from'),date('Order date through','to')));
  if(filters.from&&filters.to&&filters.from>filters.to)root.append(e('p',{class:'banner',role:'alert'},'The start date comes after the end date.'));
  const metrics=[
    ['Projects',tally.projectsCount,'In the selected scope'],
    ['Change orders',tally.ordersCount,'Active records'],
    ['Estimated extras',m(tally.estimatedCents),'Calculated price'],
    ['Awaiting approval',tally.pendingCount,'Submitted records'],
    ['Approved',m(tally.approvedCents),tally.approvedCount+' orders'],
    ['Completed',m(tally.completedCents),tally.completedCount+' orders'],
    ['Unbilled work',m(tally.unbilledCents),tally.unbilledCount+' completed orders'],
    ['Net billed',m(tally.billedCents),tally.billedCount+' orders'],
    ['Outstanding balance',m(tally.outstandingCents),tally.outstandingCount+' billed orders'],
    ['Payments recorded',m(tally.receivedCents),'Net receipts recorded manually'],
  ];
  const metric=([label,v,subtitle])=>e('div',{class:'metric'+(/Unbilled|Outstanding/.test(label)?' em':'')},e('span',{},label),e('strong',{},v),e('small',{},subtitle));
  root.append(e('section',{class:'cash-summary','aria-labelledby':'cash-heading'},
    e('header',{},e('h2',{id:'cash-heading'},'Billing at a glance'),
      e('p',{class:'muted'},'Unbilled work still needs an invoice. Outstanding balance has been invoiced but not yet paid.')),
    e('div',{class:'dashboard-grid'},metrics.slice(6).map(metric))),
    e('details',{class:'panel wider-metrics'},e('summary',{},'Project and approval totals'),
      e('div',{class:'dashboard-grid'},metrics.slice(0,6).map(metric))));

  const asOf=today();
  root.append(...[ledgerTrend(rows,data.settings.currency,asOf)].filter(Boolean));
  const waiting=rows.flatMap(order=>{const schedule=approvalSchedule(order,asOf);return schedule?[{order,...schedule}]:[];})
    .sort((a,b)=>compareApprovalSchedule(a,b)||a.order.date.localeCompare(b.order.date));
  const overdue=waiting.filter(x=>x.days!==null&&x.days<0).length;
  const first=waiting[0];
  const ordered=[...rows].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  root.append(e('div',{class:'dashboard-lower'},
    e('section',{class:'panel status-panel','aria-label':'Orders by status'},
      e('div',{class:'status-heading'},e('h2',{},'Orders by status'),e('span',{class:'status-total'},tally.ordersCount+' total')),
      e('p',{class:'chart-note'},'Each bar shows that status’s share of the total.'),
      e('ul',{class:'status-bars'},statuses.map(s=>e('li',{class:'bar-row','data-status':s},
        e('span',{class:'bar-label'},s),
        e('meter',{min:0,max:Math.max(1,tally.ordersCount),value:tally.statusCounts[s],'aria-hidden':'true'}),
        e('span',{class:'bar-count'},tally.statusCounts[s]))))),
    e('section',{class:'panel'},e('h2',{},'Review queue'),e('p',{class:'muted'},'Find records that still need approval or an invoice.'),
      e('div',{class:'actions'},button('Awaiting approval',()=>drill({pending:true})),button('Unbilled work',()=>drill({unbilled:true}))),
      first?e('div',{class:'approval-age-summary'},
        e('h3',{},first.due?'Next approval follow-up':'Longest waiting for approval'),
        button(first.order.code+' · '+first.order.title,()=>drill({orderId:first.order.id})),
        e('p',{class:overdue?'co-overdue':'muted'},first.due?
          (overdue?overdue+' past target. ':'')+(first.days<0?'Target passed on '+first.due:first.days===0?'Due today':'Target '+first.due):
          first.age===null?'Submission date unavailable':first.age===0?'Submitted today':first.age+' calendar '+(first.age===1?'day':'days')+' since submission')):null,
      e('h3',{},'Recent change orders'),ordered.length?e('ul',{class:'small-list'},ordered.map(o=>e('li',{},button(o.code+' · '+o.title,()=>drill({orderId:o.id}))))):e('p',{class:'muted'},'No change orders in this scope.'))
  ));
}
function download(text,filename,mime){
  const url=URL.createObjectURL(text instanceof Blob ? text : new Blob([text],{type:mime}));
  const a=e('a',{href:url,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60_000);
}
function confirmRestore(filename,items){
  return new Promise(resolve=>{
    const d=e('dialog',{'aria-labelledby':'restore-h'},e('h2',{id:'restore-h'},'Replace local workspace?'),
      e('p',{},filename+' contains '+items+' change orders. Restore replaces this browser workspace, not a merge. Export your current backup first if you need to keep it.'));
    const cancel=button('Cancel',()=>d.close('cancel'));
    d.append(e('div',{class:'actions'},cancel,button('Replace with backup',()=>d.close('ok'),'danger')));
    d.addEventListener('close',()=>{const ok=d.returnValue==='ok';d.remove();resolve(ok);},{once:true});
    document.body.append(d);d.showModal();cancel.focus();
  });
}
function renderCostCatalog(data){
  const list=[...(data.settings.costCatalog??[])].sort((a,b)=>COST_KINDS.indexOf(a.kind)-COST_KINDS.indexOf(b.kind)||a.description.localeCompare(b.description));
  const panel=e('section',{class:'panel'},e('h2',{},'Cost catalog'),
    e('p',{},'Keep frequently used materials, labor, equipment and other costs here. Adding a catalog item to an order copies it into an editable line. Later catalog changes never affect existing orders.'));
  function edit(row){
    const d=e('dialog',{'aria-labelledby':'catalog-dialog-title'},e('h2',{id:'catalog-dialog-title'},row?'Edit catalog item':'New catalog item'));
    const kind=e('select',{id:'catalog-type'},COST_KINDS.map(k=>e('option',{value:k},k)));
    kind.value=row?.kind??COST_KINDS[0];
    const desc=e('input',{id:'catalog-description',required:true,maxlength:180,value:row?.description??''});
    const amount=e('input',{id:'catalog-unit',type:'number',inputmode:'decimal',min:0,max:1000000000,step:'.01',required:true,
      value:row?(row.unitCents/100).toFixed(2):''});
    const error=e('p',{class:'co-error',role:'alert'});
    const saveItem=e('button',{type:'submit',class:'primary'},'Save catalog item');
    const form=e('form',{onsubmit:async ev=>{
      ev.preventDefault();saveItem.disabled=true;
      try {
        const description=desc.value.trim();
        if(!description)throw new Error('Enter a description.');
        const cost=Number(amount.value),unitCents=Math.round(cost*100);
        if(!amount.value || !Number.isSafeInteger(unitCents) || cost<0 || Math.abs(cost*100-unitCents)>.0001)
          throw new Error('Enter a nonnegative amount with up to two decimals.');
        const next={id:row?.id??id(),kind:kind.value,description,unitCents};
        await update(draft=>{
          const catalog=draft.settings.costCatalog??(draft.settings.costCatalog=[]);
          if(!row){ if(catalog.length>=COST_CATALOG_LIMIT)throw new Error('The catalog is full. Remove an old item to add another.'); catalog.push(next); }
          else {const i=catalog.findIndex(x=>x.id===row.id);if(i<0)throw new Error('This item no longer exists. Reopen the catalog.');catalog[i]=next;}
        });
        d.close();notify(row?'Catalog item updated.':'Catalog item added.');
        content.querySelector('[data-catalog-add]')?.focus();
      } catch(err) {error.textContent=err.message;saveItem.disabled=false;}
    }},e('div',{class:'field'},e('label',{for:kind.id},'Cost type'),kind),
      e('div',{class:'field'},e('label',{for:desc.id},'Description'),desc),
      e('div',{class:'field'},e('label',{for:amount.id},'Unit cost ('+data.settings.currency+')'),amount),
      error,e('div',{class:'actions'},saveItem,button('Cancel',()=>d.close())));
    d.append(form);
    d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();desc.focus();
  }
  function remove(row){
    const d=e('dialog',{'aria-labelledby':'catalog-remove-title'},e('h2',{id:'catalog-remove-title'},'Remove catalog item?'),
      e('p',{},'Remove “'+row.description+'” from the catalog? Lines already copied to orders are kept.'));
    const cancel=button('Cancel',()=>d.close());
    const ok=button('Remove catalog item',async()=>{
      ok.disabled=true;
      try{await update(draft=>{draft.settings.costCatalog=(draft.settings.costCatalog??[]).filter(x=>x.id!==row.id);});
        d.close();notify('Catalog item removed.');content.querySelector('[data-catalog-add]')?.focus();}
      catch{ok.disabled=false;}
    },'danger');
    d.append(e('div',{class:'actions'},cancel,ok));d.addEventListener('close',()=>d.remove(),{once:true});
    document.body.append(d);d.showModal();cancel.focus();
  }
  function importCatalog(){
    const d=e('dialog',{'aria-labelledby':'catalog-import-title'},
      e('h2',{id:'catalog-import-title'},'Import cost catalog CSV'),
      e('p',{},'Start with the template. Use this workspace currency ('+data.settings.currency+'). Imports add new items only; existing and copied order lines are never replaced.'));
    const file=e('input',{type:'file',accept:'.csv,text/csv',id:'catalog-csv-file'});
    const feedback=e('p',{role:'status','aria-live':'polite'});
    const error=e('p',{class:'co-error',role:'alert'});
    const preview=e('ul',{class:'cost-catalog-list','aria-label':'New items preview'});
    let selection=0;
    let text=null;
    const apply=button('Add previewed items',async()=>{
      if(text==null)return;apply.disabled=true;
      try {
        let count=0;
        await update(draft=>{
          const {added}=previewCatalogCsv(text,draft.settings);
          const catalog=draft.settings.costCatalog??(draft.settings.costCatalog=[]);
          catalog.push(...added.map(item=>({...item,id:id()})));
          count=added.length;
        });
        d.close();
        notify(count?count+' catalog item(s) added.':'No new catalog items needed.');
        content.querySelector('[data-catalog-add]')?.focus();
      } catch(err){error.textContent=err.message;feedback.textContent='Nothing was imported.';text=null;}
    },'primary');
    apply.disabled=true;
    file.addEventListener('change',async()=>{
      const token=++selection;
      apply.disabled=true;preview.replaceChildren();feedback.textContent='';error.textContent='';text=null;
      const selected=file.files[0];if(!selected)return;
      try {
        if(selected.size>CATALOG_CSV_MAX_BYTES)throw new Error('Choose a UTF-8 catalog CSV up to 256 KiB.');
        const source=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
        if(token!==selection||!d.open)return;
        const {added,skipped}=previewCatalogCsv(source,state().settings);
        feedback.textContent=added.length+' new · '+skipped+' already present or repeated. Nothing saved yet.'+
          (added.length>20?' Showing the first 20 new items.':'');
        preview.append(...added.slice(0,20).map(row=>e('li',{},e('div',{},e('strong',{},row.description),e('small',{},row.kind+' · '+money(row.unitCents,data.settings.currency))))));
        text=source;apply.disabled=!added.length;
      } catch(err){if(token===selection&&d.open)error.textContent=err.message;}
    });
    const cancel=button('Cancel',()=>d.close());
    d.append(e('div',{class:'field'},e('label',{for:file.id},'Catalog CSV file'),file),feedback,error,preview,e('div',{class:'actions'},cancel,apply));
    d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();file.focus();
  }
  const exportCatalog=(template)=>download(catalogToCsv(state().settings,{template}),
    template?'prisma-cost-catalog-template.csv':'prisma-cost-catalog-'+today()+'.csv','text/csv;charset=utf-8');
  const add=button('New catalog item',()=>edit(null),'primary');add.dataset.catalogAdd='';
  add.disabled=list.length>=COST_CATALOG_LIMIT;
  const exportButton=button('Export catalog CSV',()=>exportCatalog(false));
  exportButton.disabled=!list.length;
  panel.append(e('div',{class:'actions'},add,button('Import catalog CSV',importCatalog),exportButton,
    button('Download CSV template',()=>exportCatalog(true))));
  if(add.disabled)panel.append(e('p',{class:'muted'},'Catalog is full (250 items).'));
  if(!list.length)panel.append(e('p',{class:'muted'},'No catalog items yet. You can always enter costs directly in an order.'));
  else panel.append(e('ul',{class:'cost-catalog-list','aria-label':'Saved catalog items'},list.map(row=>{
    const editButton=button('Edit',()=>edit(row)),removeButton=button('Remove',()=>remove(row));
    editButton.setAttribute('aria-label','Edit '+row.description);removeButton.setAttribute('aria-label','Remove '+row.description);
    return e('li',{},e('div',{},e('strong',{},row.description),e('small',{},row.kind+' · '+money(row.unitCents,data.settings.currency))),
      e('div',{class:'actions'},editButton,removeButton));
  })));
  return panel;
}
function renderSettings(root,{data}){
  const appearance=window.changeOrderAppearance;
  const theme=e('select',{id:'appearance-theme',onchange:event=>{
    if(!appearance.set(event.target.value))notify('Theme changed for this session; this profile refused to save the preference.','error');
  }},['system','light','dark'].map(mode=>e('option',{value:mode},{system:'System',light:'Light',dark:'Dark'}[mode])));
  theme.value=appearance.mode;
  const last=data.settings.lastBackupAt;
  const age=last?Date.now()-Date.parse(last):Infinity;
  root.append(heading('Settings & backup','Manage your local workspace and keep a separate copy of your records.'));
  if(!sandbox&&age>7*864e5)root.append(e('div',{class:'banner'},e('b',{},'Backup reminder. '),'Keep a current export somewhere separate from this browser. Local data can be removed when a profile is reset or site data is cleared.'));
  const name=e('input',{id:'actor',type:'text',maxlength:100,value:data.settings.actor??'',placeholder:'Name shown in order history'});
  const currency=e('select',{id:'currency',disabled:data.orders.length>0||data.projects.some(x=>Number.isInteger(x.budgetCents)||Number.isInteger(x.contractRevenueCents))||Boolean(data.settings.costCatalog?.length)},['USD','CAD','GBP','EUR','AUD','NZD','BRL'].map(c=>e('option',{value:c},c)));currency.value=data.settings.currency;
  const form=e('form',{onsubmit:async ev=>{
    ev.preventDefault();
    try{await update(d=>{d.settings.actor=name.value.trim();d.settings.currency=currency.value;});notify('Settings saved.');}catch{}
  }},e('div',{class:'field'},e('label',{for:'actor'},'Recorded by'),name),
  e('div',{class:'field'},e('label',{for:'currency'},'Workspace currency'),currency,e('small',{},'One two-decimal currency per workspace. Currency is locked once monetary records exist; amounts are never converted.')),
  e('button',{type:'submit',class:'primary'},'Save settings'));
  const backupButton=button('Download verified backup',async()=>{
    backupButton.disabled=true;
    try{
      const date=new Date().toISOString(),snapshot=structuredClone(state());
      snapshot.settings.lastBackupAt=date;
      const archive=await createArchive(snapshot);
      download(archive,'prisma-changeorder-backup-'+today()+'.pcobak','application/octet-stream');
      if(!sandbox)await update(d=>{d.settings.lastBackupAt=date;});
      notify('Backup download started. Keep the file somewhere separate.');
    }catch(err){notify(err.message,'error');}finally{backupButton.disabled=false;}
  });
  const csv=button('Export order ledger CSV',()=>{
    try{download(toCsv(state()),'prisma-changeorder-ledger-'+today()+'.csv','text/csv;charset=utf-8');notify('CSV export started. Use a full backup to restore this workspace.');}catch(err){notify(err.message,'error');}
  });
  const file=e('input',{id:'restore-file',type:'file',accept:'.pcobak,.json,application/json',disabled:!!sandbox});
  const restoreBtn=button('Verify and restore',async()=>{
    const f=file.files[0];if(!f)return notify('Choose a ChangeOrder backup file first.','error');
    restoreBtn.disabled=true;
    try{
      const expectedRevision=revision;
      const newData=await parseArchive(f);
      if(!await confirmRestore(f.name,newData.orders.length))return;
      if(saving)throw new Error('A save is already in progress.');
      if(revision!==expectedRevision||sandbox)throw new Error('The workspace changed during verification. Restore again to review the latest workspace.');
      saving=true;
      try{const rv=await save(newData,expectedRevision);vault=newData;revision=rv;clearFilters();render();notify('Backup restored and saved.');}
      finally{saving=false;}
    }catch(err){notify(err.message,'error');}finally{restoreBtn.disabled=false;}
  });
  restoreBtn.disabled=!!sandbox;
  const install=button('Install ChangeOrder',async()=>{
    if(!installPrompt)return;
    try{await installPrompt.prompt();const choice=await installPrompt.userChoice;notify(choice.outcome==='accepted'?'Installation requested.':'Installation dismissed.');}catch(err){notify(err.message,'error');}
    installPrompt=null;render();
  },'primary');
  root.append(e('div',{class:'settings-grid'},
    e('section',{class:'panel'},e('h2',{},'Appearance'),e('div',{class:'field'},e('label',{for:'appearance-theme'},'Color theme'),theme,e('small',{},'System follows this device. Your choice stays in this profile. Printed and PDF documents remain paper-friendly.'))),
    e('section',{class:'panel'},e('h2',{},'Workspace'),form),
    renderDocumentBrandSettings(data,async next=>{
      await update(d=>{if(next)d.settings.documentBrand=next;else delete d.settings.documentBrand;});
      notify('Report branding saved.');
    },notify),
    e('section',{class:'panel'},e('h2',{},'Backup and export'),e('p',{},'A full backup (.pcobak) keeps customers, projects, histories, billing and attachments. Existing JSON backups can still be restored. Backups are verified but not encrypted. CSV is for reviewing order totals.'),
      e('p',{},last?'Last backup requested: '+new Date(last).toLocaleString():'No backup has been requested in this workspace.'),e('div',{class:'actions'},backupButton,csv),
      e('div',{class:'field'},e('label',{for:'restore-file'},'Backup file'),file),restoreBtn),
    e('section',{class:'panel'},e('h2',{},'Storage protection'),e('p',{},desktopApp?'Records are stored in this Windows user account. Keep periodic backups in a separate location.':'Ask your browser to retain local site data. It may decline; periodic backups are still needed.'),
      desktopApp?null:button('Request persistent storage',async()=>{try{notify(await requestPersistence()?'Persistent storage was granted by this browser.':'Persistent storage was not granted. Keep current backups.');}catch(err){notify(err.message,'error');}})),
    e('section',{class:'panel'},e('h2',{},'Install & offline'),e('p',{id:'offline-status'},localInfo),installPrompt?install:null,
      e('p',{},desktopApp?'Open Prisma ChangeOrder from Start. The desktop app has a separate workspace; use a verified full backup to move records from a browser.':'Open this app from HTTPS or its loopback launcher. In supported desktop browsers, use the install icon or browser menu. Keep the same address and browser profile for access to your local data.'),
      button('Reload workspace',()=>location.reload())),
    renderCostCatalog(data)
  ));
}
nav.addEventListener('click',ev=>{const b=ev.target.closest('[data-page]');if(b)navigate(b.dataset.page);});
document.querySelector('#global-search').addEventListener('submit',ev=>{ev.preventDefault();clearFilters();const q=globalQuery.value.trim();if(q)filters.q=q;navigate('orders');});
window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installPrompt=ev;if(view==='settings')render();});
window.addEventListener('appinstalled',()=>{installPrompt=null;notify('ChangeOrder installed.');if(view==='settings')render();});
async function offlineSetup(){
  if(desktopApp){localInfo='Desktop app: files are available offline.';const target=document.querySelector('#offline-status');if(target)target.textContent=localInfo;return;}
  if(!('serviceWorker'in navigator)||!window.isSecureContext){localInfo='Offline installation is unavailable at this address. Use HTTPS or the local launcher.';return;}
  try{
    const reg=await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    localInfo='Offline files are ready on this device.';
    if(reg.waiting)localInfo+=' An update is ready. Close all ChangeOrder windows and reopen.';
    reg.addEventListener('updatefound',()=>{
      const worker=reg.installing;
      worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller&&reg.waiting){
        localInfo='An update is ready. Export a backup, close all ChangeOrder windows, then reopen.';
        if(view==='settings')document.querySelector('#offline-status').textContent=localInfo;
      }});
    });
  }catch{localInfo='The offline copy could not be prepared. Reopen while connected or use the local launcher.';}
  const target=document.querySelector('#offline-status');if(target)target.textContent=localInfo;
}
async function start(){
  try{
    if(window.location.protocol==='file:')throw new Error('Do not open this HTML file directly. Start the loopback launcher or use an HTTPS installation.');
    ({data:vault,revision}=await load());render();void offlineSetup();
  }catch(error){
    content.replaceChildren(e('h1',{},'Workspace unavailable'),e('p',{class:'banner',role:'alert'},error.message),
      e('p',{},'Your data was not overwritten. Use a regular browser profile and the same trusted address, then reload.'),button('Reload',()=>location.reload()));
  }
}
void start();

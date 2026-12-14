import {money,id,orderTotals,projectContractImpact} from './domain.mjs';

const PROJECT_STATES = ['Planning','Active','On Hold','Completed','Cancelled'];
const views = {
  customers: {singular:'Customer',title:'Customers',subtitle:'Keep contacts and the history of their extra work in one place.',collection:'customers'},
  projects: {singular:'Project',title:'Projects',subtitle:'Organize job sites and see the change orders attached to each project.',collection:'projects'}
};
const prefs = Object.fromEntries(Object.keys(views).map(key=>[key,{query:'',archived:false}]));
const dateText = value => value ? new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')) : 'Not set';
const customerName = (data,customerId) => data.customers.find(c=>c.id===customerId)?.name || 'Unknown customer';
const initial = name => name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]?.toUpperCase()).join('') || '–';
const clearFilters = (ctx,scoped) => {
  for (const key of ['q','status','from','to','customerId','projectId']) ctx.filters[key] = '';
  for (const key of ['minCents','maxCents']) delete ctx.filters[key];
  for (const key of ['unbilled','pending']) ctx.filters[key] = false;
  Object.assign(ctx.filters,scoped);
  ctx.navigate('orders');
};

function el(tag, cls, value) {
  const node = document.createElement(tag);
  if (cls) node.className=cls;
  if (value!==undefined && value!==null) node.textContent=String(value);
  return node;
}
function btn(label, click, cls='') {
  const b=el('button',cls,label);
  b.type='button';
  b.addEventListener('click',click);
  return b;
}
let fieldSerial=0;
function labeled(title,control,{hint,wide}={}) {
  const row=el('div',wide?'dir-field dir-field-wide':'dir-field');
  const label=el('label','',title);
  control.id='directory-field-'+(++fieldSerial);
  label.htmlFor=control.id;
  row.append(label,control);
  if(hint) {
    const note=el('small','dir-muted',hint);
    note.id=control.id+'-hint';
    control.setAttribute('aria-describedby',note.id);
    row.append(note);
  }
  return row;
}
function input(name,value,type='text',options={}) {
  const node=el('input');
  node.name=name;
  node.type=type;
  node.value=value??'';
  if(options.required) node.required=true;
  if(options.maxLength) node.maxLength=options.maxLength;
  if(options.autoComplete) node.autocomplete=options.autoComplete;
  if(options.inputMode) node.inputMode=options.inputMode;
  return node;
}
function textarea(name,value) {
  const node=el('textarea');
  node.name=name;
  node.value=value??'';
  node.rows=3;
  node.maxLength=2000;
  return node;
}
function select(name,value,options,required=false) {
  const node=el('select');
  node.name=name;
  node.required=required;
  for(const [val,label] of options) {
    const o=el('option','',label);
    o.value=val;
    node.append(o);
  }
  node.value=value;
  return node;
}

function dialog(title,description) {
  const node=el('dialog','dir-modal');
  const inner=el('section','dir-modal-inner');
  const head=el('header','dir-modal-head');
  const heading=el('h2','',title);
  heading.id='directory-modal-title';
  node.setAttribute('aria-labelledby',heading.id);
  head.append(heading,btn('Close',()=>node.close(),'dir-subtle'));
  inner.append(head);
  if(description) inner.append(el('p','dir-muted dir-modal-intro',description));
  node.append(inner);
  document.body.append(node);
  node.addEventListener('close',()=>node.remove(),{once:true});
  return {node,inner};
}

function formFor(kind,data,existing) {
  const current=existing||{};
  const form=el('form','dir-form');
  const fieldBox=el('div','dir-field-box');
  const field=(label,name,type,maxLength,required=false,autoComplete)=>labeled(label,input(name,current[name],type,{maxLength,required,autoComplete}));
  if(kind==='customers'){
    fieldBox.append(
      field('Full name *','name','text',150,true,'name'),
      field('Company','company','text',150,false,'organization'),
      field('Email','email','email',200,false,'email'),
      field('Phone','phone','tel',70,false,'tel'),
      labeled('Address',textarea('address',current.address),{wide:true}),
      labeled('Notes',textarea('notes',current.notes),{wide:true})
    );
  }else{
    const available=data.customers.filter(c=>!c.archived||c.id===current.customerId)
      .sort((a,b)=>a.name.localeCompare(b.name));
    fieldBox.append(
      field('Project name *','name','text',150,true),
      labeled('Customer *',select('customerId',current.customerId||'',[['','Select a customer'],...available.map(c=>[c.id,c.name+(c.archived?' (archived)':'')])],true)),
      field('Start date','startDate','date'),
      field('Expected completion','endDate','date'),
      labeled('Status',select('status',current.status||'Planning',Array.from(new Set([...PROJECT_STATES,current.status].filter(Boolean))).map(s=>[s,s]))),
      labeled('Original budget ('+data.settings.currency+')',input('budget',current.budgetCents==null?'':(current.budgetCents/100).toFixed(2)),{hint:'Optional. Enter digits with up to two decimals, e.g. 1250.00.'}),
      labeled('Original contract value ('+data.settings.currency+')',input('contractRevenue',centsForField(current.contractRevenueCents),'text',{inputMode:'decimal',maxLength:17}),
        {hint:'Optional. Enter the original amount agreed with your customer, not your internal cost budget. Use a decimal point.'}),
      labeled('Site address',textarea('address',current.address),{wide:true}),
      labeled('Description',textarea('description',current.description),{wide:true}),
      labeled('Notes',textarea('notes',current.notes),{wide:true})
    );
    form.addEventListener('input',()=>{
      const {startDate,endDate}=form.elements;
      endDate.setCustomValidity(startDate.value&&endDate.value&&endDate.value<startDate.value?'Expected completion cannot be before the start date.':'');
    });
  }
  form.append(fieldBox);
  return form;
}
function centsForField(cents) {
  if(cents==null) return '';
  const n=BigInt(cents);
  return (n/100n).toString()+'.'+(n%100n).toString().padStart(2,'0');
}
function parseContractAmount(value) {
  if(!value) return null;
  if(!/^\d{1,14}(?:\.\d{1,2})?$/.test(value))
    throw new Error('Original contract value: enter digits with up to two decimal places, e.g. 1250.00.');
  const [whole,frac='']=value.split('.');
  const minor=BigInt(whole)*100n+BigInt(frac.padEnd(2,'0'));
  if(minor>BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Original contract value: amount is too large.');
  return Number(minor);
}
function recordFrom(kind,form,existing) {
  const f=Object.fromEntries(new FormData(form));
  for(const key of Object.keys(f)) f[key]=String(f[key]).trim();
  if(!f.name) throw new Error('Enter a name before saving.');
  if(kind==='projects'){
    if(!f.customerId) throw new Error('Select a customer before saving.');
    if(f.startDate&&f.endDate&&f.endDate < f.startDate) throw new Error('Expected completion cannot be before the start date.');
    const v=f.budget;
    if(v && !/^\d{1,11}(?:\.\d{1,2})?$/.test(v)) throw new Error('Use an amount with up to two decimal places, e.g. 1250.00.');
    const [whole='0',frac='']=v.split('.');
    f.budgetCents=v ? Number(whole)*100+Number(frac.padEnd(2,'0')) : null;
    delete f.budget;
    f.contractRevenueCents=parseContractAmount(f.contractRevenue);
    delete f.contractRevenue;
  }
  return {...existing,id:existing?.id||id(),archived:existing?.archived||false,...f};
}

function editDialog(ctx,kind,existing) {
  const {singular,collection}=views[kind];
  const {node,inner}=dialog((existing?'Edit ':'New ')+singular.toLowerCase(), 'Fields marked * are required.');
  const form=formFor(kind,ctx.data,existing);
  const error=el('p','dir-error');
  error.setAttribute('role','alert');
  const actions=el('div','dir-modal-actions');
  actions.append(btn('Cancel',()=>node.close()));
  const save=el('button','dir-primary',existing?'Save changes':'Create '+singular.toLowerCase());
  save.type='submit';
  actions.append(save);
  form.append(error,actions);
  inner.append(form);
  form.addEventListener('submit', async event=>{
    event.preventDefault();
    if(save.disabled) return;
    error.textContent='';
    try {
      const record=recordFrom(kind,form,existing);
      save.disabled=true;
      await ctx.update(data=>{
        const list=data[collection];
        if(existing) {
          const index=list.findIndex(r=>r.id===existing.id);
          if(index<0) throw new Error('Record not found. Close and reopen the editor.');
          list[index]=record;
        } else list.push(record);
      });
      node.close();
    }catch(e){
      error.textContent=e?.message||'Unable to save this record.';
    }finally { save.disabled=false; }
  });
  node.showModal();
  form.elements.name.focus();
}
function archiveDialog(ctx,kind,record) {
  const verb=record.archived?'Restore':'Archive';
  const hint=record.archived?'The record returns to your active list. Its links and change order history stay intact.':'This hides the record from the active list. Its links and change order history stay intact, and you can restore it later.';
  const {node,inner}=dialog(verb+' '+views[kind].singular.toLowerCase(),hint);
  inner.append(el('p','dir-record-title',record.name));
  const error=el('p','dir-error');
  error.setAttribute('role','alert');
  const actions=el('div','dir-modal-actions');
  const confirm=btn(verb,async()=>{
    if(confirm.disabled) return;
    error.textContent='';
    confirm.disabled=true;
    try {
      await ctx.update(data=>{
        const item=data[kind].find(r=>r.id===record.id);
        if(!item) throw new Error('This record is not available.');
        item.archived=!record.archived;
      });
      node.close();
    }catch(e){error.textContent=e?.message||'Could not save this change.';}
    finally{confirm.disabled=false;}
  },record.archived?'dir-primary':'dir-warn');
  actions.append(btn('Cancel',()=>node.close()),confirm);
  inner.append(error,actions);
  node.showModal();
}
function detail(ctx,kind,record,projects,orders) {
  const {node,inner}=dialog(record.name,kind==='projects'?'Project history and linked change orders.':'Contact details and linked project history.');
  const pairs=kind==='projects'
    ? [['Customer',customerName(ctx.data,record.customerId)],['Status',record.status],['Site address',record.address],['Start date',dateText(record.startDate)],['Expected completion',dateText(record.endDate)],['Original budget',record.budgetCents==null?'Not set':money(record.budgetCents,ctx.data.settings.currency)],['Description',record.description],['Notes',record.notes]]
    : [['Company',record.company],['Email',record.email],['Phone',record.phone],['Address',record.address],['Notes',record.notes]];
  const dl=el('dl','dir-details');
  for(const [key,val] of pairs) {
    const item=el('div');
    item.append(el('dt','dir-muted',key),el('dd','',val||'—'));
    dl.append(item);
  }
  inner.append(dl);
  if(kind==='projects'){
    const impact=projectContractImpact(record,orders);
    if(impact){
      const format=cents=>money(cents,ctx.data.settings.currency);
      const block=el('section','dir-contract');
      block.append(el('h3','','Approved extras and contract value'));
      const values=el('dl','dir-details');
      for(const [label,value] of [
        ['Original contract value',format(impact.originalCents)],
        ['Approved extras',format(impact.approvedExtrasCents)+(impact.increasePercent===null?'':' (+'+impact.increasePercent+')')],
        ['Contract value with approved extras',format(impact.adjustedCents)],
      ]){
        const item=el('div');
        item.append(el('dt','dir-muted',label),el('dd','',value));
        values.append(item);
      }
      block.append(values,el('p','dir-muted','Includes approved, in-progress, completed and billed extras. Excludes drafts, pending, cancelled and archived records. This is a tracking figure, not an updated signed contract.'));
      inner.append(block);
    }
  }
  if(kind==='customers'){
    const projectList=el('ul','dir-history');
    inner.append(el('h3','',`Projects (${projects.length})`));
    if(!projects.length) inner.append(el('p','dir-muted','No projects linked yet.'));
    for(const pr of projects.slice(0,20)){
      const li=el('li');
      li.append(el('strong','',pr.name),el('span','dir-muted',pr.archived?'Archived':pr.status||'Planning'));
      projectList.append(li);
    }
    if(projects.length>20) inner.append(el('p','dir-muted','Showing up to 20 linked projects.'));
    if(projects.length) inner.append(projectList);
  }
  inner.append(el('h3','',`Change orders (${orders.length})`));
  if(!orders.length) inner.append(el('p','dir-muted','No change orders linked yet.'));
  const histories=el('ul','dir-history');
  for(const ord of [...orders].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,12)){
    const li=el('li');
    li.append(el('strong','',`${ord.code||'Change order'} · ${ord.title}`),
      el('span','dir-muted',`${ord.archived?'Archived · ':''}${ord.status} · ${money(orderTotals(ord).estimatedCents,ctx.data.settings.currency)}`));
    histories.append(li);
  }
  if(orders.length) inner.append(histories);
  if(orders.length>12) inner.append(el('p','dir-muted','Showing the 12 most recent change orders.'));
  const actions=el('div','dir-modal-actions');
  actions.append(btn('Close',()=>node.close()));
  if(orders.length) actions.append(btn('Open change orders',()=>{
    node.close();
    clearFilters(ctx,kind==='projects'?{projectId:record.id}:{customerId:record.id});
  },'dir-primary'));
  inner.append(actions);
  node.showModal();
}

function renderDirectory(root,ctx,kind) {
  const def=views[kind], pref=prefs[kind], data=ctx.data;
  root.replaceChildren();
  const panel=el('section','dir-panel');
  panel.setAttribute('aria-label',def.title);
  const head=el('header','dir-head');
  const intro=el('div');
  intro.append(el('h1','',def.title),el('p','dir-muted',def.subtitle));
  const add=btn('New '+def.singular.toLowerCase(),()=>editDialog(ctx,kind),'dir-primary');
  const noCustomers=kind==='projects'&&!data.customers.some(c=>!c.archived);
  if(noCustomers) add.disabled=true;
  head.append(intro,add);
  panel.append(head);
  if(noCustomers){
    const note=el('div','dir-note');
    note.append(el('p','','A project needs an active customer. Add or restore a customer to create a project.'),
      btn('Go to customers',()=>ctx.navigate('customers')));
    panel.append(note);
  }
  const controls=el('div','dir-controls');
  const search=input('search',pref.query,'search');
  search.placeholder=kind==='projects'?'Name, site, status or customer':'Name, company, email or phone';
  const archive=el('input');
  archive.type='checkbox';
  archive.checked=pref.archived;
  const archiveLabel=el('label','dir-checkbox');
  archiveLabel.append(archive,el('span','','Show archived'));
  controls.append(labeled('Search '+def.title.toLowerCase(),search),archiveLabel);
  panel.append(controls);
  const count=el('p','dir-muted dir-count');
  count.setAttribute('role','status');
  count.setAttribute('aria-live','polite');
  const list=el('ul','dir-list');
  panel.append(count,list);
  const projectsByCustomer=new Map(), ordersByProject=new Map();
  for(const p of data.projects){
    if(!projectsByCustomer.has(p.customerId)) projectsByCustomer.set(p.customerId,[]);
    projectsByCustomer.get(p.customerId).push(p);
  }
  for(const o of data.orders){
    if(!ordersByProject.has(o.projectId)) ordersByProject.set(o.projectId,[]);
    ordersByProject.get(o.projectId).push(o);
  }
  const inputRows=[...data[kind]].sort((a,b)=>a.name.localeCompare(b.name));
  const PAGE_SIZE=25;
  let page=0;
  const paging=el('nav','dir-pages');
  paging.setAttribute('aria-label','Result pages');
  panel.append(paging);
  const draw=()=>{
    list.replaceChildren();
    paging.replaceChildren();
    const query=pref.query.trim().toLocaleLowerCase('en-US');
    const matched=inputRows.filter(r=>{
      if(r.archived&&!pref.archived) return false;
      const keys=kind==='projects'
        ? [r.name,r.address,r.description,r.status,customerName(data,r.customerId)]
        : [r.name,r.company,r.email,r.phone,r.address];
      return !query || keys.some(key=>String(key??'').toLocaleLowerCase('en-US').includes(query));
    });
    page=Math.min(page,Math.max(0,Math.ceil(matched.length/PAGE_SIZE)-1));
    const start=page*PAGE_SIZE;
    count.textContent=matched.length>PAGE_SIZE?`${start+1}–${Math.min(start+PAGE_SIZE,matched.length)} of ${matched.length} ${def.title.toLowerCase()}`:
      `${matched.length} ${(matched.length===1?def.singular:def.title).toLowerCase()}`;
    if(!matched.length){
      const empty=el('li','dir-empty');
      empty.append(el('strong','',query?'No matching results':`No ${def.title.toLowerCase()} to show`),
        el('span','dir-muted',query?'Try a shorter search or include archived records.':`Add a ${def.singular.toLowerCase()} or include archived records to see them here.`));
      list.append(empty);
      return;
    }
    for(const r of matched.slice(start,start+PAGE_SIZE)){
      const li=el('li','dir-row');
      const badge=el('div','dir-avatar',kind==='projects'?'P':initial(r.name));
      badge.setAttribute('aria-hidden','true');
      const item=el('div','dir-row-main');
      const heading=el('div','dir-row-heading');
      heading.append(el('strong','',r.name));
      if(r.archived) heading.append(el('small','dir-tag','Archived'));
      else if(kind==='projects') heading.append(el('small','dir-tag',r.status||'Planning'));
      const projects=kind==='projects'?[r]:(projectsByCustomer.get(r.id)||[]);
      const orders=projects.flatMap(p=>ordersByProject.get(p.id)||[]);
      const meta=kind==='projects'
        ? [customerName(data,r.customerId),r.address]
        : [r.company,r.email||r.phone];
      item.append(heading,el('p','dir-muted',meta.filter(Boolean).join(' · ')||
        (kind==='projects'?'No site address provided':'No additional contact information')));
      const rel=kind==='customers'?`${projects.length} ${projects.length===1?'project':'projects'} · `:'';
      item.append(el('p','dir-muted dir-rel',rel+`${orders.length} ${orders.length===1?'change order':'change orders'}`));
      const buttons=el('div','dir-row-actions');
      for(const [label,run] of [
        ['View',()=>detail(ctx,kind,r,projects,orders)],
        ['Edit',()=>editDialog(ctx,kind,r)],
        [r.archived?'Restore':'Archive',()=>archiveDialog(ctx,kind,r)]
      ]){
        const action=btn(label,run);
        action.setAttribute('aria-label',label+' '+r.name);
        buttons.append(action);
      }
      li.append(badge,item,buttons);
      list.append(li);
    }
    if(matched.length>PAGE_SIZE){
      const prev=btn('Previous',()=>{page--;draw();count.tabIndex=-1;count.focus();});
      const next=btn('Next',()=>{page++;draw();count.tabIndex=-1;count.focus();});
      prev.disabled=page===0;next.disabled=start+PAGE_SIZE>=matched.length;
      paging.append(prev,next);
    }
  };
  search.addEventListener('input',()=>{pref.query=search.value;page=0;draw();});
  archive.addEventListener('change',()=>{pref.archived=archive.checked;page=0;draw();});
  root.append(panel);
  draw();
}

export const renderCustomers=(root,ctx)=>renderDirectory(root,ctx,'customers');
export const renderProjects=(root,ctx)=>renderDirectory(root,ctx,'projects');

import {filterOrders, money, orderTotals, DOCUMENT_BRAND_FIELDS, DOCUMENT_LOGO_MAX} from './domain.mjs';

const TITLES = Object.freeze({
  order: 'Change Order Report', project: 'Project Summary', approved: 'Approved Extras',
  unbilled: 'Unbilled Services', finance: 'Financial Summary', customer: 'Customer History',
});
const TERMS = [
  ['estimatedCents', 'Estimated'], ['approvedCents', 'Approved'], ['completedCents', 'Completed'],
  ['billedCents', 'Billed'], ['unbilledCents', 'Completed, not billed'], ['outstandingCents', 'Billed, not received'],
];
const rowKeys = ['estimatedCents', 'approvedCents', 'completedCents', 'billedCents', 'unbilledCents', 'outstandingCents'];
const date = value => {
  const day = typeof value === 'string' ? value.slice(0, 10) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '—';
  const d = new Date(day + 'T00:00:00Z');
  return Number.isNaN(+d) ? '—' : new Intl.DateTimeFormat('en-US',
    {dateStyle:'medium',timeZone:'UTC'}).format(d);
};
const compact = (...parts) => parts.filter(x => x !== undefined && x !== null && x !== '').join(' · ');
const E = (tag, cls, content) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (content !== undefined) el.textContent = String(content);
  return el;
};
const photoTypes = new Set(['image/png','image/jpeg','image/webp']);
const photoKey = (o,a) => JSON.stringify([o.id,a.id]);
const fileLabel = a => a.name || 'Job photograph';
function imageSource(a) {
  if (a.data instanceof Blob) {
    const src=URL.createObjectURL(a.data);
    return [src,()=>URL.revokeObjectURL(src)];
  }
  const prefix='data:'+a.type+';base64,';
  if (typeof a.data !== 'string') return [null,null];
  if (a.data.startsWith(prefix)) return [a.data,null];
  return /^[A-Za-z0-9+/]+={0,2}$/.test(a.data) ? [prefix+a.data,null] : [null,null];
}
function documentBrand(data) {
  return data.settings?.documentBrand ?? {};
}
const brandFieldLabels={name:'Company name',email:'Business email',phone:'Business phone',website:'Business website',address:'Business address'};
async function formatBuyerLogo(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 5*1024*1024)
    throw new Error('Choose a PNG, JPEG or WebP logo up to 5 MiB.');
  let bitmap;
  try {
    bitmap=await createImageBitmap(file);
    const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
    const canvas=E('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    let ctx=canvas.getContext('2d');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    let png=canvas.toDataURL('image/png');
    if(png.length>DOCUMENT_LOGO_MAX) {
      canvas.width=Math.max(1,Math.floor(canvas.width/2));canvas.height=Math.max(1,Math.floor(canvas.height/2));
      ctx=canvas.getContext('2d');
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      png=canvas.toDataURL('image/png');
    }
    if (png.length>DOCUMENT_LOGO_MAX || !png.startsWith('data:image/png;base64,iVBORw0KGgo'))
      throw new Error();
    return png;
  } catch { throw new Error('This logo could not be read. Try another PNG, JPEG or WebP file.'); }
  finally {bitmap?.close();}
}

export function renderDocumentBrandSettings(data, onSave, notify) {
  const panel=E('section','panel');
  const current=documentBrand(data);
  panel.append(E('h2','','Report branding'),E('p','','Add your business details to printed reports and PDFs. They do not change the Prisma ChangeOrder interface.'));
  const fields={};
  const form=E('form');
  for (const [key,caption] of Object.entries(brandFieldLabels)) {
    const field=E('div','field'),label=E('label','',caption);
    const input=E(key==='address'?'textarea':'input');
    if (key!=='address') input.type='text';
    if (key==='email') {input.type='email';input.autocomplete='email';}
    if (key==='phone') input.type='tel';
    input.id='document-brand-'+key;label.htmlFor=input.id;
    input.maxLength=DOCUMENT_BRAND_FIELDS[key];input.value=current[key]??'';
    fields[key]=input;field.append(label,input);form.append(field);
  }
  const logoField=E('div','field'),logoLabel=E('label','','Company logo');
  const logoInput=E('input');logoInput.type='file';logoInput.id='document-brand-logo';logoLabel.htmlFor=logoInput.id;
  logoInput.accept='image/png,image/jpeg,image/webp';
  const logoHint=E('small','','PNG, JPEG or WebP, up to 5 MiB. Transparent logos work best on white paper.');
  logoHint.id='document-brand-logo-hint';logoInput.setAttribute('aria-describedby',logoHint.id);
  logoField.append(logoLabel,logoInput,logoHint);
  let remove;
  if (current.logo) {
    const img=E('img','co-report-brand-sample');
    img.src=current.logo;img.alt='Current company logo';
    const removeLabel=E('label','co-report-check');remove=E('input');remove.type='checkbox';
    removeLabel.append(remove,E('span','','Remove saved logo'));logoField.append(img,removeLabel);
  }
  const save=E('button','primary','Save report branding');save.type='submit';
  form.append(logoField,save);panel.append(form);
  form.addEventListener('submit',async ev=>{
    ev.preventDefault();save.disabled=true;
    try {
      const next=Object.fromEntries(Object.entries(fields).map(([key,el])=>[key,el.value.trim()]));
      next.logo=logoInput.files[0] ? await formatBuyerLogo(logoInput.files[0]) : remove?.checked ? '' : current.logo??'';
      await onSave(Object.values(next).some(Boolean)?next:null);
    } catch (error) {notify?.(error.message,'error');}
    finally {save.disabled=false;}
  });
  return panel;
}
function group(title, text) {
  const box = E('div', 'co-report-meta-item');
  box.append(E('dt', '', title), E('dd', '', text || '—'));
  return box;
}
function section(sheet, title, text) {
  const wrap = E('section', 'co-report-section');
  wrap.append(E('h3', '', title));
  if (text) wrap.append(E('p', 'co-report-prose', text));
  sheet.append(wrap);
  return wrap;
}
function table(wrap, caption, headers, rows, numbers = []) {
  if (!rows.length) return wrap.append(E('p', 'co-report-empty', 'No records match this report.'));
  const t = E('table', 'co-report-table');
  t.append(E('caption', 'co-report-table-caption', caption));
  const hr = E('tr');
  for (const [i, header] of headers.entries()) {
    const cell = E('th', numbers.includes(i) ? 'co-report-num' : '', header);
    cell.scope = 'col';
    hr.append(cell);
  }
  const head = E('thead'); head.append(hr); t.append(head);
  const body = E('tbody');
  for (const row of rows) {
    const tr = E('tr');
    for (const [i, content] of row.entries())
      tr.append(E('td', numbers.includes(i) ? 'co-report-num' : '', content === '' || content == null ? '—' : content));
    body.append(tr);
  }
  t.append(body);
  const frame = E('div', 'co-report-table-frame');
  frame.tabIndex = 0;
  frame.setAttribute('role', 'region');
  frame.setAttribute('aria-label', caption);
  frame.append(t);
  wrap.append(frame);
}
function ownLabel(items, labels, caption) {
  const field = E('label', 'co-report-field');
  field.append(E('span', '', caption));
  const input = E('select');
  input.setAttribute('aria-label', caption);
  for (const [i, item] of items.entries()) {
    const option = E('option', '', labels[i]); option.value = item; input.append(option);
  }
  field.append(input);
  return [field, input];
}
const mapOf = a => new Map((a ?? []).map(x => [x.id, x]));
const listByName = a => [...a].sort((a,b) => String(a.name ?? a.title ?? '').localeCompare(String(b.name ?? b.title ?? ''),'en',{numeric:true}));
const descending = a => [...a].sort((a,b) => String(b.date).localeCompare(String(a.date)) ||
  String(a.code ?? a.title).localeCompare(String(b.code ?? b.title),'en',{numeric:true}));
function projectScope(proj) {
  return compact(proj?.name, proj?.archived ? 'Archived project' : '');
}
function customerScope(customer) {
  return compact(customer?.name, customer?.company, customer?.archived ? 'Archived customer' : '');
}
function constraints(filters, customers, projects, cash) {
  const c = [];
  if (filters?.from || filters?.to) c.push('Order dates: '+(filters.from ? date(filters.from) : 'any')+' to '+(filters.to ? date(filters.to) : 'any'));
  if (customers.has(filters?.customerId)) c.push('Customer: '+customers.get(filters.customerId).name);
  if (projects.has(filters?.projectId)) c.push('Project: '+projects.get(filters.projectId).name);
  if (filters?.status && !/^(all|any)$/i.test(filters.status)) c.push('Status: '+filters.status);
  if (filters?.q) c.push('Search: '+filters.q);
  if (filters?.minCents != null && filters.minCents !== '') c.push('Minimum: '+cash(Number(filters.minCents)));
  if (filters?.maxCents != null && filters.maxCents !== '') c.push('Maximum: '+cash(Number(filters.maxCents)));
  if (filters?.unbilled) c.push('Unbilled only');
  if (filters?.pending) c.push('Awaiting approval only');
  if (filters?.archived === true || filters?.archived === 'only') c.push('Archived orders only');
  else if (filters?.includeArchived) c.push('Includes archived orders');
  return c.join(' · ') || 'No order filters applied.';
}
function appendSummary(sheet, totals, cash) {
  const summary = E('dl', 'co-report-summary');
  for (const [key, label] of TERMS) summary.append(group(label, cash(totals[key] ?? 0)));
  sheet.append(summary);
}
function appendOrderDetails(sheet, o, proj, customer, cash) {
  const meta = E('dl', 'co-report-meta');
  meta.append(group('Order', compact(o.code, o.status)), group('Recorded', date(o.date)),
    group('Project', projectScope(proj)), group('Site', proj?.address),
    group('Customer', customerScope(customer)), group('Contact', compact(customer?.email,customer?.phone)),
    group('Billing address', customer?.address), group('Pricing', compact(o.pricingMode === 'margin' ? 'Margin' : 'Markup', `${o.rate ?? 0}%`)));
  sheet.append(meta);
  section(sheet, 'Scope and reason', [o.description, o.reason && 'Reason: '+o.reason, o.notes && 'Notes: '+o.notes].filter(Boolean).join('\n\n') || 'No description recorded.');
  const totals = orderTotals(o);
  const items = section(sheet, 'Estimate breakdown');
  table(items, 'Estimate line items', ['Type','Item','Quantity','Unit cost','Line cost'],
    (o.items ?? []).map(item => [item.kind, item.description, item.quantity, cash(item.unitCents), cash(orderTotals({items:[item]}).costCents)]), [2,3,4]);
  items.append(E('p', 'co-report-note', 'Estimated costs before markup or margin: '+cash(totals.costCents ?? 0)+'.'));
  appendSummary(sheet, totals, cash);
  const history = section(sheet,'Status history');
  history.append(E('p', 'co-report-note', 'Status and approval entries are manual records, not certified signatures.'));
  table(history, 'Recorded status changes', ['Date','Status','Recorded by','Notes','Approved amount'],
    (o.events ?? []).map(e => [date(e.at), e.status,e.actor,e.notes,(e.status === 'Approved' && Number.isFinite(e.approvedCents)) ? cash(e.approvedCents) : '—']), [4]);
  for (const [key,label] of [['bills','Billing records'],['receipts','Payment records']]) {
    const wrap = section(sheet,label);
    const records=o[key]??[],byId=mapOf(records);
    table(wrap,label,['Date','Type','Reference','Notes / audit','Amount'],
      records.map(e => {
        const prior=byId.get(e.reversesId||e.replacesId);
        return [date(e.date),e.reversesId?'Reversal':e.replacesId?'Replacement':'Original',e.reference,
          compact(e.notes,prior?.reference && 'Original ref: '+prior.reference,e.actor,date(e.recordedAt)!=='—' && 'Recorded '+date(e.recordedAt)||''),cash(e.cents)];
      }),[4]);
  }

}
function listRows(orders, type, projectMap, customerMap, totalsMap, cash) {
  const rows = orders.map(o => {
    const p = projectMap.get(o.projectId), c = customerMap.get(p?.customerId);
    const t = totalsMap.get(o.id);
    const key = compact(o.code,o.title);
    const basics = [date(o.date), key, compact(p?.name, c?.name), compact(o.status, o.archived ? 'Archived' : '')];
    if (type === 'finance') return [...basics, ...rowKeys.map(k=>cash(t[k] ?? 0))];
    if (type === 'approved') return [...basics, o.description, cash(t.approvedCents ?? 0)];
    if (type === 'unbilled') return [...basics, o.description, cash(t.completedCents ?? 0), cash(t.billedCents ?? 0), cash(t.unbilledCents ?? 0)];
    return [...basics, o.description, cash(t.approvedCents ?? 0), cash(t.unbilledCents ?? 0)];
  });
  const h = ['Order date','Change order','Project / customer','Status'];
  if (type === 'finance') return [[...h,...TERMS.map(x=>x[1])], rows,[4,5,6,7,8,9]];
  if (type === 'approved') return [[...h,'Scope','Approved'],rows,[5]];
  if (type === 'unbilled') return [[...h,'Scope','Completed','Billed','Unbilled'],rows,[5,6,7]];
  return [[...h,'Scope','Approved','Unbilled'],rows,[5,6]];
}
function reportScope({data,type,selection,apply,filters}) {
  const pm = mapOf(data.projects), cm = mapOf(data.customers), om = mapOf(data.orders);
  const chosenOrder = type === 'order' && om.get(selection);
  const chosenProject = type === 'project' && pm.get(selection);
  const chosenCustomer = type === 'customer' && cm.get(selection);
  let rows = type === 'order'
    ? chosenOrder ? [chosenOrder] : []
    : apply ? filterOrders(data, filters ?? {}) : (data.orders ?? []).filter(o=>type === 'customer' || !o.archived);
  if (chosenProject) rows = rows.filter(x => x.projectId === chosenProject.id);
  if (chosenCustomer) rows = rows.filter(x => pm.get(x.projectId)?.customerId === chosenCustomer.id);
  if ((type === 'project' && !chosenProject) || (type === 'customer' && !chosenCustomer)) rows = [];
  const tmap = new Map(rows.map(o => [o.id, orderTotals(o)]));
  if (type === 'approved') rows = rows.filter(o => ['Approved','In Progress','Completed','Billed'].includes(o.status) &&
    (o.events ?? []).some(e => e.status === 'Approved'));
  if (type === 'unbilled') rows = rows.filter(o => tmap.get(o.id).unbilledCents > 0);
  return {pm,cm,chosenOrder,chosenProject,chosenCustomer,tmap,rows:descending(rows)};
}
function renderSheet(sheet,{data,type,apply,filters,scope}) {
  const {pm,cm,chosenOrder,chosenProject,chosenCustomer,tmap,rows}=scope;
  const ccy=data.settings?.currency || 'USD';
  const cash=cents=>money(cents,ccy);
  sheet.classList.toggle('co-report-sheet--wide',type === 'finance');
  sheet.replaceChildren();
  const top=E('header','co-report-document-header');
  const buyer=documentBrand(data), customized=Boolean(Object.values(buyer).some(Boolean));
  if (buyer.logo || !customized) {
    const logo = E('img', buyer.logo?'co-report-logo co-report-logo--buyer':'co-report-logo');
    logo.src=buyer.logo || new URL('../assets/prisma-digital.png',import.meta.url).href;
    logo.alt=buyer.logo?(buyer.name?buyer.name+' logo':'Company logo'):'Prisma Digital';
    top.append(logo);
  }
  const headings=E('div');
  headings.append(E('p','co-report-kicker',(buyer.name || (customized?'CHANGEORDER':'PRISMA CHANGEORDER'))+' / '+ccy),
    E('h2','co-report-title',TITLES[type]),E('p','co-report-note','Prepared '+new Intl.DateTimeFormat('en-US',{dateStyle:'medium'}).format(new Date())));
  if (buyer.address) headings.append(E('p','co-report-contact',buyer.address));
  const contact=compact(buyer.email,buyer.phone,buyer.website);
  if (contact) headings.append(E('p','co-report-contact',contact));
  top.append(headings);
  sheet.append(top);
  if (type !== 'order') sheet.append(E('p','co-report-scope',
    (apply ? constraints(filters, cm, pm, cash) : type === 'customer' ? 'Includes archived change orders.' : 'Active change orders only.')+'  '+rows.length+' '+(rows.length===1?'order':'orders')+'.'));
  if (type === 'order') {
    if (chosenOrder) {
      const p = pm.get(chosenOrder.projectId);
      sheet.append(E('p','co-report-order-title',compact(chosenOrder.code, chosenOrder.title)));
      appendOrderDetails(sheet,chosenOrder,p,cm.get(p?.customerId),cash);
    } else section(sheet,'Choose a change order','Add a change order in the workspace to generate a report.');
  } else {
    if (chosenProject) {
      const c = cm.get(chosenProject.customerId), meta = E('dl','co-report-meta');
      meta.append(group('Project',projectScope(chosenProject)),group('Project status',chosenProject.status),
        group('Site',chosenProject.address),group('Customer',customerScope(c)),group('Contact',compact(c?.email,c?.phone)),
        group('Schedule',compact(date(chosenProject.startDate),date(chosenProject.endDate))),
        group('Original budget',chosenProject.budgetCents != null ? cash(chosenProject.budgetCents) : '—'));
      sheet.append(meta);
      if (chosenProject.description || chosenProject.notes)
        section(sheet,'Project notes',compact(chosenProject.description,chosenProject.notes));
    }
    if (chosenCustomer) {
      const meta = E('dl','co-report-meta');
      meta.append(group('Customer',customerScope(chosenCustomer)),group('Contact',compact(chosenCustomer.email,chosenCustomer.phone)),
        group('Address',chosenCustomer.address),group('Notes',chosenCustomer.notes));
      sheet.append(meta);
      const pRows = listByName((data.projects ?? []).filter(p=>p.customerId===chosenCustomer.id))
        .map(p => [p.name,p.archived ? 'Archived' : p.status,p.address,date(p.startDate),date(p.endDate)]);
      const wrap = section(sheet,'Project history');
      table(wrap,'Customer projects',['Project','Status','Site','Started','Expected completion'],pRows);
    }
    const totals = {};
    for (const o of rows) for (const [k,val] of Object.entries(tmap.get(o.id)))
      if (typeof val === 'number') totals[k] = (totals[k] || 0) + val;
    appendSummary(sheet, totals, cash);
    const wrap = section(sheet,type === 'finance' ? 'Financial detail' : 'Change order detail');
    if (type === 'finance') wrap.append(E('p','co-report-note',
      'Completed, not billed is completed approved work less posted bills. Billed, not received is posted bills less recorded payments. This is an operational summary, not an accounting statement.'));
    table(wrap,'Change orders',...listRows(rows,type,pm,cm,tmap,cash));
  }
  const foot = E('footer','co-report-footer');
  if (buyer.name || !customized) foot.append(E('span','',buyer.name||'Prisma Digital'));
  foot.append(E('span','','Operational record only. Not legal, tax or accounting advice.'));
  sheet.append(foot);
}

export function renderReports(root,{data,filters={},notify}={}) {
  if (!data) throw new TypeError('Report data is required.');
  const wrap = E('section','co-report-module');
  const controls = E('div','co-report-toolbar');
  const labels = Object.keys(TITLES);
  const [typeField, type] = ownLabel(labels, labels.map(k=>TITLES[k]),'Report');
  type.value = 'finance';
  const scope = E('div','co-report-select-slot');
  const filterLabel = E('label','co-report-check');
  const check = E('input');
  check.type='checkbox';
  check.checked = Boolean(Object.values(filters).some(v=>typeof v==='boolean' ? v : v!=null && v!=='' && !/^(all|any)$/i.test(String(v))));
  filterLabel.append(check, E('span','','Use current order filters'));
  const nativePDF = location.protocol==='prisma:' && typeof window.prismaDesktop?.saveReportPdf==='function';
  const print = E('button', 'co-report-print', nativePDF?'Save as PDF':'Print / Save as PDF'); print.type='button';
  controls.append(typeField,scope,filterLabel,print);
  const help = E('p','co-report-help',nativePDF?'Choose a report, preview it below, then select Save as PDF to choose where to save it.':'Choose a report and preview it below. In the print dialog, select Save as PDF to create a file. For a clean copy, turn off browser headers and footers.');
  const sheet = E('article','co-report-sheet');
  sheet.setAttribute('aria-label','Printable report preview');
  const selector=E('details','co-report-photo-picker');
  const selectorHeading=E('summary'),photoList=E('fieldset','co-report-photo-options');
  photoList.append(E('legend','','Choose photographs to include in this PDF'));
  const entries=E('div','co-report-photo-entries');
  photoList.append(E('p','','Only checked photos and their filenames appear in the report. Selection resets when the report or its filters change.'),entries);
  selector.append(selectorHeading,photoList);
  wrap.append(controls,help,selector,sheet);
  root.replaceChildren(wrap);
  const targets = {
    order: [descending(data.orders ?? []),o => compact(o.code,o.title,o.archived?'Archived':''),'Change order'],
    project: [listByName(data.projects ?? []),p=>projectScope(p),'Project'],
    customer: [listByName(data.customers ?? []),c=>customerScope(c),'Customer'],
  };
  const current = {}, chosenPhotos=new Map();
  let gallery;
  function addFigure({order,attachment}) {
    const figure=E('figure','co-report-photo'),img=E('img');
    const caption=compact(order.code,fileLabel(attachment));
    img.alt='Job photograph: '+fileLabel(attachment);
    const [src,release]=imageSource(attachment);
    const unavailable=()=>{
      release?.();
      img.replaceWith(E('p','co-report-note','Photograph could not be displayed.'));
      figure.dataset.imageError='true';
    };
    figure.append(img,E('figcaption','',caption));
    img.addEventListener('load',()=>release?.(),{once:true});
    img.addEventListener('error',unavailable,{once:true});
    if (src) img.src=src; else unavailable();
    return {figure,release};
  }
  function clearSelection() {
    for(const item of chosenPhotos.values()) item.release?.();
    chosenPhotos.clear();selectorHeading.textContent='Include job photographs (0 selected)';
  }
  function update() {
    clearSelection();selector.open=false;entries.replaceChildren();
    const scoped=reportScope({data,type:type.value,selection:current[type.value],apply:check.checked,filters});
    const options=scoped.rows.flatMap(order=>(order.attachments??[]).filter(a=>photoTypes.has(a.type)).map(attachment=>({
      order,attachment,key:photoKey(order,attachment),
    })));
    selector.hidden=!options.length;
    renderSheet(sheet,{data,type:type.value,apply:check.checked,filters,scope:scoped});
    const wrap=E('section','co-report-section co-report-photo-section');
    wrap.append(E('h3','','Selected job photographs'));
    gallery=E('div','co-report-gallery');wrap.append(gallery);wrap.hidden=true;
    sheet.querySelector('footer').before(wrap);
    for(const x of options) {
      const item=E('label','co-report-check'),input=E('input');input.type='checkbox';
      item.append(input,E('span','',compact(x.order.code,fileLabel(x.attachment))));
      input.addEventListener('change',()=>{
        if(input.checked) {
          const choice=addFigure(x);chosenPhotos.set(x.key,choice);gallery.append(choice.figure);
        } else {
          const choice=chosenPhotos.get(x.key);choice?.release?.();choice?.figure.remove();
          chosenPhotos.delete(x.key);
        }
        selectorHeading.textContent='Include job photographs ('+chosenPhotos.size+' selected)';
        wrap.hidden=!chosenPhotos.size;
      });
      entries.append(item);
    }
  }
  function selectDetail() {
    const key = type.value;
    scope.replaceChildren();
    filterLabel.hidden = key === 'order';
    const values = targets[key];
    if (values) {
      const [items,getName,caption] = values;
      const [field,input] = ownLabel(items.length ? items.map(x=>x.id) : [''], items.length ? items.map(getName) : ['None available'],caption);
      input.value=items.some(x=>x.id===current[key]) ? current[key] : items[0]?.id ?? '';
      input.disabled=!items.length;
      current[key]=input.value;
      scope.append(field);
      input.addEventListener('change',()=>{current[key]=input.value;update();});
    }
    update();
  }
  check.addEventListener('change', update);
  type.addEventListener('change', selectDetail);
  print.addEventListener('click', async ()=>{
    const inputs=[...wrap.querySelectorAll('input:not(:disabled),select:not(:disabled)')];
    for (const input of inputs) input.disabled=true;
    print.disabled=true;
    try {
      try {
        await Promise.all([...sheet.querySelectorAll('img')].map(img=>img.complete && img.naturalWidth>0 ? undefined : img.decode()));
        if (sheet.querySelector('[data-image-error]')) throw new Error('Selected image unavailable.');
      } catch {
        notify?.('A document image could not be loaded. Remove it from this report or replace the file before printing.','error');
        return;
      }
      if(nativePDF){
        if(await window.prismaDesktop.saveReportPdf({landscape:type.value==='finance'}))notify?.('PDF saved.');
      }else window.print();
    } catch {
      notify?.(nativePDF?'The PDF could not be saved. Try again or choose a different location.':'The print dialog could not open. Try your browser’s Print command.','error');
    } finally { for(const input of inputs) input.disabled=false; print.disabled=false; }
  });
  selectDetail();
}

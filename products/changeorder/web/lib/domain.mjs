/* Prisma ChangeOrder: pure domain rules. Money values are integer minor units. */
export const statuses = Object.freeze(['Draft', 'Submitted', 'Approved', 'Rejected', 'In Progress', 'Completed', 'Billed', 'Cancelled']);
export const COST_KINDS = Object.freeze(['Materials','Labor','Equipment','Other']);
export const COST_CATALOG_LIMIT = 250;
export const monetaryKeys = Object.freeze(['costCents','estimatedCents','approvedCents','completedCents','billedCents','unbilledCents','outstandingCents']);
const MAX = Number.MAX_SAFE_INTEGER;
const given = Object.hasOwn;
const transitions = Object.freeze({
  Draft:['Submitted','Cancelled'],
  Submitted:['Approved','Rejected','Cancelled'],
  Approved:['In Progress','Completed','Cancelled'],
  Rejected:['Draft','Cancelled'],
  'In Progress':['Completed','Cancelled'],
  Completed:['Billed','Cancelled'],
  Billed:[],
  Cancelled:[],
});
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const nonempty = v => typeof v === 'string' && !!v.trim();
const validStatuses = new Set(statuses);
const vals = (o, k) => o[k] ?? [];
const orderLists = ['items','events','bills','receipts','attachments'];
const isCents = n => Number.isSafeInteger(n) && n >= 0;
function fail(where, issue) { throw new Error(`${where}: ${issue}`); }
function dateOnly(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return false;
  const t = Date.parse(v + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === v;
}
function dateTime(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(v) || !dateOnly(v.slice(0,10))) return false;
  return Number.isFinite(Date.parse(v));
}
const dateAt = v => dateTime(v) || dateOnly(v);
function list(v, label, max = 100000) {
  if (!Array.isArray(v) || v.length > max) fail(label, 'Not a supported list.');
  return v;
}
function record(v,label) { if (!isPlain(v)) fail(label, 'Expected an object.'); return v; }
function requiredText(v,label,max=10000) {
  if (!nonempty(v) || v.length > max) fail(label, 'Enter a value within the supported length.');
}
function textFields(obj,keys,label) {
  for (const k of keys) if (given(obj,k) && (typeof obj[k] !== 'string' || obj[k].length > 100000))
    fail(label+'.'+k, 'Expected text.');
}
function flag(obj,k,label) {
  if (given(obj,k) && typeof obj[k] !== 'boolean') fail(label+'.'+k,'Expected true or false.');
}
function checkedCents(n, label) { if (!isCents(n)) fail(label, 'Enter a nonnegative, valid minor-unit amount.'); return n; }
function add(a,b,label='Value') {
  const n = a + checkedCents(b,label);
  if (!isCents(n)) fail(label,'Amount is outside the supported range.');
  return n;
}
function asSafe(n,label='Value') {
  if (n > BigInt(MAX) || n < 0n) fail(label, 'Amount is outside the supported range.');
  return Number(n);
}
function fraction(v,label) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) fail(label, 'Enter a finite, nonnegative number.');
  const [str, ex = '0'] = String(v).split('e');
  const [integer, decimal=''] = str.split('.');
  const scale = decimal.length - Number(ex);
  const d = BigInt(integer + decimal);
  return scale < 0 ? [d * 10n**BigInt(-scale), 1n] : [d, 10n**BigInt(scale)];
}
function roundRatio(n, d) { return (2n*n + d)/(2n*d); }
function sumLedger(rows, field) {
  return rows.reduce((sum, r) => {
    if (!Number.isSafeInteger(r.cents) || r.cents === 0) fail(field,'Invalid ledger amount.');
    const total = sum + r.cents;
    if (!isCents(total)) fail(field,'Amount is outside the supported range.');
    return total;
  },0);
}

export function emptyData() {
  return {customers:[],projects:[],orders:[],settings:{currency:'USD',actor:'',lastBackupAt:''}};
}
export function id() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }
  fail('Identifier','A secure browser context is required.');
}
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
// Days since the most recent recorded submission. A measure of waiting,
// not a contractual due date or a reminder sent to another person.
export function approvalAgeDays(order, now=today()) {
  if (order?.status!=='Submitted' || !dateOnly(now)) return null;
  const sent=(order.events??[]).findLast(event=>event.status==='Submitted')?.at?.slice(0,10);
  if (!dateOnly(sent) || sent>now) return null;
  return (Date.parse(now+'T00:00:00Z')-Date.parse(sent+'T00:00:00Z'))/86400000;
}
export function approvalSchedule(order, now=today()) {
  if (order?.status!=='Submitted' || !dateOnly(now)) return null;
  const due=dateOnly(order.approvalDueDate)?order.approvalDueDate:null;
  const days=due ? (Date.parse(due+'T00:00:00Z')-Date.parse(now+'T00:00:00Z'))/86400000 : null;
  return {due,days,age:approvalAgeDays(order,now)};
}
export function compareApprovalSchedule(a,b) {
  const delta=(a?.days??Infinity)-(b?.days??Infinity);
  return delta || (b?.age??-1)-(a?.age??-1);
}
export function monthlyLedger(orders,now=today(),length=6) {
  if (!dateOnly(now) || !Number.isInteger(length) || length<1 || length>24) fail('Ledger trend','Invalid display period.');
  const [year,month]=now.split('-').map(Number);
  const months=new Map();
  for(let i=1-length;i<=0;i++){
    const date=new Date(0);date.setUTCFullYear(year,month-1+i,1);
    months.set(date.toISOString().slice(0,7),{billedCents:0n,receivedCents:0n,count:0});
  }
  for(const o of orders) for(const [key,col] of [['bills','billedCents'],['receipts','receivedCents']]){
    for(const r of vals(o,key)){
      const bucket=months.get(r.date.slice(0,7));
      if(bucket&&r.date<=now){bucket[col]+=BigInt(r.cents);bucket.count++;}
    }
  }
  const signed=n=>n>=-BigInt(MAX)&&n<=BigInt(MAX)?Number(n):null;
  return [...months].map(([month,r])=>({month,billedCents:signed(r.billedCents),receivedCents:signed(r.receivedCents),count:r.count}));
}
export function money(cents, currency = 'USD') {
  if (!Number.isSafeInteger(cents)) return '—';
  const n = BigInt(cents), whole = n / 100n, fractional = (n < 0n ? -n : n) % 100n;
  return new Intl.NumberFormat('en-US',{style:'currency',currency,currencyDisplay:currency==='USD'?'symbol':'code',minimumFractionDigits:2,maximumFractionDigits:2})
    .formatToParts(whole===0n && n<0n?-0:whole)
    .map(part=>part.type==='fraction'?String(fractional).padStart(2,'0'):part.value).join('');
}

// Financial exposure counts the currently authorized scope, not draft values,
// invoices or the historical approvals of cancelled or archived orders.
const countsTowardContract = o => !o.archived &&
  ['Approved','In Progress','Completed','Billed'].includes(o.status);

export function projectContractImpact(project, orders) {
  if (project.contractRevenueCents == null) return null;
  const originalCents=checkedCents(project.contractRevenueCents,'Original contract value');
  const approvedExtrasCents=orders.reduce((sum,o)=>{
    if(o.projectId!==project.id || !countsTowardContract(o)) return sum;
    const approval=vals(o,'events').findLast(event=>event.status==='Approved');
    return add(sum,approval?.approvedCents??0,'Approved contract extras');
  },0);
  const adjustedCents=add(originalCents,approvedExtrasCents,'Contract value with approved extras');
  let increasePercent=null;
  if(originalCents!==0){
    const tenths=roundRatio(BigInt(approvedExtrasCents)*1000n,BigInt(originalCents));
    increasePercent=`${new Intl.NumberFormat('en-US').format(tenths/10n)}.${tenths%10n}%`;
  }
  return {originalCents,approvedExtrasCents,adjustedCents,increasePercent};
}

export function orderTotals(order) {
  const costCents = vals(order,'items').reduce((sum, item) => {
    const [q, den] = fraction(item.quantity,'Quantity');
    const unit = BigInt(checkedCents(item.unitCents,'Unit cost'));
    return add(sum,asSafe(roundRatio(q*unit,den),'Line total'),'Total cost');
  },0);
  const pricing = order.pricingMode ?? 'markup';
  if (!['markup','margin'].includes(pricing)) fail('Pricing','Choose markup or margin.');
  const [r, d] = fraction(order.rate ?? 0,'Rate');
  const factor = 100n * d;
  if (pricing === 'margin' && r >= factor) fail('Margin','Margin must be less than 100%.');
  const estimatedCents = asSafe(pricing === 'margin' ?
    roundRatio(BigInt(costCents) * factor, factor-r) :
    roundRatio(BigInt(costCents) * (factor+r), factor),'Estimated value');
  const events = vals(order,'events');
  const approved = events.findLast(e=>e.status === 'Approved');
  const approvedCents = approved ? checkedCents(approved.approvedCents,'Approved amount') : 0;
  const completedCents = events.some(e=>e.status === 'Completed') ? approvedCents : 0;
  const billedCents = sumLedger(vals(order,'bills'),'Billed amount');
  const receivedCents = sumLedger(vals(order,'receipts'),'Received amount');
  const unbilledCents = ['Completed','Billed'].includes(order.status) ? Math.max(0,completedCents-billedCents) : 0;
  const outstandingCents = Math.max(0,billedCents-receivedCents);
  return {costCents,estimatedCents,approvedCents,completedCents,billedCents,unbilledCents,outstandingCents,receivedCents};
}
// Private operational gross margin. Completion, not billing or collection,
// determines the approved revenue basis; null cost is different from zero.
export function realizedFinancials(order) {
  const totals=orderTotals(order);
  const actualCostCents=order.actualCostCents==null ? null :
    checkedCents(order.actualCostCents,'Actual direct cost');
  const completed=['Completed','Billed'].includes(order.status);
  const revenueCents=completed ? totals.completedCents : null;
  const varianceCents=actualCostCents===null ? null : actualCostCents-totals.costCents;
  const grossResultCents=revenueCents===null || actualCostCents===null ? null : revenueCents-actualCostCents;
  let grossMarginPercent=null;
  if(revenueCents>0 && grossResultCents!==null){
    const a=BigInt(Math.abs(grossResultCents))*10000n, d=BigInt(revenueCents);
    const hundredths=roundRatio(a,d);
    const sign=grossResultCents<0 && hundredths>0n ? '-' : '';
    grossMarginPercent=sign+String(hundredths/100n)+'.'+String(hundredths%100n).padStart(2,'0');
  }
  return {estimatedCostCents:totals.costCents,actualCostCents,varianceCents,revenueCents,grossResultCents,grossMarginPercent};
}
export function nextStatuses(order) {
  if (!order || !validStatuses.has(order.status)) return [];
  const allowed = transitions[order.status].slice();
  if (order.status === 'Completed') {
    const totals = orderTotals(order);
    return allowed.filter(next =>
      (next !== 'Billed' || totals.billedCents === totals.completedCents) &&
      (next !== 'Cancelled' || vals(order,'bills').length === 0)
    );
  }
  return allowed;
}
export function transition(order,status,{actor='Workspace user',notes='',approvedCents,at=new Date().toISOString()}={}) {
  if (order.archived) fail('Status','Unarchive this order before changing its status.');
  if (!nextStatuses(order).includes(status)) fail('Status', `Cannot change ${order.status} to ${status}.`);
  if (!dateAt(at) || (vals(order,'events').at(-1) && Date.parse(at) < Date.parse(order.events.at(-1).at))) fail('Status date','Use a valid date no earlier than the last change.');
  requiredText(actor,'Recorded by',1000); if (typeof notes !== 'string') fail('Notes','Expected text.');
  const entry = { status, at, actor:actor.trim(), notes, approvedCents:null };
  if (status === 'Approved') entry.approvedCents = checkedCents(approvedCents ?? orderTotals(order).estimatedCents,'Approved amount');
  return {...order,status,events:[...vals(order,'events'),entry]};
}

function ids(rows,label) {
  const used = new Set();
  for (let i=0; i<rows.length; i++) {
    const row = record(rows[i],`${label} ${i+1}`);
    requiredText(row.id,`${label} ID`,255);
    if (used.has(row.id)) fail(label,`Duplicate ID: ${row.id}.`);
    used.add(row.id);
  }
  return used;
}
function validateHistory(order, label) {
  const events = list(vals(order,'events'), label+' history',10000);
  let last='Draft', lastAt=-Infinity;
  for (let i=0; i<events.length; i++) {
    const e = record(events[i],label+' event');
    if (!validStatuses.has(e.status) || !((i===0 && e.status==='Draft') || transitions[last].includes(e.status)))
      fail(label, 'Status history contains an invalid transition.');
    if (!dateAt(e.at) || Date.parse(e.at)<lastAt) fail(label,'Status history dates are invalid or out of order.');
    requiredText(e.actor,label+' event actor',1000);
    textFields(e,['notes'],label+' event');
    if (e.status==='Approved') checkedCents(e.approvedCents,label+' approved amount');
    else if (e.approvedCents != null) checkedCents(e.approvedCents,label+' event amount');
    last=e.status; lastAt=Date.parse(e.at);
  }
  if (last!==order.status) fail(label,'Current status does not match history.');
}
function validateLedger(order,key,label) {
  const rows = list(vals(order,key),label+' '+key,10000);
  ids(rows,label+' '+key);
  const posted = new Map(), reversed = new Set();
  let previous;
  for (const row of rows) {
    const where=label+' '+key;
    if (!dateOnly(row.date)) fail(where,'Date must be YYYY-MM-DD.');
    textFields(row,['reference','notes'],where);
    if (given(row,'reversesId') || given(row,'replacesId')) {
      if (!dateTime(row.recordedAt)) fail(where,'Adjustment recording time is invalid.');
      requiredText(row.actor,where+' adjustment author',1000);
      if (given(row,'reversesId') && given(row,'replacesId')) fail(where,'An adjustment cannot reverse and replace in one row.');
    }
    if (given(row,'reversesId')) {
      const original=posted.get(row.reversesId);
      if (!original || reversed.has(row.reversesId)) fail(where,'Reversal must reference an earlier, unreversed posting.');
      if (row.cents!==-original.cents) fail(where,'Reversal amount must exactly offset the original posting.');
      requiredText(row.notes,where+' reversal reason',4000);
      reversed.add(row.reversesId);
    } else {
      if (checkedCents(row.cents,where)===0) fail(where,'Amount must be greater than zero.');
      if (given(row,'replacesId') && (!previous || !given(previous,'reversesId') || previous.reversesId!==row.replacesId ||
          previous.recordedAt!==row.recordedAt || previous.actor!==row.actor))
        fail(where,'Replacement must immediately follow its matching reversal.');
      posted.set(row.id,row);
    }
    previous=row;
  }
}
function checkLedgerBalances(order,label) {
  const m=orderTotals(order);
  if (vals(order,'bills').length && !['Completed','Billed'].includes(order.status)) fail(label,'Record bills only after completing the work.');
  if (m.billedCents>m.completedCents) fail(label,'Billed amount exceeds completed value.');
  if (m.receivedCents>m.billedCents) fail(label,'Received amount exceeds billed value. Reverse or correct the recorded receipt first.');
  // Billed is an audit milestone. A subsequent correction may reopen unbilled work
  // without rewriting the prior status history.
  if (order.status==='Billed' && m.billedCents!==m.completedCents && !vals(order,'bills').some(row=>given(row,'reversesId')))
    fail(label,'The completed value is only partially billed.');
  return m;
}
export function adjustLedger(order,key,entryId,{date,reason,actor='Workspace user',replacement,at=new Date().toISOString(),makeId=id}={}) {
  if (!['bills','receipts'].includes(key)) fail('Adjustment','Invalid ledger.');
  if (order.archived) fail('Adjustment','Unarchive this order before recording an adjustment.');
  const rows=vals(order,key);
  validateLedger(order,key,'Adjustment');
  const target=rows.find(row=>row.id===entryId && !given(row,'reversesId'));
  if (!target || rows.some(row=>row.reversesId===entryId)) fail('Adjustment','This entry cannot be reversed or has already been reversed.');
  requiredText(reason,'Adjustment reason',4000);
  requiredText(actor,'Adjustment author',1000);
  const stamp={recordedAt:at,actor:actor.trim()};
  const reversal={id:makeId(),date,cents:-target.cents,reference:target.reference??'',notes:reason.trim(),reversesId:target.id,...stamp};
  const next=[...rows,reversal];
  if (replacement) next.push({id:makeId(),date:replacement.date,cents:replacement.cents,reference:replacement.reference??'',
    notes:replacement.notes??'',replacesId:target.id,...stamp});
  const adjusted={...order,[key]:next};
  validateLedger(adjusted,key,'Adjustment');
  checkLedgerBalances(adjusted,'Adjustment');
  return adjusted;
}
function validateAttachment(a,label) {
  requiredText(a.name,label+' name',1000);
  if (a.type!=null && (typeof a.type!=='string' || a.type.length>255)) fail(label,'Invalid file type.');
  if (typeof Blob!=='undefined' && a.data instanceof Blob) {
    if (a.data.size>20*1024*1024) fail(label,'File exceeds the 20 MB per-file limit.');
    return;
  }
  if (typeof a.data !== 'string' || a.data.length>28*1024*1024) fail(label,'File data is absent or outside size limits.');
  const source = a.data;
  const match = /^data:[^,]*;base64,/.exec(source);
  const payload = match ? source.slice(match[0].length) : source;
  if (payload.length%4!==0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(payload)) fail(label,'Invalid base64 file data.');
}
export const DOCUMENT_BRAND_FIELDS = Object.freeze({name:120,email:160,phone:80,address:360,website:160});
export const DOCUMENT_LOGO_MAX = 768 * 1024;
function validateDocumentBrand(value) {
  if (value == null) return;
  const b = record(value,'Document branding');
  for (const [key,max] of Object.entries(DOCUMENT_BRAND_FIELDS))
    if (b[key] != null && (typeof b[key] !== 'string' || b[key].length > max))
      fail('Document branding','One company detail exceeds its text limit.');
  if (b.logo != null && b.logo !== '' && (typeof b.logo !== 'string' ||
    b.logo.length > DOCUMENT_LOGO_MAX || b.logo.slice('data:image/png;base64,'.length).length % 4 ||
    !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(b.logo)))
    fail('Document branding','The saved company logo is not a supported PNG.');
}
export function validateData(data) {
  record(data,'Workspace');
  const customers = list(data.customers,'Customers');
  const projects = list(data.projects,'Projects');
  const orders = list(data.orders,'Change orders');
  const settings = record(data.settings,'Settings');
  if (typeof settings.currency!=='string' || !/^[A-Z]{3}$/.test(settings.currency))
    fail('Currency','Use a three-letter currency code.');
  textFields(settings,['actor','lastBackupAt'],'Settings');
  validateDocumentBrand(settings.documentBrand);
  if (settings.costCatalog !== undefined) {
    const catalog=list(settings.costCatalog,'Cost catalog',COST_CATALOG_LIMIT);
    ids(catalog,'Cost catalog entry');
    for (const row of catalog) {
      if (!COST_KINDS.includes(row.kind)) fail('Cost catalog','Choose Materials, Labor, Equipment, or Other.');
      requiredText(row.description,'Cost catalog description',180);
      checkedCents(row.unitCents,'Cost catalog unit cost');
      if (row.unitCents>100_000_000_000) fail('Cost catalog unit cost','Enter an amount up to one billion.');
    }
  }
  if (settings.lastBackupAt && !dateAt(settings.lastBackupAt)) fail('Settings','Invalid backup timestamp.');
  const customerIds = ids(customers,'Customer');
  const projectIds = ids(projects,'Project');
  const projectsById = new Map(projects.map(p=>[p.id,p]));
  ids(orders,'Change order');
  for (const c of customers) {
    requiredText(c.name,'Customer name');
    textFields(c,['company','email','phone','address','notes'],'Customer');
    flag(c,'archived','Customer');
  }
  for (const p of projects) {
    requiredText(p.name,'Project name');
    if (!customerIds.has(p.customerId)) fail('Project','Customer does not exist.');
    if (p.startDate && !dateOnly(p.startDate)) fail('Project','Invalid start date.');
    if (p.endDate && !dateOnly(p.endDate)) fail('Project','Invalid end date.');
    if (p.startDate && p.endDate && p.endDate<p.startDate) fail('Project','End date precedes the start date.');
    if (p.budgetCents != null && p.budgetCents !== '') checkedCents(p.budgetCents,'Project budget');
    if (p.contractRevenueCents != null) checkedCents(p.contractRevenueCents,'Original contract value');
    textFields(p,['address','startDate','endDate','status','description','notes'],'Project');
    flag(p,'archived','Project');
  }
  const codes = new Set();
  const approvedByContract = new Map();
  const totals = Object.fromEntries([...monetaryKeys,'receivedCents'].map(k=>[k,0]));
  for (const o of orders) {
    const label = nonempty(o.code) ? o.code : 'Change order';
    if (!projectIds.has(o.projectId)) fail(label,'Project does not exist.');
    if (o.customerId && o.customerId!==projectsById.get(o.projectId).customerId) fail(label,'Customer must match the project.');
    requiredText(o.title,label+' title');
    if (o.code != null) {
      requiredText(o.code,label+' reference',255);
      const code=o.code.trim().toUpperCase();
      if (codes.has(code)) fail(label,'Duplicate reference.');
      codes.add(code);
    }
    if (!dateOnly(o.date)) fail(label,'Date must be YYYY-MM-DD.');
    if (o.approvalDueDate != null && (!dateOnly(o.approvalDueDate) || o.approvalDueDate<o.date))
      fail(label,'Approval target must be a valid date on or after the order date.');
    textFields(o,['description','reason','notes'],label);
    flag(o,'archived',label);
    if (o.actualCostCents!=null) checkedCents(o.actualCostCents,label+' actual direct cost');
    if (!validStatuses.has(o.status)) fail(label,'Unknown status.');
    for (const item of list(vals(o,'items'),label+' line items',10000)) {
      record(item,label+' line item');
      textFields(item,['kind','description'],label+' line item');
      fraction(item.quantity,label+' quantity');
      checkedCents(item.unitCents,label+' unit cost');
    }
    validateHistory(o,label);
    validateLedger(o,'bills',label);
    validateLedger(o,'receipts',label);
    for (const a of list(vals(o,'attachments'),label+' attachments',500)) {
      record(a,label+' attachment');
      requiredText(a.id,label+' attachment ID',255);
      validateAttachment(a,label+' attachment');
    }
    ids(vals(o,'attachments'),label+' attachment');
    const m = checkLedgerBalances(o,label);
    if (countsTowardContract(o) && projectsById.get(o.projectId).contractRevenueCents!=null) {
      const prior=approvedByContract.get(o.projectId)??projectsById.get(o.projectId).contractRevenueCents;
      approvedByContract.set(o.projectId,add(prior,m.approvedCents,'Contract value with approved extras'));
    }
    for (const key of Object.keys(totals)) totals[key]=add(totals[key],m[key],key+' workspace total');
  }
  if (orders.some(o=>orderLists.some(k=>o[k]==null))) return {
    ...data, orders:orders.map(o=>orderLists.some(k=>o[k]==null) ?
      {...o,...Object.fromEntries(orderLists.map(k=>[k,vals(o,k)]))} : o),
  };
  return data;
}

export function filterOrders(data, filters={}) {
  const {q='',customerId,projectId,status,from,to,minCents,maxCents,unbilled,pending,archived,includeArchived} = filters;
  const projectMap=new Map(data.projects.map(p=>[p.id,p]));
  const customerMap=new Map(data.customers.map(c=>[c.id,c]));
  const words=String(q).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const active = v => v!=null && v!=='' && !['all','All'].includes(v);
  return data.orders.filter(o=>{
    if (archived===true || archived==='only') { if (!o.archived) return false; }
    else if (!includeArchived && o.archived) return false;
    const p=projectMap.get(o.projectId);
    const c=customerMap.get(p?.customerId);
    if (active(customerId) && p?.customerId!==customerId) return false;
    if (active(projectId) && o.projectId!==projectId) return false;
    if (active(status) && !(Array.isArray(status)?status.includes(o.status):o.status===status)) return false;
    if (from && o.date<from || to && o.date>to) return false;
    if (pending && o.status!=='Submitted') return false;
    if (words.length) {
      const hay=[o.code,o.title,o.description,o.reason,o.notes,o.status,p?.name,c?.name,c?.company,
        ...vals(o,'items').map(i=>i.description),...vals(o,'bills').map(i=>i.reference)].join(' ').toLowerCase();
      if (words.some(word=>!hay.includes(word))) return false;
    }
    if (unbilled || active(minCents) || active(maxCents)) {
      const m=orderTotals(o);
      if (unbilled && m.unbilledCents<=0) return false;
      if (active(minCents) && m.estimatedCents<Number(minCents)) return false;
      if (active(maxCents) && m.estimatedCents>Number(maxCents)) return false;
    }
    return true;
  });
}

export function summarize(data,orders,filters={}) {
  const rows=orders ?? filterOrders(data,filters);
  const hasOrderScope=orders!=null || Object.keys(filters).length>0;
  const projectIds=new Set(rows.map(o=>o.projectId));
  const projectsCount=data.projects.filter(p=>hasOrderScope?projectIds.has(p.id):!p.archived).length;
  const result={projectsCount,ordersCount:rows.length,pendingCount:0,approvedCount:0,completedCount:0,unbilledCount:0,
    billedCount:0,outstandingCount:0,statusCounts:Object.fromEntries(statuses.map(s=>[s,0]))};
  for (const key of [...monetaryKeys,'receivedCents']) result[key]=0;
  for (const o of rows) {
    const t=orderTotals(o);
    for (const key of [...monetaryKeys,'receivedCents']) result[key]=add(result[key],t[key],key);
    result.statusCounts[o.status]++;
    if (o.status==='Submitted') result.pendingCount++;
    if (['Approved','In Progress','Completed','Billed'].includes(o.status)) result.approvedCount++;
    if (['Completed','Billed'].includes(o.status)) result.completedCount++;
    if (t.unbilledCents>0) result.unbilledCount++;
    if (t.billedCents>0) result.billedCount++;
    if (t.outstandingCents>0) result.outstandingCount++;
  }
  return result;
}

export function demoData() {
  const data=emptyData();
  const year=new Date().getFullYear();
  const todayDate=today();
  const day=n=>{const d=new Date(todayDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
  data.settings.actor='Demo contractor';
  data.customers=[
    {id:'demo-customer-1',name:'Morgan Clark',company:'Cedar Lane Properties',email:'morgan@example.invalid',phone:'',address:'',notes:'Fictional demo record.',archived:false},
    {id:'demo-customer-2',name:'Jamie Ellis',company:'',email:'jamie@example.invalid',phone:'',address:'',notes:'Fictional demo record.',archived:false},
  ];
  data.projects=[
    {id:'demo-project-1',name:'Cedar Lane Kitchen',customerId:'demo-customer-1',address:'',startDate:day(35),endDate:'',status:'Active',description:'Fictional kitchen remodel.',budgetCents:2200000,notes:'',archived:false},
    {id:'demo-project-2',name:'Ellis Guest Bath',customerId:'demo-customer-2',address:'',startDate:day(28),endDate:'',status:'Active',description:'Fictional guest bath remodel.',budgetCents:960000,notes:'',archived:false},
  ];
  function base(n,projectId,title,description,items,days) {
    return {id:'demo-order-'+n,code:`CO-${year}-00${n}`,projectId,title,description,reason:'Additional work requested after initial scope.',
      date:day(days),notes:'Fictional demo record.',items,pricingMode:'markup',rate:25,status:'Draft',events:[],bills:[],receipts:[],attachments:[],archived:false};
  }
  function move(o,s,n,extras={}) { return transition(o,s,{actor:'Demo contractor',at:day(n)+'T15:00:00Z',...extras}); }
  let a=base(1,'demo-project-1','Move sink supply lines','Reroute supply lines to revised sink position.',[
    {kind:'Materials',description:'Tubing and fittings',quantity:4,unitCents:3500},
    {kind:'Labor',description:'Plumber hours',quantity:8,unitCents:5500},
  ],20);
  a=move(a,'Submitted',19); a=move(a,'Approved',18); a=move(a,'In Progress',16); a=move(a,'Completed',14);
  a.bills.push({id:'demo-bill-1',date:day(12),cents:35000,reference:'INV-DEMO-104',notes:'Partial invoice.'});
  a.receipts.push({id:'demo-receipt-1',date:day(9),cents:15000,reference:'DEMO-REC-01',notes:'Partial receipt.'});
  let b=base(2,'demo-project-1','Additional backsplash tile','Extend tile beyond the original wall area.',[
    {kind:'Materials',description:'Tile cartons',quantity:3,unitCents:6900},
    {kind:'Labor',description:'Tile setter hours',quantity:5.5,unitCents:4800},
  ],8);
  b=move(b,'Submitted',7);
  let c=base(3,'demo-project-2','Replace damaged subfloor','Replace area of damaged subfloor uncovered during removal.',[
    {kind:'Materials',description:'Plywood sheets',quantity:3,unitCents:5800},
    {kind:'Labor',description:'Carpenter hours',quantity:8,unitCents:4500},
  ],23);
  c=move(c,'Submitted',22); c=move(c,'Approved',21); c=move(c,'In Progress',20); c=move(c,'Completed',17);
  const bill=orderTotals(c).completedCents;
  c.bills.push({id:'demo-bill-2',date:day(15),cents:bill,reference:'INV-DEMO-103',notes:'Final invoice.'});
  c=move(c,'Billed',15);
  c.receipts.push({id:'demo-receipt-2',date:day(6),cents:bill,reference:'DEMO-REC-02',notes:'Paid in full.'});
  let d=base(4,'demo-project-2','Add recessed shower niche','Price an extra waterproofed shower niche.',[
    {kind:'Materials',description:'Waterproof niche kit',quantity:1,unitCents:9500},
    {kind:'Labor',description:'Installer hours',quantity:4,unitCents:5100},
  ],6);
  d=move(d,'Submitted',5); d=move(d,'Approved',4);
  data.orders=[a,b,c,d];
  return data;
}

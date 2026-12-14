// Financial ledgers are append-only; corrections have explicit source links.
const expenseKinds = ['labor','material','equipment','travel','subcontractor','other','overhead'];
const catalogKinds = ['service','labor','material','equipment'];
const own = (value, message) => { if (!value) throw new Error(message); return value; };
const find = (rows, id, label) => own(rows.find(r => r.id === id), label + ' not found.');
const whole = (n, label, min = 0) => {
  if (!Number.isSafeInteger(n) || n < min) throw new Error(label + ' must be a safe whole number' + (min === 0 ? ' at least 0.' : '.'));
  return n === 0 ? 0 : n;
};
const checked = (n) => {
  if (n > BigInt(Number.MAX_SAFE_INTEGER) || n < BigInt(Number.MIN_SAFE_INTEGER)) throw new Error('Financial or stock total exceeds its supported range.');
  return Number(n);
};
const sum = values => checked(values.reduce((a,b) => a+BigInt(b),0n));
const product = (a,b) => checked(BigInt(a)*BigInt(b));
const str = (value, label, optional = false, max = 240) => {
  if (value == null && optional) return '';
  if (typeof value !== 'string' || value.length > max || (!optional && !value.trim())) throw new Error(label + ' must be valid text.');
  return value.trim();
};
const dateOnly = n => {
  if (n == null || n === '') return null;
  if (typeof n !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(n)) throw new Error('Due date must be YYYY-MM-DD.');
  const parsed = new Date(n + 'T00:00:00Z');
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10) !== n) throw new Error('Due date must be a valid calendar date.');
  return n;
};
function ref(rows, d, predicates = () => true) {
  const reference = str(d.reference, 'Reference', true);
  if (reference && rows.some(r=>predicates(r) && r.reference?.toLowerCase() === reference.toLowerCase())) throw new Error('Reference is already recorded.');
  return reference;
}
function push(s, table, type, payload, ctx, note='') {
  const record = {...payload, id:ctx.id(), at:ctx.now()};
  if (s[table].some(r=>r.id === record.id)) throw new Error('Duplicate record identity.');
  const event = {id:ctx.id(), at:record.at,type,entityId:record.id,note};
  s[table].push(record);
  s.history.push(event);
}
const billable = j => j.status === 'completed' || j.status === 'billed';
const job = (s,id) => find(s.jobs,id,'Work order');
const byJob = (rows,id) => rows.filter(x=>x.jobId===id);
const invNet = (s,id) => {
  const invoice = find(s.invoices,id,'Invoice');
  own(invoice.kind==='invoice','Credit is not a billing document.');
  const credits = s.invoices.filter(r=>r.sourceId===id);
  return sum([invoice.amountCents, ...credits.map(r=>-r.amountCents)]);
};
const received = (s,id) => sum(s.receipts.filter(r=>r.invoiceId===id).map(r=>r.kind==='reversal'?-r.amountCents:r.amountCents));
const lineNet = r => r.kind==='credit'?-r.amountCents:r.amountCents;
const receiptNet = r => r.kind==='reversal'?-r.amountCents:r.amountCents;
const sumBilled = (s,id) => sum(byJob(s.invoices,id).map(lineNet));
const group = (rows,key) => {
  const groups = new Map();
  for(const row of rows){ const k=key(row); const existing=groups.get(k); if(existing) existing.push(row); else groups.set(k,[row]); }
  return groups;
};
function activeDiscounts(invoices){
  const credits=group(invoices.filter(r=>r.kind==='credit'),r=>r.sourceId);
  return sum(invoices.filter(r=>r.kind==='invoice' && sum((credits.get(r.id)??[]).map(c=>c.amountCents))<r.amountCents)
    .map(r=>r.discountCents ?? 0));
}
const stockKey = (label='Main') => str(label,'Storage location',false,80);
const movementAt = (s,catalogId,storage) => s.movements.filter(m=>m.catalogId===catalogId && m.storage===storage);
const runningUnits = movements => sum(movements.map(m=>m.quantity));
const rate = (data, label) => data == null ? null : whole(data,label);

export function catalogSnapshot(state, id) {
  const c = find(state.catalog,id,'Catalog item');
  return Object.fromEntries(['id','kind','name','sku','unit','costCents','priceCents','estimatedMinutes','category'].map(k=>[k,c[k]]));
}
function saveCatalog(s,type,d,ctx){
  const old = type==='catalog.update'?find(s.catalog,d.id,'Catalog item'):null;
  const fields = {...old,...d};
  const kind = fields.kind;
  own(catalogKinds.includes(kind),'Invalid catalog item kind.');
  if (old && old.kind !== kind) throw new Error('Catalog kind cannot be changed; create a new item.');
  const sku = str(fields.sku,'SKU',true,80);
  if (sku && s.catalog.some(c=>c.id!==old?.id && c.sku.toLowerCase()===sku.toLowerCase())) throw new Error('SKU is already recorded.');
  const record = {kind,name:str(fields.name,'Name'),sku,unit:str(fields.unit,'Unit',true,80) || 'each',
    costCents:rate(fields.costCents,'Unit cost'),priceCents:rate(fields.priceCents,'Selling price'),
    minimum:whole(fields.minimum ?? 0,'Minimum stock'),estimatedMinutes:whole(fields.estimatedMinutes ?? 0,'Estimated minutes'),
    category:str(fields.category,'Category',true),archived:old?.archived ?? false};
  if (old){
    Object.assign(old,record);
    s.history.push({id:ctx.id(),at:ctx.now(),type,entityId:old.id,note:''});
  } else push(s,'catalog',type,record,ctx);
}

function move(s,type,d,ctx){
  const c = find(s.catalog,d.catalogId,'Material');
  own(c.kind==='material','Only materials have stock movements.');
  const kind = d.kind;
  own(['receipt','consume','return','adjustment'].includes(kind),'Invalid stock movement kind.');
  if (c.archived && kind!=='return' && kind!=='adjustment') throw new Error('Catalog item is archived.');
  const place = stockKey(d.storage);
  const storage = s.movements.find(m=>m.storage.toLowerCase()===place.toLowerCase())?.storage ?? place;
  let quantity = whole(d.quantity,'Quantity',kind==='adjustment'?Number.MIN_SAFE_INTEGER:1);
  own(quantity!==0,'Stock movement quantity cannot be zero.');
  const note = str(d.note,'Explanation',kind!=='adjustment',500);
  const movements = movementAt(s,c.id,storage);
  const reference = ref(s.movements,d,m=>m.catalogId===c.id);
  let jobId = null, sourceId = null, cost = null;
  if (kind==='consume'){
    const j = job(s,d.jobId);
    own(j.status!=='cancelled','Cannot record consumption on a cancelled work order.');
    own(!hasMaterialDuplicate(s,j.id,reference),'This material reference is already recorded as stock or an expense.');
    jobId = j.id;
    quantity = -quantity;
    cost = rate(d.unitCostCents ?? c.costCents,'Standard unit cost');
    own(!d.sourceId,'Consumption cannot link a return source.');
  } else if (kind==='return'){
    const source = find(movements,d.sourceId,'Original stock consumption');
    own(source.kind==='consume' && (!d.jobId || d.jobId===source.jobId),'Return must match a job consumption at this storage location.');
    own(d.unitCostCents==null,'Return uses the original cost snapshot.');
    const returned = sum(movements.filter(m=>m.sourceId===source.id).map(m=>m.quantity));
    own(quantity <= -source.quantity-returned,'Return quantity exceeds remaining consumption.');
    jobId=source.jobId; sourceId=source.id; cost=source.unitCostCents;
  } else {
    own(!d.jobId && !d.sourceId,'Stock receipts and adjustments cannot be posted as work-order costs.');
    cost=rate(d.unitCostCents ?? c.costCents,'Standard unit cost');
  }
  own(sum([runningUnits(movements),quantity])>=0,'Stock cannot become negative. Review or record a documented adjustment.');
  // Consumption yields positive cost, returns negative cost. Receipts and adjustments never create job expenses.
  const costCents = jobId && cost!==null ? product(-quantity,cost) : null;
  if(jobId && costCents!==null) sum([...knownCosts(s,jobId),costCents]);
  push(s,'movements',type,{kind,catalogId:c.id,storage,quantity,unitCostCents:cost,costCents,jobId,sourceId,reference,note},ctx,note);
}
function hasMaterialDuplicate(s,jobId,reference){
  if(!reference) return false;
  const key=reference.toLowerCase();
  return s.costs.some(r=>r.jobId===jobId&&r.kind==='material'&&r.reference?.toLowerCase()===key)
    || s.movements.some(r=>r.jobId===jobId&&r.reference?.toLowerCase()===key);
}
function knownCosts(s,id){
  return [...byJob(s.costs,id).filter(c=>c.kind!=='completeness' && c.amountCents!=null).map(c=>c.amountCents),
    ...byJob(s.movements,id).filter(m=>m.costCents!=null).map(m=>m.costCents)];
}
function addCost(s,type,d,ctx){
  const j=job(s,d.jobId);
  const note=str(d.note,'Explanation',true,500);
  own(j.status!=='cancelled'||type==='cost.reverse','Cannot enter new costs for a cancelled work order.');
  let kind=d.kind, amountCents=d.amountCents, sourceId=null;
  let professionalId=d.professionalId ?? null, minutes=d.minutes ?? null, rateCents=d.rateCents ?? null;
  let reference='', visitId=null;
  if(type==='cost.complete'||type==='cost.incomplete'){
    kind='completeness'; amountCents=null;
    own(!professionalId && minutes==null && rateCents==null,'Completeness does not accept labor details.');
  } else if(type==='cost.reverse'){
    const source=find(s.costs,d.sourceId,'Original cost');
    own(source.kind!=='completeness' && !source.sourceId && source.jobId===j.id,'Correction must refer to an original cost on the same work order.');
    own(note,'Cost correction requires an explanation.');
    own(!s.costs.some(c=>c.sourceId===source.id),'Original cost has already been reversed.');
    own(!professionalId && minutes==null && rateCents==null,'A reversal preserves the original details.');
    kind=source.kind; sourceId=source.id; amountCents=-source.amountCents; professionalId=source.professionalId; visitId=source.visitId ?? null;
    reference=ref(s.costs,d,c=>c.jobId===j.id);
  } else {
    own(expenseKinds.includes(kind),'Invalid cost category.');
    own(!s.movements.some(m=>m.id===d.sourceId),'Inventory consumption posts its own cost. It cannot also be entered as an expense.');
    own(!d.sourceId,'Use cost.reverse for linked corrections.');
    if(d.visitId != null) {
      const visit=find(s.visits,d.visitId,'Visit');
      own(kind==='labor' && visit.jobId===j.id && visit.status!=='cancelled' && visit.teamId && (visit.status==='completed'||billable(j)),
        'Visit costing requires an assigned, uncanceled visit on this work order and confirmation that the visit or work order is complete.');
      own(!professionalId||professionalId===visit.teamId,'Visit professional does not match.');
      own(visit.rateCents!=null,'Visit has no historical hourly cost; enter an explicitly sourced non-visit expense instead.');
      own(rateCents==null||rateCents===visit.rateCents,'Visit hourly cost must match its snapshot.');
      own(!s.costs.some(c=>c.visitId===visit.id&&!c.sourceId&&!s.costs.some(r=>r.sourceId===c.id)),'This visit already has a labor cost.');
      visitId=visit.id; professionalId=visit.teamId; rateCents=visit.rateCents;
      if(minutes!=null && visit.actualMinutes!=null && minutes!==visit.actualMinutes) own(note,'Explain why labor minutes differ from completed visit actuals.');
      minutes ??= visit.actualMinutes;
      own(minutes!=null,'Enter actual worked minutes. Scheduled duration is not substituted.');
    }
    if(professionalId) {
      own(kind==='labor','Only labor costs can reference a professional.');
      const person=find(s.team,professionalId,'Professional');
      rateCents ??= person.rateCents ?? person.costRateCents ?? null;
    }
    if(minutes!=null) {
      own(kind==='labor','Only labor costs support time-based calculation.');
      minutes=whole(minutes,'Minutes',1);
      rateCents=whole(rateCents,'Hourly cost');
      const computed=checked((BigInt(minutes)*BigInt(rateCents)+30n)/60n);
      if(amountCents!=null) own(amountCents===computed,'Entered amount does not match the historical hourly rate.');
      amountCents=computed;
    }
    amountCents=whole(amountCents,'Expense');
    reference=ref(s.costs,d,c=>c.jobId===j.id);
    if(kind==='material') own(!hasMaterialDuplicate(s,j.id,reference),'This material reference is already recorded as stock or an expense.');
  }
  if(amountCents!=null) sum([...knownCosts(s,j.id),amountCents]);
  push(s,'costs',type,{kind,jobId:j.id,amountCents,reference,note,professionalId,minutes,rateCents,sourceId,visitId,complete:type==='cost.complete'},ctx,note);
}

export function reduce(s,{type,data:d={}},{id,now}){
  const ctx={id,now};
  switch(type){
    case 'catalog.add': case 'catalog.update': saveCatalog(s,type,d,ctx); break;
    case 'catalog.archive': {
      const row=find(s.catalog,d.id,'Catalog item');
      row.archived = d.archived!==false;
      s.history.push({id:id(),at:now(),type,entityId:row.id,note:''}); break;
    }
    case 'stock.move': move(s,type,d,ctx); break;
    case 'cost.add': case 'cost.complete': case 'cost.incomplete': case 'cost.reverse': addCost(s,type,d,ctx); break;
    case 'invoice.add': {
      const j=job(s,d.jobId);
      own(billable(j),'Only completed work orders can be billed.');
      const amount=whole(d.amountCents,'Billing amount',1);
      const discount=whole(d.discountCents ?? 0,'Discount');
      own(amount>discount,'Net billed amount must be positive.');
      const capacity=whole(j.amountCents,'Work order amount');
      own(amount <= sum([capacity,-sumBilled(s,j.id),-activeDiscounts(byJob(s.invoices,j.id))]),'Billing exceeds the remaining work order amount.');
      push(s,'invoices',type,{kind:'invoice',jobId:j.id,customerId:j.customerId,locationId:j.locationId,amountCents:amount-discount,
        grossCents:amount,discountCents:discount,dueDate:dateOnly(d.dueDate),reference:ref(s.invoices,d)},ctx); break;
    }
    case 'invoice.credit': {
      const inv=find(s.invoices,d.invoiceId,'Invoice');
      own(inv.kind==='invoice','Only invoices can be credited.');
      const amount=whole(d.amountCents,'Credit amount',1);
      own(amount <= invNet(s,inv.id)-received(s,inv.id),'Credit exceeds outstanding; reverse the relevant receipt first if money was returned.');
      const note=str(d.note,'Explanation',false,500);
      push(s,'invoices',type,{kind:'credit',sourceId:inv.id,jobId:inv.jobId,customerId:inv.customerId,locationId:inv.locationId,amountCents:amount,
        reference:ref(s.invoices,d),note},ctx,note); break;
    }
    case 'receipt.add': {
      const inv=find(s.invoices,d.invoiceId,'Invoice');
      own(inv.kind==='invoice','Receipts must be associated with an invoice.');
      const amount=whole(d.amountCents,'Receipt amount',1);
      own(amount <= invNet(s,inv.id)-received(s,inv.id),'Receipt exceeds outstanding.');
      push(s,'receipts',type,{kind:'receipt',invoiceId:inv.id,jobId:inv.jobId,customerId:inv.customerId,
        locationId:inv.locationId,amountCents:amount,reference:ref(s.receipts,d)},ctx); break;
    }
    case 'receipt.reverse': {
      const source=find(s.receipts,d.receiptId,'Receipt');
      own(source.kind==='receipt','A receipt reversal must refer to the original receipt.');
      const amount=whole(d.amountCents,'Reversal amount',1);
      const prior=sum(s.receipts.filter(r=>r.sourceId===source.id).map(r=>r.amountCents));
      own(amount <= source.amountCents-prior,'Reversal exceeds available receipt balance.');
      const note=str(d.note,'Explanation',false,500);
      push(s,'receipts',type,{kind:'reversal',sourceId:source.id,invoiceId:source.invoiceId,jobId:source.jobId,customerId:source.customerId,
        locationId:source.locationId,amountCents:amount,reference:ref(s.receipts,d),note},ctx,note); break;
    }
    default: return false;
  }
  return true;
}

export function inventory(s){
  const totals=new Map();
  for(const m of s.movements){
    const key=JSON.stringify([m.catalogId,m.storage]);
    totals.set(key,sum([totals.get(key) ?? 0,m.quantity]));
  }
  const perCatalog=group([...totals].map(([key,quantity])=>{const [catalogId,storage]=JSON.parse(key);return {catalogId,storage,quantity};}),r=>r.catalogId);
  const out=[];
  for(const c of s.catalog){
    if(c.kind!=='material') continue;
    const rows=perCatalog.get(c.id)??[{storage:'Main',quantity:0}];
    for(const {storage,quantity} of rows){
      out.push({catalogId:c.id,name:c.name,sku:c.sku,storage,quantity,minimum:c.minimum,lowStock:quantity<=c.minimum&&!c.archived,
        currentStandardValueCents:c.costCents==null?null:product(quantity,c.costCents)});
    }
  }
  return out;
}

function percent(n,d) {
  if(d<=0) return null;
  const scaled=BigInt(n)*1_000_000n;
  const den=BigInt(d);
  const units=(scaled<0n?-1n:1n)*(((scaled<0n?-scaled:scaled)*2n+den)/(den*2n));
  return Number(units)/10_000;
}
function metricsFor(j,amounts,movements,invoices,receipts){
  const id=j.id;
  const lastCheck=amounts.findLast(c=>c.kind==='completeness');
  const returns=group(movements.filter(m=>m.kind==='return'),r=>r.sourceId);
  const assessed=lastCheck?.complete && !movements.some(m=>m.kind==='consume' && m.costCents==null &&
    sum((returns.get(m.id)??[]).map(r=>r.quantity)) < -m.quantity);
  const overheadCents=sum(amounts.filter(c=>c.kind==='overhead').map(r=>r.amountCents));
  const knownCostCents=sum([...amounts.filter(c=>c.kind!=='overhead'&&c.kind!=='completeness').map(c=>c.amountCents),
    ...movements.filter(m=>m.costCents!=null).map(m=>m.costCents)]);
  const actualCostCents=assessed?knownCostCents:null;
  const discountCents=activeDiscounts(invoices);
  const revenueCents=billable(j)&&j.amountCents!=null?sum([j.amountCents,-discountCents]):null;
  const billedCents=sum(invoices.map(lineNet)), receiptsCents=sum(receipts.map(receiptNet));
  const estimatedRevenueCents=j.amountCents ?? null, estimatedCostCents=j.estimatedCostCents ?? null;
  const estimatedResultCents=estimatedRevenueCents==null || estimatedCostCents==null?null:sum([estimatedRevenueCents,-estimatedCostCents]);
  const grossResultCents=revenueCents===null || actualCostCents===null?null:sum([revenueCents,-actualCostCents]);
  const operatingResultCents=grossResultCents==null?null:sum([grossResultCents,-overheadCents]);
  const unbilledCents=revenueCents===null?null:sum([revenueCents,-billedCents]);
  return {jobId:id,customerId:j.customerId,locationId:j.locationId,category:j.category??null,
    estimatedRevenueCents,estimatedCostCents,estimatedResultCents,revenueCents,recognizedRevenueCents:revenueCents,knownCostCents,actualCostCents,
    discountCents,overheadCents,operatingResultCents,grossResultCents,grossMarginPercent:grossResultCents===null?null:percent(grossResultCents,revenueCents),
    costVarianceCents:estimatedCostCents===null||actualCostCents===null?null:sum([actualCostCents,-estimatedCostCents]),
    billedCents,receiptsCents,outstandingCents:sum([billedCents,-receiptsCents]),unbilledCents,
    billingStatus:unbilledCents===null?'not_completed':unbilledCents===0?'fully_billed':billedCents?'partially_billed':'unbilled'};
}
export function jobMetrics(s,id){
  return metricsFor(job(s,id),byJob(s.costs,id),byJob(s.movements,id),byJob(s.invoices,id),byJob(s.receipts,id));
}
// A single linear indexing pass for reports/batches; avoid calling jobMetrics in a 100k-job loop.
export function jobMetricsAll(s,jobs=s.jobs){
  const cost=group(s.costs,r=>r.jobId), moves=group(s.movements,r=>r.jobId),
    invoices=group(s.invoices,r=>r.jobId), receipts=group(s.receipts,r=>r.jobId);
  return jobs.map(j=>metricsFor(j,cost.get(j.id)??[],moves.get(j.id)??[],invoices.get(j.id)??[],receipts.get(j.id)??[]));
}
function periodTest(from,to,zone) {
  if(!from&&!to) return () => true;
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  return (at) => {
    if(!at) return false;
    const d=at.length===10?at:formatter.format(new Date(at));
    return (!from||d>=from)&&(!to||d<=to);
  };
}
export function receivables(s,{today=null}={}){
  dateOnly(today);
  const credits=group(s.invoices.filter(r=>r.kind==='credit'),r=>r.sourceId);
  const receiptsByInvoice=group(s.receipts,r=>r.invoiceId);
  return s.invoices.filter(r=>r.kind==='invoice').map(invoice=>{
    const billedCents=sum([invoice.amountCents,...(credits.get(invoice.id)??[]).map(c=>-c.amountCents)]);
    const receivedCents=sum((receiptsByInvoice.get(invoice.id)??[]).map(receiptNet));
    const balanceCents=sum([billedCents,-receivedCents]);
    return {...invoice,billedCents,receivedCents,balanceCents,overdue:Boolean(today&&invoice.dueDate&&invoice.dueDate<today&&balanceCents>0)};
  });
}
export function financialSummary(s,{from=null,to=null,customerId,locationId,category}={}){
  dateOnly(from); dateOnly(to);
  own(!(from&&to&&from>to),'Start date must not follow end date.');
  const zone=s.settings?.zone || 'America/New_York';
  const jobs=s.jobs.filter(j=>(!customerId||j.customerId===customerId)&&(!locationId||j.locationId===locationId)&&(!category||j.category===category));
  const keys=new Set(jobs.map(j=>j.id));
  const invoiceRows=s.invoices.filter(r=>keys.has(r.jobId));
  const receiptRows=s.receipts.filter(r=>keys.has(r.jobId));
  const dateInPeriod=periodTest(from,to,zone);
  const inPeriod=r=>dateInPeriod(r.at);
  const recognized=jobs.filter(j=>billable(j)&&dateInPeriod(j.completedAt));
  const costGroups=group(s.costs,r=>r.jobId), movementGroups=group(s.movements,r=>r.jobId),
    invoiceGroups=group(invoiceRows,r=>r.jobId), receiptGroups=group(receiptRows,r=>r.jobId);
  const creditGroups=group(invoiceRows.filter(r=>r.kind==='credit'),r=>r.sourceId);
  const receiptInvoiceGroups=group(receiptRows,r=>r.invoiceId);
  const metrics=recognized.map(j=>metricsFor(j,costGroups.get(j.id)??[],movementGroups.get(j.id)??[],invoiceGroups.get(j.id)??[],receiptGroups.get(j.id)??[]));
  const missingCostJobs=metrics.filter(r=>r.actualCostCents==null).length;
  const incomplete=missingCostJobs>0 || metrics.some(r=>r.revenueCents==null);
  const recognizedRevenueCents=metrics.some(r=>r.revenueCents==null)?null:sum(metrics.map(r=>r.revenueCents));
  const resultCents=incomplete?null:sum(metrics.map(r=>r.grossResultCents));
  return {recognizedRevenueCents,resultCents,grossMarginPercent:resultCents===null?null:percent(resultCents,recognizedRevenueCents),
    missingCostJobs,actualCostCents:missingCostJobs?null:sum(metrics.map(r=>r.actualCostCents)),
    unbilledCents:metrics.some(r=>r.unbilledCents==null)?null:sum(metrics.map(r=>r.unbilledCents)),
    billedActivityCents:sum(invoiceRows.filter(inPeriod).map(lineNet)),cashActivityCents:sum(receiptRows.filter(inPeriod).map(receiptNet)),
    issuanceCohortBalanceCents:sum(invoiceRows.filter(r=>r.kind==='invoice'&&inPeriod(r)).map(r=>sum([r.amountCents,...(creditGroups.get(r.id)??[]).map(c=>-c.amountCents),...(receiptInvoiceGroups.get(r.id)??[]).map(x=>-receiptNet(x))]))),
    outstandingCents:sum([...invoiceRows.map(lineNet),...receiptRows.map(r=>-receiptNet(r))])};
}

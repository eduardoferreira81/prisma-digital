import {priceScenario} from './quote-scenarios.mjs';
const statuses = {
  draft: ['scheduled','in_progress','cancelled'],
  scheduled: ['assigned','in_progress','cancelled'],
  assigned: ['in_progress','on_hold','cancelled'],
  in_progress: ['on_hold','completed','cancelled'],
  on_hold: ['in_progress','cancelled'],
  completed: [],
  billed: [],
  cancelled: [],
};
const lineKinds = ['labor','material','equipment','subcontractor','travel','other'];
const clean = (x, name, required=false, max=10000) => {
  if (x == null && !required) return '';
  if (typeof x !== 'string' || x.trim().length > max || (required && !x.trim())) throw Error('Invalid '+name);
  return x.trim();
};
const label = (x,n) => clean(x,n,true,250);
const integer = (x,n,max=Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(x) || x < 0 || x > max) throw Error('Invalid '+n);
  return x;
};
const optionalInt = (x,n,max) => x == null ? null : integer(x,n,max);
const exact = (x,n) => {
  if(x > BigInt(Number.MAX_SAFE_INTEGER) || x < 0n) throw Error(n+' exceeds supported range');
  return Number(x);
};
const norm = x => x.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
const find = (s,t,id) => {
  const row=s[t].find(r=>r.id===id);
  if (!row) throw Error('Unknown '+t+' reference');
  return row;
};
const enumValue = (x, list, n) => {
  if(!list.includes(x)) throw Error('Invalid '+n);
  return x;
};
const date = (x,n) => {
  if(x==null || x==='') return null;
  if(typeof x!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(x) || !Number.isFinite(Date.parse(x)) || new Date(x).toISOString().slice(0,10)!==x) throw Error('Invalid '+n);
  return x;
};
const instant = (x,n) => {
  if(x==null || x==='') return null;
  if(typeof x!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/.test(x) || !Number.isFinite(Date.parse(x))) throw Error('Invalid '+n);
  date(x.slice(0,10),n);
  if(Number(x.slice(11,13))>23 || Number(x.slice(14,16))>59) throw Error('Invalid '+n);
  return new Date(x).toISOString();
};
const flagRecord = (s,c,type,entityId,note,extra={}) => s.history.push({id:c.id(),at:c.now(),type,entityId,note,...extra});
const optionalRef = (s,table,id) => id == null ? null : find(s,table,id).id;
const array = (x,n,max) => {
  if(!Array.isArray(x) || x.length>max) throw Error('Invalid '+n);
  return x;
};
const refs = (s,ids=[]) => [...new Set(array(ids,'attachment references',500).map(id=>find(s,'attachments',id).id))];
function customerPlace(s,d,{allowArchived=false}={}) {
  const customer=find(s,'customers',d.customerId);
  const location=find(s,'locations',d.locationId);
  if(location.customerId!==customer.id) throw Error('Location does not belong to customer');
  if(!allowArchived && (customer.archivedAt || location.archivedAt)) throw Error('Customer or location is archived');
  return {customerId:customer.id,locationId:location.id};
}
function contacts(input=[]) {
  return array(input,'contacts',100).map(r=>{
    const name=label(r?.name,'contact name'), email=clean(r.email,'contact email',false,250);
    if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Invalid contact email');
    return {name,email,phone:clean(r.phone,'contact phone',false,80),role:clean(r.role,'contact role',false,120)};
  });
}
function duplicateCustomer(s,name,billingAddress,people,except=null) {
  const duplicate=s.customers.some(r=>{
    if(r.id===except) return false;
    const sameName=norm(r.name)===norm(name);
    const sameAddress=billingAddress && r.billingAddress && norm(r.billingAddress)===norm(billingAddress);
    const overlap=people.some(c=>c.email && (r.contacts??[]).some(p=>norm(p.email||'')===norm(c.email)));
    return sameName && (overlap || sameAddress || !billingAddress || !r.billingAddress);
  });
  if(duplicate) throw Error('Possible duplicate customer; check active and archived customer records');
}
function line(s,input) {
  if (!input || typeof input!=='object' || Array.isArray(input)) throw Error('Invalid estimate line');
  const stock=input.catalogId ? find(s,'catalog',input.catalogId) : null;
  if(stock?.archived || stock?.archivedAt || stock?.active===false) throw Error('Catalog entry is archived');
  const catalogId=stock?.id ?? input.catalogId ?? null;
  const description=label(input.description ?? stock?.name ?? stock?.title ?? stock?.description,'line description');
  const rawKind=input.kind ?? stock?.kind ?? 'other';
  const kind=enumValue(({service:'other',materials:'material',subcontractors:'subcontractor'})[rawKind]??rawKind,lineKinds,'line type');
  const qty = input.quantity ?? 1;
  if (!['string','number'].includes(typeof qty) || !/^\d{1,7}(?:\.\d{1,3})?$/.test(String(qty))) throw Error('Invalid quantity (maximum three decimal places)');
  const [whole,decimal='']=String(qty).split('.');
  const quantityThousandths=Number(whole)*1000+Number(decimal.padEnd(3,'0'));
  if(!quantityThousandths || quantityThousandths>1000000000) throw Error('Line quantity must be positive and at most 1,000,000');
  const quantity=quantityThousandths/1000;
  const extended=unitPrice => (BigInt(unitPrice)*BigInt(quantityThousandths)+500n)/1000n;
  const unitCostCents=optionalInt(Object.hasOwn(input,'unitCostCents') ? input.unitCostCents : stock?.unitCostCents ?? stock?.costCents,'unit cost');
  const unitPriceCents=integer(input.unitPriceCents ?? stock?.unitPriceCents ?? stock?.priceCents ?? stock?.sellCents,'unit selling price');
  const unit=label(input.unit ?? stock?.unit ?? 'each','line unit');
  if(input.taxable!=null && typeof input.taxable!=='boolean') throw Error('Invalid line taxability');
  return {catalogId,description,kind,unit,quantity,quantityThousandths,unitCostCents,unitPriceCents,taxable:input.taxable??true,
    costCents:unitCostCents==null ? null : exact(extended(unitCostCents),'Line cost'),
    sellCents:exact(extended(unitPriceCents),'Line price')};
}
export function priceEstimate(lines,{discountCents=0,taxBps=0,contingencyCents=0}={}) {
  array(lines,'line items',1000);
  integer(discountCents,'discount');
  integer(contingencyCents,'contingency');
  integer(taxBps,'tax rate in basis points',10000);
  const sum=(key,rows=lines)=>rows.reduce((a,r)=>a+BigInt(integer(r[key],key)),0n);
  const subtotal=sum('sellCents'), beforeDiscount=subtotal+BigInt(contingencyCents);
  if (BigInt(discountCents)>beforeDiscount) throw Error('Discount exceeds price before tax');
  const preTax=beforeDiscount-BigInt(discountCents);
  const taxableBefore=sum('sellCents',lines.filter(r=>r.taxable))+BigInt(contingencyCents);
  // Allocate an estimate-level discount pro rata; round once for tax after allocation.
  const taxDenominator=10000n*beforeDiscount;
  const taxNumerator=taxableBefore*preTax*BigInt(taxBps);
  const tax=beforeDiscount ? (taxNumerator+taxDenominator/2n)/taxDenominator : 0n;
  const estimatedCostCents=!lines.length || lines.some(r=>r.costCents==null) ? null : exact(sum('costCents'),'Estimated cost');
  const amountCents=exact(preTax,'Pre-tax price');
  const estimatedResultCents=estimatedCostCents==null ? null : amountCents-estimatedCostCents;
  return {subtotalCents:exact(subtotal,'Subtotal'),discountCents,taxBps,contingencyCents,amountCents,taxCents:exact(tax,'Tax'),totalCents:exact(preTax+tax,'Total'),
    estimatedCostCents,estimatedResultCents,margin:amountCents && estimatedResultCents!=null ? estimatedResultCents/amountCents : null,
    markup:estimatedCostCents && estimatedResultCents!=null ? estimatedResultCents/estimatedCostCents : null};
}
function pricing(s,d,prior=null) {
  const lines=Object.hasOwn(d,'lines') ? array(d.lines,'line items',1000).map(r=>line(s,r)) : prior?.lines??[];
  const get = k => Object.hasOwn(d,k) ? d[k]??0 : prior?.[k];
  return {lines,...priceEstimate(lines,{taxBps:get('taxBps'),discountCents:get('discountCents'),contingencyCents:get('contingencyCents')})};
}
// Format 1 stays immutable on legacy revisions. Format 2 uses 1–3 independent required groups.
function configuredQuote(s,d,baseLines){
  if(Object.hasOwn(d,'groups')){
    if(Object.hasOwn(d,'options'))throw Error('Specify quote groups or legacy alternatives, not both.');
    const groups=array(d.groups,'quote groups',3),extras=array(d.extras??[],'quote extras',50);
    if(!groups.length)throw Error('Enter an alternative group.');
    const out=groups.map((g,i)=>{
      const options=array(g?.options,'quote alternatives',6);
      if(options.length<2)throw Error('Enter at least two alternatives in every group.');
      return {id:'group-'+i,label:label(g?.label,'group name'),options:options.map((o,j)=>{
        const rows=array(o?.lines??[o?.line],'option lines',250);
        if(!rows.length)throw Error('Each alternative needs at least one line.');
        return {id:'g'+i+'-option-'+j,label:label(o?.label,'alternative label'),lines:rows.map((r,k)=>({id:'g'+i+'-o'+j+'-line-'+k,entry:line(s,r)}))};
      })};
    });
    return {format:2,base:baseLines.map((entry,i)=>({id:'base-'+i,entry})),groups:out,
      extras:extras.map((input,i)=>({id:'extra-'+i,entry:line(s,input)}))};
  }
  const options=array(d.options,'quote alternatives',6),extras=array(d.extras??[],'quote extras',50);
  if(options.length<2) throw Error('Enter at least two alternatives.');
  const choices=options.map((o,i)=>{
    const rows=array(o?.lines??[o?.line],'option lines',250);
    if(!rows.length)throw Error('Each alternative needs at least one line.');
    return {id:'option-'+i,label:label(o?.label,'alternative label'),
      lines:rows.map((r,j)=>({id:j===0?'choice-'+i:'choice-'+i+'-'+j,entry:line(s,r)}))};
  });
  if(new Set(choices.map(o=>norm(o.label))).size!==choices.length) throw Error('Alternative labels must be distinct.');
  return {format:1,base:baseLines.map((entry,i)=>({id:'base-'+i,entry})), choices,
    extras:extras.map((input,i)=>({id:'extra-'+i,entry:line(s,input)}))};
}
export function quoteGroups(q){
  return q?.format===1?[{id:'main',label:'Alternatives',options:q.choices}]:q?.format===2?q.groups:[];
}
export function scenarioPrice(q,selection,terms){
  const groups=quoteGroups(q);
  if(!groups?.length || !selection || !Array.isArray(selection.options) || !Array.isArray(selection.extras)) throw Error('Explicit quote selections are required.');
  const usable=(r,optional=false)=>({id:r.id,qty:1,quantityThousandths:r.entry.quantityThousandths,
    unitPriceCents:r.entry.unitPriceCents,unitCostCents:r.entry.unitCostCents,optional});
  const priced=priceScenario({lines:[...q.base.map(r=>usable(r)),...q.extras.map(r=>usable(r,true))],
    groups:groups.map(g=>({id:g.id,required:true,options:g.options.map(o=>({id:o.id,lines:o.lines.map(r=>usable(r))}))}))},selection,{computeMargin:false});
  const all=new Map([...q.base,...q.extras,...groups.flatMap(g=>g.options.flatMap(o=>o.lines))].map(r=>[r.id,r.entry]));
  const lines=priced.lines.map(r=>all.get(r.id)), totals=priceEstimate(lines,terms);
  if(totals.subtotalCents!==priced.priceCents || totals.estimatedCostCents!==priced.costCents) throw Error('Quote amount failed reconciliation.');
  return {lines,...totals};
}
export function quoteCombinations(q){
  return quoteGroups(q).reduce((rows,g)=>rows.flatMap(r=>g.options.map(o=>[...r,o])),[[]]);
}
function verifyQuoteTerms(q,terms){
  if(q.format===1){
    for(const o of q.choices) scenarioPrice(q,{options:[o.id],extras:[]},terms);
    return;
  }
  // Each option and add-on contributes nonnegative price/cost. Once the
  // discount is valid without extras, adding extras can only increase total
  // sale, aggregate known cost and tax under priceEstimate's pro-rata formula.
  const entries=a=>a.map(x=>x.entry);
  const base=entries(q.base),extra=entries(q.extras), groups=quoteGroups(q);
  for(const choices of quoteCombinations(q)){
    const mandatory=[...base,...choices.flatMap(o=>entries(o.lines))];
    priceEstimate(mandatory,terms);
    const all=[...mandatory,...extra];
    priceEstimate(all,terms);
    if(all.reduce((n,x)=>n+BigInt(x.costCents??0),0n)>BigInt(Number.MAX_SAFE_INTEGER))
      throw Error('Quote known costs exceed supported range.');
  }
}
function cleanQuoteRevision(r, c, before, reason, values) {
  r.revisions.push({version:r.version,at:c.now(),reason,snapshot:structuredClone(before)});
  Object.assign(r,values,{status:'draft',version:r.version+1,acceptedAt:null});
}
function verifyQuoteLine(entry) {
  const normalized=line({catalog:[]},{...entry,catalogId:null});
  normalized.catalogId=entry.catalogId;
  if(JSON.stringify(normalized)!==JSON.stringify(entry) || (entry.catalogId!=null && typeof entry.catalogId!=='string')) throw Error('Invalid historical quote line.');
}
function verifyQuoteStructure(q){
  if(![1,2].includes(q.format)||!Array.isArray(q.base)||q.base.length>1000||
     !Array.isArray(q.extras)||q.extras.length>50)throw Error('Invalid saved quote options.');
  const groups=quoteGroups(q);
  const labels=new Set();
  if(!Array.isArray(groups)||!groups.length||groups.length>3)throw Error('Invalid saved quote groups.');
  let count=q.base.length+q.extras.length;
  for(const [i,g] of groups.entries()){
    const name=norm(label(g?.label,'group name'));
    if(labels.has(name)||g.id!==(q.format===1?'main':'group-'+i)||
       !Array.isArray(g.options)||g.options.length<2||g.options.length>6)throw Error('Invalid or duplicate quote group.');
    labels.add(name);
    const names=new Set();
    for(const [j,o] of g.options.entries()){
      const title=norm(label(o?.label,'alternative label'));
      if(names.has(title)||o.id!==(q.format===1?'option-'+j:'g'+i+'-option-'+j)||
        !Array.isArray(o.lines)||!o.lines.length||o.lines.length>250||
        o.lines.some((l,k)=>l?.id!==(q.format===1?(k===0?'choice-'+j:'choice-'+j+'-'+k):'g'+i+'-o'+j+'-line-'+k)))
        throw Error('Invalid saved quote option identifiers or duplicate alternative names.');
      names.add(title);count+=o.lines.length;
    }
  }
  if(count>1000||q.base.some((a,i)=>a?.id!=='base-'+i)||q.extras.some((a,i)=>a?.id!=='extra-'+i))
    throw Error('Invalid quote lines or more than 1,000 lines across alternatives.');
  for(const {entry} of [...q.base,...q.extras,...groups.flatMap(g=>g.options.flatMap(o=>o.lines))])verifyQuoteLine(entry);
}
function verifyQuoteRecord(r) {
  if(r.quote==null) {
    if(r.quoteSelection!=null) throw Error('Quote selection has no options.');
    return;
  }
  const q=r.quote;
  verifyQuoteStructure(q);
  verifyQuoteTerms(q,r);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const selected=['accepted','converted'].includes(r.status);
  if(!(selected||r.status==='draft') || selected!==(r.quoteSelection!=null)) throw Error('Invalid saved quote acceptance.');
  const expected=selected?scenarioPrice(q,r.quoteSelection,r):{lines:q.base.map(x=>x.entry),...priceEstimate(q.base.map(x=>x.entry),{...r,discountCents:0})};
  for(const [k,v] of Object.entries(expected)){
    // The discount is applied only to a complete selection; draft totals are base-only.
    if(!selected&&k==='discountCents') continue;
    if(!same(r[k],v)) throw Error('Saved quote totals or selected lines do not reconcile.');
  }
}
export function validateQuoteManifest(s){
  const bundles=s.settings?.estimatePackages;
  if(bundles!==undefined){
    array(bundles,'estimate packages',100);
    const names=new Set(),ids=new Set();
    for(const b of bundles){
      if(typeof b?.id!=='string'||!b.id||ids.has(b.id)||names.has(norm(label(b.name,'package name'))))throw Error('Invalid or duplicate estimate package.');
      ids.add(b.id);names.add(norm(b.name));array(b.lines,'package lines',250);
      if(!b.lines.length)throw Error('Empty estimate package.');
      for(const entry of b.lines)verifyQuoteLine(entry);
      priceEstimate(b.lines);
    }
  }
  const jobs=new Map();
  for(const j of s.jobs) if(j.estimateId){const group=jobs.get(j.estimateId)??[];group.push(j);jobs.set(j.estimateId,group);}
  for(const r of s.estimates){
    verifyQuoteRecord(r);
    for(const h of r.revisions??[]) if(h?.snapshot) verifyQuoteRecord(h.snapshot);
    if(r.quote==null)continue;
    const group=jobs.get(r.id)??[];
    if(r.status==='converted'){
      const j=group[0];
      if(group.length!==1 || j.id!==r.jobId || j.estimateVersion!==r.version || j.amountCents!==r.amountCents || j.estimatedCostCents!==r.estimatedCostCents ||
        JSON.stringify(j.estimateLines)!==JSON.stringify(r.lines)) throw Error('Converted quote does not match its only work order.');
    }else if(group.length||r.jobId)throw Error('Unconverted quote has a work order.');
  }
  return s;
}
function addEstimate(s,c,d,request=null) {
  const place=customerPlace(s,d);
  const row={id:c.id(),...place,title:label(d.title,'estimate title'),scope:clean(d.scope,'scope'),createdAt:c.now(),
    status:'draft',version:1,revisions:[],requestId:request?.id??null,jobId:null,...pricing(s,d)};
  s.estimates.push(row);
  flagRecord(s,c,'estimate.add',row.id,'Estimate created');
  return row;
}
function addJob(s,c,d,{request=null,estimate=null}={}) {
  const place=customerPlace(s,d);
  const assetId=optionalRef(s,'assets',d.assetId);
  if(assetId) {
    const a=find(s,'assets',assetId);
    if(a.locationId!==place.locationId || (a.customerId && a.customerId!==place.customerId)) throw Error('Asset does not belong to service location');
  }
  const maintenancePlanId=optionalRef(s,'plans',d.maintenancePlanId), maintenanceDate=date(d.maintenanceDate,'maintenance date');
  const maintenanceDueDate=date(d.maintenanceDueDate,'maintenance due date');
  if(Boolean(maintenancePlanId)!==Boolean(maintenanceDate) || (maintenanceDueDate && !maintenancePlanId)) throw Error('Maintenance plan and occurrence date are required together');
  if(maintenancePlanId) {
    const p=find(s,'plans',maintenancePlanId);
    if(p.customerId!==place.customerId || p.locationId!==place.locationId || (p.assetId && p.assetId!==assetId)) throw Error('Maintenance plan does not match work order');
    if(s.jobs.some(j=>j.maintenancePlanId===maintenancePlanId && j.maintenanceDate===maintenanceDate)) throw Error('Duplicate maintenance occurrence');
  }
  const row={id:c.id(),...place,title:label(d.title,'work order title'),status:'draft',createdAt:c.now(),
    scope:clean(d.scope,'scope'),notes:clean(d.notes,'notes'),category:clean(d.category,'category',false,120)||null,
    amountCents:optionalInt(estimate ? estimate.amountCents : d.amountCents,'estimated revenue'),
    estimatedCostCents:optionalInt(estimate ? estimate.estimatedCostCents : d.estimatedCostCents,'estimated cost'),
    estimatedMinutes:optionalInt(d.estimatedMinutes,'estimated minutes',10000000),
    actualMinutes:null,assetId,maintenancePlanId,maintenanceDate,maintenanceDueDate,requestId:request?.id??null,estimateId:estimate?.id??null,
    estimateVersion:estimate?.version??null,
    estimateLines:estimate ? estimate.lines.map(r=>({...r})) : [],
    attachmentIds:refs(s,d.attachmentIds),checklist:checklist(d.checklist),startedAt:null,completedAt:null,
    acknowledgment:null,completionNote:'',statusHistory:[]};
  row.statusHistory.push({status:'draft',at:row.createdAt,note:'Created'});
  s.jobs.push(row);
  flagRecord(s,c,'job.add',row.id,'Work order created');
  return row;
}
function checklist(input=[]) {
  return array(input,'checklist',150).map(r=>{
    if(typeof r==='string') return {label:label(r,'checklist item'),required:false,done:false};
    if(!r || typeof r!=='object' || (r.required!=null && typeof r.required!=='boolean') || (r.done!=null && typeof r.done!=='boolean')) throw Error('Invalid checklist item');
    return {label:label(r.label,'checklist item'),required:r.required??false,done:r.done??false};
  });
}
export function getJobVisits(s,jobId) {
  return s.visits.filter(v=>v.jobId===jobId);
}
function transition(s,c,job,status,note='',completion=null) {
  if(!Object.hasOwn(statuses,status) || !statuses[job.status]?.includes(status)) throw Error('Invalid work order transition');
  if(status==='cancelled' || status==='on_hold') note=label(note,'transition reason');
  if(status==='scheduled' && !getJobVisits(s,job.id).some(v=>v.status!=='cancelled')) throw Error('Schedule an active visit first');
  if(status==='assigned' && !getJobVisits(s,job.id).some(v=>v.status!=='cancelled' && v.teamId)) throw Error('Assign a professional to an active visit first');
  const before=job.status, at=c.now();
  if(status==='in_progress' && !job.startedAt) job.startedAt=at;
  if(status==='completed') {
    if(job.checklist.some(i=>i.required && !i.done)) throw Error('Complete required checklist items before closing work');
    job.completedAt=at;
    if(completion) Object.assign(job,completion);
  }
  job.status=status;
  job.statusHistory.push({status,at,note});
  flagRecord(s,c,'job.transition',job.id,note||before+' → '+status,{before,after:status});
}
function requestRow(s,c,d) {
  return {id:c.id(),...customerPlace(s,d),title:label(d.title,'request title'),description:clean(d.description,'description'),
    priority:enumValue(d.priority??'normal',['low','normal','high','urgent'],'request priority'),source:clean(d.source,'source',false,120),
    preferredAt:instant(d.preferredAt,'preferred appointment'),followUpDate:date(d.followUpDate,'follow-up date'),createdAt:c.now(),
    status:'open',attachmentIds:refs(s,d.attachmentIds),estimateId:null,jobId:null};
}
function acknowledgment(c, input) {
  if (input==null) return null;
  return {name:label(input.name,'acknowledgment name'),note:clean(input.note,'acknowledgment note'),recordedAt:c.now(),method:'manual_record'};
}
export function reduce(s,{type,data:d={}},c) {
  switch(type) {
    case 'customer.add': {
      const name=label(d.name,'customer name'), billingAddress=clean(d.billingAddress,'billing address'), people=contacts(d.contacts);
      duplicateCustomer(s,name,billingAddress,people);
      const row={id:c.id(),name,kind:enumValue(d.kind??'residential',['residential','commercial'],'customer type'),contacts:people,
        notes:clean(d.notes,'customer notes'),billingAddress,attachmentIds:refs(s,d.attachmentIds),createdAt:c.now(),archivedAt:null};
      s.customers.push(row); flagRecord(s,c,type,row.id,'Customer created'); return true;
    }
    case 'customer.edit': {
      const r=find(s,'customers',d.customerId);
      if(r.archivedAt) throw Error('Customer is archived');
      const name=d.name===undefined?r.name:label(d.name,'customer name');
      const billingAddress=d.billingAddress===undefined?r.billingAddress:clean(d.billingAddress,'billing address');
      const people=d.contacts===undefined?r.contacts:contacts(d.contacts);
      duplicateCustomer(s,name,billingAddress,people,r.id);
      Object.assign(r,{name,billingAddress,contacts:people,kind:d.kind===undefined?r.kind:enumValue(d.kind,['residential','commercial'],'customer type'),
        notes:d.notes===undefined?r.notes:clean(d.notes,'customer notes'),attachmentIds:d.attachmentIds===undefined?r.attachmentIds:refs(s,d.attachmentIds)});
      flagRecord(s,c,type,r.id,'Customer details edited'); return true;
    }
    case 'customer.archive':
    case 'customer.restore': {
      const r=find(s,'customers',d.customerId), reason=label(d.reason,'reason');
      if(Boolean(r.archivedAt)!==(type==='customer.restore')) throw Error('Customer already has that state');
      r.archivedAt=type==='customer.archive'?c.now():null; flagRecord(s,c,type,r.id,reason); return true;
    }
    case 'location.add': {
      const customer=find(s,'customers',d.customerId);
      if(customer.archivedAt) throw Error('Customer is archived');
      const name=label(d.name,'location name'), address=label(d.address,'address');
      if(s.locations.some(r=>r.customerId===customer.id && norm(r.name)===norm(name) && norm(r.address)===norm(address))) throw Error('Duplicate service location');
      const row={id:c.id(),customerId:customer.id,name,address,notes:clean(d.notes,'location notes'),archivedAt:null,createdAt:c.now()};
      s.locations.push(row); flagRecord(s,c,type,row.id,'Service location created'); return true;
    }
    case 'request.add': {
      const row=requestRow(s,c,d); s.requests.push(row); flagRecord(s,c,type,row.id,'Request received'); return true;
    }
    case 'request.update': {
      const r=find(s,'requests',d.requestId);
      if(!['open','follow_up','closed'].includes(r.status)) throw Error('Converted request cannot be edited');
      if(d.status!=null) {
        const status=enumValue(d.status,['open','follow_up','closed'],'request status');
        if(status==='closed') label(d.reason,'closure reason');
        r.status=status;
      }
      if(Object.hasOwn(d,'description')) r.description=clean(d.description,'description');
      if(Object.hasOwn(d,'priority')) r.priority=enumValue(d.priority,['low','normal','high','urgent'],'request priority');
      if(Object.hasOwn(d,'followUpDate')) r.followUpDate=date(d.followUpDate,'follow-up date');
      if(Object.hasOwn(d,'preferredAt')) r.preferredAt=instant(d.preferredAt,'preferred appointment');
      if(Object.hasOwn(d,'attachmentIds')) r.attachmentIds=refs(s,d.attachmentIds);
      flagRecord(s,c,type,r.id,clean(d.reason,'reason')||'Request updated'); return true;
    }
    case 'request.convert': {
      const r=find(s,'requests',d.requestId);
      if(r.estimateId || r.jobId || !['open','follow_up'].includes(r.status)) throw Error('Request cannot be converted twice or after closure');
      const to=enumValue(d.to,['estimate','job'],'conversion target');
      const common={...d,customerId:r.customerId,locationId:r.locationId,title:r.title,scope:d.scope??r.description,attachmentIds:r.attachmentIds};
      if(to==='estimate') r.estimateId=addEstimate(s,c,common,r).id;
      else r.jobId=addJob(s,c,common,{request:r}).id;
      r.status='converted'; flagRecord(s,c,type,r.id,'Converted to '+to); return true;
    }
    case 'estimate.add': addEstimate(s,c,d); return true;
    case 'estimate.save-package': {
      const r=find(s,'estimates',d.estimateId);
      if(d.version!==r.version)throw Error('Reopen the current estimate before saving a package.');
      const lines=r.quote?.base.map(x=>x.entry)??r.lines, name=label(d.name,'package name');
      const packages=s.settings.estimatePackages??[];
      if(!lines.length||lines.length>250||packages.length>=100)throw Error('A package needs 1–250 lines; the workspace limit is 100 packages.');
      if(packages.some(x=>norm(x.name)===norm(name)))throw Error('A package already uses this name.');
      s.settings.estimatePackages=[...packages,{id:c.id(),name,lines:structuredClone(lines)}];
      flagRecord(s,c,type,r.id,'Reusable package saved: '+name);return true;
    }
    case 'estimate.apply-package': {
      const r=find(s,'estimates',d.estimateId);
      if(r.status!=='draft'||r.quote||r.jobId||d.version!==r.version)throw Error('Apply packages only to a current standard draft before adding alternatives.');
      const b=(s.settings.estimatePackages??[]).find(x=>x.id===d.packageId);
      if(!b)throw Error('Choose an existing estimate package.');
      const lines=[...r.lines,...structuredClone(b.lines)], totals=priceEstimate(lines,r);
      const {revisions,...before}=r,reason='Package added: '+b.name;
      cleanQuoteRevision(r,c,before,reason,{lines,...totals});
      flagRecord(s,c,type,r.id,reason);return true;
    }
    case 'estimate.options': {
      const r=find(s,'estimates',d.estimateId);
      if(r.jobId || !['draft','accepted'].includes(r.status) || d.version!==r.version) throw Error('This estimate version cannot be revised.');
      const reason=label(d.reason,'revision reason');
      const q=configuredQuote(s,d,r.quote?.base.map(x=>x.entry)??r.lines);
      const terms=Object.fromEntries(['discountCents','taxBps','contingencyCents'].map(k=>[k,Object.hasOwn(d,k)?d[k]:r[k]]));
      verifyQuoteStructure(q);verifyQuoteTerms(q,terms);
      const {revisions,...before}=r, lines=q.base.map(x=>x.entry);
      const totals=priceEstimate(lines,{...terms,discountCents:0});
      const scope=Object.hasOwn(d,'scope')?clean(d.scope,'scope'):r.scope;
      cleanQuoteRevision(r,c,before,reason,{...totals,discountCents:terms.discountCents,scope,lines,quote:q,quoteSelection:null});
      flagRecord(s,c,type,r.id,reason); return true;
    }
    case 'estimate.accept-options': {
      const r=find(s,'estimates',d.estimateId);
      if(r.status!=='draft'||r.jobId||!r.quote||d.version!==r.version) throw Error('Only the current, unconverted draft may be accepted.');
      const selected=scenarioPrice(r.quote,d.selection,r);
      Object.assign(r,selected,{status:'accepted',acceptedAt:c.now(),quoteSelection:structuredClone(d.selection)});
      flagRecord(s,c,type,r.id,'Option acceptance recorded manually',{version:r.version,selection:structuredClone(d.selection)});
      return true;
    }
    case 'estimate.revise': {
      const r=find(s,'estimates',d.estimateId);
      if(r.jobId || r.status==='converted') throw Error('Converted estimate is locked');
      if(r.quote) throw Error('Use the option revision action for this estimate.');
      const reason=label(d.reason,'revision reason'), price=pricing(s,d,r);
      const scope=d.scope===undefined?r.scope:clean(d.scope,'scope'), title=d.title===undefined?r.title:label(d.title,'estimate title');
      const {revisions,...before}=r;
      const at=c.now();
      r.revisions.push({version:r.version,at,reason,snapshot:{...before,lines:r.lines.map(i=>({...i}))}});
      Object.assign(r,price,{scope,title,status:'draft',version:r.version+1,acceptedAt:null});
      flagRecord(s,c,type,r.id,reason); return true;
    }
    case 'estimate.accept': {
      const r=find(s,'estimates',d.estimateId);
      if(r.quote || r.status!=='draft' || r.jobId || r.lines.length===0) throw Error('Only an unconverted draft with line items can be accepted');
      r.status='accepted'; r.acceptedAt=c.now(); flagRecord(s,c,type,r.id,'Acceptance recorded manually'); return true;
    }
    case 'estimate.convert': {
      const r=find(s,'estimates',d.estimateId);
      if(r.status!=='accepted' || r.jobId) throw Error('Estimate must be accepted and not already converted');
      if(r.quote) verifyQuoteRecord(r);
      const request=r.requestId ? find(s,'requests',r.requestId) : null;
      if(request?.jobId) throw Error('Source request is already linked to a work order');
      const j=addJob(s,c,{...d,customerId:r.customerId,locationId:r.locationId,title:r.title,scope:d.scope??r.scope,attachmentIds:d.attachmentIds??request?.attachmentIds},{request,estimate:r});
      r.status='converted'; r.jobId=j.id; if(request) request.jobId=j.id;
      flagRecord(s,c,type,r.id,'Accepted estimate converted to work order'); return true;
    }
    case 'job.add': addJob(s,c,d); return true;
    case 'job.transition': {
      const j=find(s,'jobs',d.jobId);
      if(d.status==='billed') throw Error('Billing status comes from billing records');
      transition(s,c,j,d.status,clean(d.reason,'transition reason')); return true;
    }
    case 'job.complete': {
      const j=find(s,'jobs',d.jobId);
      transition(s,c,j,'completed','Work completion recorded',{
        actualMinutes:d.actualMinutes===undefined?j.actualMinutes:optionalInt(d.actualMinutes,'actual minutes',10000000),
        completionNote:clean(d.completionNote,'completion note'),acknowledgment:acknowledgment(c,d.acknowledgment)});
      return true;
    }
    case 'job.correct': {
      const j=find(s,'jobs',d.jobId), reason=label(d.reason,'correction reason');
      if(j.status==='cancelled') throw Error('Cancelled work order is locked');
      const keys=['scope','notes','actualMinutes','completionNote','checklist','attachmentIds','acknowledgment'];
      const patch={};
      for(const key of keys) if(Object.hasOwn(d,key)) {
        if(key==='actualMinutes') patch[key]=optionalInt(d[key],'actual minutes',10000000);
        else if(key==='checklist') patch[key]=checklist(d[key]);
        else if(key==='attachmentIds') patch[key]=refs(s,d[key]);
        else if(key==='acknowledgment') patch[key]=acknowledgment(c,d[key]);
        else patch[key]=clean(d[key],key);
      }
      if(!Object.keys(patch).length) throw Error('No supported correction supplied');
      if(j.completedAt && patch.checklist?.some(i=>i.required && !i.done)) throw Error('Completed work cannot have incomplete required checklist items');
      const before=Object.fromEntries(Object.keys(patch).map(k=>[k,j[k]]));
      Object.assign(j,patch); flagRecord(s,c,type,j.id,reason,{before,after:patch}); return true;
    }
    default: return false;
  }
}

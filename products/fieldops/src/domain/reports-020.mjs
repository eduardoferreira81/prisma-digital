import {encodeCsv,report as legacyReport,reportKeys as legacyKeys,reportAudiences as legacyAudiences} from './extras.mjs';
import {purchaseBalances,purchaseProgress} from './procurement.mjs';
import {scanStockControls,onOrderByLocation} from './stock-control.mjs';

const newTitles = {
  'purchase-commitments':'Purchase Commitments',
  'supplier-stock-ledger':'Supplier Receipts & Returns',
  'stock-availability':'Stock Availability'
};
export const reportKeys=Object.freeze({...legacyKeys,...newTitles});
export const reportAudiences=Object.freeze({...legacyAudiences,...Object.fromEntries(Object.keys(newTitles).map(k=>[k,'internal']))});
const newFilterKeys=Object.freeze({
  'purchase-commitments':['from','to','vendorId','storage','jobId'],
  'supplier-stock-ledger':['from','to','vendorId','storage','jobId'],
  'stock-availability':['storage']
});
// null means the established report UI is unchanged.
export function supportedReportFilters(key){return newFilterKeys[key]??null;}
const filterLabel={from:'From',to:'Through',vendorId:'Supplier',storage:'Stock location',jobId:'Work order'};
const actualDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const col=(key,label,kind)=>({key,label,...(kind?{kind}:{})});
const money=(key,label)=>col(key,label,'cents');
const exact=(a,b)=>{
  const v=Number(BigInt(a)*BigInt(b));
  if(!Number.isSafeInteger(v))throw new Error('Monetary value exceeds supported integer minor units.');
  return v;
};
const stockLocations=(state)=>[...new Map([...state.movements,...(state.purchaseOrders??[])].map(r=>[r.storage.toLowerCase(),r.storage])).values()].sort((a,b)=>a.localeCompare(b,'en-US'));
export {stockLocations};
export function report(state,key,filters={}){
  if(!Object.hasOwn(newTitles,key)){
    const r=legacyReport(state,key,filters), currency=state.settings.currency;
    if(key==='catalog'&&currency!=='USD') {
      r.columns=[...r.columns,col('currency','Currency')];
      r.rows=r.rows.map(row=>({...row,currency}));
    }
    return {...r,currency};
  }
  const supported=newFilterKeys[key];
  const scoped=Object.fromEntries(supported.map(k=>[k,filters[k]??'']));
  if(Object.values(scoped).some(v=>typeof v!=='string'))throw new Error('Invalid report filter.');
  const {from='',to='',vendorId='',storage='',jobId=''}=scoped;
  if(from&&!actualDate(from)||to&&!actualDate(to)||from&&to&&from>to)throw new Error('Invalid report date range.');
  if(vendorId&&!(state.vendors??[]).some(r=>r.id===vendorId))throw new Error('Supplier filter was not found.');
  if(jobId&&!state.jobs.some(r=>r.id===jobId))throw new Error('Work order filter was not found.');
  if(storage&&!stockLocations(state).some(v=>v.toLowerCase()===storage.toLowerCase()))throw new Error('Stock location filter was not found.');
  const formatter=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:state.settings.zone});
  const d=v=>formatter.format(new Date(v));
  const dateMatch=day=>(!from||day>=from)&&(!to||day<=to);
  const includesLocation=v=>!storage||v.toLowerCase()===storage.toLowerCase();
  const jobs=new Map(state.jobs.map(r=>[r.id,r.title]));
  const orders=new Map((state.purchaseOrders??[]).map(r=>[r.id,r]));
  const catalog=new Map(state.catalog.map(r=>[r.id,r]));
  const matchesOrder=p=>p&&(!vendorId||p.vendorId===vendorId)&&(!jobId||p.jobId===jobId)&&includesLocation(p.storage);
  const labels={...scoped,vendorId:(state.vendors??[]).find(v=>v.id===vendorId)?.name,jobId:jobs.get(jobId)};
  const context=supported.filter(k=>scoped[k]).map(k=>filterLabel[k]+': '+labels[k]).join(' · ');
  const meta={title:newTitles[key],audience:'internal',parameters:scoped,context,currency:state.settings.currency};
  const day=col('date','Local date'),vendor=col('vendor','Supplier'),po=col('reference','PO reference'),
    storageCol=col('storage','Stock location'),material=col('material','Material'),job=col('job','Work order');
  if(key==='purchase-commitments'){
    const balances=purchaseBalances(state);
    return {...meta,note:'Issued purchase lines only, dated by issue. Received quantities are net of returns recorded to date. Open commitment uses the historical ordered unit cost; it is not an expense or supplier payable.',
      columns:[day,vendor,po,storageCol,material,job,col('ordered','Ordered'),col('received','Net received'),col('remaining','Remaining'),
        money('unitCostCents','Ordered unit cost'),money('outstandingCents','Open commitment')],
      rows:[...orders.values()].filter(p=>p.status==='issued'&&matchesOrder(p)&&dateMatch(d(p.issuedAt))).sort((a,b)=>a.issuedAt.localeCompare(b.issuedAt)||a.id.localeCompare(b.id))
      .flatMap(p=>purchaseProgress(state,p,balances).filter(l=>l.remaining>0).map(l=>({date:d(p.issuedAt),vendor:p.vendorName,reference:p.reference,storage:p.storage,
        material:l.name,job:jobs.get(p.jobId)??'',ordered:l.quantity,received:l.received,remaining:l.remaining,
        unitCostCents:l.unitCostCents,outstandingCents:exact(l.remaining,l.unitCostCents)})))};
  }
  if(key==='supplier-stock-ledger'){
    const lineMaps=new Map();
    return {...meta,note:'Dated by inventory posting in workspace time. A supplier return shows negative units and value at its original receipt rate. These values are stock postings, not job cost, payables or cash.',
      columns:[day,vendor,po,col('delivery','Delivery / return ref'),storageCol,material,job,col('movement','Posting'),
        col('quantity','Signed units'),money('unitCostCents','Historical unit cost'),money('stockValueCents','Signed posting value')],
      rows:state.movements.flatMap(m=>{
        const x=m.procurement;
        if(!['receipt','vendor-return'].includes(x?.kind))return [];
        const p=orders.get(x.orderId);if(!matchesOrder(p)||!dateMatch(d(m.at)))return [];
        if(!lineMaps.has(p.id))lineMaps.set(p.id,new Map(p.lines.map(l=>[l.id,l])));
        const l=lineMaps.get(p.id).get(x.lineId);
        return [{date:d(m.at),vendor:p.vendorName,reference:p.reference,delivery:x.deliveryRef??x.returnRef,storage:m.storage,
          material:l?.name??catalog.get(m.catalogId)?.name??'',job:jobs.get(p.jobId)??'',movement:x.kind==='receipt'?'Receipt':'Supplier return',
          quantity:m.quantity,unitCostCents:m.unitCostCents,stockValueCents:exact(m.quantity,m.unitCostCents)}];
      })};
  }
  const inventory=scanStockControls(state),onOrder=onOrderByLocation(state);
  const pairs=new Map();
  const add=(id,storage)=>pairs.set(JSON.stringify([id,storage.toLowerCase()]),[id,storage]);
  for(const m of state.movements)add(m.catalogId,m.storage);
  for(const p of orders.values())if(p.status==='issued')for(const l of p.lines)add(l.catalogId,p.storage);
  return {...meta,note:'Current snapshot, not historical. Available = on hand minus reserved; open PO units are not available until posted. Projected units include open purchase orders, without assuming a delivery date.',
    columns:[material,col('sku','SKU'),storageCol,col('physical','On hand'),col('held','Reserved'),col('available','Available'),col('onOrder','Open PO units'),col('projected','Projected units')],
    rows:[...pairs.values()].filter(([,s])=>includesLocation(s)).map(([id,storage])=>{
      const {physical,held,available}=inventory.at(id,storage),incoming=onOrder(id,storage),projected=available+incoming;
      if(!Number.isSafeInteger(projected))throw new Error('Projected stock exceeds supported whole units.');
      return {material:catalog.get(id)?.name??'',sku:catalog.get(id)?.sku??'',storage,physical,held,available,onOrder:incoming,projected};
    }).sort((a,b)=>a.material.localeCompare(b.material,'en-US')||a.storage.localeCompare(b.storage,'en-US'))};
}
// Monetary exports retain exact integer cents with unambiguous column units.
export function reportCsv(rep){
  return encodeCsv([rep.columns.map(c=>c.kind==='cents'?c.label.replace(/ \(cents\)$/i,'')+(rep.currency&&rep.currency!=='USD'?' ('+rep.currency+' minor units)':' (cents)'):c.label),
    ...rep.rows.map(r=>rep.columns.map(c=>r[c.key]))]);
}

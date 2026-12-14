// Stock controls use the canonical movement journal, not a second stock table.
import {reduce as finance} from './finance.mjs';
import {requireRule as must,validKey,whole} from './purchase-manifest.mjs';
const locKey=x=>x.toLowerCase();
const rowKey=(sku,loc)=>JSON.stringify([sku,locKey(loc)]);
const find=(rows,id,label)=>must(rows.find(r=>r.id===id),label+' not found.');
const nice=(value,cap,label)=>{must(typeof value==='string'&&value.trim()&&value.length<=cap,'Enter '+label+'.');return value.trim();};
const safe=n=>{must(n>=0n&&n<=BigInt(Number.MAX_SAFE_INTEGER),'Stock total is out of range.');return Number(n);};
const max=BigInt(Number.MAX_SAFE_INTEGER);
const kinds=['transfer-out','transfer-in','reserve','release','reserved-consumption','count'];
export const stockControlKind=x=>kinds.includes(x);

// Chronological replay validates constraints across old, new and directly posted rows.
export function scanStockControls(s){
 const rows=new Map(), reservations=new Map(), ids=new Set(), xfers=new Map(), origins=new Set();
 const materials=new Set(s.catalog.filter(x=>x.kind==='material').map(x=>x.id)),jobs=new Set(s.jobs.map(x=>x.id));
 const available=(catalogId,storage)=>rows.get(rowKey(catalogId,storage))??{physical:0n,held:0n};
 for(const m of s.movements){
  must(!ids.has(m.id),'Duplicate stock movement.');ids.add(m.id);
  const x=m.procurement, k=rowKey(m.catalogId,m.storage), old=available(m.catalogId,m.storage);
  let physical=old.physical+BigInt(m.quantity), held=old.held;
  if(stockControlKind(x?.kind)){
   must(validKey(x.originKey)&&!origins.has(x.originKey)&&materials.has(m.catalogId),'Invalid or repeated stock-control origin.');
   origins.add(x.originKey);
   if(x.kind==='transfer-out'||x.kind==='transfer-in'){
    must(validKey(x.transferId)&&m.kind==='adjustment'&&m.costCents==null&&m.unitCostCents==null&&!m.jobId&&!m.sourceId&&
     (x.kind==='transfer-out'?m.quantity<0:m.quantity>0),'Invalid inventory transfer leg.');
    const prior=xfers.get(x.transferId);
    if(x.kind==='transfer-out'){must(!prior,'Repeated transfer identity.');xfers.set(x.transferId,{m,completed:false});}
    else{must(prior&&!prior.completed&&prior.m.catalogId===m.catalogId&&prior.m.quantity===-m.quantity&&locKey(prior.m.storage)!==locKey(m.storage),'Transfer legs do not reconcile.');prior.completed=true;}
   }else if(x.kind==='count'){
    must(m.kind==='adjustment'&&m.costCents==null&&m.unitCostCents==null&&!m.jobId&&!m.sourceId&&
       whole(x.expectedOnHand)&&whole(x.counted)&&BigInt(x.expectedOnHand)===old.physical&&BigInt(x.counted)===physical&&
       typeof m.note==='string'&&m.note.trim().length>0,'Stock count no longer matches its recorded baseline.');
   }else if(x.kind==='reserve'){
    must(m.kind==='reservation'&&m.quantity===0&&m.costCents==null&&m.unitCostCents==null&&!m.sourceId&&jobs.has(m.jobId)&&whole(x.units,1),'Invalid stock reservation.');
    held+=BigInt(x.units);reservations.set(m.id,{id:m.id,jobId:m.jobId,catalogId:m.catalogId,storage:m.storage,remaining:BigInt(x.units)});
   }else{
    const r=reservations.get(x.reservationId), use=x.kind==='reserved-consumption';
    must(r&&r.catalogId===m.catalogId&&r.jobId===m.jobId&&locKey(r.storage)===locKey(m.storage)&&whole(x.units,1)&&r.remaining>=BigInt(x.units),
     'Reservation link or available reserve is invalid.');
    if(use)must(m.kind==='consume'&&m.quantity===-x.units&&whole(m.unitCostCents)&&whole(m.costCents)&&BigInt(x.units)*BigInt(m.unitCostCents)===BigInt(m.costCents)&&typeof m.reference==='string'&&m.reference.trim()&&!m.sourceId,'Invalid reserved material cost.');
    else must(m.kind==='reservation'&&m.quantity===0&&m.costCents==null&&m.unitCostCents==null&&!m.sourceId,'Invalid reservation release.');
    r.remaining-=BigInt(x.units);held-=BigInt(x.units);
   }
  }
  must(physical>=0n&&physical<=max&&held>=0n&&held<=physical,'Not enough unreserved stock; review available quantity.');
  rows.set(k,{physical,held});
 }
 must([...xfers.values()].every(t=>t.completed),'Transfer is incomplete; no changes saved.');
 return {reservations:[...reservations.values()].map(r=>({...r,remaining:safe(r.remaining)})),
    at:(catalogId,storage)=>{const {physical,held}=available(catalogId,storage);return {physical:safe(physical),held:safe(held),available:safe(physical-held)};}};
}
export function onOrderByLocation(s){
 const totals=new Map();
 for(const m of s.movements){
   const x=m.procurement;if(!x?.orderId)continue;const k=JSON.stringify([x.orderId,x.lineId]);totals.set(k,(totals.get(k)??0n)+BigInt(m.quantity));
 }
 const rows=new Map();
 for(const o of s.purchaseOrders??[])if(o.status==='issued')for(const l of o.lines){
   const k=rowKey(l.catalogId,o.storage), remaining=BigInt(l.quantity)-(totals.get(JSON.stringify([o.id,l.id]))??0n);
   rows.set(k,(rows.get(k)??0n)+remaining);
 }
 return (catalogId,storage)=>safe(rows.get(rowKey(catalogId,storage))??0n);
}

export function reduceStockControl(s,type,d,ctx){
 must(s.schema===2,'Activate purchasing first.');
 const projection=scanStockControls(s);
 const base=type.slice('inventory.'.length), originKey=d.originKey;
 must(validKey(originKey)&&originKey.length<=128&&!s.movements.some(m=>m.procurement?.originKey===originKey||m.procurement?.transferId===originKey),'This stock command was already recorded.');
 const material=id=>{const c=find(s.catalog,id,'Material');must(c.kind==='material','Choose a stocked material.');return c;};
 const job=id=>{const j=find(s.jobs,id,'Work order');must(j.status!=='cancelled','This work order is cancelled.');return j;};
 const location=x=>{const label=nice(x,80,'a storage location');return s.movements.find(m=>locKey(m.storage)===locKey(label))?.storage??label;};
 const units=()=>must(whole(d.quantity,1),'Enter a positive whole quantity.');
 const append=(m,x)=>{
   const id=ctx.id(),at=ctx.now();
   s.movements.push({id,at,jobId:null,sourceId:null,unitCostCents:null,costCents:null,reference:'',note:'',...m,procurement:{originKey,...x}});
   s.history.push({id:ctx.id(),at,type,entityId:id,note:m.note??''});
 };
 if(base==='transfer'){
   const catalogId=material(d.catalogId).id, src=location(d.storage), dst=location(d.to);
   units();must(locKey(src)!==locKey(dst),'Use two different storage locations.');
   must(projection.at(catalogId,src).available>=d.quantity,'Not enough unreserved stock.');
   const note=nice(d.note,500,'a transfer reason');
   append({catalogId,storage:src,quantity:-d.quantity,kind:'adjustment',note},{kind:'transfer-out',originKey:originKey+':out',transferId:originKey});
   append({catalogId,storage:dst,quantity:d.quantity,kind:'adjustment',note},{kind:'transfer-in',originKey:originKey+':in',transferId:originKey});
 }else if(base==='count'){
   const catalogId=material(d.catalogId).id,storage=location(d.storage);
   const current=projection.at(catalogId,storage);
   must(whole(d.expectedOnHand)&&whole(d.counted)&&current.physical===d.expectedOnHand,'Stock changed since the count began. Check the current quantity.');
   must(d.counted>=current.held,'Resolve reservations before reducing stock below the reserved quantity.');
   const note=nice(d.note,500,'a count reason');
   append({catalogId,storage,quantity:d.counted-current.physical,kind:'adjustment',note},{kind:'count',expectedOnHand:current.physical,counted:d.counted});
 }else if(base==='reserve'){
   const c=material(d.catalogId),catalogId=c.id,storage=location(d.storage),jobId=job(d.jobId).id;
   must(!c.archived,'Archived material cannot be newly reserved.');units();
   must(projection.at(catalogId,storage).available>=d.quantity,'Not enough unreserved stock.');
   append({catalogId,storage,jobId,quantity:0,kind:'reservation'},{kind:'reserve',units:d.quantity});
 }else if(base==='release'||base==='consume-reserved'){
   const r=find(projection.reservations,d.reservationId,'Reservation');
   units();must(d.quantity<=r.remaining,'Quantity exceeds the reservation balance.');
   const {catalogId,storage,jobId}=r;
   if(base==='release'){
     append({catalogId,storage,jobId,quantity:0,kind:'reservation',note:nice(d.note,500,'a release reason')},{kind:'release',reservationId:r.id,units:d.quantity});
   }else{
     job(jobId);must(whole(d.unitCostCents),'Enter the explicit internal cost.');
     const reference=nice(d.reference,160,'a unique material-use reference');
     finance(s,{type:'stock.move',data:{catalogId,storage,jobId,kind:'consume',quantity:d.quantity,unitCostCents:d.unitCostCents,reference}},ctx);
     s.movements.at(-1).procurement={kind:'reserved-consumption',originKey,reservationId:r.id,units:d.quantity};
   }
 }else throw new Error('Unknown stock-control command.');
}

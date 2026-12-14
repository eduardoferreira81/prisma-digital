import {reduce as stock} from './finance.mjs';
import {requireRule as must,validKey,whole,validatePurchaseManifest} from './purchase-manifest.mjs';
const find=(rows,id,label)=>must(rows.find(r=>r.id===id),label+' not found.');
const text=(x,max,label)=>{must(typeof x==='string'&&x.trim()&&x.length<=max,'Enter '+label+'.');return x.trim();};
const exact=(a,b)=>{const n=BigInt(a)*BigInt(b);must(n<=BigInt(Number.MAX_SAFE_INTEGER),'Purchase value exceeds supported integer cents.');return Number(n);};
const qty=n=>must(whole(n,1),'Enter a positive whole quantity.');
const append=(s,ctx,type,entityId,note='')=>s.history.push({id:ctx.id(),at:ctx.now(),type,entityId,note});
export function purchaseBalances(s){
 const result=new Map();
 for(const m of s.movements){const x=m.procurement;if(!x?.orderId)continue;
   const key=JSON.stringify([x.orderId,x.lineId]);result.set(key,(result.get(key)??0n)+BigInt(m.quantity));
 }
 return result;
}
export function purchaseProgress(s,p,balances=purchaseBalances(s)) {
 return p.lines.map(l=>{
   const received=Number(balances.get(JSON.stringify([p.id,l.id]))??0n);
   return {...l,received,remaining:l.quantity-received};
 });
}
function post(s,d,ctx,body,procurement){
 must(validKey(d.originKey)&&!s.movements.some(m=>m.procurement?.originKey===d.originKey),'Duplicate or invalid stock command identity.');
 const count=s.movements.length;
 stock(s,{type:'stock.move',data:body},ctx);
 must(s.movements.length===count+1,'Stock posting failed.');
 const posted=s.movements[count];posted.procurement={...procurement,originKey:d.originKey};
 return posted;
}
export function reducePurchase(s,type,d,ctx){
 must(s.schema===2,'Activate purchasing in a copy of the workspace first.');
 if(type==='purchase.vendor'){
   const name=text(d.name,180,'a supplier name');
   must(!s.vendors.some(v=>v.name.toLowerCase()===name.toLowerCase()),'Supplier already exists.');
   const id=ctx.id();s.vendors.push({id,name,at:ctx.now()});append(s,ctx,type,id);
 } else if(type==='purchase.order'){
   const vendor=find(s.vendors,d.vendorId,'Supplier'), reference=text(d.reference,80,'a purchase order reference'), storage=text(d.storage,80,'a storage location');
   must(!s.purchaseOrders.some(o=>o.vendorId===vendor.id&&o.reference.toLowerCase()===reference.toLowerCase()),'Supplier order reference already exists.');
   if(d.jobId)find(s.jobs,d.jobId,'Work order');
   must(Array.isArray(d.lines)&&d.lines.length>=1&&d.lines.length<=100,'Enter 1–100 order lines.');
   let amount=0;
   const lines=d.lines.map(input=>{
     const c=find(s.catalog,input.catalogId,'Material');
     must(c.kind==='material'&&!c.archived,'Choose an active material.');
     qty(input.quantity);must(whole(input.unitCostCents),'Enter a nonnegative unit cost.');
     amount+=exact(input.quantity,input.unitCostCents);must(whole(amount),'Purchase total exceeds supported integer cents.');
     return {id:ctx.id(),catalogId:c.id,name:c.name,quantity:input.quantity,unitCostCents:input.unitCostCents};
   });
   const id=ctx.id();
   s.purchaseOrders.push({id,vendorId:vendor.id,vendorName:vendor.name,reference,storage,lines,orderedCents:amount,jobId:d.jobId||null,status:'draft',at:ctx.now()});append(s,ctx,type,id);
 } else if(type==='purchase.issue'){
   const p=find(s.purchaseOrders,d.orderId,'Purchase order');
   must(p.status==='draft','Purchase order is already issued.');
   p.status='issued';p.issuedAt=ctx.now();append(s,ctx,type,p.id,'Recorded locally. Nothing sent.');
 } else if(type==='purchase.receive'){
   const p=find(s.purchaseOrders,d.orderId,'Purchase order');must(p.status==='issued','Issue locally before receiving materials.');
   const l=find(purchaseProgress(s,p),d.lineId,'Purchase line'), deliveryRef=text(d.deliveryRef,80,'a delivery reference');
   qty(d.quantity);must(d.quantity<=l.remaining,'Receipt exceeds quantity still on order.');
   must(!s.movements.some(m=>m.procurement?.kind==='receipt'&&m.procurement.orderId===p.id&&m.procurement.lineId===l.id&&m.procurement.deliveryRef.toLowerCase()===deliveryRef.toLowerCase()),'Delivery already recorded for this line.');
   const unitCostCents=d.unitCostCents??l.unitCostCents;must(whole(unitCostCents),'Enter a nonnegative unit cost.');
   post(s,d,ctx,{kind:'receipt',storage:p.storage,catalogId:l.catalogId,quantity:d.quantity,unitCostCents},
     {kind:'receipt',orderId:p.id,lineId:l.id,deliveryRef,costBasis:d.unitCostCents==null?'ordered':'recorded',amountCents:exact(d.quantity,unitCostCents)});
 } else if(type==='purchase.return'){
   const r=find(s.movements,d.receiptId,'Purchase receipt'), x=r.procurement;
   must(x?.kind==='receipt','Select an original purchase receipt.');
   qty(d.quantity);const note=text(d.note,500,'a return reason'), returnRef=text(d.returnRef,80,'a supplier return reference');
   must(!s.movements.some(m=>m.procurement?.receiptId===r.id&&m.procurement.returnRef?.toLowerCase()===returnRef.toLowerCase()),'This return reference was already recorded.');
   const out=s.movements.filter(m=>m.procurement?.receiptId===r.id).reduce((a,m)=>a-BigInt(m.quantity),0n);
   must(out+BigInt(d.quantity)<=BigInt(r.quantity),'Return exceeds original receipt quantity.');
   post(s,d,ctx,{kind:'adjustment',storage:r.storage,catalogId:r.catalogId,quantity:-d.quantity,unitCostCents:r.unitCostCents,note},
     {kind:'vendor-return',orderId:x.orderId,lineId:x.lineId,receiptId:r.id,returnRef,costBasis:x.costBasis,amountCents:exact(d.quantity,r.unitCostCents)});
 } else if(type==='purchase.consume'){
   qty(d.quantity);
   const reference=text(d.reference,160,'a unique material-use reference');
   must(whole(d.unitCostCents),'Enter the explicit internal rate. A purchase price is not inferred.');
   post(s,d,ctx,{kind:'consume',jobId:d.jobId,storage:d.storage,catalogId:d.catalogId,quantity:d.quantity,unitCostCents:d.unitCostCents,reference},
     {kind:'consumption'});
 } else throw new Error('Unsupported purchasing action.');
 return validatePurchaseManifest(s);
}

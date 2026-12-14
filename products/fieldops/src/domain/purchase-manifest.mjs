import {scanStockControls,stockControlKind} from './stock-control.mjs';
// Shared synchronous validation for the renderer and the local backup store.
const bad = m => { throw new Error(m); };
export const requireRule=(x,m)=>x||bad(m);
export const validKey=x=>typeof x==='string'&&x.length>0&&x.length<=140&&!/[\x00-\x1f\x7f]/.test(x);
export const whole=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const str=(x,max=180)=>typeof x==='string'&&!!x.trim()&&x===x.trim()&&x.length<=max;
const field=(x,k)=>Object.hasOwn(x,k);
function unique(rows,label) {
 const found=new Map();
 requireRule(Array.isArray(rows)&&rows.length<=150000,'Invalid '+label+' table.');
 for(const row of rows){ requireRule(row&&validKey(row.id)&&!found.has(row.id),'Duplicate or invalid '+label+' ID.');found.set(row.id,row); }
 return found;
}
export function validatePurchaseManifest(s){
 const vendors=unique(s.vendors,'supplier'), orders=unique(s.purchaseOrders,'purchase order');
 const materials=new Set(s.catalog.filter(x=>x.kind==='material').map(x=>x.id)), jobs=new Set(s.jobs.map(x=>x.id));
 const lines=new Map(), names=new Set(), references=new Set();
 for(const v of vendors.values()){
   requireRule(str(v.name)&&!names.has(v.name.toLowerCase()),'Invalid or repeated supplier name.');names.add(v.name.toLowerCase());
 }
 for(const p of orders.values()){
   const ref=JSON.stringify([p.vendorId,p.reference?.toLowerCase?.()]);
   requireRule(vendors.has(p.vendorId)&&str(p.vendorName)&&str(p.storage,80)&&str(p.reference,80)&&!references.has(ref)&&['draft','issued'].includes(p.status)&&(!p.jobId||jobs.has(p.jobId)),'Invalid supplier, storage, order status, reference or work order.');
   references.add(ref);requireRule(Array.isArray(p.lines)&&p.lines.length>=1&&p.lines.length<=100,'Invalid purchase lines.');
   const byLine=unique(p.lines,'purchase line');let total=0n;
   for(const [id,l] of byLine){
      requireRule(materials.has(l.catalogId)&&str(l.name,240)&&whole(l.quantity,1)&&whole(l.unitCostCents),'Invalid order material, quantity or cost.');
      total+=BigInt(l.quantity)*BigInt(l.unitCostCents);lines.set(JSON.stringify([p.id,id]),{p,l,net:0n});
   }
   requireRule(whole(p.orderedCents)&&total===BigInt(p.orderedCents),'Purchase totals do not reconcile.');
 }
 const materialExpenses=new Set(s.costs.filter(c=>c.kind==='material'&&typeof c.reference==='string'&&c.reference).map(c=>JSON.stringify([c.jobId,c.reference.toLowerCase()])));
 const ids=new Map(), origins=new Set(), deliveries=new Set(), balances=new Map(), returned=new Map(), returnRefs=new Set();
 for(const m of s.movements){
   requireRule(m&&validKey(m.id)&&!ids.has(m.id)&&materials.has(m.catalogId)&&str(m.storage,80)&&Number.isSafeInteger(m.quantity)&&(m.quantity!==0||['count','reserve','release'].includes(m.procurement?.kind)),'Invalid historical stock movement.');
   const stock=JSON.stringify([m.catalogId,m.storage]);
   const next=(balances.get(stock)??0n)+BigInt(m.quantity);
   requireRule(next>=0n&&next<=BigInt(Number.MAX_SAFE_INTEGER),'Stock ledger does not reconcile.');
   balances.set(stock,next);
   if(field(m,'procurement')){
     const x=m.procurement;
     requireRule(x&&(['receipt','vendor-return','consumption'].includes(x.kind)||stockControlKind(x.kind))&&validKey(x.originKey)&&!origins.has(x.originKey),'Duplicate or invalid procurement origin.');
     origins.add(x.originKey);
     if(x.kind==='consumption'||x.kind==='reserved-consumption'){
       requireRule(m.kind==='consume'&&m.quantity<0&&jobs.has(m.jobId)&&str(m.reference,160)&&whole(m.unitCostCents)&&whole(m.costCents)&&BigInt(-m.quantity)*BigInt(m.unitCostCents)===BigInt(m.costCents)&&!m.sourceId,'Invalid integrated material cost.');
       requireRule(!materialExpenses.has(JSON.stringify([m.jobId,m.reference.toLowerCase()])),'An inventory cost is also recorded as a direct expense.');
     } else if(!stockControlKind(x.kind)) {
       const found=lines.get(JSON.stringify([x.orderId,x.lineId]));
       requireRule(found&&found.p.status==='issued'&&m.catalogId===found.l.catalogId&&m.storage.toLowerCase()===found.p.storage.toLowerCase()&&m.jobId==null&&m.sourceId==null&&m.costCents==null&&whole(m.unitCostCents)&&whole(x.amountCents)&&BigInt(Math.abs(m.quantity))*BigInt(m.unitCostCents)===BigInt(x.amountCents),'Invalid receipt link, warehouse or cost.');
       if(x.kind==='receipt'){
          requireRule(m.kind==='receipt'&&m.quantity>0&&str(x.deliveryRef,80)&&['ordered','recorded'].includes(x.costBasis)&&
            (x.costBasis!=='ordered'||m.unitCostCents===found.l.unitCostCents),'Invalid purchase receipt.');
          const key=JSON.stringify([x.orderId,x.lineId,x.deliveryRef.toLowerCase()]);
          requireRule(!deliveries.has(key),'Repeated delivery reference for the order line.');deliveries.add(key);
       } else {
          const src=ids.get(x.receiptId), already=returned.get(x.receiptId)??0n;
          requireRule(src?.procurement?.kind==='receipt'&&src.procurement.orderId===x.orderId&&src.procurement.lineId===x.lineId&&src.unitCostCents===m.unitCostCents&&src.procurement.costBasis===x.costBasis&&m.kind==='adjustment'&&m.quantity<0&&str(x.returnRef,80)&&str(m.note,500)&&already-BigInt(m.quantity)<=BigInt(src.quantity),'Invalid or excessive vendor return.');
          const retKey=JSON.stringify([x.receiptId,x.returnRef.toLowerCase()]);
          requireRule(!returnRefs.has(retKey),'Repeated return reference.');returnRefs.add(retKey);
          returned.set(x.receiptId,already-BigInt(m.quantity));
       }
       found.net+=BigInt(m.quantity);
       requireRule(found.net>=0n&&found.net<=BigInt(found.l.quantity),'Purchase receipt total exceeds the ordered quantity.');
     }
   }
   ids.set(m.id,m);
 }
 scanStockControls(s);
 return s;
}
export function activatePurchasing(s) {
 requireRule(s?.schema===1&&!field(s,'vendors')&&!field(s,'purchaseOrders'),'Expected an untouched schema 1 workspace.');
 requireRule(!s.movements.some(m=>field(m,'procurement')),'Unexpected purchase metadata in a legacy workspace.');
 const upgraded={...s,schema:2,vendors:[],purchaseOrders:[]};
 return validatePurchaseManifest(upgraded);
}

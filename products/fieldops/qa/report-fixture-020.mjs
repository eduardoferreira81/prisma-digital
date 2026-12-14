import {apply} from '../src/engine.mjs';
import {seedDemo} from '../src/demo.mjs';

export function fixture(lineCount=1){
  let s=seedDemo(new Date('2026-12-12T17:00:00.000Z')),serial=0,when='2026-12-13T03:00:00.000Z';
  const ctx={id:()=> 'report020-'+ ++serial, now:()=>when};
  const send=(type,data={})=>s=apply(s,type,data,ctx);
  send('purchase.activate');
  send('purchase.vendor',{name:'=Harbor "North" Supply'});
  send('purchase.vendor',{name:'Southern Supply'});
  const [vendor,other]=s.vendors;
  const catalog=s.catalog.find(c=>c.sku==='RELAY-01');
  const job=s.jobs.find(j=>j.title==='Annex electrical service');
  const base={catalogId:catalog.id,quantity:10,unitCostCents:300};
  send('purchase.order',{vendorId:vendor.id,reference:'PO-DEMO-01',storage:'Main',jobId:job.id,lines:Array.from({length:lineCount},()=>base)});
  const order=s.purchaseOrders[0];
  send('purchase.issue',{orderId:order.id});
  send('purchase.order',{vendorId:other.id,reference:'PO-DEMO-02',storage:'Van 2',lines:Array.from({length:lineCount},()=>base)});
  send('purchase.issue',{orderId:s.purchaseOrders[1].id});
  send('purchase.order',{vendorId:vendor.id,reference:'PO-DRAFT',storage:'Main',lines:[base]});
  when='2026-12-13T04:45:00.000Z';
  send('purchase.receive',{orderId:order.id,lineId:order.lines[0].id,quantity:7,originKey:'report020-receipt',deliveryRef:'RC-DEMO-01',unitCostCents:314});
  const receipt=s.movements.at(-1);
  when='2026-12-13T05:17:00.000Z';
  send('purchase.return',{receiptId:receipt.id,quantity:2,originKey:'report020-return',returnRef:'RET-DEMO-01',note:'Incorrect model'});
  send('inventory.reserve',{catalogId:catalog.id,storage:'Main',jobId:job.id,quantity:2,originKey:'report020-reserve'});
  const reservationId=s.movements.at(-1).id;
  send('inventory.consume-reserved',{reservationId,quantity:1,unitCostCents:550,reference:'MAT-DEMO-01',originKey:'report020-consume'});
  return {s,vendor,other,job};
}


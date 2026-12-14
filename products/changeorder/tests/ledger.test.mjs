import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustLedger, demoData, orderTotals, validateData, summarize, filterOrders} from '../web/lib/domain.mjs';

let serial=1;
const metadata=(changes={})=>({date:'2026-12-11',at:'2026-12-11T15:00:00Z',reason:'Corrected against original records',actor:'Casey Lead',makeId:()=>`adj-${serial++}`,...changes});

test('receipt correction is atomic, leaves original intact, updates outstanding, and can itself be reversed',()=>{
  const d=demoData(), source=d.orders[0];
  const adjusted=adjustLedger(source,'receipts','demo-receipt-1',metadata({replacement:{date:'2026-12-10',cents:10000,reference:'REC-CORRECT'}}));
  assert.equal(source.receipts.length,1);
  assert.deepEqual(adjusted.receipts.map(r=>r.cents),[15000,-15000,10000]);
  assert.deepEqual(adjusted.receipts[0],source.receipts[0]);
  assert.equal(adjusted.receipts[1].actor,'Casey Lead');
  assert.equal(adjusted.receipts[2].replacesId,source.receipts[0].id);
  assert.equal(orderTotals(adjusted).outstandingCents,25000);
  d.orders[0]=adjusted;
  assert.equal(validateData(d),d);
  assert.equal(summarize(d).outstandingCents,25000);
  assert.throws(()=>adjustLedger(adjusted,'receipts','demo-receipt-1',metadata()),/already been reversed/);
  assert.throws(()=>adjustLedger(adjusted,'receipts',adjusted.receipts[1].id,metadata()),/cannot be reversed/);
  assert.equal(orderTotals(adjustLedger(adjusted,'receipts',adjusted.receipts[2].id,metadata())).receivedCents,0);
});

test('already billed order can reopen work after receipt and billing reversals without altering lifecycle history',()=>{
  const d=demoData(), source=d.orders[2];
  assert.throws(()=>adjustLedger(source,'bills','demo-bill-2',metadata()),/Reverse or correct the recorded receipt first/);
  assert.throws(()=>adjustLedger({...source,archived:true},'receipts','demo-receipt-2',metadata()),/Unarchive/);
  let o=adjustLedger(source,'receipts','demo-receipt-2',metadata());
  o=adjustLedger(o,'bills','demo-bill-2',metadata({replacement:{date:'2026-12-10',cents:50000,reference:'INV-CORRECT'}}));
  d.orders[2]=o;
  assert.doesNotThrow(()=>validateData(d));
  assert.deepEqual(o.events,source.events);
  assert.equal(o.status,'Billed');
  assert.equal(orderTotals(o).unbilledCents,16750);
  assert.equal(filterOrders(d,{unbilled:true}).length,2);
  assert.equal(orderTotals(o).outstandingCents,50000);
});

test('correction validates only final net balances and rejects overbilling, over-collection and blank reasons',()=>{
  const [o]=demoData().orders;
  const repl=cents=>({replacement:{date:'2026-12-11',reference:'NEW',cents}});
  assert.equal(orderTotals(adjustLedger(o,'bills','demo-bill-1',metadata(repl(20000)))).outstandingCents,5000);
  assert.throws(()=>adjustLedger(o,'bills','demo-bill-1',metadata(repl(72501))),/exceeds completed/);
  assert.throws(()=>adjustLedger(o,'receipts','demo-receipt-1',metadata(repl(35001))),/exceeds billed/);
  assert.throws(()=>adjustLedger(o,'receipts','demo-receipt-1',metadata({reason:' '})),/Adjustment reason/);
  assert.throws(()=>adjustLedger(o,'receipts','demo-receipt-1',metadata({date:'2026-02-30'})),/Date must/);
});

test('backup domain rules reject forged, reordered and repeated offsets without accepting a partial correction',()=>{
  const d=demoData(), [o]=d.orders;
  const base=adjustLedger(o,'receipts','demo-receipt-1',metadata({replacement:{date:'2026-12-11',cents:10000}}));
  const [entry,rev,repl]=base.receipts;
  for(const [rows,error] of [
    [[entry,{...rev,cents:-14999},repl],/exactly offset/],
    [[rev,entry,repl],/earlier, unreversed/],
    [[entry,repl,rev],/immediately follow/],
    [[entry,rev,repl,{...rev,id:'forged'}],/earlier, unreversed/],
    [[entry,{...rev,recordedAt:'2026-12-11'},repl],/recording time/],
    [[entry,{...rev,reversesId:'other-order'},repl],/earlier, unreversed/],
    [[entry,rev,{...repl,actor:'Not original actor'}],/immediately follow/],
  ]){
    d.orders[0]={...base,receipts:rows};
    assert.throws(()=>validateData(d),error);
  }
});

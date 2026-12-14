import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyData, validateData, statuses, id, today, demoData, money, orderTotals, transition, nextStatuses, summarize, filterOrders} from '../web/lib/domain.mjs';

function fixture(rate=25,pricingMode='markup') {
  const d=emptyData();
  d.customers=[{id:'c-1',name:'Builder & Co',archived:false}];
  d.projects=[{id:'p-1',customerId:'c-1',name:'Kitchen addition',status:'Active',budgetCents:null}];
  d.orders=[{id:'o-1',code:'CO-1',title:'Extra lighting',projectId:'p-1',date:'2026-02-02',status:'Draft',
    events:[],items:[{kind:'Labor',description:'Fixture installation',quantity:2.5,unitCents:6500},{kind:'Materials',description:'Fixtures',quantity:3,unitCents:4001}],
    bills:[],receipts:[],attachments:[],pricingMode,rate}];
  return d;
}
const at = n => `2026-02-${String(n).padStart(2,'0')}T09:00:00Z`;
const move = (o, s, n, fields={}) => transition(o,s,{actor:'Pat Field',at:at(n),...fields});
function completed(o,approvedCents=32000) {
  return move(move(move(move(o,'Submitted',3),'Approved',4,{approvedCents}),'In Progress',5),'Completed',6);
}

test('Money preserves every minor digit and distinguishes non-USD estimates',()=>{
  assert.equal(money(1005),'$10.05');
  assert.equal(money(-5),'-$0.05');
  assert.equal(money(Number.MAX_SAFE_INTEGER),'$90,071,992,547,409.91');
  assert.match(money(120,'CAD'),/^CAD\s1\.20$/);
  assert.equal(money(null),'—');
  assert.match(today(),/^\d{4}-\d\d-\d\d$/);
  assert.notEqual(id(),id());
});

test('Financial calculations separate markup and equivalent margin',()=>{
  const [markup]=fixture().orders;
  const [margin]=fixture(20,'margin').orders;
  assert.equal(orderTotals(markup).costCents,28253);
  assert.equal(orderTotals(markup).estimatedCents,35316);
  assert.deepEqual(orderTotals(markup),orderTotals(margin));
  assert.throws(()=>orderTotals(fixture(100,'margin').orders[0]),/less than 100/);
  assert.throws(()=>orderTotals(fixture(-1).orders[0]),/nonnegative/);
});

test('Fractional line values round half up independently and reject overflow',()=>{
  const [o]=fixture(0).orders;
  o.items=[{quantity:1.005,unitCents:100},{quantity:0.5,unitCents:1},{quantity:5e-3,unitCents:100}];
  assert.equal(orderTotals(o).costCents,103);
  assert.throws(()=>orderTotals({...o,items:[{quantity:2,unitCents:Number.MAX_SAFE_INTEGER}]}),/outside/);
});

test('Lifecycle rejects invalid transitions and enforces change order history',()=>{
  const data=fixture();
  const [initial]=data.orders;
  assert.deepEqual(nextStatuses(initial),['Submitted','Cancelled']);
  assert.throws(()=>move(initial,'Approved',2),/Cannot/);
  assert.throws(()=>move({...initial,archived:true},'Submitted',3),/Unarchive/);
  const submitted=move(initial,'Submitted',3);
  assert.equal(initial.events.length,0);
  const rejected=move(submitted,'Rejected',4);
  assert.equal(move(rejected,'Draft',5).status,'Draft');
  assert.throws(()=>move(submitted,'Approved',2),/no earlier/);
  assert.throws(()=>move(submitted,'Approved',4,{actor:'   '}),/Recorded by/);
  data.orders[0]=completed(initial);
  assert.equal(validateData(data),data);
  data.orders[0]={...data.orders[0],status:'Approved'};
  assert.throws(()=>validateData(data),/does not match history/);
});

test('Approved value is a snapshot and remains unchanged after estimate edit',()=>{
  const [draft]=fixture().orders;
  const submitted=move(draft,'Submitted',3), approved=move(submitted,'Approved',4);
  assert.equal(orderTotals(approved).approvedCents,35316);
  const revised={...approved,items:[{quantity:1,unitCents:40000}]};
  assert.equal(orderTotals(revised).estimatedCents,50000);
  assert.equal(orderTotals(revised).approvedCents,35316);
});

test('Partial invoices and receipts separate unbilled and outstanding, with final Billed gate',()=>{
  const data=fixture();
  const order=completed(data.orders[0]);data.orders=[order];
  assert.equal(orderTotals(order).unbilledCents,32000);
  assert(!nextStatuses(order).includes('Billed'));
  order.bills.push({id:'b1',date:'2026-02-07',cents:14000,reference:'INV-100'});
  order.receipts.push({id:'r1',date:'2026-02-08',cents:4000,reference:'CHECK-21'});
  assert.deepEqual(orderTotals(order),{costCents:28253,estimatedCents:35316,approvedCents:32000,completedCents:32000,billedCents:14000,receivedCents:4000,unbilledCents:18000,outstandingCents:10000});
  assert(!nextStatuses(order).includes('Cancelled'));
  assert.throws(()=>move(order,'Billed',9),/Cannot/);
  order.bills.push({id:'b2',date:'2026-02-09',cents:18000});
  data.orders[0]=move(order,'Billed',10);
  validateData(data);
  order.receipts.push({id:'r2',date:'2026-02-09',cents:30000});
  assert.throws(()=>validateData(data),/Received amount exceeds billed/);
});

test('Imports reject invalid dates, missing relations, duplicate human references and broken base64',()=>{
  let data=fixture();
  data.orders[0].date='2026-02-29';
  assert.throws(()=>validateData(data),/YYYY-MM-DD/);
  data=fixture();data.projects[0].customerId='missing';
  assert.throws(()=>validateData(data),/Customer does not exist/);
  data=fixture();data.orders.push({...data.orders[0],id:'o-2',code:'co-1'});
  assert.throws(()=>validateData(data),/Duplicate reference/);
  data=fixture();data.orders[0].attachments=[{id:'f1',name:'work.txt',type:'text/plain',data:'data:text/plain;base64,SGVsbG8='}];
  validateData(data);
  data.orders[0].attachments[0].data='data:text/plain,Hello';
  assert.throws(()=>validateData(data),/Invalid base64/);
  data=fixture();data.orders[0].attachments=[{id:'f1',name:'work.txt',type:'text/plain',data:new Blob(['Hello'])}];
  validateData(data);
});

test('Search includes related customer and line-item text; applies dates, amounts, status, and archive filters',()=>{
  const d=fixture();d.orders[0]=completed(d.orders[0]);
  assert.equal(filterOrders(d,{q:'builder fixture',customerId:'c-1',projectId:'p-1',from:'2026-02-02',to:'2026-02-02',minCents:35000,maxCents:36000,unbilled:true,status:['Completed','Billed']}).length,1);
  assert.equal(filterOrders(d,{q:'unknown'}).length,0);
  assert.equal(filterOrders(d,{pending:true}).length,0);
  assert.equal(filterOrders(d,{minCents:36000}).length,0);
  d.orders[0].archived=true;
  assert.equal(filterOrders(d).length,0);
  assert.equal(filterOrders(d,{includeArchived:true}).length,1);
  assert.equal(filterOrders(d,{archived:'only'}).length,1);
});

test('Demo data validates, 8 statuses exist, and summary matches expected fixture values',()=>{
  const d=validateData(demoData());
  assert.equal(statuses.length,8);
  const m=summarize(d);
  for(const [k,n] of Object.entries({projectsCount:2,ordersCount:4,pendingCount:1,approvedCount:3,completedCount:2,unbilledCount:1,billedCount:2,outstandingCount:1,estimatedCents:235500,unbilledCents:37500,outstandingCents:20000})) assert.equal(m[k],n,k);
  assert.equal(summarize(d,filterOrders(d,{customerId:'demo-customer-1'})).ordersCount,2);
});

test('Large synthetic dataset, 10,000 orders, validates and scopes results without orphaning records',()=>{
  const d=fixture();
  const [o]=d.orders;
  d.orders=Array.from({length:10000},(_,i)=>({...o,id:`o-${i}`,code:`R-${i}`}));
  validateData(d);
  assert.equal(summarize(d).estimatedCents,353160000);
  assert.equal(filterOrders(d,{q:'r-9999'}).length,1);
});

test('Validating a legacy record fills omitted collection fields without mutating the input',()=>{
  const data=fixture(), [order]=data.orders;
  delete order.attachments;
  order.receipts=null;
  const result=validateData(data);
  assert.notEqual(result,data);
  assert(!Object.hasOwn(order,'attachments'));
  assert.equal(order.receipts,null);
  assert.deepEqual(result.orders[0].attachments,[]);
  assert.deepEqual(result.orders[0].receipts,[]);
});


test('approval age uses the last submission and never asserts a due date', async()=>{
 const {approvalAgeDays}=await import('../web/lib/domain.mjs');
 const record={status:'Submitted',events:[{status:'Submitted',at:'2026-03-01T12:00:00Z'},
  {status:'Rejected',at:'2026-03-05T12:00:00Z'},{status:'Submitted',at:'2026-03-08T12:00:00Z'}]};
 assert.equal(approvalAgeDays(record,'2026-03-12'),4);
 assert.equal(approvalAgeDays(record,'2026-03-08'),0);
 assert.equal(approvalAgeDays(record,'2026-03-07'),null);
 assert.equal(approvalAgeDays({...record,status:'Approved'},'2026-03-12'),null);
 assert.equal(approvalAgeDays({status:'Submitted'},'2026-03-12'),null);
});

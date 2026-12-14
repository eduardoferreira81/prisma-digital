import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approvalSchedule,compareApprovalSchedule,monthlyLedger,demoData,validateData} from '../web/lib/domain.mjs';
import {createArchive,parseArchive} from '../web/lib/storage.mjs';

test('approval targets prioritize late, due today, upcoming, then aged undated records',()=>{
 const asOf='2026-12-11';
 const submitted=x=>({status:'Submitted',events:[{at:'2026-11-15T12:00:00Z',status:'Submitted'}],...x});
 const list=[{}, {approvalDueDate:'2026-12-17'},{approvalDueDate:'2026-12-11'},{approvalDueDate:'2026-12-04'}];
 const ordered=list.map(x=>approvalSchedule(submitted(x),asOf)).sort(compareApprovalSchedule);
 assert.deepEqual(ordered.map(x=>x.days),[-7,0,6,null]);
 assert.equal(approvalSchedule({...submitted(list[1]),status:'Approved'},asOf),null);
 assert.equal(approvalSchedule(submitted({}),asOf).age,26);
});

test('date validation preserves old records and new targets roundtrip with no extra rounding',async()=>{
 const data=demoData();
 assert.doesNotThrow(()=>validateData(data));
 const d=new Date(data.orders[0].date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+8);
 const due=d.toISOString().slice(0,10);
 data.orders[0].approvalDueDate=due;
 const restored=await parseArchive(await createArchive(data));
 assert.equal(restored.orders[0].approvalDueDate,due);
 data.orders[0].approvalDueDate='2026-02-30';
 assert.throws(()=>validateData(data),/Approval target/);
 data.orders[0].approvalDueDate='1900-01-01';
 assert.throws(()=>validateData(data),/Approval target/);
});

test('monthly ledger keeps approval separate, signs reversals, excludes future dates and handles the new year',()=>{
 const d=(date,cents)=>({date,cents});
 const order={bills:[d('2025-12-02',10000),d('2026-01-04',-4000),d('2026-01-30',1000)],
   receipts:[d('2025-12-16',3600),d('2026-01-01',-500)],events:[{approvedCents:1e6}]};
 assert.deepEqual(monthlyLedger([order],'2026-01-15',3),[
  {month:'2025-11',billedCents:0,receivedCents:0,count:0},
  {month:'2025-12',billedCents:10000,receivedCents:3600,count:2},
  {month:'2026-01',billedCents:-4000,receivedCents:-500,count:2},
 ]);
 const wide={bills:[d('2026-01-01',Number.MAX_SAFE_INTEGER),d('2026-01-02',100)],receipts:[]};
 assert.equal(monthlyLedger([wide],'2026-01-15',1)[0].billedCents,null);
});

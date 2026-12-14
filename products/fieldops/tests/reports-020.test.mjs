import test from 'node:test';
import assert from 'node:assert/strict';
import {seedDemo} from '../src/demo.mjs';
import {report,reportCsv,stockLocations,supportedReportFilters} from '../src/domain/reports-020.mjs';
import {parseCsv} from '../src/domain/extras.mjs';
import {jobMetrics} from '../src/domain/finance.mjs';

import {fixture} from '../qa/report-fixture-020.mjs';

test('issued commitments use historical amount and the local issue day; pending and unrelated orders excluded',()=>{
  const {s,vendor,job}=fixture();
  const result=report(s,'purchase-commitments',{from:'2026-12-12',to:'2026-12-12',vendorId:vendor.id,storage:'main',jobId:job.id});
  assert.equal(result.audience,'internal');
  assert.deepEqual(result.rows.map(r=>[r.date,r.ordered,r.received,r.remaining,r.unitCostCents,r.outstandingCents]),[['2026-12-12',10,5,5,300,1500]]);
  assert.match(result.context,/Harbor.*Main/i);
  assert.equal(report(s,'purchase-commitments',{from:'2026-12-13'}).rows.length,0);
  for(const filters of [{from:'2026-02-29'},{from:'2027-01-01',to:'2026-12-31'},{vendorId:'does-not-exist'}]){
    assert.throws(()=>report(s,'purchase-commitments',filters));
  }
});

test('supplier receipt and return preserve exact signed history with no additional job-cost posting',()=>{
  const {s,job}=fixture();
  const result=report(s,'supplier-stock-ledger',{jobId:job.id});
  assert.deepEqual(result.rows.map(r=>[r.date,r.quantity,r.unitCostCents,r.stockValueCents]),[
    ['2026-12-12',7,314,2198],['2026-12-13',-2,314,-628]
  ]);
  assert.equal(report(s,'supplier-stock-ledger',{from:'2026-12-13'}).rows.length,1);
  assert.equal(jobMetrics(s,job.id).knownCostCents,jobMetrics(seedDemo(new Date('2026-12-12T17:00:00.000Z')),job.id).knownCostCents+550);
  const csv=reportCsv(result), records=parseCsv(csv);
  assert.equal(records[0].cells.at(-1),'Signed posting value (cents)');
  assert.equal(records[1].cells[1],"'=Harbor \"North\" Supply");
  assert.equal(records.at(-1).cells.at(-1),'-628');
});

test('current snapshot separates physical, reserved and open units; stock filters ignore dates',()=>{
  const {s}=fixture();
  assert.deepEqual(stockLocations(s),['Main','Van 2']);
  assert.deepEqual(supportedReportFilters('stock-availability'),['storage']);
  const filtered=report(s,'stock-availability',{storage:'main',from:'2030-01-01'});
  const out=filtered.rows.find(r=>r.sku==='RELAY-01');
  assert.deepEqual([out.physical,out.held,out.available,out.onOrder,out.projected],[94,1,93,5,98]);
  assert.equal(filtered.rows.some(r=>r.storage==='Van 2'),false);
  assert.equal(report(s,'stock-availability',{storage:'Van 2'}).rows[0].physical,0);
});

test('external reports remain customer-scoped and procurement data stays internal',()=>{
  const {s}=fixture();
  assert.throws(()=>report(s,'customer-history'),/Select a customer/);
  const chosen=s.customers.find(r=>r.name==='Harborline Property Group');
  const result=report(s,'customer-history',{customerId:chosen.id});
  assert.ok(result.rows.length);
  assert.ok(result.rows.every(r=>r.customer===chosen.name));
  const csv=reportCsv(result);
  assert.doesNotMatch(csv,/Morgan Residence|Southern Supply|RET-DEMO|Actual cost/);
});

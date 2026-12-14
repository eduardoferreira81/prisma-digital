import {test} from 'node:test';
import assert from 'node:assert/strict';
import {splitKnown,trendRanges,previousPeriod} from '../web/lib/analytics.mjs';
import {richDemo} from '../web/lib/demo.mjs';
import {financials,validateFinance} from '../web/lib/finance.mjs';
test('Trend buckets span the full range, preserve date bounds and retain null gaps',()=>{
 const r=trendRanges('2026-12-12',{from:'2024-04-24',to:'2026-12-07'});
 assert.ok(r.length<=12);assert.equal(r[0].from,'2024-04-24');assert.equal(r.at(-1).to,'2026-12-07');
 assert.deepEqual(splitKnown([100,null,0,-42,null]),[[[0,100]],[[2,0],[3,-42]]]);
 assert.deepEqual(previousPeriod({from:'2026-12-01',to:'2026-12-04'},'2026-12-12')[1],{from:'2026-11-27',to:'2026-11-30'});
});
test('Demo supplies multiple months, genuine positive and negative project results, and real billing state',()=>{
 const w=richDemo('America/Sao_Paulo',Date.UTC(2026,11,12));validateFinance(w);
 assert.ok(new Set(w.entries.map(e=>e.date.slice(0,7))).size>=5);
 assert.ok(financials(w,{projectId:'brand'}).resultCents>0);
 assert.ok(financials(w,{projectId:'launch'}).resultCents<0);
 assert.ok(financials(w,{projectId:'brand'}).unbilledCents>0);
 assert.ok(financials(w).overdueCount>=1);
 assert.ok(w.invoices.some(i=>i.receipts.length&&i.receipts[0].cents<i.lines[0].cents));
});

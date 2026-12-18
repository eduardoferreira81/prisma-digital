import test from 'node:test';
import assert from 'node:assert/strict';
import { priceEstimate } from '../../products/fieldops/src/domain/work.mjs';
import { orderTotals, realizedFinancials } from '../../products/changeorder/web/lib/domain.mjs';
import { workAmount, roundedDuration, rateQuote, fixedQuote } from '../../products/billable/web/lib/finance.mjs';

test('FieldOps estimate matches independent tax allocation across 100 scenarios', () => {
  for (let i = 1; i <= 100; i++) {
    const taxable = 1000 + 17 * i, exempt = 500 + 3 * i;
    const discount = i * 2, contingency = i * 3, taxBps = 500 + i;
    const lines = [{sellCents:taxable,costCents:600,taxable:true},{sellCents:exempt,costCents:250,taxable:false}];
    const actual = priceEstimate(lines,{discountCents:discount,contingencyCents:contingency,taxBps});
    const before = taxable + exempt + contingency, net = before - discount;
    const tax = Math.round((taxable + contingency) * net / before * taxBps / 10000);
    assert.equal(actual.amountCents,net);
    assert.equal(actual.taxCents,tax);
    assert.equal(actual.totalCents,net+tax);
    assert.equal(actual.estimatedResultCents,net-850);
  }
  assert.equal(priceEstimate([]).totalCents,0);
  assert.throws(() => priceEstimate([{sellCents:100,costCents:50,taxable:true}],{discountCents:101}));
});

test('ChangeOrder markup, margin, ledger and realized result match references', () => {
  const order = {items:[{quantity:1,unitCents:10000}],rate:20,status:'Billed',
    events:[{status:'Approved',approvedCents:15000},{status:'Completed'}],
    bills:[{cents:15000}],receipts:[{cents:10000}],actualCostCents:11000};
  assert.equal(orderTotals({...order,pricingMode:'markup'}).estimatedCents,12000);
  const totals = orderTotals({...order,pricingMode:'margin'});
  assert.equal(totals.estimatedCents,12500);
  assert.equal(totals.outstandingCents,5000);
  assert.deepEqual(realizedFinancials(order),{estimatedCostCents:10000,actualCostCents:11000,
    varianceCents:1000,revenueCents:15000,grossResultCents:4000,grossMarginPercent:'26.67'});
  assert.throws(() => orderTotals({...order,pricingMode:'margin',rate:100}));
  assert.equal(orderTotals({items:[{quantity:0.5,unitCents:101}],rate:0}).costCents,51);
});

test('Billable time rounding and quotes match independent reference amounts', () => {
  assert.equal(workAmount(1800000,1),1);
  assert.equal(workAmount(9000000,4000),10000);
  assert.equal(roundedDuration(61000,60000,'up'),120000);
  assert.equal(roundedDuration(90000,60000,'nearest'),120000);
  assert.equal(roundedDuration(119999,60000,'down'),60000);
  assert.equal(rateQuote({availableMs:160*3600000,billableBasisPoints:5000,
    desiredPayCents:400000,fixedCostCents:80000,operatingCents:20000,marginBasisPoints:2000}),7813);
  assert.deepEqual(fixedQuote({estimatedMs:9000000,costRateCents:4000,directCents:2000,
    riskBasisPoints:1000,marginBasisPoints:2000}),
    {laborCents:10000,baseCents:12000,breakEvenCents:13200,priceCents:16500});
  assert.throws(() => workAmount(-1,100));
  assert.throws(() => fixedQuote({estimatedMs:0,costRateCents:0,marginBasisPoints:10000}));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {financials, postInvoice, appendReceipt} from '../../products/billable/web/lib/finance.mjs';
import {projectContractImpact, monthlyLedger, realizedFinancials} from '../../products/changeorder/web/lib/domain.mjs';

test('Billable: independent partial payment and expense recovery ledger', () => {
  const H = 3600000, day = '2026-10-11';
  for (let i = 1; i <= 250; i++) {
    const time = 10000 + 17*i, expense = 1000 + 3*i, labor = 2500;
    const discount = i, gross = time + expense, net = gross - discount;
    const cash = Math.floor(net * (i % 9 + 1) / 10);
    const workspace = {
      projects: [{id:'p',clientId:'c',pricing:'hourly'}],
      entries: [{id:'t',projectId:'p',date:day,durationMs:H,billable:true,
        rateCents:time,costRateCents:labor}],
      expenses: [{id:'e',projectId:'p',date:day,cents:expense,reimbursable:true},
        {id:'n',projectId:'p',date:day,cents:200,reimbursable:false}],
      invoices: []
    };
    const posted = postInvoice(workspace, {id:'i',projectId:'p',date:day,
      discountCents:discount, lines:[{kind:'time',sourceId:'t',cents:time},
        {kind:'expense',sourceId:'e',cents:expense}]});
    const paid = appendReceipt(posted,'i',{id:'r',date:'2026-10-12',cents:cash});
    const result = financials(paid,{asOf:'2026-10-20'});
    // Cumulative proportional allocation uses integer floors.
    const recovered = cash - Number(BigInt(time)*BigInt(cash)/BigInt(gross));
    const profit = time - labor - expense - 200 + recovered;
    assert.equal(result.billedCents,net);
    assert.equal(result.receivedCents,cash);
    assert.equal(result.outstandingCents,net-cash);
    assert.equal(result.recoveredExpenseCents,recovered);
    assert.equal(result.resultCents,profit);
    assert.equal(result.unbilledCents,0);
    assert.equal(financials(paid,{asOf:'2026-10-11'}).receivedCents,0);
    assert.equal(workspace.invoices.length,0);
  }
});

test('ChangeOrder: approved exposure and dated cash ledger exclude drafts and archived orders', () => {
  for (let i=1;i<=250;i++) {
    const approved=10000+17*i, original=100000+31*i;
    const orders=[
      {projectId:'p',status:'Billed',events:[{status:'Approved',approvedCents:approved}],
       bills:[{date:'2026-10-12',cents:approved}],receipts:[{date:'2026-11-02',cents:i}]},
      {projectId:'p',status:'Approved',archived:true,events:[{status:'Approved',approvedCents:99999}]},
      {projectId:'p',status:'Draft',events:[]},
      {projectId:'other',status:'Approved',events:[{status:'Approved',approvedCents:55555}]}
    ];
    const impact=projectContractImpact({id:'p',contractRevenueCents:original},orders);
    assert.equal(impact.approvedExtrasCents,approved);
    assert.equal(impact.adjustedCents,original+approved);
    assert.deepEqual(monthlyLedger([orders[0]],'2026-11-20',2),[
      {month:'2026-10',billedCents:approved,receivedCents:0,count:1},
      {month:'2026-11',billedCents:0,receivedCents:i,count:1}
    ]);
    const realized=realizedFinancials({status:'Completed',items:[{quantity:1,unitCents:10000}],
      events:[{status:'Approved',approvedCents:approved},{status:'Completed'}],
      actualCostCents:approved+100});
    assert.equal(realized.grossResultCents,-100);
    assert.equal(realized.grossMarginPercent, (-(Math.round(1000000/approved))/100).toFixed(2));
  }
});

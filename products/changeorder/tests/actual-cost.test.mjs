import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustLedger, demoData, orderTotals, realizedFinancials, validateData} from '../web/lib/domain.mjs';
import {createArchive, createBackup, parseArchive, parseBackup} from '../web/lib/storage.mjs';

test('optional actual cost: exact signed variance and gross margin use approved completed revenue rather than collections',()=>{
  const [completed]=demoData().orders;
  assert.deepEqual(realizedFinancials(completed),{
    estimatedCostCents:58000,actualCostCents:null,varianceCents:null,revenueCents:72500,grossResultCents:null,grossMarginPercent:null
  });
  const tracked={...completed,actualCostCents:60000};
  assert.deepEqual(realizedFinancials(tracked),{
    estimatedCostCents:58000,actualCostCents:60000,varianceCents:2000,revenueCents:72500,grossResultCents:12500,grossMarginPercent:'17.24'
  });
  assert.deepEqual(orderTotals(tracked),orderTotals(completed));
  assert.equal(realizedFinancials({...tracked,actualCostCents:0}).grossMarginPercent,'100.00');
  assert.equal(realizedFinancials({...tracked,actualCostCents:80000}).grossMarginPercent,'-10.34');
  assert.equal(realizedFinancials({...tracked,actualCostCents:58000}).varianceCents,0);
  const receipt=tracked.receipts[0];
  const reversed=adjustLedger(tracked,'receipts',receipt.id,{date:receipt.date,reason:'Fixture correction',actor:'Test owner',recordedAt:new Date().toISOString()});
  assert.equal(reversed.actualCostCents,60000);
  assert.equal(orderTotals(reversed).receivedCents,0);
  assert.deepEqual(realizedFinancials(reversed),realizedFinancials(tracked));
});
test('no completed margin for work still underway or cancelled, and no percentage on zero or absent revenue',()=>{
  const [completed,submitted]=demoData().orders;
  assert.equal(realizedFinancials({...submitted,actualCostCents:123}).grossMarginPercent,null);
  assert.equal(realizedFinancials({...completed,status:'Cancelled',actualCostCents:123}).grossResultCents,null);
  assert.equal(realizedFinancials({...completed,status:'In Progress',actualCostCents:123}).revenueCents,null);
  const noCharge={status:'Completed',events:[{status:'Completed'}],actualCostCents:123};
  assert.equal(realizedFinancials(noCharge).grossResultCents,-123);
  assert.equal(realizedFinancials(noCharge).grossMarginPercent,null);
  const large={status:'Completed',events:[{status:'Approved',approvedCents:1},{status:'Completed'}],actualCostCents:Number.MAX_SAFE_INTEGER};
  assert.equal(realizedFinancials(large).grossMarginPercent,'-900719925474099000.00');
});
test('workspace and verified archive distinguish absent, explicit null and zero, rejecting invalid minor-unit values',async()=>{
  const workspace=demoData();
  assert.ok(validateData(workspace));
  assert.ok(!Object.hasOwn((await parseBackup(await createBackup(workspace))).orders[0],'actualCostCents'));
  workspace.orders[0].actualCostCents=0;
  workspace.orders[1].actualCostCents=null;
  workspace.orders[2].actualCostCents=51931;
  const restored=await parseArchive(await createArchive(workspace));
  assert.deepEqual(restored,workspace);
  assert.deepEqual(restored.orders.map(order=>realizedFinancials(order).actualCostCents),[0,null,51931,null]);
  for(const invalid of [NaN,Infinity,-1,2.5,'0','',Number.MAX_SAFE_INTEGER+1]){
    const bad=structuredClone(workspace);
    bad.orders[0].actualCostCents=invalid;
    assert.throws(()=>validateData(bad),/actual direct cost/i);
    await assert.rejects(createArchive(bad),/actual direct cost/i);
  }
});

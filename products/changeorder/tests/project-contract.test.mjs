import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demoData, projectContractImpact, transition, validateData} from '../web/lib/domain.mjs';
import {createArchive, parseArchive} from '../web/lib/storage.mjs';

test('only currently approved active scope changes the original contract value',()=>{
  const d=demoData(), project=d.projects[0], [completed,submitted,other,approved]=d.orders;
  assert.equal(projectContractImpact(project,d.orders),null);
  project.contractRevenueCents=2000000;
  const cancelled=transition({...approved,projectId:project.id,id:'cancelled',code:'CANCEL'},'Cancelled');
  const archived={...approved,projectId:project.id,id:'archived',code:'ARCHIVE',archived:true};
  d.orders.push(cancelled,archived);
  assert.equal(validateData(d),d);
  assert.equal(project.budgetCents,2200000);
  assert.deepEqual(projectContractImpact(project,[completed,submitted,other,approved,cancelled,archived]),{
    originalCents:2000000, approvedExtrasCents:72500, adjustedCents:2072500, increasePercent:'3.6%'
  });
  assert.deepEqual(projectContractImpact({...project,contractRevenueCents:0},d.orders),{
    originalCents:0, approvedExtrasCents:72500, adjustedCents:72500, increasePercent:null
  });
});

test('workspace rejects malformed contract values and integer overflow before save',()=>{
  const d=demoData(), project=d.projects[0];
  for(const value of ['',-1,1.1,'100','abc',NaN,Infinity]){
    project.contractRevenueCents=value;
    assert.throws(()=>validateData(d),/Original contract value/);
  }
  project.contractRevenueCents=Number.MAX_SAFE_INTEGER;
  assert.throws(()=>validateData(d),/Contract value with approved extras/);
  project.contractRevenueCents=Number.MAX_SAFE_INTEGER-72500;
  assert.equal(validateData(d),d);
  assert.equal(projectContractImpact(project,d.orders).adjustedCents,Number.MAX_SAFE_INTEGER);
});

test('binary backup preserves optional original contract without synthesizing one on old projects',async()=>{
  const d=demoData();
  d.projects[0].contractRevenueCents=1000000;
  const restore=await parseArchive(await createArchive(d));
  assert.deepEqual(restore,d);
  assert.equal(Object.hasOwn(restore.projects[1],'contractRevenueCents'),false);
});

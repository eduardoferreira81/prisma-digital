import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {parseMinor, editMinor, formatMinor, workspaceHasMoney} from '../src/domain/currency-030.mjs';
import {previewImport} from '../src/domain/extras.mjs';
import {report,reportCsv} from '../src/domain/reports-020.mjs';
const require=createRequire(import.meta.url);
const {WorkspaceStore}=require('../desktop/storage.cjs');

test('0/2/3-decimal parsing and large values use exact integer math, not floating point',()=>{
 assert.equal(parseMinor('123','JPY'),123);
 assert.equal(parseMinor('0.005','KWD'),5);
 assert.equal(parseMinor('-0.005','KWD'),-5);
 assert.equal(parseMinor('3.4','EUR'),340);
 assert.equal(parseMinor('90071992547409.91','USD'),Number.MAX_SAFE_INTEGER);
 assert.equal(editMinor(-9007199254740991,'KWD'),'-9007199254740.991');
 assert.equal(editMinor(1234,'JPY'),'1234');
 assert.equal(formatMinor(1234,'JPY'),'¥1,234');
 assert.match(formatMinor(-5,'KWD'),/^-KWD\s0\.005$/);
 assert.match(formatMinor(9007199254740991,'USD'),/\$90,071,992,547,409\.91/);
 assert.equal(formatMinor(180,'USD'),'$1.80');
 assert.equal(formatMinor(null,'JPY'),'—');
 for(const [v,c] of [['1.0','JPY'],['1.001','EUR'],['1.0001','KWD'],['9,000','JPY'],['9e3','USD'],['90071992547409.92','USD'],['1','XXX']])
   assert.throws(()=>parseMinor(v,c));
});
test('Legacy records and nested quote snapshots prevent silent currency changes; contacts alone do not',async()=>{
 const {empty,apply}=await import('../src/engine.mjs');
 const cfg=currency=>({company:'Currency fixture',zone:'UTC',currency});
 let s=empty();
 s=apply(s,'customer.add',{name:'Historical owner'});
 assert.equal(workspaceHasMoney(s),false);
 s=apply(s,'settings.update',cfg('KWD'));
 assert.equal(s.settings.currency,'KWD');
 s=apply(s,'catalog.add',{name:'Historical rate',kind:'labor',priceCents:0});
 assert.equal(workspaceHasMoney(s),true);
 assert.throws(()=>apply(s,'settings.update',cfg('JPY')),/financial records/);
 assert.equal(s.settings.currency,'KWD');
 assert.equal(apply(s,'settings.update',cfg('KWD')).settings.currency,'KWD');
 const archived=empty();
 archived.settings.estimatePackages=[{id:'snapshot',name:'Old',lines:[{costCents:1}]}];
 assert.equal(workspaceHasMoney(archived),true);
});
test('Catalog import rejects unstated or other currencies outside USD and exports exact scoped minor units',async()=>{
 const {apply,empty}=await import('../src/engine.mjs');
 const state=apply(empty(),'settings.update',{company:'Local test',zone:'UTC',currency:'JPY'});
 const fixture=(code)=>'name,kind,priceCents,currency\nValve,material,123,'+code+'\n';
 assert.equal(previewImport(state,fixture('USD'),{entity:'catalog'}).canImport,false);
 assert.equal(previewImport(state,fixture(''),{entity:'catalog'}).canImport,false);
 const preview=previewImport(state,fixture('JPY'),{entity:'catalog'});
 assert.equal(preview.canImport,true);
 assert.equal(preview.rows[0].values.priceCents,123);
 const updated=apply(state,'csv.import',{entity:'catalog',csv:fixture('JPY')});
 assert.equal(updated.catalog[0].priceCents,123);
 const csv=reportCsv(report(updated,'catalog'));
 assert.match(csv,/Price \(JPY minor units\)/);
 assert.match(csv,/,"123",/);
 assert.equal(previewImport(state,csv,{entity:'catalog'}).canImport,true);
});
test('Protected backup keeps denomination and amount; cross-currency restore into funded workspace cannot mutate it',async()=>{
 const {empty,apply}=await import('../src/engine.mjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fieldops-money-'));
 try{
   const create=async(name,currency)=>{
     const store=new WorkspaceStore(path.join(dir,name));
     const s=apply(empty(),'settings.update',{company:name,zone:'UTC',currency});
     await store.save('live',s,0);
     const next=apply(s,'catalog.add',{name:'Valve',kind:'material',priceCents:1234});
     await store.save('live',next,1);return store;
   };
   const source=await create('source','JPY'),other=await create('other','KWD');
   const password=' leading and trailing QA space ';
   const backup=await source.backup('live',password),prior=await other.load('live');
   await assert.rejects(other.preview('live',backup,password),/financial records cannot change currency/);
   assert.deepEqual(await other.load('live'),prior);
   const destination=new WorkspaceStore(path.join(dir,'destination'));
   const preview=await destination.preview('live',backup,password);
   assert.equal(preview.summary.currency,'JPY');
   await destination.restore('live',preview.token,0);
   const final=await destination.load('live');
   assert.equal(final.state.settings.currency,'JPY');
   assert.equal(final.state.catalog[0].priceCents,1234);
   const changed=structuredClone(final.state);changed.settings.currency='USD';changed.revision++;
   await assert.rejects(destination.save('live',changed,final.revision),/financial records/);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('Estimate fractional quantities and tax round at the smallest selected ISO unit',async()=>{
 const {empty,apply}=await import('../src/engine.mjs');
 for (const [currency,price,expected] of [['JPY','1','2'],['KWD','0.001','0.002'],['BRL','0.01','0.02']]){
  let s=apply(empty(),'settings.update',{company:'Rounding',zone:'UTC',currency});
  s=apply(s,'customer.add',{name:'Sample'});
  const customerId=s.customers[0].id;
  s=apply(s,'location.add',{customerId,name:'Depot',address:'42 Main St'});
  s=apply(s,'estimate.add',{
   customerId,locationId:s.locations[0].id,title:'Fractional parts',
   taxBps:5000,lines:[{description:'Half unit',quantity:'0.500',unitPriceCents:parseMinor(price,currency),unitCostCents:0}],
  });
  const r=s.estimates[0];
  // 0.5×1 = 0.5 minor unit -> 1; 50% tax of 1 = 0.5 -> 1. Sum = 2.
  assert.equal(r.subtotalCents,1);
  assert.equal(r.taxCents,1);
  assert.equal(editMinor(r.totalCents,currency),expected);
 }
});

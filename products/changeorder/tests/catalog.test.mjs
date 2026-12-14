import test from 'node:test';
import assert from 'node:assert/strict';
import {COST_KINDS,COST_CATALOG_LIMIT,emptyData,validateData} from '../web/lib/domain.mjs';

test('catalog import validates allowed types, unique records, safe money and bounded lists',()=>{
  const make=costCatalog=>{const data=emptyData();data.settings.costCatalog=costCatalog;return data;};
  const good=COST_KINDS.map((kind,i)=>({id:String(i),kind,description:kind+' default',unitCents:i*100}));
  assert.deepEqual(validateData(make(good)).settings.costCatalog,good);
  assert.doesNotThrow(()=>validateData(emptyData()),'old records without a catalog open unchanged');
  for(const change of [{kind:'Miscellaneous'},{unitCents:-1},{unitCents:1.9},{unitCents:100_000_000_001},{description:' '},{description:'x'.repeat(181)}])
    assert.throws(()=>validateData(make([{...good[0],...change}])),/Cost catalog/);
  assert.throws(()=>validateData(make([good[0],good[0]])),/Duplicate ID/);
  assert.throws(()=>validateData(make(Array.from({length:COST_CATALOG_LIMIT+1},(_,id)=>({...good[0],id:String(id)})))),/Cost catalog/);
});

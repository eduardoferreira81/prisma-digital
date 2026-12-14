import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogToCsv,previewCatalogCsv,CATALOG_CSV_MAX_BYTES} from '../web/lib/storage.mjs';

const usd={currency:'USD',costCatalog:[]};
const header='Category,Description,Unit Cost,Currency\n';
const item=(description,unitCents,kind='Materials')=>({description,unitCents,kind});

test('catalog CSV handles office dialects, embedded punctuation and decimals',()=>{
  assert.deepEqual(previewCatalogCsv('\uFEFFCategory;Description;Unit Cost;Currency\r\nMaterials;"Aço; ""especial""" ;2,50;USD'.replace('" ;','";'),usd),
    {added:[item('Aço; "especial"',250)],skipped:0});
  assert.deepEqual(previewCatalogCsv(header+'labor,"Fixação, vedação\nPor equipe",100.10,usd',usd),
    {added:[item('Fixação, vedação\nPor equipe',10010,'Labor')],skipped:0});
  assert.deepEqual(previewCatalogCsv(header+'Other,Free allocation,0,USD',usd).added,[item('Free allocation',0,'Other')]);
  assert.equal(previewCatalogCsv(catalogToCsv(usd,{template:true}),usd).added.length,1);
});

test('CSV export safeguards formula-looking literals without breaking app round trip',()=>{
  const costCatalog=[item('=2+2',125),item('Simple, "quoted"',20,'Labor'),item('Prisma text: already text',17),item('＠tooling',100)];
  const csv=catalogToCsv({...usd,costCatalog});
  assert.match(csv, /"Prisma text: =2\+2"/);
  assert.match(csv, /"Simple, ""quoted"""/);
  assert.deepEqual(previewCatalogCsv(csv,usd).added,costCatalog);
});

test('catalog CSV is add-only, checks duplicates and never changes current inputs',()=>{
  const settings={currency:'USD',costCatalog:[item('Bolts',125)]};
  const original=structuredClone(settings);
  assert.deepEqual(previewCatalogCsv(header+'Materials,BOLTS,1.25,USD\nOther,Drill,10,USD\nOther,drill,10.00,USD',settings),
    {added:[item('Drill',1000,'Other')],skipped:2});
  assert.throws(()=>previewCatalogCsv(header+'Other,Fresh,0,USD\nMaterials,Bolts,5,USD',settings),/different price/);
  assert.throws(()=>previewCatalogCsv(header+'Other,Drill,1,USD\nOther,drill,2,USD',settings),/different price/);
  assert.deepEqual(settings,original);
});

test('catalog CSV rejects migration ambiguity, corruption and over-capacity',()=>{
  for(const [row,label] of [
    ['Materials,Bolts,1.25,BRL',/Currency/],['Materials,Bolts,1e2,USD',/decimals/],
    ['Materials,Bolts,1000000000.01,USD',/one billion/],['Materials,"Not closed,1.00,USD',/Malformed/],
    ['Service,Paint,10,USD',/Materials/],['Materials,Bolts,10,USD,too much',/Malformed/],
    ['Materials,Bolts,10',/four columns/],['Materials,,'+'10,USD',/Description/]
  ])assert.throws(()=>previewCatalogCsv(header+row,usd),label);
  assert.throws(()=>previewCatalogCsv('Description,Category,Unit Cost,Currency\n',usd),/template headers/);
  assert.throws(()=>previewCatalogCsv('a'.repeat(CATALOG_CSV_MAX_BYTES+1),usd),/256 KiB/);
  const costCatalog=Array.from({length:250},(_,i)=>item('saved '+i,5));
  assert.throws(()=>previewCatalogCsv(header+'Materials,extra,1,USD',{...usd,costCatalog}),/250 items/);
});

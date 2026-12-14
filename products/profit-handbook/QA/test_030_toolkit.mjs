import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const root=path.resolve(process.argv[2]);
const worksheetDir=path.resolve(process.argv[3]??path.join(root,'Worksheets'));
const cases=JSON.parse(fs.readFileSync(path.join(root,'QA','case-fixtures.json'),'utf8')).cases;
await run();
async function run(){
 const names=['Overhead','Labor','Pricing','Estimate','Actuals','Changes','Cash','Weekly','Customers','30 Days'];
 let count=0;
 const load=async product=>{const w=await SpreadsheetFile.importXlsx(await FileBlob.load(path.join(worksheetDir,`Prisma-Contractor-Toolkit-${product}.xlsx`)));w.recalculate();return w;};
 const cell=(w,s,a)=>w.worksheets.getItem(s).getRange(a);
 const set=(w,s,entries)=>{for(const [a,v] of entries)cell(w,s,a).values=[[v]];w.recalculate();};
 const check=(w,s,a,b,label)=>{const actual=cell(w,s,a).values[0][0];
   const ok=typeof b==='number'?typeof actual==='number'&&Math.abs(actual-b)<=Math.max(1e-8,Math.abs(b)*1e-12):
     b===''?(actual===null||actual===''):actual===b;
   assert.equal(ok,true,`${label} ${s}!${a}: expected ${JSON.stringify(b)}, got ${JSON.stringify(actual)}`);
   console.log(`PASS ${label} | ${s}!${a} = ${JSON.stringify(actual)}`); ++count;};
 const test=(w,s,label,e,v)=>{const old=e.map(([a])=>[a,cell(w,s,a).values[0][0]]);
   try{set(w,s,e);for(const [a,b] of v)check(w,s,a,b,label);}finally{set(w,s,old);}};
 const clean=await load('Clean'),demo=await load('Demo');
 for(const [n,a,d,v] of [
  ['Overhead','C23',15000,''],['Labor','D15',50,''],['Pricing','C14',10666.67,''],
  ['Estimate','E21',18909.1,''],['Actuals','F17',3000,''],['Changes','J40',2400,''],
  ['Cash','F24',-3500,''],['Weekly','F6',7,9],['Customers','G35',6750,''],['30 Days','F6',1,0],
 ]) {assert.ok(names.includes(n));check(clean,n,a,v,'clean fresh');check(demo,n,a,d,'demo fresh');}
 test(demo,'Overhead','pasted negative overhead',[['C8',-1]],[['C17',''],['C20',''],['C23','']]);
 test(demo,'Overhead','pasted text overhead',[['C8','325 USD']],[['C17',''],['C20',''],['C23','']]);
 test(demo,'Labor','one productive hour',[['C9',1]],[['C15',64000],['C14',.0005]]);
 test(demo,'Pricing','round up fractional cent',[['C8',100],['C13',.33]],[['C14',149.26]]);
 test(demo,'Estimate','cost without quantity',[['C9',null]],[['E9',''],['E21','']]);
 test(demo,'Actuals','zero revenue: show loss, not a margin',[['C6',0]],[['F17',-17000],['F18','n.a.']]);
 test(demo,'Changes','literal wildcard and duplicate IDs',[['B9','CO?~*'],['B10','CO?~*']],
      [['K9','Duplicate ID'],['K10','Duplicate ID'],['L9',''],['L10','']]);
 test(demo,'Weekly','all complete',[...Array(9)].map((_,i)=>[`C${9+i}`,'Complete']),[['F6',0]]);
 test(demo,'Customers','orphan revenue must not dilute margin',[['C12',9000]],[['C36','Add customer name'],['C35',''],['H35',''],['J35','']]);
 test(demo,'Customers','orphan zero hours still needs name',[['I12',0]],[['C36','Add customer name'],['I35',''],['J35','']]);
 test(demo,'Customers','invalid pasted negative support cost',[['E9',-1]],[['F9',''],['G9',''],['E35',''],['H35','']]);
 test(demo,'Customers','negative contribution remains included',[['E9',6000]],[['G9',-1200],['G35',2550],['H35',2550/35000]]);
 test(demo,'30 Days','30-day rollover from leap day',[['C6',(Date.UTC(2028,1,29)-Date.UTC(1899,11,30))/86400000]],
      [['E9',(Date.UTC(2028,1,29)-Date.UTC(1899,11,30))/86400000],['E38',(Date.UTC(2028,2,29)-Date.UTC(1899,11,30))/86400000]]);
 function cash(e,open,floor,expected,gap,label){
   const edits=[['C6',open],['C7',floor],...e.flatMap(([x,y],i)=>[[`B${10+i}`,`Interval ${i+1}`],[`C${10+i}`,x],[`D${10+i}`,y]])];
   const results=[...expected.map((v,i)=>[`F${10+i}`,v]),['F24',Math.min(open,...expected)],['G25',gap],['G26','No gaps in entered periods']];
   test(clean,'Cash',label,edits,results);
 }
 const files=fs.readFileSync(path.join(root,'Manuscript','ch17.md'),'utf8').split('\n');
 const h=files.findIndex(x=>x.startsWith('| Week | A receipts'));assert.ok(h>=0);
 const dollars=x=>Number(x.replaceAll('$','').replaceAll(',','').replaceAll('−','-'));
 const rows=files.slice(h+2,h+6).map(x=>x.trim().slice(1,-1).split('|').map(v=>dollars(v.trim())));
 cash(rows.map(([,a,ac,b,bc,s])=>[a+b,ac+bc+s]),9000,1500,rows.map(x=>x[6]),4000,'chapter 17 simultaneous');
 const lagged=Array.from({length:5},(_,i)=>[(rows[i]?.[1]??0)+(rows[i-1]?.[3]??0), (rows[i]?.[2]??0)+(rows[i-1]?.[4]??0)+1000]);
 cash(lagged,9000,1500,[5000,-500,1500,7000,10000],2000,'chapter 17 B one week later');
 for(const c of cases){
   const x=c.expected;
   cash(c.cash.map(y=>y.slice(0,2)),0,0,c.cash.map(y=>y[2]),-Math.min(0,...c.cash.map(y=>y[2])),`case ${c.id} ledger`);
   const edits=[['C6',x.earned],...Array.from({length:5},(_,i)=>[[`C${i+9}`,c.components_estimated[i]??0],[`D${i+9}`,c.components_actual[i]??0],[`E${i+9}`,0]]).flat()];
   test(clean,'Actuals',`case ${c.id} worksheet reconciliation`,edits,[['C15',x.estimated_cost],['D15',x.actual_cost],['F15',x.actual_cost],['C17',x.estimated_gross],['F17',x.actual_gross],['F18',x.actual_gross/x.earned],['F19',x.variance]]);
 }
 test(clean,'Cash','opening deficit is part of funding gap',[['C6',-300],['C7',100],['B10','Deposit'],['C10',500],['D10',0]],[['F10',200],['F24',-300],['G25',400]]);
 console.log(`TOTAL ${count} saved-workbook assertions (10 tabs; both protected files)`);
}

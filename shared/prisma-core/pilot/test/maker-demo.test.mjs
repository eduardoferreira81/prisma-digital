import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../products/maker-demo/calculator.js',import.meta.url),'utf8');
const calc=runInNewContext(src+'; calculate');
for(const [label,argv,sales,profit] of [
 ['feira', [15,2000,800,100,8500],30000,8000],
 ['online', [10,2000,800,100,0],20000,11000],
 ['zero', [0,2000,800,100,8500],0,-8500],
 ['prejuízo', [10,500,800,100,8500],5000,-12500],
 ['centavos', [3,2099,801,143,171],6297,3294]
])test(label,()=>{const x=calc(...argv);assert.equal(x.sales,sales);assert.equal(x.profit,profit)});

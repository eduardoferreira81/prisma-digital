// Integration benchmark: run deliberately with node tests/import-scale.mjs.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {cpus,platform,arch,totalmem} from 'node:os';
import {emptyWorkspace} from '../web/lib/workspace.mjs';
import {previewImport,applyImport} from '../web/lib/imports.mjs';
import {financials} from '../web/lib/finance.mjs';
import {createArchive,parseArchive} from '../web/lib/storage.mjs';
const N=100_000, begin=Date.UTC(2025,0,1), ms=60_000;
const data=emptyWorkspace();
data.clients.push({id:'bench-client',name:'Studio'});
data.projects.push({id:'bench-project',clientId:'bench-client',name:'Test',pricing:'hourly',contractCents:null});
const rss=()=>Math.round(process.memoryUsage().rss/1024/1024);
const metrics={};
function timed(key,cb){const start=performance.now();const result=cb();metrics[key+'Ms']=Math.round(performance.now()-start);metrics[key+'RssMiB']=rss();return result;}
async function timedAsync(key,cb){const start=performance.now();const result=await cb();metrics[key+'Ms']=Math.round(performance.now()-start);metrics[key+'RssMiB']=rss();return result;}
const text=timed('generate',()=>['startAt,endAt,project,billable,rate,costRate,currency',...Array.from({length:N},(_,i)=>{
 const t=begin+i*ms;
 return new Date(t).toISOString()+','+new Date(t+ms).toISOString()+',Test,true,60.00,30.00,USD';
})].join('\n'));
const plan=timed('preview',()=>previewImport(text,{kind:'entries'},data));
assert.equal(plan.count,N);assert.equal(plan.issueCount,0);
const imported=timed('commit',()=>applyImport(plan,data));
assert.equal(imported.entries.length,N);assert.equal(data.entries.length,0);
assert.equal(new Set(imported.entries.map(x=>x.id)).size,N);
const result=timed('calculate',()=>financials(imported));
assert.deepEqual([result.workedMs,result.billableMs,result.overlapCount,result.producedCents,result.resultCents],[N*ms,N*ms,0,N*100,N*50]);
const archive=await timedAsync('archive',()=>createArchive(imported));
const restored=await timedAsync('restore',()=>parseArchive(archive));
assert.equal(restored.entries.length,N);
assert.deepEqual(restored.entries,imported.entries);
assert.deepEqual(financials(restored),result);
console.log(JSON.stringify({rows:N,csvBytes:new TextEncoder().encode(text).byteLength,pbakBytes:archive.size,
 node:process.version,platform:platform(),arch:arch(),cpuModel:cpus()[0]?.model,visibleLogicalCpus:cpus().length,
 osVisibleMemoryMiB:Math.round(totalmem()/1024/1024),workedMs:result.workedMs,producedCents:result.producedCents,resultCents:result.resultCents,
 ...metrics},null,2));

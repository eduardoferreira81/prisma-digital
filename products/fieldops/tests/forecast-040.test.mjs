import test from 'node:test';
import assert from 'node:assert/strict';
import {localPlanningEstimate} from '../src/domain/forecast-040.mjs';
const today='2026-12-12',planningDay='2026-12-13';
function fixture(){
 const jobs=[{id:'a',category:'Repair',status:'completed'},{id:'b',category:'Paint',status:'completed'}];
 const visits=[30,40,50,60,70,80,90,100,0,null].map((actualMinutes,i)=>({id:'v'+i,jobId:'a',status:'completed',completedAt:'2026-12-'+String(6+i%3).padStart(2,'0')+'T12:00:00Z',actualMinutes}));
 visits.push({id:'today',jobId:'a',status:'completed',completedAt:today+'T15:00:00Z',actualMinutes:120});
 visits.push({id:'undated',jobId:'a',status:'completed',completedAt:null,actualMinutes:65});
 visits.push({id:'paint',jobId:'b',status:'completed',completedAt:'2026-12-08T15:00:00Z',actualMinutes:100});
 visits.push({id:'booked',jobId:'b',teamId:'staff',status:'scheduled',start:planningDay+'T10:00:00Z',end:planningDay+'T11:00:00Z',travelMinutes:15});
 const team=[{id:'staff',name:'Professional',workingHours:{0:[['09:00','12:00'],['13:00','15:00']]},
 timeOff:[{start:planningDay+'T13:30:00Z',end:planningDay+'T14:00:00Z'}]}, {id:'unknown',name:'Unknown hours'}];
 return {settings:{zone:'UTC'},jobs,visits,team};
}
test('estimates with known empirical quantiles and fragmented capacity; past days only',()=>{
 const s=fixture(),copy=structuredClone(s);
 const m=localPlanningEstimate(s,{today,planningDay,days:30,category:'Repair'});
 assert.equal(m.from,'2026-11-12');assert.equal(m.to,'2026-12-11');
 assert.equal(m.n,8);assert.equal(m.distinctDays,3);
 assert.equal(m.invalidDuration,2);assert.equal(m.missingTime,1);
 assert.deepEqual(m.duration,{median:65,p25:47.5,p75:82.5,low:37,high:93,iqr:35});
 assert.equal(m.knownStaff,1);assert.equal(m.freeMinutes,180);
 assert.deepEqual(m.scenario,{low:0,median:0,high:3});
 assert.deepEqual(s,copy);
});
test('sparse category or same-day clusters cannot produce duration or capacity estimates',()=>{
 const s=fixture();
 assert.equal(localPlanningEstimate(s,{today,planningDay,category:'Paint'}).duration,null);
 for(const v of s.visits)if(v.id.startsWith('v'))v.completedAt='2026-12-06T12:00:00Z';
 assert.equal(localPlanningEstimate(s,{today,planningDay,category:'Repair'}).scenario,null);
 assert.throws(()=>localPlanningEstimate(s,{today,planningDay:today}),/tomorrow/);
});
test('no known roster is unknown, not zero; duration remains visible with qualifying observations',()=>{
 const s=fixture();s.team=[{id:'unknown',name:'Unknown hours'}];
 const m=localPlanningEstimate(s,{today,planningDay,category:'Repair'});
 assert.equal(m.freeMinutes,null);assert.equal(m.scenario,null);assert.equal(m.duration.median,65);
});

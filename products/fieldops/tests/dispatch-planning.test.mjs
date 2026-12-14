import {test} from 'node:test';import assert from 'node:assert/strict';
import {reviewDispatch} from '../src/domain/dispatch-planning.mjs';
const minute=60_000;
const base=()=>({settings:{zone:'America/New_York'},jobs:[{id:'live',status:'assigned'},{id:'cancelled',status:'cancelled'}],team:[
{id:'a',skills:['Electrical'],workingHours:{'1':[['09:00','17:00']]},timeOff:[{start:'2026-12-14T17:00:00Z',end:'2026-12-14T18:00:00Z'},{start:'2026-12-14T17:30:00Z',end:'2026-12-14T18:30:00Z'}]},
{id:'b',skills:['Electrical'],workingHours:null},
{id:'c',skills:['HVAC'],workingHours:{'1':[['09:00','17:00']]}},
{id:'d',archived:true,skills:['Electrical'],workingHours:{'1':[['09:00','17:00']]}}],
visits:[{id:'v',jobId:'live',teamId:'a',start:'2026-12-14T15:00:00Z',end:'2026-12-14T16:00:00Z',travelMinutes:10,actualMinutes:75,status:'completed'},
{id:'ghost',jobId:'cancelled',teamId:'a',start:'2026-12-14T14:00:00Z',end:'2026-12-14T15:00:00Z',status:'scheduled'}]});
test('joins real week schedules, blocks buffered time, explains omissions, and never schedules',()=>{const s=base(),before=structuredClone(s);const r=reviewDispatch(s,{date:'2026-12-14',requiredSkills:[' electrical '],serviceMinutes:60,travel:10});
 const x=r.available.find(x=>x.id==='a');assert.deepEqual([x.net,x.occupied,x.free],[390,80,310]);assert.deepEqual(r.candidates.map(p=>[p.id,p.startIso]),[['a','2026-12-14T18:40:00.000Z']]);assert.equal(r.duration.variance,15);assert.deepEqual(r.reasons.map(x=>x.reason),['availability-not-recorded','missing-skill','inactive']);assert.deepEqual(s,before);});
test('operational cutoffs and DST fold do not invent a slot',()=>{
 const s=base();assert.equal(reviewDispatch(s,{date:'2026-12-14',fromMinute:Date.parse('2026-12-15T05:00Z')/minute}).candidates.length,0);
 s.team=[{id:'a',skills:['Electrical'],workingHours:{'0':[['00:00','04:00']]}}];s.visits=[];
 const fold=reviewDispatch(s,{date:'2026-11-01',serviceMinutes:30});assert.equal(fold.available[0].net,300);
 const gap=reviewDispatch(s,{date:'2026-03-08',serviceMinutes:30});assert.equal(gap.available[0].net,180);
});

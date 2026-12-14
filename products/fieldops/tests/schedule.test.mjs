import test from 'node:test';
import assert from 'node:assert/strict';
import { reduce, resolveLocalTime, recurrenceDate, dispatchSummary, maintenanceSummary } from '../src/domain/schedule.mjs';

function fixture() {
 let id=0;
 const s={settings:{zone:'America/New_York'},team:[],visits:[],assets:[],plans:[],jobs:[
   {id:'j1',status:'draft',customerId:'c1',locationId:'l1',statusHistory:[]},
   {id:'j2',status:'draft',customerId:'c1',locationId:'l1',statusHistory:[]}
 ], customers:[{id:'c1'},{id:'c2'}],locations:[{id:'l1',customerId:'c1'}],history:[],attachments:[]};
 const ctx={id:()=>String(++id),now:()=> '2026-01-01T00:00:00Z'};
 const command=(type,data)=>reduce(s,{type,data},ctx);
 return {s,command};
}
const visit=(jobId,start,extra={})=>({jobId,start,durationMinutes:60,...extra});

test('local times preserve exact DST alternatives, reject gaps and invalid dates',()=>{
 assert.equal(resolveLocalTime('2026-11-01T01:30','America/New_York','earlier'),'2026-11-01T05:30:00.000Z');
 assert.equal(resolveLocalTime('2026-11-01T01:30','America/New_York','later'),'2026-11-01T06:30:00.000Z');
 assert.throws(()=>resolveLocalTime('2026-11-01T01:30','America/New_York'),/occurs twice/);
 assert.throws(()=>resolveLocalTime('2026-03-08T02:30','America/New_York'),/does not exist/);
 assert.throws(()=>resolveLocalTime('2026-02-30T02:30','America/New_York'),/Invalid/);
 assert.equal(resolveLocalTime('2026-02-28T00:00','Australia/Sydney'),'2026-02-27T13:00:00.000Z');
 assert.equal(resolveLocalTime('2026-01-01T07:00','America/Sao_Paulo'),'2026-01-01T10:00:00.000Z');
});
test('anchored recurrence resolves month ends and leap years without drift',()=>{
 assert.deepEqual([0,1,2,3].map(i=>recurrenceDate('2028-01-31',1,'months',i)),
  ['2028-01-31','2028-02-29','2028-03-31','2028-04-30']);
 assert.equal(recurrenceDate('2026-12-28',1,'weeks',1),'2027-01-04');
});
test('assigned multi-visit work keeps historical rates, statuses and per-visit records',()=>{
 const {s,command}=fixture();
 command('team.add',{name:'Taylor', rateCents:3100});
 const teamId=s.team[0].id;
 command('visit.add',visit('j1','2026-01-05T14:00Z',{teamId}));
 command('team.edit',{id:teamId,rateCents:4300});
 command('visit.move',{id:s.visits[0].id,start:'2026-01-05T15:00Z'});
 command('visit.add',visit('j1','2026-01-06T14:00Z',{teamId}));
 assert.equal(s.jobs.length,2);
 assert.equal(s.jobs[0].status,'assigned');
 assert.deepEqual(s.visits.map(x=>x.rateCents),[3100,4300]);
 assert.equal(dispatchSummary(s,'2026-01-05T15:30Z','2026-01-05T17:00Z').professionals[0].allocatedMinutes,30);
});
test('buffers, schedules, time off and unassignment are explicit',()=>{
 const {s,command}=fixture();
 command('team.add',{name:'Taylor', workingHours:{1:[['09:00','17:00']]}});
 const teamId=s.team[0].id;
 assert.throws(()=>command('visit.add',visit('j1','2026-01-05T14:00Z',{teamId,travelMinutes:10})),/outside working hours/);
 command('visit.add',visit('j1','2026-01-05T15:00Z',{teamId,travelMinutes:10}));
 assert.throws(()=>command('visit.add',visit('j2','2026-01-05T16:10Z',{teamId,travelMinutes:5})),/conflicts/);
 command('team.timeOff',{teamId,start:'2026-01-05T17:00Z',end:'2026-01-05T18:00Z'});
 assert.throws(()=>command('visit.add',visit('j2','2026-01-05T17:30Z',{teamId})),/time off/);
 command('visit.add',visit('j2','2026-01-05T17:30Z'));
 assert.throws(()=>command('visit.assign',{id:s.visits[1].id,teamId}),/time off/);
 assert.equal(dispatchSummary(s,'2026-01-05T00:00Z','2026-01-06T00:00Z').unassigned.length,1);
 command('team.removeTimeOff',{teamId,id:s.team[0].timeOff[0].id});
 command('visit.assign',{id:s.visits[1].id,teamId});
 command('visit.cancel',{id:s.visits[0].id,reason:'Customer rescheduled'});
 assert.equal(dispatchSummary(s,'2026-01-05T00:00Z','2026-01-06T00:00Z').visits.length,1);
});
test('recurring visits keep wall time across DST and reject duplicates or partial insertions',()=>{
 const {s,command}=fixture();
 const weekly={jobId:'j1',localStart:'2026-03-01T09:00',count:3,durationMinutes:45,unit:'weeks'};
 command('visit.series',weekly);
 assert.deepEqual(s.visits.map(v=>v.start),['2026-03-01T14:00:00.000Z','2026-03-08T13:00:00.000Z','2026-03-15T13:00:00.000Z']);
 assert.throws(()=>command('visit.series',weekly),/already exists/);
 assert.throws(()=>command('visit.series',{...weekly,jobId:'j2',localStart:'2026-03-01T02:30'}),/does not exist/);
 assert.equal(s.visits.length,3);
});
test('maintenance pauses, supports skip and reschedule, and generates no duplicate work orders',()=>{
 const {s,command}=fixture();
 assert.throws(()=>command('asset.add',{customerId:'c2',locationId:'l1',name:'Pump'}),/original customer/);
 command('asset.add',{customerId:'c1',locationId:'l1',name:'Pump',model:'CX1'});
 command('plan.add',{assetId:s.assets[0].id,title:'Inspect pump',startDate:'2028-01-31',unit:'months',interval:1});
 const id=s.plans[0].id;
 command('plan.skip',{id,date:'2028-02-29',reason:'Customer unavailable'});
 command('plan.override',{id,date:'2028-03-31',nextDate:'2028-04-04',reason:'Customer request'});
 command('plan.setStatus',{id,status:'paused'});
 assert.throws(()=>command('plan.generate',{id,through:'2028-04-01'}),/Only active/);
 command('plan.setStatus',{id,status:'active'});
 command('plan.generate',{id,through:'2028-04-01'});
 assert.equal(s.jobs.length,3);
 assert.equal(maintenanceSummary(s,'2028-02-01')[0].overdue,true);
 command('plan.generate',{id,through:'2028-04-04'});
 command('plan.generate',{id,through:'2028-04-04'});
 assert.equal(s.jobs.length,4);
 assert.equal(s.jobs.at(-1).maintenanceDate,'2028-03-31');
 assert.equal(s.jobs.at(-1).maintenanceDueDate,'2028-04-04');
 assert.equal(s.jobs.at(-1).assetId,s.assets[0].id);
});
test('unknown commands are reserved for other lanes; completed work rejects scheduling',()=>{
 const {s,command}=fixture();
 assert.equal(command('other.add',{}),false);
 s.jobs[0].status='completed';
 assert.throws(()=>command('visit.add',visit('j1','2026-01-05T15:00Z')),/no longer accepts/);
});
test('availability deductions union overlapping time off; unconfigured capacity is unknown',()=>{
 const {s,command}=fixture();
 command('team.add',{name:'Taylor',workingHours:{1:[['09:00','12:00'],['13:00','17:00']]}});
 command('team.add',{name:'Jordan'});
 const teamId=s.team[0].id;
 command('team.timeOff',{teamId,start:'2026-01-05T15:00Z',end:'2026-01-05T16:00Z'});
 command('team.timeOff',{teamId,start:'2026-01-05T15:30Z',end:'2026-01-05T16:30Z'});
 const d=dispatchSummary(s,'2026-01-05T00:00Z','2026-01-06T00:00Z');
 assert.deepEqual(d.professionals.map(x=>x.availableMinutes),[330,null]);
});
test('cancelled work does not block reassignment while original appointment is preserved',()=>{
 const {s,command}=fixture();
 command('team.add',{name:'Taylor'});
 const teamId=s.team[0].id;
 command('visit.add',visit('j1','2026-01-05T15:00Z',{teamId}));
 s.jobs[0].status='cancelled';
 command('visit.add',visit('j2','2026-01-05T15:00Z',{teamId}));
 assert.equal(s.visits.length,2);
 assert.deepEqual(dispatchSummary(s,'2026-01-05T00:00Z','2026-01-06T00:00Z').visits.map(v=>v.jobId),['j2']);
});
test('completed visits lock their assignment and timestamp and never invent actual minutes',()=>{
 const {s,command}=fixture();
 command('visit.add',visit('j1','2026-01-05T15:00Z'));
 const id=s.visits[0].id;
 assert.throws(()=>command('visit.complete',{id,actualMinutes:-1}),/Invalid/);
 command('visit.complete',{id});
 assert.equal(s.visits[0].status,'completed');
 assert.equal(s.visits[0].actualMinutes,null);
 assert.ok(s.visits[0].completedAt);
 assert.throws(()=>command('visit.move',{id,start:'2026-01-05T17:00Z'}),/Only a scheduled/);
 assert.throws(()=>command('visit.cancel',{id,reason:'Mistake'}),/no longer accepts/);
});

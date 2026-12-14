import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarModel,calendarEditEligible,rescheduleCalendarEntry,validateGapSchedule} from '../web/lib/calendar.mjs';
const ms = value => Date.parse(value);
const h = 3600000;
const row = (id,start,end,meta={})=>{
 const startMs=ms(start),endMs=ms(end);
 return {id,startMs,endMs,intervals:[{startMs,endMs}],durationMs:endMs-startMs,...meta};
};
function model(date,zone,entries,span=1,gapSchedule){return calendarModel({entries,zone,selectedDay:date,span,gapSchedule});}

test('calendar clips positioning at actual local days without inventing clock times for dates only',()=>{
 const positioned=row('across','2026-01-02T02:30Z','2026-01-02T04:30Z');
 const unpositioned={id:'float',localDate:'2026-01-01',durationMs:h};
 const days=model('2026-01-01','America/Sao_Paulo',[positioned,unpositioned],7);
 assert.deepEqual(days.slice(0,2).map(d=>d.blocks.map(b=>[b.startMs,b.endMs,b.clipped])),[
  [[ms('2026-01-02T02:30Z'),ms('2026-01-02T03:00Z'),true]],
  [[ms('2026-01-02T03:00Z'),ms('2026-01-02T04:30Z'),true]]
 ]);
 assert.deepEqual(days[0].floating,[unpositioned]);
 assert.equal(days[1].floating.length,0);
 assert.equal(days.flatMap(x=>x.blocks).length,2);
});

test('calendar spring and fall lengths reflect elapsed time, not 24-hour constants',()=>{
 const zone='America/Los_Angeles';
 const springs=[row('jump','2026-03-08T09:30Z','2026-03-08T10:30Z')];
 let [day]=model('2026-03-08',zone,springs);
 assert.equal(day.endMs-day.startMs,23*h);
 assert.equal(day.blocks[0].endMs-day.blocks[0].startMs,h);
 assert.equal(day.gaps[0].startMs,ms('2026-03-08T16:00Z'));
 const falls=[row('first','2026-11-01T08:30Z','2026-11-01T08:45Z'),row('second','2026-11-01T09:30Z','2026-11-01T09:45Z')];
 [day]=model('2026-11-01',zone,falls);
 assert.equal(day.endMs-day.startMs,25*h);
 assert.deepEqual(day.blocks.map(x=>x.overlap),[false,false]);
});

test('calendar separates overlap lanes and detects gaps without treating adjacency as overlap',()=>{
 const due=[
  row('a','2026-01-02T09:00Z','2026-01-02T10:00Z'),
  row('b','2026-01-02T09:30Z','2026-01-02T10:30Z'),
  row('c','2026-01-02T10:30Z','2026-01-02T11:00Z',{reviewRequired:true}),
  row('cancel','2026-01-02T10:00Z','2026-01-02T11:00Z',{canceled:true}),
 ];
 const [day]=model('2026-01-02','UTC',due);
 assert.deepEqual(day.blocks.map(x=>[x.row.id,x.lane,x.lanes,x.overlap]),[['a',0,2,true],['b',1,2,true],['c',0,1,false]]);
 assert.deepEqual(day.gaps,[{startMs:ms('2026-01-02T11:00Z'),endMs:ms('2026-01-02T17:00Z')}]);
});

test('calendar move protects rates and preserves exact duration and rounding snapshot; resize updates rounding',()=>{
 const x=row('safe','2026-01-02T01:15:04Z','2026-01-02T01:34:09Z',{date:'2026-01-02',rateCents:9000,costRateCents:2000,roundedMs:1200000,origin:'timer',billable:true,notes:'audit'});
 const options={zone:'America/Sao_Paulo',rounding:{mode:'up',incrementMs:900000}};
 const moved=rescheduleCalendarEntry(x,{...options,startMs:x.startMs+15*60000,endMs:x.endMs+15*60000});
 assert.equal(moved.date,'2026-01-01');
 assert.equal(moved.durationMs,x.durationMs);
 for(const key of ['id','roundedMs','origin','rateCents','costRateCents','notes','billable'])assert.equal(moved[key],x[key]);
 assert.notDeepEqual(moved.intervals,x.intervals);
 assert.equal(rescheduleCalendarEntry(x,{...options,startMs:x.startMs,endMs:x.endMs+15*60000}).roundedMs,45*60000);
});

test('calendar prohibits graphical edits to allocated, canceled, ambiguous, or multi-segment records',()=>{
 const x=row('x','2026-01-02T04:00Z','2026-01-02T05:00Z');
 assert.equal(calendarEditEligible(x),true);
 for(const flags of [{locked:true},{invoiceId:'inv'},{reviewRequired:true},{status:'void'},
  {intervals:[{startMs:x.startMs,endMs:x.startMs+1000},{startMs:x.endMs-1000,endMs:x.endMs}]}]){
  const y={...x,...flags};assert.equal(calendarEditEligible(y),false);
  assert.throws(()=>rescheduleCalendarEntry(y,{startMs:x.startMs+1000,endMs:x.endMs,zone:'UTC'}),/cannot be moved/);
 }
 assert.throws(()=>rescheduleCalendarEntry(x,{startMs:x.startMs,endMs:x.endMs,zone:'UTC',locked:true}),/cannot be moved/);
});

test('historical discontinuous and skipped civil dates produce only real local intervals',()=>{
 const across=row('across','2006-10-29T02:29Z','2006-10-29T03:35Z');
 const zone='America/St_Johns';
 const [sat,sun]=model('2006-10-28',zone,[across],7);
 assert.deepEqual(sat.blocks.map(x=>[x.startMs,x.endMs]),[
  [ms('2006-10-29T02:29Z'),ms('2006-10-29T02:30Z')],
  [ms('2006-10-29T02:31Z'),ms('2006-10-29T03:30Z')],
 ]);
 assert.deepEqual(sun.blocks.map(x=>[x.startMs,x.endMs]),[
  [ms('2006-10-29T02:30Z'),ms('2006-10-29T02:31Z')],
  [ms('2006-10-29T03:30Z'),ms('2006-10-29T03:35Z')],
 ]);
 const [skipped]=model('2011-12-30','Pacific/Apia',[row('prior','2011-12-30T09:00Z','2011-12-30T11:00Z')]);
 assert.deepEqual(skipped.spans,[]);
 assert.equal(skipped.blocks.length,0);
});

test('densely overlapping calendar data retain all rows with a bounded computation',()=>{
 const start=ms('2026-05-01T12:00Z'),endMs=start+h;
 const rows=Array.from({length:100000},(_,i)=>({id:String(i),startMs:start+i,endMs,durationMs:endMs-start-i}));
 const [day]=model('2026-05-01','Australia/Brisbane',rows);
 assert.equal(day.blocks.length,100000);
 assert.equal(new Set(day.blocks.map(x=>x.lane)).size,100000);
 assert.equal(day.blocks[0].lanes,100000);
});


test('gap highlighting follows configurable workdays, workspace clock and threshold; can be turned off',()=>{
 const weekdays={days:[1,2,3,4,5],start:'08:30',end:'16:15',minimumMinutes:45};
 const entries=[row('meeting','2026-01-05T12:00Z','2026-01-05T18:40Z')];
 const [mon,tue,wed,thu,fri,sat,sun]=model('2026-01-05','America/Sao_Paulo',entries,7,weekdays);
 assert.deepEqual(mon.gaps,[],'both exposed gaps are shorter than 45 minutes');
 assert.deepEqual(tue.gaps,[{startMs:ms('2026-01-06T11:30Z'),endMs:ms('2026-01-06T19:15Z')}]);
 assert.ok([wed,thu,fri].every(day=>day.gaps.length===1));
 assert.deepEqual([sat.gaps,sun.gaps],[[],[]]);
 const [day]=model('2026-01-05','America/Sao_Paulo',entries,1,{...weekdays,days:[]});
 assert.equal(day.gaps.length,0);
 assert.equal(day.blocks.length,1,'same records are still shown');
});

test('gap schedule rejects invalid restored settings and skips nonexistent local endpoints',async()=>{
 const {emptyWorkspace,validateWorkspace}=await import('../web/lib/workspace.mjs');
 const workspace=emptyWorkspace();
 const schedule={days:[0],start:'02:15',end:'04:30',minimumMinutes:30};
 workspace.settings.gapSchedule=schedule;
 assert.equal(validateWorkspace(workspace),workspace);
 assert.deepEqual(model('2026-03-08','America/Los_Angeles',[],1,schedule)[0].gaps,[]);
 for(const invalid of [{...schedule,days:[7]},{...schedule,days:[0,0]},{...schedule,start:'2:15'},{...schedule,end:'24:00'},
  {...schedule,end:schedule.start},{...schedule,minimumMinutes:29.5},{...schedule,minimumMinutes:0},'invalid']){
  assert.throws(()=>validateGapSchedule(invalid),/Choose workdays/);
  workspace.settings.gapSchedule=invalid;
  assert.throws(()=>validateWorkspace(workspace),/Choose workdays/);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyDispatchModel,renderWeekDispatch,weeklyDrop} from '../src/schedule-020.mjs';
const week=['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20'];
const visit=(id,teamId,start,end,jobId=id,status='scheduled')=>({id,teamId,start,end,jobId,status,travelMinutes:0});
const active=(id,title='Job '+id,status='assigned')=>({id,title,status});
const fixture=()=>{
 const short=Array.from({length:5},(_,i)=>visit('c'+i,'p1',week[0]+'T'+(14+i)+':00:00Z',week[0]+'T'+(14+i)+':30:00Z'));
 return {settings:{zone:'America/New_York'},team:[{id:'p2',name:'Zach',workingHours:null},{id:'p1',name:'Ada <Admin>',workingHours:{1:[['08:00','17:00']]}}],
  jobs:[...short.map(v=>active(v.id)),active('off','Evening call','scheduled'),active('none','Unassigned call','scheduled'),active('closed','Cancelled visit','cancelled')],
  visits:[...short,visit('off','p2','2026-12-15T04:30:00Z','2026-12-15T07:30:00Z'),
    visit('none',null,week[1]+'T18:00:00Z',week[1]+'T19:00:00Z'),
    visit('closed','p1',week[0]+'T14:00:00Z',week[0]+'T14:30:00Z')]};
};
test('weekly matrix keeps all day and professional assignments, continuations, overflow and full load',()=>{
 const s=fixture();
 const model=weeklyDispatchModel(s,{calendar:'week'},week);
 assert.equal(model.rows.length,3);assert.deepEqual(model.rows.map(r=>r.person?.id??null),[null,'p1','p2']);assert.equal(model.days.length,7);
 assert.equal(model.rows[1].cells[0].visits.length,5);assert.equal(model.rows[0].cells[1].visits.length,1);
 assert.equal(model.rows[1].cells[0].load.net,540);assert.equal(model.rows[1].cells[0].load.occupied,150);
 assert.equal(model.rows[2].cells[0].visits[0].continues,true);assert.equal(model.rows[2].cells[1].visits[0].continued,true);
 const selected=weeklyDispatchModel(s,{calendar:'week',teamFilter:'p1',jobFilter:'scheduled'},week);
 assert.equal(selected.rows.length,1);assert.equal(selected.rows[0].cells[0].load.occupied,150);
 assert.equal(selected.rows[0].cells[0].visits.length,0);
 const markup=renderWeekDispatch(s,{calendar:'week'},week,week[0]);
 assert.match(markup,/<summary>1 more<\/summary>/);assert.match(markup,/data-nav="next"/);
 assert.match(markup,/Ada &lt;Admin&gt;/);assert.match(markup,/title="2.5 hours occupied of 9.0 net working hours"/);
 assert.doesNotMatch(markup,/Cancelled visit|NaN/);
});
test('weekly drag previews intentional target and preserves wall time, duration and no-op',()=>{
 const v=visit('a','ada','2026-12-14T15:20:32.123Z','2026-12-14T16:00:32.123Z');
 const cell=(date,team,name)=>({dataset:{weekDispatch:date,weekTeam:team,weekName:name}});
 assert.equal(weeklyDrop(cell(week[0],'ada','Ada'),v,'America/New_York'),null);
 assert.deepEqual(weeklyDrop(cell(week[1],'','Unassigned'),v,'America/New_York').change,{start:'2026-12-15T15:20:32.123Z',teamId:null,zone:'America/New_York'});
 const move=weeklyDrop(cell(week[0],'ben','Ben'),v,'America/New_York');
 assert.match(move.summary,/Ben · Mon, Dec 14 · 10:20 AM EST–11:00 AM EST/);
 assert.equal(move.change.start,v.start);
 const over=visit('b','ada','2026-10-31T05:30:00Z','2026-10-31T06:30:00Z');
 assert.throws(()=>weeklyDrop(cell('2026-11-01','ada','Ada'),over,'America/New_York'),/occurs twice.*choose/);
 const gap=visit('g','a','2026-03-07T07:30:00Z','2026-03-07T08:30:00Z');
 assert.throws(()=>weeklyDrop(cell('2026-03-08','ada','Ada'),gap,'America/New_York'),/does not exist.*choose/);
 assert.equal(weeklyDrop(cell('2026-11-01','ben','Ben'),{...over,start:'2026-11-01T06:30:00Z',end:'2026-11-01T07:30:00Z'},'America/New_York').change.start,'2026-11-01T06:30:00.000Z');
});

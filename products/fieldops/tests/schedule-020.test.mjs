import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchDayBounds,timelineModel,timelineDrop,renderTimeline} from '../src/schedule-020.mjs';
import {empty,apply} from '../src/engine.mjs';

const visits=(id,jobId,teamId,start,end,extra={})=>({id,jobId,teamId,start:'2026-12-14T'+start+':00Z',end:'2026-12-14T'+end+':00Z',status:'scheduled',...extra});
const setup=()=>({settings:{zone:'America/New_York'},team:[{id:'p0',name:'Casey',workingHours:{1:[['08:00','17:00']]},timeOff:[visits('t','','','17:00','18:00')]},{id:'p1',name:'Morgan',workingHours:null}],jobs:[{id:'a',title:'Electrical & <repair>',status:'assigned'},{id:'b',title:'Inspection',status:'scheduled'},{id:'c',title:'Cancel me',status:'cancelled'}],visits:[
 visits('a','a','p0','14:00','14:30',{travelMinutes:10}),visits('b','b','p0','14:45','15:45',{travelMinutes:10}),visits('u','b',null,'15:30','17:30'),
 visits('cancel','c','p0','18:00','18:45')
]});
test('the day view has roster, elapsed positioning, travel conflicts and true availability',()=>{
 const s=setup(), [unassigned,p0,p1]=timelineModel(s,{calendar:'day'},['2026-12-14']);
 assert.equal(unassigned.placed.length,1);assert.equal(p0.placed.length,2);assert.equal(p0.team.name,'Casey');assert.equal(p1.load.known,false);
 assert.equal((p0.placed[1].b-p0.placed[1].a)/(p0.placed[0].b-p0.placed[0].a),2);
 assert.ok(p0.placed.every(v=>v.flags.includes('Overlapping visit or travel buffer')));
 assert.equal(p0.load.net,480);assert.equal(p0.load.occupied,125);assert.equal(p0.leave.length,1);
 const html=renderTimeline(s,{calendar:'day'},['2026-12-14'],'2026-12-14');
 assert.match(html,/Electrical &amp; &lt;repair&gt;/);assert.doesNotMatch(html,/Cancel me/);
 assert.match(html,/aria-label="Move .*Conflict|aria-label="Move .*Overlapping/);
});
test('week includes continued visits, works around DST offset days and preserves load under status filters',()=>{
 const s=setup();s.visits.push(visits('night','b',null,'23:30','23:59',{end:'2026-12-15T06:30:00Z'}));
 const all=timelineModel(s,{calendar:'week',teamFilter:'p0'},['2026-12-14','2026-12-15']);
 const filtered=timelineModel(s,{calendar:'week',teamFilter:'p0',jobFilter:'assigned'},['2026-12-14','2026-12-15']);
 assert.equal(all[0].placed.length,2);assert.equal(filtered[0].placed.length,1);assert.equal(all[0].load.occupied,filtered[0].load.occupied);
 const both=timelineModel(s,{calendar:'week'},['2026-12-14','2026-12-15']);
 assert.ok(both.every(l=>l.placed.some(x=>x.v.id==='night')));
 assert.equal(new Date(both[1].placed.find(x=>x.v.id==='night').a).toISOString(),'2026-12-15T05:00:00.000Z');
 assert.equal(dispatchDayBounds('2026-11-01','America/New_York').reduce((a,b)=>b-a)/3600000,25);
 assert.equal(dispatchDayBounds('2026-03-08','America/New_York').reduce((a,b)=>b-a)/3600000,23);
 assert.equal(dispatchDayBounds('2011-12-30','Pacific/Apia'),null);
});
test('drag identifies an explicit instant, snaps and preserves/changes assignment intentionally; core refuses unsafe move',()=>{
 const lane={dataset:{dropStart:String(Date.parse('2026-12-14T14:00:00Z')),dropEnd:String(Date.parse('2026-12-14T18:00:00Z')),dropTeam:'p0'},getBoundingClientRect:()=>({top:20,height:240})};
 assert.deepEqual(timelineDrop(lane,55,'America/New_York'),{start:'2026-12-14T14:30:00.000Z',zone:'America/New_York',teamId:'p0'});
 delete lane.dataset.dropTeam;assert.equal('teamId' in timelineDrop(lane,55,'America/New_York'),false);
 lane.dataset.dropTeam='';assert.equal(timelineDrop(lane,55,'America/New_York').teamId,null);
 const s=empty();Object.assign(s,setup());s.settings={...s.settings,company:'Demo',currency:'USD'};
 assert.throws(()=>apply(s,'visit.move',{id:'u',...timelineDrop({...lane,dataset:{...lane.dataset,dropTeam:'p0'}},55,'America/New_York')}),/conflicts with another/);
 assert.equal(s.visits.find(v=>v.id==='u').teamId,null);
});

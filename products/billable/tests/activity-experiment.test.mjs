import test from 'node:test';
import assert from 'node:assert/strict';
import { ActivityTimeline, POLICY } from '../experimental/activity/timeline.mjs';
const BASE = Date.UTC(2026,11,12,12);
const DAY = 86400000;
const sample = (offset, fields={}) => ({
  at: BASE + offset, monotonic: offset, powerEpoch: 0, state: 'active', app: 'editor.exe', ...fields
});
const consent = { acknowledged: true, scope: POLICY.consent };
function active(options) {
  const timeline = new ActivityTimeline(options);
  timeline.enable(consent);
  return timeline;
}
test('capture defaults off and rejects broad or implicit consent', () => {
  const timeline = new ActivityTimeline();
  assert.equal(timeline.status.enabled, false);
  assert.equal(timeline.observe(sample(0)), false);
  assert.throws(() => timeline.enable({ acknowledged:true }));
  assert.throws(() => timeline.enable({ ...consent, acknowledged:1 }));
  timeline.enable(consent);
  assert.equal(timeline.observe(sample(1000)), false);
  assert.equal(timeline.observe(sample(2000)), true);
  const [snapshot] = timeline.read(BASE+2000);
  assert.equal(snapshot.observedMs, 1000);
  assert.throws(() => { snapshot.observedMs = 0; });
  timeline.disable();
  assert.equal(timeline.observe(sample(3000)), false);
});
test('allowlists process basenames and rejects title/path/unknown keys without joining across failures', () => {
  const timeline = active();
  timeline.observe(sample(0));
  assert.throws(() => timeline.observe(sample(1000, { title:'private' })));
  assert.throws(() => timeline.observe(sample(1500, { app:'C:\\Users\\name\\editor.exe' })));
  assert.throws(() => timeline.observe(sample(1600, { app:'editor.exe\n' })));
  assert.throws(() => timeline.observe(sample(1700, { state:'idle' })));
  assert.equal(timeline.observe(sample(2000)), false);
  assert.equal(timeline.read(BASE+2000).length, 0);
});
test('samples compress adjacent spans, preserve real gaps and split app/idle changes', () => {
  const timeline = active();
  [sample(0),sample(1000),sample(2000,{app:'EDITOR.EXE'}),
    sample(3000,{state:'idle',app:null}),sample(4000,{state:'idle',app:null}),
    sample(5000,{state:'locked',app:null}),sample(6000),sample(7000)].forEach(s=>timeline.observe(s));
  const intervals=timeline.read(BASE+7000).map(({ state,app,observedMs })=>[state,app,observedMs]);
  assert.deepEqual(intervals,[['active','editor.exe',2000],['idle',null,1000],['active','editor.exe',1000]]);
});
test('power, clock divergence, long gaps and clock rollback never create observed intervals', () => {
  const timeline = active();
  const observe=(x,y)=>timeline.observe(sample(x,y));
  assert.equal(observe(0),false);
  assert.equal(observe(1000,{powerEpoch:1}),false);
  assert.equal(observe(2000,{powerEpoch:1,monotonic:1500}),true);
  assert.equal(observe(3000,{powerEpoch:1,monotonic:1600}),false);
  assert.equal(observe(2950,{powerEpoch:1,monotonic:1700}),false);
  assert.equal(observe(4000,{powerEpoch:1}),false);
  assert.equal(observe(20000,{powerEpoch:1}),false);
  timeline.discontinuity();
  assert.equal(observe(21000,{powerEpoch:1}),false);
  assert.equal(timeline.read(BASE+21000).length,1);
});
test('pause, exclusions and deletion cannot backfill elapsed gaps or reappear', () => {
  const timeline=active();
  timeline.observe(sample(0));timeline.observe(sample(1000));
  timeline.setPaused(true);
  assert.equal(timeline.observe(sample(2000)),false);
  timeline.setPaused(false);
  assert.equal(timeline.observe(sample(3000)),false);
  assert.equal(timeline.observe(sample(4000)),true);
  timeline.exclude('EDITOR.EXE');
  assert.throws(() => timeline.setRule('editor.exe','project-1'));
  assert.equal(timeline.observe(sample(5000)),false);
  assert.equal(timeline.observe(sample(6000)),false);
  assert.equal(timeline.read(BASE+6000).length,0);
  timeline.exclude('editor.exe',false);
  assert.equal(timeline.observe(sample(7000)),false);
  assert.equal(timeline.observe(sample(8000)),true);
  timeline.clearHistory();
  assert.equal(timeline.observe(sample(9000)),false);
  assert.equal(timeline.read(BASE+9000).length,0);
});
test('retention trims the visible boundary, invalidates stale reviews and resists clock rollback', () => {
  const timeline=active();
  timeline.observe(sample(0));timeline.observe(sample(1000));
  const [old]=timeline.read(BASE+1000);
  assert.throws(()=>timeline.setRetentionDays(0,BASE));
  timeline.setRetentionDays(1,BASE+DAY+500);
  const [trimmed]=timeline.read(BASE+DAY+500);
  assert.equal(trimmed.observedMs,500);
  assert.throws(()=>timeline.confirm(old.id,{ projectId:'p', acknowledged:true, expectedStart:old.start,expectedEnd:old.end,now:BASE+DAY+500 }));
  assert.equal(timeline.read(BASE+DAY+1000).length,0);
  assert.equal(timeline.read(BASE+2000).length,0);
});
test('rules only suggest; confirmed drafts exclude app identity, never bill, and validate the reviewed span', () => {
  const timeline=active();
  timeline.setRule('editor.exe','suggested');
  timeline.observe(sample(0));timeline.observe(sample(1000));
  const [initial]=timeline.read(BASE+1000);
  assert.equal(initial.suggestedProjectId,'suggested');
  const review={ projectId:'chosen',acknowledged:true,expectedStart:initial.start,expectedEnd:initial.end,now:BASE+2500 };
  assert.throws(()=>timeline.confirm(initial.id,{...review,acknowledged:false}));
  timeline.observe(sample(2000));
  assert.throws(()=>timeline.confirm(initial.id,review));
  assert.deepEqual(timeline.confirm(initial.id,{...review,expectedEnd:BASE+2000}),{
    projectId:'chosen',startAt:BASE,endAt:BASE+2000,billable:false,source:'reviewed-activity-draft'
  });
  assert.throws(()=>timeline.confirm(initial.id,{...review,expectedEnd:BASE+2000}));
});
test('large synthetic timeline prunes in chronological order without altering surviving spans',()=>{
  const timeline=active({retentionDays:1});
  for(let i=0;i<10000;i++){
    const first=i*9000;
    const app=i%2?'notes.exe':'editor.exe';
    timeline.observe(sample(first,{ app }));
    timeline.observe(sample(first+1000,{ app }));
  }
  const now=BASE+99_000_000;
  const rows=timeline.read(now);
  assert.ok(rows.length>8000 && rows.length<10000);
  assert.ok(rows[0].start>=now-DAY);
  assert.ok(rows.every((row,i)=>i===0||row.start>=rows[i-1].end));
  assert.ok(rows.slice(1).every(row=>row.observedMs===1000));
});

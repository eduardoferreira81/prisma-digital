import test from 'node:test';
import assert from 'node:assert/strict';
import {collectLocalAlerts} from '../src/domain/alerts-030.mjs';
import {maybeNotifyAlerts030,renderAlerts030} from '../src/alerts-030.mjs';
import {buildLocalAlertNotifier} from '../desktop/notifications-030.cjs';
import {seedDemo} from '../src/demo.mjs';
import {apply} from '../src/engine.mjs';

const fixed=new Date('2026-12-12T19:00:00Z'),today='2026-12-12';
test('local alerts use workspace dates, available stock after reservations and do not mutate',()=>{
 let s=seedDemo(fixed);s=apply(s,'purchase.activate');
 s=apply(s,'inventory.reserve',{storage:'Main',catalogId:s.catalog[0].id,jobId:s.jobs[0].id,quantity:3,originKey:'alert-fixture-hold'});
 s.serviceAssurance={warranties:[{id:'warranty',reference:'W-CASE',start:'2026-11-01',end:'2026-12-18'}],agreements:[]};
 const before=structuredClone(s), result=collectLocalAlerts(s,today,14);
 assert.ok(result.counts.maintenance>=1);
 assert.ok(result.rows.some(r=>r.group==='stock'&&r.title==='Relay assembly'&&r.detail.includes('3 reserved')));
 assert.ok(result.rows.some(r=>r.group==='pending'&&r.title==='Intermittent garage outlet'&&r.severity==='today'));
 assert.equal(result.counts.warranty,1);
 assert.equal(collectLocalAlerts(s,today,0).counts.warranty,0);
 assert.deepEqual(s,before);
 assert.throws(()=>collectLocalAlerts(s,'2026-02-30'),/horizon/);
});
test('renderer stays off by default and never passes operational details to toast IPC',async()=>{
 const s=seedDemo(fixed), calls=[], desktop={notifyLocalAlerts:async(...args)=>(calls.push(args),true)};
 assert.equal(await maybeNotifyAlerts030(s,{mode:'live'},desktop,today),false);
 s.settings.alertNotification=true;
 assert.equal(await maybeNotifyAlerts030(s,{mode:'demo'},desktop,today),false);
 assert.equal(await maybeNotifyAlerts030(s,{mode:'live'},desktop,today),true);
 assert.equal(await maybeNotifyAlerts030(s,{mode:'live'},desktop,today),false);
 assert.deepEqual(calls,[[]]);
 s.requests[0].title='<script>unsafe</script>';
 const html=renderAlerts030(s,{alertKind:'pending'},today);
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
});
test('native adapter guards opt-in, visibility and OS capability; generic summary once per local day',async()=>{
 const s={settings:{zone:'America/New_York',alertNotification:false}}, outputs=[];
 const Notification=class {
  static isSupported(){return this.supported}
  constructor(data){this.data=data}
  show(){outputs.push(this.data)}
 };
 Notification.supported=true;
 let instant=new Date('2026-12-13T04:40:00Z');
 const notify=buildLocalAlertNotifier({Notification,loadWorkspace:async mode=>{assert.equal(mode,'live');return {state:s}},now:()=>instant});
 assert.equal(await notify({isVisible:()=>true}),false);
 s.settings.alertNotification=true;
 assert.equal(await notify({isVisible:()=>false}),false);
 Notification.supported=false;assert.equal(await notify({isVisible:()=>true}),false);
 Notification.supported=true;
 const w={isVisible:()=>true};
 assert.deepEqual(await Promise.all([notify(w),notify(w)]),[true,false]);
 instant=new Date('2026-12-13T05:05:00Z');assert.equal(await notify(w),true);
 assert.equal(outputs.length,2);
 for(const p of outputs){assert.deepEqual(Object.keys(p).sort(),['body','silent','title']);assert.equal(p.title,'Prisma FieldOps');}
});

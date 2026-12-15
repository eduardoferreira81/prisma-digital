import test from 'node:test';
import assert from 'node:assert/strict';
import {clockSample,startTimer,pauseTimer,resumeTimer,stopTimer,inspectTimer,checkpointTimer,
 resolveTimerReview,overlapPairs,unionDurationMs,billableDurationMs,splitEntry,
 resolveLocalDateTime,createManualEntry,findGaps,MINUTE_MS} from '../web/lib/time.mjs';

const W=1_800_000_000_000;
const sample=(offset, mono=offset,sessionId='test')=>clockSample(sessionId,W+offset,mono);
test('monotonic start/pause/resume produces separate segments; paused gaps are not billed',()=>{
 let t=startTimer({projectId:'p',billable:true},sample(0));
 t=checkpointTimer(t,sample(10_000));
 assert.equal(inspectTimer(t,sample(20_000)).elapsedMs,20_000);
 t=pauseTimer(t,sample(30_000));
 t=resumeTimer(t,sample(300_000));
 const {timer,entry}=stopTimer(t,sample(315_000));
 assert.equal(timer,null);
 assert.equal(entry.durationMs,45_000);
 assert.deepEqual(entry.intervals,[{startMs:W,endMs:W+30_000},{startMs:W+300_000,endMs:W+315_000}]);
 assert.equal(entry.projectId,'p');
});
test('restart after persisted checkpoint quarantines unknown interval and never creates a billed entry',()=>{
 let t=checkpointTimer(startTimer({},sample(0)),sample(25_000));
 t=JSON.parse(JSON.stringify(t));
 const lost=stopTimer(t,sample(25_000+60_000,100,'restart'));
 assert.equal(lost.entry,null);
 assert.equal(lost.timer.reason,'interrupted-session');
 const kept=resolveTimerReview(lost.timer,{action:'keep'},sample(90_000,100,'restart'));
 assert.equal(stopTimer(kept,sample(91_000,110,'restart')).entry.durationMs,25_000);
 const manual=resolveTimerReview(lost.timer,{action:'manual',durationMs:65_000},sample(90_000,100,'restart'));
 assert.equal(stopTimer(manual,sample(91_000,110,'restart')).entry.durationMs,65_000);
 assert.equal(resolveTimerReview(lost.timer,{action:'discard'},sample(91_000,110,'restart')),null);
 assert.throws(()=>resolveTimerReview(lost.timer,{action:'manual',durationMs:100_000},sample(90_000,110,'restart')),/future/);
});
test('wall jumps, scheduler suspension, paused restore and monotonic reset have explicit rules',()=>{
 const t=checkpointTimer(startTimer({},sample(0)),sample(10_000));
 assert.equal(inspectTimer(t,sample(5_000,20_000)).reason,'clock-discontinuity');
 assert.equal(inspectTimer(t,sample(11_000,8_000)).reason,'clock-discontinuity');
 assert.equal(inspectTimer(t,sample(60*MINUTE_MS,20_000)).reason,'clock-discontinuity');
 assert.equal(inspectTimer(t,sample(60*MINUTE_MS)).reason,'unobserved-gap');
 assert.equal(inspectTimer(t,sample(60*MINUTE_MS)).elapsedMs,10_000);
 const stopped=pauseTimer(t,sample(20_000));
 const resumed=resumeTimer(stopped,sample(60*MINUTE_MS,100,'after restart'));
 assert.equal(stopTimer(resumed,sample(60*MINUTE_MS+1_000,1100,'after restart')).entry.durationMs,21_000);
 assert.equal(resumeTimer(stopped,sample(15_000,100,'after clock rollback')).reviewRequired,true);
});
test('overlap, union, split and gaps preserve actual elapsed time and separate calendar uncertainty',()=>{
 const a=createManualEntry({id:'a'},{startMs:W,endMs:W+50_000});
 const b=createManualEntry({id:'b'},{startMs:W+30_000,endMs:W+90_000});
 const c=createManualEntry({id:'c'},{startMs:W+90_000,endMs:W+100_000});
 const floating=createManualEntry({id:'unpositioned'},{localDate:'2026-12-11',durationMs:100_000});
 assert.equal(floating.startMs,null);
 assert.equal(unionDurationMs([a,b,c,floating]),100_000);
 assert.deepEqual(overlapPairs([a,b,c,floating]),[{left:'a',right:'b',startMs:W+30_000,endMs:W+50_000}]);
 assert.deepEqual(findGaps([a,c],W,W+110_000,{minimumMs:20_000}),[{startMs:W+50_000,endMs:W+90_000,durationMs:40_000}]);
 const [left,right]=splitEntry(a,W+20_000,{rightId:'aa'});
 assert.equal(left.durationMs+right.durationMs,a.durationMs);
 assert.equal(right.splitFrom,a.id);
 assert.throws(()=>splitEntry({...a,invoiceId:'1'},W+20_000),/linked/);
 assert.throws(()=>createManualEntry({},{startMs:W,endMs:W}),/after/);
});
test('billable rounding is separate; half increments round up deterministically',()=>{
 const n=7.5*MINUTE_MS,d=15*MINUTE_MS;
 assert.equal(billableDurationMs(n),n);
 assert.equal(billableDurationMs(n,{mode:'up',incrementMs:d}),d);
 assert.equal(billableDurationMs(n,{mode:'nearest',incrementMs:d}),d);
 assert.equal(billableDurationMs(n,{mode:'down',incrementMs:d}),0);
 assert.equal(billableDurationMs(0,{mode:'up',incrementMs:d}),0);
 assert.throws(()=>billableDurationMs(.1),/integer/);
});
test('date parsing round-trips zone changes, DST folds and gaps, and midnight crossing',()=>{
 const zone='America/New_York';
 const early=resolveLocalDateTime('2026-11-01T01:30',zone,'earlier');
 const late=resolveLocalDateTime('2026-11-01T01:30',zone,'later');
 assert.equal(late-early,60*MINUTE_MS);
 assert.throws(()=>resolveLocalDateTime('2026-11-01T01:30',zone),/twice/);
 assert.throws(()=>resolveLocalDateTime('2026-03-08T02:30',zone),/does not exist/);
 assert.throws(()=>resolveLocalDateTime('2026-02-30T08:00',zone),/valid local/);
 assert.equal(resolveLocalDateTime('2026-12-11T12:00','America/Sao_Paulo')-
   resolveLocalDateTime('2026-12-11T12:00','UTC'),180*MINUTE_MS);
 const startMs=resolveLocalDateTime('2026-12-11T23:50',zone);
 const endMs=resolveLocalDateTime('2026-12-12T00:10',zone);
 const entry=createManualEntry({},{startMs,endMs});
 assert.equal(entry.durationMs,20*MINUTE_MS);
});
test('100,000 synthetic nonoverlapping records: exact union and no false collisions',t=>{
 const rows=Array.from({length:100_000},(_,i)=>({id:String(i),startMs:W+i*2*MINUTE_MS,endMs:W+(2*i+1)*MINUTE_MS}));
 const since=performance.now();
 assert.equal(unionDurationMs(rows),100_000*MINUTE_MS);
 assert.deepEqual(overlapPairs(rows),[]);
 t.diagnostic('100k union + overlap: '+Math.round(performance.now()-since)+' ms; Node '+process.version+', '+process.platform+'/'+process.arch);
});

test('Electron power epoch freezes running time even when both clocks move equally',()=>{
 const started=startTimer({id:'native',activity:'Observed'}, {...clockSample('same',1700000000000,0),powerEpoch:5});
 const first=checkpointTimer(started,{...clockSample('same',1700000005000,5000),powerEpoch:5});
 const interrupted=checkpointTimer(first,{...clockSample('same',1700000013000,13000),powerEpoch:7});
 assert.equal(interrupted.status,'review');assert.equal(interrupted.reason,'native-power-transition');
 assert.equal(interrupted.intervals.reduce((n,i)=>n+i.endMs-i.startMs,0),5000);
 assert.deepEqual(checkpointTimer(interrupted,{...clockSample('same',1700000014000,14000),powerEpoch:8}),interrupted);
});

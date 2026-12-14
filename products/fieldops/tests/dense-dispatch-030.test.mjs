import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {weeklyDispatchModel,renderWeekDispatch} from '../src/schedule-020.mjs';
test('weekly dispatch preserves dense work, filters, and explicit roster overflow',t=>{
 const dates=Array.from({length:7},(_,i)=>'2026-12-'+(14+i));
 const team=Array.from({length:84},(_,i)=>({id:'tech'+i,name:'Technician '+String(i).padStart(2,'0')}));
 const jobs=[],visits=[];
 for(let ti=0;ti<40;ti++)for(let di=0;di<5;di++)for(let k=0;k<12;k++){
  const id='J'+ti+'-'+di+'-'+k;
  const start=Date.parse(dates[di]+'T07:00:00Z')+k*30*60*1000;
  jobs.push({id,title:'Scheduled service '+id,status:'assigned'});
  visits.push({id,jobId:id,teamId:team[ti].id,status:'scheduled',start:new Date(start).toISOString(),end:new Date(start+25*60*1000).toISOString(),travelMinutes:0});
 }
 const s={team,jobs,visits,settings:{zone:'UTC'}};
 const start=performance.now(),whole=weeklyDispatchModel(s,{},dates), modelMs=Math.round(performance.now()-start);
 assert.equal(whole.rows.length,12);assert.equal(whole.roster.count,85);assert.equal(whole.roster.pages,8);
 const pageUis=Array.from({length:whole.roster.pages},(_,k)=>({dispatchPages:{'week-roster':k}}));
 const roster=pageUis.flatMap(u=>weeklyDispatchModel(s,u,dates).rows);
 assert.equal(new Set(roster.map(r=>r.person?.id??null)).size,85);
 assert.ok(roster.some(r=>r.person?.id==='tech83'));
 assert.equal(roster.flatMap(r=>r.cells).reduce((n,c)=>n+c.visits.length,0),2400);
 const renderStart=performance.now(),html=renderWeekDispatch(s,{},dates,dates[0]);
 const renderMs=Math.round(performance.now()-renderStart);
 assert.match(html,/Professionals 1–12 of 85/);
 assert.doesNotMatch(html,/additional professionals omitted/);
 assert.equal(pageUis.reduce((n,u)=>n+(renderWeekDispatch(s,u,dates,dates[0]).match(/8 more<\/summary>/g)??[]).length,0),200);
 const person=weeklyDispatchModel(s,{teamFilter:'tech83'},dates);
 assert.equal(person.rows.length,1);assert.equal(person.rows[0].person.id,'tech83');
 t.diagnostic(JSON.stringify({employees:team.length,visits:visits.length,modelMs,renderMs,markupBytes:Buffer.byteLength(html)}));
});

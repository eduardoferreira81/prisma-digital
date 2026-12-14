import {capacity,suggest,durationComparison} from './planning-core.mjs';
import {workWindows,resolveLocalTime} from './schedule.mjs';
const MIN=60_000;
const nextDay=date=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
const minute=x=>Math.floor(x/MIN);
const slots=(ranges,policy)=>ranges.map(([a,b])=>policy==='inside'?[Math.ceil(a/MIN),Math.floor(b/MIN)]:[Math.floor(a/MIN),Math.ceil(b/MIN)]).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a<b);
export function reviewDispatch(s,{date,requiredSkills=[],serviceMinutes=60,travel=0,fromMinute=null}){
 const z=s.settings.zone;
 const a=Date.parse(resolveLocalTime(date+'T00:00',z,'earlier'));
 const b=Date.parse(resolveLocalTime(nextDay(date)+'T00:00',z,'earlier'));
 const period=[minute(a),minute(b)], cancelled=new Set(s.jobs.filter(x=>x.status==='cancelled').map(x=>x.id));
 const records=s.visits.filter(v=>!cancelled.has(v.jobId)&&v.status!=='cancelled');
 const forTeam=new Map();
 for(const v of records){const row=forTeam.get(v.teamId)??[];row.push(v);forTeam.set(v.teamId,row);}
 const normalize=x=>x.trim().toLowerCase();
 const people=s.team.map(p=>({
   id:p.id,skills:(p.skills??[]).map(normalize),archived:!!p.archived,
   working:p.workingHours==null?null:slots(workWindows(p,date,z),'inside'),
   leave:slots((p.timeOff??[]).map(t=>[Date.parse(t.start),Date.parse(t.end)]),'block'),
   assigned:slots((forTeam.get(p.id)??[]).map(v=>{const pad=(v.travelMinutes??0)*MIN;return [Date.parse(v.start)-pad,Date.parse(v.end)+pad];}),'block')
 }));
 const available=people.filter(p=>!p.archived).map(p=>({id:p.id,...capacity({period,working:p.working,leave:p.leave,assigned:p.assigned})}));
 const results=fromMinute!==null&&fromMinute>=period[1]?{candidates:[],reasons:[]}:
   suggest({period:[Math.max(period[0],fromMinute??period[0]),period[1]],serviceMinutes,before:travel,after:travel,requireSkills:requiredSkills.map(normalize),people});
 const completed=records.filter(v=>v.status==='completed'&&Date.parse(v.start)>=a&&Date.parse(v.start)<b);
 const supported=completed.map(v=>{
   const est=(Date.parse(v.end)-Date.parse(v.start))/MIN;
   // Core comparator's bounded sample excludes long/irregular records explicitly.
   return {status:'completed',estimated:Number.isInteger(est)&&est>=0&&est<=44640?est:null,actual:Number.isInteger(v.actualMinutes)&&v.actualMinutes>=0&&v.actualMinutes<=44640?v.actualMinutes:null};
 });
 return {zone:z,available,candidates:results.candidates.map(c=>({...c,startIso:new Date(c.start*MIN).toISOString(),endIso:new Date(c.end*MIN).toISOString()})),reasons:results.reasons,
  duration:durationComparison(supported)};
}

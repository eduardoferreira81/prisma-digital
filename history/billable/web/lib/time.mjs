// Time is integer epoch milliseconds. Wall timestamps locate work; monotonic
// observations measure running time. An unknown interval is never billed.
export const MINUTE_MS=60_000, DAY_MS=86_400_000;
export const DEFAULT_TIMER_RULES=Object.freeze({maxObservationGapMs:5*MINUTE_MS,clockToleranceMs:2_000});
const integer=(v,name,min=0)=>{
 if(!Number.isSafeInteger(v)||v<min)throw new RangeError(name+' must be a safe integer.');
 return v;
};
const add=(a,b)=>integer(a+b,'Time total');
const maxEpoch=253_402_300_799_999; // last UTC millisecond of year 9999
const epoch=(v,name)=>{
 integer(v,name);
 if(v>maxEpoch)throw new RangeError(name+' is outside the supported calendar.');
 return v;
};
const validSample=s=>{
 if(!s||typeof s.sessionId!=='string'||!s.sessionId)throw new TypeError('A timer session is required.');
 epoch(s.wallMs,'Wall time');integer(s.monoMs,'Monotonic time');if(s.powerEpoch!==undefined)integer(s.powerEpoch,'Power transition epoch');return s;
};
export function clockSample(sessionId,wallMs=Date.now(),monoMs=Math.floor(performance.now())){
 return validSample({sessionId,wallMs,monoMs});
}
const interval=(startMs,endMs)=>{
 epoch(startMs,'Start time');epoch(endMs,'End time');
 if(endMs<=startMs)throw new RangeError('End time must be after start time.');
 return {startMs,endMs};
};
const order=(a,b)=>a.startMs-b.startMs||a.endMs-b.endMs;
const plainIntervals=entry=>{
 if(Array.isArray(entry.intervals))return entry.intervals.map(x=>interval(x.startMs,x.endMs));
 return entry.startMs==null||entry.endMs==null?[]:[interval(entry.startMs,entry.endMs)];
};
function timerElapsed(timer){return timer.intervals.reduce((n,x)=>add(n,x.endMs-x.startMs),timer.active?.durationMs??0);}
function freeze(timer){
 const a=timer.active;
 const intervals=a?.durationMs ? [...timer.intervals,interval(a.startMs,add(a.startMs,a.durationMs))]:timer.intervals;
 return {...timer,active:null,intervals};
}
function pending(timer,reason,sample){return {...freeze(timer),status:'review',reviewRequired:true,reason,detectedAtMs:sample.wallMs};}
export function startTimer(meta={},sample){
 const s=validSample(sample);
 return {meta:{...meta},status:'running',reviewRequired:false,reason:null,createdAtMs:s.wallMs,intervals:[],
  active:{startMs:s.wallMs,durationMs:0,last:{...s}}};
}
export function checkpointTimer(timer,sample,rules=DEFAULT_TIMER_RULES){
 const s=validSample(sample);
 if(!timer||timer.status!=='running')return timer;
 const a=timer.active,last=a.last;
 if(s.sessionId!==last.sessionId)return pending(timer,'interrupted-session',s);
 if(s.powerEpoch!==last.powerEpoch)return pending(timer,'native-power-transition',s);
 const mono=s.monoMs-last.monoMs,wall=s.wallMs-last.wallMs;
 const tolerance=integer(rules.clockToleranceMs,'Clock tolerance');
 const gap=integer(rules.maxObservationGapMs,'Observation gap',1);
 if(mono<0||wall<0||Math.abs(mono-wall)>tolerance)
  return pending(timer,'clock-discontinuity',s);
 if(mono>gap||wall>gap)return pending(timer,'unobserved-gap',s);
 return {...timer,active:{...a,durationMs:add(a.durationMs,mono),last:{...s}}};
}
export function inspectTimer(timer,sample,rules=DEFAULT_TIMER_RULES){
 if(!timer)return {elapsedMs:0,reviewRequired:false,reason:null};
 const next=checkpointTimer(timer,sample,rules);
 return {elapsedMs:timerElapsed(next),reviewRequired:next.reviewRequired,reason:next.reason};
}
export function pauseTimer(timer,sample,rules=DEFAULT_TIMER_RULES){
 if(!timer||timer.status!=='running')return timer;
 const next=checkpointTimer(timer,sample,rules);
 return next.reviewRequired?next:{...freeze(next),status:'paused'};
}
export function resumeTimer(timer,sample){
 const s=validSample(sample);
 if(!timer||timer.status!=='paused')return timer;
 if(s.wallMs<(timer.intervals.at(-1)?.endMs??0))return pending(timer,'clock-discontinuity',s);
 return {...timer,status:'running',active:{startMs:s.wallMs,durationMs:0,last:{...s}}};
}
// 'keep' excludes the uncertain interval; 'manual' is a replacement explicitly
// supplied by the operator. Return a paused timer so resuming is a separate act.
export function resolveTimerReview(timer,review,sample){
 const s=validSample(sample);
 if(!timer||timer.status!=='review')throw new Error('The timer is not awaiting review.');
 if(review?.action==='discard')return null;
 let intervals=timer.intervals;
 if(review?.action==='manual'){
  const start=integer(review.startMs??timer.createdAtMs,'Reviewed start');
  const duration=integer(review.durationMs,'Reviewed duration',1);
  intervals=[interval(start,add(start,duration))];
  if(intervals[0].endMs>s.wallMs)throw new RangeError('Reviewed work cannot end in the future.');
 }else if(review?.action!=='keep')throw new Error('Choose keep, manual or discard.');
 return {...timer,status:'paused',reviewRequired:false,reason:null,intervals,active:null,
  reviewResolution:review.action,reviewedAtMs:s.wallMs};
}
export function stopTimer(timer,sample,rules=DEFAULT_TIMER_RULES){
 if(!timer)return {timer:null,entry:null};
 const next=pauseTimer(timer,sample,rules);
 if(next.reviewRequired)return {timer:next,entry:null};
 const durationMs=timerElapsed(next);
 if(!durationMs)return {timer:null,entry:null};
 const startMs=next.intervals[0].startMs,endMs=next.intervals.at(-1).endMs;
 return {timer:null,entry:{...next.meta,startMs,endMs,durationMs,intervals:next.intervals,
  origin:'timer',reviewRequired:false,reviewResolution:next.reviewResolution??null}};
}
export function createManualEntry(meta={},time={}){
 const {startMs=null,endMs=null,durationMs=null}=time;
 const localDate=time.localDate??time.date??null;
 if(startMs==null&&endMs==null){
  integer(durationMs,'Duration',1);
  if(!localDate)throw new Error('A work date is required for an unpositioned duration.');
  parseLocal(localDate+'T00:00');
  return {...meta,startMs:null,endMs:null,durationMs,localDate,date:localDate,intervals:[],origin:'manual',reviewRequired:false};
 }
 const positioned=interval(startMs,endMs);
 if(durationMs!=null&&durationMs!==endMs-startMs)throw new Error('Duration does not match the time interval.');
 return {...meta,...positioned,durationMs:endMs-startMs,intervals:[positioned],origin:'manual',reviewRequired:false};
}
export function billableDurationMs(durationMs,{mode='none',incrementMs=MINUTE_MS}={}){
 integer(durationMs,'Duration');
 if(mode==='none')return durationMs;
 integer(incrementMs,'Rounding increment',1);
 const n=BigInt(durationMs), d=BigInt(incrementMs);
 const rounded=mode==='up' ? (n+d-1n)/d : mode==='down' ? n/d : mode==='nearest' ? (2n*n+d)/(2n*d) : null;
 if(rounded===null)throw new Error('Unknown rounding mode.');
 return integer(Number(rounded*d),'Rounded duration');
}
export function unionDurationMs(entries){
 let total=0,start=null,end=null;
 for(const at of entries.flatMap(plainIntervals).sort(order)){
  if(start===null){start=at.startMs;end=at.endMs;}
  else if(at.startMs<=end)end=Math.max(end,at.endMs);
  else{total=add(total,end-start);start=at.startMs;end=at.endMs;}
 }
 return start===null?0:add(total,end-start);
}
// Gaps are unrepresented clock windows, not proof of work missed.
export function findGaps(entries,startMs,endMs,{minimumMs=15*MINUTE_MS}={}){
 interval(startMs,endMs);integer(minimumMs,'Minimum gap',1);
 let last=startMs;
 const gaps=[];
 for(const x of entries.flatMap(plainIntervals).sort(order)){
  if(x.endMs<=startMs||x.startMs>=endMs)continue;
  const next=Math.max(x.startMs,startMs);
  if(next-last>=minimumMs)gaps.push({startMs:last,endMs:next,durationMs:next-last});
  last=Math.max(last,Math.min(x.endMs,endMs));
 }
 if(endMs-last>=minimumMs)gaps.push({startMs:last,endMs,durationMs:endMs-last});
 return gaps;
}
// Work rows without clock positions do not have a verifiable overlap status.
export function overlapPairs(entries,{limit=1000}={}){
 integer(limit,'Overlap limit',1);
 const sorted=entries.flatMap((e,i)=>plainIntervals(e).map(x=>({...x,id:e.id??i,index:i}))).sort(order);
 const pairs=[];
 let active=[];
 for(const x of sorted){
  active=active.filter(a=>a.endMs>x.startMs);
  for(const a of active)if(a.index!==x.index){
   pairs.push({left:a.id,right:x.id,startMs:x.startMs,endMs:Math.min(a.endMs,x.endMs)});
   if(pairs.length>=limit)return pairs;
  }
  active.push(x);
 }
 return pairs;
}
export function splitEntry(entry,atMs,{leftId,rightId}={}){
 integer(atMs,'Split time');
 if(entry.reviewRequired||entry.invoiceId||entry.locked)throw new Error('Review or adjust the linked transaction first.');
 const parts=[[],[]];
 for(const x of plainIntervals(entry)){
  if(x.startMs<atMs)parts[0].push(interval(x.startMs,Math.min(atMs,x.endMs)));
  if(x.endMs>atMs)parts[1].push(interval(Math.max(atMs,x.startMs),x.endMs));
 }
 if(!parts[0].length||!parts[1].length)throw new Error('The split must leave time in both records.');
 return parts.map((intervals,i)=>({...entry,id:i===0?leftId??entry.id:rightId,startMs:intervals[0].startMs,endMs:intervals.at(-1).endMs,
  intervals,durationMs:unionDurationMs([{intervals}]),splitFrom:entry.id??null}));
}
function parseLocal(value){
 const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(value);
 if(!m)throw new RangeError('Use a local date and time (YYYY-MM-DDTHH:mm).');
 const [year,month,day,hour,minute,second]=m.slice(1).map(x=>Number(x??0));
 if(year<1970)throw new RangeError('Year must be 1970 or later.');
 const utc=Date.UTC(year,month-1,day,hour,minute,second);
 const d=new Date(utc);
 if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day||
   d.getUTCHours()!==hour||d.getUTCMinutes()!==minute||d.getUTCSeconds()!==second)
  throw new RangeError('Enter a valid local date and time.');
 return utc;
}
// Enumerate offsets on both sides of transitions, and round-trip each
// candidate through Intl. An overlap requires an explicit earlier/later choice.
export function localDateTimeCandidates(value,timeZone){
 if(typeof timeZone!=='string'||!timeZone)throw new TypeError('An explicit time zone is required.');
 const utc=parseLocal(value);
 const fmt=new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn',{
  timeZone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'
 });
 const localAt=ms=>{
  const p=Object.fromEntries(fmt.formatToParts(ms).filter(x=>x.type!=='literal').map(x=>[x.type,+x.value]));
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
 };
 const offsets=new Set();
 for(let i=-48;i<=48;i+=3){const s=utc+i*3_600_000;offsets.add(localAt(s)-s);}
 return [...offsets].map(offset=>utc-offset).filter(ms=>ms>=0&&localAt(ms)===utc).sort((a,b)=>a-b);
}
export function resolveLocalDateTime(value,timeZone,disambiguation='reject'){
 const candidates=localDateTimeCandidates(value,timeZone);
 if(!candidates.length)throw new RangeError('This local time does not exist in the chosen time zone.');
 if(candidates.length===1)return candidates[0];
 if(disambiguation==='earlier')return candidates[0];
 if(disambiguation==='later')return candidates.at(-1);
 throw new RangeError('This local time occurs twice. Choose earlier or later.');
}

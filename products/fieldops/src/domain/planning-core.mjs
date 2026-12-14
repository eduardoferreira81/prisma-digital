// Inputs are explicit UTC epoch-minute half-open intervals, not civil-date guesses.
const fail=m=>{throw new Error(m)};
function slot(x){if(!Array.isArray(x)||x.length!==2||!x.every(Number.isSafeInteger)||Math.abs(x[0])>144_000_000_000||Math.abs(x[1])>144_000_000_000||x[0]>=x[1])fail('Invalid interval');return x;}
export function union(list){
 const sorted=list.map(x=>[...slot(x)]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),out=[];
 for(const [a,b] of sorted){const prev=out.at(-1);if(prev&&a<=prev[1])prev[1]=Math.max(prev[1],b);else out.push([a,b]);}
 return out;
}
function intersect(X,Y){
 const out=[];let i=0,j=0;
 while(i<X.length&&j<Y.length){const a=Math.max(X[i][0],Y[j][0]),b=Math.min(X[i][1],Y[j][1]);if(a<b)out.push([a,b]);if(X[i][1]<Y[j][1])i++;else j++;}
 return out;
}
function subtract(X,Y){
 const out=[];let i=0;
 for(const [a,b] of X){let c=a;while(i<Y.length&&Y[i][1]<=a)i++;let j=i;while(j<Y.length&&Y[j][0]<b){if(Y[j][0]>c)out.push([c,Y[j][0]]);c=Math.max(c,Y[j][1]);if(c>=b)break;j++;}if(c<b)out.push([c,b]);}
 return out;
}
const duration=xs=>xs.reduce((n,[a,b])=>n+b-a,0);
const minutes=(n,max=31*1440)=>Number.isInteger(n)&&n>=0&&n<=max;
export function capacity({period,working,leave=[],assigned=[]}){
 slot(period);if(period[1]-period[0]>31*1440)fail('Planning horizon must be at most 31 days');
 const busy=intersect(union(assigned),[period]);
 if(working==null)return {known:false,net:null,occupied:null,free:null,overhang:null,ratio:null,windows:[]};
 const windows=subtract(intersect(union(working),[period]),union(leave));
 const net=duration(windows),occupied=duration(intersect(windows,busy)),free=net-occupied;
 return {known:true,net,occupied,free,overhang:duration(busy)-occupied,ratio:net?occupied/net:null,windows:subtract(windows,busy)};
}
export function suggest({period,serviceMinutes,before=0,after=0,requireSkills=[],people,limit=5}){
 if(!minutes(serviceMinutes)||!serviceMinutes||!minutes(before,1440)||!minutes(after,1440)||!Number.isInteger(limit)||limit<1||limit>10||!Array.isArray(people)||!Array.isArray(requireSkills))fail('Invalid suggestion request');
 slot(period);if(period[1]-period[0]>31*1440)fail('Planning horizon must be at most 31 days');
 const seen=new Set(), candidates=[], reasons=[];
 for(const p of people){
   if(typeof p?.id!=='string'||!p.id||seen.has(p.id)||!Array.isArray(p.skills))fail('Invalid or duplicate professional');
   seen.add(p.id);
   const record=reason=>reasons.push({id:p.id,reason});
   if(p.archived){record('inactive');continue;}
   if(requireSkills.some(x=>!p.skills.includes(x))){record('missing-skill');continue;}
   const c=capacity({period,working:p.working,leave:p.leave,assigned:p.assigned});
   if(!c.known){record('availability-not-recorded');continue;}
   const window=c.windows.find(([a,b])=>b-a>=serviceMinutes+before+after);
   if(!window){record('no-window');continue;}
   candidates.push({id:p.id,start:window[0]+before,end:window[0]+before+serviceMinutes,blockedStart:window[0],blockedEnd:window[0]+before+serviceMinutes+after,ratio:c.ratio});
 }
 candidates.sort((a,b)=>a.start-b.start||a.ratio-b.ratio||(a.id<b.id?-1:1));
 return {candidates:candidates.slice(0,limit),reasons};
}
export function durationComparison(rows){
 let n=0,planned=0,actual=0,variance=0;const r=[];
 for(const x of rows){
  if(x.status!=='completed'||x.estimated==null||x.actual==null)continue;
  if(!minutes(x.estimated)||!minutes(x.actual))fail('Invalid duration');
  n++;planned+=x.estimated;actual+=x.actual;variance+=x.actual-x.estimated;r.push(x.actual);
 }
 r.sort((a,b)=>a-b);const middle=Math.floor(n/2);
 return {count:n,omitted:rows.length-n,planned:n?planned:null,actual:n?actual:null,variance:n?variance:null,ratio:planned?variance/planned:null,medianActual:n?(n%2?r[middle]:(r[middle-1]+r[middle])/2):null};
}

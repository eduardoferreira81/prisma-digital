// Calendar dates remain civil dates; only positioned work is sliced by instants.
const DAY=86400000, cache=new Map(), edges=new Map();
export function civilMillis(day){
 if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day))throw Error('Invalid date');
 const ms=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==day)throw Error('Invalid date');
 return ms;
}
function zoneFormatter(zone){
 if(typeof zone!=='string'||zone.length>100||!/^[A-Za-z][A-Za-z0-9_+/-]*$/.test(zone))throw Error('Invalid workspace time zone');
 if(!cache.has(zone)){
  const f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',era:'short',timeZoneName:'longOffset'});
  if(cache.size>=128)cache.clear();
  cache.set(zone,f);
 }
 return cache.get(zone);
}
export function isTimeZone(zone){try{zoneFormatter(zone);return true;}catch{return false;}}
export function workspaceTimeZone(workspace){return workspace.settings?.timeZone??'UTC';}
export function localDay(ms,zone='UTC'){
 if(zone==='UTC')return new Date(ms).toISOString().slice(0,10);
 const parts=Object.fromEntries(zoneFormatter(zone).formatToParts(ms).map(({type,value})=>[type,value]));
 const year=(parts.era==='BC'?1-Number(parts.year):Number(parts.year));
 if(year<0||year>9999)throw Error('Date outside the supported range');
 return String(year).padStart(4,'0')+'-'+parts.month+'-'+parts.day;
}
export function shiftDay(day,n){
 if(!Number.isSafeInteger(n))throw Error('Invalid date offset');
 return new Date(civilMillis(day)+n*DAY).toISOString().slice(0,10);
}
function offsetAt(ms,zone){
 const label=zoneFormatter(zone).formatToParts(ms).find(x=>x.type==='timeZoneName')?.value;
 if(label==='GMT')return 0;
 const p=/^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(label??'');
 if(!p)throw Error('Cannot determine workspace offset');
 return (p[1]==='-'?-1:1)*((Number(p[2])*60+Number(p[3]))*60+Number(p[4]??0))*1000;
}
// A day threshold can be crossed more than once: a rollback shortly after
// midnight can return to the prior civil date (e.g. Newfoundland in 2006).
// Within a wide envelope around each boundary, find both potential local
// midnights and offset transitions, and retain only actual date crossings.
function dateThreshold(day,zone){
 const center=civilMillis(day);if(zone==='UTC')return [center];
 const key=zone+':'+day;
 if(edges.has(key))return edges.get(key);
 const c=new Set(),begin=center-2*DAY;
 let old=offsetAt(begin,zone);
 c.add(center-old);
 for(let last=begin,probe=begin+DAY/4;probe<=center+2*DAY;last=probe,probe+=DAY/4){
  const next=offsetAt(probe,zone);
  if(next===old)continue;
  let lo=last,hi=probe;
  while(hi-lo>1){
   const mid=lo+Math.floor((hi-lo)/2);
   if(offsetAt(mid,zone)===old)lo=mid;else hi=mid;
  }
  c.add(hi);c.add(center-next);old=next;
 }
 const crossings=[...c].sort((a,b)=>a-b).filter(t=>(localDay(t-1,zone)<day)!==(localDay(t,zone)<day));
 if(edges.size>=1024)edges.clear();
 edges.set(key,crossings);
 return crossings;
}
export function dayStart(day,zone='UTC'){return dateThreshold(day,zone)[0];}
export function periodInstants(from,to,zone='UTC'){
 if(from&&to&&civilMillis(from)>civilMillis(to))throw Error('Invalid period');
 const incoming=new Set(from?dateThreshold(from,zone):[]);
 const outgoing=new Set(to?dateThreshold(shiftDay(to,1),zone):[]);
 const points=[...new Set([...incoming,...outgoing])].sort((a,b)=>a-b);
 let insideFrom=!from, beforeTo=true, start=insideFrom?-Infinity:null;
 const spans=[];
 for(const t of points){
  if(incoming.has(t))insideFrom=!insideFrom;
  if(outgoing.has(t))beforeTo=!beforeTo;
  if(insideFrom&&beforeTo){if(start==null)start=t;}
  else if(start!=null){spans.push([start,t]);start=null;}
 }
 if(start!=null)spans.push([start,Infinity]);
 return spans;
}
export function periodPreset(key,today){
 const d=new Date(civilMillis(today)), week=shiftDay(today,-((d.getUTCDay()+6)%7));
 const month=today.slice(0,7)+'-01',lastMonth=shiftDay(month,-1), previous=lastMonth.slice(0,7)+'-01';
 const m=new Date(civilMillis(month));m.setUTCMonth(m.getUTCMonth()+1);
 if(key==='today')return {from:today,to:today};
 if(key==='yesterday'){const day=shiftDay(today,-1);return {from:day,to:day};}
 if(key==='this-week')return {from:week,to:shiftDay(week,6)};
 if(key==='last-week')return {from:shiftDay(week,-7),to:shiftDay(week,-1)};
 if(key==='this-month')return {from:month,to:shiftDay(m.toISOString().slice(0,10),-1)};
 if(key==='last-month')return {from:previous,to:lastMonth};
 throw Error('Unknown period preset');
}

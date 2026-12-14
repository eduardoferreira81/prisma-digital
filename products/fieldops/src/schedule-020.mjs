import {recurrenceDate,resolveLocalTime,workWindows} from './domain/schedule.mjs';
import {capacity} from './domain/planning-core.mjs';

const MIN=60000, HOUR=60*MIN;
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[c]);
const next=d=>recurrenceDate(d,1,'days',1);
const clockFormats=new Map();
const clock=(ms,z,detail=false)=>{
 const id=z+'|'+detail;
 if(!clockFormats.has(id))clockFormats.set(id,new Intl.DateTimeFormat('en-US',{timeZone:z,hour:'numeric',minute:'2-digit',...(detail?{timeZoneName:'short'}:{})}));
 return clockFormats.get(id).format(new Date(ms));
};
const dayLabel=d=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}).format(new Date(d+'T12:00:00Z'));
const interval=v=>[Date.parse(v.start),Date.parse(v.end)];
const overlaps=(a,b)=>a[0]<b[1]&&b[0]<a[1];
const occupied=v=>{const [a,b]=interval(v),p=(v.travelMinutes??0)*MIN;return [a-p,b+p]};
const clipped=(rs,range)=>rs.filter(r=>Number.isFinite(r[0])&&Number.isFinite(r[1])&&overlaps(r,range)).map(([a,b])=>[Math.max(range[0],a),Math.min(range[1],b)]);
const localDates=new Map();
function civil(ms,zone){
 let f=localDates.get(zone);
 if(!f){f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});localDates.set(zone,f)}
 const x=Object.fromEntries(f.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
 return x.year+'-'+x.month+'-'+x.day;
}
function midnight(date,zone){
 // Search first representable minute of the date; handles skipped midnight
 // and non-hour shifts without inventing an instant.
 const noon=Math.floor(Date.parse(date+'T12:00:00Z')/MIN);
 let lo=noon-36*60, hi=noon+36*60;
 while(lo<hi){
  const mid=Math.floor((lo+hi)/2);
  if(civil(mid*MIN,zone)<date)lo=mid+1;else hi=mid;
 }
 return civil(lo*MIN,zone)===date?lo*MIN:null;
}
export function dispatchDayBounds(date,zone){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date)))throw Error('Invalid dispatch date.');
 const a=midnight(date,zone);
 if(a===null)return null;
 const d=next(date), b=midnight(d,zone)??midnight(next(d),zone);
 return b>a?[a,b]:null;
}
function conflicts(visits,people,zone,windows){
 const flags=new Map(), groups=new Map();
 function mark(v,issue){if(v.status!=='scheduled')return;const row=flags.get(v.id)??new Set();row.add(issue);flags.set(v.id,row)}
 for(const v of visits)if(v.teamId){
  const p=people.get(v.teamId);if(!p||p.archived){mark(v,'Professional inactive');continue}
  const a=occupied(v);
  const group=groups.get(v.teamId)??[];group.push([v,a]);groups.set(v.teamId,group);
  if((p.timeOff??[]).some(t=>overlaps(a,interval(t))))mark(v,'Conflicts with time off');
  if(p.workingHours!=null){
   const date=civil(a[0],zone);
   if(!windows(p,date).some(x=>a[0]>=x[0]&&a[1]<=x[1]))mark(v,'Outside working hours');
  }
 }
 for(const group of groups.values()){
  group.sort((a,b)=>a[1][0]-b[1][0]);
  let end=-Infinity;
  for(let i=0;i<group.length;i++){
   const [v,[a,b]]=group[i];if(a<end || group[i+1]?.[1][0]<b)mark(v,'Overlapping visit or travel buffer');end=Math.max(end,b);
  }
 }
 return flags;
}
function extent(bounds,rows,work){
 const [a,b]=bounds;
 const visible=clipped([...rows.map(occupied),...work],bounds);
 let lo=Math.min(b-HOUR,a+7*HOUR), hi=Math.min(b,a+19*HOUR);
 for(const [s,e] of visible){lo=Math.min(lo,a+Math.floor((s-a)/HOUR)*HOUR);hi=Math.max(hi,Math.min(b,a+Math.ceil((e-a)/HOUR)*HOUR))}
 return [lo,hi];
}
function minSlots(windows,inward=false){
 return windows.map(([a,b])=>inward?[Math.ceil(a/MIN),Math.floor(b/MIN)]:[Math.floor(a/MIN),Math.ceil(b/MIN)]).filter(([a,b])=>a<b);
}
const ROW_PAGE=12, CELL_PAGE=24, DAY_PAGE=6, DAY_VISIT_PAGE=48;
export function dispatchPage(items,requested,size){
 const count=items.length, pages=Math.max(1,Math.ceil(count/size));
 const page=Math.min(pages-1,Number.isSafeInteger(Number(requested))?Math.max(0,Number(requested)):0);
 return {items:items.slice(page*size,(page+1)*size),count,page,pages,start:page*size,end:Math.min(count,(page+1)*size)};
}
const pageId=(key)=>'dispatch-page-'+encodeURIComponent(key);
export function dispatchPager(scope,d,label='results',cell=false){
 if(d.pages===1&&!cell)return '';
 const key=scope[0], id=pageId(key);
 const control=(title,idx)=>'<button type="button" class="button tiny" data-act="dispatch-page" data-pager="'+esc(key)+'" data-id="'+idx+'" data-focus="'+esc(id)+'">'+title+'</button>';
 return '<div class="dispatch-pagination" role="group" aria-label="'+esc('Pages for '+label)+'"><small tabindex="-1" id="'+esc(id)+'" role="status">'+esc(label)+' '+(d.start+1)+'–'+d.end+' of '+d.count+' · Page '+(d.page+1)+' of '+d.pages+'</small>'+
 (d.page>0?control('Previous',d.page-1):'')+(d.page+1<d.pages?control('Next',d.page+1):'')+'</div>';
}
export function dispatchPageAction(ui,node){
 const key=node.dataset.pager;
 const value=Number(node.dataset.id);
 if(typeof key!=='string'||key.length>240||!Number.isSafeInteger(value)||value<0)return;
 (ui.dispatchPages??=Object.create(null))[key]=value;
}
export const dispatchPageNumber=(u,key)=>u.dispatchPages?.[key]??0;
export function timelineModel(s,u,dates){
 const zone=s.settings.zone,people=new Map(s.team.map(p=>[p.id,p])),jobs=new Map(s.jobs.map(j=>[j.id,j]));
 const bounds=dates.map(date=>dispatchDayBounds(date,zone));
 const days=bounds.filter(Boolean);
 if(!days.length)return [];
 const cover=[days[0][0]-HOUR*5,days.at(-1)[1]+HOUR*5];
 const all=s.visits.filter(v=>v.status!=='cancelled'&&jobs.has(v.jobId)&&jobs.get(v.jobId).status!=='cancelled'&&overlaps(occupied(v),cover));
 const workCache=new Map();
 const windows=(p,date)=>{const key=JSON.stringify([p.id,date]);if(!workCache.has(key))workCache.set(key,workWindows(p,date,zone));return workCache.get(key)};
 const flags=conflicts(all,people,zone,windows);
 const visible=all.filter(v=>!u.jobFilter||jobs.get(v.jobId).status===u.jobFilter);
 const scoped=visible.filter(v=>!u.teamFilter||v.teamId===u.teamFilter);
 const limits=dates.map((date,i)=>{
  const p=u.teamFilter?people.get(u.teamFilter):null;
  const roster=p?[p]:u.calendar==='day'?[...people.values()].filter(p=>!p.archived):[];
  const openings=roster.flatMap(member=>member.workingHours==null?[]:windows(member,date));
  return bounds[i]?extent(bounds[i],scoped,openings):null;
 });
 // Common hour origin in Week; use elapsed time from each local midnight, explicitly label differing DST days.
 if(u.calendar!=='day'){
  const good=limits.flatMap((r,i)=>r?[[r[0]-bounds[i][0],r[1]-bounds[i][0]]]:[]);
  if(good.length){
   const earliest=Math.min(...good.map(r=>r[0])),latest=Math.max(...good.map(r=>r[1]));
   limits.forEach((r,i)=>{if(r)limits[i]=[bounds[i][0]+earliest,Math.min(bounds[i][1],bounds[i][0]+latest)]});
  }
 }
 const scopedTeams=new Set(scoped.map(v=>v.teamId));
 const specs=u.calendar==='day'?(u.teamFilter?[{idx:0,team:people.get(u.teamFilter),assign:u.teamFilter}]:
   [{idx:0,team:null,assign:''},...[...people.values()].filter(p=>!p.archived||scopedTeams.has(p.id)).map(p=>({idx:0,team:p,assign:p.id}))]):
   dates.map((_,idx)=>({idx,team:people.get(u.teamFilter),assign:null}));
 const laneSpecs=specs.filter(({idx})=>limits[idx]);
 const lanes=dispatchPage(laneSpecs,dispatchPageNumber(u,'day-roster'),DAY_PAGE);
 return Object.assign(lanes.items.map(({idx,team,assign})=>{
  const range=limits[idx], period=bounds[idx], date=dates[idx];
  const belongs=v=>u.calendar==='day'&&!team?!v.teamId:!team||v.teamId===team.id;
  const assignments=all.filter(belongs);
  const rows=scoped.filter(v=>belongs(v)&&overlaps(interval(v),range)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||Date.parse(a.end)-Date.parse(b.end));
  const working=team?.workingHours==null?null:windows(team,date), leave=(team?.timeOff??[]).map(interval);
  const load=team?capacity({period:period.map(x=>Math.floor(x/MIN)),working:working==null?null:minSlots(working,true),leave:minSlots(leave),assigned:minSlots(assignments.map(occupied))}):null;
  const key='day-cards:'+date+':'+(team?.id??'');
  const page=dispatchPage(rows,dispatchPageNumber(u,key),DAY_VISIT_PAGE);
  const count=rows.length;
  const columnEnds=[], placed=page.items.map(v=>{
   const [a,b]=clipped([interval(v)],range)[0];
   let column=columnEnds.findIndex(end=>end<=a);
   if(column<0)column=columnEnds.length;
   columnEnds[column]=b;
   return {v,a,b,column,job:jobs.get(v.jobId),person:people.get(v.teamId),flags:[...(flags.get(v.id)??[])]};
  });
  return {date,team,assign,zone,period,range,count,placed,key,page,columns:Math.max(1,columnEnds.length),
   openings:clipped(working??[],range),leave:clipped(leave,range),load};
 }),{pagination:lanes});
}
function laneHTML(l,laneNum,isDay,today){
 const [start,end]=l.range, span=end-start, p=ms=>((ms-start)/span*100).toFixed(6), features=[],stacked=[],crowded=l.columns>4;
 for(let h=start;h<end;h+=HOUR){
  const boundary=clock(h,l.zone), unusual=l.period[1]-l.period[0]!==24*HOUR;
  features.push('<div class="dispatch-hour" data-dispatch-top="'+p(h)+'" aria-hidden="true"><span>'+esc(unusual?clock(h,l.zone,true):boundary)+'</span></div>');
 }
 function shade(rows,kind){for(const [a,b] of rows)features.push('<div class="dispatch-band '+kind+'" data-dispatch-top="'+p(a)+'" data-dispatch-height="'+((b-a)/span*100).toFixed(6)+'" aria-hidden="true"></div>')}
 shade(l.openings,'working');shade(l.leave,'leave');
 for(const {v,a,b,column,job,person,flags} of l.placed){
  const canMove=v.status==='scheduled'&&!['completed','billed','cancelled'].includes(job.status);
  const order=job.title, title=order+' · '+clock(Date.parse(v.start),l.zone,true)+'–'+clock(Date.parse(v.end),l.zone,true)+' · '+(person?.name??'Unassigned')+(flags.length?' · '+flags.join('; '):'');
  if(crowded){
   features.push('<span class="dispatch-visit dense-marker'+(flags.length?' conflict':'')+'" aria-hidden="true" data-dispatch-top="'+p(a)+'" data-dispatch-height="'+((b-a)/span*100).toFixed(6)+'"></span>');
   stacked.push('<button type="button" class="week-dispatch-card'+(flags.length?' conflict':'')+'" data-act="'+(canMove?'form:visit-move':'detail:jobs')+'" data-id="'+esc(canMove?v.id:job.id)+'" aria-label="'+esc((canMove?'Move ':'Open ')+title)+'" title="'+esc(title)+'"><strong>'+esc(order)+'</strong><span>'+esc(clock(a,l.zone)+(flags.length?' · Conflict':''))+'</span></button>');
   continue;
  }
  features.push('<button type="button" class="dispatch-visit'+(flags.length?' conflict':'')+(canMove?'':' closed')+'" '+(canMove?'draggable="true" data-visit="'+esc(v.id)+'" ':'')+
    'data-act="'+(canMove?'form:visit-move':'detail:jobs')+'" data-id="'+esc(canMove?v.id:job.id)+'" data-dispatch-top="'+p(a)+'" data-dispatch-height="'+((b-a)/span*100).toFixed(6)+'" data-dispatch-col="'+column+'" data-dispatch-cols="'+l.columns+'" aria-label="'+esc((canMove?'Move ':'Open ')+title)+'" title="'+esc(title)+'"><strong>'+esc(order)+'</strong><span>'+esc(clock(a,l.zone)+(flags.length?' · Conflict':''))+'</span></button>');
 }
 const load=l.load;
 const capacityNote=load?(load.known?((load.net/60).toFixed(1)+' h net · '+(load.occupied/60).toFixed(1)+' h busy'+(load.overhang?' · '+(load.overhang/60).toFixed(1)+' h outside':'')+(load.ratio===null?'':' · '+Math.round(load.ratio*100)+'%')):'Working hours not recorded'):'';
 const brief=l.placed.filter(x=>x.flags.length).map(x=>x.job.title+': '+x.flags.join('; ')).slice(0,10);
 return '<section class="dispatch-column" aria-labelledby="dispatch-title-'+laneNum+'"><h3 id="dispatch-title-'+laneNum+'">'+esc(isDay?(l.team?.name??'Unassigned'):dayLabel(l.date))+(l.date===today&&!isDay?' <span>Today</span>':'')+'</h3><p>'+esc(capacityNote||l.count+' appointment'+(l.count===1?'':'s'))+'</p>'+
   '<div class="dispatch-lane" data-dispatch-lane="'+esc(l.date)+'" data-drop-start="'+start+'" data-drop-end="'+end+'"'+(l.assign!==null?' data-drop-team="'+esc(l.assign)+'"':'')+'>'+features.join('')+'</div>'+dispatchPager([l.key],l.page,'Visits')+
   (crowded?'<div class="dispatch-dense-list"><p>Overlapping cards use this list. Open a visit to reschedule or reassign.</p>'+stacked.join('')+'</div>':'')+
   (!crowded&&brief.length?'<p class="dispatch-warning" role="note">'+brief.map(esc).join(' · ')+'</p>':'')+'</section>';
}
export function renderTimeline(s,u,dates,today){
 if((u.calendar??'week')==='week')return renderWeekDispatch(s,u,dates,today);
 const isDay=u.calendar==='day', lanes=timelineModel(s,u,dates);
 if(!lanes.length)return '<p class="empty">No schedule is available for the selected local date.</p>';
 const maxHours=Math.max(...lanes.map(l=>(l.range[1]-l.range[0])/HOUR));
 return '<p class="dispatch-note">Select a visit to move or reassign it with the keyboard. Drag visits to a time (15-minute steps). '+(isDay?'Drag across professional columns to reassign. ':'')+'Shaded bands show recorded hours and striped bands show time off. Busy time includes travel and is not reduced by job filters.</p>'+
   dispatchPager(['day-roster'],lanes.pagination,'Professionals')+'<div class="dispatch-scroller" role="region" aria-label="'+(isDay?'Professional dispatch grid':'Weekly dispatch grid')+'" tabindex="0"><div class="dispatch-timeline" data-dispatch-count="'+lanes.length+'" data-dispatch-hours="'+maxHours+'">'+lanes.map((l,i)=>laneHTML(l,i,isDay,today)).join('')+'</div></div>';
}
export function enhanceTimeline(root){
 for(const board of root.querySelectorAll('.dispatch-timeline')){
  board.style.setProperty('--dispatch-count',board.dataset.dispatchCount);
  board.style.setProperty('--dispatch-height',Math.round(Number(board.dataset.dispatchHours)*46)+'px');
 }
 for(const el of root.querySelectorAll('[data-dispatch-top]')){
  el.style.top=el.dataset.dispatchTop+'%';
  if(el.dataset.dispatchHeight!==undefined)el.style.height=el.dataset.dispatchHeight+'%';
  if(el.dataset.dispatchCols!==undefined){
   const n=Number(el.dataset.dispatchCols),column=Number(el.dataset.dispatchCol);
   el.style.left='calc('+(column/n*100).toFixed(6)+'% + '+(58-column/n*62).toFixed(6)+'px)';
   el.style.width='calc('+(100/n).toFixed(6)+'% - '+(62/n).toFixed(6)+'px)';
  }
 }
}
export function timelineDrop(lane, clientY, zone){
 const {top,height}=lane.getBoundingClientRect(), a=Number(lane.dataset.dropStart), b=Number(lane.dataset.dropEnd);
 if(!Number.isFinite(clientY)||!(height>0)||!Number.isFinite(a)||!Number.isFinite(b)||b<=a)throw Error('The drop position is unavailable.');
 const slot=15*MIN, target=a+Math.min(Math.floor((b-a-1)/slot),Math.max(0,Math.round((clientY-top)/height*(b-a)/slot)))*slot;
 return {start:new Date(target).toISOString(),zone,...(lane.dataset.dropTeam===undefined?{}:{teamId:lane.dataset.dropTeam||null})};
}

// Full-week matrix shares canonical visits/availability with the hour grid; no separate schedule is stored.
export function weeklyDispatchModel(s,u,dates){
 const zone=s.settings.zone, days=dates.map(date=>({date,period:dispatchDayBounds(date,zone)}));
 const valid=days.filter(d=>d.period);
 if(!valid.length)return {days,rows:[],omitted:0};
 const people=new Map(s.team.map(p=>[p.id,p])),jobs=new Map(s.jobs.map(j=>[j.id,j]));
 const envelope=[valid[0].period[0]-5*HOUR,valid.at(-1).period[1]+5*HOUR];
 const booked=s.visits.filter(v=>v.status!=='cancelled'&&jobs.has(v.jobId)&&jobs.get(v.jobId).status!=='cancelled'&&overlaps(occupied(v),envelope));
 const byPerson=new Map();
 for(const v of booked){const key=v.teamId??null;if(!byPerson.has(key))byPerson.set(key,[]);byPerson.get(key).push(v);}
 const cache=new Map();
 const windows=(p,date)=>{const key=JSON.stringify([p.id,date]);if(!cache.has(key))cache.set(key,workWindows(p,date,zone));return cache.get(key);};
 const issue=conflicts(booked,people,zone,windows);
 const eligible=[...people.values()].filter(p=>!p.archived||byPerson.has(p.id)).sort((a,b)=>a.name.localeCompare(b.name));
 const active=u.teamFilter?(people.has(u.teamFilter)?[people.get(u.teamFilter)]:[]):[null,...eligible];
 const roster=dispatchPage(active,dispatchPageNumber(u,'week-roster'),ROW_PAGE);
 const rows=roster.items.map(p=>{
  const records=byPerson.get(p?.id??null)??[];
  const candidate=records.filter(v=>!u.jobFilter||jobs.get(v.jobId).status===u.jobFilter).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||a.id.localeCompare(b.id));
  const cells=days.map(({date,period})=>{
   if(!period)return {date,period,load:null,visits:[]};
   const load=p?capacity({period:period.map(n=>Math.floor(n/MIN)),working:p.workingHours==null?null:minSlots(windows(p,date),true),
    leave:minSlots((p.timeOff??[]).map(interval)),assigned:minSlots(records.map(occupied))}):null;
   const visits=candidate.filter(v=>overlaps(interval(v),period)).map(v=>({
    v,job:jobs.get(v.jobId),flags:[...(issue.get(v.id)??[])],continued:Date.parse(v.start)<period[0],continues:Date.parse(v.end)>period[1]
   }));
   return {date,period,load,visits};
  });
  return {person:p,cells};
 });
 return {days,rows,roster};
}
function weekCard(record,person,zone){
 const {v,job,flags,continued,continues}=record;
 const canMove=v.status==='scheduled'&&!['completed','billed','cancelled'].includes(job.status);
 const complete=v.status==='completed';
 const start=clock(Date.parse(v.start),zone), end=clock(Date.parse(v.end),zone);
 const short=continued?'Until '+end:continues?start+' onward':start+'–'+end;
 const status=flags.length?'Conflict':complete?'Completed':continued?'Continued':'';
 const label=job.title+' · '+clock(Date.parse(v.start),zone,true)+'–'+clock(Date.parse(v.end),zone,true)+' · '+(person?.name??'Unassigned')+
   (continued?' · Continued from another day':'')+(status?' · '+status:'')+(flags.length?' · '+flags.join('; '):'');
 return '<button type="button" class="week-dispatch-card'+(flags.length?' conflict':'')+(complete?' completed':'')+'" '+(canMove&&!continued?'draggable="true" data-visit="'+esc(v.id)+'" ':'')+
  'data-act="'+(canMove?'form:visit-move':'detail:jobs')+'" data-id="'+esc(canMove?v.id:job.id)+'" aria-label="'+esc((canMove?'Move ':'Open ')+label)+'" title="'+esc(label)+'"><strong>'+esc(job.title)+'</strong><span>'+esc(short)+(status?'<b>'+esc(status)+'</b>':'')+'</span></button>';
}
function weekCapacity(load){
 if(!load)return '';
 if(!load.known)return '<small class="week-load unknown">Hours not set</small>';
 const title=(load.occupied/60).toFixed(1)+' hours occupied of '+(load.net/60).toFixed(1)+' net working hours'+(load.overhang?'; '+(load.overhang/60).toFixed(1)+' hours outside recorded availability':'');
 return '<small title="'+esc(title)+'" class="week-load'+(load.overhang?' excess':'')+'">'+(load.net?(load.occupied/60).toFixed(1)+' / '+(load.net/60).toFixed(1)+' h':'Off schedule')+(load.overhang?' · Outside':'')+'</small>';
}
export function renderWeekDispatch(s,u,dates,today){
 const model=weeklyDispatchModel(s,u,dates);
 const [first,last]=[dates[0],dates.at(-1)];
 if(!first||!last||!model.days.some(d=>d.period))return '<p class="empty">No weekly schedule is available.</p>';
 const weekButton=(label,date,key)=>'<button type="button" class="button" data-act="schedule-date" data-id="'+esc(date)+'" data-nav="'+key+'">'+esc(label)+'</button>';
 const previous=new Date(Date.parse(first+'T12:00:00Z')-7*24*HOUR).toISOString().slice(0,10);
 const next=recurrenceDate(first,7,'days',1), maxPrimary=4;
 const dayHead=model.days.map(d=>'<th scope="col"'+(d.date===today?' class="today" aria-current="date"':'')+'><time datetime="'+esc(d.date)+'">'+esc(dayLabel(d.date))+'</time>'+(d.date===today?'<span class="week-today">Today</span>':'')+'</th>').join('');
 const body=model.rows.map(r=>{
  const name=r.person?.name??'Unassigned';
  const cells=r.cells.map(c=>{
   const count=c.visits.length;
   const key='week-cards:'+c.date+':'+(r.person?.id??'');
   const page=dispatchPage(c.visits,dispatchPageNumber(u,key),CELL_PAGE);
   const list=page.items.map(v=>weekCard(v,r.person,s.settings.zone));
   const tail=page.page===0?list.slice(maxPrimary):list;
   const headline=page.page===0?list.slice(0,maxPrimary):[];
   const expanded=page.page>0||u.dispatchPages?.[key]!==undefined;
   const badge=page.pages===1?(count-maxPrimary)+' more':'Review all '+count+' visits';
   const working=c.load?.known?weekCapacity(c.load):'';
   return '<td class="week-dispatch-cell'+(c.date===today?' today':'')+'"'+(c.period&&!r.person?.archived?' data-week-dispatch="'+esc(c.date)+'" data-week-team="'+esc(r.person?.id??'')+'" data-week-name="'+esc(name)+'"':'')+'>'+
    (!c.period?'<small class="week-load">Local date skipped</small>':working+(count?headline.join('')+(count>maxPrimary?'<details'+(expanded?' open':'')+'><summary>'+badge+'</summary>'+dispatchPager([key],page,'Visits',true)+tail.join('')+'</details>':''):'<small class="week-empty">—</small>'))+'</td>';
  }).join('');
  return '<tr><th scope="row"><span title="'+esc(name)+'">'+esc(name)+'</span>'+ (r.person?.archived?'<small>Archived</small>':'')+(r.person&&r.person.workingHours==null?'<small class="week-load unknown">Hours not set</small>':'')+'</th>'+cells+'</tr>';
 }).join('');
 return '<div class="week-dispatch-toolbar" aria-label="Navigate weeks">'+weekButton('Previous week',previous,'previous')+weekButton('Today',today,'today')+weekButton('Next week',next,'next')+'<strong>'+esc(dayLabel(first)+' – '+dayLabel(last))+'</strong></div>'+
  '<p class="dispatch-note">Hours show occupied / net work time, including travel, before the job filter. Open a visit with Enter to edit. Drag to another day or professional and review the exact change before confirming.</p>'+
  dispatchPager(['week-roster'],model.roster,'Professionals')+'<div class="week-dispatch-scroller" role="region" aria-label="Weekly schedule by professional" tabindex="0"><table class="week-dispatch"><thead><tr><th scope="col">Professional</th>'+dayHead+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
const wallClocks=new Map();
export function weeklyDrop(cell,v,zone){
 const d=cell?.dataset?.weekDispatch, to=cell?.dataset?.weekTeam||null;
 const from=Date.parse(v?.start);
 if(!d||!Number.isFinite(from)||!Number.isFinite(Date.parse(v?.end)))throw Error('The drop destination is unavailable.');
 if(v.status!=='scheduled')throw Error('Only a scheduled visit can be moved.');
 const originalDay=civil(from,zone);
 if(originalDay===d&&to===(v.teamId??null))return null;
 if(!wallClocks.has(zone))wallClocks.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
 const parts=Object.fromEntries(wallClocks.get(zone).formatToParts(new Date(from)).map(x=>[x.type,x.value]));
 let target=from;
 if(originalDay!==d){
  try{target=Date.parse(resolveLocalTime(d+'T'+parts.hour+':'+parts.minute,zone))+Number(parts.second)*1000+((from%1000)+1000)%1000}
  catch(e){throw Error(e.message+' Open the visit to choose its exact start time.');}
 }
 const length=Date.parse(v.end)-from;
 return {change:{start:new Date(target).toISOString(),teamId:to,zone},summary:(cell.dataset.weekName??'Unassigned')+' · '+dayLabel(d)+' · '+clock(target,zone,true)+'–'+clock(target+length,zone,true)+'. The duration and travel buffer stay the same.'};
}

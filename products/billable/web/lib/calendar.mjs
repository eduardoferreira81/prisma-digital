import { dayStart, localDay, periodInstants, shiftDay } from './periods.mjs';
import { billableDurationMs, localDateTimeCandidates, MINUTE_MS } from './time.mjs';

const HOUR = 60 * MINUTE_MS;
const SNAP = 15 * MINUTE_MS;
const HOUR_PX = 64;
const SHORT_BLOCK_PX = 23;
export const DEFAULT_GAP_SCHEDULE=Object.freeze({
 days:Object.freeze([0,1,2,3,4,5,6]),start:'09:00',end:'17:00',minimumMinutes:60
});
const scheduleTime=/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
export function validateGapSchedule(schedule){
 if(!schedule||!Array.isArray(schedule.days)||schedule.days.length>7||
   schedule.days.some(day=>!Number.isSafeInteger(day)||day<0||day>6)||
   new Set(schedule.days).size!==schedule.days.length||
   typeof schedule.start!=='string'||typeof schedule.end!=='string'||
   !scheduleTime.test(schedule.start)||!scheduleTime.test(schedule.end)||schedule.start>=schedule.end||
   !Number.isSafeInteger(schedule.minimumMinutes)||schedule.minimumMinutes<15||schedule.minimumMinutes>240)
   throw Error('Choose workdays, a same-day start before the end, and a gap threshold from 15 to 240 minutes.');
 return schedule;
}
const projectPalette = ['var(--accent)','var(--chart-2)','var(--chart-3)','var(--warning)','var(--good)'];
const isCanceled = row => row.canceled === true || row.cancelled === true || row.status === 'canceled' || row.status === 'cancelled' || row.status === 'void';
const intervalsFor = row => row.intervals?.length ? row.intervals :
  row.startMs != null && row.endMs != null ? [{startMs:row.startMs,endMs:row.endMs}] : [];
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const px = ms => ms/HOUR*HOUR_PX;
const deltaSnap = ms => Math.round(ms/SNAP)*SNAP;

export function calendarEditEligible(row,{locked=false}={}){
 if(!row||locked||row.locked||row.invoiceId||row.reviewRequired||isCanceled(row))return false;
 const intervals=intervalsFor(row);
 return intervals.length===1&&row.startMs===intervals[0].startMs&&row.endMs===intervals[0].endMs&&row.durationMs===row.endMs-row.startMs;
}

// The renderer must check the current invoice allocation again at save time.
// Retain metadata, historical rates, provenance, notes and exact source duration
// during a move. Resizes alone recalculate rounding from current policy.
export function rescheduleCalendarEntry(row,{startMs,endMs,zone,rounding,locked=false}){
 if(!calendarEditEligible(row,{locked}))throw Error('This record cannot be moved or resized. Review its status or use Edit time.');
 if(!Number.isSafeInteger(startMs)||!Number.isSafeInteger(endMs)||startMs<0||endMs<=startMs||endMs>253402300799999)
  throw Error('Enter a valid time interval.');
 const durationMs=endMs-startMs, date=localDay(startMs,zone);
 return {...row,startMs,endMs,durationMs,intervals:[{startMs,endMs}],date,
  ...(row.localDate!=null?{localDate:date}:{}),
  roundedMs:durationMs===row.durationMs&&row.roundedMs!=null?row.roundedMs:billableDurationMs(durationMs,rounding)};
}

function layoutBlocks(blocks){
 // A min-heap tracks lane availability in O(n log n). Half-open
 // intervals beginning exactly at the previous end are not overlapping.
 let group=[],busy=[],end=-Infinity,lanes=0;
 function push(x){
  let i=busy.length;busy.push(x);
  while(i){const parent=(i-1)>>1;if(busy[parent].endMs<=x.endMs)break;busy[i]=busy[parent];i=parent;}
  busy[i]=x;
 }
 function pop(){
  const first=busy[0],last=busy.pop();
  if(!busy.length)return first;
  let i=0;
  while(i*2+1<busy.length){
   let j=i*2+1;if(j+1<busy.length&&busy[j+1].endMs<busy[j].endMs)j++;
   if(busy[j].endMs>=last.endMs)break;
   busy[i]=busy[j];i=j;
  }
  busy[i]=last;
  return first;
 }
 function done(){
  for(const b of group){
   b.lanes=lanes;
   b.overlap=lanes>1;
  }
  group=[];busy=[];end=-Infinity;lanes=0;
 }
 for(const b of blocks.sort((a,b)=>a.startMs-b.startMs||b.endMs-a.endMs)){
  if(b.startMs>=end)done();
  const lane=busy.length&&busy[0].endMs<=b.startMs?pop().lane:lanes++;
  push({endMs:b.endMs,lane});
  end=Math.max(end,b.endMs);
  b.lane=lane;group.push(b);
 }
 done();
}

export function calendarModel({entries,zone,selectedDay,span,gapSchedule=DEFAULT_GAP_SCHEDULE}){
 const {days:weekdays,start,end,minimumMinutes}=validateGapSchedule(gapSchedule);
 const minGap=minimumMinutes*MINUTE_MS;
 if(span!==1&&span!==7)throw Error('Calendar supports day and week views.');
 const days=Array.from({length:span},(_,i)=>{
  const date=shiftDay(selectedDay,i),spans=periodInstants(date,date,zone);
  const startMs=spans[0]?.[0]??dayStart(date,zone),endMs=spans.at(-1)?.[1]??startMs;
  return {date,startMs,endMs,spans,blocks:[],floating:[],gaps:[]};
 });
 const byDate=new Map(days.map(day=>[day.date,day]));
 const first=Math.min(...days.map(day=>day.startMs)),last=Math.max(...days.map(day=>day.endMs));
 for(const row of entries){
  if(isCanceled(row))continue;
  if(row.startMs==null){
   byDate.get(row.localDate??row.date)?.floating.push(row);
   continue;
  }
  if(row.startMs>=last||row.endMs<=first)continue;
  for(const segment of intervalsFor(row)){
   for(const day of days)for(const [a,b] of day.spans){
    const startMs=Math.max(segment.startMs,a),endMs=Math.min(segment.endMs,b);
    if(endMs>startMs)day.blocks.push({row,startMs,endMs,clipped:startMs!==segment.startMs||endMs!==segment.endMs});
   }
  }
 }
 for(const day of days){
  layoutBlocks(day.blocks);
  // A gap is a visualization inside the chosen civil working window,
  // not an inference that a user was working. Skip nonexistent endpoints.
  if(day.spans.length!==1||!weekdays.includes(new Date(day.date+'T12:00Z').getUTCDay()))continue;
  const fromDay=localDateTimeCandidates(day.date+'T'+start,zone);
  const toDay=localDateTimeCandidates(day.date+'T'+end,zone);
  let from=fromDay[0],to=toDay.at(-1);
  if(from!=null&&to!=null){
   for(const b of day.blocks){
    if(b.endMs<=from||b.startMs>=to)continue;
    if(b.startMs-from>=minGap)day.gaps.push({startMs:from,endMs:b.startMs});
    from=Math.max(from,b.endMs);
   }
   if(to-from>=minGap)day.gaps.push({startMs:from,endMs:to});
  }
 }
 return days;
}

function node(tag,properties={},...children){
 const n=document.createElement(tag);
 for(const [k,v] of Object.entries(properties))if(v!==null&&v!==undefined)n.setAttribute(k,v);
 n.append(...children.flat().filter(x=>x!=null));return n;
}
function control(text,fn,properties={}){
 const n=node('button',{type:'button',...properties},text);
 n.addEventListener('click',fn);
 return n;
}
function place(el,names){for(const [name,val] of Object.entries(names))el.style.setProperty('--'+name,val);}
const dateText = date => new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}).format(Date.parse(date+'T12:00Z'));

export function renderCalendar({entries,projects,zone,selectedDay,span,gapSchedule=DEFAULT_GAP_SCHEDULE,onNavigate,isLocked,onCreate,onEdit,onChange,notify=()=>{}}){
 const weekStart=span===7?shiftDay(selectedDay,-((new Date(selectedDay+'T12:00Z').getUTCDay()+6)%7)):selectedDay;
 const days=calendarModel({entries,zone,selectedDay:weekStart,span,gapSchedule});
 const projectById=new Map(projects.map((p,i)=>[p.id,{name:p.name,color:projectPalette[i%projectPalette.length]}]));
 const locked=typeof isLocked==='function'?isLocked:()=>false;
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
 const withOffset=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset'});
 const endTime=(epoch,day)=>epoch===day.endMs?'End of day':withOffset.format(epoch);
 const invoke=fn=>{try{Promise.resolve(fn()).catch(error=>notify(error.message??String(error),true));}catch(error){notify(error.message??String(error),true);}};
 const current=()=>localDay(Date.now(),zone);
 const navigate=(day,n,key)=>invoke(async()=>{
  if(day<'1970-01-05'||day>'9999-12-24')throw Error('Choose a date within the supported calendar range.');
  await onNavigate(day,n);
  document.querySelector('.pb-calendar [data-calendar-control="'+key+'"]')?.focus({preventScroll:true});
 });
 const dateInput=node('input',{type:'date','aria-label':'Calendar date',value:selectedDay,min:'1970-01-05',max:'9999-12-24','data-calendar-control':'date'});
 dateInput.addEventListener('change',()=>{if(dateInput.value&&dateInput.checkValidity())navigate(dateInput.value,span,'date');});
 const root=node('section',{class:'panel pb-calendar','aria-label':'Time calendar'});
 const label=node('strong',{class:'pb-cal-range'},days.length===1?dateText(days[0].date):dateText(days[0].date)+' – '+dateText(days.at(-1).date));
 const hint=node('p',{class:'muted'},'Workspace time: '+zone+'. Choose any block to edit. Move or resize single, unbilled blocks with a mouse; the editor provides the same timing controls without dragging.');
 const scroller=node('div',{class:'pb-cal-scroll',tabindex:'0',role:'region','aria-label':'Hourly calendar grid; scroll to see more hours and days'});
 const sheet=node('div',{class:'pb-cal-sheet '+(span===1?'pb-cal-day':'pb-cal-week')});
 const lanes=[], condensed=[];
 const add=(day,position=null)=>{
  invoke(()=>onCreate(position?{date:day.date,...position}:{date:day.date,startMs:null,endMs:null}));
 };
 let gesture=null, suppressClick=false;
 function begin(event,block,item,lane,resize){
  if(event.button!==0||event.pointerType==='touch'||gesture)return;
  gesture={block,item,lane,resize,pointerId:event.pointerId,x:event.clientX,y:event.clientY,deltaScroll:scroller.scrollTop,startMs:block.startMs,endMs:block.endMs,target:lane,changed:false};
  document.addEventListener('pointermove',move);
  document.addEventListener('pointerup',finish);
  document.addEventListener('pointercancel',cancel);
  document.addEventListener('keydown',keydown);
  window.addEventListener('blur',blur);
 }
 function update(event,g){
  const target=g.resize?g.lane:(lanes.find(x=>{const b=x.el.getBoundingClientRect();return x.day.spans.length===1&&event.clientX>=b.left&&event.clientX<b.right;})??g.lane);
  const elapsedShift=deltaSnap((event.clientY-g.y+scroller.scrollTop-g.deltaScroll)*HOUR/HOUR_PX);
  if(g.resize){
   g.endMs=clamp(g.block.endMs+elapsedShift,g.block.startMs+Math.min(SNAP,g.block.endMs-g.block.startMs),g.lane.day.endMs);
  }else{
   const d=g.block.endMs-g.block.startMs;
   if(d>target.day.endMs-target.day.startMs)return;
   g.startMs=clamp(target.day.startMs+g.block.startMs-g.lane.day.startMs+elapsedShift,target.day.startMs,target.day.endMs-d);
   g.endMs=g.startMs+d;
  }
  g.target=target;
  g.changed=g.startMs!==g.block.startMs||g.endMs!==g.block.endMs;
  const base=g.lane.el.getBoundingClientRect(), dest=g.target.el.getBoundingClientRect();
  place(g.item,{'cal-shift-x':(dest.left-base.left)+'px','cal-shift-y':px((g.startMs-g.target.day.startMs)-(g.block.startMs-g.lane.day.startMs))+'px','cal-height':px(g.endMs-g.startMs)+'px'});
  g.item.classList.add('pb-cal-dragging');
 }
 function move(event){
  const g=gesture;
  if(!g||event.pointerId!==g.pointerId)return;
  if(!g.active&&Math.hypot(event.clientX-g.x,event.clientY-g.y)<6)return;
  g.active=true;
  event.preventDefault();
  update(event,g);
 }
 function clear(){
  const g=gesture;
  if(!g)return;
  gesture=null;
  for(const [type,fn] of [['pointermove',move],['pointerup',finish],['pointercancel',cancel],['keydown',keydown]])document.removeEventListener(type,fn);
  window.removeEventListener('blur',blur);
  g.item.classList.remove('pb-cal-dragging');
  place(g.item,{'cal-shift-x':'0px','cal-shift-y':'0px','cal-height':px(g.block.endMs-g.block.startMs)+'px'});
  return g;
 }
 function finish(event){
  if(!gesture||event.pointerId!==gesture.pointerId)return;
  const g=clear();
  if(!g.active)return;
  suppressClick=true;setTimeout(()=>{suppressClick=false;},0);
  if(g.changed)invoke(()=>onChange({id:g.block.row.id,startMs:g.startMs,endMs:g.endMs,originalStartMs:g.block.startMs,originalEndMs:g.block.endMs}));
 }
 function cancel(event){if(!event||event.pointerId===gesture?.pointerId)clear();}
 function keydown(event){if(event.key==='Escape'&&gesture){clear();event.stopPropagation();}}
 function blur(){clear();}
 for(const day of days){
  const length=day.spans.length===1?day.endMs-day.startMs:0;
  const column=node('section',{class:'pb-cal-column','aria-label':dateText(day.date)});
  const hdr=node('header',{class:'pb-cal-date'},node('strong',{},dateText(day.date)),
   control('+',()=>add(day),{class:'pb-cal-add','aria-label':'Add time on '+dateText(day.date),title:'Add time'}));
  const slots=node('div',{class:'pb-cal-slots'});
  place(slots,{'cal-day-height':px(length)+'px'});
  const lane={el:slots,day};
  lanes.push(lane);
  if(!length){
   slots.classList.add('pb-cal-no-grid');
   slots.append(node('p',{class:'muted'},day.spans.length?'Discontinuous local date. Entries shown below.':'This civil date did not occur in the workspace zone.'));
  }
  const hours=Array.from({length:Math.ceil(length/HOUR)},(_,i)=>day.startMs+i*HOUR);
  const hourCounts=new Map();
  for(const t of hours){const n=fmt.format(t);hourCounts.set(n,(hourCounts.get(n)??0)+1);}
  for(const t of hours){
   const visible=fmt.format(t), detail=withOffset.format(t);
   const tick=node('div',{class:'pb-cal-tick','aria-hidden':'true',title:detail},visible,
    hourCounts.get(visible)>1?node('small',{},detail.slice(visible.length).trim()):null);
   place(tick,{'cal-top':px(t-day.startMs)+'px'});
   slots.append(tick);
  }
  for(const gap of day.gaps){
   const gapbox=node('span',{class:'pb-cal-gap','aria-hidden':'true'});
   place(gapbox,{'cal-top':px(gap.startMs-day.startMs)+'px','cal-height':px(gap.endMs-gap.startMs)+'px'});
   slots.append(gapbox);
  }
  slots.addEventListener('click',event=>{
   if(suppressClick||event.target!==slots||!length)return;
   const offset=clamp(Math.floor(((event.clientY-slots.getBoundingClientRect().top)*HOUR/HOUR_PX)/SNAP)*SNAP,0,Math.max(0,length-SNAP));
   add(day,{startMs:day.startMs+offset,endMs:Math.min(day.endMs,day.startMs+offset+30*MINUTE_MS)});
  });
  const events=node('div',{class:'pb-cal-events'});
  const laneLimit=span===1?6:3;
  const visible=length?day.blocks.filter(b=>b.lane<laneLimit).slice(0,250):[];
  const selected=new Set(visible);
  const list=day.blocks.filter(b=>!selected.has(b)||px(b.endMs-b.startMs)<SHORT_BLOCK_PX);
  if(list.length)condensed.push({day,blocks:list});
  for(const block of visible){
   const x=block.row,p=projectById.get(x.projectId),blocked=locked(x.id);
   const height=px(block.endMs-block.startMs), short=height<SHORT_BLOCK_PX;
   const timeRange=fmt.format(block.startMs)+'–'+(block.endMs===day.endMs?'end of day':fmt.format(block.endMs));
   const summary=[x.activity||'Untitled activity',p?.name??'Unclassified',withOffset.format(block.startMs)+' to '+endTime(block.endMs,day),
    block.clipped?'Continues across a day boundary':null,block.overlap?'Overlapping time':null,x.reviewRequired?'Needs review':null,blocked?'Billed; locked':null].filter(Boolean).join(' · ');
   const edit=control(x.activity||'Untitled activity',()=>{
    if(suppressClick)return;
    if(blocked)notify('This time is linked to a charge and cannot be edited.',true);
    else invoke(()=>onEdit(x));
   },{'aria-label':summary,title:summary,class:'pb-cal-event-label'});
   if(!short){
    const flags=[block.overlap?'Overlap':null,blocked?'Locked':null,x.reviewRequired?'Review':null].filter(Boolean).join(' · ');
    edit.replaceChildren(node('span',{class:'pb-cal-event-title'},(flags?flags+' · ':'')+(x.activity||'Untitled activity')));
    if(height>=33)edit.append(node('small',{class:'pb-cal-event-time'},timeRange));
    if(height>=49)edit.append(node('small',{},p?.name??'Unclassified'));
   }
   const item=node('div',{class:'pb-cal-event'+(block.overlap?' pb-cal-overlap':'')+(short?' pb-cal-short':''), 'data-calendar-row':x.id},edit);
   // Keep exact marker height; short records have a separate full-size
   // target instead of stretching them over neighboring clock times.
   if(short)item.replaceChildren(node('span',{class:'pb-cal-short-marker',title:summary,'aria-hidden':'true'}));
   const widthLanes=Math.min(laneLimit,block.lanes);
   place(item,{'cal-top':px(block.startMs-day.startMs)+'px','cal-height':height+'px','cal-left':block.lane/widthLanes*100+'%','cal-width':100/widthLanes+'%','cal-color':p?.color??'var(--muted)'});
   if(!short&&!block.clipped&&calendarEditEligible(x,{locked:blocked})){
    item.classList.add('pb-cal-movable');
    edit.addEventListener('pointerdown',event=>begin(event,block,item,lane,false));
    {
     const grip=node('span',{class:'pb-cal-grip','aria-hidden':'true',title:'Drag to resize; or choose the event to edit its times'});
     grip.addEventListener('pointerdown',event=>begin(event,block,item,lane,true));
     item.append(grip);
    }
   }
   events.append(item);
  }
  slots.append(events);
  column.append(hdr,slots);
  sheet.append(column);
 }
 scroller.append(sheet);
 const markers=node('p',{class:'muted pb-cal-legend'},
  (gapSchedule.days.length?'Shaded areas: gaps of at least '+gapSchedule.minimumMinutes+' minutes, '+gapSchedule.start+'–'+gapSchedule.end+' on selected workdays. Gaps are not evidence of missed work. ':'Gap highlighting is off. ')+
  'Dashed blocks indicate overlaps. Blocks use elapsed time, including clock changes.');
 const unspecified=node('div',{class:'pb-cal-floating'});
 let hasFloating=false;
 for(const day of days){
  if(!day.floating.length)continue;
  hasFloating=true;
  unspecified.append(node('div',{},node('h3',{},dateText(day.date)+' · '+day.floating.length+' entries'),
   day.floating.length>50?node('p',{class:'muted'},'First 50 shown. Use Time for the complete record list.'):null,node('ul',{},day.floating.slice(0,50).map(x=>node('li',{},control(
   (x.activity||'Untitled activity')+' · '+(x.durationMs/HOUR).toFixed(2)+' h'+(locked(x.id)?' · Locked':''),
   ()=>locked(x.id)?notify('This time is linked to a charge and cannot be edited.',true):invoke(()=>onEdit(x))))))));
 }
 const accessibleList=condensed.length?node('section',{class:'pb-cal-unplaced','aria-label':'Additional calendar entries'},
   node('h2',{},'Additional calendar entries'),
   node('p',{class:'muted'},'Brief entries and blocks that cannot be placed legibly have full-size controls here. Use Time to filter the complete list.'),
   condensed.map(({day,blocks})=>node('details',{},node('summary',{},dateText(day.date)+' · '+blocks.length+' additional blocks'),
    node('ul',{},blocks.slice(0,50).map(b=>node('li',{},control(
     [b.row.activity||'Untitled activity',projectById.get(b.row.projectId)?.name??'Unclassified',withOffset.format(b.startMs)+' to '+endTime(b.endMs,day),b.clipped?'Continues across a day boundary':null,b.overlap?'Overlap':null,b.row.reviewRequired?'Review':null,locked(b.row.id)?'Locked':null].filter(Boolean).join(' · '),
     ()=>locked(b.row.id)?notify('This time is linked to a charge and cannot be edited.',true):invoke(()=>onEdit(b.row)))))),
    blocks.length>50?node('p',{class:'muted'},'First 50 shown for this day.'):null))):null;
 root.append(node('div',{class:'pb-cal-toolbar'},
  node('div',{class:'row'},control('‹',()=>navigate(shiftDay(selectedDay,-span),span,'previous'),{'aria-label':'Previous calendar period','data-calendar-control':'previous'}),label,
   control('›',()=>navigate(shiftDay(selectedDay,span),span,'next'),{'aria-label':'Next calendar period','data-calendar-control':'next'}),control('Today',()=>navigate(current(),span,'today'),{'data-calendar-control':'today'}),dateInput),
  node('div',{class:'row'},control('Day',()=>navigate(selectedDay,1,'day'),{'aria-pressed':String(span===1),'data-calendar-control':'day'}),
   control('Week',()=>navigate(selectedDay,7,'week'),{'aria-pressed':String(span===7),'data-calendar-control':'week'}))),
  hint,scroller,markers,...(accessibleList?[accessibleList]:[]),
  node('section',{class:'pb-cal-unplaced','aria-label':'Duration-only entries'},node('h2',{},'Unpositioned time'),
   node('p',{class:'muted'},'These entries have a work date and duration, but no clock time. They are not placed on the grid.'),
   hasFloating?unspecified:node('p',{class:'muted'},'No unpositioned entries in this view.')));
 // Scroll within the calendar only. Preserve early starts when there is work.
 const firstStart=Math.min(...days.map(day=>day.spans.length===1&&day.blocks[0]?day.blocks[0].startMs-day.startMs:Infinity));
 requestAnimationFrame(()=>{if(root.isConnected)scroller.scrollTop=px(Math.max(0,Math.min(firstStart-HOUR,8*HOUR)));});
 return root;
}

import { reduce as work } from './work.mjs';

const MIN = 60_000;
const DAY = 86_400_000;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const wallPattern = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;
const isoPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const fmtCache = new Map();
const format = zone => {
  if (typeof zone !== 'string' || !zone || zone.length > 100) throw Error('Choose a valid IANA time zone.');
  if (!fmtCache.has(zone)) fmtCache.set(zone, new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }));
  return fmtCache.get(zone);
};
const text = (s, label, max = 150, required = false) => {
  if (s == null && !required) return '';
  if (typeof s !== 'string' || s.length > max || (required && !s.trim())) throw Error(`Invalid ${label}.`);
  return s.trim();
};
const int = (n, label, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw Error(`Invalid ${label}.`);
  return n;
};
const find = (table, id, label) => {
  const row = table.find(x => x.id === id);
  if (!row) throw Error(`${label} not found.`);
  return row;
};
const normalizeDate = (s, label = 'date') => {
  if (typeof s !== 'string' || !datePattern.test(s) || s < '1900-01-01' || s > '9998-12-31'
      || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) throw Error(`Invalid ${label}.`);
  return s;
};
const isoDate = x => x.toISOString().slice(0, 10);
const wall = (ms, zone) => {
  const p = Object.fromEntries(format(zone).formatToParts(new Date(ms)).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const present = ms => new Date(ms).toISOString();
const explicit = s => {
  if (typeof s !== 'string' || !isoPattern.test(s)) throw Error('Use an explicit time zone offset or UTC timestamp.');
  normalizeDate(s.slice(0, 10));
  const ms = Date.parse(s);
  if (!Number.isFinite(ms) || Number(s.slice(11, 13)) > 23) throw Error('Invalid timestamp.');
  return ms;
};
export function resolveLocalTime(local, zone, disambiguation) {
  if (disambiguation != null && !['earlier', 'later'].includes(disambiguation)) throw Error('Invalid daylight-saving time choice.');
  if (typeof local !== 'string' || !wallPattern.test(local)) throw Error('Use a local date and time (YYYY-MM-DDTHH:mm).');
  normalizeDate(local.slice(0, 10));
  const naive = Date.parse(local + 'Z');
  const offsets = new Set();
  for (let h = -36; h <= 36; h += 6) {
    const sample = naive + h * 60 * MIN;
    offsets.add(Date.parse(wall(sample, zone) + 'Z') - sample);
  }
  const possible = [...offsets].map(offset => naive - offset).filter(x => wall(x, zone) === local).sort((a,b) => a-b);
  if (!possible.length) throw Error('This local time does not exist. Choose another time.');
  if (possible.length > 1 && !disambiguation) throw Error('This local time occurs twice. Choose the earlier or later occurrence.');
  return present(disambiguation === 'later' ? possible.at(-1) : possible[0]);
}
export function recurrenceDate(anchor, interval, unit, index) {
  normalizeDate(anchor);
  int(interval, 'recurrence interval', 1, 366);
  int(index, 'occurrence index', 0, 10000);
  if (!['days', 'weeks', 'months'].includes(unit)) throw Error('Invalid recurrence unit.');
  const amount = interval * index;
  const date = new Date(anchor);
  if (unit === 'months') {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + amount);
    const eom = new Date(date);
    eom.setUTCMonth(eom.getUTCMonth() + 1);
    eom.setUTCDate(0);
    date.setUTCDate(Math.min(day, eom.getUTCDate()));
  } else date.setUTCDate(date.getUTCDate() + amount * (unit === 'weeks' ? 7 : 1));
  return normalizeDate(isoDate(date), 'occurrence date');
}
const history = (s, ctx, type, entityId, note = '') =>
  s.history.push({ id: ctx.id(), at: ctx.now(), type, entityId, note });
const workingHours = value => {
  if (value == null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid working hours.');
  const result = {};
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const [day, hours] of Object.entries(value)) {
    if (!/^[0-6]$/.test(day) || !Array.isArray(hours) || hours.length > 12 || hours.some(x=>!Array.isArray(x)||x.length!==2)) throw Error('Invalid working hours.');
    result[day] = hours.map(([a,b]) => {
      if (typeof a !== 'string' || typeof b !== 'string' || !hm.test(a) || !(hm.test(b) || b === '24:00') || a >= b) throw Error('Invalid working hours.');
      return [a,b];
    }).sort((a,b) => a[0].localeCompare(b[0]));
    if (result[day].some(([a], i, v) => i > 0 && a < v[i-1][1])) throw Error('Working hours overlap.');
  }
  return result;
};
const teamFields = (d, existing = {}) => {
  const rateCents = Object.hasOwn(d,'rateCents') ? (d.rateCents == null || d.rateCents === '' ? null : int(d.rateCents, 'hourly cost rate')) : (existing.rateCents ?? null);
  const list = (name) => {
    if (!Object.hasOwn(d,name)) return existing[name] ?? [];
    if (!Array.isArray(d[name]) || d[name].length > 50) throw Error(`Invalid ${name}.`);
    return [...new Set(d[name].map(x => text(x,name,100,true)))];
  };
  return {
    name: text(d.name ?? existing.name, 'professional name', 150, true),
    skills: list('skills'), categories: list('categories'), rateCents,
    workingHours: Object.hasOwn(d,'workingHours') ? workingHours(d.workingHours) : (existing.workingHours ?? null)
  };
};
const overlap = (a,b,c,d) => a < d && c < b;
const occupied = v => [Date.parse(v.start) - (v.travelMinutes ?? 0) * MIN, Date.parse(v.end) + (v.travelMinutes ?? 0) * MIN];
export function workWindows(team,date,zone) {
  const windows=team.workingHours[new Date(date).getUTCDay()] ?? [];
  return windows.flatMap(([open,close])=>{
    const closeDate = close === '24:00' ? recurrenceDate(date,1,'days',1) : date;
    try {
      const a = Date.parse(resolveLocalTime(date+'T'+open,zone,'earlier'));
      const b = Date.parse(resolveLocalTime(closeDate+'T'+(close==='24:00' ? '00:00' : close),zone,'later'));
      return b > a ? [[a,b]] : [];
    } catch { return []; } // A nonexistent DST boundary is unavailable, never guessed.
  });
}
function availableForPeriod(team,a,b,zone) {
  if (team.workingHours == null || b-a>370*DAY) return null;
  const first=wall(a,zone).slice(0,10), last=wall(b-1,zone).slice(0,10);
  let total=0;
  for (let date=first,i=0; date<=last; date=recurrenceDate(first,1,'days',++i)) {
    let acc=workWindows(team,date,zone).map(([aa,bb])=>[Math.max(a,aa), Math.min(b,bb)]).filter(([aa,bb])=>aa<bb).sort((u,v)=>u[0]-v[0]);
    acc=acc.reduce((sets,[aa,bb])=>{
      if (sets.length && aa<=sets.at(-1)[1]) sets.at(-1)[1]=Math.max(sets.at(-1)[1],bb);
      else sets.push([aa,bb]);
      return sets;
    },[]);
    for (const x of team.timeOff ?? []) {
      const c=Date.parse(x.start),d=Date.parse(x.end);
      acc=acc.flatMap(([aa,bb])=>!overlap(aa,bb,c,d) ? [[aa,bb]] : [[aa,Math.min(c,bb)],[Math.max(d,aa),bb]].filter(([u,v])=>u<v));
    }
    total+=acc.reduce((n,[aa,bb])=>n+(bb-aa)/MIN,0);
  }
  return total;
}
function assertAvailable(s, team, candidate, extra = []) {
  if (team.archived) throw Error('This professional is archived.');
  const [a,b] = occupied(candidate);
  const cancelledJobs = new Set(s.jobs.filter(j=>j.status==='cancelled').map(j=>j.id));
  for (const v of [...s.visits, ...extra]) {
    if (!cancelledJobs.has(v.jobId) && v.id !== candidate.id && v.status !== 'cancelled' && v.teamId === team.id && overlap(a,b,...occupied(v)))
      throw Error('Appointment or travel buffer conflicts with another visit.');
  }
  for (const x of team.timeOff ?? []) if (overlap(a,b,Date.parse(x.start),Date.parse(x.end))) throw Error('Appointment or travel buffer falls within time off.');
  if (team.workingHours != null) {
    const tz = s.settings.zone;
    const first = wall(a,tz).slice(0,10);
    if (first !== wall(b-1,tz).slice(0,10) ||
        !workWindows(team,first,tz).some(([start,end]) => a >= start && b <= end)) {
      throw Error('Appointment or travel buffer falls outside working hours.');
    }
  }
}
const terminal = new Set(['completed','billed','cancelled']);
function prepareVisit(s,d,ctx,existing,extra) {
  const job = find(s.jobs, d.jobId ?? existing?.jobId,'Work order');
  if (existing && job.id !== existing.jobId) throw Error('A visit cannot be moved to a different work order.');
  if (terminal.has(job.status)) throw Error('This work order no longer accepts scheduling changes.');
  if (existing && existing.status !== 'scheduled') throw Error('Only a scheduled visit can be changed.');
  const zone = d.zone ?? existing?.zone ?? s.settings.zone;
  format(zone);
  const toMs = x => d.local ? Date.parse(resolveLocalTime(x,zone,d.disambiguation)) : explicit(x);
  const start = d.start == null ? explicit(existing?.start) : toMs(d.start);
  const end = d.end != null ? toMs(d.end) : (d.durationMinutes != null ? start + int(d.durationMinutes,'duration',1,1440) * MIN :
    (existing ? start + Date.parse(existing.end) - Date.parse(existing.start) : NaN));
  if (!Number.isFinite(end) || end <= start || end - start > DAY) throw Error('A visit must be longer than zero and at most 24 hours.');
  const teamId = Object.hasOwn(d,'teamId') ? (d.teamId || null) : (existing?.teamId ?? null);
  const team = teamId == null ? null : find(s.team,teamId,'Professional');
  const candidate = {
    ...(existing ?? {}), id: existing?.id ?? ctx.id(), jobId: job.id, teamId, start: present(start), end: present(end), zone,
    travelMinutes: int(d.travelMinutes ?? existing?.travelMinutes ?? 0, 'travel buffer',0,240),
    status: 'scheduled', rateCents: (existing?.teamId === teamId ? existing.rateCents : team?.rateCents) ?? null
  };
  if (team) assertAvailable(s,team,candidate,extra);
  return candidate;
}
const planDate = (p,index) => recurrenceDate(p.startDate,p.interval,p.unit,index);
const getPlan = (s,id) => find(s.plans,id,'Maintenance plan');
const changeJobStatus = (s,visit,ctx) => {
  const job = find(s.jobs,visit.jobId,'Work order');
  if (job.status === 'draft') work(s,{type:'job.transition',data:{jobId:job.id,status:'scheduled'}},ctx);
  if (visit.teamId && job.status === 'scheduled') work(s,{type:'job.transition',data:{jobId:job.id,status:'assigned'}},ctx);
};

export function reduce(s,{type,data:d = {}},ctx) {
  switch(type) {
    case 'team.add': {
      const person = {id:ctx.id(), ...teamFields(d), timeOff:[], archived:false};
      s.team.push(person); history(s,ctx,type,person.id); return true;
    }
    case 'team.edit': {
      const person = find(s.team,d.id,'Professional');
      const next = {...person,...teamFields(d,person)};
      if (Object.hasOwn(d,'archived')) {
        if (typeof d.archived !== 'boolean') throw Error('Invalid archived setting.');
        next.archived = d.archived;
      }
      if (Object.hasOwn(d,'workingHours') || (next.archived && !person.archived)) {
        for (const v of s.visits) if (v.teamId === person.id && v.status !== 'cancelled' && Date.parse(v.end) > Date.parse(ctx.now())) assertAvailable(s,next,v);
      }
      Object.assign(person,next); history(s,ctx,type,person.id); return true;
    }
    case 'team.timeOff': {
      const person = find(s.team,d.teamId,'Professional');
      const a = explicit(d.start), b = explicit(d.end);
      if (b <= a) throw Error('Time off must end after it starts.');
      if (s.visits.some(v => v.teamId === person.id && v.status !== 'cancelled' && overlap(a,b,...occupied(v)))) throw Error('Time off conflicts with a scheduled visit.');
      const id = ctx.id();
      person.timeOff.push({id,start:present(a),end:present(b),reason:text(d.reason,'time-off note',500)});
      history(s,ctx,type,person.id,id); return true;
    }
    case 'team.removeTimeOff': {
      const person = find(s.team,d.teamId,'Professional');
      find(person.timeOff,d.id,'Time off');
      person.timeOff = person.timeOff.filter(x => x.id !== d.id);
      history(s,ctx,type,person.id,d.id); return true;
    }
    case 'visit.add': {
      const v = prepareVisit(s,d,ctx);
      if (s.visits.some(x=>x.status!=='cancelled' && x.jobId===v.jobId && x.start===v.start && x.end===v.end)) throw Error('This work order already has this visit.');
      s.visits.push(v); changeJobStatus(s,v,ctx); history(s,ctx,type,v.id); return true;
    }
    case 'visit.move':
    case 'visit.assign': {
      const old = find(s.visits,d.id,'Visit');
      if (type === 'visit.assign' && !Object.hasOwn(d,'teamId')) throw Error('Choose a professional or unassign the visit.');
      const v = prepareVisit(s,type === 'visit.assign' ? {teamId:d.teamId} : d,ctx,old);
      if (s.visits.some(x=>x.id!==v.id && x.status!=='cancelled' && x.jobId===v.jobId && x.start===v.start && x.end===v.end)) throw Error('This work order already has this visit.');
      const note = JSON.stringify({previous:{start:old.start,end:old.end,teamId:old.teamId,rateCents:old.rateCents},current:{start:v.start,end:v.end,teamId:v.teamId,rateCents:v.rateCents}});
      Object.assign(old,v); changeJobStatus(s,v,ctx); history(s,ctx,type,v.id,note); return true;
    }
    case 'visit.complete': {
      const v = find(s.visits,d.id,'Visit');
      const job = find(s.jobs,v.jobId,'Work order');
      if (v.status !== 'scheduled' || terminal.has(job.status)) throw Error('This visit no longer accepts completion.');
      const actualMinutes = d.actualMinutes == null ? null : int(d.actualMinutes,'actual visit duration',0,100000);
      v.status = 'completed'; v.completedAt = ctx.now(); v.actualMinutes = actualMinutes;
      history(s,ctx,type,v.id,actualMinutes === null ? 'Actual minutes not supplied.' : `${actualMinutes} actual minutes.`);
      return true;
    }
    case 'visit.cancel': {
      const v = find(s.visits,d.id,'Visit');
      if (v.status !== 'scheduled' || terminal.has(find(s.jobs,v.jobId,'Work order').status)) throw Error('This visit no longer accepts cancellation.');
      const reason = text(d.reason,'cancellation reason',500,true);
      v.status = 'cancelled'; history(s,ctx,type,v.id,reason); return true;
    }
    case 'visit.series': {
      const {localStart,startDate = localStart?.slice(0,10), interval = 1, unit = 'weeks'} = d;
      normalizeDate(startDate);
      if (!wallPattern.test(localStart) || localStart.slice(0,10) !== startDate) throw Error('Choose a valid local first appointment.');
      const count = int(d.count,'occurrence count',1,120);
      const skips = new Set(Array.isArray(d.skipDates) ? d.skipDates.map(x=>normalizeDate(x,'skipped date')) : []);
      const seriesId = ctx.id();
      const pending = [];
      for (let i=0;i<count;i++) {
        const date = recurrenceDate(startDate,interval,unit,i);
        if (skips.has(date)) continue;
        const v = prepareVisit(s,{...d,start:date+localStart.slice(10),end:undefined,local:true},ctx,undefined,pending);
        if (s.visits.some(x=>x.jobId===v.jobId && (x.start===v.start && x.end===v.end || x.seriesDate===date))) throw Error('A recurring occurrence already exists for this work order and date.');
        pending.push({...v,seriesId,seriesDate:date});
      }
      if (!pending.length) throw Error('There are no appointments to schedule.');
      s.visits.push(...pending); changeJobStatus(s,pending[0],ctx); history(s,ctx,type,seriesId,`${pending.length} visits created.`); return true;
    }
    case 'asset.add':
    case 'asset.edit': {
      const current = type === 'asset.edit' ? find(s.assets,d.id,'Asset') : undefined;
      const customer = find(s.customers,d.customerId ?? current?.customerId,'Customer');
      const location = find(s.locations,d.locationId ?? current?.locationId,'Service location');
      if (location.customerId !== customer.id || current && (current.locationId !== location.id || current.customerId !== customer.id)) throw Error('Asset and service location must belong to the original customer and location.');
      if (!current && (customer.archived || customer.archivedAt || location.archived || location.archivedAt)) throw Error('Cannot add an asset to an archived customer or location.');
      const name = text(d.name ?? current?.name,'asset name',150,true);
      const asset = {...current,id:current?.id ?? ctx.id(),customerId:customer.id,locationId:location.id,name};
      for (const field of ['type','manufacturer','model','serial','warranty','notes']) asset[field] = Object.hasOwn(d,field) ? text(d[field],field,field==='notes' ? 3000 : 500) : (current?.[field] ?? '');
      asset.installedOn = Object.hasOwn(d,'installedOn') ? (d.installedOn ? normalizeDate(d.installedOn,'installation date') : null) : (current?.installedOn ?? null);
      asset.maintenanceIntervalDays = Object.hasOwn(d,'maintenanceIntervalDays')
        ? (d.maintenanceIntervalDays === '' || d.maintenanceIntervalDays == null ? null : int(d.maintenanceIntervalDays,'maintenance interval',1,3660))
        : (current?.maintenanceIntervalDays ?? null);
      if (Object.hasOwn(d,'attachmentIds')) {
        if (!Array.isArray(d.attachmentIds) || d.attachmentIds.length > 500) throw Error('Invalid asset attachment references.');
        asset.attachmentIds = [...new Set(d.attachmentIds.map(id=>find(s.attachments,id,'Attachment').id))];
      } else asset.attachmentIds ??= [];
      if (current) Object.assign(current,asset); else s.assets.push(asset);
      history(s,ctx,type,asset.id); return true;
    }
    case 'plan.add': {
      const asset = find(s.assets,d.assetId,'Asset');
      const startDate = normalizeDate(d.startDate,'maintenance start date');
      const interval = int(d.interval ?? asset.maintenanceIntervalDays ?? 1,'maintenance interval',1,366);
      const unit = d.unit ?? 'days'; recurrenceDate(startDate,interval,unit,0);
      const plan = {id:ctx.id(),assetId:asset.id,customerId:asset.customerId,locationId:asset.locationId,title:text(d.title,'plan title',150,true),startDate,interval,unit,
        status:'active',cursor:0,exceptions:[],amountCents:int(d.amountCents ?? 0,'expected price'),
        estimatedCostCents:d.estimatedCostCents == null ? null : int(d.estimatedCostCents,'estimated cost')};
      s.plans.push(plan); history(s,ctx,type,plan.id); return true;
    }
    case 'plan.setStatus': {
      const p = getPlan(s,d.id);
      if (!['active','paused','cancelled'].includes(d.status) || p.status === 'cancelled' || p.status === d.status) throw Error('Invalid maintenance status change.');
      const previous = p.status;
      p.status = d.status; history(s,ctx,type,p.id,`${previous} → ${p.status}`); return true;
    }
    case 'plan.skip':
    case 'plan.override': {
      const p = getPlan(s,d.id);
      if (p.status === 'cancelled') throw Error('This plan was cancelled.');
      const date = normalizeDate(d.date,'maintenance exception date');
      const reason = text(d.reason,'maintenance exception reason',500,true);
      const nextDate = type === 'plan.override' ? normalizeDate(d.nextDate,'rescheduled maintenance date') : null;
      if (nextDate && nextDate < date) throw Error('The override cannot precede the original occurrence.');
      if (date < planDate(p,p.cursor) || s.jobs.some(j=>j.maintenancePlanId===p.id && j.maintenanceDate===date)) throw Error('The occurrence has already been processed.');
      let index = p.cursor;
      while (index-p.cursor < 2000 && planDate(p,index) < date) index++;
      if (planDate(p,index) !== date) throw Error('That date is not an occurrence of this plan.');
      if (nextDate && nextDate >= planDate(p,index+1)) throw Error('Move this occurrence before the following one or skip it.');
      if (p.exceptions.some(x=>x.date===date)) throw Error('That occurrence already has an exception.');
      p.exceptions.push({date,reason,nextDate}); history(s,ctx,type,p.id,`${date}${nextDate ? ' → '+nextDate : ''}: ${reason}`); return true;
    }
    case 'plan.generate': {
      const p = getPlan(s,d.id);
      if (p.status !== 'active') throw Error('Only active plans generate work orders.');
      const through = normalizeDate(d.through,'generation cutoff date');
      const asset = find(s.assets,p.assetId,'Asset');
      const generated = new Set(s.jobs.filter(j=>j.maintenancePlanId===p.id).map(j=>j.maintenanceDate));
      const dates=[];
      let index=p.cursor;
      for (; index-p.cursor < 120; index++) {
        const date = planDate(p,index);
        const exception = p.exceptions.find(x=>x.date===date);
        if ((exception?.nextDate ?? date) > through) break;
        if (exception && !exception.nextDate || generated.has(date)) continue;
        dates.push({date,dueDate:exception?.nextDate ?? date});
      }
      for (const x of dates) {
        work(s,{type:'job.add',data:{customerId:asset.customerId,locationId:asset.locationId,title:p.title,assetId:asset.id,
          category:'Maintenance',amountCents:p.amountCents,estimatedCostCents:p.estimatedCostCents,maintenancePlanId:p.id,maintenanceDate:x.date,maintenanceDueDate:x.dueDate}},ctx);
      }
      p.cursor=index; history(s,ctx,type,p.id,`${dates.length} work orders generated through ${through}; maximum 120 occurrences per run.`); return true;
    }
    default: return false;
  }
}

export function maintenanceSummary(state, today) {
  normalizeDate(today);
  const groups = new Map();
  for (const j of state.jobs) if (j.maintenancePlanId) {
    if (!groups.has(j.maintenancePlanId)) groups.set(j.maintenancePlanId,[]);
    groups.get(j.maintenancePlanId).push(j);
  }
  return state.plans.map(p=>{
    const jobs = groups.get(p.id) ?? [];
    let index = p.cursor, next = planDate(p,index);
    for (;;) {
      const exception = p.exceptions.find(x=>x.date===next);
      if (!exception || exception.nextDate) { next = exception?.nextDate ?? next; break; }
      next=planDate(p,++index);
    }
    const pending = jobs.filter(j=>!terminal.has(j.status)).map(j=>j.maintenanceDueDate ?? j.maintenanceDate).sort()[0];
    const lastCompletedAt = jobs.filter(j=>j.completedAt && ['completed','billed'].includes(j.status)).map(j=>j.completedAt).sort().at(-1) ?? null;
    const nextDate = p.status === 'active' ? (pending && pending < next ? pending : next) : (pending ?? null);
    return {...p,nextDate,lastCompletedAt,overdue:nextDate != null && nextDate < today};
  });
}
export function dispatchSummary(state,start,end,teamId) {
  const a=explicit(start), b=explicit(end);
  if (a>=b) throw Error('Dispatch period must end after it starts.');
  const cancelledJobs = new Set(state.jobs.filter(j=>j.status==='cancelled').map(j=>j.id));
  const open = state.visits.filter(v=>v.status!=='cancelled' && !cancelledJobs.has(v.jobId));
  const visitCounts = new Map();
  for (const v of open) visitCounts.set(v.jobId,(visitCounts.get(v.jobId)??0)+1);
  const visits = open.filter(v=>(teamId == null || teamId===v.teamId) && overlap(a,b,Date.parse(v.start),Date.parse(v.end)))
    .sort((x,y)=>x.start.localeCompare(y.start));
  const professionals = state.team.filter(x=>!x.archived && (teamId==null || teamId===x.id)).map(x=>{
    const assigned=visits.filter(v=>v.teamId===x.id);
    const allocatedMinutes=assigned.reduce((n,v)=>n+(Math.min(b,Date.parse(v.end))-Math.max(a,Date.parse(v.start)))/MIN,0);
    const zone = state.settings.zone;
    const availableMinutes = availableForPeriod(x,a,b,zone);
    return {...x,allocatedMinutes,availableMinutes,visitCount:assigned.length};
  });
  return {visits,unassigned:visits.filter(v=>!v.teamId),unscheduled:state.jobs.filter(j=>!terminal.has(j.status)&&!visitCounts.has(j.id)),professionals};
}

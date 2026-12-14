/* Narrow adapter for an English Clockify Detailed Report. No batch defaults
   for timezone, billing eligibility or rates. Callers must confirm scope. */
const key=s=>s.trim().replace(/\s+/gu,' ').toLowerCase();
const find=(headers,name)=>headers.find(h=>key(h)===key(name));
export function clockifyMapping(headers){
 const m={startDate:'Start Date',startTime:'Start Time',endDate:'End Date',endTime:'End Time',
  duration:'Duration (h)',project:'Project',client:'Client',activity:'Task',notes:'Description',billable:'Billable',currency:'Currency'};
 return Object.fromEntries(Object.entries(m).map(([k,h])=>[k,find(headers,h)]).filter(([,h])=>h));
}
const req=['startDate','startTime','endDate','endTime','duration','project','billable'];
const offset=/^(?:\+|-)(?:(?:0\d|1[0-3]):[0-5]\d|14:00)$/u;
function day(value,order){
 if(order==='iso'&&/^\d{4}-\d\d-\d\d$/u.test(value))return value;
 if(order!=='iso'){
  const m=/^(\d{1,2})([/.\-])(\d{1,2})\2(\d{4})$/u.exec(value);
  if(m){const [,a,,b,y]=m;return [y,...(order==='dmy'?[b,a]:[a,b]).map(n=>n.padStart(2,'0'))].join('-');}
 }
 throw Error('Date does not match the selected order. Use ISO, D/M/YYYY or M/D/YYYY as appropriate.');
}
function time(value){
 const m=/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\s*(AM|PM)?$/iu.exec(value);
 if(!m) throw Error('Use a 24-hour or AM/PM clock value.');
 let h=Number(m[1]);
 const m12=m[4]?.toUpperCase();
 if(m12?(h===0||h>12):(h>23))throw Error('Invalid clock hour.');
 if(m12)h=h%12+(m12==='PM'?12:0);
 return String(h).padStart(2,'0')+':'+m[2]+':'+(m[3]??'00');
}
function shownDuration(v){
 const m=/^(\d{1,5}):([0-5]\d)(?::([0-5]\d))?$/u.exec(v);
 if(!m)throw Error('Export duration as HH:mm:ss, or HH:mm when values are whole minutes.');
 return (Number(m[1])*3600+Number(m[2])*60+Number(m[3]??0))*1000;
}
export function clockifyAdapter(headers,{order,utcOffset,verifiedUnbilled}={},targetCurrency){
 if(!['iso','dmy','mdy'].includes(order)||typeof utcOffset!=='string'||!offset.test(utcOffset)||utcOffset==='-00:00')
  throw Error('Choose the date order and a verified fixed offset, such as +00:00 or -03:00.');
 if(verifiedUnbilled!==true)throw Error('Confirm the file contains one person’s uninvoiced time and all rows share the selected UTC offset.');
 const mapping=clockifyMapping(headers);
 if(req.some(k=>!mapping[k]))throw Error('Clockify preset needs the English Detailed Report with Project, Billable, Start/End Date & Time, and Duration (h). Use the generic mapping otherwise.');
 const rates=headers.filter(h=>/^(?:billable|hourly) rate(?=\s|\(|$)/iu.test(key(h)));
 if(rates.some(h=>!/^(?:billable|hourly) rate(?:\s*\([a-z]{3}\))?$/iu.test(key(h))))
  throw Error('Rate header has an unrecognized currency label. Use an explicit ISO currency code.');
 if(rates.length>1)throw Error('More than one hourly rate column; choose the generic mapping or export one rate.');
 const rate=rates[0],headerCurrency=rate&&key(rate).match(/\(([a-z]{3})\)$/iu)?.[1].toUpperCase();
 if(headerCurrency&&headerCurrency!==targetCurrency)throw Error('Rate currency must match '+targetCurrency+'. No conversion is applied.');
 const indices=Object.fromEntries(Object.entries(mapping).map(([k,v])=>[k,headers.indexOf(v)]));
 const rateIndex=rate?headers.indexOf(rate):-1;
 const ownerIndex=headers.findIndex(h=>key(h)==='email')>=0?headers.findIndex(h=>key(h)==='email'):headers.findIndex(h=>key(h)==='user');
 let owner=null;
 return values=>{
  const get=k=>values[indices[k]]?.trim()??'';
  if(ownerIndex>=0){
   const candidate=key(values[ownerIndex]??'');
   if(!candidate)throw Error('A user value is missing. Export a single person’s time.');
   if(owner===null)owner=candidate;
   if(owner!==candidate)throw Error('Multiple users detected. Export one person per file; Billable is single-user.');
  }
  if(!get('billable'))throw Error('The Billable value is missing. No billing status was inferred.');
  const startAt=day(get('startDate'),order)+'T'+time(get('startTime'))+utcOffset;
  const endAt=day(get('endDate'),order)+'T'+time(get('endTime'))+utcOffset;
  if(Date.parse(endAt)-Date.parse(startAt)!==shownDuration(get('duration')))
    throw Error('Timestamps and exported duration disagree. Disable rounding and split files at UTC-offset changes.');
  const project=get('project'),client=get('client'),currency=get('currency')||headerCurrency||'';
  const price=values[rateIndex]?.trim()??'';
  if(price&&!currency)throw Error('The rate has no currency. Include an ISO code or use a rate header with its currency.');
  if(headerCurrency&&currency.toUpperCase()!==headerCurrency)throw Error('Conflicting currencies in the rate header and row.');
  if(price&&/^(?:yes|true|1|y)$/iu.test(get('billable'))&&!project)
   throw Error('Billable time must reference an existing project.');
  return {startAt,endAt,project:client&&project?client+' :: '+project:project,
   activity:get('activity'),notes:get('notes'),billable:get('billable').replace(/^y$/iu,'yes').replace(/^n$/iu,'no'),rate:price,currency};
 };
}

/* Local, add-only CSV exchange. No network or vendor-specific format claims. */
import {validateWorkspace} from "./workspace.mjs";
import {clockifyAdapter} from "./import-clockify.mjs";
const LIMIT=32*1024*1024, MAX=100000, MAX_COLUMNS=64, MAX_CELL=4096;
const GUARD='Prisma text: ';
const formula=/^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u;
const normalized=s=>s.trim().normalize('NFC').toLowerCase();
const filenameSpace=s=>normalized(s).replace(/[ _-]/gu,'');
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const stringify=v=>{
  if(typeof v!=='string')return v==null?'':String(v);
  return v.startsWith(GUARD)||formula.test(v)?GUARD+v:v;
};
const unguard=v=>v.startsWith(GUARD)&&(formula.test(v.slice(GUARD.length))||v.slice(GUARD.length).startsWith(GUARD))?v.slice(GUARD.length):v;
export function toCsv(headers,rows){
  return '\uFEFF'+[headers,...rows].map(row=>row.map(v=>quote(stringify(v))).join(',')).join('\r\n')+'\r\n';
}
function autoDelimiter(text){
  let quotes=false, commas=0, semicolons=0, tabs=0;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){if(quotes&&text[i+1]==='"')i++;else quotes=!quotes;}
    if(!quotes){
      if(ch==='\n'||ch==='\r')break;
      if(ch===',')commas++;
      if(ch===';')semicolons++;
      if(ch==='\t')tabs++;
    }
  }
  return tabs>commas&&tabs>semicolons?'\t':semicolons>commas?';':',';
}
export function parseCsv(text,{delimiter}={}){
  if(typeof text!=='string'||text.length>LIMIT||new TextEncoder().encode(text).length>LIMIT||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufffd]/u.test(text))
    throw Error('Choose an intact UTF-8 CSV no larger than 32 MiB.');
  text=text.replace(/^\uFEFF/u,'');delimiter=delimiter??autoDelimiter(text);
  if(![',',';','\t'].includes(delimiter))throw Error('Choose comma, semicolon or tab delimiter.');
  const records=[];let mode=0, field='', row=[], line=1, rowLine=1;
  const bad=()=>{throw Error('Malformed CSV at line '+line+'.');};
  function cell(){row.push(field);field='';mode=0;if(row.length>MAX_COLUMNS)bad();}
  function push(){
    cell();if(row.some(x=>x.trim()))records.push({values:row,line:rowLine});
    if(records.length>MAX+1)throw Error('CSV is limited to 100,000 data rows.');
    row=[];rowLine=line+1;
  }
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(mode===1){
      if(ch==='"'){
        if(text[i+1]==='"'){field+='"';i++;}else mode=2;
      }else{
        if(ch==='\n'||(ch==='\r'&&text[i+1]!=='\n'))line++;
        field+=ch;
      }
    } else if(ch===delimiter)cell();
    else if(ch==='\n'||ch==='\r'){
      if(ch==='\r'&&text[i+1]==='\n')i++;
      push();line++;
    } else if(mode===2)bad();
    else if(ch==='"'){if(field)bad();mode=1;}
    else field+=ch;
    if(field.length>MAX_CELL)throw Error('CSV cell exceeds 4,096 characters at line '+line+'.');
  }
  if(mode===1)bad();
  if(mode===2||field||row.length)push();
  const headers=records.shift()?.values.map(s=>s.trim())??[];
  if(!headers.length||headers.some(x=>!x)||new Set(headers.map(normalized)).size!==headers.length)
    throw Error('CSV needs nonempty, unique column headers.');
  if(records.some(r=>r.values.length!==headers.length))throw Error('Incorrect column count at line '+records.find(r=>r.values.length!==headers.length).line+'.');
  return {headers,rows:records,delimiter};
}

const item=(key,required=false)=>Object.freeze({key,required});
const fields=arr=>Object.freeze(arr.map(v=>Array.isArray(v)?item(...v):item(v)));
export const IMPORT_FIELDS=Object.freeze({
  clients:fields([['name',true],'email']),
  projects:fields([['name',true],['client',true],['pricing',true],'contract','currency']),
  activities:fields([['name',true],'project','rate','costRate','currency']),
  entries:fields(['startAt','endAt','date','durationHours','project','activity','billable','rate','costRate','notes','currency']),
  rates:fields([['scope',true],'target',['effectiveFrom',true],'rate','costRate','currency']),
  expenses:fields([['date',true],['project',true],['amount',true],['description',true],'category','reimbursable','currency']),
});
// Conservative, vendor-neutral aliases. Competing aliases remain unmapped; a
// canonical label (for example "date") always takes precedence over suggestions.
const ALIASES={
  clients:{name:['client name','customer name','company name'],email:['contact email','client email','customer email']},
  projects:{name:['project name'],client:['client name','customer','customer name'],pricing:['pricing model'],contract:['contract amount','contract value'],currency:['currency code']},
  activities:{name:['activity name','task name'],project:['project name'],rate:['hourly rate','billable rate'],costRate:['hourly cost','internal hourly cost'],currency:['currency code']},
  entries:{startAt:['start timestamp'],endAt:['end timestamp'],date:['work date','entry date'],durationHours:['decimal hours','duration decimal','hours worked'],project:['project name'],activity:['task','task name','activity name'],billable:['is billable'],rate:['hourly rate','billable rate'],costRate:['hourly cost','internal hourly cost'],notes:['note','description'],currency:['currency code']},
  rates:{scope:['rate scope'],target:['rate target'],effectiveFrom:['effective date','valid from'],rate:['hourly rate','billable rate'],costRate:['hourly cost','internal hourly cost'],currency:['currency code']},
  expenses:{date:['expense date'],project:['project name'],amount:['expense amount'],description:['expense description'],category:['expense category'],reimbursable:['is reimbursable'],currency:['currency code']},
};
const headerKey=s=>filenameSpace(s).replace(/\s+/gu,'').replace(/[()]/gu,'');
export function suggestMapping(kind,headers){
  if(!Object.hasOwn(IMPORT_FIELDS,kind)||!Array.isArray(headers))throw Error('Select a valid import type.');
  const unique=candidates=>candidates.length===1?candidates[0]:undefined;
  const seen=new Set(), pairs=[];
  for(const {key} of IMPORT_FIELDS[kind]){
    const exact=headers.filter(h=>headerKey(h)===headerKey(key));
    const aliases=new Set((ALIASES[kind][key]??[]).map(headerKey));
    const proposed=exact.length?unique(exact):unique(headers.filter(h=>aliases.has(headerKey(h))));
    if(proposed&&!seen.has(proposed)){seen.add(proposed);pairs.push([key,proposed]);}
  }
  return Object.fromEntries(pairs);
}
const pick=(v,lim=200)=>typeof v==='string'&&v.trim().length<=lim?v.trim():(()=>{throw Error('Text is too long or malformed.');})();
function need(v,field){
  if(!v)throw Error(field+' cannot be blank.');
  return v;
}
function cents(v,field,sep){
  if(!v)return null;
  if(sep===';')v=v.replace(',','.');
  if(!/^\d{1,14}(\.\d{1,2})?$/u.test(v))throw Error(field+' must be a nonnegative decimal amount with at most two decimal places.');
  const [units,frac='']=v.split('.');
  const n=BigInt(units)*100n+BigInt(frac.padEnd(2,'0'));
  if(n>BigInt(Number.MAX_SAFE_INTEGER))throw Error(field+' is outside the supported range.');
  return Number(n);
}
function flag(v){
  if(!v||['false','0','no'].includes(normalized(v)))return false;
  if(['true','1','yes'].includes(normalized(v)))return true;
  throw Error('Use true / false, yes / no, or 1 / 0.');
}
const day=v=>{
  if(!/^\d{4}-\d\d-\d\d$/u.test(v)||v.startsWith('0000')||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)
    throw Error('Use a valid date as YYYY-MM-DD.');
  return v;
};
function timestamp(v){
  if(!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u.test(v))
    throw Error('Use an ISO timestamp with Z or a numeric offset, e.g. 2026-12-11T09:00:00-03:00.');
  day(v.slice(0,10));
  const n=Date.parse(v);
  if(!Number.isSafeInteger(n)||n<0)throw Error('Timestamp is outside the supported range.');
  return n;
}
function makeRef(rows,alias=()=>null){
  const ids=new Map(),names=new Map();
  function remember(n,id){
    const key=normalized(n);
    if(!names.has(key))names.set(key,id);
    else if(names.get(key)!==id)names.set(key,null);
  }
  for(const x of rows){
    if(x.archived)continue;
    ids.set(x.id,x.id);remember(x.name,x.id);
    const extra=alias(x);if(extra)remember(extra,x.id);
  }
  return (value,label)=>{
    if(!value)throw Error(label+' cannot be blank.');
    const match=ids.get(value)??names.get(normalized(value));
    if(!match)throw Error(label+' must match exactly one active name or ID.');
    return match;
  };
}
function refs(workspace){
  const clients=new Map(workspace.clients.map(x=>[x.id,x.name]));
  const projects=new Map(workspace.projects.map(x=>[x.id,x.name]));
  return {
    client:makeRef(workspace.clients),
    project:makeRef(workspace.projects,p=>clients.has(p.clientId)?clients.get(p.clientId)+' :: '+p.name:null),
    activity:makeRef(workspace.activities,a=>projects.has(a.projectId)?projects.get(a.projectId)+' :: '+a.name:null),
  };
}
function hours(v,sep){
  if(sep===';')v=v.replace(',','.');
  if(!/^\d{1,5}(?:\.\d{1,4})?$/u.test(v))throw Error('Use a positive duration in decimal hours (up to four decimals).');
  const [n,f='']=v.split('.');
  const ms=Number(n)*3600000+Number(f.padEnd(4,'0'))*360;
  if(!Number.isSafeInteger(ms)||ms<=0)throw Error('Duration must be positive.');
  return ms;
}
function canonical(row,kind,workspace,delimiter,lookup){
  const r=key=>unguard(pick(row[key]??'',key==='notes'?2000:200));
  const currency=r('currency');
  if(currency&&currency.toUpperCase()!==workspace.settings.currency)throw Error('Currency must match '+workspace.settings.currency+'. No conversion is applied.');
  const result={};
  const project=v=>lookup.project(v,'Project');
  switch(kind){
    case 'clients':
      result.name=need(r('name'),'Client name');result.email=r('email');
      if(result.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(result.email))throw Error('Invalid commercial email.');
      return result;
    case 'projects':
      result.name=need(r('name'),'Project name');result.clientId=lookup.client(r('client'),'Client');
      result.pricing=r('pricing').toLowerCase();
      if(!['hourly','fixed','nonbillable'].includes(result.pricing))throw Error('Use hourly, fixed or nonbillable.');
      result.contractCents=cents(r('contract'),'Contract',delimiter);
      if(result.pricing==='fixed'&&result.contractCents===null)throw Error('Fixed pricing requires an explicit contract amount.');
      if(result.pricing!=='fixed'&&result.contractCents!==null&&result.contractCents!==0)throw Error('Only fixed projects have a contract amount.');
      if(result.pricing!=='fixed')result.contractCents=null;
      return result;
    case 'activities':
      return {name:need(r('name'),'Activity name'),projectId:r('project')?project(r('project')):null,rateCents:cents(r('rate'),'Rate',delimiter),costRateCents:cents(r('costRate'),'Cost rate',delimiter)};
    case 'entries': {
      const from=r('startAt'),to=r('endAt'),projectId=r('project')?project(r('project')):null, billable=flag(r('billable'));
      if(!projectId&&billable)throw Error('Assign a valid project before marking imported time billable.');
      let time;
      if(from||to){
        if(r('date')||r('durationHours'))throw Error('Provide either interval timestamps or date and decimal duration, not both.');
        const startMs=timestamp(need(from,'Start')),endMs=timestamp(need(to,'End'));
        if(endMs<=startMs)throw Error('End must be after start.');
        time={startMs,endMs,durationMs:endMs-startMs,intervals:[{startMs,endMs}]};
      }else time={date:day(need(r('date'),'Work date')),durationMs:hours(need(r('durationHours'),'Duration'),delimiter)};
      return {...time,projectId,activity:r('activity'),billable,
        rateCents:cents(r('rate'),'Rate',delimiter),costRateCents:cents(r('costRate'),'Cost rate',delimiter),
        roundedMs:time.durationMs,notes:r('notes'),reviewRequired:false};
    }
    case 'rates': {
      const scope=r('scope').toLowerCase(),target=r('target');
      if(!['workspace','client','project','activity'].includes(scope))throw Error('Rate scope must be workspace, client, project or activity.');
      if(scope==='workspace'&&target)throw Error('Workspace rates do not use a target.');
      const scopeId=scope==='workspace'?'':lookup[scope](target,'Rate target'),effectiveFrom=day(need(r('effectiveFrom'),'Effective date'));
      const rateCents=cents(r('rate'),'Rate',delimiter),costRateCents=cents(r('costRate'),'Cost rate',delimiter);
      if(rateCents===null&&costRateCents===null)throw Error('Set a price or a cost rate.');
      return {scope,scopeId,effectiveFrom,rateCents,costRateCents};
    }
    case 'expenses':
      return {date:day(need(r('date'),'Expense date')),projectId:project(r('project')),
        cents:cents(need(r('amount'),'Amount'),'Amount',delimiter),description:need(r('description'),'Expense description'),
        category:r('category'),reimbursable:flag(r('reimbursable'))};
    default:throw Error('Unsupported CSV type.');
  }
}
function identity(x,kind){
  if(kind==='clients')return normalized(x.name);
  if(kind==='projects')return JSON.stringify([x.clientId,normalized(x.name)]);
  if(kind==='activities')return JSON.stringify([x.projectId??null,normalized(x.name)]);
  if(kind==='entries')return Number.isSafeInteger(x.startMs)?JSON.stringify([x.startMs,x.endMs]):
    JSON.stringify([x.date??x.localDate,x.durationMs,x.projectId??null,normalized(x.activity??'')]);
  if(kind==='rates')return JSON.stringify([x.scope,x.scopeId??'',x.effectiveFrom]);
  if(kind==='expenses')return JSON.stringify([x.projectId,x.date,x.cents,normalized(x.description)]);
  throw Error('Unsupported CSV type.');
}
function equivalent(a,b,k){
  const keys={clients:['email'],projects:['pricing','contractCents'],activities:['rateCents','costRateCents'],rates:['rateCents','costRateCents'],
    entries:['projectId','activity','billable','rateCents','costRateCents','durationMs','roundedMs','notes'],
    expenses:['category','reimbursable']}[k];
  return keys.every(key=>(a[key]??null)===(b[key]??null)||
    (['activity','notes','email','category'].includes(key)&&!a[key]&&!b[key]));
}
function intervals(rows,workspace){
  const items=[];
  for(const [source,fresh] of [[workspace.entries,false],[rows,true]])for(const item of source){
    const {startMs,endMs}=item;
    if(!Number.isSafeInteger(startMs)||!Number.isSafeInteger(endMs)||endMs<=startMs)continue;
    for(const s of Array.isArray(item.intervals)?item.intervals:[item]){
      if(Number.isSafeInteger(s.startMs)&&Number.isSafeInteger(s.endMs)&&s.endMs>s.startMs)
        items.push({start:s.startMs,end:s.endMs,fresh});
    }
  }
  items.sort((a,b)=>a.start-b.start);
  let previousExisting=-Infinity,previousNew=-Infinity;
  for(const x of items){
    if(x.fresh&&(x.start<previousExisting||x.start<previousNew)||!x.fresh&&x.start<previousNew)
      throw Error('Imported time overlaps another interval. Review the dates in the source file or existing entries before importing.');
    if(x.fresh)previousNew=Math.max(previousNew,x.end);
    else previousExisting=Math.max(previousExisting,x.end);
  }
}
function buildPlan(text,{kind,mapping,delimiter,clockify}={},workspace){
  if(!Object.hasOwn(IMPORT_FIELDS,kind)||!workspace?.settings||!Array.isArray(workspace[kind]))
    throw Error('Select a valid import type.');
  const grid=parseCsv(text,{delimiter});
  if(clockify&&kind!=='entries')throw Error('Clockify preset only imports time entries.');
  const adapt=clockify?clockifyAdapter(grid.headers,clockify,workspace.settings.currency):null;
  const byName=new Map();
  grid.headers.forEach((h,i)=>{const match=filenameSpace(h);byName.set(match,byName.has(match)?-1:i);});
  const bound=adapt?[]:IMPORT_FIELDS[kind].map(field=>{
    const label=mapping&&Object.hasOwn(mapping,field.key)?mapping[field.key]:undefined;
    const column=label===undefined?byName.get(filenameSpace(field.key)):label==null||label===''?undefined:grid.headers.indexOf(label);
    if(column===-1||field.required&&column===undefined)throw Error('Map the '+field.key+' column.');
    return [field.key,column];
  });
  const used=bound.filter(x=>x[1]!==undefined).map(x=>x[1]);
  if(new Set(used).size!==used.length)throw Error('Map each source column to only one destination field.');
  const merged=new Map(workspace[kind].map(x=>[identity(x,kind),x])), rows=[],rowLines=[],issues=[],results=[];
  let duplicates=0, issueCount=0;
  const lookup=refs(workspace);
  for(const {values,line} of grid.rows){
    try {
      const x=canonical(adapt?adapt(values):Object.fromEntries(bound.map(([key,index])=>[key,values[index]])),kind,workspace,grid.delimiter,lookup);
      const key=identity(x,kind),old=merged.get(key);
      if(old){
        if(!equivalent(old,x,kind))throw Error('A matching record has different values. Nothing will be overwritten.');
        duplicates++;results.push({line,status:'duplicate',message:'Exact duplicate; no changes.'});continue;
      }
      merged.set(key,x);rows.push(x);rowLines.push(line);results.push({line,status:'valid',message:''});
    } catch(e){
      issueCount++;results.push({line,status:'invalid',message:e.message});if(issues.length<25)issues.push({line,message:e.message});
    }
  }
  if(kind==='entries')try{intervals(rows,workspace);}catch(e){issueCount++;issues.push({line:null,message:e.message});}
  const batchBlocked=issues.length>0;
  const disposition=results.map(r=>r.status==='valid'?{...r,status:batchBlocked?'blocked':'ready',message:batchBlocked?'Not imported: batch validation failed.':'Ready for confirmation; not yet saved.'}:r);
  return {kind,count:rows.length,duplicates,issueCount,issues,batchBlocked,disposition,headers:grid.headers,rows:rows.slice(0,25),rowLines:rowLines.slice(0,25),source:text,
    options:{kind,mapping:mapping==null?undefined:{...mapping},delimiter,clockify:clockify?{...clockify}:undefined},_records:rows};
}
export function previewImport(text,options,workspace){
  const {_records,...plan}=buildPlan(text,options,workspace);
  return plan;
}
export function exportImportReview(plan){
  if(!Array.isArray(plan?.disposition))throw Error('Preview a valid CSV before exporting a review.');
  return toCsv(['Source line','Status','Reason'],[
    ...plan.disposition.map(r=>[r.line,r.status,r.message]),
    ...plan.issues.filter(r=>r.line===null).map(r=>['','batch blocked',r.message])
  ]);
}
export function applyImport(plan,workspace){
  // Recompute against the latest workspace, not the displayed or caller-supplied rows.
  const current=buildPlan(plan?.source,plan?.options,workspace);
  if(current.issues.length)throw Error(current.issues[0].message+' No records were imported.');
  if(current.count!==plan.count||current.duplicates!==plan.duplicates)throw Error('Workspace changed. Preview the import again.');
  if(!current.count)return structuredClone(workspace);
  const copy=structuredClone(workspace);
  for(const row of current._records)copy[current.kind].push({id:globalThis.crypto.randomUUID(),...row});
  if(Array.isArray(copy.audit))copy.audit.push({type:'csv-import',kind:current.kind,count:current.count,at:new Date().toISOString()});
  return validateWorkspace(copy);
}
const asMoney=v=>v==null?'':(BigInt(v)/100n).toString()+'.'+(BigInt(v)%100n).toString().padStart(2,'0');
const iso=v=>v==null?'':new Date(v).toISOString();
export function exportImportCsv(kind,workspace){
  if(!Object.hasOwn(IMPORT_FIELDS,kind))throw Error('Unsupported CSV type.');
  const headers=IMPORT_FIELDS[kind].map(v=>v.key), currency=workspace.settings.currency;
  const clients=new Map(workspace.clients.map(x=>[x.id,x.name]));
  const projects=new Map(workspace.projects.map(x=>[x.id,clients.has(x.clientId)?clients.get(x.clientId)+' :: '+x.name:x.name]));
  const activities=new Map(workspace.activities.map(x=>[x.id,x.name]));
  const rows=workspace[kind].map(x=>{
    let row;
    if(kind==='clients')row=x;
    else if(kind==='projects')row={...x,client:clients.get(x.clientId)??x.clientId,contract:asMoney(x.contractCents),currency};
    else if(kind==='activities')row={...x,project:projects.get(x.projectId)??x.projectId,rate:asMoney(x.rateCents),costRate:asMoney(x.costRateCents),currency};
    else if(kind==='rates')row={...x,target:({client:clients,project:projects,activity:activities})[x.scope]?.get(x.scopeId)??x.scopeId,rate:asMoney(x.rateCents),costRate:asMoney(x.costRateCents),currency};
    else if(kind==='entries'){
      const stamped=Number.isSafeInteger(x.startMs)&&Number.isSafeInteger(x.endMs);
      if(x.reviewRequired||stamped&&x.endMs-x.startMs!==x.durationMs||
        !stamped&&(!((x.date??x.localDate))||x.durationMs%360!==0)||x.roundedMs!=null&&x.roundedMs!==x.durationMs)
        throw Error('Some entries have paused intervals, separate rounding, a duration unsupported by the decimal-hour CSV format, or unresolved times. A full backup preserves them; export a reporting CSV instead.');
      row={...x,date:stamped?'':x.date??x.localDate,durationHours:stamped?'':(x.durationMs/3600000).toFixed(4),
        startAt:stamped?iso(x.startMs):'',endAt:stamped?iso(x.endMs):'',project:projects.get(x.projectId)??x.projectId,
        rate:asMoney(x.rateCents),costRate:asMoney(x.costRateCents),currency};
    } else row={...x,project:projects.get(x.projectId)??x.projectId,amount:asMoney(x.cents),currency};
    return headers.map(key=>row[key]);
  });
  return toCsv(headers,rows);
}

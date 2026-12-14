import {reduce as financeReduce, inventory, jobMetrics, receivables} from './finance.mjs'
import {reduce as workReduce} from './work.mjs'
import {maintenanceSummary} from './schedule.mjs'

import {normalizeInspectionFields,inspectAnswers,inspectionVisibleFields} from './inspections-020.mjs'
const own = (obj,key) => Object.hasOwn(obj,key)
function clean(value, limit = 160, optional = false) {
  if (optional && (value == null || value === '')) return ''
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) throw new Error('Invalid text.')
  return value.trim()
}
function audit(state,ctx,type,entityId,note) { state.history.push({id:ctx.id(),at:ctx.now(),type,entityId,note}) }
export function reduce(state,{type,data={}},ctx) {
  if(type==='csv.import'){
    const staged=stageImport(state,data.csv,data,ctx)
    if(!staged.preview.canImport)throw new Error(staged.preview.errors[0]?.message||'No valid CSV rows to import.')
    state[staged.table]=staged.draft[staged.table]
    state.history=staged.draft.history
    return true
  }
  if (type==='template.add' || type==='template.revise') {
    const previous = type==='template.revise' ? state.templates.find(t=>t.id===data.id) : null
    if (type==='template.revise' && (!previous || state.templates.some(t=>t.familyId===previous.familyId && t.version>previous.version))) throw new Error('Revise the current inspection template version.')
    const name = clean(data.name??previous?.name)
    const fields = normalizeInspectionFields(data.fields)
    const id = ctx.id()
    state.templates.push({id,familyId:previous?.familyId??id,version:(previous?.version??0)+1,name,fields,createdAt:ctx.now()})
    audit(state,ctx,type,id,`Inspection template saved: ${name}`)
    return true
  }
  if (type==='inspection.add') {
    const template=state.templates.find(t=>t.id===data.templateId)
    const job=state.jobs.find(j=>j.id===data.jobId)
    if (!template || !job || ['draft','cancelled'].includes(job.status)) throw new Error('Select an inspection template and eligible work order.')
    if (!data.values || typeof data.values!=='object'||Array.isArray(data.values) ||
        Object.keys(data.values).some(k=>!template.fields.some(f=>f.key===k))) throw new Error('Invalid inspection fields.')
    if (data.customerFacing!=null && typeof data.customerFacing!=='boolean') throw new Error('Invalid report visibility.')
    const fields = structuredClone(template.fields)
    const values = inspectAnswers(fields,data.values,state.attachments,job.id)
    const id=ctx.id()
    state.inspections.push({id,templateId:template.id,templateName:template.name,templateVersion:template.version,
      jobId:job.id,customerId:job.customerId,locationId:job.locationId,templateFields:fields,values,
      customerFacing:data.customerFacing===true,completedAt:ctx.now()})
    audit(state,ctx,type,id,'Inspection completed')
    return true
  }
  return false
}

export function parseCsv(source) {
  if (typeof source!=='string' || source.length>5*1024*1024) throw new Error('CSV must be text, at most 5 MiB of characters.')
  const input=source.replace(/^\uFEFF/,'')
  const records=[]
  let row=[], field='', line=1, rowLine=1, mode='start'
  const append=()=>{if(row.length>=100) throw new Error('CSV has more than 100 columns.');row.push(field);field='';mode='start'}
  const finish=()=>{append();if(row.some(v=>v!==''))records.push({line:rowLine,cells:row});if(records.length>10001)throw new Error('CSV has more than 10,000 rows.');row=[]}
  for(let i=0;i<input.length;i++){
    const c=input[i]
    if(mode==='quoted'){
      if(c==='"'){
        if(input[i+1]==='"'){field+='"';i++}
        else mode='after'
      } else {field+=c; if(c==='\n'||(c==='\r'&&input[i+1]!=='\n'))line++}
    }else if(c===',') append()
    else if(c==='\n'||c==='\r'){finish();if(c==='\r'&&input[i+1]==='\n')i++;line++;rowLine=line}
    else if(c==='"'&&mode==='start')mode='quoted'
    else if(c==='"'||mode==='after')throw new Error(`Invalid quoting on line ${line}.`)
    else{field+=c;mode='plain'}
  }
  if(mode==='quoted') throw new Error(`Unterminated quoted field on line ${rowLine}.`)
  if(field||row.length||mode!=='start') finish()
  return records
}
function cell(v) {
  let s=v==null?'':String(v)
  if (typeof v!=='number' && /^[\s\u0000-\u001f\u007f\ufeff]*[=+\-@]|^[\t\r\n]/.test(s)) s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
export function encodeCsv(rows) { return rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n' }
export function csvExport(data) { return encodeCsv([data.columns.map(x=>x.label),...data.rows.map(r=>data.columns.map(x=>r[x.key]))]) }

const manifest={
  'daily-dispatch':['Daily Dispatch Schedule','internal'],
  'weekly-schedule':['Weekly Schedule','internal'],
  'open-work-orders':['Open Work Orders','internal'],
  'completed-work-orders':['Completed Work Orders','internal'],
  'customer-history':['Customer Service History','customer'],
  'asset-history':['Asset Maintenance History','customer'],
  'upcoming-maintenance':['Upcoming Maintenance','internal'],
  'inspection-results':['Inspection Results','customer'],
  'inventory-balances':['Inventory Balances','internal'],
  'catalog':['Service and Material Catalog','internal'],
  'inventory-movements':['Inventory Movements','internal'],
  'job-costing':['Job Costing','internal'],
  'profitability':['Profitability','internal'],
  'receivables':['Outstanding Receivables','internal'],
  'unbilled':['Unbilled Work','internal'],
  'team-workload':['Team Workload','internal'],
  'expenses':['Expense Summary','internal'],
  'internal-inspections':['Internal Inspections','internal']
}
export const reportKeys=Object.freeze(Object.fromEntries(Object.entries(manifest).map(([k,[title]])=>[k,title])))
export const reportAudiences=Object.freeze(Object.fromEntries(Object.entries(manifest).map(([k,[,audience]])=>[k,audience])))
const col=(key,label,kind)=>({key,label,...(kind?{kind}:{})})
const money=(key,label)=>col(key,label,'cents')
const cJob=col('job','Work order')
const cClient=col('customer','Customer')
const cStatus=col('status','Status')
const cDay=col('date','Date')
const by=(arr,id)=>arr.find(x=>x.id===id)
const name=(arr,id)=>by(arr,id)?.name??''
function validDate(d) {
  return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&
    Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d
}
function dayOffset(d,n){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function dateOf(v,formatter) {
  if(!v)return ''
  if(validDate(v))return v
  if(!Number.isFinite(Date.parse(v)))return ''
  const p=Object.fromEntries(formatter.formatToParts(new Date(v)).map(x=>[x.type,x.value]))
  return `${p.year}-${p.month}-${p.day}`
}
function displayAnswer(f,value) {
  if(value==null)return ''
  if(f.type==='photos')return `${value.length} photo(s)`
  if(f.type==='yes_no')return value?'Yes':'No'
  return value
}

export function report(state,key,filters={}) {
  const meta=own(manifest,key)?manifest[key]:null
  if(!meta)throw new Error('Unknown report.')
  const [title,audience]=meta
  const formatter=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:state.settings?.zone??'UTC'})
  const d=v=>dateOf(v,formatter)
  const now=filters.now??new Date().toISOString()
  const today=d(now)
  if(!today)throw new Error('Invalid report reference time.')
  let from=filters.from??'',to=filters.to??''
  if(from&&!validDate(from)||to&&!validDate(to)||from&&to&&from>to)throw new Error('Invalid report date range.')
  if(key==='daily-dispatch'){from=from||to||today;to=from}
  if(key==='weekly-schedule'&&to&&!from)from=dayOffset(to,-6)
  if(key==='weekly-schedule'&&!to){
    if(!from){const weekday=new Date(today+'T12:00:00Z').getUTCDay();from=dayOffset(today,-((weekday+6)%7))}
    to=dayOffset(from,6)
  }
  const {customerId='',locationId='',jobId='',assetId='',teamId='',status=''}=filters
  if(audience==='customer'&&(!customerId||!by(state.customers,customerId)))throw new Error('Select a customer before generating an external report.')
  const dates=date=>{const day=d(date);return (!from&&!to)||Boolean(day&&(!from||day>=from)&&(!to||day<=to))}
  const scoped=j=>j&&(!customerId||j.customerId===customerId)&&(!locationId||j.locationId===locationId)&&(!jobId||j.id===jobId)&&(!assetId||j.assetId===assetId)&&(!status||j.status===status)
  const seeds=state.jobs.filter(scoped)
  const jobIDs=new Set(seeds.map(x=>x.id))
  const jobMap=new Map(seeds.map(x=>[x.id,x]))
  const customerNames=new Map(state.customers.map(x=>[x.id,x.name]))
  const customer=j=>customerNames.get(j?.customerId)||''
  const happened=j=>j.completedAt||j.startedAt||j.createdAt
  const isComplete=j=>['completed','billed'].includes(j.status)
  const visits=()=>state.visits.filter(v=>jobIDs.has(v.jobId)&&(!teamId||v.teamId===teamId)&&v.status!=='cancelled'&&dates(v.start))
  let columns=[],rows=[]
  if(['daily-dispatch','weekly-schedule'].includes(key)){
    columns=[cDay,col('start','Start (UTC)'),col('end','End (UTC)'),cJob,cClient,col('team','Professional'),cStatus]
    rows=visits().slice().sort((a,b)=>a.start.localeCompare(b.start)).map(v=>({date:d(v.start),start:v.start,end:v.end,
      job:jobMap.get(v.jobId)?.title??'',customer:customer(jobMap.get(v.jobId)),team:name(state.team,v.teamId)||'Unassigned',status:v.status||''}))
  } else if(key==='team-workload'){
    columns=[col('team','Professional'),col('appointments','Appointments'),col('minutes','Scheduled minutes')]
    const workload=new Map()
    for(const v of visits()){
      const r=workload.get(v.teamId)||{team:name(state.team,v.teamId)||'Unassigned',appointments:0,minutes:0}
      r.appointments++;r.minutes+=Math.max(0,Math.round((Date.parse(v.end)-Date.parse(v.start))/60000));workload.set(v.teamId,r)
    }
    rows=[...workload.values()]
  } else if(['open-work-orders','completed-work-orders','customer-history','asset-history'].includes(key)){
    columns=[cDay,cJob,cClient,cStatus,...(key==='asset-history'?[col('asset','Asset')]:[])]
    const assets=new Map(state.assets.map(x=>[x.id,x.name]))
    rows=seeds.filter(j=>dates(happened(j))&&(key==='open-work-orders'?!isComplete(j)&&j.status!=='cancelled':isComplete(j)) &&
      (key!=='asset-history'||j.assetId)).map(j=>({date:d(happened(j)),job:j.title,customer:customer(j),status:j.status,...(key==='asset-history'?{asset:assets.get(j.assetId)??''}:{})}))
  } else if(key==='inspection-results'||key==='internal-inspections'){
    columns=[cDay,cJob,col('template','Inspection'),col('version','Version'),col('field','Field'),col('answer','Answer')]
    rows=state.inspections.filter(i=>jobIDs.has(i.jobId)&&dates(i.completedAt)&&(audience==='internal'||i.customerFacing===true)).flatMap(i=>inspectionVisibleFields(i.templateFields,i.values,audience).map(f=>({
      date:d(i.completedAt),job:jobMap.get(i.jobId)?.title??'',template:i.templateName,version:i.templateVersion,field:f.label,answer:displayAnswer(f,i.values[f.key])})))
  } else if(key==='upcoming-maintenance'){
    columns=[cDay,col('plan','Plan'),col('asset','Asset'),cClient,cStatus]
    rows=maintenanceSummary(state,today).map(p=>[p,by(state.assets,p.assetId)]).filter(([p,a])=>a&&(!customerId||a.customerId===customerId)&&(!locationId||a.locationId===locationId)&&(!assetId||a.id===assetId)&&
      !['cancelled','paused'].includes(p.status)&&dates(p.nextDate||p.nextDue||p.startDate)).map(([p,a])=>({date:d(p.nextDate||p.nextDue||p.startDate),plan:p.title,asset:a.name,customer:customer(a),status:p.status||'active'}))
  } else {
    return financeReport(state,key,{title,audience,from,to,customerId,locationId,jobId,assetId,teamId,status,...(filters.groupBy?{groupBy:filters.groupBy}:{})},seeds,jobMap,customer,d,dates)
  }
  return {title,audience,columns,rows,parameters:{from,to,customerId,locationId,jobId,assetId,teamId,status}}
}

function financeReport(state,key,config,seeds,jobMap,customer,d,dates) {
  const {title,audience,...parameters}=config
  const group=(rows,mapIndex)=>{
    const map=new Map()
    for(const row of rows){const key=mapIndex(row);if(!map.has(key))map.set(key,[]);map.get(key).push(row)}
    return map
  }
  let columns=[],rows=[]
  const lookup=new Map(state.catalog.map(x=>[x.id,x]))
  if(key==='catalog'){
    columns=[col('name','Name'),col('kind','Kind'),col('sku','SKU'),col('unit','Unit'),money('costCents','Cost (cents)'),
      money('priceCents','Price (cents)'),col('minimum','Minimum'),col('estimatedMinutes','Estimated minutes'),col('category','Category'),col('archived','Archived')]
    rows=state.catalog.map(c=>({...c,archived:c.archived?'Yes':'No'}))
  }else if(key==='inventory-balances'){
    columns=[col('name','Material'),col('sku','SKU'),col('storage','Storage'),col('quantity','On hand'),col('minimum','Minimum'),
      col('lowStock','Stock status'),money('currentStandardValueCents','Current standard value')]
    rows=inventory(state).map(r=>({...r,lowStock:r.lowStock?'Low stock':'—'}))
  }else if(key==='inventory-movements'){
    columns=[cDay,col('name','Material'),col('kind','Movement'),cJob,col('storage','Storage'),col('quantity','Quantity change'),
      money('unitCostCents','Unit cost'),money('costCents','Movement cost')]
    rows=state.movements.filter(m=>dates(m.at)&&(m.jobId?jobMap.has(m.jobId):!parameters.customerId&&!parameters.locationId&&!parameters.jobId&&!parameters.assetId&&!parameters.status))
      .map(m=>({date:d(m.at),name:lookup.get(m.catalogId)?.name||'',kind:m.kind,job:jobMap.get(m.jobId)?.title||'',storage:m.storage,
        quantity:m.quantity,unitCostCents:m.unitCostCents,costCents:m.costCents}))
  }else if(key==='receivables'){
    columns=[col('reference','Billing reference'),cJob,cClient,col('dueDate','Due date'),money('billedCents','Net billed'),
      money('receivedCents','Net received'),money('balanceCents','Balance')]
    const credits=group(state.invoices.filter(i=>i.kind==='credit'),i=>i.sourceId)
    const payments=group(state.receipts,r=>r.invoiceId)
    rows=state.invoices.filter(i=>i.kind==='invoice'&&jobMap.has(i.jobId)&&dates(i.at)).flatMap(i=>
      receivables({...state,invoices:[i,...(credits.get(i.id)||[])],receipts:payments.get(i.id)||[]})
        .filter(r=>r.balanceCents>0).map(r=>({...r,job:jobMap.get(i.jobId)?.title??'',customer:customer(i)})))
  }else if(key==='expenses'){
    columns=[cDay,cJob,cClient,col('kind','Cost entry'),col('reference','Reference'),money('amountCents','Amount')]
    rows=state.costs.filter(c=>jobMap.has(c.jobId)&&dates(c.at)&&c.kind!=='completeness').map(c=>({
      date:d(c.at),job:jobMap.get(c.jobId)?.title??'',customer:customer(jobMap.get(c.jobId)),kind:c.kind,
      reference:c.reference,amountCents:c.amountCents}))
  }else {
    const ledgers=Object.fromEntries(['costs','movements','invoices','receipts'].map(table=>[table,group(state[table],r=>r.jobId)]))
    const metrics=seeds.filter(j=>dates(j.completedAt||j.startedAt||j.createdAt)).map(j=>{
      const slice={...state,jobs:[j],...Object.fromEntries(Object.entries(ledgers).map(([table,groups])=>[table,groups.get(j.id)||[]]))}
      return {...jobMetrics(slice,j.id),job:j.title,customer:customer(j),date:d(j.completedAt||j.startedAt||j.createdAt)}
    })
    if(key==='job-costing'){
      columns=[cJob,cClient,money('estimatedCostCents','Estimated cost'),money('knownCostCents','Known direct cost'),
        money('actualCostCents','Actual cost (if complete)'),money('costVarianceCents','Actual vs. estimated cost')]
      rows=metrics
    }else if(key==='profitability'){
      columns=[cJob,cClient,money('revenueCents','Service revenue'),money('actualCostCents','Actual cost (if complete)'),
        money('grossResultCents','Gross result'),col('grossMarginPercent','Gross margin %','percent')]
      rows=metrics.filter(r=>r.revenueCents!==null||['completed','billed'].includes(jobMap.get(r.jobId)?.status))
      if(parameters.groupBy && parameters.groupBy!=='job'){
        const labels={customer:'Customer',category:'Service category',location:'Service location',month:'Completion month'}
        if(!own(labels,parameters.groupBy))throw new Error('Unsupported profitability grouping.')
        const locations=new Map(state.locations.map(x=>[x.id,x.name]))
        const keys={
          customer:r=>[r.customerId,r.customer||'Unknown customer'],
          category:r=>[r.category||'',r.category||'Uncategorized'],
          location:r=>[r.locationId,locations.get(r.locationId)||'Unknown location'],
          month:r=>[r.date.slice(0,7),r.date.slice(0,7)||'Unknown month']
        }
        const grouped=group(rows,r=>keys[parameters.groupBy](r)[0])
        const total=(items,key)=>{
          if(items.some(r=>r[key]==null))return null
          const n=items.reduce((a,r)=>a+BigInt(r[key]),0n)
          if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(Number.MIN_SAFE_INTEGER))throw new Error('Report exceeds safe monetary bounds.')
          return Number(n)
        }
        columns=[col('label',labels[parameters.groupBy]),col('jobs','Jobs'),...columns.slice(2)]
        rows=[...grouped.values()].map(items=>{
          const revenueCents=total(items,'revenueCents'),grossResultCents=total(items,'grossResultCents')
          const margin=()=>{
            if(revenueCents==null||revenueCents<=0||grossResultCents==null)return null
            const scaled=BigInt(Math.abs(grossResultCents))*1_000_000n, den=BigInt(revenueCents)
            return Math.sign(grossResultCents)*Number((scaled*2n+den)/(den*2n))/10_000
          }
          return {label:keys[parameters.groupBy](items[0])[1],jobs:items.length,revenueCents,
            actualCostCents:total(items,'actualCostCents'),grossResultCents,grossMarginPercent:margin()}
        })
      }
    }else if(key==='unbilled'){
      columns=[cJob,cClient,money('revenueCents','Completed service value'),money('billedCents','Net billed'),
        money('unbilledCents','Not yet billed'),col('billingStatus','Billing status')]
      rows=metrics.filter(r=>r.unbilledCents>0)
    }
  }
  // Do not expose raw row fields not explicitly selected by columns, even in internal reports.
  rows=rows.map(r=>Object.fromEntries(columns.map(c=>[c.key,r[c.key]??null])))
  return {title,audience,columns,rows,parameters}
}

const importSpec={
  catalog:{table:'catalog',command:'catalog.add',reducer:financeReduce,required:['kind','name'],
    fields:['name','kind','sku','unit','costCents','priceCents','currency','estimatedMinutes','minimum','category']},
  customers:{table:'customers',command:'customer.add',reducer:workReduce,required:['name'],
    fields:['name','kind','billingAddress','contactName','email','phone','role']}
}
export const csvImportFields=Object.freeze(Object.fromEntries(Object.entries(importSpec).map(([key,value])=>[key,Object.freeze([...value.fields])])))
const toKey=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
const asInt=(v,k)=>{
  if(v==='')return undefined
  if(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v)))throw new Error(`${k} must be a nonnegative whole number (currency columns use minor units).`)
  return Number(v)
}
function mappedRow(spec,map,cells,currency='USD') {
  const read=key=>own(map,key)?cells[map[key]].trim():''
  const name=read('name')
  if(!name)throw new Error('Name is required.')
  if(spec.table==='catalog'){
    const out={name,kind:read('kind').toLowerCase(),sku:read('sku'),unit:read('unit'),category:read('category')}
    for(const k of ['costCents','priceCents','estimatedMinutes','minimum']) {
      const n=asInt(read(k),k)
      if(n!==undefined)out[k]=n
    }
    const explicit=read('currency');
    if((explicit&&explicit!==currency)||(!explicit&&currency!=='USD'&&('costCents' in out||'priceCents' in out)))
      throw new Error('Catalog currency must match '+currency+'; a matching currency column is required for non-USD money.');
    return out
  }
  const person={name:read('contactName'),email:read('email'),phone:read('phone'),role:read('role')}
  if(!person.name&&[person.email,person.phone,person.role].some(Boolean))throw new Error('Contact name is required when including contact details.')
  return {name,kind:read('kind').toLowerCase()||'residential',billingAddress:read('billingAddress'),contacts:person.name?[person]:[]}
}
function stageImport(state,csv,{entity,map}={},suppliedCtx) {
  const preview={headers:[],rows:[],errors:[],map:{},canImport:false}
  const fail=(line,message)=>preview.errors.push({line,message})
  const spec=own(importSpec,entity)?importSpec[entity]:null
  if(!spec){fail(0,'Select customers or catalog to import.');return {preview}}
  let records
  try{records=parseCsv(csv)}catch(e){fail(0,e.message);return {preview}}
  if(records.length<2){fail(0,'CSV must contain a header and at least one data row.');return {preview}}
  const [header,...body]=records
  const headers=preview.headers=header.cells.map(s=>s.trim())
  if(headers.some(s=>!s)||new Set(headers.map(toKey)).size!==headers.length){fail(header.line,'CSV headers must be nonempty and unique.');return {preview}}
  if(map!=null&&(typeof map!=='object'||Array.isArray(map))){fail(header.line,'Invalid column mapping.');return {preview}}
  if(map==null)map=Object.fromEntries(spec.fields.flatMap(k=>{
    const codedMinor=entity==='catalog'&&k.endsWith('Cents')?toKey(k.slice(0,-5)+(state.settings?.currency??'USD')+' minor units'):null;
    const idx=headers.findIndex(h=>toKey(h)===toKey(k)||toKey(h)===codedMinor)
    return idx<0?[]:[[k,idx]]
  }))
  const resolved={}
  for(const [k,v] of Object.entries(map)){
    const index=typeof v==='number'?v:headers.indexOf(v)
    if(!spec.fields.includes(k)||!Number.isInteger(index)||index<0||index>=headers.length){
      fail(header.line,'Invalid column mapping.');return {preview}
    }
    resolved[k]=index
  }
  preview.map=resolved
  if(spec.required.some(k=>!own(resolved,k))||new Set(Object.values(resolved)).size!==Object.keys(resolved).length){
    fail(header.line,'Map all required fields and map each source column only once.');return {preview}
  }
  const draft={...state,[spec.table]:[...state[spec.table]],history:[...state.history]}
  let sequence=0
  const usedIds=new Set([...draft[spec.table],...draft.history].map(x=>x.id))
  const ctx=suppliedCtx??{id:()=>{let id;do{id='csv-preview-'+sequence++}while(usedIds.has(id));usedIds.add(id);return id},now:()=>''}
  const catalogIds=new Set(entity==='catalog'?state.catalog.map(c=>c.sku?'sku:'+c.sku.toLowerCase():
    'name:'+String(c.kind).toLowerCase()+'|'+String(c.name).trim().toLowerCase()):[])
  for(const r of body){
    try{
      if(r.cells.length!==headers.length)throw new Error('Column count differs from header.')
      const values=mappedRow(spec,resolved,r.cells,state.settings?.currency??'USD')
      const identity=values.sku?'sku:'+values.sku.toLowerCase():'name:'+values.kind+'|'+values.name.toLowerCase()
      if(entity==='catalog'&&catalogIds.has(identity))throw new Error('Catalog item matches an existing SKU or an unnumbered item of the same kind and name.')
      spec.reducer(draft,{type:spec.command,data:values},ctx)
      if(entity==='catalog')catalogIds.add(identity)
      preview.rows.push({line:r.line,values})
    }catch(e){fail(r.line,e.message)}
  }
  preview.canImport=preview.rows.length>0&&!preview.errors.length
  return {preview,draft,table:spec.table}
}
export function previewImport(state,csv,options) { return stageImport(state,csv,options).preview }

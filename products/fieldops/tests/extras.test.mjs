import test from 'node:test'
import assert from 'node:assert/strict'
import {reduce,parseCsv,previewImport,report,csvExport,encodeCsv,reportKeys,reportAudiences} from '../src/domain/extras.mjs'
import {reduce as fin} from '../src/domain/finance.mjs'

function fixture({jobs=true}={}) {
  let n=0
  const state={settings:{zone:'America/New_York',currency:'USD'},
    customers:[{id:'a',name:'Customer Alpha',contacts:[],billingAddress:'A place'},{id:'b',name:'Customer Beta',contacts:[]}],
    jobs:jobs?[{id:'ja',customerId:'a',locationId:'la',assetId:'aa',title:'Boiler Service',status:'completed',amountCents:120000,
      estimatedCostCents:49000,createdAt:'2026-12-12T03:00:00Z',completedAt:'2026-12-12T04:30:00Z'},
    {id:'jb',customerId:'b',locationId:'lb',assetId:'ab',title:'Other Work',status:'completed',amountCents:100,
      estimatedCostCents:45,createdAt:'2026-12-12T03:00:00Z',completedAt:'2026-12-12T04:30:00Z'}]:[],
    locations:[],team:[],visits:[],requests:[],estimates:[],assets:[],plans:[],templates:[],inspections:[],catalog:[],
    movements:[],costs:[],receipts:[],invoices:[],attachments:[],history:[]}
  const ctx={id:()=>`new-${++n}`,now:()=>'2026-12-12T04:30:00.000Z'}
  return {s:state,ctx,apply:(type,data)=>reduce(state,{type,data},ctx),finance:(type,data)=>fin(state,{type,data},ctx)}
}
test('a revised inspection preserves old template version, answer types and immutable historical field label',()=>{
  const {s,apply}=fixture()
  const fields=[{key:'temp',label:'Reading',type:'number',required:true},{key:'confirmed',label:'Confirmed',type:'yes_no',required:true},
    {key:'notes',label:'Notes',type:'notes'}]
  apply('template.add',{name:'Visit checklist',fields})
  const t=s.templates[0].id
  apply('inspection.add',{templateId:t,jobId:'ja',values:{temp:0,confirmed:false}})
  apply('template.revise',{id:t,fields:[{key:'temp',label:'Temperature (F)',type:'number',required:true}]})
  assert.throws(()=>apply('template.revise',{id:t,fields}),/current/)
  assert.equal(s.inspections[0].templateFields[0].label,'Reading')
  assert.deepEqual(s.inspections[0].values,{temp:0,confirmed:false,notes:null})
  assert.equal(s.templates[1].version,2)
  assert.equal(s.templates[1].familyId,t)
  assert.equal(s.history.length,3)
})
test('bad, missing, extraneous, cancelled, and cross-job inspection data is rejected',()=>{
  const {s,apply}=fixture()
  const fields=[{key:'images',label:'Photos',type:'photos',required:true},{key:'pass',label:'Tests',type:'pass_fail',required:true},
    {key:'reading',label:'Reading',type:'number',required:true}]
  apply('template.add',{name:'Checklist',fields})
  const templateId=s.templates[0].id
  s.attachments=[{id:'x',entityType:'jobs',entityId:'ja',mime:'image/png'},{id:'y',jobId:'jb',mime:'image/jpeg'},{id:'z',jobId:'ja',mime:'text/plain'}]
  for(const values of [{},{images:['y'],pass:'fail',reading:1},{images:['z'],pass:'fail',reading:1},{images:['x'],pass:true,reading:1},
    {images:['x'],pass:'pass',reading:Infinity},{images:['x'],pass:'pass',reading:1,stray:'data'}])
    assert.throws(()=>apply('inspection.add',{templateId,jobId:'ja',values}))
  s.jobs[1].status='cancelled'
  assert.throws(()=>apply('inspection.add',{templateId,jobId:'jb',values:{images:['y'],pass:'fail',reading:1}}),/eligible/)
  assert.equal(s.inspections.length,0)
  apply('inspection.add',{templateId,jobId:'ja',values:{images:['x'],pass:'fail',reading:-3.5}})
  assert.equal(s.inspections.length,1)
  assert.throws(()=>apply('template.add',{name:'Checklist',fields:[{key:'constructor',label:'x',type:'text'}]}),/Invalid/)
})
test('CSV parser handles BOM, embedded line endings, quote escaping, and source-line tracing',()=>{
  assert.deepEqual(parseCsv('\ufeffName,Notes\r\n"a,b","first\r\nsecond ""quoted"""\r\nZ,last'),[
    {line:1,cells:['Name','Notes']},{line:2,cells:['a,b','first\r\nsecond "quoted"']},{line:4,cells:['Z','last']}])
  assert.throws(()=>parseCsv('a\n"b"x'),/line 2/)
  assert.throws(()=>parseCsv('a\n"b'),/line 2/)
  assert.throws(()=>parseCsv('x,'.repeat(100)+'x'),/columns/)
})
test('CSV protection escapes formula strings including leading whitespace, preserving genuine negative numbers',()=>{
  const csv=encodeCsv([['=1+1','  +2','\ttext','\uFEFF-5','@cmd','-10',-10,'a,b','quote"','safe']])
  assert.deepEqual(parseCsv(csv)[0].cells,["'=1+1","'  +2","'\ttext","'\uFEFF-5","'@cmd","'-10",'-10','a,b','quote"','safe'])
})
test('catalog preview maps assisted headers, finds duplicates and never partially imports invalid rows',()=>{
  const {s,apply}=fixture()
  const map={name:'Component',kind:1,sku:2,costCents:3,priceCents:4}
  const header='Component,Type,SKU,Cost,Price\n'
  const good=header+'Gasket,material,00001,123,555\nSite Visit,service,,0,1000'
  const bad=good+'\nSecond,material,00001,1,2\nPump,material,00002,10.55,2000'
  const snapshot=structuredClone(s)
  const failed=previewImport(s,bad,{entity:'catalog',map})
  assert.equal(failed.canImport,false)
  assert.equal(failed.rows.length,2)
  assert.deepEqual(failed.errors.map(e=>e.line),[4,5])
  assert.throws(()=>apply('csv.import',{entity:'catalog',map,csv:bad}),/SKU/)
  assert.deepEqual(s,snapshot)
  apply('csv.import',{entity:'catalog',map,csv:good})
  assert.equal(s.catalog[0].sku,'00001')
  assert.equal(s.catalog[0].costCents,123)
  assert.equal(s.catalog[1].costCents,0)
  assert.throws(()=>apply('csv.import',{entity:'catalog',map,csv:good}),/SKU/)
  assert.equal(s.catalog.length,2)
  assert.equal(s.history.length,2)
})
test('catalog report CSV round-trips explicit cost cents without decimals or coercing leading-zero SKUs',()=>{
  const a=fixture(), b=fixture()
  a.finance('catalog.add',{kind:'material',name:'Sensor',sku:'0012',costCents:105,priceCents:201,minimum:0})
  const exported=csvExport(report(a.s,'catalog'))
  assert.equal(previewImport(b.s,exported,{entity:'catalog'}).canImport,true)
  b.apply('csv.import',{entity:'catalog',csv:exported})
  assert.equal(b.s.catalog[0].sku,'0012')
  assert.equal(b.s.catalog[0].priceCents,201)
})
test('customer preview reuses duplicate and validation rules and accepts explicit optional contact',()=>{
  const {s,apply}=fixture()
  const csv='Name,Billing Address,Contact Name,Email\nKelly,15 East,Mel,mel@example.org\nCustomer Alpha,A place,,'
  const pre=previewImport(s,csv,{entity:'customers'})
  assert.equal(pre.canImport,false)
  assert.match(pre.errors[0].message,/duplicate/)
  assert.throws(()=>apply('csv.import',{entity:'customers',csv}),/duplicate/)
  assert.equal(s.customers.length,2)
  apply('csv.import',{entity:'customers',csv:csv.split('\n').slice(0,2).join('\n')})
  assert.equal(s.customers.at(-1).contacts[0].email,'mel@example.org')
  assert.throws(()=>apply('csv.import',{entity:'customers',csv:'name,email\nMarvin,marv@example.org'}),/Contact name/)
})
test('all cataloged reports return column-aligned DTOs without placeholders on an empty dataset',()=>{
  const {s}=fixture({jobs:false})
  for(const [key,title] of Object.entries(reportKeys)){
    const r=report(s,key,{customerId:'a',now:'2026-12-12T16:00:00Z'})
    assert.equal(r.title,title)
    assert.ok(r.columns.length>0,key)
    assert.deepEqual(r.rows,[],key)
    assert.ok(!/null|undefined|NaN/.test(csvExport(r)))
  }
})
test('external reports require a customer, exclude internal fields and require inspection opt-in',()=>{
  const {s,apply}=fixture()
  apply('template.add',{name:'Inspection',fields:[{key:'finding',label:'Finding',type:'text',required:true}]})
  const templateId=s.templates[0].id
  for(const [jobId,finding,customerFacing] of [['ja','Confidential detail',false],['ja','Reported result',true],['jb','Other client finding',true]])
    apply('inspection.add',{templateId,jobId,values:{finding},customerFacing})
  for(const key of ['customer-history','asset-history','inspection-results']){
    assert.equal(reportAudiences[key],'customer')
    assert.throws(()=>report(s,key),/Select a customer/)
    const payload=JSON.stringify(report(s,key,{customerId:'a'}))
    assert.doesNotMatch(payload,/Other Work|Customer Beta|Other client finding|Confidential detail|estimatedCost|grossMargin/)
  }
  assert.match(csvExport(report(s,'inspection-results',{customerId:'a'})),/Reported result/)
  assert.match(csvExport(report(s,'internal-inspections',{customerId:'a'})),/Confidential detail/)
})
test('workspace dates, unpaid balances, financial unknowns, and one job with two visits stay reconciled',()=>{
  const {s,finance}=fixture()
  const now='2026-12-12T04:30:00Z'
  s.visits=[{id:'v1',jobId:'ja',start:'2026-12-11T16:30:00Z',end:'2026-12-11T17:30:00Z'},
    {id:'v2',jobId:'ja',start:'2026-12-12T04:30:00Z',end:'2026-12-12T05:30:00Z'}]
  assert.equal(report(s,'daily-dispatch',{now}).rows.length,2)
  assert.equal(report(s,'daily-dispatch',{now}).parameters.from,'2026-12-11')
  assert.deepEqual(report(s,'weekly-schedule',{now}).parameters,{from:'2026-12-07',to:'2026-12-13',customerId:'',locationId:'',jobId:'',assetId:'',teamId:'',status:''})
  assert.deepEqual(report(s,'team-workload',{jobId:'ja'}).rows,[{team:'Unassigned',appointments:2,minutes:120}])
  assert.equal(report(s,'profitability',{jobId:'ja',from:'2026-12-11',to:'2026-12-11'}).rows[0].grossResultCents,null)
  assert.equal(report(s,'profitability',{jobId:'ja',from:'2026-12-12'}).rows.length,0)
  assert.throws(()=>report(s,'profitability',{from:'2026-02-30'}),/date range/)
  finance('cost.add',{jobId:'ja',kind:'labor',amountCents:30000})
  finance('cost.add',{jobId:'ja',kind:'material',amountCents:20000})
  finance('cost.add',{jobId:'ja',kind:'travel',amountCents:5000})
  finance('cost.complete',{jobId:'ja'})
  assert.equal(report(s,'profitability',{jobId:'ja'}).rows[0].grossResultCents,65000)
  assert.equal(report(s,'profitability',{jobId:'ja'}).rows[0].grossMarginPercent,54.1667)
  assert.equal(report(s,'unbilled',{jobId:'ja'}).rows[0].unbilledCents,120000)
  finance('invoice.add',{jobId:'ja',amountCents:100000})
  finance('receipt.add',{invoiceId:s.invoices[0].id,amountCents:40000})
  finance('receipt.reverse',{receiptId:s.receipts[0].id,amountCents:10000,note:'Returned part'})
  assert.equal(report(s,'receivables',{jobId:'ja'}).rows[0].balanceCents,70000)
  assert.equal(report(s,'unbilled',{jobId:'ja'}).rows[0].unbilledCents,20000)
})
test('profitability groups stable IDs and keeps unknown completed job values unknown in totals',()=>{
  const {s,finance}=fixture()
  s.jobs.push({...s.jobs[0],id:'jc',title:'Second visit not priced',amountCents:null,category:'HVAC'})
  s.jobs[0].category='HVAC'
  finance('cost.add',{jobId:'ja',kind:'labor',amountCents:55000})
  finance('cost.complete',{jobId:'ja'})
  assert.equal(report(s,'profitability',{groupBy:'customer'}).rows[0].jobs,2)
  const row=report(s,'profitability',{groupBy:'category'}).rows.find(r=>r.label==='HVAC')
  assert.deepEqual(row,{label:'HVAC',jobs:2,revenueCents:null,actualCostCents:null,grossResultCents:null,grossMarginPercent:null})
  const known=report(s,'profitability',{jobId:'ja',groupBy:'month'}).rows[0]
  assert.equal(known.label,'2026-12')
  assert.equal(known.grossMarginPercent,54.1667)
  assert.throws(()=>report(s,'profitability',{groupBy:'professional'}),/grouping/)
})

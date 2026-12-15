import {workspaceCurrencies,editMinor} from './domain/currency-030.mjs';
import {resolveLocalTime} from './domain/schedule.mjs';
const f=(name,label,kind='text',required=false,options=[],value='')=>({name,label,kind,required,options,value});
const req=(n,l)=>f(n,l,'text',true);
const area=(n,l,v='')=>f(n,l,'textarea',false,[],v);
const int=(n,l,v='')=>f(n,l,'int',false,[],v);
const usd=(n,l,v='')=>f(n,l,'usd',false,[],v);
const date=(n,l,v='')=>f(n,l,'date',false,[],v);
const pick=(n,l,options,required=true,v='')=>f(n,l,'select',required,options,v);
const opts=(s,k,filter=()=>true,label=r=>r.name??r.title??r.reference??r.id)=>s[k].filter(filter).slice(0,800).map(r=>[r.id,label(r)]);
const list=(...values)=>values.map(k=>[k,k.replaceAll('_',' ')]);
const make=(title,type,fields,description='',transform=x=>x)=>({title,type,fields,description,transform});
const reason=()=>req('reason','Reason');
const reference=()=>req('reference','Record reference (unique)');

const types=list('labor','material','equipment','travel','subcontractor','other','overhead');
const source=[['','None']];
export function config(key,s,meta={}){
 const y=c=>editMinor(c,s.settings.currency);
 const {row={}, today, focusJob,focusVisit}=meta;
 const jobOptions=opts(s,'jobs',r=>r.status!=='cancelled');
 const people=opts(s,'customers',r=>!r.archivedAt&&!r.archived);
 const loc=opts(s,'locations',r=>!r.archivedAt,r=>r.name+' · '+(s.customers.find(c=>c.id===r.customerId)?.name??'Unknown customer'));
 const places=()=>[pick('customerId','Customer',people),pick('locationId','Service location',loc)];
 const teams=opts(s,'team',r=>!r.archived);
 const invoice=opts(s,'invoices',r=>r.kind==='invoice',r=>r.reference+' · '+(s.jobs.find(x=>x.id===r.jobId)?.title??'Work order'));
 const invoiceOf=()=>pick('invoiceId','Billing document',invoice,true,row.id||'');
 const j=()=>pick('jobId','Work order',jobOptions,true,focusJob??row.id??'');
 const asset=()=>pick('assetId','Customer asset',opts(s,'assets'),true,row.id??'');
 const userSchedule=[pick('teamId','Professional',teams,false,focusVisit?.teamId??''),f('start','Start in workspace time','datetime-local',true,[],focusVisit?.localStart??today+'T09:00'),int('durationMinutes','Visit minutes',focusVisit?.durationMinutes??60),int('travelMinutes','Travel buffer before/after (min)',focusVisit?.travelMinutes??0),pick('disambiguation','Repeated daylight-saving time',list('earlier','later'),false)];
 const estimateLine=(i,l={})=>[pick('lc'+i,'Catalog item',opts(s,'catalog',r=>!r.archived||r.id===l.catalogId),false,l.catalogId??''),f('ld'+i,'Description','text',false,[],l.description??''),f('lq'+i,'Quantity','decimal',false,[],l.quantity??''),usd('lp'+i,'Unit price $',y(l.unitPriceCents)),usd('lk'+i,'Unit cost $',y(l.unitCostCents))];
 const lineForm=(p,existing=[])=>({...p,rowGroups:[{key:'estimate',label:'Estimate lines',initial:Math.max(1,existing.length),max:1000,make:i=>estimateLine(i,existing[i])}]});
 const pricing=[usd('discountCents','Discount $',y(row.discountCents)),int('taxBps','Entered tax rate (basis points; 725 = 7.25%)',row.taxBps??''),usd('contingencyCents','Contingency $',y(row.contingencyCents))];
 const lineResult=x=>{
   const lines=[];
   const indexes=[...new Set(Object.keys(x).flatMap(k=>{const m=/^l[cdqpk](\d+)$/.exec(k);return m?[Number(m[1])]:[]}))].sort((a,b)=>a-b);
   for(const i of indexes){
      const cat=s.catalog.find(r=>r.id===x['lc'+i]);const desc=x['ld'+i];const q=x['lq'+i],p=x['lp'+i],c=x['lk'+i];
      if(cat||desc||q!=null||p!=null||c!=null){
        const prev=row.lines?.[i];
        const kind=prev?.catalogId===cat?.id && prev?.kind ? prev.kind : ['labor','material','equipment'].includes(cat?.kind)?cat.kind:'other';
        lines.push({description:desc||cat?.name||'',quantity:q??1,kind,...(prev?{unit:prev.unit,taxable:prev.taxable}:{}),...(cat?{catalogId:cat.id}:{}),...(p==null?{}:{unitPriceCents:p}),...(c==null?{}:{unitCostCents:c})});
      }
      for(let p of ['lc','ld','lq','lp','lk'])delete x[p+i];
   }
   return {...x,lines};
 };
 const ctl=(title,type,fields,descr,transform)=>make(title,type,fields,descr,transform);
 switch(key){
 case 'customer':return ctl('New customer','customer.add',[req('name','Customer or business name'),pick('kind','Type',list('residential','commercial'),true,'residential'),f('billingAddress','Billing address'),f('contactName','Primary contact'),f('contactEmail','Email','email'),f('contactPhone','Phone','tel'),area('notes','Internal notes')],'Create the customer, then record each service location separately.',x=>{const {contactName,contactEmail,contactPhone,...d}=x;return {...d,contacts:contactName?[{name:contactName,email:contactEmail,phone:contactPhone}]:[]}});
 case 'customer-edit':return ctl('Edit customer','customer.edit',[
   f('name','Customer or business name','text',true,[],row.name),pick('kind','Type',list('residential','commercial'),true,row.kind),
   f('billingAddress','Billing address','text',false,[],row.billingAddress),area('notes','Internal notes',row.notes)
 ],'Contacts, service locations, attachments and history stay linked.',x=>({...x,billingAddress:x.billingAddress??'',customerId:row.id}));
 case 'contact':return ctl('Add a contact','customer.edit',[req('contactName','Full name'),f('email','Email','email'),f('phone','Phone','tel'),f('role','Role')],'Existing contacts are kept.',x=>({customerId:row.id,contacts:[...(row.contacts??[]),{name:x.contactName,email:x.email,phone:x.phone,role:x.role}]}));
 case 'archive':return ctl(row.archivedAt?'Restore customer':'Archive customer',row.archivedAt?'customer.restore':'customer.archive',[reason()],'Historical records remain linked.',x=>({...x,customerId:row.id}));
 case 'location':return ctl('Add service location','location.add',[pick('customerId','Customer',people,true,row.id??''),req('name','Location label'),req('address','Service address'),area('notes','Access notes (no sensitive access codes)')]);
 case 'request':return ctl('New request','request.add',[...places(),req('title','Requested service'),pick('priority','Priority',list('low','normal','high','urgent'),true,'normal'),f('source','Source'),date('followUpDate','Follow-up date'),area('description','Request details')],'Keep the customer request before choosing to estimate or dispatch.');
 case 'request-status':return ctl('Update request','request.update',[pick('status','Status',list('open','follow_up','closed'),true,row.status),date('followUpDate','Follow-up date',row.followUpDate??''),f('reason','Reason (required when closing)')],'Existing lineage is preserved.',x=>({requestId:row.id,...x}));
 case 'convert-request-job':return ctl('Create work order from request','request.convert',[f('category','Service category'),int('estimatedMinutes','Estimated minutes'),usd('amountCents','Expected revenue $'),usd('estimatedCostCents','Expected direct cost $')],'Customer, location and original request are retained.',x=>({requestId:row.id,to:'job',...x}));
 case 'convert-request-estimate':return lineForm(ctl('Create estimate from request','request.convert',[...pricing],'Add the lines you need. Labor and material details follow the estimate into the job.',x=>({requestId:row.id,to:'estimate',...lineResult(x)})));
 case 'estimate':return lineForm(ctl('New estimate','estimate.add',[...places(),req('title','Estimate title'),area('scope','Scope and exclusions'),...pricing],'Blank unit cost stays unknown. Tax is a manual rate, not jurisdiction logic.',lineResult));
 case 'revision':return lineForm(ctl('Revise estimate','estimate.revise',[reason(),area('scope','Scope and exclusions',row.scope),...pricing],'History is retained; recalculate a fresh version before acceptance.',x=>({estimateId:row.id,...lineResult(x)})),row.lines??[]);
 case 'job':return ctl('New work order','job.add',[...places(),req('title','Work order title'),f('category','Service category'),int('estimatedMinutes','Estimated minutes'),usd('amountCents','Expected revenue $'),usd('estimatedCostCents','Expected direct cost $'),area('scope','Scope')]);
 case 'job-transition':return ctl('Change work order status','job.transition',[pick('status','New status',list('draft','scheduled','assigned','in_progress','on_hold','cancelled')),f('reason','Reason (required to hold or cancel)')],'Valid transitions depend on visits and current status.',x=>({...x,jobId:row.id}));
 case 'job-complete':return ctl('Record completion','job.complete',[int('actualMinutes','Actual minutes'),f('ack','Acknowledged by (optional)'),area('completionNote','Completion note')],'Acknowledgment is a manual record, not a certified signature.',x=>{const {ack,...d}=x;return {jobId:row.id,...d,acknowledgment:ack?{name:ack}:undefined}});
 case 'job-checklist':return ctl('Update work checklist','job.correct',[reason(),area('items','One per line: [ ] open, [x] done, [!] required open, [*] required done',(row.checklist??[]).map(z=>(z.required?(z.done?'[*] ':'[!] '):(z.done?'[x] ':'[ ] '))+z.label).join('\n'))],'Required open items prevent completion.',x=>({jobId:row.id,reason:x.reason,checklist:String(x.items??'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const m=l.match(/^\[([ x!*])\]\s*(.+)$/i);if(!m)throw new Error('Start each checklist line with [ ], [x], [!] or [*].');return {label:m[2],required:'!*'.includes(m[1]),done:'x*'.includes(m[1].toLowerCase())};})}));
 case 'job-correct':return ctl('Correct work order','job.correct',[reason(),area('scope','Scope',row.scope),area('notes','Internal notes',row.notes),int('actualMinutes','Actual minutes',row.actualMinutes??''),area('completionNote','Completion note',row.completionNote)],'Changes are logged. Business history is not silently replaced.',x=>({jobId:row.id,...x}));
 case 'visit':return ctl('Schedule a visit','visit.add',[j(),...userSchedule],'The workspace time zone is used for this appointment. Overlaps are rejected.',x=>({...x,disambiguation:x.disambiguation||undefined,local:true,zone:s.settings.zone}));
 case 'visit-move':return ctl('Move or reassign visit','visit.move',userSchedule,'Use this keyboard-friendly alternative to dragging.',x=>({...x,id:focusVisit.id,disambiguation:x.disambiguation||undefined,local:true,zone:s.settings.zone}));
 case 'visit-complete':return ctl('Record visit completion','visit.complete',[int('actualMinutes','Actual minutes (optional)')],'The visit closes independently of the work order and retains actual labor time if recorded.',x=>({...x,id:focusVisit.id}));
 case 'visit-cancel':return ctl('Cancel visit','visit.cancel',[reason()],'The visit remains in history.',x=>({...x,id:focusVisit.id}));
 case 'visit-series':return ctl('Schedule recurring visits','visit.series',[j(),...userSchedule.map(x=>x.name==='start'?{...x,name:'localStart'}:x),int('count','Occurrences (up to 120)',4),int('interval','Repeat every',1),pick('unit','Interval unit',list('days','weeks','months'),true,'weeks'),f('skips','Skip dates (comma-separated YYYY-MM-DD)')],'Each occurrence is validated for conflicts and local time.',x=>{const {skips,...d}=x;return {...d,disambiguation:d.disambiguation||undefined,zone:s.settings.zone,skipDates:skips?skips.split(',').map(x=>x.trim()).filter(Boolean):[]}});
 case 'team':return ctl('Add professional','team.add',[req('name','Full name'),f('skills','Skills (comma-separated)'),usd('rateCents','Internal hourly cost $')],'A local planning record, not an employee account.',x=>({...x,skills:x.skills?x.skills.split(',').map(x=>x.trim()).filter(Boolean):[]}));
 case 'team-timeoff':return ctl('Record time off','team.timeOff',[f('start','Local start','datetime-local',true),f('end','Local end','datetime-local',true),f('reason','Reason')],'Recorded time off blocks new conflicting visits.',x=>({...x,start:resolveLocalTime(x.start,s.settings.zone),end:resolveLocalTime(x.end,s.settings.zone),teamId:row.id}));
 case 'asset':return ctl('Add customer asset','asset.add',[...places(),req('name','Equipment name'),f('type','Asset type'),f('manufacturer','Manufacturer'),f('model','Model'),f('serial','Serial number'),date('installedOn','Installation date'),f('warranty','Warranty note'),int('maintenanceIntervalDays','Suggested interval (days)'),area('notes','Service notes')]);
 case 'plan':return ctl('New maintenance plan','plan.add',[asset(),req('title','Service title'),date('startDate','First due date',today),int('interval','Repeat every',1),pick('unit','Interval unit',list('days','weeks','months'),true,'months'),usd('amountCents','Expected revenue $'),usd('estimatedCostCents','Expected cost $')],'Creates no message or customer notification.');
 case 'plan-generate':return ctl('Generate due maintenance work','plan.generate',[date('through','Generate through',today)],'Existing items are not generated twice. New work remains unscheduled.',x=>({...x,id:row.id}));
 case 'plan-exception':return ctl('New maintenance exception','plan.override',[date('date','Original date'),date('nextDate','New date (blank skips occurrence)'),reason()],'An exception is tied to the original due date.',x=>({...x,id:row.id}));
 case 'catalog':return ctl('New catalog item','catalog.add',[req('name','Item or service name'),f('sku','SKU'),pick('kind','Type',list('service','labor','material','equipment'),true,'material'),f('unit','Unit'),usd('costCents','Unit cost $'),usd('priceCents','Selling price $'),int('minimum','Low-stock threshold'),int('estimatedMinutes','Estimated minutes')]);
 case 'catalog-edit':return ctl('Edit catalog item','catalog.update',[
   f('name','Item or service name','text',true,[],row.name),f('sku','SKU','text',false,[],row.sku),
   f('unit','Unit','text',false,[],row.unit),usd('costCents','Unit cost $',y(row.costCents)),
   usd('priceCents','Selling price $',y(row.priceCents)),int('minimum','Low-stock threshold',row.minimum),
   int('estimatedMinutes','Estimated minutes',row.estimatedMinutes),f('category','Category','text',false,[],row.category)
 ],'Type cannot change. Existing stock movements and recorded prices are not rewritten.',x=>({...x,sku:x.sku??'',unit:x.unit??'',category:x.category??'',costCents:x.costCents??null,priceCents:x.priceCents??null,minimum:x.minimum??0,estimatedMinutes:x.estimatedMinutes??0,id:row.id}));
 case 'stock':return ctl('Record stock movement','stock.move',[pick('catalogId','Material',opts(s,'catalog',r=>r.kind==='material'&&!r.archived),true,row.id??''),pick('kind','Movement',list('receipt','consume','return','adjustment'),true,'receipt'),f('storage','Location','text',true,[],'Main'),int('quantity','Whole quantity (adjustments may be signed)'),pick('jobId','Work order for consumption or return',jobOptions,false),pick('sourceId','Original consumption for return',opts(s,'movements',r=>r.kind==='consume',r=>r.reference??r.id),false),usd('unitCostCents','Unit cost on receipt $'),reference(),f('note','Note / adjustment reason')],'Job required for consumption; returns link to the original movement.',x=>({...x,jobId:x.kind==='receipt'||x.kind==='adjustment'?undefined:x.jobId||undefined,sourceId:x.sourceId||undefined}));
 case 'expense':return ctl('Record direct cost','cost.add',[j(),pick('kind','Cost class',types,true,'other'),usd('amountCents','Amount $'),pick('professionalId','Professional (labor)',teams,false),int('minutes','Actual labor minutes'),pick('visitId','Use visit rate snapshot (labor only)',opts(s,'visits',r=>r.status==='completed'&&r.teamId,r=>(s.jobs.find(j=>j.id===r.jobId)?.title??'Visit')+' · '+r.start),false),reference(),f('note','Work note')],'For inventory parts already consumed on a job, do not also add the same material as an expense.',x=>({...x,visitId:x.visitId||undefined,professionalId:x.professionalId||undefined}));
 case 'cost-reverse':return ctl('Reverse a recorded cost','cost.reverse',[f('note','Reason','text',true),reference()],'The original cost survives in history.',x=>({...x,jobId:row.jobId,sourceId:row.id}));
 case 'invoice':return ctl('Record a billing document','invoice.add',[pick('jobId','Completed work order',opts(s,'jobs',r=>['completed','billed'].includes(r.status)),true,focusJob??''),usd('amountCents','Amount $'),usd('discountCents','Discount $'),reference(),date('dueDate','Due date')],'This records billing; it does not process payment or issue a certified tax invoice.');
 case 'receipt':return ctl('Record a receipt','receipt.add',[invoiceOf(),usd('amountCents','Amount received $'),reference()]);
 case 'credit':return ctl('Record a credit','invoice.credit',[invoiceOf(),usd('amountCents','Credit amount $'),reference(),req('note','Reason')]);
 case 'reverse':return ctl('Reverse a receipt','receipt.reverse',[pick('receiptId','Original receipt',opts(s,'receipts',r=>r.kind==='receipt',r=>r.reference),true,row.id??''),usd('amountCents','Amount returned $'),reference(),req('note','Reason')]);
 case 'company':return ctl('Workspace settings','settings.update',[f('company','Company name on reports','text',false,[],s.settings.company),f('zone','IANA time zone','text',true,[],s.settings.zone),pick('currency','Operational currency',Object.entries(workspaceCurrencies).map(([code,n])=>[code,code+' · '+n+' decimal places']),true,s.settings.currency)],'Currency can change only before financial records exist. No currency conversion. Times are stored in UTC and displayed in the work zone.',x=>({...x,company:x.company??''}));
 case 'template':return ctl('Inspection template','template.add',[req('name','Template name'),area('fieldSpec','One line per field: Label | type | required','Unit runs normally | pass_fail | yes\nTemperature | number | no\nNotes | notes | no')],'Types: text, number, pass_fail, yes_no, not_applicable, notes, photos.',x=>({name:x.name,fields:templateFields(x.fieldSpec)}));
 case 'template-revise':return ctl('Revise inspection template','template.revise',[f('name','Template name','text',true,[],row.name),area('fieldSpec','One line per field: Label | type | required',(row.fields??[]).map(f=>[f.label,f.type,f.required?'yes':'no'].join(' | ')).join('\n'))],'Finished inspections retain the version originally used.',x=>({id:row.id,name:x.name,fields:templateFields(x.fieldSpec)}));
 case 'inspection':return {title:'Record inspection',type:'inspection.add',fields:[j(),pick('templateId','Template',opts(s,'templates',r=>!s.templates.some(t=>t.familyId===r.familyId&&t.version>r.version),r=>r.name+' · v'+r.version)),pick('customerFacing','Visibility',[['internal','Internal only'],['customer','Customer-facing']],true,'internal')],dynamic:'inspection',description:'Select a template to fill its typed fields.'};
 default:return null;
 }
}
function templateFields(input){return String(input??'').split('\n').map(x=>x.trim()).filter(Boolean).map((line,i)=>{const [label,type,required]=line.split('|').map(a=>a.trim());return {key:'f'+(i+1),label,type:type||'text',required:required==='yes'};});}

import {quoteGroups} from './domain/work.mjs';
import {formatMinor} from './domain/currency-030.mjs';
import {renderAnalytics030} from './analytics-030.mjs';
import {renderAlerts030} from './alerts-030.mjs';
import {renderBuilderPanel,builderReport} from './report-builder-030.mjs';
import {renderDashboard020} from './dashboard-020.mjs';
import {renderTimeline,dispatchPage,dispatchPager,dispatchPageNumber} from './schedule-020.mjs';
import {inspectionVisibleFields} from './domain/inspections-020.mjs';
import {renderAssurance} from './assurance-020.mjs';
import {reviewDispatch} from './domain/dispatch-planning.mjs';
import {onOrderByLocation,scanStockControls} from './domain/stock-control.mjs';
import {purchaseProgress,purchaseBalances} from './domain/procurement.mjs';
import {inventory,jobMetrics,jobMetricsAll,receivables,financialSummary} from './domain/finance.mjs';
import {maintenanceSummary,dispatchSummary} from './domain/schedule.mjs';
import {reportKeys,reportAudiences,report,supportedReportFilters,stockLocations} from './domain/reports-020.mjs';
export const groups=[
 ['Workspace',[['overview','Overview','▦'],['analytics','Operational intelligence','↗'],['alerts','Local alerts','◌']]],
 ['Work',[['requests','Requests','◎'],['estimates','Estimates','▤'],['jobs','Work orders','▣']]],
 ['Field',[['schedule','Schedule & dispatch','▥'],['planning','Capacity','◩'],['team','Team','◇'],['customers','Customers & locations','◈'],['assets','Assets','◫']]],
 ['Control',[['inventory','Inventory','▧'],['purchasing','Purchasing','⊞'],['maintenance','Maintenance','↻'],['assurance','Service agreements','◈'],['inspections','Inspections','☑']]],
 ['Money',[['expenses','Expenses','◉'],['billing','Billing & receipts','$'],['profit','Profitability','↗'],['reports','Reports','▨']]],
 ['Workspace tools',[['settings','Settings & backup','⚙']]]
];
export const labels=Object.fromEntries(groups.flatMap(([,a])=>a.map(([k,l])=>[k,l])));
const htmlEsc={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>htmlEsc[c]);
export const money=formatMinor;
const pct=n=>typeof n==='number'&&Number.isFinite(n)?n.toFixed(2)+'%':'—';
const nice=s=>String(s??'').replaceAll('_',' ');
const get=(s,k,id)=>s[k].find(r=>r.id===id);
const name=(s,k,id)=>{const r=get(s,k,id);return r?.name??r?.title??r?.reference??'—';};
export const fmtDate=(zone,d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const ztime=(s,v,opts={})=>v?new Intl.DateTimeFormat('en-US',{timeZone:s.settings.zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',...opts}).format(new Date(v)):'—';
export function dayPlus(day,n){let x=new Date(day+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
export function localStamp(zone,v){const dt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});const p=Object.fromEntries(dt.formatToParts(new Date(v)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute}
export function button(action,text,id='',kind='tiny',extras=''){
 return '<button type="button" class="button '+esc(kind)+'" data-act="'+esc(action)+'"'+(id?' data-id="'+esc(id)+'"':'')+extras+'>'+esc(text)+'</button>';
}
const add=(a,t,id='')=>button('form:'+a,t,id,'primary');
const go=(v,t)=>button('page:'+v,t);
const badge=(l,kind)=>'<span class="badge '+(kind??(['completed','billed','active','fully_billed'].includes(l)?'good':['high','urgent','cancelled'].includes(l)?'bad':['on_hold','unbilled','partially_billed','unassigned','overdue','paused'].includes(l)?'warn':''))+'">'+esc(nice(l))+'</span>';
const line=(a,t='')=>'<section class="panel">'+(t?'<h2>'+esc(t)+'</h2>':'')+a+'</section>';
const note=s=>'<p class="note">'+esc(s)+'</p>';
const nothing=(t,s)=>'<div class="empty"><strong>'+esc(t)+'</strong>'+esc(s)+'</div>';
const intro=(name,sub,actions='')=>'<div class="page-head"><div><span class="eyebrow">Field operations</span><h1>'+esc(name)+'</h1><p>'+esc(sub)+'</p></div><div class="toolbar">'+actions+'</div></div>';
const act=(...b)=>'<div class="list-actions">'+b.filter(Boolean).join('')+'</div>';
const table=(head,rows,description='No records match this view.')=>rows.length?
 '<div class="table-wrap" tabindex="0" role="region" aria-label="Scrollable data table"><table><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':nothing('No records yet',description);
const text=v=>esc(v??'—');
const cnt=(items,p)=>items.filter(p).length;
function amountHtml(v,currency){return '<span class="num">'+esc(formatMinor(v,currency))+'</span>'}
function sum(rows,key){return rows.some(x=>x[key]==null)?null:rows.reduce((a,x)=>a+x[key],0);}
function search(ui,placeholder='Search this view'){
 return '<label class="helper">Search <input id="quick-search" class="filter" type="search" placeholder="'+esc(placeholder)+'" value="'+esc(ui.search)+'"></label>';
}
function match(ui,...fields){return !ui.search||fields.map(x=>String(x??'')).join(' ').toLowerCase().includes(ui.search.toLowerCase());}
const select=(key,options,value='',blank='')=>'<select class="filter" data-filter="'+esc(key)+'">'+(blank?'<option value="">'+esc(blank)+'</option>':'')+options.map(([k,l])=>'<option value="'+esc(k)+'"'+(k===value?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>';
const inputFilter=(key,v)=>'<input aria-label="'+esc(key)+'" class="filter" data-filter="'+esc(key)+'" type="date" value="'+esc(v??'')+'">';
const options=(s,k)=>s[k].slice(0,800).map(r=>[r.id,r.name??r.title??r.reference??r.id]);
export function renderPage(s,ui){
 const amt=v=>amountHtml(v,s.settings.currency);
 const money=v=>formatMinor(v,s.settings.currency);
 const today=fmtDate(s.settings.zone);
 const view=ui.page;
 switch(view){
 case 'analytics':return renderAnalytics030(s,ui,today);
 case 'alerts':return renderAlerts030(s,ui,today);
 case 'overview':return renderDashboard020(s,ui,today);
 case 'assurance':return renderAssurance(s,ui,today);
 case 'customers':{
  const cs=s.customers.filter(r=>match(ui,r.name,r.kind,r.billingAddress,...(r.contacts??[]).map(c=>c.name))).slice(-150).reverse();
  const ls=s.locations.filter(r=>match(ui,r.name,r.address,name(s,'customers',r.customerId))).slice(-150).reverse();
  return intro('Customers & locations','Keep service addresses, contacts and work history linked to the right customer.',add('customer','New customer')+add('location','Add location'))+line(search(ui)+
   table(['Customer','Type','Contacts','Status','Actions'],cs.map(r=>[text(r.name),text(r.kind),text((r.contacts??[]).map(c=>c.name).join(', ')||'—'),badge(r.archivedAt?'archived':'active'),act(button('detail:customers','Open',r.id),button('form:contact','Add contact',r.id),!r.archivedAt&&button('form:location','Location',r.id),button('form:archive',r.archivedAt?'Restore':'Archive',r.id))])),'Customers')+
   line(table(['Location','Customer','Service address','Actions'],ls.map(r=>[text(r.name),text(name(s,'customers',r.customerId)),text(r.address),button('detail:locations','Open',r.id)])),'Service locations');
 }
 case 'requests':{
  const rows=s.requests.filter(r=>match(ui,r.title,r.status,r.priority,name(s,'customers',r.customerId))).slice(-150).reverse();
  return intro('Requests','Capture the work first. Convert it to an estimate or work order without losing the original request.',add('request','New request'))+
   line(search(ui)+table(['Request','Customer & location','Priority / status','Follow-up','Actions'],rows.map(r=>[text(r.title),text(name(s,'customers',r.customerId))+'<br><span class="muted">'+text(name(s,'locations',r.locationId))+'</span>',badge(r.priority)+' '+badge(r.status),text(r.followUpDate),act(button('detail:requests','Open',r.id),!r.jobId&&!r.estimateId&&button('form:convert-request-estimate','Estimate',r.id),!r.jobId&&!r.estimateId&&button('form:convert-request-job','Work order',r.id),button('form:request-status','Update',r.id))])),'Request inbox');
 }
 case 'estimates':{
  const rows=s.estimates.filter(r=>match(ui,r.title,r.status,name(s,'customers',r.customerId))).slice(-150).reverse();
  return intro('Estimates','Price the work, retain revisions, and convert an accepted estimate into a linked job.',add('estimate','New estimate'))+
   line(search(ui)+table(['Estimate','Customer','Version / status','Customer total','Actions'],rows.map(r=>[text(r.title),text(name(s,'customers',r.customerId)),text('v'+r.version)+' '+badge(r.status),(r.quote&&r.status==='draft'?text('Compare options'):amt(r.totalCents)),act(button('detail:estimates','Open',r.id),(r.quote&&r.status==='draft'?button('print-quote-options','Compare PDF',r.id):button('print-estimate','PDF / print',r.id)),!r.jobId&&!r.quote&&button('form:revision','Revise',r.id),!r.jobId&&button('quote-options',r.quote?'Revise alternatives':'Add alternatives',r.id),r.status==='draft'&&!r.quote&&(s.settings.estimatePackages?.length??0)>0&&button('quote-package-apply','Add package',r.id),r.lines.length>0&&button('quote-package-save','Save package',r.id),r.status==='draft'&&(r.quote?button('quote-accept','Compare & select',r.id):button('confirm:estimate.accept','Accept',r.id)),r.status==='accepted'&&!r.jobId&&button('confirm:estimate.convert','Create work order',r.id))])),'Estimate register');
 }
 case 'jobs':{
  const selected=ui.jobStatus, pageSize=50, query=ui.search?.trim().toLowerCase();
  const customers=new Map(s.customers.map(r=>[r.id,r.name]));
  const locations=new Map(s.locations.map(r=>[r.id,r.name]));
  const rows=s.jobs.filter(r=>{
   if(selected==='unbilled'?!(r.status==='completed'||r.status==='billed'):selected&&r.status!==selected)return false;
   return !query||[r.title,r.category,r.status,customers.get(r.customerId),locations.get(r.locationId)].join(' ').toLowerCase().includes(query);
  }).reverse();
  let metrics=null;
  if(selected==='unbilled')metrics=new Map(jobMetricsAll(s,rows).map(m=>[m.jobId,m]));
  const matching=metrics?rows.filter(r=>metrics.get(r.id).unbilledCents>0):rows;
  const count=matching.length, pages=Math.max(1,Math.ceil(count/pageSize));
  const page=Math.min(pages,Math.max(1,ui.jobsPage||1)), start=(page-1)*pageSize;
  const shown=matching.slice(start,start+pageSize), visits=new Map();
  for(const v of s.visits)if(v.status!=='cancelled')visits.set(v.jobId,(visits.get(v.jobId)||0)+1);
  if(!metrics)metrics=new Map(jobMetricsAll(s,shown.filter(r=>r.status==='completed')).map(m=>[m.jobId,m]));
  const pager='<div class="toolbar" aria-label="Work order pages"><span id="jobs-page-status" tabindex="-1" role="status">'+(count?'Showing '+(start+1)+'–'+(start+shown.length)+' of '+count+' work orders':'0 matching work orders')+' · Page '+page+' of '+pages+'</span>'+
   (pages>1?button('jobs-page','Previous',String(page-1),'secondary',page<=1?' disabled':'')+
    button('jobs-page','Next',String(page+1),'secondary',page>=pages?' disabled':'')+
    '<form id="jobs-page-form" class="toolbar"><label>Go to page <input class="filter" style="width:7ch" type="number" name="page" min="1" max="'+pages+'" required></label><button type="submit" class="button secondary">Go</button></form>':'')+'</div>';
  return intro('Work orders','Follow the job from request to visits, completion, cost review and billing.',add('job','New work order'))+
   line('<div class="toolbar">'+search(ui)+'<label>Status '+select('jobStatus',[['','All statuses'],...['draft','scheduled','assigned','in_progress','on_hold','completed','billed','cancelled','unbilled'].map(k=>[k,nice(k)])],ui.jobStatus)+'</label></div>'+pager+
   table(['Work order','Customer','Status','Visits','Expected revenue','Actions'],shown.map(r=>[text(r.title),text(customers.get(r.customerId)),badge(r.status)+(r.status==='completed'?' '+badge(metrics.get(r.id).billingStatus):''),text(visits.get(r.id)||0),amt(r.amountCents),act(button('detail:jobs','Open job',r.id),!['completed','billed','cancelled'].includes(r.status)&&button('form:visit','Schedule',r.id),r.status==='in_progress'&&button('form:job-complete','Complete',r.id))])),'Service work');
 }
 case 'schedule':return schedule(s,ui,today);
 case 'planning':{
  const day=ui.date||today, service=ui.planningMinutes==null?60:Number(ui.planningMinutes), travel=ui.planningTravel==null?0:Number(ui.planningTravel);
  const need=(ui.planningSkills??'').split(',').map(x=>x.trim()).filter(Boolean);
  const controls='<div class="toolbar"><label>Local date '+inputFilter('date',day)+'</label><label>Service minutes <input class="filter" type="number" min="1" max="480" data-filter="planningMinutes" value="'+esc(service)+'"></label><label>Travel each way <input class="filter" type="number" min="0" max="240" data-filter="planningTravel" value="'+esc(travel)+'"></label><label>Required skills <input class="filter" data-filter="planningSkills" value="'+esc(ui.planningSkills??'')+'" placeholder="Comma-separated"></label></div>';
  const introLine=intro('Capacity & availability','Review staff load and suggested openings before scheduling.');
  if(!Number.isInteger(service)||service<1||service>480||!Number.isInteger(travel)||travel<0||travel>240)return introLine+line(controls+note('Enter 1–480 service minutes and 0–240 travel minutes.'));
  const todayStart=day===today?Math.ceil(Date.now()/60000):null;
  const r=reviewDispatch(s,{date:day,serviceMinutes:service,travel,requiredSkills:need,fromMinute:todayStart});
  return introLine+line(controls+note('Suggestions are read-only. Apply skills and availability by reviewing a slot before creating a visit. Past dates show history, not scheduling suggestions.'),'Planning scenario')+
   line(table(['Professional','Net availability (min)','Occupied (min)','Free (min)','Load'],r.available.map(p=>[text(name(s,'team',p.id)),text(p.net),text(p.occupied),text(p.free),text(p.ratio==null?'Not available':(p.ratio*100).toFixed(1)+'%')])),'Daily load')+
   line(table(['Professional','Window begins','Window ends'],(day<today?[]:r.candidates).map(p=>[text(name(s,'team',p.id)),text(ztime(s,p.startIso)),text(ztime(s,p.endIso))]),'No eligible opening. Check working hours, skills, travel, or existing visits.')+
    (day<today?'':note(r.reasons.map(x=>name(s,'team',x.id)+': '+x.reason.replaceAll('-',' ')).join(' · '))),'Possible openings')+
   line(note('Completed visits with both timings: '+r.duration.count+'; omitted: '+r.duration.omitted+'. Planned minutes: '+(r.duration.planned??'—')+'; actual: '+(r.duration.actual??'—')+'; variance: '+(r.duration.variance??'—')+'.'),'Estimated vs. actual');
 }
 case 'team':{
  const rows=s.team.filter(r=>match(ui,r.name,...(r.skills??[]))).slice(-150).reverse();
  return intro('Team','Availability and internal cost rates are local planning records, not synced employee accounts.',add('team','Add professional'))+
   line(search(ui)+table(['Professional','Skills','Hourly cost','Time off','Actions'],rows.map(r=>[text(r.name),text((r.skills??[]).join(', ')||'—'),amt(r.rateCents),text(r.timeOff?.length??0),act(button('detail:team','Open',r.id),button('form:team-timeoff','Time off',r.id),button('capacity:hours','Working hours',r.id))])),'Professional records')+
   note('A visit retains the cost rate recorded when a professional is assigned. No payroll or monitoring.');
 }
 case 'assets':{
  const rows=s.assets.filter(r=>match(ui,r.name,r.manufacturer,r.model,r.serial,name(s,'customers',r.customerId))).slice(-150).reverse();
  return intro('Assets','Track equipment by customer and location, with model, serial and service history.',add('asset','New asset'))+
   line(search(ui)+table(['Asset','Customer','Location','Model / serial','Actions'],rows.map(r=>[text(r.name),text(name(s,'customers',r.customerId)),text(name(s,'locations',r.locationId)),text([r.model,r.serial].filter(Boolean).join(' / ')||'—'),act(button('detail:assets','Open',r.id),button('form:plan','Maintenance plan',r.id))])),'Asset register');
 }
 case 'maintenance':{
  const date=ui.date||today;
  const plans=maintenanceSummary(s,date);
  return intro('Maintenance','Generate recurring due work only when requested. Exceptions and generated jobs stay linked.',add('plan','New plan'))+
    line('<div class="toolbar"><span class="helper">Check as of</span>'+inputFilter('date',date)+'</div>'+table(['Plan','Asset','Status','Next due','Last completed','Actions'],plans.map(p=>{const r=s.plans.find(x=>x.id===(p.id??p.planId))??p;return [text(r.title),text(name(s,'assets',r.assetId)),badge(r.status),text(p.nextDue??p.nextDate),text(p.lastCompleted??p.lastCompletedDate??(p.lastCompletedAt?.slice(0,10))),act(button('detail:plans','Open',r.id),r.status==='active'&&button('form:plan-generate','Generate',r.id),r.status!=='cancelled'&&button('form:plan-exception','Exception',r.id),r.status==='active'&&button('plan:paused','Pause',r.id),r.status==='paused'&&button('plan:active','Resume',r.id))]})),'Maintenance plans');
 }
 case 'purchasing':{
  if(s.schema!==2)return intro('Purchasing','Receive purchases into the existing stock ledger, not a second inventory.')+
   line('<p>This engineering build uses a separate profile. Activation retains all materials and history.</p>'+button('proc:activate','Activate in this workspace','','primary'),'Activate purchasing');
  const orders=s.purchaseOrders.slice(-100).reverse(),balances=purchaseBalances(s);
  const movements=s.movements.filter(m=>m.procurement&&m.procurement.kind!=='consumption').slice(-80).reverse();
  return intro('Purchasing','Record supplier orders and deliveries. Nothing is sent automatically.',
   button('proc:vendor','Add supplier','','primary')+button('proc:order','New purchase order')+go('inventory','View stock'))+
   line(table(['Order','Supplier','Location','Material','Ordered','Received net','Remaining','Actions'],
    orders.flatMap(p=>purchaseProgress(s,p,balances).map(l=>[text(p.reference),text(p.vendorName),text(p.storage),text(l.name),text(l.quantity),text(l.received),text(l.remaining),
     p.status==='draft'?button('proc:issue','Issue locally',p.id):l.remaining?button('proc:receive','Record delivery',l.id,'tiny',' data-order="'+esc(p.id)+'"'):badge('received','good')])),
    'Add a supplier before creating an order.'),'Purchase orders')+
   line(table(['Type','Order','Material','Quantity','Unit cost','Basis','Reference','Actions'],movements.map(m=>{const x=m.procurement;
    return [text(x.kind),text(name(s,'purchaseOrders',x.orderId)),text(name(s,'catalog',m.catalogId)),text(m.quantity),amt(m.unitCostCents),text(x.costBasis==='ordered'?'PO rate (assumed)':'Recorded rate'),text(x.deliveryRef??x.returnRef),x.kind==='receipt'?button('proc:return','Return to supplier',m.id):'—'];
   })),'Receipt and return history')+
   line(table(['Supplier'],s.vendors.slice(-100).reverse().map(v=>[text(v.name)])),'Suppliers');
 }
 case 'inventory':{
  const balances=inventory(s),sc=s.schema===2?scanStockControls(s):null,incoming=sc?onOrderByLocation(s):null;
  const controls=sc?act(button('stockctl:transfer','Transfer stock'),button('stockctl:reserve','Reserve for job'),button('stockctl:count','Count & reconcile')):'';
  const recRows=sc?sc.reservations.filter(r=>r.remaining>0).slice(-100).reverse():[];
  return intro('Inventory','Catalog prices are reusable. Stock is a history of receipts, job consumption, returns, and adjustments.',add('catalog','New catalog item')+add('stock','Stock movement')+(s.schema===2?button('proc:consume','Post material to job'):'')+button('csv-import:catalog','Import CSV','','secondary'))+
   line(search(ui)+controls+table(sc?['Stock item','Location','On hand','Reserved','Available','On order','Reorder suggestion']:['Stock item','Location','On hand','Threshold','Valuation','State'],balances.filter(r=>match(ui,r.name,r.storage,r.sku)).slice(0,150).map(r=>{
    const base=[text(r.name??name(s,'catalog',r.catalogId)),text(r.storage),text(r.quantity??r.onHand)];
    if(!sc)return [...base,text(r.minimum),amt(r.currentStandardValueCents),r.lowStock?badge('low stock','warn'):badge('in stock','good')];
    const b=sc.at(r.catalogId,r.storage), q=incoming(r.catalogId,r.storage), amount=BigInt(r.minimum)-BigInt(b.available)-BigInt(q);
    return [...base,text(b.held),text(b.available),text(q),text(amount>0n?amount:0)];
   })), 'Availability')+
   (sc?line(note('Reorder suggestion = maximum of zero or minimum stock less available and incoming units. Review demand and lead time before placing an order.')+table(['Material','Location','Work order','Still reserved','Actions'],recRows.map(r=>[
    text(name(s,'catalog',r.catalogId)),text(r.storage),text(name(s,'jobs',r.jobId)),text(r.remaining),act(button('stockctl:consume-reserved','Use reserved',r.id),button('stockctl:release','Release',r.id))
   ]),'No material is currently reserved.'),'Material reservations'):'')+
   line(table(['Catalog item','Type','Cost','Price','Actions'],s.catalog.filter(r=>match(ui,r.name,r.kind,r.sku)).slice(-150).reverse().map(r=>[text(r.name),text(r.kind),amt(r.costCents),amt(r.priceCents),act(button('detail:catalog','Open',r.id),r.kind==='material'&&button('form:stock','Movement',r.id))])),'Catalog')+
   line(table(['Movement','Material','Location','Quantity','Work order'],s.movements.slice(-25).reverse().map(x=>[badge(x.procurement?.kind??x.kind),text(name(s,'catalog',x.catalogId)),text(x.storage),text(x.quantity),text(name(s,'jobs',x.jobId))])),'Recent movement history');
 }
 case 'inspections':return intro('Inspections','Versioned templates and documented inspection results. Not a regulatory certification.',add('template','New template')+add('inspection','Record inspection'))+
   line(table(['Template','Version','Fields','Actions'],s.templates.slice(-100).reverse().map(r=>[text(r.name),text(r.version),text(r.fields.length),act(button('detail:templates','Open',r.id),!s.templates.some(x=>x.familyId===r.familyId&&x.version>r.version)&&button('form:template-revise','Revise',r.id))])),'Templates')+
   line(table(['Inspection','Work order','Visibility','Completed','Actions'],s.inspections.slice(-100).reverse().map(r=>[text(r.templateName+' · v'+r.templateVersion),text(name(s,'jobs',r.jobId)),badge(r.customerFacing?'customer facing':'internal'),text(ztime(s,r.completedAt)),button('detail:inspections','Open',r.id)])),'Inspection history');
 case 'expenses':return intro('Expenses & job costs','Track direct expenses separately from materials already consumed through inventory.',add('expense','Record cost'))+
   line(search(ui)+table(['Work order','Cost type','Reference','Amount','Actions'],s.costs.filter(r=>match(ui,r.kind,r.note,name(s,'jobs',r.jobId))).slice(-150).reverse().map(r=>[text(name(s,'jobs',r.jobId)),badge(r.kind),text(r.reference),amt(r.amountCents),act(button('detail:costs','Open',r.id),r.kind!=='completeness'&&!r.sourceId&&!s.costs.some(c=>c.sourceId===r.id)&&button('form:cost-reverse','Reverse',r.id))])),'Cost ledger')+
   note('Estimated values stay separate. Mark cost review complete on a work order before reporting its actual gross result.');
 case 'billing':{
  const rows=receivables(s,{today});
  const ub=s.jobs.filter(r=>r.status==='completed').map(r=>[r,jobMetrics(s,r.id)]).filter(([,m])=>m.unbilledCents==null||m.unbilledCents>0).slice(0,100);
  return intro('Billing & receipts','Review unbilled work, record partial billing and receipts, then reconcile credits or reversals.',add('invoice','Record billing')+add('receipt','Record receipt'))+
    line(table(['Work order','Customer','Unbilled','Actions'],ub.map(([r,m])=>[text(r.title),text(name(s,'customers',r.customerId)),amt(m.unbilledCents),button('form:invoice','Bill work',r.id)])),'Completed work awaiting billing')+
    line(table(['Document','Due','Billed net','Received net','Outstanding','Actions'],rows.slice(-150).reverse().map(r=>[text(r.reference),text(r.dueDate)+(r.overdue?' '+badge('overdue'):''),amt(r.billedCents),amt(r.receivedCents),amt(r.balanceCents),act(button('form:receipt','Receipt',r.id),button('form:credit','Credit',r.id),button('detail:invoices','Open',r.id))])),'Receivables')+
    line(table(['Receipt reference','Type','Work order','Amount','Actions'],s.receipts.slice(-30).reverse().map(r=>[text(r.reference),badge(r.kind),text(name(s,'jobs',r.jobId)),amt(r.amountCents),r.kind==='receipt'?button('form:reverse','Reverse',r.id):'—'])),'Recent receipts and reversals');
 }
 case 'profit':return profitability(s,ui);
 case 'reports':return reports(s,ui);
 case 'settings':return intro('Settings & backup','Keep your local workspace portable. No server account, telemetry or automatic customer messages.',add('company','Edit workspace')+button('company-logo','Set report logo'))+
  '<div class="grid-two">'+line('<p>Company: <strong>'+text(s.settings.company||'Not set')+'</strong><br>Currency: '+text(s.settings.currency)+' · Time zone: '+text(s.settings.zone)+'</p>'+note('Financial examples and reports support management analysis. They are not fiscal, accounting or regulatory certifications.'),'Workspace')+
  line('<label class="field">Color theme<select id="appearance-theme"><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><p>System follows your device appearance. This preference stays in this application profile.</p>','Appearance')+
  line('<p>Backups contain local records and attachments. Protect exports that contain private customer information.</p><div class="toolbar">'+button('backup','Export backup')+button('restore','Inspect & restore')+button('recovery-copy','Export safety copy')+(ui.mode==='demo'?button('reset-demo','Reset demo','','danger'):'')+'</div>'+note('A password protects the backup only. The active workspace is not encrypted. A lost backup password cannot be recovered.'),'Backup & restore')+
  line('<p>Use a preview before importing mapped CSV. Duplicates or errors block the entire batch.</p>'+button('csv-import:customers','Import customers')+button('csv-import:catalog','Import catalog'),'Data portability')+'</div>';
 default:return nothing('View unavailable','Return to Overview.');
 }
}
function overview(s,u,today){
 const money=v=>formatMinor(v,s.settings.currency);
 const day=u.date||today;
 const visits=s.visits.filter(v=>v.status!=='cancelled'&&fmtDate(s.settings.zone,new Date(v.start))===day);
 const open=s.requests.filter(x=>x.status==='open'||x.status==='follow_up');
 const late=s.jobs.filter(j=>!['cancelled','completed','billed'].includes(j.status)&&(j.maintenanceDueDate&&j.maintenanceDueDate<day||s.visits.some(v=>v.jobId===j.id&&v.status!=='cancelled'&&fmtDate(s.settings.zone,new Date(v.end))<day)));
 const unassigned=visits.filter(v=>!v.teamId);
 const ar=receivables(s,{today:day});
 const low=inventory(s).filter(x=>x.lowStock);
 const unb=s.jobs.filter(x=>x.status==='completed').map(x=>jobMetrics(s,x.id)).filter(x=>x.unbilledCents>0);
 const next=maintenanceSummary(s,day).filter(x=>x.status==='active').slice(0,5);
 const m=financialSummary(s,{from:u.from||null,to:u.to||null});
 const boxes=[['Appointments',visits.length,'schedule','Open dispatch'],['Unassigned visits',unassigned.length,'schedule','Assign work'],['Open requests',open.length,'requests','Open inbox'],['Past visit / due date',late.length,'jobs','Review jobs'],['Completed unbilled',unb.length,'billing','Review unbilled'],['Outstanding balance',money(sum(ar,'balanceCents')),'billing','View receivables']];
 return intro('Dispatch overview','Turn requests into jobs, make room on the schedule, and see what still needs billing.',
  '<span class="helper">Dispatch date</span>'+inputFilter('date',day)+add('job','New work order'))+
  '<div class="tiles">'+boxes.map(([a,b,v,l])=>'<button class="metric" type="button" data-act="page:'+v+'"><small>'+a+'</small><strong class="num">'+esc(b)+'</strong><span>'+l+'</span></button>').join('')+'</div>'+
  '<div class="grid-two">'+line(table(['Time','Work order','Professional'],visits.slice(0,12).map(r=>[text(ztime(s,r.start)),button('detail:jobs',name(s,'jobs',r.jobId),r.jobId),r.teamId?text(name(s,'team',r.teamId)):badge('unassigned')] ),'Schedule a visit to see it here.')+go('schedule','Open full schedule'),'Appointments')+
  line('<ul class="alert-list"><li><strong>'+low.length+'</strong> stock alerts '+go('inventory','Review')+'</li><li><strong>'+next.length+'</strong> active maintenance plans shown '+go('maintenance','Review')+'</li><li><strong>'+s.team.filter(t=>!t.archived).length+'</strong> local professionals '+go('team','Team')+'</li><li><strong>'+esc(money(m.resultCents))+'</strong> modeled gross result '+go('profit','Breakdown')+'</li></ul>','Operational watch')+'</div>';
}
function schedule(s,u,today){
 const day=u.date||today, mode=u.calendar||'week';
 const tech=u.teamFilter;
 const start=mode==='month'?day.slice(0,7)+'-01':mode==='week'?dayPlus(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7)):day;
 const days=mode==='month'?new Date(+day.slice(0,4),+day.slice(5,7),0).getDate():mode==='week'?7:1;
 const end=mode==='agenda'?dayPlus(day,30):dayPlus(start,days-1);
 const status=u.jobFilter;
 const jobs=new Map(s.jobs.map(j=>[j.id,j]));
 const scheduled=new Set(), byDay=new Map(), filtered=[];
 const dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:s.settings.zone,year:'numeric',month:'2-digit',day:'2-digit'});
 const paginate=(items,key,size)=>dispatchPage(items,dispatchPageNumber(u,key),size);
 for(const v of s.visits){
  if(v.status==='cancelled')continue;
  scheduled.add(v.jobId);
  if(mode==='day'||mode==='week'||(tech&&v.teamId!==tech)||(status&&jobs.get(v.jobId)?.status!==status))continue;
  const d=dateFmt.format(new Date(v.start));
  if(d>=start&&d<=end)filtered.push(v);
 }
 filtered.sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
 for(const v of filtered){
  const d=dateFmt.format(new Date(v.start));
  if(!byDay.has(d))byDay.set(d,[]);
  byDay.get(d).push(v);
 }
 const pending=paginate(s.jobs.filter(j=>!['completed','billed','cancelled'].includes(j.status)&&(!status||j.status===status)&&!scheduled.has(j.id)).reverse(),'unscheduled',20);
 const unassigned=paginate((mode==='day'||mode==='week'?s.visits.filter(v=>{
  if(v.teamId||tech||v.status==='cancelled'||(status&&jobs.get(v.jobId)?.status!==status))return false;
  const d=dateFmt.format(new Date(v.start));return d>=start&&d<=end;
 }).sort((a,b)=>a.start.localeCompare(b.start)):filtered.filter(v=>!v.teamId)), 'unassigned',20);
 const agenda=paginate(filtered,'agenda',80);
 const card=v=>{
  const job=jobs.get(v.jobId), move=v.status==='scheduled'&&job&&!['completed','billed','cancelled'].includes(job.status);
  return '<button class="visit" type="button" '+(move?'draggable="true" data-visit="'+esc(v.id)+'" data-act="form:visit-move"':'data-act="detail:jobs"')+' data-id="'+esc(move?v.id:v.jobId)+'">'+esc(job?.title??'Work order')+'<span>'+esc(ztime(s,v.start,{month:undefined,day:undefined}))+' · '+esc(v.teamId?name(s,'team',v.teamId):'Unassigned')+'</span></button>';
 };
 let slot=Array.from({length:days},(_,i)=>dayPlus(start,i));
 if(mode==='month')slot=[...Array((new Date(start+'T12:00:00Z').getUTCDay()+6)%7).fill(''),...slot];
 const grid=(mode==='day'||mode==='week')?renderTimeline(s,u,slot,today):mode==='month'?'<div class="table-wrap" tabindex="0"><div class="schedule">'+slot.map(d=>{
 const key='month-cards:'+d, p=paginate(byDay.get(d)??[],key,12);
 return d?'<section class="day '+(d===today?'today':'')+'" data-day="'+d+'"><h3>'+esc(new Intl.DateTimeFormat('en-US',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')))+'</h3>'+dispatchPager([key],p,'Visits')+p.items.map(card).join('')+'</section>':'<div class="day" aria-hidden="true"></div>'}).join('')+'</div></div>':
 dispatchPager(['agenda'],agenda,'Appointments')+table(['Appointment','Work order','Professional','Status','Actions'],agenda.items.map(r=>[text(ztime(s,r.start)),text(name(s,'jobs',r.jobId)),r.teamId?text(name(s,'team',r.teamId)):badge('unassigned'),badge(get(s,'jobs',r.jobId)?.status??r.status),act(r.status==='scheduled'&&button('form:visit-move','Move / assign',r.id),r.status==='scheduled'&&button('form:visit-complete','Complete visit',r.id),r.status==='scheduled'&&button('form:visit-cancel','Cancel',r.id))]),'No visits match this selection.');
 return intro('Schedule & dispatch','Plan visits in '+s.settings.zone+'. Drag in the timeline or open a visit to reschedule using the keyboard.',
  add('visit','Schedule visit')+add('visit-series','Recurring visits'))+
  line('<div class="toolbar">'+inputFilter('date',day)+select('calendar',[['day','Day'],['week','Week'],['month','Month'],['agenda','Agenda · 31 days']],mode)+select('teamFilter',options(s,'team'),tech,'All professionals')+select('jobFilter',[['draft','Draft'],['scheduled','Scheduled'],['assigned','Assigned'],['in_progress','In progress'],['on_hold','On hold']],u.jobFilter,'All job states')+button('calendar-print','Daily dispatch PDF')+button('calendar-printer','Print dispatch…')+'</div>'+grid,'Calendar')+
  line(dispatchPager(['unassigned'],unassigned,'Unassigned visits')+table(['Visit','Work order','Actions'],unassigned.items.map(r=>[text(ztime(s,r.start)),text(name(s,'jobs',r.jobId)),act(button('form:visit-move','Assign',r.id),button('form:visit-cancel','Cancel',r.id))]),'No unassigned visits in this view.'),'Unassigned visits')+
  line(dispatchPager(['unscheduled'],pending,'Unscheduled jobs')+table(['Work order','Customer','State','Action'],pending.items.map(r=>[text(r.title),text(name(s,'customers',r.customerId)),badge(r.status),button('form:visit','Schedule',r.id)]),'Every active job has a visit.'),'Unscheduled work');
}
function profitability(s,u){
 const amt=v=>amountHtml(v,s.settings.currency);
 const money=v=>formatMinor(v,s.settings.currency);
 const fs={from:u.from||null,to:u.to||null,customerId:u.customerFilter||undefined,locationId:u.locationFilter||undefined,category:u.categoryFilter||undefined};
 let groupKeys={customer:'customerId',location:'locationId',category:'category',job:'jobId',professional:'professionalId'};
 let summary; try{summary=financialSummary(s,fs)}catch(e){return intro('Profitability','Reconcile estimates, operational revenue, costs and cash without treating them as one number.')+note(e.message)}
 const rows=s.jobs.filter(r=>(!fs.customerId||r.customerId===fs.customerId)&&(!fs.locationId||r.locationId===fs.locationId)&&(!fs.category||r.category===fs.category)).filter(r=>!fs.from&&!fs.to||r.completedAt&&(!fs.from||fmtDate(s.settings.zone,new Date(r.completedAt))>=fs.from)&&(!fs.to||fmtDate(s.settings.zone,new Date(r.completedAt))<=fs.to)).slice(-200);
 const g=u.group||'job';
 const summaries=new Map();
 const metrics=rows.map(r=>jobMetrics(s,r.id));
 for(const j of metrics){const r=get(s,'jobs',j.jobId);let key=j[groupKeys[g]]??'Unspecified';if(g==='professional'){const pros=[...new Set(s.visits.filter(v=>v.jobId===j.jobId&&v.teamId&&v.status!=='cancelled').map(v=>v.teamId))];key=pros.length===1?pros[0]:pros.length?'Multiple professionals':'Unassigned';}if(!summaries.has(key))summaries.set(key,[]);summaries.get(key).push(j);}
 const boxes=[['Recognized revenue',summary.recognizedRevenueCents],['Actual direct cost',summary.actualCostCents],['Gross result',summary.resultCents],['Net bills issued',summary.billedActivityCents],['Net cash receipts',summary.cashActivityCents],['Outstanding all dates',summary.globalOutstandingCents??sum(receivables(s,{today:fmtDate(s.settings.zone)}),'balanceCents')]];
 const moneyTiles='<div class="tiles">'+boxes.map(([l,n])=>'<div class="metric"><small>'+l+'</small><strong class="num">'+esc(money(n))+'</strong></div>').join('')+'</div>';
 const grouped=[...summaries.entries()].map(([k,a])=>{const label=g==='job'?name(s,'jobs',k):g==='customer'?name(s,'customers',k):g==='location'?name(s,'locations',k):g==='professional'?(get(s,'team',k)?.name??k):k;const rev=sum(a,'revenueCents'),cost=sum(a,'actualCostCents'),margin=rev>0&&cost!=null?(rev-cost)/rev*100:null;return [text(label),text(a.length),amt(sum(a,'estimatedResultCents')),amt(rev),amt(cost),amt(sum(a,'grossResultCents')),text(pct(margin)),amt(sum(a,'unbilledCents'))];});
 return intro('Profitability','Recognized revenue at job completion is not cash collected. Gross result stays unavailable until costs are complete.')+
  line('<div class="toolbar"><span class="helper">From</span>'+inputFilter('from',u.from)+'<span class="helper">Through</span>'+inputFilter('to',u.to)+
  select('customerFilter',options(s,'customers'),u.customerFilter,'All customers')+select('locationFilter',options(s,'locations'),u.locationFilter,'All locations')+
  select('categoryFilter',[...new Set(s.jobs.map(j=>j.category).filter(Boolean))].map(k=>[k,k]),u.categoryFilter,'All service categories')+
  select('group',[['job','By work order'],['customer','By customer'],['location','By location'],['category','By service category'],['professional','By primary professional']],g)+'</div>')+
  moneyTiles+line(table(['Group','Jobs','Estimated result','Revenue','Actual cost','Gross result','Margin','Unbilled'],grouped,'Nothing to compare yet.'),'Results by '+g)+
  note('Rows show at most 200 matching jobs. Multiple professionals are grouped, not double-counted. A dash means a required input is missing. Filtered cash reflects receipt dates; billing issuance, earned revenue and all-date balance are distinct.');
}
function reportFilterSet(key){return supportedReportFilters(key)??['from','to','customerId','locationId','teamId','assetId'];}
export function makeReport(s,u){
 const key=u.reportKey||'daily-dispatch';
 if(key==='builder')return builderReport(s,u);
 const all={from:u.from??'',to:u.to??'',customerId:u.customerFilter??'',locationId:u.locationFilter??'',teamId:u.teamFilter??'',assetId:u.assetFilter??'',vendorId:u.vendorFilter??'',storage:u.storageFilter??'',jobId:u.jobFilter??''};
 return {...report(s,key,Object.fromEntries(reportFilterSet(key).map(k=>[k,all[k]]))),currency:s.settings.currency};
}
export function renderReportTable(rep){return table(rep.columns.map(c=>c.label),rep.rows.slice(0,250).map(r=>rep.columns.map(c=>c.kind==='cents'?amountHtml(r[c.key],rep.currency):c.kind==='percent'?text(pct(r[c.key])):text(r[c.key]))),'No rows match the report filters.');}
function reports(s,u){
 let body,head='', key=u.reportKey||'daily-dispatch';
 const has=k=>key!=='builder'&&reportFilterSet(key).includes(k);
 try{const rp=makeReport(s,u);head=' <span class="badge">'+esc(rp.audience)+'</span> · '+rp.rows.length+' rows'+(rp.context?' · '+esc(rp.context):'');body=(rp.note?note(rp.note):'')+renderReportTable(rp)}catch(e){body=nothing('Set report filters',e.message)}
 const controls=[
  select('reportKey',[...Object.entries(reportKeys),['builder','Custom report builder']],key),
  has('customerId')&&select('customerFilter',options(s,'customers'),u.customerFilter,'All customers / select for external'),
  has('locationId')&&select('locationFilter',options(s,'locations'),u.locationFilter,'All locations'),
  has('jobId')&&select('jobFilter',options(s,'jobs'),u.jobFilter,'All work orders'),
  has('assetId')&&select('assetFilter',options(s,'assets'),u.assetFilter,'All assets'),
  has('teamId')&&select('teamFilter',options(s,'team'),u.teamFilter,'All professionals'),
  has('vendorId')&&select('vendorFilter',s.vendors?options(s,'vendors'):[],u.vendorFilter,'All suppliers'),
  has('storage')&&select('storageFilter',stockLocations(s).map(n=>[n,n]),u.storageFilter,'All storage locations'),
  has('from')&&('<label>From '+inputFilter('from',u.from)+'</label>'),
  has('to')&&('<label>Through '+inputFilter('to',u.to)+'</label>')
 ].filter(Boolean).join('');
 return intro('Reports','Filter business reports or produce customer-facing summaries. Internal costs stay out of customer reports.',button('report-csv','Export CSV')+button('report-pdf','Export PDF')+button('report-print','Print…'))+
  line('<div class="toolbar">'+controls+'</div>')+(key==='builder'?renderBuilderPanel(s,u):'')+
  line('<div class="helper">'+head+'</div>'+body,reportKeys[key]??'Custom report')+
  note('Screen preview shows up to 250 rows. Exports retain the report scope; CSV monetary columns use exact integer minor units, marked in the header.');
}
export function details(s,key,id){
 const amt=v=>amountHtml(v,s.settings.currency);
 const money=v=>formatMinor(v,s.settings.currency);
 const row=get(s,key,id);
 if(!row)return {title:'Record not found',html:nothing('Unavailable','The record could not be loaded.')};
 const desc=[];
 const list=(label,value)=>{if(value!=null&&value!=='')desc.push([text(label),text(value)])};
 const rows=(v)=>v.filter(x=>x!==null);
 const link=(label,key,id)=>{if(id)desc.push([text(label),button('detail:'+key,name(s,key,id),id)])};
 const render=(a)=>table(['Field','Details'],a);
 list('Name',row.name??row.title??row.reference);
 list('Status',nice(row.status??(row.archivedAt?'archived':null)));link('Customer','customers',row.customerId);link('Location','locations',row.locationId);
 link('Request','requests',row.requestId);link('Estimate','estimates',row.estimateId);link('Work order','jobs',row.jobId);link('Asset','assets',row.assetId);
 for(const [k,l] of [['description','Request details'],['notes','Internal notes'],['scope','Scope'],['address','Address'],['serial','Serial number'],['warranty','Warranty information'],['completionNote','Completion'],['reference','Reference'],['source','Source'],['note','Record note'],['acknowledgment','Acknowledged by']])list(l,typeof row[k]==='object'?row[k]?.name:row[k]);
 if(row.amountCents!=null)list('Amount',money(row.amountCents));
 if(row.estimatedCostCents!=null)list('Estimated cost',money(row.estimatedCostCents));
 let more='',actions='';
 switch(key){
 case 'jobs':{
   const m=jobMetrics(s,id);
   more=line(render([['Estimated result',amt(m.estimatedResultCents)],['Actual direct cost',amt(m.actualCostCents)],['Recognized revenue',amt(m.revenueCents)],['Gross result',amt(m.grossResultCents)],['Outstanding',amt(m.outstandingCents)]]),'Job economics')+
    line(table(['Status','Recorded','Reason'],(row.statusHistory??[]).map(h=>[badge(h.status),text(ztime(s,h.at)),text(h.note)])),'Lifecycle history')+
    line(table(['Scheduled visit','Assigned to','Action'],s.visits.filter(v=>v.jobId===id).map(v=>[text(ztime(s,v.start)),text(name(s,'team',v.teamId)),v.status!=='scheduled'?badge(v.status):act(button('form:visit-move','Move / assign',v.id),button('form:visit-complete','Complete visit',v.id),button('form:visit-cancel','Cancel',v.id))])),'Multi-visit history');
   actions=act(button('form:job-transition','Change status',id),button('form:job-correct','Correct job',id),button('form:job-checklist','Checklist',id),button('form:expense','Add cost',id),button('confirm:cost.complete','Mark cost review complete',id),!['completed','billed','cancelled'].includes(row.status)&&button('form:visit','Schedule visit',id),row.status==='in_progress'&&button('form:job-complete','Record completion',id),row.status==='completed'&&button('form:invoice','Record bill',id));
   break;
 }
 case 'catalog':
   list('Type',nice(row.kind));list('SKU',row.sku);list('Unit',row.unit);list('Category',row.category);
   list('Unit cost',money(row.costCents));list('Selling price',money(row.priceCents));
   list('Low-stock threshold',row.minimum);list('Estimated minutes',row.estimatedMinutes);
   actions=button('form:catalog-edit','Edit catalog item',id);break;
 case 'customers':
   list('Type',nice(row.kind));list('Billing address',row.billingAddress);
   if(!row.archivedAt)actions=button('form:customer-edit','Edit customer',id);
   more=line(table(['Location','Address','Actions'],s.locations.filter(l=>l.customerId===id).map(l=>[text(l.name),text(l.address),button('detail:locations','Open',l.id)])),'Locations')+line(table(['Contact','Email','Phone'],(row.contacts??[]).map(x=>[text(x.name),text(x.email),text(x.phone)])),'Contacts');break;
 case 'estimates':more=(row.quote?note(row.quoteSelection?'Accepted: '+quoteGroups(row.quote).map(g=>g.label+': '+g.options.find(o=>row.quoteSelection.options.includes(o.id)).label).join(' · '):'Base scope only below; compare options for customer totals.'):'')+line(table(['Line','Quantity','Unit price','Unit cost'],(row.lines??[]).map(x=>[text(x.description),text(x.quantity),amt(x.unitPriceCents),amt(x.unitCostCents)])),'Line items')+line(render([['Subtotal',amt(row.subtotalCents)],['Tax (entered rate)',amt(row.taxCents)],['Customer total',amt(row.totalCents)],['Recorded revisions',text(row.revisions?.length??0)]]),'Estimate totals');actions=(!row.quote||row.status!=='draft')?button('print-estimate','PDF / print',id):button('quote-accept','Compare & select',id);break;
 case 'inspections':actions=button('print-inspection','PDF / print',id);more=line(table(['Answer','Value'],inspectionVisibleFields(row.templateFields??[],row.values).map(f=>{let v=row.values?.[f.key];return [text(f.label),text(Array.isArray(v)?v.length+' attachment(s)':v)]})),'Inspection answers');break;
 case 'assets':more=line(table(['Work order','Status','Open'],s.jobs.filter(j=>j.assetId===id).map(j=>[text(j.title),badge(j.status),button('detail:jobs','Open',j.id)])),'Service history');break;
 }
 if(['customers','locations','requests','jobs','assets','inspections'].includes(key)){
   const related=s.attachments.filter(a=>a.entityType===key&&a.entityId===id);
   more+=line(table(['File','Size','Action'],related.map(a=>[text(a.name),text(Math.ceil(a.size/1024)+' KB'),button('save-attachment','Save a copy',a.id)]))+'<div class="spacer">'+button('add-attachment','Add photo or PDF',id,'tiny',' data-entity="'+esc(key)+'"')+'</div>','Attachments');
 }
 return {title:row.title??row.name??row.reference??'Record details',html:(actions?'<div class="spacer">'+actions+'</div>':'')+line(render(desc))+more};
}

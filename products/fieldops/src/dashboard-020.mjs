import {analyticsSupplementValues} from './domain/analytics-030.mjs';
import {currencyExponent,formatMinor} from './domain/currency-030.mjs';
import {summarizeDashboard,validDay,SHIFT} from './domain/dashboard-020.mjs';

const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const int=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const moneyText=(n,code)=>n==null?'Not available':formatMinor(n,code).replace(/^-/, '−');
const hours=n=>n==null?'Not available':((n/60).toFixed(1)+' h');
const pct=n=>n==null?'Not available':n.toFixed(1)+'%';
const stamp=d=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'}).format(new Date(d+'T12:00:00Z'));
const time=(value,zone)=>value?new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value)):'—';
const btn=(label,action,id='',className='tiny',aria='')=>'<button type="button" class="button '+className+'" data-act="'+escape(action)+'"'+(id?' data-id="'+escape(id)+'"':'')+(aria?' aria-label="'+escape(aria)+'"':'')+'>'+escape(label)+'</button>';
const jump=(label,id)=>btn(label,'dash020',id);
const formatRange=(a,b)=>a===b?stamp(a):stamp(a)+'–'+stamp(b);
const dateField=(label,name,v)=>'<label>'+label+'<input type="date" data-filter="'+name+'" class="filter" min="1901-01-01" max="9998-12-31" value="'+escape(v??'')+'"></label>';
const table=(caption,cols,rows)=>rows.length?'<div class="table-wrap" tabindex="0" role="region" aria-label="'+escape(caption)+'"><table><caption>'+escape(caption)+'</caption><thead><tr>'+cols.map(h=>'<th scope="col">'+escape(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="dash-empty">No records match this view.</p>';

const boxes=[
 ['Appointments','appts','Open appointments'],
 ['Unassigned visits','unassigned','Review assignments'],
 ['Open requests','open','Review inbox'],
 ['Overdue work','overdue','Review jobs'],
 ['Completed, unbilled','unbilled','Review work'],
 ['Outstanding balance','ar','Review balance']
];

function details(r,key,money){
 const config=boxes.find(x=>x[1]===key);
 if(!config&&!['capacity','completed','finance'].includes(key))return '';
 const name=config?.[0]??{capacity:'Capacity by professional',completed:'Completed work orders',finance:'Financial indicators and their periods'}[key];
 let rows=[], cols=[], note='', sourceTables='', destination;
 const job=id=>r.jobs.get(id)?.title??'Work order';
 if(key==='appts'||key==='unassigned'){
  cols=['Appointment start','Work order','Professional','Status','Action'];
  rows=r[key].slice(0,40).map(v=>[escape(time(v.start,r.zone)),escape(job(v.jobId)),escape(r.people.get(v.teamId)?.name??'Unassigned'),escape(v.status),btn('Open work order','detail:jobs',v.jobId)]);
  note='Non-cancelled appointments overlapping '+r.day+' in '+r.zone+'. Unassigned excludes completed appointments.';destination=['Dispatch','schedule'];
 }else if(key==='open'){
  cols=['Request','Priority','Follow up','Action'];rows=r.open.slice(0,40).map(x=>[escape(x.title),escape(x.priority),escape(x.followUpDate||'—'),btn('Open request','detail:requests',x.id)]);
  note='Current open and follow-up requests, regardless of the analytics period.';destination=['Requests','requests'];
 }else if(key==='ar'){
  cols=['Document','Due','Billed net','Receipts net','Balance','Action'];rows=r.ar.slice(0,40).map(x=>[escape(x.reference),escape(x.dueDate||'—'),money(x.billedCents),money(x.receivedCents),money(x.balanceCents),btn('Open billing document','detail:invoices',x.id)]);
  note='As of the latest saved data across all posted documents, net of credits and receipt reversals. Credits and balances are not cash activity for the selected period.';destination=['Billing & receipts','billing'];
 }else if(key==='unbilled'){
  cols=['Work order','Operational revenue','Billed net','Unbilled','Action'];rows=r.unbilled.slice(0,40).map(x=>[escape(job(x.jobId)),money(x.revenueCents),money(x.billedCents),money(x.unbilledCents),btn('Open work order','detail:jobs',x.jobId)]);
  note='Completed work with a known positive unbilled amount. Work lacking a known revenue value is not treated as zero.';destination=['Work orders','jobs'];
 }else if(key==='overdue'||key==='completed'){
  cols=['Work order','Status','Completion','Action'];rows=(key==='overdue'?r.overdue:r.completedCurrent).slice(0,40).map(x=>[escape(x.title),escape(x.status),escape(time(x.completedAt,r.zone)),btn('Open work order','detail:jobs',x.id)]);
  note=key==='overdue'?'Current open work with a past uncompleted visit or a past maintenance due date.':'Work orders completed in the selected period by workspace-local completion date.'; destination=['Work orders','jobs'];
 }else if(key==='capacity'){
  cols=['Professional','Net working time','Occupied within work hours','Outside available windows','Action'];
  rows=r.currentCapacity.rows.slice(0,40).map(x=>[escape(x.name),hours(x.available),hours(x.occupied),hours(x.outside),btn('Open professional','detail:team',x.id)]);
  note='Capacity uses working hours minus time off. Occupied time includes visit travel buffers, unions overlapping intervals and does not count unavailable time as capacity. Working hours are the current configured hours, not an immutable historical schedule.';destination=['Capacity planner','planning'];
 }else{
  cols=['Period signal','Current','Previous'];rows=financeMeasures.map(([label,id])=>[escape(label),money(r.current[id]),money(r.prior[id])]);
  note='Operational revenue is based on completed work, net of active discounts. Gross result remains unavailable with incomplete inputs. Billing and receipts use posting dates and need not reconcile to completion-date revenue.';destination=['Profitability','profit'];
  const recognized=r.completedCurrent.slice(0,40).map(j=>{const m=r.metricsByJob.get(j.id);return [btn(j.title,'detail:jobs',j.id),escape(time(j.completedAt,r.zone)),money(m?.revenueCents),money(m?.actualCostCents),money(m?.grossResultCents)];});
  const postings=(values,target,minus)=>values.slice(0,40).map(v=>[btn(v.reference||v.id,'detail:'+target,v.id),escape(v.kind),escape(time(v.at,r.zone)),money(minus===v.kind?-v.amountCents:v.amountCents)]);
  const ledger=['Reference','Posting type','Posted (workspace time)','Net amount'];
  sourceTables='<div class="dash-finance-sources"><p>Source records for the selected period (up to 40 per table).</p>'+
   table('Completed work contributing operational revenue',['Work order','Completed','Operational revenue','Reviewed cost','Gross result'],recognized)+
   table('Net billing activity postings',ledger,postings(r.billedCurrent,'invoices','credit'))+
   table('Net receipt activity postings',ledger,postings(r.cashCurrent,'receipts','reversal'))+'</div>';
 }
 const count=r[key]?.length??(key==='capacity'?r.currentCapacity.rows.length:key==='completed'?r.completedCurrent.length:rows.length);
 return '<section class="panel dash-detail" aria-labelledby="dash020-detail-title"><div class="dash-panel-head"><h2 id="dash020-detail-title" tabindex="-1">'+escape(name)+'</h2>'+jump('Close details','close')+'</div><p>'+escape(note)+'</p>'+table(name+' details',cols,rows)+sourceTables+(count>40?'<p>Showing 40 of '+int.format(count)+' records. Open the full workspace view to continue.</p>':'')+'<div class="toolbar dash-detail-actions">'+btn(destination[0],'page:'+destination[1])+'</div></section>';
}
const financeMeasures=[['Operational revenue','recognizedRevenueCents'],['Net billing activity','billedActivityCents'],['Net receipt activity','cashActivityCents'],['Gross result','resultCents']];
const financeKeys=financeMeasures.slice(0,3);
const operationsKeys=[['Visits starting','visits'],['Those completed','complete']];

function renderChart(r,title,keys,format,limit='',exact=format){
 const {trend}=r;
 const vals=trend.flatMap(x=>keys.map(([,k])=>x[k])).filter(x=>x!=null);
 const min=Math.min(0,...vals), max=Math.max(1,...vals), gx=84, wide=502, top=14, tall=108;
 const y=n=>+(top+(max-n)/(max-min)*tall).toFixed(1);
 const group=wide/trend.length, bw=Math.min(17,(group-14)/keys.length);
 const bars=trend.map((row,i)=>keys.map(([,k],j)=>{
   const v=row[k];if(v==null)return '';
   const x=+(gx+(i+.5)*group+((j-keys.length/2)*bw)).toFixed(1);
   return '<rect class="dash-series-'+j+'" x="'+x+'" y="'+(Math.min(y(0),y(v))-(v===0?.5:0))+'" width="'+(bw-2)+'" height="'+Math.max(1,Math.abs(y(v)-y(0)))+'"></rect>';
 }).join('')).join('');
 const labels=trend.map((row,i)=>'<text x="'+(gx+(i+.5)*group).toFixed(1)+'" y="146" text-anchor="middle">'+escape(stamp(row.from))+'</text>').join('');
 const rows=trend.map(x=>[escape(formatRange(x.from,x.to)),...keys.map(([,k])=>escape(x[k]==null?'Not available':exact(x[k])))]);
 const axis=x=>escape(format(x));
 return '<section class="panel dash-chart"><h2>'+escape(title)+'</h2><p>'+escape(limit)+'</p>'+
  '<ul class="dash-legend">'+keys.map(([n],i)=>'<li><span aria-hidden="true" class="dash-key dash-series-'+i+'"></span>'+escape(n)+'</li>').join('')+'</ul>'+
  '<svg aria-hidden="true" viewBox="0 0 605 156" class="dash-chart-svg">'+
   '<line class="dash-gridline" x1="'+gx+'" y1="'+y(max)+'" x2="588" y2="'+y(max)+'"></line>'+
   '<line class="dash-zero" x1="'+gx+'" y1="'+y(0)+'" x2="588" y2="'+y(0)+'"></line>'+
   '<text x="78" y="'+(y(max)+4)+'" text-anchor="end">'+axis(max)+'</text>'+
   '<text x="78" y="'+(y(0)+4)+'" text-anchor="end">'+axis(0)+'</text>'+
   (min<0?'<text x="78" y="'+(y(min)+4)+'" text-anchor="end">'+axis(min)+'</text>':'')+
   bars+labels+'</svg><details><summary>Exact values for '+escape(title.toLowerCase())+'</summary>'+table(title,['Start–end',...keys.map(([n])=>n)],rows)+'</details></section>';
}

export function renderDashboard020(s,u,today){
 const code=s.settings.currency||'USD',money=n=>moneyText(n,code);
 const compact=new Intl.NumberFormat('en-US',{style:'currency',currency:code,notation:'compact',maximumFractionDigits:1});
 const selected=u.dashRange==='custom'?'custom':u.dashRange==='28'?'28':'7';
 const day=validDay(u.dashDate)?u.dashDate:today;
 const controls='<div class="dash-controls">'+dateField('Dispatch date','dashDate',day)+'</div>';
 const header='<header class="page-head dash-head"><div><span class="eyebrow">Field operations</span><h1 id="dash020-title" tabindex="-1">Dispatch overview</h1><p>Review the work that needs action, then compare operating and financial trends.</p></div><div class="toolbar">'+controls+btn('New work order','form:job','','primary')+'</div></header>';
 const ranges='<div class="dash-controls"><label>Analytics period<select class="filter" data-filter="dashRange">'+
  [['7','Last 7 days'],['28','Last 28 days'],['custom','Custom (1–31 days)']].map(([k,t])=>'<option value="'+k+'"'+(k===selected?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
  (selected==='custom'?dateField('Period starts','dashFrom',u.dashFrom||SHIFT(today,-6))+dateField('Period ends','dashTo',u.dashTo||today):'')+'</div>';
 let r;
 try{r=summarizeDashboard(s,u,today);}
 catch(e){
  try{r=summarizeDashboard(s,{dashDate:day,dashRange:'7'},today);}
  catch{return header+'<div class="panel">'+ranges+'<p class="dash-empty" role="alert">Dashboard totals are unavailable. Review the source records in the workspace.</p></div>';}
  return header+tiles(r,money)+details(r,u.dashDetail,money)+'<div class="panel">'+ranges+'<p class="dash-empty" role="alert">'+escape(e.message)+'</p></div>';
 }
 const {dates}=r, from=dates.from,to=dates.to;
 const comparisons=[
  ['Work orders completed',r.completedCurrent.length,r.completedPrior.length,int.format,'completed'],
  ['Capacity within work hours',r.currentCapacity.available,r.priorCapacity.available,hours,'capacity'],
  ['Occupied working time',r.currentCapacity.occupied,r.priorCapacity.occupied,hours,'capacity'],
  ['Working capacity used',r.currentCapacity.percent,r.priorCapacity.percent,pct,'capacity'],
  ...financeMeasures.map(([label,key])=>[label,r.current[key],r.prior[key],money,'finance'])
 ].map(([label,a,b,format,drill])=>[escape(label),escape(format(a)),escape(format(b)),btn('View details','dash020',drill,'tiny','View details for '+label)]);
 const cap=r.currentCapacity;
 const fmtRange=(a,b)=>a+' through '+b;
 const notes=(cap.unknown?cap.unknown+' active professionals have no working hours configured; their capacity is excluded. ':'')+
  (r.priorCapacity.unknown?'The same currently configured team roster is used for both periods. ':'')+
  'Capacity is planned, not recorded labor. Gross result is not available when completed work lacks revenue or reviewed costs.';
 let supplemental='';
 try {
  const w=analyticsSupplementValues(s,u,today,r);
  if(w.length)supplemental='<section class="panel" aria-label="Optional analytics"><div class="dash-panel-head"><h2>Analytics supplements</h2>'+btn('Configure supplements','page:analytics')+'</div><div class="dash-supplement-grid">'+
   w.map(x=>'<button type="button" class="metric" data-act="page:analytics"><small>'+escape(x.label)+'</small><strong>'+escape(x.value)+'</strong><span>View intelligence</span></button>').join('')+'</div></section>';
 } catch {}
 return header+tiles(r,money)+details(r,u.dashDetail,money)+supplemental+
  '<section class="panel dash-analysis" aria-labelledby="dash-analysis-title"><div class="dash-panel-head"><div><h2 id="dash-analysis-title">Performance &amp; trends</h2>'+
  '<p><strong>Selected:</strong> '+fmtRange(from,to)+' &nbsp; <strong>Previous:</strong> '+fmtRange(dates.priorFrom,dates.priorTo)+'</p></div>'+ranges+'</div></section>'+
  '<div class="dash-chart-grid">'+renderChart(r,'Operational performance',operationsKeys,int.format,'Visits grouped by local start date. Completion uses current visit status.')+
  renderChart(r,'Financial trends',financeKeys,n=>compact.format(n/10**currencyExponent(code)),'Completion-date revenue, billing activity and cash receipts are separate measures.',money)+'</div>'+
  '<section class="panel dash-compare"><h2>Period comparison</h2>'+table('Operating and financial period comparison',['Measure','Selected period','Previous period','Details'],comparisons)+'<p>'+escape(notes)+'</p></section>'+
  '<section class="panel dash-watch"><h2>Operational watch</h2><p><strong>'+int.format(r.lowStock.length)+'</strong> low-stock locations by material '+btn('Inventory','page:inventory')+' <strong>'+int.format(r.maintenance.length)+'</strong> active maintenance plans due within 14 days or overdue '+btn('Maintenance','page:maintenance')+'</p></section>';
}
function tiles(r,money){
 return '<section class="tiles dash-tiles" aria-label="Six priority indicators">'+boxes.map(([title,key,cta])=>
  '<button class="metric" type="button" data-act="dash020" data-id="'+key+'"><small>'+title+'</small><strong class="num">'+escape(key==='ar'?money(r.outstanding):int.format(r[key].length))+'</strong><span>'+cta+'</span></button>').join('')+'</section>'+
  '<p class="dash-scope">Appointments: '+escape(r.day)+' · Queues and balances: current workspace</p>';
}

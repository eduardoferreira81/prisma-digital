import {localPlanningEstimate,planningSampleMinimum,planningDayMinimum,planningHorizonOptions} from './domain/forecast-040.mjs';
import {formatMinor} from './domain/currency-030.mjs';
import {summarizeAnalytics,widgets,sampleFloor} from './domain/analytics-030.mjs';
import {SHIFT} from './domain/dashboard-020.mjs';

const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
const n=x=>x==null?'Not available':fmt.format(x);
const signed=x=>x==null?'Not available':(x>0?'+':'')+n(x);
const pct=x=>x==null?'Not available':(x*100).toFixed(1)+'%';
const sel=(label,key,values,current)=>'<label>'+escape(label)+'<select class="filter" data-filter="'+escape(key)+'">'+values.map(([v,name])=>'<option value="'+escape(v)+'"'+(v===current?' selected':'')+'>'+escape(name)+'</option>').join('')+'</select></label>';
const date=(label,key,v)=>'<label>'+escape(label)+'<input type="date" class="filter" data-filter="'+escape(key)+'" value="'+escape(v)+'" min="1901-01-01" max="9998-12-31"></label>';
const btn=(label,act,id='',extra='')=>'<button type="button" class="button tiny" data-act="'+escape(act)+'"'+(id?' data-id="'+escape(id)+'"':'')+extra+'>'+escape(label)+'</button>';
const jump=(label,table,id)=>btn(label,'detail:'+table,id);
const page=(label,target)=>btn(label,'page:'+target);
const safeCol=values=>values.map(escape);
const table=(caption,columns,rows)=>rows.length?
 '<div class="table-wrap" tabindex="0" role="region" aria-label="'+escape(caption)+'"><table><caption>'+escape(caption)+'</caption><thead><tr>'+columns.map(x=>'<th scope="col">'+escape(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(c=>'<tr>'+c.map((x,i)=>i===0?'<th scope="row">'+x+'</th>':'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 :'<p class="dash-empty">No matching records.</p>';
const panel=(title,text,body)=>'<section class="panel ana-panel"><h2>'+escape(title)+'</h2><p>'+escape(text)+'</p>'+body+'</section>';
const detail=(title,contents)=>'<details class="ana-detail"><summary>'+escape(title)+'</summary>'+contents+'</details>';
const labelMonth=m=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',year:'numeric'}).format(new Date(m+'-01T12:00:00Z'));

function historyChart(r){
 const max=Math.max(1,...r.monthly.flatMap(m=>[m.completed,m.previousCompleted]).filter(x=>x!==null));
 const width=34, baseline=110;
 const bars=r.monthly.map((m,i)=>{
  const x=30+width*i;
  const draw=(v,dx,cls)=>v==null?'':'<rect class="'+cls+'" x="'+(x+dx)+'" y="'+(baseline-v*90/max)+'" width="8" height="'+Math.max(1,v*90/max)+'"></rect>';
  return draw(m.completed,3,'ana-latest')+draw(m.previousCompleted,14,'ana-earlier')+
   '<text x="'+(x+12)+'" y="127" text-anchor="middle">'+escape(labelMonth(m.month).split(' ')[0])+'</text>';
 }).join('');
 return '<p class="ana-chart-legend"><span>Latest 12 completed months</span><span>Same month a year earlier</span></p><svg class="ana-history" aria-hidden="true" viewBox="0 0 450 137">'+
  '<path class="ana-baseline" d="M 20 110 H 444"></path><path class="ana-axis" d="M 20 20 H 444"></path>'+
  '<text x="17" y="24" text-anchor="end">'+max+'</text><text x="17" y="114" text-anchor="end">0</text>'+bars+'</svg>';
}

function planningPanel(s,u,today){
 const categories=[...new Set(s.jobs.map(j=>j.category||'Uncategorized'))].sort((a,b)=>a.localeCompare(b));
 const category=categories.includes(u.forecastCategory)?u.forecastCategory:'';
 const days=planningHorizonOptions.includes(Number(u.forecastDays))?Number(u.forecastDays):90;
 const planningDay=u.forecastDate||SHIFT(today,1);
 const dayControl='<label>Planning date<input type="date" class="filter" data-filter="forecastDate" min="'+SHIFT(today,1)+'" max="'+SHIFT(today,30)+'" value="'+escape(planningDay)+'"></label>';
 const controls='<div class="dash-controls">'+sel('Service sample','forecastCategory',[['','All services'],...categories.map(name=>[name,name])],category)+
  sel('Historical window','forecastDays',planningHorizonOptions.map(d=>[String(d),'Last '+d+' completed days']),String(days))+dayControl+'</div>';
 let p;try{p=localPlanningEstimate(s,{today,days,category,planningDay});}catch(e){return panel('Planning estimates','Local scenario. No schedule is changed.',controls+'<p role="alert">'+escape(e.message)+'</p>');}
 const candidate=p.duration;
 const evidence='<p><strong>Sample:</strong> '+escape(p.from)+' through '+escape(p.to)+' · '+p.n+' valid durations on '+p.distinctDays+' local completion dates · '+p.invalidDuration+' invalid or missing durations in the period · '+p.missingTime+' matching completed visits cannot be dated.</p>';
 const show=(label,v)=>[label,n(v)+' min'];
 const history=candidate?table('Observed duration estimates',['Measure','Minutes'],[
  show('Median',candidate.median),show('Dispersion (interquartile width)',candidate.iqr),
  ['Middle 50% (P25–P75)',n(candidate.p25)+'–'+n(candidate.p75)],
  ['Planning range (P10–P90)',n(candidate.low)+'–'+n(candidate.high)]
 ].map(safeCol)):'<p><strong>Insufficient historic data.</strong> Requires at least '+planningSampleMinimum+' valid observations on '+planningDayMinimum+' dates. No duration estimate.</p>';
 const forecast=p.scenario?'<p><strong>Modeled appointment capacity:</strong> '+n(p.scenario.low)+'–'+n(p.scenario.high)+' appointments; median-length scenario: '+n(p.scenario.median)+'.</p>':
  '<p><strong>No modeled appointment capacity.</strong> Sufficient duration history and configured working hours are both required.</p>';
 const capacity='<p><strong>'+escape(planningDay)+'</strong> · '+p.knownStaff+' of '+p.staff+' active professionals with recorded hours · '+(p.freeMinutes==null?'free time unavailable':n(p.freeMinutes)+' free minutes')+'.</p>'+forecast;
 return panel('Planning estimates','Use observed values to review scheduling assumptions. No appointments are created or moved.',controls+evidence+history+capacity+
  '<p class="helper">Duration history omits entries over 24 hours. Hours, leave, existing appointments and their travel buffers come from the current schedule. Counts fit same-length jobs into each contiguous free window separately, rounding minutes up. Assumes any listed professional can perform the service; no allowance for new travel, equipment, skill or demand. The empirical range is not a confidence interval, seasonal prediction or guarantee.</p>');
}

export function renderAnalytics030(s,u,today){
 const mode=u.dashRange==='custom'?'custom':u.dashRange==='28'?'28':'7';
 const controls='<div class="dash-controls">'+sel('Activity period','dashRange',[['7','Last 7 days'],['28','Last 28 days'],['custom','Custom (1–31 days)']],mode)+
  (mode==='custom'?date('Starts','dashFrom',u.dashFrom||SHIFT(today,-6))+date('Ends','dashTo',u.dashTo||today):'')+'</div>';
 const header='<header class="page-head"><div><span class="eyebrow">Performance analysis</span><h1>Operational intelligence</h1><p>Compare recorded work, available capacity, quote outcomes and service returns. No estimates are generated from sparse data.</p></div><div class="toolbar">'+controls+'</div></header>';
 let r;try{r=summarizeAnalytics(s,u,today);}catch(e){return header+'<p class="note" role="alert">'+escape(e.message)+'</p>';}
 const money=x=>x==null?'Not available':formatMinor(x,s.settings.currency||'USD');
 const {dates}=r;
 const workNames=new Map(s.jobs.map(j=>[j.id,j.title]));
 const metrics=[
  ['Working capacity used',pct(r.capacity.percent==null?null:r.capacity.percent/100),pct(r.priorCapacity.percent==null?null:r.priorCapacity.percent/100)],
  ['Quote conversion',pct(r.quote.rate),pct(r.priorQuote.rate)],
  ['Returns reported',n(r.returnCosts.reported),n(r.returnCosts.priorReported)],
  ['Work orders now cancelled',n(r.cancelled.count)+' / '+n(r.cancelled.created),n(r.priorCancelled.count)+' / '+n(r.priorCancelled.created)]
 ];
 const tiles='<div class="ana-overview">'+metrics.map(([label,value,last])=>'<article class="metric ana-stat"><small>'+escape(label)+'</small><strong>'+escape(value)+'</strong><span>Previous period: '+escape(last)+'</span></article>').join('')+'</div>';
 const durationTable=(caption,rows,byTeam=false)=>table(caption,['Group','Pairs','Missing duration','Planned (min)','Recorded (min)','Variance (min)','Historical median (min)','Middle 50% (min)'],
  rows.slice(0,40).map(x=>safeCol([byTeam?x.label:x.name,n(x.paired),n(x.omitted),n(x.planned),n(x.actual),signed(x.variance),n(x.medianActual),x.typicalLow==null?'Not available':n(x.typicalLow)+'–'+n(x.typicalHigh)])));
 const matchingVisits=detail('Completed visit source records',table('Completed visit observations',['Work order','Category','Professional','Planned (min)','Recorded (min)'],
  r.visits.slice(0,40).map(v=>[jump(workNames.get(v.jobId)??'Work order','jobs',v.jobId),...safeCol([v.category,v.team,n(v.planned),n(v.actual)])])));
 const productivity=panel('Productivity: planned vs. recorded',
  'Compares completed visits by local completion date. Only paired recorded and planned durations contribute to sums. Medians require at least '+sampleFloor+' pairs within a group; median and middle 50% describe the selected sample so you can review a planning assumption, not a scheduling forecast.',
  durationTable('Duration comparison by category',r.byCategory)+durationTable('Duration comparison by professional',r.byTeam,true)+matchingVisits+
  '<p>Observations without a verified completion timestamp cannot be attributed to a period. Workspace count: '+n(r.lackingCompletionDate)+'. Tables display up to 40 records or groups.</p>');
 const capacity=panel('Staffing utilization and gaps',
  'Working hours less leave is capacity. Scheduled plus travel time inside available windows is occupied; overlap counts once. Current roster and working-hour settings apply to both periods, so later changes can change historical comparison.',
  table('Staff availability',[ 'Professional','Net available (h)','Occupied (h)','Free (h)','Outside available (h)','Utilization'],
   r.capacity.rows.slice(0,40).map(p=>safeCol([p.name,n(p.available==null?null:p.available/60),n(p.occupied==null?null:p.occupied/60),
    n(p.available==null?null:(p.available-p.occupied)/60),n(p.outside==null?null:p.outside/60),pct(p.available?p.occupied/p.available:null)])))+
  '<p>'+n(r.capacity.unknown)+' active professionals have no configured working hours. They are excluded from coverage computations.</p>'+page('Open capacity planner','planning'));
 const conversion=panel('Quote outcome and cancellations',
  'Tracks estimates created during the selected period as distinct records, including later outcomes. Revisions are not new quotes. Converted means a linked work order, not paid revenue. Cancellation counts describe the current status of work orders created in each period.',
  table('Quote cohorts',['Measure','Selected','Previous'],[
   ['Estimates created',n(r.quote.total),n(r.priorQuote.total)],
   ['Converted to work order',n(r.quote.converted),n(r.priorQuote.converted)],
   ['Accepted, not converted',n(r.quote.awaitingConversion),n(r.priorQuote.awaitingConversion)],
   ['Conversion rate',pct(r.quote.rate),pct(r.priorQuote.rate)]
  ].map(safeCol))+detail('Selected quote source records',table('Estimates in this period',['Estimate','Created','Current status','Work order'],
   r.quote.rows.slice(0,40).map(e=>[jump(e.title,'estimates',e.id),escape(String(e.createdAt??'')),escape(e.status),e.jobId?jump('Open work order','jobs',e.jobId):'—'])))+page('Open estimates','estimates'));
 const returns=panel('Warranty-linked returns and rework',
  'Counts returns by reported date. A link to a recorded warranty is not a coverage decision. These costs are part of the same work-order ledger: do not add them again to profitability.',
  '<p><strong>'+n(r.returnCosts.linkedWarranty)+'</strong> linked to recorded warranties · <strong>'+n(r.returnCosts.reviewed)+'</strong> fully reviewed · Known ledger costs: <strong>'+escape(money(r.returnCosts.knownCost))+'</strong> · Reviewed total: <strong>'+escape(money(r.returnCosts.reviewedCost))+'</strong></p>'+
  table('Service returns reported in this period',['Return','Original category','Reported','Warranty record','Status','Known cost','Open job'],
   r.returns.slice(0,40).map(a=>[...safeCol([a.reference,a.category,a.reportedOn,a.warrantyId?'Linked':'Not linked',a.status,money(a.knownCost)]),jump('Open return order','jobs',a.jobId)]))+
  '<p><strong>'+n(r.activeWarranties)+'</strong> currently dated warranty records · <strong>'+n(r.expiringWarranties.length)+'</strong> end in the next 30 days (including today).</p>'+
  detail('Recorded warranty ends',table('Warranty records ending in 30 days',['Reference','Recorded end','Original job'],
   r.expiringWarranties.slice(0,40).map(w=>[...safeCol([w.reference,w.end]),jump(workNames.get(w.jobId)??'Open original job','jobs',w.jobId)])))+page('Open service assurance','assurance'));
 const earnings=panel('Profitability by group',
  'Uses completed work grouped by category, customer or assigned professional. Jobs involving multiple professionals count once under Shared work, not as individual revenue. Direct cost must be reviewed before gross result and gross margin are shown; gross result is not cash or accounting income.',
  '<div class="dash-controls">'+sel('Group profitability','anaGroup',[['category','Service category'],['customer','Customer'],['professional','Assigned professional']],r.groupsBy)+'</div>'+
  table('Selected period profitability',['Group','Orders','Revenue','Reviewed direct cost','Gross result','Margin','Incomplete costs'],
   r.earnings.slice(0,40).map(g=>safeCol([g.label,n(g.count),money(g.revenue),money(g.cost),money(g.result),pct(g.margin),n(g.missingCost)])))+page('Open Profitability','profit'));
 const history=panel('Monthly history and data gaps',
  'The latest 12 completed calendar months are compared with their prior-year counterpart. A blank history period predates the first recorded event of that type and does not imply zero activity. No seasonal forecast is produced.',
  historyChart(r)+detail('Exact values and missing months',table('Monthly work history',['Month','Orders created','Orders completed','Prior-year completions','Returns reported'],
   r.monthly.map(m=>safeCol([labelMonth(m.month),n(m.started),n(m.completed),n(m.previousCompleted),n(m.returns)])))));
 const picks=s.settings.analyticsWidgets??[];
 const supplemental=panel('Overview supplements',
  'Optional cards use the Overview analytics period. Changing a card never replaces the six priority indicators.',
  '<ul class="ana-choices">'+Object.entries(widgets).map(([key,label])=>{
   const shown=picks.includes(key);return '<li><span>'+escape(label)+'</span>'+btn(shown?'Remove':'Add to Overview','analytics-widget',key,
    ' data-visible="'+String(!shown)+'" aria-label="'+escape((shown?'Remove ':'Add ')+label)+'"')+'</li>';
  }).join('')+'</ul>'+page('Open Overview','overview'));
 return header+'<p class="dash-scope">Selected '+escape(dates.from)+' through '+escape(dates.to)+' · Previous '+escape(dates.priorFrom)+' through '+escape(dates.priorTo)+'</p>'+
  tiles+planningPanel(s,u,today)+productivity+capacity+conversion+returns+earnings+history+supplemental;
}

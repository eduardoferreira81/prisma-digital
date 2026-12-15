import {localDay,periodInstants,workspaceTimeZone} from './periods.mjs';
// Prisma Billable. Monetary amounts are integer cents; durations are integer ms.
const H=3_600_000, LIMIT=BigInt(Number.MAX_SAFE_INTEGER);
function integer(x,label='value',min=0){if(!Number.isSafeInteger(x)||x<min)throw new RangeError('Invalid '+label);return x}
function big(x,label){return BigInt(integer(x,label))}
function num(x){if(x>LIMIT||x<-LIMIT)throw new RangeError('Financial value is outside the supported range');return Number(x)}
function half(n,d){if(d<=0n)throw new RangeError('Invalid denominator');return n<0n?-half(-n,d):(2n*n+d)/(2n*d)}
function ceil(n,d){if(d<=0n)throw new RangeError('Invalid denominator');return (n+d-1n)/d}
function plus(a,b){return num(BigInt(a)+BigInt(b))}
function id(x){if(typeof x!=='string'||!x.trim())throw new TypeError('Missing source identifier');return x}
function entriesById(rows,name){const m=new Map();for(const x of rows??[]){const k=id(x.id);if(m.has(k))throw Error('Duplicate '+name+' identifier');m.set(k,x)}return m}
function date(x){if(typeof x!=='string'||!/^\d{4}-\d\d-\d\d$/.test(x))throw Error('Invalid date');const d=new Date(x+'T00:00:00.000Z');if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==x)throw Error('Invalid date');return x}
const group=p=>p?.pricing??'hourly';
const contracts=p=>p?.contractCents??p?.fixedCents??null;
const duration=e=>integer(e.durationMs??(e.endMs-e.startMs),'duration');
const rank=(e,p)=>e.billable===true&&group(p)==='hourly';
const usable=e=>e.review!==true&&e.needsReview!==true&&e.reviewRequired!==true&&!e.reviewReason;
export const HOUR_MS=H;
export function workAmount(durationMs,rateCents){return num(half(big(durationMs,'duration')*big(rateCents,'rate'),BigInt(H)))}
export function roundedDuration(ms,incrementMs=0,mode='nearest'){
 integer(ms,'duration');integer(incrementMs,'rounding increment');
 if(!['nearest','up','down'].includes(mode))throw Error('Unknown rounding policy');
 if(!incrementMs)return ms;
 const d=BigInt(incrementMs),n=BigInt(ms);
 return num((mode==='nearest'?half(n,d):mode==='up'?ceil(n,d):n/d)*d);
}
// Each array consists of {from, rateCents?, costRateCents?}. Rates and costs
// resolve independently: explicit > activity > project > client > default.
export function snapshotRates(onDate,{override={},activity=[],project=[],client=[],defaults=[]}={}){
 date(onDate);
 const output={};
 for(const field of ['rateCents','costRateCents']){
   let resolved=null;
   for(const level of [override,activity,project,client,defaults]){
     const candidates=Array.isArray(level)?level:[{from:'0000-01-01',...level}];
     const r=candidates.filter(x=>x[field]!=null&&date(x.from)<=onDate)
       .sort((a,b)=>a.from.localeCompare(b.from)).at(-1);
     if(r){resolved=integer(r[field],field);break}
   }
   output[field]=resolved;
 }
 return output;
}
function bounds(e){
 if(e.startMs==null&&e.endMs==null)return null;
 integer(e.startMs,'time start');integer(e.endMs,'time end');
 if(e.endMs<=e.startMs||e.endMs-e.startMs<duration(e))throw Error('Invalid time interval');
 return [e.startMs,e.endMs];
}
function segments(e){
 const d=duration(e), boundary=bounds(e), given=e.intervals;
 if(given!=null&&!Array.isArray(given))throw Error('Invalid time intervals');
 if(!given?.length)return boundary?[{startMs:boundary[0],endMs:boundary[1],duration:d}]:[];
 let total=0,last=-1;
 const rows=given.map(x=>{
   integer(x.startMs,'interval start');integer(x.endMs,'interval end');
   if(x.startMs<last||x.endMs<=x.startMs||boundary&&(x.startMs<boundary[0]||x.endMs>boundary[1]))throw Error('Invalid paused time intervals');
   last=x.endMs;total=plus(total,x.endMs-x.startMs);
   return {...x,duration:x.endMs-x.startMs};
 });
 if(total!==d)throw Error('Paused intervals do not match worked duration');
 return rows;
}
function overlaps(rows,byId){
 const intervals=[];
 for(const e of rows)if(duration(e)>0&&usable(e))for(const b of byId.get(e.id))if(b.duration>0)intervals.push({e,s:b.startMs,t:b.endMs});
 intervals.sort((a,b)=>a.s-b.s||a.t-b.t);
 const bad=new Set();
 let high=null;
 for(const x of intervals){if(high&&x.s<high.t){bad.add(x.e.id);bad.add(high.e.id)}if(!high||x.t>high.t)high=x}
 return bad;
}
function scopeParts(e,segments,spans,from,to){
 const d=duration(e);
 if(!from&&!to)return [[0,d]];
 if(!segments.length){
   const when=e.date??e.localDate;
   return when!=null&&inDate(when,from,to)?[[0,d]]:[];
 }
 const until=t=>segments.reduce((sum,x)=>{
   const span=x.endMs-x.startMs,n=Math.max(0,Math.min(x.endMs,t)-x.startMs);
   const part=!n?0:n===span?x.duration:x.duration===span?n:num(half(BigInt(x.duration)*BigInt(n),BigInt(span)));
   return plus(sum,part);
 },0);
 const first=segments[0].startMs,last=segments.at(-1).endMs;
 return spans.filter(([lo,hi])=>first<hi&&last>lo).map(([lo,hi])=>[lo<=first?0:until(lo),hi>=last?d:until(hi)]).filter(([a,b])=>b>a);
}
export function validateFinance(workspace){
 const projects=entriesById(workspace.projects,'project');
 const entries=entriesById(workspace.entries,'time');
 const expenses=entriesById(workspace.expenses,'expense');
 const invoices=entriesById(workspace.invoices,'invoice');
 const currency=workspace.settings?.currency;
 const sameCurrency=x=>{if(x.currency!=null&&x.currency!==currency)throw Error('Currency does not match this workspace')};
 const byId=new Map([...entries.values()].map(e=>[e.id,segments(e)]));
 const blocked=overlaps(entries.values(),byId);
 const allocated=new Map(), netReceipts=new Map(), receiptsSeen=new Set(), postingHistory=new Map();
 const source=(key,max,wanted)=>{
   const previous=allocated.get(key)??0,next=plus(previous,wanted);
   if(next>max)throw Error('Duplicate or excessive charge for '+key);
   allocated.set(key,next);
 };
 const recordAllocation=(inv,key,max,value)=>{
   if(!inv.voided)source(key,max,value);
   if(inv.voided&&!inv.voidDate)return;
   let ledger=postingHistory.get(key);
   if(!ledger){ledger={max,days:new Map()};postingHistory.set(key,ledger)}
   ledger.days.set(inv.date,(ledger.days.get(inv.date)??0n)+BigInt(value));
   if(inv.voidDate)ledger.days.set(inv.voidDate,(ledger.days.get(inv.voidDate)??0n)-BigInt(value));
 };
 for(const p of projects.values()){
   sameCurrency(p);
   if(!['hourly','fixed','nonbillable'].includes(group(p)))throw Error('Invalid pricing policy');
   if(contracts(p)!=null)integer(contracts(p),'contract amount');
   if(p.revenueDate!=null&&p.revenueDate!=='')date(p.revenueDate);
   if(p.hourBudgetMs!=null)integer(p.hourBudgetMs,'hours budget');
   if(p.costBudgetCents!=null)integer(p.costBudgetCents,'cost budget');
 }
 for(const e of entries.values()){
   sameCurrency(e);
   duration(e);
   if(e.projectId&&!projects.has(e.projectId))throw Error('Unknown project on time entry');
   if(e.rateCents!=null)integer(e.rateCents,'historical rate');
   if(e.costRateCents!=null)integer(e.costRateCents,'historical cost rate');
   if(e.roundedMs!=null)integer(e.roundedMs,'rounded duration');
   if(e.date!=null)date(e.date);
   if(e.localDate!=null)date(e.localDate);
 }
 for(const e of expenses.values()){
   sameCurrency(e);
   if(!projects.has(e.projectId))throw Error('Unknown project on expense');
   date(e.date);integer(e.cents,'expense amount');
 }
 for(const inv of invoices.values()){
   sameCurrency(inv);
   const project=projects.get(inv.projectId);
   if(!project)throw Error('Unknown project on invoice');
   date(inv.date);
   if(inv.voidDate!=null&&(!inv.voided||date(inv.voidDate)<inv.date))throw Error('Invalid invoice reversal date');
   if(inv.dueDate!=null&&inv.dueDate!==''&&date(inv.dueDate)<inv.date)throw Error('Due date precedes invoice');
   if(!Array.isArray(inv.lines)||!inv.lines.length)throw Error('Invoice must have source lines');
   let gross=0;
   for(const l of inv.lines){
     sameCurrency(l);
     const amount=integer(l.cents,'invoice line',1);
     gross=plus(gross,amount);
     if(l.kind==='time'){
       const e=entries.get(l.sourceId);
       if(!e||e.projectId!==inv.projectId||!rank(e,project)||e.rateCents==null)throw Error('Time entry is not eligible for charging');
       if(!inv.voided) {
         if(!usable(e)||blocked.has(e.id))throw Error('Review time before charging an overlap or ambiguous entry');
       }
       recordAllocation(inv,'time:'+e.id,workAmount(e.roundedMs??duration(e),e.rateCents),amount);
     }else if(l.kind==='expense'){
       const e=expenses.get(l.sourceId);
       if(!e||e.projectId!==inv.projectId||e.reimbursable!==true)throw Error('Expense is not eligible for charging');
       recordAllocation(inv,'expense:'+e.id,e.cents,amount);
     }else if(l.kind==='fixed'){
       if(group(project)!=='fixed'||contracts(project)==null||l.sourceId!==project.id)throw Error('Invalid fixed contract allocation');
       recordAllocation(inv,'fixed:'+project.id,contracts(project),amount);
     }else throw Error('Unknown invoice line type');
   }
   const discount=integer(inv.discountCents??0,'discount');
   if(discount>gross)throw Error('Discount exceeds invoice');
   let net=0;
   const original=new Map(), offsets=new Map();
   for(const r of inv.receipts??[]){
     sameCurrency(r);
     const rid=id(r.id);if(receiptsSeen.has(rid))throw Error('Duplicate receipt identifier');receiptsSeen.add(rid);
     const at=date(r.date);if(at<inv.date||inv.voidDate!=null&&at>inv.voidDate)throw Error('Receipt is outside the invoice lifetime');
     const cents=integer(r.cents,'receipt amount',-Number.MAX_SAFE_INTEGER);
     if(r.reversesId!=null){
       const base=original.get(r.reversesId);
       if(!base||at<base.date||cents>=0)throw Error('Invalid receipt reversal');
       const total=plus(offsets.get(base.id)??0,-cents);
       if(total>base.cents)throw Error('Receipt reversal exceeds its posting');
       offsets.set(base.id,total);
     }else{
       if(cents<=0)throw Error('Receipt amount must be positive');
       original.set(rid,r);
     }
     net=plus(net,cents);
   }
   if(inv.voided&&net!==0)throw Error('Reverse receipts before voiding an invoice');
   netReceipts.set(inv.id,net);
 }
 for(const {max,days} of postingHistory.values()){
   let running=0n;
   for(const k of [...days.keys()].sort()){
     running+=days.get(k);
     if(running<0n||running>BigInt(max))throw Error('Duplicate or excessive charge in posting history');
   }
 }
 return {projects,entries,expenses,invoices,allocated,netReceipts,blocked,byId,timeZone:workspaceTimeZone(workspace)};
}
function inDate(s,from,to){return (!from||s>=from)&&(!to||s<=to)}
function projectScope(project,scope){return (!scope.projectId||project?.id===scope.projectId)&&(!scope.clientId||project?.clientId===scope.clientId)}
// Period selection clips positioned work to workspace-local boundaries; historical hourly value uses
// the fraction of the stored rounded billable duration falling in that period.
// Fixed revenue is attributed to the full project/lifetime, OR to a period
// containing explicit revenueDate. Unassigned overlapping time is reviewed,
// not assigned arbitrarily to one client or used twice.
export function financials(workspace,scope={}){return calculate(validateFinance(workspace),scope)}
export function financeView(workspace){const checked=validateFinance(workspace);return (scope={})=>calculate(checked,scope)}
// Use identical clipping and integer rounding for reports/financials. Positions
// are preserved and are never fabricated for duration-only entries.
export function entryPeriodSlice(entry,scope={},zone='UTC'){
 const {from,to}=scope,spans=periodInstants(from,to,zone);
 const pieces=segments(entry),offsets=scopeParts(entry,pieces,spans,from,to);
 let firstInstant=null;
 for(const [lo,hi] of spans){
  const first=pieces.find(x=>x.startMs<hi&&x.endMs>lo);
  if(first){firstInstant=Math.max(first.startMs,lo);break;}
 }
 return {durationMs:offsets.reduce((n,[a,b])=>n+b-a,0),
    day:firstInstant!=null?localDay(firstInstant,zone):pieces.length?null:entry.date??entry.localDate??null,
    offsetStartMs:offsets[0]?.[0]??0,offsetEndMs:offsets.at(-1)?.[1]??0,offsets
 };
}
function calculate(v,scope){
 const {from,to}=scope,z=v.timeZone,spans=periodInstants(from,to,z);
 const selected=p=>projectScope(p,scope);
 const asOf=scope.asOf??localDay(Date.now(),z);
 date(asOf);
 const billedAsOf=new Map();
 for(const inv of v.invoices.values()){
   if(inv.date>asOf||inv.voided&&(!inv.voidDate||inv.voidDate<=asOf))continue;
   for(const l of inv.lines){const key=l.kind+':'+l.sourceId;billedAsOf.set(key,plus(billedAsOf.get(key)??0,l.cents))}
 }
 const r={workedMs:0,billableMs:0,nonbillableMs:0,unclassifiedMs:0,reviewCount:0,overlapCount:0,unknownRateCount:0,unknownCostCount:0,
    producedCents:0,contractCents:0,attributedCents:0,unbilledCents:0,billedCents:0,receivedCents:0,outstandingCents:0,creditCents:0,
    laborCostCents:0,expenseCents:0,reimbursableCents:0,recoveredExpenseCents:0,unrecoveredExpenseCents:0,
    resultCents:null,marginBasisPoints:null,effectiveRateCents:null,utilizationBasisPoints:null,overdueCount:0,
    fixedPeriodNotAttributed:0,unknownContractCount:0};
 let costKnown=true,rateKnown=true;
 const undatedFixed=new Set(),activeFixed=new Set();
 for(const p of v.projects.values()){
   if(!selected(p)||group(p)!=='fixed')continue;
   const total=contracts(p);if(total==null){r.unknownContractCount++;continue;}
   r.contractCents=plus(r.contractCents,total);
   if(!from&&!to||p.revenueDate&&inDate(p.revenueDate,from,to))r.attributedCents=plus(r.attributedCents,total);
   else if(!p.revenueDate)undatedFixed.add(p.id);
   if(!from&&!to||p.revenueDate&&inDate(p.revenueDate,from,to))
     r.unbilledCents=plus(r.unbilledCents,total-(billedAsOf.get('fixed:'+p.id)??0));
 }
 for(const e of v.entries.values()){
   const p=v.projects.get(e.projectId);
   if(!selected(p))continue;
   const parts=scopeParts(e,v.byId.get(e.id),spans,from,to),ms=parts.reduce((n,[a,b])=>n+b-a,0);if(!ms){if(!usable(e)&&scope.from==null&&scope.to==null)r.reviewCount++;continue;}
   if(group(p)==='fixed')activeFixed.add(e.projectId);
   if(v.blocked.has(e.id)){r.overlapCount++;r.reviewCount++;continue}
   if(!usable(e)){r.reviewCount++;continue}
   r.workedMs=plus(r.workedMs,ms);
   if(!p||typeof e.billable!=='boolean')r.unclassifiedMs=plus(r.unclassifiedMs,ms);
   else if(e.billable&&group(p)!=='nonbillable')r.billableMs=plus(r.billableMs,ms);
   else r.nonbillableMs=plus(r.nonbillableMs,ms);
   if(e.costRateCents==null){costKnown=false;r.unknownCostCount++}
   else for(const [start,end] of parts)r.laborCostCents=plus(r.laborCostCents,workAmount(end,e.costRateCents)-workAmount(start,e.costRateCents));
   if(rank(e,p)){
     if(e.rateCents==null){rateKnown=false;r.unknownRateCount++;continue}
     const earned=workAmount(e.roundedMs??duration(e),e.rateCents);
     const prorate=amount=>num(parts.reduce((n,[start,end])=>n+half(BigInt(amount)*BigInt(end),BigInt(duration(e)))-half(BigInt(amount)*BigInt(start),BigInt(duration(e))),0n));
     r.producedCents=plus(r.producedCents,prorate(earned));
     r.unbilledCents=plus(r.unbilledCents,prorate(earned-(billedAsOf.get('time:'+e.id)??0)));
   }
 }
 r.attributedCents=plus(r.attributedCents,r.producedCents);
 const recovered=new Map();
 for(const inv of v.invoices.values()){
   if(!selected(v.projects.get(inv.projectId))||inv.date>asOf||inv.voided&&!inv.voidDate)continue;
   const gross=inv.lines.reduce((n,l)=>plus(n,l.cents),0),net=gross-(inv.discountCents??0);
   const received=(inv.receipts??[]).filter(x=>x.date<=asOf).reduce((n,x)=>plus(n,x.cents),0);
   const live=!inv.voided||inv.voidDate>asOf;
   if(inDate(inv.date,from,to))r.billedCents=plus(r.billedCents,net);
   if(!live&&inDate(inv.voidDate,from,to))r.billedCents=plus(r.billedCents,-net);
   if(live&&inDate(inv.date,from,to)){
     const diff=net-received;
     r.outstandingCents=plus(r.outstandingCents,Math.max(0,diff));
     r.creditCents=plus(r.creditCents,Math.max(0,-diff));
     if(inv.dueDate&&inv.dueDate<asOf&&diff>0)r.overdueCount++;
   }
   for(const x of inv.receipts??[])if(x.date<=asOf&&inDate(x.date,from,to))r.receivedCents=plus(r.receivedCents,x.cents);
   // Distribute available receipts in invoice line order, proportionally to
   // original line values. Cumulative-floor differences sum exactly; no
   // line gets more cash than its original value, even with credits.
   const cash=live?Math.min(net,Math.max(0,received)):0;
   let cumulative=0,prev=0;
   for(const l of inv.lines){
     cumulative=plus(cumulative,l.cents);
     const next=num(BigInt(cumulative)*BigInt(cash)/BigInt(gross));
     if(l.kind==='expense')recovered.set(l.sourceId,plus(recovered.get(l.sourceId)??0,next-prev));
     prev=next;
   }
 }
 for(const e of v.expenses.values()){
   if(!selected(v.projects.get(e.projectId))||!inDate(e.date,from,to))continue;
   if(group(v.projects.get(e.projectId))==='fixed')activeFixed.add(e.projectId);
   r.expenseCents=plus(r.expenseCents,e.cents);
   if(e.reimbursable){
     r.reimbursableCents=plus(r.reimbursableCents,e.cents);
     r.unbilledCents=plus(r.unbilledCents,e.cents-(billedAsOf.get('expense:'+e.id)??0));
     r.recoveredExpenseCents=plus(r.recoveredExpenseCents,recovered.get(e.id)??0);
   }
 }
 r.unrecoveredExpenseCents=r.expenseCents-r.recoveredExpenseCents;
 r.fixedPeriodNotAttributed=[...undatedFixed].filter(i=>activeFixed.has(i)).length;
 const eligible=plus(r.billableMs,r.nonbillableMs);
 if(eligible)r.utilizationBasisPoints=num(half(BigInt(r.billableMs)*10000n,BigInt(eligible)));
 const canAttribute=rateKnown&&!r.fixedPeriodNotAttributed&&!r.unknownContractCount&&!r.reviewCount&&!r.unclassifiedMs;
 if(canAttribute&&r.workedMs)r.effectiveRateCents=num(half(BigInt(r.attributedCents)*BigInt(H),BigInt(r.workedMs)));
 if(costKnown&&canAttribute){
   r.resultCents=num(BigInt(r.attributedCents)-BigInt(r.laborCostCents)-BigInt(r.unrecoveredExpenseCents));
   if(r.attributedCents>0)r.marginBasisPoints=num(half(BigInt(r.resultCents)*10000n,BigInt(r.attributedCents)));
 }
 if(scope.projectId&&v.projects.has(scope.projectId)){
   const p=v.projects.get(scope.projectId);
   if(selected(p))r.budget=budgetSummary(v,p,r.workedMs);
 }
 return r;
}
function budgetSummary(v,p,periodWorkedMs){
 // Cache one lifetime pass for all projects, rather than a second scan per card.
 if(!v.budgetTotals){
   v.budgetTotals=new Map();
   const totals=id=>{
     if(!v.budgetTotals.has(id))v.budgetTotals.set(id,{workedMs:0,labor:0,expenses:0,costUnknown:false,incomplete:false});
     return v.budgetTotals.get(id);
   };
   for(const e of v.entries.values()){
     if(!e.projectId)continue;
     const a=totals(e.projectId);
     if(!usable(e)||v.blocked.has(e.id)){a.incomplete=true;continue;}
     const ms=duration(e);
     a.workedMs=plus(a.workedMs,ms);
     if(e.costRateCents==null)a.costUnknown=true;
     else a.labor=plus(a.labor,workAmount(ms,e.costRateCents));
   }
   for(const e of v.expenses.values()){const a=totals(e.projectId);a.expenses=plus(a.expenses,e.cents);}
 }
 const a=v.budgetTotals.get(p.id)??{workedMs:0,labor:0,expenses:0};
 const remainingMs=p.remainingMs??null,hourBudgetMs=p.budgetMs??p.hourBudgetMs??null;
 const costKnown=!a.costUnknown&&!a.incomplete, accumulatedCostCents=costKnown?plus(a.labor,a.expenses):null;
 return { accumulatedWorkedMs:a.workedMs,periodWorkedMs,hourBudgetMs,costBudgetCents:p.budgetCents??p.costBudgetCents??null,
   accumulatedLaborCostCents:costKnown?a.labor:null,accumulatedExpenseCents:a.expenses,accumulatedCostCents,
   remainingMs,
   estimatedFinalCostCents:costKnown&&remainingMs!=null&&p.costRateCents!=null?plus(accumulatedCostCents,workAmount(remainingMs,p.costRateCents)):null,
   percentUsedBasisPoints:hourBudgetMs>0?num(half(BigInt(a.workedMs)*10000n,BigInt(hourBudgetMs))):null,
   timeIncomplete:Boolean(a.incomplete)
 };
}
// Any posting link, even a voided one, represents a historical source.
// A caller may support an explicit audited correction at a later stage.
export function timeEntryLocked(workspace,id) {
 return (workspace.invoices??[]).some(x=>x.lines?.some(l=>l.kind==='time'&&l.sourceId===id));
}
export function postInvoice(workspace,invoice) {
 const next={...workspace,invoices:[...(workspace.invoices??[]),structuredClone(invoice)]};
 validateFinance(next);return next;
}
export function appendReceipt(workspace,invoiceId,receipt) {
 let found=false;
 const invoices=(workspace.invoices??[]).map(x=>{
   if(x.id!==invoiceId)return x;
   if(x.voided)throw Error('Cannot add a receipt to a reversed invoice');
   found=true;return {...x,receipts:[...(x.receipts??[]),structuredClone(receipt)]};
 });
 if(!found)throw Error('Invoice not found');
 const next={...workspace,invoices};validateFinance(next);return next;
}
export function voidInvoice(workspace,invoiceId,{date:at,reason}={}) {
 date(at);if(typeof reason!=='string'||!reason.trim())throw Error('A correction reason is required');
 let found=false;
 const invoices=(workspace.invoices??[]).map(x=>{
   if(x.id!==invoiceId)return x;
   if(x.voided)throw Error('Invoice is already reversed');
   found=true;return {...x,voided:true,voidDate:at,voidReason:reason.trim()};
 });
 if(!found)throw Error('Invoice not found');
 const next={...workspace,invoices};validateFinance(next);return next;
}
export function replaceInvoice(workspace,invoiceId,replacement,correction) {
 const next=voidInvoice(workspace,invoiceId,correction);
 if(date(replacement.date)<correction.date)throw Error('Replacement predates correction');
 return postInvoice(next,{...replacement,replacesId:invoiceId});
}
export const projectFinancials=(workspace,projectId,scope={})=>financials(workspace,{...scope,projectId});
export function rateQuote({availableMs,billableBasisPoints,desiredPayCents,fixedCostCents=0,operatingCents=0,marginBasisPoints=0}){
 const hours=big(availableMs,'available duration'),bill=big(billableBasisPoints,'billable utilization'),margin=big(marginBasisPoints,'margin');
 if(!hours||!bill||bill>10000n||margin>=10000n)throw Error('Use positive billable hours and margin below 100%');
 const cost=big(desiredPayCents,'desired pay')+big(fixedCostCents,'fixed cost')+big(operatingCents,'operating expenses');
 return num(ceil(cost*BigInt(H)*100000000n,(10000n-margin)*hours*bill));
}
export function fixedQuote({estimatedMs,costRateCents,directCents=0,riskBasisPoints=0,marginBasisPoints=0}){
 const margin=big(marginBasisPoints,'margin'),risk=big(riskBasisPoints,'risk allowance');
 if(margin>=10000n)throw Error('Margin must be below 100%');
 const labor=big(workAmount(estimatedMs,costRateCents)),direct=big(directCents,'direct expenses');
 const base=labor+direct,breakEven=ceil(base*(10000n+risk),10000n);
 return {laborCents:num(labor),baseCents:num(base),breakEvenCents:num(breakEven),priceCents:num(ceil(breakEven*10000n,10000n-margin))};
}

// Read-only alternative pricing. This does not post work orders or tax.
const nonneg=v=>Number.isSafeInteger(v)&&v>=0;
const isId=v=>typeof v==='string'&&/^[A-Za-z0-9_:-]{1,80}$/.test(v);
const check=(ok,reason)=>{if(!ok)throw new Error(reason);};
const array=x=>Array.isArray(x)&&x.length<=1000;
function safe(x){const n=Number(x);check(Number.isSafeInteger(n)&&BigInt(n)===x,'Amount exceeds the supported range.');return n;}
export function priceScenario(quote,selection={},{computeMargin=true}={}){
 const {lines=[],groups=[]}=quote??{}, {options=[],extras=[]}=selection??{};
 check([lines,groups,options,extras].every(array),'Invalid scenario arrays.');
 const chosen=new Set(options),added=new Set(extras);
 check(chosen.size===options.length&&added.size===extras.length,'Duplicate selections.');
 const groupIds=new Set(),optionIds=new Set(),lineIds=new Set(),selected=[];
 function visit(rows,enabled){
  check(array(rows),'Invalid option lines.');
  for(const r of rows){
   check(lineIds.size<1000&&isId(r?.id)&&!lineIds.has(r.id)&&nonneg(r.qty)&&r.qty>0&&(r.quantityThousandths===undefined||(nonneg(r.quantityThousandths)&&r.quantityThousandths>0))&&nonneg(r.unitPriceCents)&&
      (r.unitCostCents==null||nonneg(r.unitCostCents))&&(r.optional===undefined||typeof r.optional==='boolean'),'Invalid or duplicate quote line.');
   lineIds.add(r.id);if(enabled&&(!r.optional||added.delete(r.id)))selected.push(r);
  }
 }
 visit(lines,true);
 for(const g of groups){
  check(isId(g?.id)&&!groupIds.has(g.id)&&(g.required===undefined||typeof g.required==='boolean')&&array(g.options)&&g.options.length>=2,'Invalid or duplicate option group.');
  groupIds.add(g.id);let picked=0;
  for(const o of g.options){
   check(optionIds.size<1000&&isId(o?.id)&&!optionIds.has(o.id)&&array(o.lines)&&o.lines.length>0,'Invalid or duplicate option.');
   optionIds.add(o.id);const enabled=chosen.delete(o.id);picked+=Number(enabled);visit(o.lines,enabled);
  }
  check(picked<=1&&(!g.required||picked===1),'Choose one alternative per required group and at most one per optional group.');
 }
 check(!chosen.size&&!added.size,'Unknown option or ineligible optional line.');
 check(selected.length>0,'Select at least one line.');
 let gross=0n,knownCost=0n,unknownCostLines=0;
 const breakdown=selected.map(r=>{
  const quantity=r.quantityThousandths===undefined?BigInt(r.qty)*1000n:BigInt(r.quantityThousandths);
  const amount=unit=>(BigInt(unit)*quantity+500n)/1000n;
  const value=amount(r.unitPriceCents),cost=r.unitCostCents==null?null:amount(r.unitCostCents);
  gross+=value;if(cost===null)unknownCostLines++;else knownCost+=cost;
  return {id:r.id,qty:r.qty,priceCents:safe(value),costCents:cost===null?null:safe(cost)};
 });
 const net=unknownCostLines?null:gross-knownCost;
 const scaled=net===null?null:(net<0n?-net:net)*10_000n;
 const marginBps=!computeMargin||scaled===null||gross===0n?null:safe((net<0n?-1n:1n)*((scaled*2n+gross)/(gross*2n)));
 return {priceCents:safe(gross),knownCostCents:safe(knownCost),costCents:unknownCostLines?null:safe(knownCost),unknownCostLines,resultCents:net===null?null:safe(net),marginBps,lines:breakdown};
}

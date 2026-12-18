import test from 'node:test';
import assert from 'node:assert/strict';
import {priceEstimate} from '../../products/fieldops/src/domain/work.mjs';
import {priceScenario} from '../../products/fieldops/src/domain/quote-scenarios.mjs';
import {orderTotals,realizedFinancials} from '../../products/changeorder/web/lib/domain.mjs';
import {workAmount,roundedDuration,rateQuote,fixedQuote,snapshotRates} from '../../products/billable/web/lib/finance.mjs';

// Independent integer reference: quotient/remainder, with half-up for cents.
const half=(n,d)=>n/d+(2n*(n%d)>=d?1n:0n);
const ceil=(n,d)=>n/d+(n%d===0n?0n:1n);
const B=BigInt, N=Number, H=3600000n;
let seed=27017;
function random(max){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;}

test('FieldOps: tax allocation, discount, unknown cost and zero boundaries',()=>{
 for(let i=0;i<500;i++){
  const a=random(100000),b=random(100000),extra=random(2000),rate=random(10001);
  const before=a+b+extra,discount=random(before+1),net=before-discount;
  const actual=priceEstimate([{sellCents:a,costCents:50,taxable:true},
   {sellCents:b,costCents:i%7?75:null,taxable:false}],{discountCents:discount,taxBps:rate,contingencyCents:extra});
  const tax=before?N(half(B(a+extra)*B(net)*B(rate),B(before)*10000n)):0;
  assert.equal(actual.amountCents,net);assert.equal(actual.taxCents,tax);assert.equal(actual.totalCents,net+tax);
  assert.equal(actual.estimatedCostCents,i%7?125:null);
 }
 assert.equal(priceEstimate([]).totalCents,0);
 assert.throws(()=>priceEstimate([],{discountCents:1}));
 assert.throws(()=>priceEstimate([{sellCents:-1,costCents:0}]));
 assert.throws(()=>priceEstimate([],{taxBps:10001}));
 assert.throws(()=>priceEstimate([{sellCents:Number.MAX_SAFE_INTEGER,costCents:0}],{contingencyCents:1}));
});

test('FieldOps: scenario fractional extensions and margin agree with reference',()=>{
 for(let i=0;i<500;i++){
  const q=1+random(5000),price=random(100000),cost=random(100000);
  const p=priceScenario({lines:[{id:'a',qty:1,quantityThousandths:q,unitPriceCents:price,unitCostCents:cost}]});
  const sale=half(B(q)*B(price),1000n),expense=half(B(q)*B(cost),1000n),net=sale-expense;
  const margin=sale===0n?null:(net<0n?-1:1)*N(half((net<0n?-net:net)*10000n,sale));
  assert.equal(p.priceCents,N(sale));assert.equal(p.costCents,N(expense));assert.equal(p.resultCents,N(net));assert.equal(p.marginBps,margin);
 }
 assert.throws(()=>priceScenario({lines:[{id:'a',qty:0,unitPriceCents:1}]}));
});

test('ChangeOrder: fractional line rounding, markup and margin against integer references',()=>{
 for(let i=0;i<500;i++){
  const q=1+random(5000),unit=random(100000),second=random(5000),bps=random(9901);
  const cost=half(B(q)*B(unit),1000n)+B(second);
  for(const mode of ['markup','margin']){
   const o={status:'Draft',items:[{quantity:q/1000,unitCents:unit},{quantity:1,unitCents:second}],pricingMode:mode,rate:bps/100};
   const t=orderTotals(o),expected=mode==='markup'?half(cost*(10000n+B(bps)),10000n):half(cost*10000n,10000n-B(bps));
   assert.equal(t.costCents,N(cost));assert.equal(t.estimatedCents,N(expected));
  }
 }
 assert.throws(()=>orderTotals({items:[],pricingMode:'margin',rate:100}));
 assert.throws(()=>orderTotals({items:[{quantity:-1,unitCents:1}]}));
 assert.equal(realizedFinancials({status:'Draft',items:[]}).grossResultCents,null);
});

test('Billable: time, rounding policies and fixed pricing against integer references',()=>{
 for(let i=0;i<500;i++){
  const ms=random(20000000),rate=random(100000),step=1+random(600000),direct=random(100000),risk=random(5000),margin=random(9901);
  const labor=half(B(ms)*B(rate),H);
  assert.equal(workAmount(ms,rate),N(labor));
  assert.equal(roundedDuration(ms,step,'up'),N(ceil(B(ms),B(step))*B(step)));
  assert.equal(roundedDuration(ms,step,'down'),Math.floor(ms/step)*step);
  assert.equal(roundedDuration(ms,step,'nearest'),N(half(B(ms),B(step))*B(step)));
  const base=labor+B(direct),breakeven=ceil(base*(10000n+B(risk)),10000n);
  assert.deepEqual(fixedQuote({estimatedMs:ms,costRateCents:rate,directCents:direct,riskBasisPoints:risk,marginBasisPoints:margin}),
   {laborCents:N(labor),baseCents:N(base),breakEvenCents:N(breakeven),priceCents:N(ceil(breakeven*10000n,10000n-B(margin)))});
 }
 assert.throws(()=>workAmount(-1,1));assert.throws(()=>fixedQuote({estimatedMs:0,costRateCents:0,marginBasisPoints:10000}));
});

test('Billable: hourly quote ceiling and rate precedence',()=>{
 for(let i=0;i<500;i++){
  const available=1+random(100000000),bill=1+random(10000),margin=random(9901),pay=random(1000000),fixed=random(100000),operating=random(100000);
  const expected=ceil(B(pay+fixed+operating)*H*100000000n,B(10000-margin)*B(available)*B(bill));
  assert.equal(rateQuote({availableMs:available,billableBasisPoints:bill,desiredPayCents:pay,fixedCostCents:fixed,operatingCents:operating,marginBasisPoints:margin}),N(expected));
 }
 assert.deepEqual(snapshotRates('2026-12-17',{override:{rateCents:0},project:[{from:'2026-01-01',rateCents:50,costRateCents:20}],defaults:{costRateCents:10}}),{rateCents:0,costRateCents:20});
 assert.throws(()=>rateQuote({availableMs:0,billableBasisPoints:1,desiredPayCents:1}));
});

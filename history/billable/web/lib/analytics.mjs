import {shiftDay,civilMillis,periodPreset} from './periods.mjs';
export function trendRanges(today,scope={}){
 if(scope.from&&scope.to){
  const days=1+Math.round((civilMillis(scope.to)-civilMillis(scope.from))/864e5);
  if(days<=31)return Array.from({length:days},(_,i)=>{const d=shiftDay(scope.from,i);return {label:d.slice(5),from:d,to:d};});
 }
 const end=scope.to||today, endMonth=new Date(civilMillis(end.slice(0,7)+'-01'));
 const start=scope.from?new Date(civilMillis(scope.from.slice(0,7)+'-01')):null;
 const counts=start?(endMonth.getUTCFullYear()-start.getUTCFullYear())*12+endMonth.getUTCMonth()-start.getUTCMonth()+1:6;
 if(counts<=0)return [];
 // A multi-year selection is grouped into at most 12 contiguous buckets; never silently drop earlier months.
 const step=Math.max(1,Math.ceil(counts/12));
 return Array.from({length:Math.ceil(counts/step)},(_,i)=>{
  const month=(k)=>{const d=new Date(endMonth);d.setUTCMonth(d.getUTCMonth()-counts+1+k);return d.toISOString().slice(0,10)};
  const from=month(i*step), next=month(Math.min(counts,(i+1)*step)), through=shiftDay(next,-1);
  return {label:step===1?from.slice(0,7):from.slice(0,7)+'–'+through.slice(0,7),from:scope.from&&scope.from>from?scope.from:from,to:scope.to&&scope.to<through?scope.to:through};
 });
}
export function previousPeriod(scope,today){
 if(!scope.from&&!scope.to){const a=periodPreset('this-month',today);return [a,periodPreset('last-month',today)];}
 if(!scope.from||!scope.to)return null;
 const days=1+Math.round((civilMillis(scope.to)-civilMillis(scope.from))/864e5);
 return [{from:scope.from,to:scope.to},{from:shiftDay(scope.from,-days),to:shiftDay(scope.from,-1)}];
}
export function splitKnown(values){
 const runs=[];let run=[];
 for(const [i,v] of values.entries()){
  if(v==null){if(run.length)runs.push(run);run=[];}else run.push([i,v]);
 }
 if(run.length)runs.push(run);
 return runs;
}

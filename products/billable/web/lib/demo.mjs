import {emptyWorkspace} from './workspace.mjs';
import {localDay,dayStart,shiftDay} from './periods.mjs';
export function richDemo(zone='UTC', now=Date.now()){
 const d=emptyWorkspace(), today=localDay(now,zone);
 Object.assign(d.settings,{timeZone:zone,targetRateCents:8500,budgetAlert:.8});
 d.clients=[{id:'studio',name:'Northstar Studio'},{id:'alder',name:'Alder & Company'},{id:'grove',name:'Grove Creative Partners'}];
 d.projects=[
 {id:'brand',clientId:'studio',name:'Brand strategy and digital launch',pricing:'hourly',rateCents:11000,costRateCents:3500,budgetMs:112*36e5,budgetCents:490000,remainingMs:22*36e5},
 {id:'launch',clientId:'alder',name:'Editorial launch retainer',pricing:'fixed',contractCents:284000,costRateCents:5500,budgetMs:52*36e5,budgetCents:270000,remainingMs:14*36e5,revenueDate:shiftDay(today,-11)},
 {id:'growth',clientId:'grove',name:'Creative advisory and audience development',pricing:'hourly',rateCents:6800,costRateCents:3700,budgetMs:170*36e5},
 {id:'ops',clientId:'grove',name:'Internal workshops and preparation',pricing:'nonbillable',costRateCents:3000}
 ];
 const add=(id,p,delta,hour,count,billable,activity)=>{
  const date=shiftDay(today,delta), startMs=dayStart(date,zone)+hour*36e5,endMs=startMs+count*36e5;
  const row={id,projectId:p?.id??null,date,startMs,endMs,durationMs:endMs-startMs,intervals:[{startMs,endMs}],billable:p?billable:null,rateCents:p?.rateCents??null,costRateCents:p?.costRateCents??null,activity,notes:''};
  d.entries.push(row);return row;
 };
 for(let i=0;i<25;i++){
  const days=-5-i*6;
  add('brand-'+i,d.projects[0],days,9,4,i%4!==3,'Design');
  add('growth-'+i,d.projects[2],days,14,3,i%4!==2,'Client advisory');
  if(i<11)add('launch-'+i,d.projects[1],days+1,10,5,true,'Deliverable production');
  if(i%4===0)add('office-'+i,d.projects[3],days+2,11,1,false,'Workflow review');
 }
 add('current-brand',d.projects[0],0,9,1.5,true,'Design');
 add('current-plan',d.projects[0],-1,11,1,false,'Planning');
 add('current-launch',d.projects[1],-2,10,4,true,'Deliverable production');
 d.expenses=[
 {id:'exp-1',projectId:'launch',date:shiftDay(today,-21),cents:45200,reimbursable:false,description:'Production assets',category:'Materials'},
 {id:'exp-2',projectId:'brand',date:shiftDay(today,-5),cents:18400,reimbursable:true,description:'Research material',category:'Materials'},
 {id:'exp-3',projectId:'growth',date:shiftDay(today,-47),cents:7800,reimbursable:false,description:'Workshop supplies',category:'Materials'}
 ];
 function charge(id,p,kind,sourceId,cents,issued,due,received,receiptDate){
  d.invoices.push({id,projectId:p,reference:id,date:shiftDay(today,issued),dueDate:shiftDay(today,due),discountCents:0,lines:[{kind,sourceId,cents}],receipts:received?[{id:id+'-r',date:shiftDay(today,receiptDate),cents:received}]:[]});
 }
 [0,4,8,12,16,20,24].forEach(i=>charge('NS-'+(100+i),'brand','time','brand-'+i,44000,-4-i*6,10-i*6,i%8===0?22000:44000,-3-i*6));
 charge('AL-011','launch','fixed','launch',180000,-10,-3,94000,-7);
 charge('GC-005','growth','time','growth-1',20400,-9,5,0,0);
 d.favorites=[{projectId:'brand',activity:'Design',billable:true}];
 return d;
}

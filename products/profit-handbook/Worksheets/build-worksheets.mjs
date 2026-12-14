import fs from 'node:fs/promises';
import path from 'node:path';
import {Workbook,SpreadsheetFile,FileBlob} from '@oai/artifact-tool';
const out=process.argv[2]??'output';
const preview=process.argv[3]??path.join(out,'previews');
await fs.mkdir(out,{recursive:true});await fs.mkdir(preview,{recursive:true});
const navy='#111D37', blue='#15478C', purple='#6040AF', sky='#DFEFF9', paper='#F5F7FB', ink='#182438', muted='#465A73';
const usd='"$"#,##0.00;("$"#,##0.00);"$"0.00', dec='0.00', pct='0.0%;(0.0%);0.0%', targetPct='0.00##%', date='mm/dd/yy';
const titles={Overhead:'Business Overhead Calculator',Labor:'True Labor Cost Calculator',Pricing:'Markup and Margin Calculator',Estimate:'Job Estimate Worksheet',Actuals:'Job Cost Tracking Worksheet',Changes:'Change Order Register',Cash:'Cash Flow Forecast Worksheet',Weekly:'Weekly Financial Review Checklist',Customers:'Customer Profitability Worksheet','30 Days':'30-Day Profit Review Workbook'};
const C='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const assert=(ok,msg)=>{if(!ok)throw new Error(msg)};
const serial=(m,d)=>Math.round((Date.UTC(2026,m-1,d)-Date.UTC(1899,11,30))/86400000);
const summaries={}, evidence=[];
// Keep ordinary entered decimals exact before taking their complement. Without
// normalization, a binary subtraction such as 1 - 0.9999 can add a penny at
// cent-ceiling. Retain the original positive denominator for bypassed input
// limits and high-precision pasted/formula values that do not equal the rounded rate.
const retainedShare=a=>`IF(AND(${a}<=0.999999,${a}=ROUND(${a},12)),ROUND(1-${a},12),1-${a})`;
function build(demo){
 const wb=Workbook.create();
 const by={};
 function sheet(key,width,n=50){
  const s=wb.worksheets.add(key),last=C[width.length];
  by[key]=s;
  const R=a=>s.getRange(a), v=(a,x)=>R(a).values=[[x]], f=(a,x)=>R(a).formulas=[[x]];
  R('A1:'+last+n).format.font={name:'Helvetica Neue',size:10,color:ink};
  R('A1:'+last+n).format.verticalAlignment='center';
  R('B5:'+last+n).format.rowHeight=14;
  R('A2:A'+n).format.columnWidth=2.83203125;
  width.forEach((w,i)=>R(C[i+1]+'2:'+C[i+1]+n).format.columnWidth=w);
  R('B2:'+last+'2').format.borders={bottom:{style:'thin',color:'#A9B9D6'}};
  R('B2:'+last+'2').format.rowHeight=24;
  R('B2').format.font={name:'Helvetica Neue',size:14,color:navy,bold:true};
  R('B3').format.font.color=muted;
  v('B2',titles[key]);v('B3',key);v(last+'3',demo?'Fictional example':'Prisma Digital');
  s.showGridLines=false;s.tabColor=purple;
  function note(row,t){v('B'+row,t);R('B'+row+':'+last+row).format.font.color=muted;R('B'+row+':'+last+row).format.font.italic=true;}
  function header(row,labels){v('A'+row,'x');R('A'+row).format.font.color='#A1AEC1';R('B'+row+':'+last+row).format={fill:navy,font:{name:'Helvetica Neue',size:10,color:'#FFFFFF',bold:true},rowHeight:14,horizontalAlignment:'center',verticalAlignment:'center'};R('B'+row+':'+C[labels.length]+row).values=[labels];}
  function input(a,x,fmt,lo=0,hi=1e9){
    const r=R(a);r.format.fill='#FFF3D8';r.format.font.color=blue;
    if(fmt){r.setNumberFormat(fmt);r.format.horizontalAlignment='right';const rule=fmt===date?{type:'date',operator:'between',formula1:1,formula2:2958465}:{type:'decimal',operator:'between',formula1:lo,formula2:hi};r.dataValidation={rule};}
    if(demo&&x!==undefined)v(a,x);
  }
  function dd(a,x,opts){input(a,x);R(a).dataValidation={rule:{type:'list',values:opts}};}
  function result(a,x,fmt){f(a,x);R(a).format.fill=sky;R(a).format.font.bold=true;if(fmt){R(a).setNumberFormat(fmt);R(a).format.horizontalAlignment='right';}}
  function calc(a,x,fmt){f(a,x);R(a).format.fill=paper;if(fmt){R(a).setNumberFormat(fmt);R(a).format.horizontalAlignment='right';}}
  function row(i,x){R('B'+i+':'+C[x.length]+i).values=[x]}
  function warn(a){R(a).conditionalFormats.add('cellIs',{operator:'lessThan',formula:0,format:{fill:'#FDE8E4',font:{color:'#853027',bold:true}}});}
  return {s,R,v,f,note,header,input,dd,result,calc,row,warn};
 }
 {
  const g=sheet('Overhead',[34,21,22,45]);
  g.note(5,'Use one month. Enter 0 for a known zero. Text or negative amounts block the totals.');
  g.header(7,['Monthly overhead (USD)','Monthly amount','Cost basis','Notes']);
  const lines=[['Office and communications',300,'Recurring'],['Business insurance',650,'Recurring'],['Vehicle overhead',750,'Recurring'],['Equipment upkeep reserve',400,'Normalized estimate'],['Owner administration allowance',2400,'Economic allowance'],['Shop, storage, and utilities',850,'Recurring'],['Training and permits',300,'Normalized estimate'],['Other operating overhead',350,'Recurring']];
  lines.forEach(([label,n,b],i)=>{g.v('B'+(i+8),label);g.input('C'+(i+8),n,usd);g.v('D'+(i+8),b);g.input('E'+(i+8));});
  g.v('B17','Monthly operating overhead');g.result('C17','=IF(OR(COUNT(C8:C15)=0,COUNT(C8:C15)<>COUNTA(C8:C15),MIN(C8:C15)<0),"",SUM(C8:C15))',usd);
  g.v('B19','Productive hours per month');g.input('C19',200,dec);
  g.v('B20','Overhead per productive hour');g.result('C20','=IF(OR(COUNT(C17,C19)<2,C19<=0),"",C17/C19)',usd);
  g.v('B22','Contribution margin ratio');g.input('C22',.4,pct,0,1);
  g.v('B23','Monthly break-even revenue');g.result('C23','=IF(OR(COUNT(C17,C22)<2,C22<=0,C22>1),"",C17/C22)',usd);
  g.note(26,'Do not put direct job costs here. Split any owner allowance between administration and job labor without overlap.');
  g.note(27,'Contribution margin excludes fixed overhead and taxes. Break-even assumes a stable sales mix and ratio.');
 }
 {
  const g=sheet('Labor',[35,23,23,33]);
  g.note(5,'Use annual hours and annual cost figures for the worker or crew. Do not mix crew hours with per-worker cost.');
  g.header(7,['Annual inputs','Normal year','Fewer job hours','Basis']);
  const rs=[['Paid hours',2000,2000,'All paid time'],['Productive job hours',1600,1280,'Recoverable time only'],['Hourly base pay',25,25,'USD per paid hour'],['Employer costs and benefits',14000,14000,'USD per year']];
  rs.forEach(([label,x,y,b],i)=>{const r=i+8;g.v('B'+r,label);g.input('C'+r,x,i<2?dec:usd);g.input('D'+r,y,i<2?dec:usd);g.v('E'+r,b)});
  g.v('B13','Annual loaded labor cost');g.v('B14','Productive share');g.v('B15','Cost per productive hour');g.v('B17','Input check');
  for(const c of ['C','D']){
   g.calc(c+17,`=IF(COUNT(${c}8:${c}11)<4,"Inputs needed",IF(OR(${c}8<=0,${c}9<=0,${c}9>${c}8,MIN(${c}10:${c}11)<0),"Review inputs","Ready"))`);
   g.result(c+13,`=IF(${c}17<>"Ready","",${c}8*${c}10+${c}11)`,usd);g.calc(c+14,`=IF(${c}17<>"Ready","",IFERROR(${c}9/${c}8,"n.a."))`,pct);g.result(c+15,`=IF(${c}17<>"Ready","",${c}13/${c}9)`,usd);
  }
  g.note(20,'For owners, substitute a reasonable pay allowance and applicable labor-related costs, not business profit.');
  g.note(21,'For the same annual labor cost, fewer productive hours raise the cost per productive hour.');
 }
 {
  const g=sheet('Pricing',[43,23,42]);
  g.note(5,'Use the same cost basis in both methods. The cost basis determines what kind of margin you are measuring.');
  g.header(7,['Pricing inputs and results','Value','Interpretation']);
  const r=[[8,'Job cost',8000,usd,'Selected cost basis'],[9,'Markup on cost',.25,pct,'Use the cost as denominator'],[13,'Target margin on selling price',.25,targetPct,'Must be below 100%']];
  r.forEach(([i,l,x,fmt,n])=>{g.v('B'+i,l);g.input('C'+i,x,fmt,0,i===13?.999999:i===9?100:1e9);g.v('D'+i,n)});
  g.v('B10','Selling price using markup');g.result('C10','=IF(OR(COUNT(C8:C9)<2,C8<=0,C9<0),"",ROUND(C8*(1+C9),2))',usd);
  g.v('B11','Amount above selected cost');g.result('C11','=IF(COUNT(C10)=0,"",C10-C8)',usd);
  g.v('B12','Actual margin on selling price');g.result('C12','=IF(COUNT(C10)=0,"",IFERROR(C11/C10,"n.a."))',pct);
  g.v('B14','Required selling price');g.result('C14',`=IF(OR(COUNT(C8,C13)<2,C8<=0,C13<0,C13>=1),"",ROUNDUP(C8/(${retainedShare('C13')}),2))`,usd);
  g.v('B15','Equivalent markup before price rounding');g.calc('C15','=IF(COUNT(C14)=0,"",IFERROR(C13/(1-C13),"n.a."))',pct);
  g.note(18,'The target price rounds up to the next cent so rounding does not push the quote below the selected margin.');
 }
 {
  const g=sheet('Estimate',[31,16,22,21,38]);
  g.note(5,'Build one estimate per job in USD. Keep the scope and pricing assumptions with the estimate.');
  g.v('B6','Job name');g.input('C6','Alder Street deck landing');
  g.header(8,['Direct cost line','Quantity','Cost per unit','Line cost','Scope / unit']);
  const lines=[['Carpentry labor',80,40,'Productive hours'],['Materials and delivery',1,5250,'Supplier quote'],['Equipment rental',1,850,'Two days'],['Electrical subcontract',1,3000,'Quoted scope'],['Waste and disposal',1,700,'Allowance'],['Site protection',1,100,'Consumables'],['Other direct cost',null,null,'Optional']];
  lines.forEach(([l,n,u,t],i)=>{const r=i+9;g.v('B'+r,l);g.input('C'+r,n,dec);g.input('D'+r,u,usd);g.calc('E'+r,`=IF(OR(COUNT(C${r}:D${r})<2,MIN(C${r}:D${r})<0),"",ROUND(C${r}*D${r},2))`,usd);g.v('F'+r,t)});
  g.v('B16','Direct cost subtotal');g.result('E16','=IF(OR(COUNT(E9:E15)=0,COUNTA(C9:D15)<>2*COUNT(E9:E15)),"",SUM(E9:E15))',usd);
  [['Allocated overhead',1800,usd],['Cost contingency',700,usd],['Target margin on selling price',.175,targetPct]].forEach(([l,n,fmt],i)=>{const r=i+17;g.v('B'+r,l);g.input('E'+r,n,fmt,0,i===2?.999999:1e9)});
  g.v('B20','Cost basis before profit');g.result('E20','=IF(OR(COUNT(E16:E18)<3,MIN(E16:E18)<0),"",SUM(E16:E18))',usd);
  g.v('B21','Price at target margin');g.result('E21',`=IF(OR(COUNT(E19:E20)<2,E20<=0,E19<0,E19>=1,COUNTA(C9:D15)<>2*COUNT(E9:E15)),"",ROUNDUP(E20/(${retainedShare('E19')}),2))`,usd);
  g.v('B22','Amount above cost and reserves');g.calc('E22','=IF(COUNT(E21)=0,"",E21-E20)',usd);
  g.note(25,'Use 0 when overhead or contingency is genuinely zero. An incomplete cost line blocks the subtotal and the quote.');
  g.note(26,'Do not add overhead already included in a loaded rate. Contingency is a cost allowance, not profit.');
  g.note(27,'Before sending: confirm scope, exclusions, quantities, supplier dates, crew assumptions, and payment terms.');
 }
 {
  const g=sheet('Actuals',[32,18,18,19,20,38]);
  g.note(5,'One job, USD. Use the same approved scope for both margins. Scope revenue is separate from cash and revenue recognized to date.');
  g.v('B6','Approved scope revenue');g.input('C6',20000,usd);
  g.header(8,['Direct cost category','Estimated','Incurred','Cost to finish','Forecast at finish','Cause / action']);
  const lines=[['Labor',6500,8300,0,'Extra production hours'],['Materials',4900,5600,0,'Supplier substitution'],['Equipment',600,700,0,'Added rental day'],['Subcontractors',1800,2000,0,'Return visit'],['Other direct',200,400,0,'Additional disposal']];
  lines.forEach(([l,a,b,c,n],i)=>{const r=i+9;g.v('B'+r,l);g.input('C'+r,a,usd);g.input('D'+r,b,usd);g.input('E'+r,c,usd);g.calc('F'+r,`=IF(OR(COUNT(D${r}:E${r})<2,MIN(D${r}:E${r})<0),"",SUM(D${r}:E${r}))`,usd);g.input('G'+r,n)});
  g.v('B15','Total direct costs');for(const c of ['C','D','E','F'])g.result(c+'15',`=IF(OR(COUNT(${c}9:${c}13)<>ROWS(B9:B13),MIN(${c}9:${c}13)<0),"",SUM(${c}9:${c}13))`,usd);
  g.v('B17','Gross profit on this scope');g.result('C17','=IF(OR(COUNT(C6,C15)<2,C6<0),"",C6-C15)',usd);g.result('F17','=IF(OR(COUNT(C6,F15)<2,C6<0),"",C6-F15)',usd);g.warn('F17');
  g.v('B18','Gross margin on this scope');g.result('C18','=IF(COUNT(C17)=0,"",IFERROR(C17/C6,"n.a."))',pct);g.result('F18','=IF(COUNT(F17)=0,"",IFERROR(F17/C6,"n.a."))',pct);
  g.v('B19','Forecast cost over budget');g.result('F19','=IF(COUNT(C15,F15)<2,"",F15-C15)',usd);
  g.note(22,'Enter a true zero for unused categories. Gross profit excludes company overhead and taxes.');
  g.note(23,'When the job is complete, put 0 in every cost-to-finish row. Forecast then equals actual.');
  g.note(24,'Include direct costs already incurred on unsigned work, but count only approved scope in revenue.');
  g.note(25,'Enter net nonnegative amounts. Reconcile credits separately before entering a cost category.');
 }
 {
  const g=sheet('Changes',[14,31,17,16,16,16,16,16,16,24,21],51);
  g.note(5,'One row per change. Record USD amounts separately for proposed, approved, invoiced, and collected work.');
  g.note(6,'Enter a numeric 0 for stages not reached. Keep the date and approval reference in your supporting records.');
  g.header(8,['Change ID','Scope / job reference','Approval','Proposed','Approved','Cost incurred','Invoiced','Collected','Approved open','Next action','Cash due']);
  const lines=[['CO-01','Replace rotted sill','Approved',2400,2400,1200,0,0],['CO-02','Add exterior outlet','Pending',800,0,350,0,0],['CO-03','Upgrade trim','Approved',1000,1000,520,1000,600]];
  for(let i=0;i<30;i++){
   const r=i+9,x=lines[i]??[];
   g.input('B'+r,x[0]);g.input('C'+r,x[1]);g.dd('D'+r,x[2],['Requested','Pending','Approved','Declined']);
   for(let j=0;j<5;j++)g.input(C[4+j]+r,x[3+j],usd);
   g.calc('J'+r,`=IF(OR(K${r}="Review billing",K${r}="Follow up",K${r}="No cash due"),F${r}-H${r},"")`,usd);
   g.calc('K'+r,`=IF(B${r}="",IF(COUNTA(C${r}:I${r})>0,"Add change ID",""),IF(COUNTIF($B$9:$B$38,"="&SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(B${r},"~","~~"),"*","~*"),"?","~?"))>1,"Duplicate ID",IF(OR(D${r}="",COUNT(E${r}:I${r})<5),"Complete row",IF(AND(D${r}<>"Requested",D${r}<>"Pending",D${r}<>"Approved",D${r}<>"Declined"),"Review approval",IF(OR(MIN(E${r}:I${r})<0,I${r}>H${r},H${r}>F${r},AND(D${r}<>"Approved",F${r}>0)),"Reconcile stages",IF(D${r}<>"Approved",IF(G${r}>0,"Cost at risk",IF(D${r}="Declined","Close record","Seek approval")),IF(F${r}>H${r},"Review billing",IF(H${r}>I${r},"Follow up","No cash due"))))))))`);
   g.calc('L'+r,`=IF(OR(K${r}="Review billing",K${r}="Follow up",K${r}="No cash due"),H${r}-I${r},"")`,usd);
  }
  g.v('B40','Recorded totals');for(const c of ['E','F','G','H','I','J','L'])g.result(c+'40',`=IF(COUNT(${c}9:${c}38)=0,"",SUM(${c}9:${c}38))`,usd);
  g.s.freezePanes.freezeRows(8);
  g.note(43,'Approved open is approved value not yet invoiced. Cash due is invoiced value not yet collected.');
  g.note(44,'Recorded stage amounts are raw totals. Approved open and cash due omit incomplete, invalid, or duplicate rows.');
 }
 {
  const g=sheet('Cash',[31,18,18,18,18,21,29]);
  g.note(5,'Enter expected cash on the date it may clear, not the invoice date. Use consecutive non-overlapping weeks or milestones.');
  g.v('B6','Opening cash');g.input('C6',0,usd, -1e9);
  g.v('B7','Minimum cash cushion');g.input('C7',0,usd);
  g.header(9,['Interval / milestone','Expected receipt','Expected payment','Net cash','Ending cash','Below cushion','Action / assumptions']);
  const rows=[['Week 1: deposit',2000,0,'Deposit clears'],['Week 2: start',0,5500,'Materials and first payroll'],['Week 3: milestone',4000,2000,'Installment and payroll'],['Week 4: acceptance',4000,500,'Final collection and cleanup']];
  for(let i=0;i<13;i++){
   const r=i+10,x=rows[i]??[];
   g.input('B'+r,x[0]);g.input('C'+r,x[1],usd);g.input('D'+r,x[2],usd);g.input('H'+r,x[3]);
   g.calc('E'+r,`=IF(OR(B${r}="",COUNT(C${r}:D${r})<2,MIN(C${r}:D${r})<0),"",C${r}-D${r})`,usd);
   const prior=r===10?'$C$6':`F${r-1}`;
   g.calc('F'+r,`=IF(COUNT(${prior},E${r})<2,"",${prior}+E${r})`,usd);
   g.calc('G'+r,`=IF(OR(COUNT($C$7,F${r})<2,$C$7<0),"",MAX(0,$C$7-F${r}))`,usd);
  }
  g.v('B24','Lowest cash with data');g.result('F24','=IF(COUNT(F10:F22)=0,"",MIN(C6,F10:F22))',usd);g.warn('F10:F24');
  g.v('B25','Known funding gap');g.result('G25','=IF(OR(COUNT(C7,F24)<2,C7<0),"",MAX(0,C7-F24))',usd);
  g.v('B26','Forecast check');g.calc('G26','=IF(COUNT(C6:C7)<2,"Enter opening cash and cushion",IF(C7<0,"Enter a nonnegative cushion",IF(COUNTA(B10:D22)=0,"No periods entered",IF(COUNTA(B10:D22)<>3*COUNT(F10:F22),"Resolve missing periods","No gaps in entered periods"))))');
  g.R('G26:H26').format.wrapText=true;g.R('G26:H26').format.rowHeight=30;
  g.note(28,'Enter true zeros explicitly and complete periods in sequence. A missing period stops the running balance.');
  g.note(29,'The funding gap covers entered periods only. If outflows clear first within a period, split it into smaller intervals.');
 }
 {
  const g=sheet('Weekly',[37,20,19,17,46]);
  g.note(5,'A recurring review makes comparisons easier. Record the next action, owner, and due date for open items.');
  g.v('B6','Week of');g.input('C6',serial(6,1),date);g.v('E6','Open items');g.result('F6','=ROWS(B9:B17)-COUNTIF(C9:C17,"Complete")','0');
  g.header(8,['What to review','Status','Owner','Due date','Evidence / next action']);
  const chores=['Confirm quotes awaiting decisions','Check jobs against cost-to-finish','Review pending and unbilled changes','Send ready invoices','Follow up on overdue receivables','Forecast two payroll cycles','Reconcile incoming material bills','Flag jobs requiring intervention','Record the next three actions'];
  chores.forEach((t,i)=>{const r=i+9;g.v('B'+r,t);g.dd('C'+r,i<2?'Complete':'Open',['Open','In progress','Complete']);g.input('D'+r,i===2?'Owner':undefined);g.input('E'+r,i===2?serial(6,3):undefined,date);g.input('F'+r,i===2?'Request signed approval for CO-02':undefined);});
  g.note(20,'Mark Complete only when the evidence is recorded or the requested action is finished.');
 }
 {
  const g=sheet('Customers',[22,15,16,16,16,16,17,16,16,19]);
  g.note(5,'Compare customers over the same period. Track delivery and customer-specific support costs separately.');
  g.note(6,'USD; contribution shown here is customer-level after attributable costs, before general overhead and tax.');
  g.header(8,['Customer','Revenue','Direct costs','Support costs','Total costs','Contribution','Contribution %','Crew hours','USD / crew hr','Cash collected']);
  const lines=[['Alder Rentals',18000,13200,1800,260,15000],['Maple Homes',12000,7200,500,145,12000],['Cedar Partners',5000,5200,350,96,4800]];
  for(let i=0;i<25;i++){
   const r=i+9,x=lines[i]??[];
   for(const [a,j,fmt] of [['B',0,null],['C',1,usd],['D',2,usd],['E',3,usd],['I',4,dec],['K',5,usd]])g.input(a+r,x[j],fmt);
   g.calc('F'+r,`=IF(OR(B${r}="",COUNT(D${r}:E${r})<2,MIN(D${r}:E${r})<0),"",SUM(D${r}:E${r}))`,usd);
   g.calc('G'+r,`=IF(OR(B${r}="",COUNT(C${r},F${r})<2,C${r}<0),"",C${r}-F${r})`,usd);
   g.calc('H'+r,`=IF(COUNT(G${r})=0,"",IFERROR(G${r}/C${r},"n.a."))`,pct);
   g.calc('J'+r,`=IF(COUNT(G${r},I${r})<2,"",IF(I${r}<0,"",IFERROR(G${r}/I${r},"n.a.")))`,usd);
  }
  g.v('B36','Input check');
  const orphanCount=['C','D','E','I','K'].map(c=>`COUNTIFS(B9:B33,"",${c}9:${c}33,"<>")`).join('+');
  g.calc('C36',`=IF(${orphanCount}>0,"Add customer name","")`);
  g.v('B35','Comparable totals');for(const c of ['C','D','E','F','G','I','K'])g.result(c+'35',`=IF(OR($C$36<>"",COUNT(${c}9:${c}33)=0,COUNTA(B9:B33)<>COUNT(${c}9:${c}33),AND("${c}"<>"G",MIN(${c}9:${c}33)<0)),"",SUM(${c}9:${c}33))`,c==='I'?dec:usd);
  g.result('H35','=IF(OR(COUNT(C35,G35)<2,COUNTA(B9:B33)<>COUNT(G9:G33)),"",IFERROR(G35/C35,"n.a."))',pct);
  g.result('J35','=IF(OR(COUNT(G35,I35)<2,COUNTA(B9:B33)<>COUNT(G9:G33),COUNTA(B9:B33)<>COUNT(I9:I33)),"",IFERROR(G35/I35,"n.a."))',usd);
  g.warn('G9:H35');g.s.freezePanes.freezeRows(8);
  g.note(38,'Enter zero if a cost is known to be zero. Combined figures wait until each listed customer has the relevant data. Add a name to every row with amounts.');
  g.note(39,'Cash collected can include earlier jobs and may differ from this period’s revenue. Do not use it in the contribution ratio.');
 }
 {
  const g=sheet('30 Days',[9,43,27,18,22,18,34],57);
  g.note(5,'Set a start date to see one possible schedule. Dates appear only when all 30 days fit the supported calendar.');
  g.v('B6','Start');g.input('C6',serial(6,1),date);g.R('C6').dataValidation={rule:{type:'date',operator:'between',formula1:61,formula2:2958436}};g.v('E6','Complete');g.result('F6','=COUNTIF(G9:G38,"Complete")','0');g.v('G6','of 30 tasks');
  g.header(8,['Day','Action','What to save','Target date','Actual date','Status','Notes / evidence']);
  const plan=[
   ['Choose a review owner and time','Calendar appointment'],['Collect recent bank and job records','One review folder'],['List current jobs and quoted prices','Open job list'],['Separate direct and indirect costs','Cost categories'],['Normalize annual overhead','Monthly overhead estimate'],['Identify unpaid owner time','Owner time log'],['Review baseline and unresolved data','One-page baseline'],['Calculate loaded labor cost','Annual labor calculation'],['Separate paid from productive hours','Recoverable hours estimate'],['Calculate overhead recovery rate','USD per productive hour'],['Check break-even revenue','Monthly break-even figure'],['Compare markup and margin','One corrected quote calculation'],['Test pricing at three cost outcomes','Three scenario prices'],['Rebuild a recent estimate','Reviewed estimate worksheet'],['List unsigned extra work','Change order register'],['Record approval evidence','Approval references'],['Review top material variances','Largest cost drivers'],['Separate rework from original scope','Rework cost log'],['Review all subcontractor scope gaps','Items to clarify'],['Estimate cost to finish per job','Forecast margin per job'],['Compare options on a troubled job','Owner and next action'],['List expected cash receipts','Dated receipts'],['List upcoming payroll and purchases','Dated disbursements'],['Find the lowest projected cash point','Cash cushion gap'],['Follow up on a late invoice','Dated communication'],['Compare contribution by customer','Customer worksheet'],['Record job screening criteria','Quote screening criteria'],['Set a price-review trigger','Written decision trigger'],['Try the weekly review','Three assigned next actions'],['Compare results with day 7','Next month priorities']
  ];
  plan.forEach(([a,b],i)=>{const r=i+9;g.v('B'+r,i+1);g.v('C'+r,a);g.v('D'+r,b);g.calc('E'+r,`=IF(COUNT($C$6)=0,"",IF(OR($C$6<61,$C$6>2958436,INT($C$6)<>$C$6),"",$C$6+B${r}-1))`,date);g.input('F'+r,i===0?serial(6,1):undefined,date);g.dd('G'+r,i===0?'Complete':undefined,['Open','In progress','Complete']);g.input('H'+r,i===0?'Friday 3:30 p.m. on calendar':undefined);});
  g.s.freezePanes.freezeRows(8);
 }
 return {wb,by};
}
const tests=[
 ['Overhead','C17',6000],['Overhead','C20',30],['Overhead','C23',15000],['Labor','C13',64000],['Labor','C14',.8],['Labor','C15',40],['Labor','D15',50],
 ['Pricing','C10',10000],['Pricing','C11',2000],['Pricing','C12',.2],['Pricing','C14',10666.67],['Estimate','E16',13100],['Estimate','E20',15600],['Estimate','E21',18909.1],
 ['Actuals','C15',14000],['Actuals','F15',17000],['Actuals','C17',6000],['Actuals','F17',3000],['Actuals','C18',.3],['Actuals','F18',.15],['Actuals','F19',3000],
 ['Changes','E40',4200],['Changes','F40',3400],['Changes','G40',2070],['Changes','H40',1000],['Changes','I40',600],['Changes','J40',2400],['Changes','L40',400],['Changes','K10','Cost at risk'],
 ['Cash','F10',2000],['Cash','F11',-3500],['Cash','F12',-1500],['Cash','F13',2000],['Cash','F24',-3500],['Cash','G25',3500],['Weekly','F6',7],
 ['Customers','G9',3000],['Customers','G10',4300],['Customers','G11',-550],['Customers','G35',6750],['Customers','H35',6750/35000],['30 Days','F6',1],['30 Days','E38',serial(6,30)]
];
function check(by,s,a,b,stage){const x=by[s].getRange(a).values[0][0];const ok=typeof b==='number'?typeof x==='number'&&Math.abs(x-b)<1e-7:b===''?(x===''||x===null):x===b;assert(ok,`${stage} ${s}!${a}: expected ${b}, received ${x}`);evidence.push(`PASS ${stage} ${s}!${a} = ${JSON.stringify(b)}`)}
function mutate(pack,s,a,x,inspects){const g=pack.by[s].getRange(a);const original=g.values;g.values=[[x]];pack.wb.recalculate();for(const [c,b] of inspects)check(pack.by,s,c,b,`edit ${a} to ${x}`);g.values=original;pack.wb.recalculate();}
function editScenario(pack,s,label,entries,expect){
 const original=entries.map(([a])=>pack.by[s].getRange(a).values);
 try{
  entries.forEach(([a,x])=>pack.by[s].getRange(a).values=[[x]]);
  pack.wb.recalculate();
  for(const [cell,value] of expect)check(pack.by,s,cell,value,`scenario ${label}`);
 }finally{
  entries.forEach(([a],i)=>pack.by[s].getRange(a).values=original[i]);
  pack.wb.recalculate();
 }
}
function review020(p){
 editScenario(p,'Pricing','invalid negative cost',[['C8',-1]],[['C10',''],['C14','']]);
 editScenario(p,'Pricing','margin at 100 percent',[['C13',1]],[['C14',''],['C10',10000]]);
 editScenario(p,'Pricing','extreme valid target',[['C8',250000],['C13',.999]],[['C14',250000000],['C10',312500]]);
 editScenario(p,'Labor','winter utilization loss',[['C9',1000]],[['C13',64000],['C14',.5],['C15',64]]);
 editScenario(p,'Labor','paid and productive mismatch',[['C9',2400]],[['C15',''],['C17','Review inputs']]);
 editScenario(p,'Overhead','near-zero contribution',[['C22',.0001]],[['C17',6000],['C23',60000000]]);
 editScenario(p,'Estimate','cost without quantity',[['C9',null]],[['E21','']]);
 editScenario(p,'Actuals','negative margin before close',[['E9',3600],['E10',1000]],[['C17',6000],['F15',21600],['F17',-1600],['F18',-.08],['F19',7600]]);
 editScenario(p,'Actuals','invalid negative cost to finish',[['E10',-100]],[['F10',''],['E15',''],['F17',''],['C17',6000]]);
 editScenario(p,'Actuals','invalid negative revenue',[['C6',-1]],[['C17',''],['F17',''],['F15',17000]]);
 editScenario(p,'Actuals','zero revenue versus missing revenue',[['C6',0]],[['F17',-17000],['F18','n.a.']]);
 editScenario(p,'Changes','incurred cost after refusal',[['D10','Declined']],[['K10','Cost at risk'],['J10',''],['L10',''],['G40',2070]]);
 editScenario(p,'Changes','pasted invalid approval status',[['D10','Verbally accepted']],[['K10','Review approval'],['J10',''],['L10','']]);
 editScenario(p,'Changes','receipt exceeds invoice',[['I11',1200]],[['K11','Reconcile stages'],['L11','']]);
 editScenario(p,'Changes','unnamed row',[['B10',null]],[['K10','Add change ID'],['J10','']]);
 editScenario(p,'Changes','literal wildcard ID is not a pattern',[['B10','CO-*']],[['K9','Review billing'],['K10','Cost at risk']]);
 editScenario(p,'Changes','duplicate literal wildcard ID',[['B9','CO-*'],['B10','CO-*']],[['K9','Duplicate ID'],['K10','Duplicate ID'],['J9',''],['L9','']]);
 editScenario(p,'Cash','combined jobs reserve shortfall',[['C6',5000],['C7',2000],['C10',5000],['D10',5200],['C11',0],['D11',8200],['C12',13000],['D12',5100],['C13',8000],['D13',2900]],[['F10',4800],['F11',-3400],['F12',4500],['F13',9600],['F24',-3400],['G25',5400],['G26','No gaps in entered periods']]);
 editScenario(p,'Cash','amount without an interval label',[['C14',500]],[['F14',''],['F24',-3500],['G26','Resolve missing periods']]);
 editScenario(p,'Cash','negative cushion pasted',[['C7',-1]],[['G11',''],['G25',''],['G26','Enter a nonnegative cushion'],['F24',-3500]]);
 editScenario(p,'Customers','largest account loses money after support',[['E9',6000]],[['G9',-1200],['G35',2550],['H35',2550/35000]]);
}
function review040(p){
 editScenario(p,'Estimate','half-entered cost cannot appear as full basis',[['C9',null]],[['E9',''],['E16',''],['E20',''],['E21','']]);
 editScenario(p,'Estimate','explicit zero quantity and cost are complete',[['C15',0],['D15',0]],[['E15',0],['E16',13100],['E21',18909.10]]);
 editScenario(p,'Customers','negative crew hours pasted',[['I9',-1]],[['J9',''],['J35',''],['G35',6750]]);
 editScenario(p,'Customers','text crew hours pasted',[['I9','260 hours']],[['I35',''],['J35',''],['G35',6750]]);
 editScenario(p,'Customers','missing support cost blocks its aggregate and contribution',[['E9',null]],[['E35',''],['F35',''],['G35',''],['H35',''],['J35',''],['C35',35000]]);
 editScenario(p,'Customers','known zero crew hours have no per-hour ratio',[['I9',0]],[['J9','n.a.'],['I35',241],['J35',6750/241]]);
 editScenario(p,'30 Days','start late enough to exceed calendar',[['C6',2958437]],[['E9',''],['E38','']]);
 editScenario(p,'30 Days','latest valid full 30-day start',[['C6',2958436]],[['E9',2958436],['E38',2958465]]);
 editScenario(p,'30 Days','fictitious leap date',[['C6',60]],[['E9',''],['E38','']]);
 editScenario(p,'30 Days','fractional date pasted',[['C6',46200.5]],[['E9',''],['E38','']]);
}
function review041(p){
 editScenario(p,'Pricing','99.99 percent exact cent ceiling',[['C13',.9999]],[['C14',80000000]]);
 editScenario(p,'Estimate','99.99 percent exact cent ceiling',[['E19',.9999]],[['E20',15600],['E21',156000000]]);
 editScenario(p,'Pricing','top allowed target 99.9999 percent',[['C13',.999999]],[['C14',8000000000]]);
 editScenario(p,'Pricing','ordinary fractional penny still rounds up',[['C8',100],['C13',.33]],[['C14',149.26]]);
 editScenario(p,'Pricing','tiny pasted positive denominator remains nonzero',[['C8',1],['C13',1-2**-27]],[['C14',134217728]]);
}
if(process.env.VERIFY_FINAL){
 for(const demo of [false,true]){
  const file=path.join(out,`Prisma-Contractor-Toolkit-${demo?'Demo':'Clean'}.xlsx`);
  const re=await SpreadsheetFile.importXlsx(await FileBlob.load(file));re.recalculate();
  const by=Object.fromEntries(Object.keys(titles).map(name=>[name,re.worksheets.getItem(name)]));
  if(demo){for(const t of tests)check(by,...t,'final protected XLSX reopened and recalculated');mutate({wb:re,by},'Pricing','C9',0,[['C10',8000],['C12',0]]);review020({wb:re,by});review040({wb:re,by});review041({wb:re,by});}
  else{for(const t of [['Overhead','C23',''],['Labor','C15',''],['Pricing','C14',''],['Estimate','E21',''],['Actuals','F17',''],['Changes','K9',''],['Cash','F24',''],['Weekly','F6',9],['Customers','H35',''],['30 Days','E38','']])check(by,...t,'final protected clean XLSX reopened');}
 }
 await fs.writeFile(path.join(out,'qa','final-reopen.txt'),evidence.join('\n')+'\n');
 console.log(evidence.length+' final reopen checks passed');
 process.exit(0);
}
for(const demo of [false,true]){
 const p=build(demo);p.wb.recalculate();
 if(demo){
  for(const t of tests)check(p.by,...t,'demo recalculated');
  mutate(p,'Pricing','C9',0,[['C10',8000],['C12',0]]);
  mutate(p,'Pricing','C13',1,[['C14',''],['C10',10000]]);
  mutate(p,'Pricing','C8',null,[['C10',''],['C14','']]);
  mutate(p,'Overhead','C22',0,[['C23',''],['C17',6000]]);
  mutate(p,'Labor','C9',2001,[['C15',''],['C17','Review inputs']]);
  mutate(p,'Estimate','D9',null,[['E21','']]);
  mutate(p,'Actuals','E10',null,[['F17',''],['C17',6000]]);
  mutate(p,'Changes','B10','CO-01',[['K9','Duplicate ID'],['K10','Duplicate ID']]);
  mutate(p,'Cash','D11',null,[['F11',''],['F12',''],['F24',0]]);
  mutate(p,'Cash','C7',500,[['G25',4000]]);
  mutate(p,'Weekly','C11','Complete',[['F6',6]]);
  mutate(p,'Customers','C11',0,[['H11','n.a.'],['G11',-5550]]);
  mutate(p,'30 Days','C6',null,[['E38','']]);
  review020(p);review040(p);review041(p);
 }else{
  for(const t of [['Overhead','C23',''],['Labor','C15',''],['Pricing','C14',''],['Estimate','E21',''],['Actuals','F17',''],['Changes','K9',''],['Cash','F24',''],['Weekly','F6',9],['Customers','H35',''],['30 Days','E38','']])check(p.by,...t,'clean recalculated');
 }
 const file=path.join(out,`Prisma-Contractor-Toolkit-${demo?'Demo':'Clean'}.xlsx`);
 await (await SpreadsheetFile.exportXlsx(p.wb)).save(file);
 const re=await SpreadsheetFile.importXlsx(await FileBlob.load(file));re.recalculate();
 const map=Object.fromEntries(Object.keys(titles).map(name=>[name,re.worksheets.getItem(name)]));
 if(demo){for(const t of tests)check(map,...t,'saved XLSX reopened and recalculated');}
 if(!demo)check(map,'Pricing','C14','','saved XLSX reopened clean');
 const scan=await re.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:20}});
 assert(!scan.ndjson.includes('"kind":"match"')||scan.ndjson.includes('No matches'),scan.ndjson);
 if(demo){for(const [name,scope] of Object.entries({Overhead:'A1:E27',Labor:'A1:E21',Pricing:'A1:D18',Estimate:'A1:F27',Actuals:'A1:G25',Changes:'A1:L13',Cash:'A1:H29',Weekly:'A1:F20',Customers:'A1:K39','30 Days':'A1:H20'})){const image=await re.render({sheetName:name,range:scope,scale:1,format:'png'});await fs.writeFile(path.join(preview,name.replace(' ','-')+'.png'),new Uint8Array(await image.arrayBuffer()));}}
}
await fs.writeFile(path.join(out,'formula-tests.txt'),evidence.join('\n')+'\n');
console.log(evidence.length+' checks passed');

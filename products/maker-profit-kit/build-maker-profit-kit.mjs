import fs from "node:fs/promises";
import path from "node:path";
import { Workbook, SpreadsheetFile, FileBlob } from "@oai/artifact-tool";
import { isoDateFormula } from "./date-formula.mjs";
if (!process.env.PRISMA_MAKER_OUTPUT_DIR) throw new Error("Set PRISMA_MAKER_OUTPUT_DIR to a new candidate directory");
const out = path.resolve(process.env.PRISMA_MAKER_OUTPUT_DIR);
const tmp = path.join(out, "previews");
const P=107,A=507,E=507;
const navy="#11172B", ink="#1C2541", purple="#5C47B1", rule="#B3A5E8", lilac="#F0EBFF", grey="#546383", dark="#202B4B", pale="#F6F8FF", blue="#224B9A", light="#FFF6DB", white="#FFFFFF";
const font="Helvetica Neue", cash='#,##0.00;(#,##0.00);"-"', whole='#,##0;(#,##0);"-"', dt="yyyy-mm-dd";
const val=(s,a,v)=>s.getRange(a).values=[[v]];
const ff=(s,a,v)=>s.getRange(a).formulas=[[v]];
const no=(s,a,f)=>s.getRange(a).setNumberFormat(f);
const widths=(s,ws)=>ws.forEach((w,i)=>s.getCell(0,i).format.columnWidth=w);
const sheetNames=["Start Here","Dashboard","Products","Activity","Expenses"];
const disc={ fill:"#FCE8ED",font:{color:"#8C1A38",bold:true}};
const serial=(d)=>Math.round((Date.parse(d+"T00:00:00Z")-Date.UTC(1899,11,30))/86400000);
const mark=(s,r)=>{val(s,"A"+r,"x");s.getRange("A"+r).format.font.color=rule;};
function style(s,title,last,ws,rows,tab) {
  s.showGridLines=false;s.tabColor=tab;
  const base=s.getRange("A2:"+last+rows);
  base.format.font={name:font,size:10,color:ink};
  base.format.verticalAlignment="center";
  base.format.rowHeight=14;
  widths(s,[2.83203125,...ws]);
  val(s,"B2",title);val(s,"B3",s.name);
  const t=s.getRange("B2:"+last+"2");t.format.borders={bottom:{style:"thin",color:rule}};t.format.rowHeight=23;
  s.getRange("B2").format.font={name:font,size:14,color:navy,bold:true};
  s.getRange("B3").format.font.color=purple;
}
function band(s,a) {
  const b=s.getRange(a);
  b.format.fill=navy; b.format.font={name:font,size:10,bold:true,color:white};
  b.format.rowHeight=20;
}
function head(s,a,labels) {
  const r=s.getRange(a); r.values=[labels];r.format.fill=dark;r.format.font={name:font,size:10,bold:true,color:white};
  r.format.horizontalAlignment="center";r.format.borders={insideVertical:{style:"thin",color:"#717B9D"}};
}
function cue(s,a,msg) {
  val(s,a,msg);s.getRange(a).format.font={name:font,size:10,color:grey,italic:true};
}
function input(s,a) {
  s.getRange(a).format.fill=light;s.getRange(a).format.font.color=blue;
}
function warnings(s,range,formula) {s.getRange(range).conditionalFormats.addCustom(formula,disc);}
function right(s,a) {s.getRange(a).format.horizontalAlignment="right";}
function checkDefs(s,col,last) {
  warnings(s,col+"8:"+col+last,'=AND($'+col+'8<>"",$'+col+'8<>"OK")');
}
function validation(s,range,values) {s.getRange(range).dataValidation={rule:{type:"list",values}};}
const esc=(r)=>'SUBSTITUTE(SUBSTITUTE(SUBSTITUTE('+r+',"~","~~"),"*","~*"),"?","~?")';
const goodDate=(r)=>'AND(COUNT('+r+')=1,'+r+'>=DATE(2000,1,1),'+r+'<=DATE(2099,12,31),IFERROR('+r+'=INT('+r+'),FALSE))';
const goodAmt=(r)=>'AND(COUNT('+r+')=1,'+r+'>=0)';
const numOrBlank=(r)=>'OR('+r+'="",'+goodAmt(r)+')';
const sumChecks=(sheet,col,len)=>"COUNTIF("+sheet+"!$"+col+"$8:$"+col+"$"+len+',"Fix*")';
const ell=(n,f)=>Array.from({length:n-7},(_,i)=>f(i+8));

function make(demo){
  const w=Workbook.create();
  const [start,db,prod,act,exp]=sheetNames.map(n=>w.worksheets.add(n));
  style(start,"Maker Profit Kit","G",[24,3,23,5,53,14],32,purple);
  style(db,"Profit by sales channel","E",[29,17,17,17],25,navy);
  style(prod,"Products and current inventory","L",[15,27,13,13,12,13,16,15,13,16,23],P,"#7866BD");
  style(act,"Sales, returns and stock","O",[14,15,15,13,23,10,13,13,18,13,13,15,14,22],A,"#8A77CA");
  style(exp,"Other channel and event costs","G",[14,13,23,43,15,23],E,"#8A77CA");
  band(start,"B5:G5");val(start,"B5","REPORT SETTINGS");mark(start,5);
  start.getRange("B6:B10").values=[["Currency"],["Report From"],["Report Through"],["Event Filter"],["Settings Check"]];
  input(start,"D6:D9");no(start,"D6","@");no(start,"D9","@");no(start,"D7:D8",dt);
  val(start,"D6","USD");
  if(demo){val(start,"D7",serial("2026-12-05"));val(start,"D8",serial("2026-12-06"));}
  cue(start,"F6","Use the same currency for every amount. No conversion.");
  cue(start,"F7","Optional. Enter a date from 2000 to 2099.");
  cue(start,"F8","Optional. The end date is included.");
  cue(start,"F9","Optional. Type an event label as entered on a record.");
  ff(start,"D10",'=IF(NOT(IFERROR(AND(LEN(D6)=3,CODE(UPPER(MID(D6,1,1)))>=65,CODE(UPPER(MID(D6,1,1)))<=90,CODE(UPPER(MID(D6,2,1)))>=65,CODE(UPPER(MID(D6,2,1)))<=90,CODE(UPPER(MID(D6,3,1)))>=65,CODE(UPPER(MID(D6,3,1)))<=90),FALSE)),"Use a 3-letter currency code",IF(OR(AND(D7<>"",NOT('+goodDate("D7")+')),AND(D8<>"",NOT('+goodDate("D8")+'))),"Use valid dates",IF(AND(D7<>"",D8<>"",D7>D8),"From is after Through","OK")))');
  warnings(start,"D10",'=$D$10<>"OK"');
  band(start,"B12:G12");val(start,"B12","SET UP AND LOG ACTIVITY");mark(start,12);
  const steps=[
    ["1. Products","Add an SKU, name, opening quantity and full unit cost inputs."],
    ["2. Activity","Use one row per sale, return or stock change. Add a channel on sales and returns."],
    ["3. Expenses","Log fixed fees, stall rentals or other costs once. Match the event label when relevant."],
    ["4. Dashboard","Compare Market and Online. Resolve flagged entries before relying on the totals."],
  ];
  steps.forEach(([a,b],i)=>{val(start,"B"+(13+i),a);val(start,"D"+(13+i),b);});
  band(start,"B19:G19");val(start,"B19","HOW THE NUMBERS WORK");mark(start,19);
  const tips=[
    "Estimated profit is not cash flow, tax reporting or formal inventory accounting.",
    "Full unit cost is fixed per SKU. Use a new SKU when you want to preserve past costs.",
    "Returns reduce revenue and restore stock at the modeled unit cost. Log stock out if damaged.",
    "Enter any new return fees once. Original fees stay on the sale. Fee credits are not modeled.",
    "On-hand inventory uses all valid activity, even when the Dashboard is filtered.",
    "Capacity per file: 100 products, 500 activity rows and 500 expense rows.",
  ];
  tips.forEach((t,i)=>val(start,"B"+(20+i),t));
  band(start,"B27:G27");val(start,"B27",demo?"FICTIONAL DEMO DATA":"PRISMA DIGITAL");mark(start,27);
  val(start,"B28",demo?"Dec 5–6 demo: Market earns 80.00 and Online earns 110.00 in estimated profit.":"Support: prismadigitalglobalcontact@gmail.com");
  if(demo)val(start,"B29","For the return and stock example, clear the dates and set Event Filter to Winter Preview.");
  if(demo)val(start,"B30","Support: prismadigitalglobalcontact@gmail.com");

  mark(prod,7);mark(act,7);mark(exp,7);
  head(prod,"B7:L7",["SKU","Product","Opening Qty","Materials","Labor","Packaging","Other Unit Cost","Full Unit Cost","On Hand","Stock Status","Input Check"]);
  head(act,"B7:O7",["Date","Type","SKU","Channel","Event","Qty","Unit Price","Fee Total","Shipping Cost Total","Net Sales","Product Cost","Contribution","Stock Change","Check"]);
  head(exp,"B7:G7",["Date","Channel","Event","Description","Amount","Check"]);
  [prod,act,exp].forEach(s=>s.freezePanes.freezeRows(7));
  cue(prod,"B5","Enter an opening quantity and every unit cost. Use 0 for a cost that does not apply.");
  cue(act,"B5","Use positive quantities. Fee Total and Shipping Cost Total are row totals, not per-unit costs.");
  cue(exp,"B5","Enter positive costs not already listed on Activity. Use the same event label on related records.");
  input(prod,"B8:H"+P);prod.getRange("I8:K"+P).format.fill=pale;
  input(act,"B8:J"+A);act.getRange("K8:N"+A).format.fill=pale;
  input(exp,"B8:F"+E);
  for(const [s,cols] of [[prod,["B","C"]],[act,["D","F"]],[exp,["D","E"]]]) for(const col of cols)no(s,col+"8:"+col+(s===prod?P:s===act?A:E),"@");
  no(prod,"D8:D"+P,whole);no(prod,"E8:I"+P,cash);no(prod,"J8:J"+P,whole);
  no(act,"B8:B"+A,dt);no(act,"G8:G"+A,whole);no(act,"H8:M"+A,cash);no(act,"N8:N"+A,whole);
  no(exp,"B8:B"+E,dt);no(exp,"F8:F"+E,cash);
  right(prod,"D8:J"+P);right(act,"G8:N"+A);right(exp,"F8:F"+E);
  validation(act,"C8:C"+A,["Sale","Return","Stock In","Stock Out"]);
  validation(act,"E8:E"+A,["Market","Online"]);
  validation(exp,"C8:C"+E,["Market","Online"]);
  for(const [s,range] of [[prod,"D8:D"+P],[act,"G8:G"+A]]){
    s.dataValidations.add({range,rule:{type:"whole",operator:"greaterThanOrEqual",formula1:s===act?1:0}});
  }
  checkDefs(prod,"L",P);checkDefs(act,"O",A);checkDefs(exp,"G",E);
  warnings(prod,"K8:K"+P,'=$K8="Negative stock"');
  prod.getRange("I8:L"+P).formulas=ell(P,r=>{
    const amt='OR(COUNT(E'+r+':H'+r+')<>4,MIN(E'+r+':H'+r+')<0)';
    const skucrit='"="&'+esc('B'+r);
    return [
      '=IF(L'+r+'<>"OK","",SUM(E'+r+':H'+r+'))',
      '=IF(L'+r+'<>"OK","",D'+r+'+SUMIFS(Activity!$N$8:$N$'+A+',Activity!$D$8:$D$'+A+','+skucrit+',Activity!$O$8:$O$'+A+',"OK"))',
      '=IF(L'+r+'<>"OK","",IF(J'+r+'<0,"Negative stock",IF(J'+r+'=0,"Out of stock","OK")))',
      '=IF(COUNTA(B'+r+':H'+r+')=0,"",IF(OR(LEN(TRIM(B'+r+'))=0,COUNT(B'+r+')>0,LEN(TRIM(C'+r+'))=0),"Fix SKU or name",IF(COUNTIF($B$8:$B$'+P+','+skucrit+')<>1,"Fix duplicate SKU",IF(OR(COUNT(D'+r+')<>1,D'+r+'<0,NOT(IFERROR(D'+r+'=INT(D'+r+'),FALSE))),"Fix opening qty",IF('+amt+',"Fix unit costs","OK")))))'
    ];
  });
  act.getRange("K8:O"+A).formulas=ell(A,r=>{
    const channel='OR(E'+r+'="Market",E'+r+'="Online")';
    const trading='OR(C'+r+'="Sale",C'+r+'="Return")';
    const stock='OR(C'+r+'="Stock In",C'+r+'="Stock Out")';
    const skucrit='"="&'+esc('D'+r);
    const unit='INDEX(Products!$I$8:$I$'+P+',MATCH('+esc('D'+r)+',Products!$B$8:$B$'+P+',0))';
    return [
      '=IF(O'+r+'<>"OK","",IF(C'+r+'="Sale",G'+r+'*H'+r+',IF(C'+r+'="Return",-G'+r+'*H'+r+',0)))',
      '=IF(O'+r+'<>"OK","",IF(C'+r+'="Sale",G'+r+'*'+unit+',IF(C'+r+'="Return",-G'+r+'*'+unit+',0)))',
      '=IF(O'+r+'<>"OK","",K'+r+'-L'+r+'-I'+r+'-J'+r+')',
      '=IF(O'+r+'<>"OK","",IF(OR(C'+r+'="Sale",C'+r+'="Stock Out"),-G'+r+',G'+r+'))',
      '=IF(COUNTA(B'+r+':J'+r+')=0,"",IF(NOT('+goodDate('B'+r)+'),"Fix date",IF(NOT(OR('+trading+','+stock+')),"Fix type",IF(OR(LEN(TRIM(D'+r+'))=0,COUNT(D'+r+')>0,COUNTIFS(Products!$B$8:$B$'+P+','+skucrit+',Products!$L$8:$L$'+P+',"OK")<>1),"Fix SKU or product",IF(OR(COUNT(G'+r+')<>1,G'+r+'<=0,NOT(IFERROR(G'+r+'=INT(G'+r+'),FALSE))),"Fix qty",IF('+trading+',IF(NOT('+channel+'),"Fix channel",IF(NOT(AND('+goodAmt('H'+r)+','+numOrBlank('I'+r)+','+numOrBlank('J'+r)+')),"Fix price or fees","OK")),IF(OR(E'+r+'<>"",COUNTA(H'+r+':J'+r+')>0),"Clear channel / price","OK")))))))'
    ];
  });
  exp.getRange("G8:G"+E).formulas=ell(E,r=>[
    '=IF(COUNTA(B'+r+':F'+r+')=0,"",IF(NOT('+goodDate('B'+r)+'),"Fix date",IF(NOT(OR(C'+r+'="Market",C'+r+'="Online")),"Fix channel",IF(LEN(TRIM(E'+r+'))=0,"Fix description",IF(OR(COUNT(F'+r+')<>1,F'+r+'<=0),"Fix amount","OK")))))'
  ]);
  if(demo){
    prod.getRange("B8:H8").values=[["CANDLE-01","Cedar soy candle",40,4,2,1.5,.5]];
    act.getRange("B8:J13").values=[
      [serial("2026-12-05"),"Sale","CANDLE-01","Market","Cedar Market",15,20,15,0],
      [serial("2026-12-06"),"Sale","CANDLE-01","Online","Web orders",10,20,10,0],
      [serial("2026-12-09"),"Stock In","CANDLE-01",null,null,5,null,null,null],
      [serial("2026-12-09"),"Sale","CANDLE-01","Market","Winter Preview",3,22,3,0],
      [serial("2026-12-10"),"Return","CANDLE-01","Market","Winter Preview",1,22,1,0],
      [serial("2026-12-10"),"Stock Out","CANDLE-01",null,null,2,null,null,null],
    ];
    exp.getRange("B8:F9").values=[
      [serial("2026-12-05"),"Market","Cedar Market","Stall rental",85],
      [serial("2026-12-09"),"Market","Winter Preview","Table rental",15],
    ];
  }
  val(db,"B5","Report currency");ff(db,"C5","='Start Here'!D6");
  val(db,"B6","Event");ff(db,"C6",`=IF('Start Here'!D9="","All events",'Start Here'!D9)`);
  val(db,"B7","Report dates");
  const sd="'Start Here'!";
  const show=(r,otherwise)=>'IF('+sd+r+'="","'+otherwise+'",'+isoDateFormula(sd+r)+')';
  ff(db,"C7",'=IF('+sd+'D10<>"OK","Check Start Here",'+show("D7","Earliest")+'&" to "&'+show("D8","Latest")+')');
  head(db,"B8:E8",["Result","Market","Online","Total"]);mark(db,8);
  db.getRange("B9:B17").values=[["Net sales"],["Product cost"],["Fees"],["Shipping"],["Contribution"],["Other expenses"],["Estimated profit"],["Profit margin"],["Net units sold"]];
  db.getRange("C9:E17").format.fill=pale;
  no(db,"C9:E15",cash);no(db,"C16:E16","0.0%;(0.0%);0.0%");no(db,"C17:E17",whole);right(db,"C9:E17");
  db.getRange("B15:E15").format.fill=lilac;db.getRange("B15:E15").format.font.bold=true;
  db.getRange("B15:E15").format.borders={top:{style:"thin",color:rule}};
  db.getRange("B16:E16").format.font.italic=true;
  cue(db,"B18","Margin is shown only when net sales are positive.");
  const rg=(sheet,col,n)=>sheet+"!$"+col+"$8:$"+col+"$"+n;
  const setup="'Start Here'!", event='$'+""; 
  function sum(sheet,outCol,checkCol,channelCol,eventCol,len,col){
    const rs=(s)=>rg(sheet,s,len);
    const ctrl=setup+"$D$";
    const args=[rs(outCol),rs(checkCol),'"OK"',rs(channelCol),col+'$8',rs("B"),'">="&IF('+ctrl+'7="",0,'+ctrl+'7)',rs("B"),'"<"&IF('+ctrl+'8="",2958466,'+ctrl+'8+1)'];
    const base="SUMIFS("+args.join(",")+")";
    const filtered="SUMIFS("+args.concat([rs(eventCol),'"="&'+esc(ctrl+'9')]).join(",")+")";
    return '=IF('+ctrl+'10<>"OK","",IF('+ctrl+'9="",'+base+','+filtered+'))';
  }
  for(const col of ["C","D"]){
    for(const [row,sc] of [[9,"K"],[10,"L"],[11,"I"],[12,"J"]])ff(db,col+row,sum("Activity",sc,"O","E","F",A,col));
    ff(db,col+"13",'=IF('+col+'9="","",'+col+'9-SUM('+col+'10:'+col+'12))');
    ff(db,col+"14",sum("Expenses","F","G","C","D",E,col));
    ff(db,col+"15",'=IF('+col+'13="","",'+col+'13-'+col+'14)');
    ff(db,col+"16",'=IF('+col+'9="","",IF('+col+'9>0,IFERROR('+col+'15/'+col+'9,"n.a."),"n.a."))');
    ff(db,col+"17",sum("Activity","N","O","E","F",A,col).replace(/SUMIFS\(/g,"-SUMIFS("));
  }
  for(const row of [9,10,11,12,13,14,15,17])ff(db,"E"+row,'=IF(C'+row+'="","",SUM(C'+row+':D'+row+'))');
  ff(db,"E16",'=IF(E9="","",IF(E9>0,IFERROR(E15/E9,"n.a."),"n.a."))');
  band(db,"B20:E20");val(db,"B20","DATA CHECKS (ALL RECORDS)");mark(db,20);
  db.getRange("B21:B24").values=[["Products to fix"],["Activity rows to fix"],["Expenses to fix"],["SKUs with negative stock"]];
  ff(db,"E21","="+sumChecks("Products","L",P));ff(db,"E22","="+sumChecks("Activity","O",A));ff(db,"E23","="+sumChecks("Expenses","G",E));ff(db,"E24",'=COUNTIF(Products!$K$8:$K$'+P+',"Negative stock")');
  no(db,"E21:E24","0");right(db,"E21:E24");
  warnings(db,"E21:E24",'=E21>0');
  ff(db,"B25",`=IF('Start Here'!D10<>"OK","Fix settings on Start Here to see totals.",IF(SUM(E21:E23)>0,"Totals exclude invalid rows. Check the highlighted records.","Only valid rows are included."))`);
  db.getRange("B25").format.font.color=purple;
  return {w,start,db,prod,act,exp};
}

function expect(label,actual,wanted){
  if(typeof wanted==="number" ? typeof actual!=="number"||Math.abs(actual-wanted)>1e-8 : actual!==wanted)
    throw Error(label+" expected "+JSON.stringify(wanted)+" saw "+JSON.stringify(actual));
}
const read=(s,a)=>s.getRange(a).values[0][0];
// Refuse existing folders so an original or earlier candidate cannot be overwritten.
await fs.mkdir(out);
await fs.mkdir(tmp);
async function save(demo){
  const {w,start,db,prod,act,exp}=make(demo);
  w.recalculate();
  console.log("baseline",demo,read(db,"C15"),read(db,"D15"),read(db,"E15"),read(db,"E16"),read(prod,"J8"),read(act,"O8"),read(start,"D10"));
  if(demo){
    expect("market",read(db,"C15"),80);expect("online",read(db,"D15"),110);expect("profit total",read(db,"E15"),190);
    expect("stock",read(prod,"J8"),16);expect("total units",read(db,"E17"),25);
    val(start,"D7",null);val(start,"D8",null);val(start,"D9","Winter Preview");w.recalculate();
    expect("event profit",read(db,"C15"),9);expect("event revenue",read(db,"C9"),44);
    expect("event units",read(db,"E17"),2);expect("stock unaffected",read(prod,"J8"),16);
    val(start,"D9","Winter*");w.recalculate();expect("wildcard literal",read(db,"E15"),0);
    val(start,"D9",null);val(start,"D7",serial("2026-12-05"));val(start,"D8",serial("2026-12-06"));
    val(act,"G8",null);w.recalculate();
    expect("missing qty flagged",read(act,"O8"),"Fix qty");expect("invalid row excluded",read(db,"C9"),0);
    expect("independent channel",read(db,"D15"),110);expect("flag count",read(db,"E22"),1);
    val(act,"G8",15);val(prod,"B9","CANDLE-01");w.recalculate();
    expect("duplicate flagged",read(prod,"L8"),"Fix duplicate SKU");expect("duplicate rejected",read(act,"O8"),"Fix SKU or product");
    val(prod,"B9",null);val(act,"G8",50);w.recalculate();
    expect("negative stock",read(prod,"K8"),"Negative stock");expect("negative count",read(db,"E24"),1);
    val(act,"G8",15);val(act,"H8",0);w.recalculate();
    expect("free sale allowed",read(act,"O8"),"OK");expect("zero sales margin",read(db,"C16"),"n.a.");
    val(act,"H8",20);w.recalculate();
    expect("restore",read(db,"E15"),190);expect("period label",read(db,"C7"),"2026-12-05 to 2026-12-06");val(start,"D6","$$");w.recalculate();expect("currency validation",read(start,"D10"),"Use a 3-letter currency code");val(start,"D6","USD");w.recalculate();
  }else{
    expect("empty total",read(db,"E15"),0);expect("empty margin",read(db,"E16"),"n.a.");
    expect("empty dates",read(db,"C7"),"Earliest to Latest");
    expect("empty activity",read(act,"O8"),"");expect("empty issue count",read(db,"E22"),0);
  }
  const chk=await w.inspect({kind:"table",range:"Dashboard!B8:E17",include:"values,formulas",tableMaxRows:10,tableMaxCols:4,maxChars:2800});
  console.log(chk.ndjson);
  const error=await w.inspect({kind:"match",searchTerm:"#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!",options:{useRegex:true,maxResults:20}});
  console.log(error.ndjson);
  const target=out+"/Prisma-Maker-Profit-Kit"+(demo?"-Demo":"")+".xlsx";
  const x=await SpreadsheetFile.exportXlsx(w);await x.save(target);
  if(demo)for(const [s,area] of [[start,"A1:G30"],[db,"A1:E25"],[prod,"A1:L15"],[act,"A1:O15"],[exp,"A1:G13"]]){
    try{
      const v=await w.render({sheetName:s.name,range:area,scale:1,format:"png"});
      await fs.writeFile(tmp+"/"+s.name.replace(" ","")+"-preview.png",new Uint8Array(await v.arrayBuffer()));
    }catch(e){ console.log("Render exception",s.name,e.message); }
  }
  const reload=await SpreadsheetFile.importXlsx(await FileBlob.load(target));
  reload.recalculate();
  const rebuilt = reload.worksheets.getItem("Dashboard");
  expect("reopened total",read(rebuilt,"E15"),demo?190:0);
  expect("reopened label",read(rebuilt,"C7"),demo?"2026-12-05 to 2026-12-06":"Earliest to Latest");
  console.log("VERIFIED",target);
}
await save(true);
await save(false);

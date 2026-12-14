import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace,validateWorkspace,snapshotRates} from '../web/lib/workspace.mjs';
import {parseCsv,previewImport,applyImport,toCsv,exportImportCsv,exportImportReview,suggestMapping} from '../web/lib/imports.mjs';

const csv=(type,text,data,mapping)=>previewImport(text,{kind:type,mapping},data);
const workspace=()=>{
  const d=emptyWorkspace();
  d.clients.push({id:'c1',name:'North Star',email:'team@example.invalid'});
  d.projects.push({id:'p1',clientId:'c1',name:'Web design',pricing:'hourly',contractCents:null});
  return d;
};

test('parses BOM, CRLF, multiline quotes, doubled quotes and detects headers',()=>{
 const parsed=parseCsv('\uFEFFProject;Notes;Currency\r\nNorth;"first ""quote""\r\nsecond; text";USD\r\n');
 assert.deepEqual(parsed.headers,['Project','Notes','Currency']);
 assert.deepEqual(parsed.rows,[{line:2,values:['North','first "quote"\r\nsecond; text','USD']}]);
 assert.equal(parsed.delimiter,';');
 for(const bad of ['a,b\n1,"unterminated','a,b\n1,"x" garbage','name,Name\na,b','a,b\n1','x,\n1,2','a\n\u0000']){
  assert.throws(()=>parseCsv(bad));
 }
});

test('named column mapping is opt-in, one-to-one and preview does not write',()=>{
 const data=workspace(), before=structuredClone(data);
 const input='Customer name,Contact\nAlder,hello@example.invalid\n"Árvore; Co.",';
 const plan=csv('clients',input,data,{name:'Customer name',email:'Contact'});
 assert.equal(plan.count,2);assert.equal(plan.issueCount,0);
 assert.deepEqual(data,before);
 const imported=applyImport(plan,data);
 assert.deepEqual(imported.clients.slice(1).map(x=>x.name),['Alder','Árvore; Co.']);
 assert.deepEqual(data,before);assert.equal(imported.audit.at(-1).count,2);
 assert.throws(()=>csv('clients',input,data,{name:'Customer name',email:'Customer name'}),/only one/);
 assert.throws(()=>csv('clients',input,data,{name:'missing'}),/Map the name/);
});

test('transactions reject the entire invalid or ambiguous batch, exact duplicates are skipped',()=>{
 const data=workspace(), before=structuredClone(data);
 const dup=csv('clients','name,email\n north star ,team@example.invalid\nALDER,a@example.invalid\nAlder,a@example.invalid',data);
 assert.deepEqual([dup.count,dup.duplicates,dup.issueCount],[1,2,0]);
 assert.equal(applyImport(dup,data).clients.length,2);
 const bad=csv('clients','name,email\nOne,a@example.invalid\nNorth Star,wrong@example.invalid\nThree,not-an-email',data);
 assert.deepEqual([bad.count,bad.duplicates,bad.issueCount],[1,0,2]);
 assert.throws(()=>applyImport(bad,data),/No records were imported/);
 assert.deepEqual(data,before);
 const changed=structuredClone(data);
 changed.clients.push({id:'more',name:'ALDER',email:'a@example.invalid'});
 assert.throws(()=>applyImport(dup,changed),/Preview the import again/);
});

test('timestamps require explicit offset; fractional-duration rows do not invent times',()=>{
 const data=workspace();
 const plan=csv('entries','Start At,End At,Project,Billable,Rate,Cost Rate,Notes,Currency\n2026-11-01T01:00:00-04:00,2026-11-01T01:00:00-05:00,North Star :: Web design,true,99.99,0,"Hourly ""note""",USD',data);
 const next=applyImport(plan,data), entry=next.entries[0];
 assert.equal(entry.durationMs,3_600_000);
 assert.equal(entry.rateCents,9999);
 assert.equal(entry.costRateCents,0);
 assert.equal(entry.roundedMs,entry.durationMs);
 assert.equal(entry.notes,'Hourly "note"');
 const bare=csv('entries','startAt,endAt\n2026-11-01T01:00:00,2026-11-01T02:00:00',data);
 assert.match(bare.issues[0].message,/ISO timestamp/);
 const duration=csv('entries','date;durationHours;project;billable\n2026-11-01;1,25;Web design;no',data);
 assert.equal(duration.rows[0].durationMs,4_500_000);
 assert.equal(duration.rows[0].startMs,undefined);
 assert.equal(duration.rows[0].rateCents,null);
 assert.equal(duration.rows[0].costRateCents,null);
 assert.throws(()=>applyImport(csv('entries','date,durationHours\n2026-02-30,2',data),data),/valid date/);
 assert.equal(validateWorkspace(next),next);
});

test('overlap detection checks timestamps across projects and uses actual existing segments',()=>{
 const d=workspace();
 d.entries.push({id:'paused',projectId:'p1',startMs:Date.parse('2026-11-20T10:00:00Z'),endMs:Date.parse('2026-11-20T15:00:00Z'),billable:false,
   durationMs:2*3_600_000,intervals:[[10,11],[14,15]].map(([a,b])=>({startMs:Date.parse('2026-11-20T'+a+':00:00Z'),endMs:Date.parse('2026-11-20T'+b+':00:00Z')})),rateCents:null,costRateCents:null});
 const good=csv('entries','startAt,endAt\n2026-11-20T11:00:00Z,2026-11-20T14:00:00Z',d);
 assert.equal(good.issues.length,0);
 const bad=csv('entries','startAt,endAt\n2026-11-20T10:30:00Z,2026-11-20T11:30:00Z',d);
 assert.match(bad.issues[0].message,/overlaps/);
 assert.throws(()=>applyImport(bad,d),/No records/);
 const between=csv('entries','startAt,endAt\n2026-11-21T10:30:00Z,2026-11-21T11:30:00Z\n2026-11-21T10:31:00Z,2026-11-21T11:00:00Z',d);
 assert.match(between.issues[0].message,/overlaps/);
});

test('rates preserve effective dates, implicit unknowns and existing time snapshots',()=>{
 let d=workspace();
 const plan=csv('rates','scope,target,effectiveFrom,rate,costRate,currency\nproject,p1,2026-01-01,100,25,USD\nproject,p1,2026-03-01,120,,USD',d);
 d=applyImport(plan,d);
 assert.deepEqual(snapshotRates(d,'p1','','2026-02-10'),{rateCents:10000,costRateCents:2500});
 assert.deepEqual(snapshotRates(d,'p1','','2026-03-10'),{rateCents:12000,costRateCents:2500});
 const proposed=csv('entries','date,durationHours,project,rate\n2026-01-01,2,Web design,45',d);
 d=applyImport(proposed,d);
 assert.equal(d.entries[0].rateCents,4500);
 assert.throws(()=>applyImport(csv('rates','scope,target,effectiveFrom,rate,currency\nworkspace,,2026-01-01,120,EUR',d),d),/Currency must match/);
});

test('export guards formula-like text and round-trips supported canonical formats',()=>{
 let d=emptyWorkspace();
 d=applyImport(csv('clients','name,email\n"=HYPERLINK(\"\"http://example.invalid\"\")",\nPrisma text: genuine,',d),d);
 const result=exportImportCsv('clients',d);
 assert.match(result,/"Prisma text: =HYPERLINK/);
 assert.match(result,/"Prisma text: Prisma text: genuine"/);
 assert.deepEqual(csv('clients',result,emptyWorkspace()).rows.map(x=>x.name),d.clients.map(x=>x.name));
 assert.match(toCsv(['name'],[['\t=SUM(1,2)']]),/"Prisma text: /);
 const next=applyImport(csv('projects','name,client,pricing,contract\nOffice,"=HYPERLINK(\"\"http://example.invalid\"\")",fixed,120.30',d),d);
 assert.equal(next.projects[0].contractCents,12030);
 assert.equal(csv('projects',exportImportCsv('projects',next),next).duplicates,1);
 assert.match(exportImportCsv('entries',workspace()),/durationHours/);
});

test('CSV parser handles 100,000 rows and rejects the row above the import limit',()=>{
 const lines='date,durationHours\n'+'2026-01-01,1\n'.repeat(100000);
 assert.equal(parseCsv(lines).rows.length,100000);
 assert.throws(()=>parseCsv(lines+'2026-01-01,1\n'),/100,000/);
});

test('assisted mappings prefer canonical headers and leave ambiguous suggestions unassigned',()=>{
 assert.deepEqual(suggestMapping('entries',['Work date','Duration (decimal)','Project name','Billable Rate','Task','Description','Currency Code']),
  {date:'Work date',durationHours:'Duration (decimal)',project:'Project name',activity:'Task',rate:'Billable Rate',notes:'Description',currency:'Currency Code'});
 assert.deepEqual(suggestMapping('clients',['Customer Name','Company name','Client Email']),{email:'Client Email'});
 assert.equal(suggestMapping('clients',['Name','Customer Name','Company name']).name,'Name');
 assert.equal(suggestMapping('entries',['DurationHours','Duration Hours']).durationHours,undefined);
 assert.throws(()=>csv('clients','name\nNo Name',workspace(),{name:''}),/Map the name/);
});

test('validation report covers all source rows and separates accepted candidates from batch-blocked rows',()=>{
 const d=workspace();
 const src='name,email\nExisting,r@example.invalid\nExisting,r@example.invalid\nBlocked,not-an-email\n"Multiple\nwords",';
 const review=csv('clients',src,d);
 assert.deepEqual(review.disposition.map(r=>[r.line,r.status]),[[2,'blocked'],[3,'duplicate'],[4,'invalid'],[5,'blocked']]);
 assert.match(exportImportReview(review),/"4","invalid","Invalid commercial email\."/);
 assert.match(exportImportReview(review),/"2","blocked","Not imported:/);
 assert.throws(()=>applyImport(review,d),/No records/);
 assert.equal(d.clients.length,1);
 const many=csv('clients','name,email\n'+Array.from({length:31},(_,i)=>['Test '+i,'invalid'].join(',')).join('\n'),d);
 assert.equal(many.issues.length,25);
 assert.equal(many.issueCount,31);
 assert.equal(parseCsv(exportImportReview(many)).rows.at(-1).line,32);
 const accepted=csv('clients','name\nReady',d);
 assert.equal(accepted.disposition[0].status,'ready');
 assert.match(exportImportReview(accepted),/not yet saved/);
});

const detailedHeaders='Project,Client,Description,Task,User,Email,Tags,Billable,Start Date,Start Time,End Date,End Time,Duration (h),Duration (decimal),Billable  Rate (USD),Billable Amount (USD)';
const detailed=(rows)=>[detailedHeaders,...rows].join('\n');
const c01='Web design,North Star,Review,Support,One Person,one@example.invalid,,Yes,10/12/2026,11:30 PM,11/12/2026,12:45 AM,1:15,1.25,95.25,119.06';
const c02='Web design,North Star,Write,Design,One Person,one@example.invalid,,No,11/12/2026,10:00:00,11/12/2026,10:00:37,0:00:37,0.01,0.00,0.00';
const clockify={order:'dmy',utcOffset:'-03:00',verifiedUnbilled:true};
const cfy=(input,d=workspace(),options=clockify)=>previewImport(input,{kind:'entries',clockify:options},d);

test('narrow Clockify Detailed Report maps verified dates and historical rates without importing derived amounts',()=>{
 const plan=cfy(detailed([c01,c02]));
 assert.equal(plan.count,2);assert.equal(plan.issueCount,0);
 const d=applyImport(plan,workspace()),[a,b]=d.entries;
 assert.equal(a.startMs,Date.parse('2026-12-11T02:30:00Z'));assert.equal(a.endMs,Date.parse('2026-12-11T03:45:00Z'));
 assert.equal(a.durationMs,4500000);assert.equal(a.rateCents,9525);assert.equal(a.costRateCents,null);assert.equal(a.billable,true);assert.equal(a.activity,'Support');assert.equal(a.notes,'Review');
 assert.equal(b.durationMs,37000);assert.equal(b.rateCents,0);assert.equal(b.billable,false);
 assert.equal(cfy(detailed([c01,c02]),d).duplicates,2);
});

test('Clockify profile refuses unconfirmed scope, guessed offsets, missing status, multiple users, mismatches and mixed currency',()=>{
 const src=detailed([c01,c02]);
 assert.throws(()=>cfy(src,workspace(),{...clockify,verifiedUnbilled:false}),/Confirm/);
 for(const utcOffset of ['-00:00','Europe/Paris','-15:00','03:00'])assert.throws(()=>cfy(src,workspace(),{...clockify,utcOffset}),/verified fixed offset/);
 assert.throws(()=>cfy(src.replace(',Billable,',',Other,')),/needs the English Detailed Report/);
 assert.throws(()=>cfy(src.replace('Billable  Rate (USD)','Billable Rate (EUR)')),/currency must match/);
 assert.throws(()=>cfy(src.replace('Billable  Rate (USD)','Billable Rate ($)')),/unrecognized currency label/);
 for(const [row,reason] of [
  [c02.replace('one@example.invalid','two@example.invalid'),/Multiple users/],
  [c02.replace(',No,',',,'),/Billable value is missing/],
  [c02.replace('0:00:37','0:00:36'),/timestamps and exported duration disagree/i],
  [c02.replaceAll('11/12/2026','30/02/2026'),/valid date/]
 ]){
  const d=workspace(),plan=cfy(detailed([c01,row]),d);
  assert.equal(plan.batchBlocked,true);assert.match(plan.issues[0].message,reason);
  assert.throws(()=>applyImport(plan,d),/No records were imported/);assert.equal(d.entries.length,0);
 }
});

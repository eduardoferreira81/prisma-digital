import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCustomReport,reduceReportBuilder,validateReportBuilder} from '../src/domain/report-builder-030.mjs';
import {fixture} from '../qa/report-fixture-020.mjs';
import {reportCsv} from '../src/domain/reports-020.mjs';
import {parseCsv} from '../src/domain/extras.mjs';

const save=(s, overrides={})=>reduceReportBuilder(s,{type:'report-template.save',data:{name:'Service and settlements',source:'service-performance',columns:['job','customer','professional','visitCount','plannedMinutes','actualMinutes','varianceMinutes','billedCents','receiptsCents','balanceCents'],totals:['actualMinutes','billedCents','receiptsCents'],subtotalBy:'customer',...overrides}},{id:()=> 'saved'});
const get=(s,scope)=>buildCustomReport(s,'saved',scope);
test('single completed job keeps two visits and one lifetime settlement, with export parity',()=>{
 const {s}=fixture(),job=s.jobs.find(j=>j.title==='Annex electrical service');
 save(s);const out=get(s,{jobId:job.id});
 assert.equal(out.sourceRows,1);
 assert.deepEqual(out.rows.map(r=>[r.rowType,r.actualMinutes,r.billedCents,r.receiptsCents]),[
   ['Detail',240,100000,30000],['Subtotal',240,100000,30000],['Total',240,100000,30000]]);
 assert.deepEqual([out.rows[0].visitCount,out.rows[0].plannedMinutes,out.rows[0].varianceMinutes,out.rows[0].balanceCents],[2,240,0,70000]);
 const csv=parseCsv(reportCsv(out));
 assert.deepEqual(csv.slice(1).map(r=>r.cells[0]),['Detail','Subtotal','Total']);
 assert.equal(get(s,{jobId:job.id,from:'2026-12-13'}).sourceRows,0);
});
test('incomplete duration stays unknown through subtotal and total; mixed assignment is not double-counted',()=>{
 const {s}=fixture(),job=s.jobs.find(j=>j.title==='Annex electrical service');
 const [v1,v2]=s.visits.filter(v=>v.jobId===job.id);
 delete v1.actualMinutes;
 v2.teamId=s.team.find(t=>t.id!==v1.teamId).id;
 save(s,{subtotalBy:'professional'});
 const rows=get(s,{jobId:job.id}).rows;
 assert.equal(rows[0].visitCount,2);
 assert.match(rows[0].professional,/Shared work/);
 assert.deepEqual(rows.map(r=>r.actualMinutes),[null,null,null]);
 assert.equal(rows[0].varianceMinutes,null);
 assert.equal(rows.at(-1).billedCents,100000);
});
test('only approved detail scopes and subtotal dimensions are accepted',()=>{
 const {s}=fixture();
 assert.throws(()=>save(s,{subtotalBy:'billingReference'}));
 assert.throws(()=>save(s,{subtotalBy:'location'}));
 assert.throws(()=>save(s,{subtotalBy:'customer',groupBy:'customer'}));
 assert.throws(()=>save(s,{totals:[]}));
 assert.throws(()=>save(s,{source:'customer-service',columns:['job','customer'],totals:[],subtotalBy:'customer'}));
 save(s);
 s.settings.reportTemplates[0].columns.push('sql');
 assert.throws(()=>validateReportBuilder(s));
});

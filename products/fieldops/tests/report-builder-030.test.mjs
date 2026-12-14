import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCustomReport,reduceReportBuilder,validateReportBuilder,reportTemplates} from '../src/domain/report-builder-030.mjs';
import {fixture} from '../qa/report-fixture-020.mjs';
import {reportCsv} from '../src/domain/reports-020.mjs';
import {parseCsv} from '../src/domain/extras.mjs';

const merge=(s,data)=>reduceReportBuilder(s,{type:'report-template.save',data},{id:()=>`test-report-${reportTemplates(s).length+1}`});
test('report layout validates, cannot be renamed into duplicate, updates and deletes independently',()=>{
 const {s}=fixture();
 const layout={name:'Supplier detail',source:'open-procurement',columns:['reference','outstandingCents'],sortBy:'outstandingCents',sortDirection:'desc',totals:['outstandingCents']};
 merge(s,layout);const [first]=reportTemplates(s);
 assert.throws(()=>merge(structuredClone(s),{...layout,name:'supplier DETAIL'}),/Duplicate/);
 merge(s,{...layout,id:first.id,name:'Supplier open rows'});
 assert.equal(reportTemplates(s)[0].name,'Supplier open rows');
 assert.throws(()=>merge(s,{...layout,id:first.id,source:'customer-service'}),/new template/);
 const before=s.purchaseOrders.length;
 reduceReportBuilder(s,{type:'report-template.delete',data:{id:first.id}});
 assert.equal(reportTemplates(s).length,0);assert.equal(s.purchaseOrders.length,before);
});

test('grouped supplier totals count canonical lines, respect local scope and preserve currency',()=>{
 const {s,vendor}=fixture(3);
 s.settings.currency='EUR';
 merge(s,{name:'Supplier total',source:'open-procurement',columns:['vendor'],groupBy:'vendor',totals:['outstandingCents'],sortBy:'outstandingCents',sortDirection:'desc'});
 const [layout]=reportTemplates(s);
 let report=buildCustomReport(s,layout.id,{from:'2026-12-12',to:'2026-12-12'});
 assert.equal(report.sourceRows,6);assert.equal(report.rows.length,3);
 assert.deepEqual(report.rows.map(r=>[r.vendor,r.rowCount,r.outstandingCents,r.rowType]),[
  ['Southern Supply',3,9000,'Group'],['=Harbor "North" Supply',3,7500,'Group'],[null,6,16500,'Total']
 ]);
 report=buildCustomReport(s,layout.id,{vendorId:vendor.id});
 assert.equal(report.rows.at(-1).outstandingCents,7500);
 assert.equal(report.currency,'EUR');
 const parsed=parseCsv(reportCsv(report));
 assert.equal(parsed[0].cells.at(-1),'Open commitment (EUR minor units)');
 assert.equal(parsed[1].cells[1],"'=Harbor \"North\" Supply");
 assert.equal(parsed.at(-1).cells.at(-1),'7500');
 assert.equal(buildCustomReport(s,layout.id,{from:'2026-12-13'}).rows.length,0);
});

test('customer allowlist blocks financial fields, unknown scope and foreign job even for forged template',()=>{
 const {s}=fixture();
 const owner=s.customers.find(c=>c.name==='Harborline Property Group'),other=s.customers.find(c=>c.name==='Morgan Residence');
 const foreign=s.jobs.find(j=>j.customerId===other.id);
 const layout={name:'Internal instructions not for client',source:'customer-service',columns:['date','job','location','customer'],sortBy:'date'};
 assert.throws(()=>merge(s,{...layout,columns:['job','revenueCents']}),/permitted columns/);
 assert.throws(()=>merge(s,{...layout,totals:['costCents']}),/not permitted/);
 merge(s,layout);const [t]=reportTemplates(s);
 assert.throws(()=>buildCustomReport(s,t.id,{}),/Select one customer/);
 assert.throws(()=>buildCustomReport(s,t.id,{customerId:owner.id,jobId:foreign.id}),/not part/);
 const out=buildCustomReport(s,t.id,{customerId:owner.id});
 assert.equal(out.title,'Customer Work Summary');
 assert.ok(out.rows.length>0);assert.ok(out.rows.every(r=>r.customer===owner.name));
 assert.doesNotMatch(JSON.stringify(out),/Morgan Residence|Southern Supply|Internal instructions|revenueCents/);
 const copy=structuredClone(s);copy.settings.reportTemplates[0].columns[0]='__proto__';
 assert.throws(()=>validateReportBuilder(copy),/permitted columns/);
});

test('work report separates same-label entities and leaves total cost unknown on incomplete jobs',()=>{
 const {s}=fixture();
 const complete=s.jobs.find(j=>j.completedAt&&['completed','billed'].includes(j.status));
 const original=s.customers.find(c=>c.id===complete.customerId);
 s.customers.push({...original,id:'another-customer'});
 s.jobs.push({...complete,id:'another-job',customerId:'another-customer'});
 const layout={name:'Work economics by account',source:'work-economics',columns:['customer'],groupBy:'customer',totals:['revenueCents','costCents']};
 merge(s,layout);
 const r=buildCustomReport(s,reportTemplates(s)[0].id);
 assert.equal(r.rows.filter(v=>v.customer===original.name).length,2);
 assert.equal(r.rows.at(-1).costCents,null);
 assert.ok(r.rows.at(-1).revenueCents>=0);
});

test('invalid saved layouts are rejected by the desktop backup validator',async()=>{
 const {validateState}=await import('../desktop/storage.cjs');
 const {s}=fixture();
 merge(s,{name:'Customer work',source:'customer-service',columns:['date','job']});
 assert.equal(validateState(s),s);
 for(const forge of [
  t=>t.columns.push('costCents'),
  t=>t.totals.push('resultCents'),
  t=>t.groupBy='customer',
  t=>t.sortBy='internalNote',
  t=>t.customerId='fixed-customer'
 ]){
  const bad=structuredClone(s);forge(bad.settings.reportTemplates[0]);
  assert.throws(()=>validateState(bad));
 }
});

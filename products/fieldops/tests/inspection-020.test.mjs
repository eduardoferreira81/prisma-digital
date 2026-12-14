import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeInspectionFields,inspectionVisibleFields,inspectAnswers} from '../src/domain/inspections-020.mjs';
import {report,csvExport} from '../src/domain/extras.mjs';
import {seedDemo} from '../src/demo.mjs';
import {apply} from '../src/engine.mjs';
import {reuseInspectionSection} from '../src/inspections-020.mjs';
const f=(key,type,extra={})=>({key,type,label:key,...extra});
const rules=normalizeInspectionFields([
 f('result','pass_fail',{required:true,section:'Service'}),
 f('follow','yes_no',{section:'Service',required:true,when:{key:'result',equals:'fail'}}),
 f('proof','photos',{section:'Service',required:true,when:{key:'follow',equals:true}}),
 f('staff','notes',{internal:true})
]);
const a=[{id:'p1',entityType:'jobs',entityId:'work',mime:'image/png'},{id:'p2',entityType:'jobs',entityId:'other',mime:'image/jpeg'},{id:'p3',entityType:'jobs',entityId:'work',mime:'image/svg+xml'}];
test('required only for active branches; contradictory hidden answers never persist',()=>{
 assert.deepEqual(inspectAnswers(rules,{result:'pass',follow:true,proof:['p2'],staff:'Internal'},a,'work'),{result:'pass',staff:'Internal'});
 assert.throws(()=>inspectAnswers(rules,{result:'fail'},a,'work'),/follow is required/);
 assert.deepEqual(inspectAnswers(rules,{result:'fail',follow:false},a,'work'),{result:'fail',follow:false,staff:null});
 assert.throws(()=>inspectAnswers(rules,{result:'fail',follow:true},a,'work'),/proof is required/);
 assert.deepEqual(inspectAnswers(rules,{result:'fail',follow:true,proof:['p1']},a,'work'),{result:'fail',follow:true,proof:['p1'],staff:null});
 for(const proof of [['p2'],['p3'],['p1','p1']])assert.throws(()=>inspectAnswers(rules,{result:'fail',follow:true,proof},a,'work'),/Invalid answer for proof/);
});
test('rejects forward references, cycles by construction, untyped comparisons and public dependence on internal data',()=>{
 assert.throws(()=>normalizeInspectionFields([rules[1],rules[0]]),/earlier choice/);
 assert.throws(()=>normalizeInspectionFields([rules[0],{...rules[1],when:{key:'result',equals:true}}]),/valid answer/);
 assert.throws(()=>normalizeInspectionFields([{...rules[0],internal:true},rules[1]]),/internal-only/);
});
test('reusing a section remaps its dependencies to fresh field ids',()=>{
 let seq=0;
 const copy=reuseInspectionSection(rules,'Service','Second service',()=>`test${++seq}`);
 assert.deepEqual(copy.fields.map(x=>x.key),['test1','test2','test3']);
 assert.deepEqual(copy.fields.at(-1).when,{key:'test2',equals:true});
 assert.equal(copy.dropped,0);
 assert.doesNotThrow(()=>normalizeInspectionFields([...rules,...copy.fields]));
});
test('revision keeps original checklist; customer CSV omits hidden and internal answers',()=>{
 let s=seedDemo(new Date('2026-12-12T15:00:00Z'));const j=s.jobs.find(x=>x.status==='completed');
 const save=(type,data)=>s=apply(s,type,data);
 save('template.add',{name:'Future work',fields:rules});const t=s.templates.at(-1);
 save('inspection.add',{jobId:j.id,customerFacing:true,templateId:t.id,values:{result:'pass',staff:'Confidential diagnosis'}});
 const i=s.inspections.at(-1);assert.deepEqual(inspectionVisibleFields(i.templateFields,i.values,'customer').map(x=>x.key),['result']);
 save('template.revise',{id:t.id,fields:[{...rules[0],label:'Revised label'}]});
 assert.equal(s.inspections.at(-1).templateFields[0].label,'result');
 const client=csvExport(report(s,'inspection-results',{customerId:j.customerId}));
 assert.match(client,/Future work/);assert.doesNotMatch(client,/Confidential|staff|proof|follow|Revised label/);
 const internal=csvExport(report(s,'internal-inspections'));
 assert.match(internal,/Confidential diagnosis/);assert.doesNotMatch(internal,/Revised label/);
});

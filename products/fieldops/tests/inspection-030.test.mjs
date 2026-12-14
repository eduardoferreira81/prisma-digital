import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeInspectionFields,inspectionVisibleFields,inspectAnswers} from '../src/domain/inspections-020.mjs';
import {seedDemo} from '../src/demo.mjs';
import {apply} from '../src/engine.mjs';
import {reuseInspectionSection} from '../src/inspections-020.mjs';
const q=(key,type,extra={})=>({key,type,label:key,...extra});
const c=(key,op,value)=>({key,op,...(value===undefined?{}:{value})});
const group=(mode,...clauses)=>({mode,clauses});
const sectionRule=group('any',c('reading','gt',80),c('exception','eq',true));
const validated=normalizeInspectionFields([
 q('reading','number'),
 q('exception','yes_no'),
 q('note','notes',{section:'Review',sectionRule,required:true,rule:group('all',c('reading','present'),c('exception','eq',false))}),
 q('manager','text',{section:'Review',sectionRule,internal:true})
]);
const keys=(fields,values,audience)=>inspectionVisibleFields(fields,values,audience).map(row=>row.key);
test('section OR and field AND compose with numeric thresholds and zero',()=>{
 assert.deepEqual(keys(validated,{reading:0,exception:false}),['reading','exception']);
 assert.deepEqual(keys(validated,{reading:80,exception:false}),['reading','exception']);
 assert.deepEqual(keys(validated,{reading:81,exception:false}),['reading','exception','note','manager']);
 assert.deepEqual(keys(validated,{reading:81,exception:true}),['reading','exception','manager']);
 assert.deepEqual(keys(validated,{reading:81,exception:false},'customer'),['reading','exception','note']);
 assert.deepEqual(inspectAnswers(validated,{reading:80,exception:false,note:'stale'},[],'job'),{reading:80,exception:false});
 assert.throws(()=>inspectAnswers(validated,{reading:81,exception:false},[],'job'),/note is required/);
});
test('presence handles false, zero, empty arrays, whitespace and hidden controllers',()=>{
 const fields=normalizeInspectionFields([
  q('zero','number'),q('bool','yes_no'),q('notes','notes'),q('photos','photos'),
  q('inspect','text',{rule:group('all',c('zero','present'),c('bool','present'),c('notes','absent'),c('photos','absent'))}),
  q('hidden','text',{rule:group('all',c('bool','eq',true))}),
  q('dep','text',{rule:group('all',c('hidden','absent'))})
 ]);
 assert.deepEqual(keys(fields,{zero:0,bool:false,notes:'   ',photos:[]}),['zero','bool','notes','photos','inspect']);
 assert.deepEqual(keys(fields,{zero:0,bool:true,notes:'   ',photos:[]}),['zero','bool','notes','photos','inspect','hidden','dep']);
});
test('cycles, inconsistent named section rules, unsafe comparisons and private inference are rejected',()=>{
 assert.throws(()=>normalizeInspectionFields([q('a','number',{rule:group('all',c('a','present'))})]),/earlier field/);
 assert.throws(()=>normalizeInspectionFields([q('a','number',{rule:group('all',c('b','present'))}),q('b','number',{rule:group('all',c('a','present'))})]),/earlier field/);
 assert.throws(()=>normalizeInspectionFields([q('secret','text',{internal:true}),q('public','text',{section:'Visible',sectionRule:group('all',c('secret','present'))})]),/internal-only/);
 assert.throws(()=>normalizeInspectionFields([q('a','number'),q('b','text',{section:'X',sectionRule:group('all',c('a','present'))}),q('d','text',{section:'X'})]),/share the same/);
 assert.throws(()=>normalizeInspectionFields([q('a','number'),q('b','text',{rule:group('all',c('a','gt',Infinity))})]),/valid comparison/);
 assert.throws(()=>normalizeInspectionFields([q('a','number'),q('b','text',{rule:group('all',c('a','gt','100'))})]),/valid comparison/);
});
test('historical inspection snapshot retains advanced criteria after revision; legacy when unchanged',()=>{
 let s=seedDemo(new Date('2026-12-12T15:00:00Z'));const j=s.jobs.find(x=>x.status==='completed');
 const save=(type,data)=>s=apply(s,type,data);
 save('template.add',{name:'Review',fields:validated});const t=s.templates.at(-1);
 save('inspection.add',{jobId:j.id,templateId:t.id,values:{reading:81,exception:false,note:'Passed review'}});
 const before=structuredClone(s.inspections.at(-1));
 save('template.revise',{id:t.id,fields:[q('result','yes_no'),q('note','notes',{when:{key:'result',equals:true}})]});
 assert.deepEqual(s.inspections.at(-1),before);
 assert.deepEqual(keys(s.templates.at(-1).fields,{result:true}),['result','note']);
 const copy=reuseInspectionSection(validated,'Review','Copied',()=>globalThis.crypto.randomUUID().replaceAll('-',''));
 assert.equal(copy.dropped,3);
 assert.ok(copy.fields.every(f=>!f.rule&&!f.sectionRule));
});

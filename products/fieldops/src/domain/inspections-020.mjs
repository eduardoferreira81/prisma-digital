export const fieldTypes=Object.freeze(['text','number','pass_fail','yes_no','not_applicable','notes','photos']);
const conditionKinds={pass_fail:['pass','fail'],yes_no:[true,false],not_applicable:['n/a']};
const key=/^[A-Za-z][A-Za-z0-9_]{0,49}$/;
const blocked=new Set(['constructor','prototype','__proto__']);
export const photoTypes=Object.freeze(['image/png','image/jpeg','image/webp']);
const label=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=max?s.trim():null;
export function eligibleInspectionPhotos(attachments,jobId){
 return attachments.filter(a=> (a.jobId===jobId || (a.entity==='job'&&a.entityId===jobId) || (['job','jobs'].includes(a.entityType)&&a.entityId===jobId)) && photoTypes.includes(a.mime||a.type||a.mimeType));
}
export function inspectionConditionOptions(type){return conditionKinds[type]??[];}
const isNumber=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER;
export const conditionOperators=Object.freeze({
 eq:'Equals',ne:'Does not equal',gt:'Greater than',gte:'At least',lt:'Less than',lte:'At most',present:'Has an answer',absent:'Has no answer'
});
export function inspectionOperators(type){
 return type==='number'?['eq','ne','gt','gte','lt','lte','present','absent']:
  inspectionConditionOptions(type).length?['eq','ne','present','absent']:['present','absent'];
}
export const inspectionRuleKeys=f=>[...(f.when?[f.when.key]:[]),...['rule','sectionRule'].flatMap(k=>(f[k]?.clauses??[]).map(c=>c.key))];
function normalizeRule(rule,prior,internal){
 if(!rule||!['all','any'].includes(rule.mode)||!Array.isArray(rule.clauses)||!rule.clauses.length||rule.clauses.length>8)
  throw new Error('Each condition group must use All or Any with 1–8 rules.');
 const used=new Set();
 const clauses=rule.clauses.map(c=>{
  const source=prior.get(c?.key);
  if(!source||!inspectionOperators(source.type).includes(c.op))throw new Error('A condition must use an earlier field and a compatible operator.');
  if(source.internal&&!internal)throw new Error('A customer field cannot depend on an internal-only answer.');
  const presence=c.op==='present'||c.op==='absent';
  if(!presence&&!(source.type==='number'?isNumber(c.value):inspectionConditionOptions(source.type).includes(c.value)))
   throw new Error('Enter a valid comparison value.');
  const v={key:source.key,op:c.op,...(presence?{}:{value:c.value})};
  if(used.has(JSON.stringify(v)))throw new Error('Duplicate condition in a group.');
  used.add(JSON.stringify(v));return v;
 });
 return {mode:rule.mode,clauses};
}
export function normalizeInspectionFields(fields){
 if(!Array.isArray(fields)||!fields.length||fields.length>100)throw new Error('Use 1–100 inspection fields.');
 const prior=new Map(), sections=new Map();
 return fields.map(f=>{
   if(!f||typeof f.key!=='string'||!key.test(f.key)||blocked.has(f.key)||prior.has(f.key)||!fieldTypes.includes(f.type))throw new Error('Invalid or duplicate inspection field.');
   const name=label(f.label,160);
   if(!name)throw new Error('Enter a field label of up to 160 characters.');
   if((f.required!=null&&typeof f.required!=='boolean')||(f.internal!=null&&typeof f.internal!=='boolean'))throw new Error('Invalid inspection field flag.');
   const out={key:f.key,label:name,type:f.type,required:f.required===true};
   if(f.internal===true)out.internal=true;
   if(f.section!=null&&f.section!==''){
     const section=label(f.section,80);
     if(!section)throw new Error('Enter a section name of up to 80 characters.');
     out.section=section;
   }
   if(f.when!=null&&f.rule!=null)throw new Error('Choose a simple condition or a grouped condition, not both.');
   if(f.rule!=null)out.rule=normalizeRule(f.rule,prior,out.internal);
   if(f.sectionRule!=null){
     if(!out.section)throw new Error('Name the section before adding conditions.');
     out.sectionRule=normalizeRule(f.sectionRule,prior,out.internal);
   }
   if(out.section){
    const signature=JSON.stringify(out.sectionRule??null);
    if(sections.has(out.section)&&sections.get(out.section)!==signature)throw new Error('All fields in a named section must share the same section condition.');
    sections.set(out.section,signature);
   }
   if(f.when!=null){
     const source=prior.get(f.when.key);
     if(!source||!inspectionConditionOptions(source.type).includes(f.when.equals))throw new Error('A condition must reference an earlier choice and one valid answer.');
     if(source.internal&&!out.internal)throw new Error('A customer field cannot depend on an internal-only answer.');
     out.when={key:source.key,equals:f.when.equals};
   }
   prior.set(out.key,out);
   return out;
 });
}
function matchesRule(rule,active,values){
 if(!rule)return true;
 const matches=({key,op,value})=>{
  // A controller which is itself hidden is never evaluated, including absence.
  if(!active.has(key))return false;
  const v=Object.hasOwn(values,key)?values[key]:null;
  if(typeof v==='symbol')return false;
  const present=v!=null&&v!==''&&!(typeof v==='string'&&!v.trim())&&!(Array.isArray(v)&&!v.length);
  switch(op){
   case 'present':return present;
   case 'absent':return !present;
   case 'eq':return present&&v===value;
   case 'ne':return present&&v!==value;
   case 'gt':return isNumber(v)&&v>value;
   case 'gte':return isNumber(v)&&v>=value;
   case 'lt':return isNumber(v)&&v<value;
   case 'lte':return isNumber(v)&&v<=value;
   default:return false;
  }
 };
 return rule.mode==='all'?rule.clauses.every(matches):rule.mode==='any'&&rule.clauses.some(matches);
}
function activeInspectionFields(fields,values){
 const active=new Set();
 for(const f of fields){
  const simple=!f.when||(active.has(f.when.key)&&Object.hasOwn(values,f.when.key)&&values[f.when.key]===f.when.equals);
  if(simple&&matchesRule(f.sectionRule,active,values)&&matchesRule(f.rule,active,values))active.add(f.key);
 }
 return active;
}
export function inspectionVisibleFields(fields,values={},audience='internal'){
 const active=activeInspectionFields(fields,values);
 return fields.filter(f=>active.has(f.key)&&(audience!=='customer'||!f.internal));
}
export function inspectAnswers(fields,values,attachments,jobId){
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!fields.some(f=>f.key===k)))throw new Error('Invalid inspection fields.');
 const active=activeInspectionFields(fields,values), photos=new Set(eligibleInspectionPhotos(attachments,jobId).map(a=>a.id));
 let photoCount=0;
 const normalized=[];
 for(const f of fields){
  if(!active.has(f.key))continue;
  const v=Object.hasOwn(values,f.key)?values[f.key]:null;
  const missing=v==null||v===''||(typeof v==='string'&&!v.trim())||(f.type==='photos'&&Array.isArray(v)&&!v.length);
  if(missing){
   if(f.required)throw new Error(f.label+' is required.');
   normalized.push([f.key,null]);continue;
  }
  if((f.type==='text'||f.type==='notes')&&label(v,5000)){normalized.push([f.key,v.trim()]);continue;}
  if(f.type==='number'&&isNumber(v)){normalized.push([f.key,v]);continue;}
  if(inspectionConditionOptions(f.type).includes(v)){normalized.push([f.key,v]);continue;}
  if(f.type==='photos'&&Array.isArray(v)&&v.length<=30&&new Set(v).size===v.length&&v.every(id=>typeof id==='string'&&photos.has(id))){
   photoCount+=v.length;
   if(photoCount>60)throw new Error('Use up to 60 photos per inspection.');
   normalized.push([f.key,[...v]]);continue;
  }
  throw new Error('Invalid answer for '+f.label+'.');
 }
 return Object.fromEntries(normalized);
}

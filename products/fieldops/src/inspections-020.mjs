import {fieldTypes,inspectionConditionOptions,inspectionVisibleFields,eligibleInspectionPhotos,normalizeInspectionFields,inspectionOperators,conditionOperators,inspectionRuleKeys} from './domain/inspections-020.mjs';
const types={text:'Short text',number:'Number',pass_fail:'Pass / fail',yes_no:'Yes / no',not_applicable:'Not applicable',notes:'Notes',photos:'Photos'};
const showChoice=v=>({true:'Yes',false:'No',pass:'Pass',fail:'Fail','n/a':'Not applicable'})[v];
const blank=(key,section='')=>({key,label:'',type:'text',required:false,internal:false,section});
const encoded=v=>JSON.stringify(v);
export function reuseInspectionSection(fields,section,label,keygen){
 const part=fields.filter(f=>f.section===section);
 if(!part.length)throw Error('Select a section to reuse.');
 const remap=new Map(part.map(f=>[f.key,keygen()]));
 // Retain only conditions whose source is available inside the copied section.
 let dropped=0;
 const copies=part.map(f=>{
  const clone={...f,key:remap.get(f.key),section:label};
  if(f.when&&remap.has(f.when.key))clone.when={...f.when,key:remap.get(f.when.key)};
  else if(f.when){delete clone.when;dropped++;}
  for(const kind of ['rule','sectionRule']){
   if(!f[kind])continue;
   // Never drop individual clauses: an incomplete OR/AND changes meaning.
   if(f[kind].clauses.every(c=>remap.has(c.key)))clone[kind]={...f[kind],clauses:f[kind].clauses.map(c=>({...c,key:remap.get(c.key)}))};
   else{delete clone[kind];dropped++;}
  }
  return clone;
 });
 return {fields:copies,dropped};
}
export function mountTemplateEditor(target,{initial=null,templates=[],save,close,esc}){
 let seq=0;const next=()=>{let k;do{k='q'+(++seq)}while(fields.some(f=>f.key===k));return k;};
 let fields=initial?structuredClone(initial.fields):[blank('q1')],name=initial?.name??'',busy=false;
 const options=(rows,value)=>rows.map(([k,l])=>'<option value="'+esc(k)+'"'+(String(value)===String(k)?' selected':'')+'>'+esc(l)+'</option>').join('');
 const sel=(k,l,rows,value)=>'<label class="field"><span>'+esc(l)+'</span><select data-edit="'+k+'">'+options(rows,value)+'</select></label>';
 const inp=(k,l,value,len)=>'<label class="field"><span>'+esc(l)+'</span><input data-edit="'+k+'" maxlength="'+len+'" value="'+esc(value??'')+'"></label>';
 const check=(k,l,v)=>'<label class="inspect-check"><input type="checkbox" data-edit="'+k+'"'+(v?' checked':'')+'> '+esc(l)+'</label>';
 const latest=templates.filter(t=>!templates.some(x=>x.familyId===t.familyId&&x.version>t.version));
 const reusable=latest.flatMap(t=>[...new Set(t.fields.map(f=>f.section).filter(Boolean))].map(section=>({t,section})));
 const control=(scope,i,kind)=>scope+'-'+i+'-'+kind;
 const ruleEditor=(f,i,scope)=>{
  const group=f[scope], title=scope==='rule'?'Field conditions':'Section conditions';
  if(scope==='sectionRule'&&(!f.section?.trim()||fields.findIndex(v=>v.section?.trim()===f.section.trim())!==i))return '';
  const first=scope==='rule'?i:fields.findIndex(v=>v.section?.trim()===f.section.trim());
  const internal=scope==='rule'?f.internal:fields.filter(v=>v.section?.trim()===f.section.trim()).every(v=>v.internal);
  const parents=fields.slice(0,first).filter(x=>!x.internal||internal);
  const button=(act,label,idx='')=>'<button type="button" class="button" data-template-action="'+act+'" data-rule-scope="'+scope+'" data-clause="'+idx+'">'+label+'</button>';
  if(!group)return parents.length?button('add-group','Add '+title.toLowerCase()):'';
  return '<fieldset class="inspect-editor-row inspect-rule"><legend>'+title+'</legend>'+
    sel(control(scope,0,'mode'),'Match',[['all','All (AND)'],['any','Any (OR)']],group.mode)+
    group.clauses.map((c,n)=>{
     const parent=parents.find(q=>q.key===c.key), operators=parent?inspectionOperators(parent.type):[];
     return '<div class="form-grid">'+
     sel(control(scope,n,'field'),'Earlier field',[['','Choose a field'],...parents.map((p,j)=>[p.key,p.label||'Field '+(j+1)]),...(!parent&&c.key?[[c.key,'Unavailable earlier field']]:[])],c.key)+
     sel(control(scope,n,'operator'),'Operator',[...operators.map(op=>[op,conditionOperators[op]]),...(!operators.includes(c.op)?[[c.op,'Choose a compatible operator']]:[])],c.op)+
     (parent&&c.op!=='present'&&c.op!=='absent'?(parent.type==='number'?
      inp(control(scope,n,'value'),'Number to compare',c.value,20):
      sel(control(scope,n,'choice'),'Answer to compare',[['','Choose an answer'],...inspectionConditionOptions(parent.type).map(x=>[encoded(x),showChoice(x)])],c.value===undefined?'':encoded(c.value))):'')+
     button('remove-clause','Remove condition',n)+'</div>';
    }).join('')+ (group.clauses.length<8?button('add-clause','Add condition'):'')+button('remove-group','Remove '+title.toLowerCase())+'</fieldset>';
 };
 const writeRule=(f,scope,value)=>{
  const group=scope==='rule'?[f]:fields.filter(v=>v.section?.trim()&&v.section.trim()===f.section?.trim());
  for(const target of group){if(value)target[scope]=value;else delete target[scope];}
 };
 const draw=(focus=null)=>{
  target.innerHTML='<form id="inspection-template-editor"><div class="dialog-body"><p class="helper">Build a versioned inspection template. Fields and named sections can depend on earlier answers. Use simple choices or combine rules with All (AND) / Any (OR). Internal-only fields never appear in a customer copy.</p>'+
    '<label class="field"><span>Template name</span><input name="template-name" maxlength="160" required value="'+esc(name)+'"></label>'+
    '<div class="inspect-editor-list">'+fields.map((f,i)=>{
      const parents=fields.slice(0,i).filter(x=>inspectionConditionOptions(x.type).length&&(!x.internal||f.internal));
      const parent=parents.find(x=>x.key===f.when?.key);
      return '<fieldset class="inspect-editor-row" data-inspect-key="'+esc(f.key)+'"><legend>Field '+(i+1)+'</legend>'+
        '<div class="form-grid">'+inp('label','Label',f.label,160)+inp('section','Section (optional)',f.section,80)+
          sel('type','Answer type',fieldTypes.map(k=>[k,types[k]]),f.type)+
          '<div class="inspect-checks">'+check('required','Required when shown',f.required)+check('internal','Internal only',f.internal)+'</div>'+
          (f.rule?'':sel('source','Show this field when',[['','Always show'],...parents.map((x,n)=>[x.key,x.label||'Earlier choice '+(n+1)]),...(!parent&&f.when?[[f.when.key,'Invalid earlier field: change or clear this rule']]:[])],f.when?.key??''))+
          (!f.rule&&parent?sel('answer','Earlier field answer',[['','Choose an answer'],...inspectionConditionOptions(parent.type).map(x=>[encoded(x),showChoice(x)]),...(f.when?.equals!==undefined&&!inspectionConditionOptions(parent.type).includes(f.when.equals)?[[encoded(f.when.equals),'Invalid answer: select a new value']]:[])],f.when?.equals===undefined?'':encoded(f.when.equals)):'')+
        '</div><div class="inspect-condition-actions">'+ruleEditor(f,i,'rule')+'<div class="inspect-section-tools">'+ruleEditor(f,i,'sectionRule')+'</div>'+'</div><button class="button" type="button" data-template-action="remove"'+(fields.length===1?' disabled':'')+'>Remove field</button></fieldset>';
    }).join('')+'</div>'+
    '<p><button class="button" type="button" data-template-action="add"'+(fields.length>=100?' disabled':'')+'>Add field</button></p>'+
    (reusable.length?'<fieldset class="inspect-reuse"><legend>Reuse a section</legend><label class="field"><span>Existing section</span><select name="section-copy">'+options([['','Choose a section'],...reusable.map((r,i)=>[i,r.t.name+' · '+r.section])],'')+'</select></label><button class="button" type="button" data-template-action="reuse">Copy section</button></fieldset>':'')+
    '<p id="form-error" class="form-error" role="alert"></p></div><footer class="dialog-foot"><button class="button" type="button" data-template-action="cancel">Cancel</button><button class="button primary" type="submit">Save template</button></footer></form>';
  if(focus)target.querySelectorAll('[data-inspect-key]').forEach(r=>{if(r.dataset.inspectKey===focus.key)r.querySelector('[data-edit="'+focus.control+'"]')?.focus();});
 };
 const input=e=>{
  const c=e.target,k=c.dataset.edit, row=c.closest('[data-inspect-key]'),f=fields.find(x=>x.key===row?.dataset.inspectKey);
  if(c.name==='template-name'){name=c.value;return;}
  if(!f||!k)return;
  const match=/^(rule|sectionRule)-(\d+)-(mode|field|operator|value|choice)$/.exec(k);
  if(match){
   const [,scope,idx,part]=match, current=structuredClone(f[scope]);
   if(part==='mode')current.mode=c.value;
   else{
    const clause=current.clauses[Number(idx)];
    if(part==='field'){
     clause.key=c.value;delete clause.value;
     clause.op=inspectionOperators(fields.find(x=>x.key===c.value)?.type)[0];
    }else if(part==='operator'){clause.op=c.value;delete clause.value;}
    else if(part==='choice'){clause.value=c.value?JSON.parse(c.value):undefined;}
    else if(part==='value'){
     const v=c.value.trim();clause.value=/^-?\d{1,12}(?:\.\d{1,3})?$/.test(v)?Number(v):v;
    }
   }
   writeRule(f,scope,current);
   if(part==='field'||part==='operator')draw({key:f.key,control:k});
   return;
  }
  if(k==='source'){if(c.value)f.when={key:c.value};else delete f.when;draw({key:f.key,control:k});}
  else if(k==='answer')f.when.equals=c.value?JSON.parse(c.value):undefined;
  else if(k==='label'||k==='section'){
   f[k]=c.value;
   if(k==='section'&&e.type==='change'){
    const peer=fields.find(v=>v!==f&&v.section?.trim()&&v.section.trim()===f.section?.trim());
    if(peer){ if(peer.sectionRule)f.sectionRule=peer.sectionRule;else delete f.sectionRule; }
    else if(!f.section?.trim())delete f.sectionRule;
   }
   if(k==='section')for(const el of target.querySelectorAll('[data-inspect-key]')){
    const index=fields.findIndex(v=>v.key===el.dataset.inspectKey);
    const slot=el.querySelector('.inspect-section-tools');
    const html=ruleEditor(fields[index],index,'sectionRule');
    if(slot.innerHTML!==html)slot.innerHTML=html;
   }
  }
  else if(k==='type'||k==='internal'){
   f[k]=c.type==='checkbox'?c.checked:c.value;
   // Keep incompatible rules in memory so the save explicitly fails, rather
   // than quietly converting conditional fields to always visible.
   draw({key:f.key,control:k});
  } else if(k==='required')f.required=c.checked;
 };
 draw();
 target.addEventListener('input',e=>{if(e.target.matches('input:not([type=checkbox])'))input(e);});
 target.addEventListener('change',e=>{if(e.target.matches('select,[type=checkbox],input[data-edit=section]'))input(e);});
 target.addEventListener('click',e=>{
  const button=e.target.closest('[data-template-action]');if(!button)return;
  switch(button.dataset.templateAction){
   case 'cancel': if(!busy)close();break;
   case 'add': if(fields.length<100){const f=blank(next(),fields.at(-1)?.section);if(fields.at(-1)?.sectionRule)f.sectionRule=fields.at(-1).sectionRule;fields.push(f);draw({key:f.key,control:'label'});}break;
   case 'add-group':case 'remove-group':case 'add-clause':case 'remove-clause':{
    const f=fields.find(x=>x.key===button.closest('[data-inspect-key]')?.dataset.inspectKey), scope=button.dataset.ruleScope;
    if(!f||!['rule','sectionRule'].includes(scope))break;
    const action=button.dataset.templateAction;
    const previous=f[scope]&&structuredClone(f[scope]);
    const group=previous??{mode:'all',clauses:[]};
    if(action==='add-group'){
     if(scope==='rule'&&f.when){group.clauses.push({key:f.when.key,op:'eq',value:f.when.equals});delete f.when;}
     else group.clauses.push({key:'',op:'present'});
    }else if(action==='add-clause'&&group.clauses.length<8)group.clauses.push({key:'',op:'present'});
    else if(action==='remove-clause')group.clauses.splice(Number(button.dataset.clause),1);
    writeRule(f,scope,action==='remove-group'||!group.clauses.length?null:group);
    draw({key:f.key,control:group.clauses.length?control(scope,group.clauses.length-1,'field'):'label'});break;
   }
   case 'remove': {
    const key=button.closest('[data-inspect-key]')?.dataset.inspectKey;
    if(fields.length<=1)break;
    if(fields.some(f=>inspectionRuleKeys(f).includes(key))){target.querySelector('#form-error').textContent='Remove dependent conditions before deleting this field.';break;}
    fields=fields.filter(f=>f.key!==key);draw();target.querySelector('[data-template-action="add"]')?.focus();break;
   }
   case 'reuse': {
    const value=target.querySelector('[name="section-copy"]').value, r=value===''?null:reusable[Number(value)];
    if(!r){target.querySelector('#form-error').textContent='Select a section to copy.';break;}
    const a=reuseInspectionSection(r.t.fields,r.section,r.section.slice(0,73)+' (copy)',next);
    if(fields.length+a.fields.length>100){target.querySelector('#form-error').textContent='A template can contain up to 100 fields.';break;}
    if(a.dropped){target.querySelector('#form-error').textContent='This section uses conditions from outside the section. Re-create its fields and conditions in the new template instead of copying an incomplete rule.';break;}
    fields.push(...a.fields);draw({key:a.fields[0].key,control:'label'});
    break;
   }
  }
 });
 target.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(busy)return;
  const submit=e.target.querySelector('[type="submit"]');busy=true;submit.disabled=true;
  try{await save({name,fields:normalizeInspectionFields(fields),...(initial?{id:initial.id}:{})});close();}
  catch(e){target.querySelector('#form-error').textContent=e.message;}
  finally{busy=false;submit.disabled=false;}
 });
}
export function mountInspectionAnswers(target,{template,jobId,attachments,field,parse,esc}){
 target.innerHTML='';if(!template)return ()=>({});
 const source=template.fields;
 const images=eligibleInspectionPhotos(attachments,jobId).map(a=>[a.id,a.name]);
 const rows=source.map(f=>{
  const kind=({notes:'textarea',number:'decimal',photos:'multiselect',text:'text'})[f.type]??'select';
  const options=f.type==='photos'?images:inspectionConditionOptions(f.type).map(x=>[String(x),showChoice(x)]);
  return {...f,kind,options,name:'ans-'+f.key,required:false,
   hint:f.type==='photos'&&!images.length?'Attach a JPEG, PNG or WebP to this work order first.':f.required?'Required when shown.':undefined};
 });
 const chunks=[];
 for(const f of rows){
  const section=f.section??'Inspection fields';
  if(chunks.at(-1)?.section!==section)chunks.push({section,fields:[]});
  chunks.at(-1).fields.push(f);
 }
 target.innerHTML=chunks.map(({section,fields})=>'<fieldset class="inspect-answer-section"><legend>'+esc(section)+'</legend><div class="form-grid">'+fields.map(f=>'<div data-answer-key="'+esc(f.key)+'">'+field({...f,label:f.label+(f.internal?' (internal only)':'')})+'</div>').join('')+'</div></fieldset>').join('');
 const mapped=new Map([...target.querySelectorAll('[data-answer-key]')].map(d=>[d.dataset.answerKey,d]));
 function read(onlyActive=false){
  const values={};
  const raw=new FormData(target.closest('form'));
  for(const f of rows){
   if(onlyActive&&mapped.get(f.key).hidden)continue;
   let v;
   // Changes in controller choices must not be blocked by an incomplete
   // numeric text field elsewhere. Validate typed entries on submission.
   try{v=parse(f,raw);}catch(e){if(onlyActive)throw e;v=Symbol('unparsed');}
   if(f.type==='yes_no')v=v==='true'?true:v==='false'?false:null;
   values[f.key]=v;
  }
  return values;
 }
 const refresh=()=>{
  const visible=new Set(inspectionVisibleFields(source,read()).map(f=>f.key));
  for(const f of source){
   const row=mapped.get(f.key),show=visible.has(f.key),control=row.querySelector('input,select,textarea');
   if(!show&&control.tagName==='SELECT')for(const opt of control.options)opt.selected=false;
   else if(!show)control.value='';
   row.hidden=!show;control.disabled=!show;control.required=show&&f.required;
  }
  for(const group of target.querySelectorAll('.inspect-answer-section'))group.hidden=!group.querySelector('[data-answer-key]:not([hidden])');
 };
 target.onchange=refresh;target.oninput=refresh;refresh();
 return ()=>read(true);
}

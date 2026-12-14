import {buildCustomReport,reportBuilderConfig,reportBuilderSources,reportTemplates} from './domain/report-builder-030.mjs';
import {stockLocations} from './domain/reports-020.mjs';

const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const b=(action,label)=>'<button type="button" class="button" data-act="rbuild:'+action+'">'+escape(label)+'</button>';
const s=(key,label,opts,value,placeholder='')=>'<label class="field"><span>'+escape(label)+'</span><select class="filter" data-filter="'+key+'">'+
 (placeholder?'<option value="">'+escape(placeholder)+'</option>':'')+opts.map(([k,n])=>'<option value="'+escape(k)+'"'+(k===value?' selected':'')+'>'+escape(n)+'</option>').join('')+'</select></label>';
const date=(k,label,value)=>'<label class="field"><span>'+label+'</span><input class="filter" type="date" data-filter="'+k+'" value="'+escape(value)+'"></label>';
const choices=(rows)=>rows.slice(0,800).map(r=>[r.id,r.name??r.title]);
const defSource='work-economics';
const active=(state,ui)=>reportTemplates(state).find(t=>t.id===ui.rbTemplate);
const fieldScope=Object.freeze({from:'rbFrom',to:'rbTo',customerId:'rbCustomer',jobId:'rbJob',vendorId:'rbVendor',storage:'rbStorage'});
export function builderReport(state,ui){
 const t=active(state,ui);
 if(!t)throw new Error('Choose a saved template. Use New template to create one.');
 return buildCustomReport(state,t.id,Object.fromEntries(Object.entries(fieldScope).map(([k,v])=>[k,ui[v]??''])));
}
export function renderBuilderPanel(state,ui){
 const current=active(state,ui), def=current?reportBuilderConfig(current.source):null;
 const controls=['<div class="form-grid">',
  s('rbTemplate','Saved report',choices(reportTemplates(state)),ui.rbTemplate,'Select a template'),
  s('rbSource','Source for new template',Object.entries(reportBuilderSources),ui.rbSource||defSource),
  '</div><div class="toolbar spacer">'+b('new','New template')+(current?b('edit','Edit template')+b('delete','Delete template')+b('clear','Clear scope'):'')+'</div>'];
 if(def){
  const has=k=>def.filters.includes(k);
  const scopedJobs=state.jobs.filter(j=>!ui.rbCustomer||!has('customerId')||j.customerId===ui.rbCustomer);
  controls.push('<div class="form-grid spacer">');
  if(has('customerId'))controls.push(s('rbCustomer','Customer',choices(state.customers),ui.rbCustomer,def.audience==='customer'?'Required for customer file':'All customers'));
  if(has('jobId'))controls.push(s('rbJob','Work order',choices(scopedJobs),ui.rbJob,'All work orders'));
  if(has('vendorId'))controls.push(s('rbVendor','Supplier',choices(state.vendors??[]),ui.rbVendor,'All suppliers'));
  if(has('storage'))controls.push(s('rbStorage','Stock location',stockLocations(state).map(n=>[n,n]),ui.rbStorage,'All stock locations'));
  if(has('from'))controls.push(date('rbFrom','From',ui.rbFrom??''));
  if(has('to'))controls.push(date('rbTo','Through',ui.rbTo??''));
  controls.push('</div><p class="helper">Format: '+escape(def.label)+' · '+(def.audience==='customer'?'Customer copy; select one customer.':'Internal only.')+' Scope is not saved with the template.</p>');
 }
 return '<section class="panel"><div class="spacer"><h2>Custom report builder</h2>'+controls.join('')+'</div></section>';
}
const select=(name,label,options,value='',required=false)=>({name,label,kind:'select',options,value,required});
const yesNo=[['yes','Include'],['no','Omit']];
function editFields(def,template){
 const columns=def.columns.map(c=>[c.key,c.label]);
 const group=def.group.map(k=>columns.find(([n])=>n===k));
 const totals=def.totals.map(k=>columns.find(([n])=>n===k));
 return [{name:'name',label:'Template name',kind:'text',value:template?.name,required:true},
  select('groupBy','Group rows by',group,template?.groupBy),
  ...(def.audience==='internal'?[select('subtotalBy','Subtotal detail rows by',group,template?.subtotalBy)]:[]),
  select('sortBy','Sort by',[...columns,['rowCount','Rows (grouped only)']],template?.sortBy),
  select('sortDirection','Sort direction',[['asc','Ascending'],['desc','Descending']],template?.sortDirection||'asc',true),
  ...columns.map(([id,label],i)=>select('col-'+id,'Column: '+label,yesNo,template?.columns.includes(id)?'yes':!template&&i<5?'yes':'no')),
  ...totals.map(([id,label])=>select('total-'+id,'Total: '+label,yesNo,template?.totals.includes(id)?'yes':'no'))];
}
export function builderAction(act,_id,state,{ui,render,showNewAction,showQuestion,change}){
 const current=active(state,ui);
 const clear=()=>{for(const k of Object.values(fieldScope))delete ui[k];};
 if(act==='clear'){clear();render();return;}
 if(act==='delete'){
  if(!current)throw Error('Choose a saved report template.');
  return showQuestion('Delete report template','This removes the layout only and never changes source records.',async()=>{
    await change('report-template.delete',{id:current.id});ui.rbTemplate='';clear();render();
  });
 }
 if(act!=='new'&&act!=='edit')throw Error('Unknown report builder action.');
 const previous=act==='edit'?current:null;
 if(act==='edit'&&!previous)throw Error('Choose a saved report template.');
 const source=previous?.source||ui.rbSource||defSource;
 const def=reportBuilderConfig(source);
 return showNewAction(act==='edit'?'Edit report template':'New report template',editFields(def,previous),async v=>{
  const groupBy=v.groupBy||'';
  const columns=groupBy?[groupBy]:def.columns.filter(c=>v['col-'+c.key]==='yes').map(c=>c.key);
  const totals=def.totals.filter(k=>v['total-'+k]==='yes');
  const data={source,groupBy,columns,totals,subtotalBy:v.subtotalBy||'',name:v.name,sortBy:v.sortBy||'',sortDirection:v.sortDirection};
  const saved=await change('report-template.save',previous?{...data,id:previous.id}:data);
  const item=reportTemplates(saved).find(r=>r.name===v.name.trim());
  if(!item)throw Error('The saved template could not be selected.');
  ui.rbTemplate=item.id;if(!previous)clear();render();
 },'Group rows to combine matching categories. Grouped layouts include the group, its row count and selected sums only. For a detail total, include the same column in the layout. For subtotals, select a standalone detail grouping column and a total; the preview and exports mark each summary row explicitly. Customer and date scope are chosen for each run.');
}

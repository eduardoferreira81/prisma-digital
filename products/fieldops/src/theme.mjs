const key='prisma.fieldops.appearance.v1';
const modes=new Set(['light','dark','system']);
const desktop=globalThis.fieldops;
let selected='system';
function apply(value){
 selected=modes.has(value)?value:'system';
 document.documentElement.dataset.theme=selected;
 const field=document.getElementById('appearance-theme');
 if(field)field.value=selected;
}
function browserTheme(){
 try{return localStorage.getItem(key);}catch{return null;}
}
export function getTheme(){return selected;}
export async function initTheme(){
 if(desktop){
  try{apply(await desktop.themeGet());}catch{apply('system');}
 }else apply(browserTheme());
}
export async function setTheme(value){
 if(!modes.has(value))return false;
 try{
  if(desktop)apply(await desktop.themeSet(value));
  else {localStorage.setItem(key,value);apply(value);}
  return selected===value;
 }catch{return false;}
}
if(!desktop){
 apply(browserTheme());
 addEventListener('storage',event=>{if(event.key===key||event.key===null)apply(browserTheme());});
}

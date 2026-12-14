'use strict';
function buildLocalAlertNotifier({Notification,loadWorkspace,now=()=>new Date(),hasDue=null,acceptsWindow=()=>true}){
 const shown=new Set();
 return async function notify(w,{isBackground=false,stillEligible=()=>true}={}){
  const eligible=()=>acceptsWindow(w)&&stillEligible()&&(isBackground?
    w?.isMinimized?.()===true&&hasDue!==null:typeof w?.isVisible==='function'&&w.isVisible()&&!w.isMinimized?.());
  if(!eligible()||!Notification.isSupported())return false;
  const state=(await loadWorkspace('live'))?.state;
  if(state?.settings?.alertNotification!==true||!eligible()||(isBackground&&state.settings.alertInTray!==true))return false;
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:state.settings.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now());
  if(shown.has(day)||(hasDue&&!hasDue(state,day)))return false;
  shown.add(day); // Make simultaneous requests idempotent within this running session.
  if(shown.size>90)shown.delete(shown.values().next().value);
  try{
   const toast=new Notification({title:'Prisma FieldOps',body:'Local items may need review. Open the app to view your alerts.',silent:true});
   toast.show();
  }catch{ shown.delete(day);return false; }
  return true; // OS delivery and user visibility depend on Windows settings.
 };
}
// Minimize is not Close. This adapter never intercepts Close and never starts
// at login. A fallback is the ordinary taskbar when the tray is unavailable.
function buildTrayAlerts({Tray,Menu,iconPath,notify,quit,setClock=setInterval,clearClock=clearInterval}){
 let current=null,epoch=0,tray=null,timer=null,checking=false;
 const allowed=()=>current?.mode==='live'&&current.w?.isDestroyed?.()!==true&&
   current.settings?.alertNotification===true&&current.settings?.alertInTray===true&&current.w?.isMinimized?.()===true;
 function stop(){
   epoch++;
   if(timer!==null){clearClock(timer);timer=null;}
   if(tray){tray.destroy();tray=null;}
 }
 function restore(){
   const w=current?.w;
   if(!w||w.isDestroyed?.()===true)return;
   if(w.isMinimized?.())w.restore();
   w.show();w.focus();
   stop();
 }
 async function poll(){
   if(checking||!allowed()||!tray)return false;
   const w=current.w, token=epoch;
   checking=true;
   try{return await notify(w,{isBackground:true,stillEligible:()=>epoch===token&&current?.w===w&&allowed()});}
   catch{return false;}
   finally{checking=false;}
 }
 function reconcile(){
   if(!allowed()){stop();return false;}
   if(tray)return true;
   try{
     tray=new Tray(iconPath);
     tray.setToolTip('Prisma FieldOps · local alerts');
     tray.setContextMenu(Menu.buildFromTemplate([
       {label:'Open Prisma FieldOps',click:restore},
       {label:'Quit Prisma FieldOps',click:quit}
     ]));
     tray.on('double-click',restore);
     timer=setClock(()=>{void poll();},15*60*1000);
     timer?.unref?.();
     void poll();
     return true;
   }catch{stop();return false;}
 }
 function sync(w,mode,state){
   // Invalidates an in-flight notice even if the next mode quickly returns
   // to live, but avoids replacing the tray icon after ordinary saves.
   if(current?.w!==w||current?.mode!==mode||current?.settings?.alertInTray!==state?.settings?.alertInTray||
      current?.settings?.alertNotification!==state?.settings?.alertNotification)epoch++;
   current={w,mode,settings:state?.settings};return reconcile();
 }
 return {sync,reconcile,poll,stop,restore};
}
module.exports={buildLocalAlertNotifier,buildTrayAlerts};

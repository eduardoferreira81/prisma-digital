import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLocalAlertNotifier,buildTrayAlerts} from '../desktop/notifications-030.cjs';

function setup() {
 let minimized=false, opened=0, closed=0, visible=true;
 const w={isVisible:()=>visible,isMinimized:()=>minimized,isDestroyed:()=>false,
  restore(){minimized=false;opened++;},show(){visible=true;},focus(){}};
 const icons=[], timers=new Set(), payloads=[];
 let state={settings:{zone:'America/New_York',alertNotification:false,alertInTray:false}}, live=true;
 let due=true, day=new Date('2026-12-12T19:00:00Z'), loadGate;
 class Tray{
  constructor(path){this.path=path;icons.push(this);}
  setToolTip(){}
  setContextMenu(menu){this.menu=menu;}
  on(key,handler){this[key]=handler;}
  destroy(){this.dead=true;}
 }
 class Notification{
  static isSupported(){return true;}
  constructor(payload){this.payload=payload;}
  show(){payloads.push(this.payload);}
 }
 const notify=buildLocalAlertNotifier({Notification,loadWorkspace:async mode=>{
   assert.equal(mode,'live');
   if(loadGate)await loadGate;
   return {state};
 },now:()=>day,acceptsWindow:x=>x===w&&live,hasDue:()=>due});
 const controller=buildTrayAlerts({Tray,Menu:{buildFromTemplate:x=>x},iconPath:'approved-logo.png',notify,
    quit:()=>{closed++;controller.stop();},setClock:(handler,ms)=>{assert.equal(ms,900000);timers.add(handler);return handler;},
    clearClock:handler=>timers.delete(handler)});
 return {controller,notify,w,icons,timers,payloads,update(prefs,mode='live'){
   live=mode==='live';state={settings:{...state.settings,...prefs}};return controller.sync(w,mode,state);
 },started:()=>opened,quit:()=>closed,minimize:()=>{minimized=true;return controller.reconcile();},
 setDue:x=>{due=x;},newDay:()=>{day=new Date('2026-12-13T19:00:00Z');},
 gate:p=>{loadGate=p;}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('two opt-ins start tray only while minimized/live, restoring and explicit quit clean up',async()=>{
 const t=setup();
 t.update({});assert.equal(t.minimize(),false);
 t.update({alertNotification:true});assert.equal(t.icons.length,0);
 assert.equal(t.update({alertInTray:true}),true);await settle();
 assert.equal(t.icons.length,1);assert.equal(t.timers.size,1);
 assert.equal(t.icons[0].path,'approved-logo.png');
 assert.equal(await t.controller.poll(),false,'same local day is throttled');
 assert.deepEqual(t.payloads,[{title:'Prisma FieldOps',body:'Local items may need review. Open the app to view your alerts.',silent:true}]);
 t.icons[0].menu[0].click();assert.equal(t.started(),1);assert.equal(t.timers.size,0);
 assert.equal(t.icons[0].dead,true);
 t.minimize();t.icons[1].menu[1].click();
 assert.equal(t.quit(),1);assert.equal(t.icons[1].dead,true);
 assert.equal(t.timers.size,0);
});
test('no alerts when no actual warning, demo or revoked preference',async()=>{
 const t=setup();t.setDue(false);t.update({alertNotification:true,alertInTray:true});t.minimize();await settle();
 assert.equal(t.payloads.length,0);
 t.setDue(true);assert.equal(await t.controller.poll(),true);
 t.newDay();const mode=t.update({},'demo');
 assert.equal(mode,false);assert.equal(t.timers.size,0);assert.equal(await t.notify(t.w),false);
 assert.equal(await t.controller.poll(),false);assert.equal(t.payloads.length,1);
 t.update({alertInTray:false},'live');assert.equal(t.timers.size,0);assert.equal(await t.controller.poll(),false);
});
test('revoke consent or change mode during disk load blocks an in-flight native notice',async()=>{
 const t=setup(), blocker=Promise.withResolvers();
 t.gate(blocker.promise);t.update({alertNotification:true,alertInTray:true});t.minimize();
 assert.equal(t.timers.size,1);
 t.update({},'demo');blocker.resolve();await settle();
 assert.equal(t.payloads.length,0);assert.equal(t.timers.size,0);assert.equal(t.icons[0].dead,true);
});

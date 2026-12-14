import {collectLocalAlerts} from './domain/alerts-030.mjs';
const enc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const labels={maintenance:'Maintenance',stock:'Stock',warranty:'Warranty & agreements',pending:'Pending activities'};
const status={overdue:'Past date',today:'Today',review:'Review',upcoming:'Upcoming'};
const action=(act,txt,id)=>'<button class="button tiny" type="button" data-act="'+enc(act)+'"'+(id?' data-id="'+enc(id)+'"':'')+'>'+enc(txt)+'</button>';
let attempted=new WeakMap();
export function renderAlerts030(s,u,today){
 const days=u.alertDays===''||u.alertDays==null?14:Number(u.alertDays), kind=Object.hasOwn(labels,u.alertKind)?u.alertKind:'';
 const {rows,counts}=collectLocalAlerts(s,today,days), visible=kind?rows.filter(r=>r.group===kind):rows;
 const selectors='<label>Category <select class="filter" data-filter="alertKind"><option value="">All</option>'+Object.entries(labels).map(([key,title])=>'<option value="'+enc(key)+'"'+(key===kind?' selected':'')+'>'+enc(title)+' ('+counts[key]+')</option>').join('')+'</select></label>';
 const horizon='<label>Upcoming window <select class="filter" data-filter="alertDays">'+[0,7,14,30,90].map(x=>'<option value="'+x+'"'+(days===x?' selected':'')+'>'+(x===0?'Today & earlier':'Next '+x+' days')+'</option>').join('')+'</select></label>';
 const table=visible.length?'<div class="table-wrap" role="region" aria-label="Alert register" tabindex="0"><table><thead><tr>'+['Type','Record','Why it appears','When','Action'].map(h=>'<th scope="col">'+h+'</th>').join('')+
 '</tr></thead><tbody>'+visible.slice(0,200).map(r=>'<tr><td>'+enc(labels[r.group])+'</td><td>'+enc(r.title)+'</td><td>'+enc(r.detail)+'</td><td><span class="badge">'+enc(status[r.severity])+'</span> '+enc(r.date??'')+'</td><td>'+
 action(r.entity?'detail:'+r.entity:'page:'+r.page,'Review',r.entity?r.id:undefined)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty"><strong>No alerts for this selection</strong>Changes appear as you update work, dates and stock.</div>';
 return '<div class="page-head"><div><span class="eyebrow">Local monitoring</span><h1>Local alerts</h1><p>Review upcoming and overdue action items. Nothing is changed automatically.</p></div>'+action('alerts:settings','Notification settings')+'</div>'+
 '<section class="panel alert-registry"><div class="toolbar">'+selectors+horizon+'</div><p class="helper">Native notification: '+(s.settings.alertNotification?'enabled':'off')+'. Minimized tray alerts: '+(s.settings.alertNotification&&s.settings.alertInTray?'enabled':'off')+'. The OS preview does not contain records. Stock is measured now; dated alerts use the workspace calendar. Showing '+Math.min(200,visible.length)+' of '+visible.length+'.</p>'+table+'</section>';
}
export async function maybeNotifyAlerts030(s,u,desktop,today){
 if(u.mode!=='live'||s.settings.alertNotification!==true||typeof desktop?.notifyLocalAlerts!=='function'||attempted.get(s)===today)return false;
 attempted.set(s,today);
 try{
  if(!collectLocalAlerts(s,today,0).rows.length)return false;
  return await desktop.notifyLocalAlerts();
 }catch{return false;}
}

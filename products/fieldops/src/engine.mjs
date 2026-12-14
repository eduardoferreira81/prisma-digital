import {reduceAnalytics,validateAnalyticsSettings} from './domain/analytics-030.mjs';
import {reduceReportBuilder,validateReportBuilder} from './domain/report-builder-030.mjs';
import {isWorkspaceCurrency,assertCurrencyChange} from './domain/currency-030.mjs';
import {reduceAssurance,validateAssurance,guardAssuranceAction} from './domain/service-assurance-020.mjs';
import {reduce as work,validateQuoteManifest} from './domain/work.mjs';
import {reduce as scheduling} from './domain/schedule.mjs';
import {reduce as financial} from './domain/finance.mjs';
import {reduce as extras} from './domain/extras.mjs';
import {activatePurchasing,validatePurchaseManifest} from './domain/purchase-manifest.mjs';
import {reduceStockControl} from './domain/stock-control.mjs';
import {reducePurchase} from './domain/procurement.mjs';
export const collections=['customers','locations','requests','estimates','jobs','team','visits','assets','plans','templates','inspections','catalog','movements','costs','invoices','receipts','history','attachments'];
export const context=()=>({id:()=>globalThis.crypto.randomUUID(),now:()=>new Date().toISOString()});
export const empty=()=>({schema:1,revision:0,settings:{company:'',zone:'America/New_York',currency:'USD'},...Object.fromEntries(collections.map(k=>[k,[]]))});
export const statuses=['draft','scheduled','assigned','in_progress','on_hold','completed','billed','cancelled'];
const isText=(s,n)=>typeof s==='string'&&s.length<=n;
export function validateBasic(s){
 if(![1,2].includes(s?.schema)||!Number.isSafeInteger(s.revision)||s.revision<0||!isWorkspaceCurrency(s.settings?.currency)||!isText(s.settings.company,150))throw new Error('Invalid FieldOps workspace.');
 new Intl.DateTimeFormat('en-US',{timeZone:s.settings.zone});
 for(const k of collections){
  if(!Array.isArray(s[k])||s[k].length>150000)throw new Error('Invalid workspace table: '+k);
  if(new Set(s[k].map(r=>r?.id)).size!==s[k].length||s[k].some(r=>!isText(r?.id,100)||!r.id))throw new Error('Invalid record identifier: '+k);
 }
 validateQuoteManifest(s);validateAssurance(s);validateAnalyticsSettings(s);validateReportBuilder(s);
 if((s.settings.alertNotification!==undefined&&typeof s.settings.alertNotification!=='boolean')||(s.settings.alertInTray!==undefined&&typeof s.settings.alertInTray!=='boolean')||(s.settings.alertInTray&&s.settings.alertNotification!==true))throw Error('Invalid local alert preference.');
 return s.schema===2?validatePurchaseManifest(s):s;
}
export function apply(s,type,data={},ctx=context()){
 let draft=structuredClone(s); const a={type,data};
 if(type==='purchase.activate'){
  draft=activatePurchasing(draft);
  draft.history.push({id:ctx.id(),at:ctx.now(),type,entityId:'workspace',note:'Stock movements and material IDs retained.'});
 }else if(type.startsWith('inventory.')){
  reduceStockControl(draft,type,data,ctx);
 }else if(type.startsWith('purchase.')){
  reducePurchase(draft,type,data,ctx);
 }else if(type==='settings.update'){
  if(!isText(data.company,150)||!isText(data.zone,100))throw new Error('Check workspace details.');
  const currency=data.currency??s.settings.currency;assertCurrencyChange(s,currency);
  new Intl.DateTimeFormat('en-US',{timeZone:data.zone});draft.settings={...s.settings,company:data.company.trim(),zone:data.zone,currency};
 }else if(type==='alerts.settings'){
  if(typeof data.enabled!=='boolean'||(data.minimized!==undefined&&typeof data.minimized!=='boolean'))throw Error('Choose on or off.');
  draft.settings.alertNotification=data.enabled;
  draft.settings.alertInTray=data.enabled&&data.minimized===true;
 }else if(type==='settings.logo'){
  if(!data.logo||!['image/png','image/jpeg','image/webp'].includes(data.logo.mime))throw new Error('Report logo must be a PNG, JPEG or WebP image.');
  draft.attachments=draft.attachments.filter(a=>a.id!==draft.settings.logoId);
  draft.attachments.push({...data.logo,entityType:'company',entityId:'workspace'});draft.settings.logoId=data.logo.id;
 }else if(type==='attachment.add'){
  const entity=draft[data.entityType]?.find(r=>r.id===data.entityId);
  if(!['customers','locations','requests','jobs','assets','inspections'].includes(data.entityType)||!entity||!data.attachment)throw new Error('Attachment target no longer exists.');
  draft.attachments.push({...data.attachment,entityType:data.entityType,entityId:data.entityId});entity.attachmentIds=[...new Set([...(entity.attachmentIds??[]),data.attachment.id])];
 }else if(![reduceAnalytics,reduceReportBuilder,reduceAssurance,work,scheduling,financial,extras].some(f=>f(draft,a,ctx)))throw new Error('This action is not supported: '+type);
 guardAssuranceAction(s,draft,type,data);
 draft.revision=s.revision+1;return draft.schema===2?validatePurchaseManifest(draft):draft;
}

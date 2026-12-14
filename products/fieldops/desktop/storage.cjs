'use strict';
const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const MAX_STATE = 160 * 1024 * 1024;
const MAX_ATTACHMENT = 5 * 1024 * 1024;
const MAX_BACKUP = MAX_STATE + 128;
const MAGIC = Buffer.from('PRISMA-FIELDOPS-BACKUP\0\x01', 'latin1');
const TABLES = ['customers','locations','requests','estimates','jobs','team','visits','assets','plans','templates','inspections','catalog','movements','costs','invoices','receipts','history','attachments'];
const MODES = ['live','demo'];
const {validatePurchaseManifest,activatePurchasing,validateQuoteManifest,validateAssurance,isWorkspaceCurrency,
  assertCurrencyChange,validateAnalyticsSettings,validateReportBuilder}=require('./validators.cjs');
const sha = (...parts) => { const h=crypto.createHash('sha256'); for (const part of parts) h.update(part); return h.digest(); };
const assert = (value, message) => { if (!value) throw new Error(message); };
const safeRevision = n => Number.isSafeInteger(n) && n >= 0 && n < Number.MAX_SAFE_INTEGER;
const plain = o => o && typeof o === 'object' && [Object.prototype,null].includes(Object.getPrototypeOf(o));
const cleanId = id => typeof id === 'string' && id.length > 0 && id.length <= 180 && !/[\0-\x1f\x7f]/.test(id);
const filenames = name => typeof name === 'string' && name.trim() === name && name.length >= 1 && name.length <= 180 && !/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name) && !/[. ]$/.test(name) && !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(name);
const types = {'.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
const mimeFor = name => types[path.extname(name).toLowerCase()];
function validateAttachment(a) {
  assert(filenames(a.name) && a.mime === mimeFor(a.name), 'Unsupported attachment type or name.');
  assert(Number.isSafeInteger(a.size) && a.size > 0 && a.size <= MAX_ATTACHMENT && typeof a.bytes === 'string' && a.bytes.length === Math.ceil(a.size / 3) * 4, 'Invalid attachment size.');
  const bytes = Buffer.from(a.bytes,'base64');
  assert(bytes.length === a.size && bytes.toString('base64') === a.bytes && typeof a.sha256 === 'string' && sha(bytes).toString('hex') === a.sha256, 'Attachment integrity check failed.');
  const type = mimeFor(a.name);
  assert(type === 'application/pdf' ? bytes.subarray(0,5).toString('ascii') === '%PDF-' :
    type === 'image/png' ? bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) :
    type === 'image/webp' ? bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP' :
    bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')), 'Attachment content does not match its supported file type.');
  return bytes;
}
function validateState(state) {
  assert(plain(state) && [1,2].includes(state.schema) && safeRevision(state.revision) && plain(state.settings), 'Unsupported or invalid workspace schema.');
  const tables=state.schema===2?[...TABLES,'vendors','purchaseOrders']:TABLES;
  assert(Object.keys(state).every(name => tables.includes(name) || ['schema','revision','settings','serviceAssurance'].includes(name)), 'Unrecognized workspace field.');
  assert(isWorkspaceCurrency(state.settings.currency) && typeof state.settings.zone === 'string' && state.settings.zone.length <= 100 && typeof state.settings.company === 'string' && state.settings.company.length <= 150, 'Invalid workspace settings.');
  try { new Intl.DateTimeFormat('en-US',{timeZone:state.settings.zone}).format(0); } catch { throw new Error('Invalid workspace time zone.'); }
  let count = 0;
  function check(o, depth = 0) {
    assert(depth <= 32 && ++count <= 20_000_000,'Workspace is too complex.');
    if (o === null || typeof o === 'boolean') return;
    if (typeof o === 'number') { assert(Number.isFinite(o) && Math.abs(o) <= Number.MAX_SAFE_INTEGER, 'Invalid workspace number.'); return; }
    if (typeof o === 'string') { assert(o.length <= 1_048_576,'Workspace text exceeds the limit.'); return; }
    if (Array.isArray(o)) { for(const x of o) check(x,depth+1); return; }
    assert(plain(o), 'Unsupported workspace value.');
    for(const k of Object.keys(o)) {
      assert(k.length <= 128 && !['__proto__','constructor','prototype'].includes(k),'Unsafe workspace key.');
      if (/Cents$/.test(k)) assert(o[k] == null || Number.isSafeInteger(o[k]),'Invalid monetary units: '+k);
      check(o[k],depth+1);
    }
  }
  const ids = {};
  for (const t of tables) {
    assert(Array.isArray(state[t]) && state[t].length <= 150_000, 'Invalid record table: '+t);
    ids[t] = new Set();
    for(const record of state[t]) {
      assert(plain(record) && cleanId(record.id) && !ids[t].has(record.id),'Missing or duplicate record identifier: '+t);
      ids[t].add(record.id);
      if(t === 'attachments') {
        validateAttachment(record);
        const {bytes,...meta}=record;
        check(meta);
      } else check(record);
    }
  }
  check(state.settings);
  const refer = {
    locations:{customerId:'customers'},requests:{customerId:'customers',locationId:'locations'},
    estimates:{customerId:'customers',locationId:'locations',requestId:'requests'},
    jobs:{customerId:'customers',locationId:'locations',assetId:'assets',maintenancePlanId:'plans',requestId:'requests',estimateId:'estimates'},
    visits:{jobId:'jobs',professionalId:'team',teamId:'team',assigneeId:'team'},
    assets:{customerId:'customers',locationId:'locations'},
    plans:{customerId:'customers',locationId:'locations',assetId:'assets'},
    inspections:{jobId:'jobs',templateId:'templates',customerId:'customers',locationId:'locations'},
    movements:{jobId:'jobs',catalogId:'catalog'},costs:{jobId:'jobs'},invoices:{jobId:'jobs',customerId:'customers',locationId:'locations',sourceId:'invoices'},receipts:{invoiceId:'invoices'}
  };
  for(const [table,rules] of Object.entries(refer)) for(const r of state[table]) for(const [f,target] of Object.entries(rules)) {
    if(r[f] != null && r[f] !== '') assert(typeof r[f] === 'string' && ids[target].has(r[f]), 'Missing related record: '+table+'.'+f);
  }
  for(const t of TABLES) for(const r of state[t]) if(r.attachmentIds!=null) assert(Array.isArray(r.attachmentIds)&&r.attachmentIds.every(id=>ids.attachments.has(id)),'Missing attachment reference.');
  if(state.settings.logoId!=null) assert(state.attachments.some(a=>a.id===state.settings.logoId&&a.entityType==='company'&&a.mime.startsWith('image/')),'Company report logo could not be found.');
  for(const a of state.attachments) {
    const aliases={customer:'customers',location:'locations',request:'requests',estimate:'estimates',job:'jobs',workOrder:'jobs',asset:'assets',inspection:'inspections',expense:'costs',cost:'costs',company:'settings'};
    const entity=aliases[a.entityType] || a.entityType;
    assert((entity === 'settings' && cleanId(a.entityId)) || (TABLES.includes(entity) && entity !== 'attachments' && ids[entity].has(a.entityId)), 'Attachment owner is missing.');
  }
  validateQuoteManifest(state);validateAssurance(state);validateAnalyticsSettings(state);validateReportBuilder(state);
  assert((state.settings.alertNotification===undefined||typeof state.settings.alertNotification==='boolean')&&(state.settings.alertInTray===undefined||typeof state.settings.alertInTray==='boolean')&&(!state.settings.alertInTray||state.settings.alertNotification===true),'Invalid local alert preference.');
  if(state.schema===2)validatePurchaseManifest(state);
  else assert(!state.movements.some(m=>Object.hasOwn(m,'procurement')),'Unexpected procurement metadata in schema 1.');
  return state;
}
function encodeState(state) {
  validateState(state);
  const bytes = Buffer.from(JSON.stringify(state),'utf-8');
  assert(bytes.length + 16 - String(state.revision).length <= MAX_STATE,'Workspace limit reached. Export records or remove unnecessary attachments before adding more.');
  return bytes;
}
function decodeState(bytes) {
  assert(bytes.length > 0 && bytes.length <= MAX_STATE,'Invalid workspace size.');
  try { return validateState(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))); }
  catch(e) { throw new Error('Workspace data rejected: '+e.message); }
}
function passwordBytes(password) {
  assert(typeof password === 'string' && Buffer.byteLength(password,'utf8') >= 1 && Buffer.byteLength(password,'utf8') <= 1024,'Enter a password between 1 and 1,024 UTF-8 bytes.');
  return Buffer.from(password,'utf8');
}
async function key(password, salt) {
  const bytes = passwordBytes(password);
  try { return await scrypt(bytes,salt,32,{N:131072,r:8,p:1,maxmem:160*1024*1024}); }
  finally { bytes.fill(0); }
}
async function pack(bytes, password, mode = 'live') {
  assert(bytes.length <= MAX_STATE,'Workspace is too large.');
  assert(MODES.includes(mode),'Invalid workspace selection.');
  const modeByte=Buffer.of(MODES.indexOf(mode));
  if (password == null || password === '') {
    const header=Buffer.concat([MAGIC,Buffer.of(0),modeByte]);
    return Buffer.concat([header,sha(modeByte,bytes),bytes]);
  }
  const salt=crypto.randomBytes(16), nonce=crypto.randomBytes(12);
  const header=Buffer.concat([MAGIC,Buffer.of(1),modeByte,salt,nonce]);
  const derived=await key(password,salt);
  try {
    const cipher=crypto.createCipheriv('aes-256-gcm',derived,nonce,{authTagLength:16});
    cipher.setAAD(header);
    return Buffer.concat([header,cipher.update(bytes),cipher.final(),cipher.getAuthTag()]);
  } finally { derived.fill(0); }
}
async function unpack(buffer, password) {
  const offset=MAGIC.length;
  assert(buffer.length > offset + 33 && buffer.length <= MAX_BACKUP && buffer.subarray(0,offset).equals(MAGIC),'This is not a supported Prisma FieldOps backup.');
  const mode = MODES[buffer[offset+1]];
  assert(mode,'Unsupported backup workspace.');
  if(buffer[offset] === 0) {
    const hash=buffer.subarray(offset+2,offset+34), bytes=buffer.subarray(offset+34);
    assert(crypto.timingSafeEqual(hash,sha(buffer.subarray(offset+1,offset+2),bytes)), 'Backup integrity check failed.');
    return {bytes,state:decodeState(bytes),encrypted:false,mode};
  }
  assert(buffer[offset] === 1 && buffer.length > offset + 45,'Unsupported backup format.');
  assert(typeof password === 'string' && password.length,'This backup requires its password.');
  const begin=offset+2, salt=buffer.subarray(begin,begin+16), nonce=buffer.subarray(begin+16,begin+28);
  const end=begin+28, tag=buffer.subarray(-16), derived=await key(password,salt);
  let bytes;
  try {
    const decipher=crypto.createDecipheriv('aes-256-gcm',derived,nonce,{authTagLength:16});
    decipher.setAAD(buffer.subarray(0,end)); decipher.setAuthTag(tag);
    bytes=Buffer.concat([decipher.update(buffer.subarray(end,-16)),decipher.final()]);
  } catch { throw new Error('Incorrect password or damaged backup. Nothing was changed.'); }
  finally { derived.fill(0); }
  return {bytes,state:decodeState(bytes),encrypted:true,mode};
}
async function readBounded(filename,limit) {
  const fd=await fs.open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    const stat=await fd.stat();
    assert(stat.isFile() && stat.size > 0 && stat.size <= limit,'File is empty, too large, or unsupported.');
    const bytes=Buffer.allocUnsafe(stat.size);
    let i=0;
    while(i < bytes.length) {
      const {bytesRead}=await fd.read(bytes,i,bytes.length-i,i);
      assert(bytesRead,'File was truncated while reading.');
      i += bytesRead;
    }
    const trailing=await fd.read(Buffer.alloc(1),0,1,i);
    assert(!trailing.bytesRead,'File changed size while reading.');
    return bytes;
  } finally { await fd.close(); }
}
async function atomicWrite(filename,bytes,writeStage=()=>{}) {
  const dir=path.dirname(filename), stage=path.join(dir,'.'+path.basename(filename)+'.stage-'+crypto.randomUUID());
  await fs.mkdir(dir,{recursive:true,mode:0o700});
  let f;
  try {
    f=await fs.open(stage,'wx',0o600);
    await f.writeFile(bytes); await f.sync(); await f.close(); f=undefined;
    await writeStage(stage,filename);
    await fs.rename(stage,filename);
    if(process.platform !== 'win32') {
      // Publication happened at rename; post-commit flush failures must not claim rollback.
      const parent=await fs.open(dir,'r').catch(()=>null);
      if(parent) { await parent.sync().catch(()=>{}); await parent.close().catch(()=>{}); }
    }
  } finally {
    if(f) await f.close().catch(()=>{});
    await fs.unlink(stage).catch(()=>{});
  }
}
class WorkspaceStore {
  #tail=Promise.resolve();
  #preview=null;
  constructor(root,{writeStage}={}) { this.root=root; this.writeStage=writeStage; }
  #filename(mode) {
    assert(MODES.includes(mode),'Invalid workspace selection.');
    return path.join(this.root,mode,'workspace.json');
  }
  #queue(fn) {
    const p=this.#tail.then(fn);
    this.#tail=p.catch(()=>{});
    return p;
  }
  async #read(mode) {
    const filename=this.#filename(mode);
    try { return decodeState(await readBounded(filename,MAX_STATE)); }
    catch(e) { if(e.code==='ENOENT') return null; throw e; }
  }
  async purgeStages() {
    for(const mode of MODES) {
      const dir=path.dirname(this.#filename(mode));
      for(const f of await fs.readdir(dir).catch(e=>{if(e.code==='ENOENT') return []; throw e;})) {
        if(/^\.workspace\.json\.stage-[\da-f-]{36}$/.test(f)) await fs.unlink(path.join(dir,f)).catch(()=>{});
      }
    }
  }
  load(mode){ return this.#queue(async()=>{const state=await this.#read(mode); return state ? {state,revision:state.revision} : null;}); }
  save(mode,state,expectedRevision){ return this.#queue(async()=>{const previous=await this.#read(mode), current=previous?.revision??0;
    assert(safeRevision(expectedRevision) && current===expectedRevision,'Workspace changed. Reopen before saving again.');
    assert(state?.revision===current+1,'Invalid next workspace revision.');
    assert(!(previous?.schema===2&&state.schema===1&&mode==='live'),'An activated live workspace cannot be downgraded.');
    if(previous&&previous.settings.currency!==state.settings.currency){assertCurrencyChange(previous,state.settings.currency);assertCurrencyChange(state,previous.settings.currency);}
    if(mode==='live'&&previous&&state.schema===2){
      assert(Array.isArray(state.movements)&&state.movements.length>=previous.movements.length&&previous.movements.every((m,i)=>JSON.stringify(m)===JSON.stringify(state.movements[i])),'Published stock movements cannot be edited or removed.');
    }
    await atomicWrite(this.#filename(mode),encodeState(state),this.writeStage); return {revision:state.revision};
  }); }
  backup(mode,password){ return this.#queue(async()=>{
    const state=await this.#read(mode);
    assert(state,'Nothing to back up yet.');
    return pack(encodeState(state),password,mode);
  }); }
  preview(mode,bytes,password){ return this.#queue(async()=>{
    this.#filename(mode);
    this.#preview=null;
    const result=await unpack(bytes,password);
    assert(result.mode===mode,'Only restore a backup into its original workspace type (live or demo).');
    const token=crypto.randomUUID();
    const existing=await this.#read(mode), targetRevision=existing?.revision??0;
    if(existing)assertCurrencyChange(existing,result.state.settings.currency);
    const originalSchema=result.state.schema;
    if(existing?.schema===2&&originalSchema===1)result.state=activatePurchasing(result.state);
    this.#preview={token,mode,state:result.state,targetRevision,expires:Date.now()+10*60_000};
    return {token,summary:{schema:result.state.schema,originalSchema,sourceRevision:result.state.revision,targetRevision,company:result.state.settings.company,customers:result.state.customers.length,jobs:result.state.jobs.length,attachments:result.state.attachments.length,encrypted:result.encrypted,destination:mode,currency:result.state.settings.currency,requiresCheckpoint:mode==='live'&&existing!=null}};
  }); }
  // Production IPC always enables the preventive checkpoint. Separate mode
  // allows older store-level callers to exercise the legacy rollback path.
  restore(mode,token,expectedRevision,{protect=false,checkpointPassword}={}){ return this.#queue(async()=>{
    const p=this.#preview;
    assert(p && p.mode===mode && p.token===token && Date.now()<=p.expires,'Backup preview expired or has a different destination. Preview the file again.');
    const existing=await this.#read(mode), current=existing?.revision??0;
    assert(safeRevision(expectedRevision) && current===expectedRevision && current===p.targetRevision,'Workspace changed. Preview the backup again before restoring.');
    const candidate={...p.state,revision:current+1};
    const replacement=encodeState(candidate);
    let checkpointName=null;
    if(protect&&mode==='live'&&existing){
      assert(typeof checkpointPassword==='string'&&checkpointPassword.length>=8,'Use at least 8 characters for the safety-copy password.');
      const dir=path.join(path.dirname(this.#filename(mode)),'recovery');
      const old=await fs.readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
      assert(old.filter(n=>/^preventive-[\dTZ-]+-[a-f\d]{8}\.pfbak$/.test(n)).length<20,
        'The safety-copy folder is full. Export and archive older recovery copies before replacing this workspace.');
      checkpointName='preventive-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomBytes(4).toString('hex')+'.pfbak';
      const before=encodeState(existing), pathName=path.join(dir,checkpointName), encrypted=await pack(before,checkpointPassword,mode);
      await atomicWrite(pathName,encrypted);
      // Reopen and authenticate the actual persisted file before replacement.
      const saved=await unpack(await readBounded(pathName,MAX_BACKUP),checkpointPassword);
      assert(saved.encrypted&&saved.mode===mode&&saved.bytes.equals(before),'Safety copy failed integrity verification; existing data not replaced.');
    }
    await atomicWrite(this.#filename(mode),replacement,this.writeStage);
    this.#preview=null;
    return {state:candidate,revision:candidate.revision,checkpointName};
  }); }
  recoveryCopies(mode){return this.#queue(async()=>{
    const dir=path.join(path.dirname(this.#filename(mode)),'recovery');
    const names=await fs.readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
    return names.filter(n=>/^preventive-[\dTZ-]+-[a-f\d]{8}\.pfbak$/.test(n)).sort().reverse();
  });}
  recoveryCopy(mode,name){return this.#queue(async()=>{
    assert(typeof name==='string'&&/^preventive-[\dTZ-]+-[a-f\d]{8}\.pfbak$/.test(name),'Choose a saved safety copy.');
    const dir=path.join(path.dirname(this.#filename(mode)),'recovery');
    return readBounded(path.join(dir,name),MAX_BACKUP);
  });}

}
module.exports={WorkspaceStore, validateState, encodeState, decodeState, pack, unpack, atomicWrite, readBounded, validateAttachment, filenames, mimeFor, MAX_STATE, MAX_BACKUP, MAX_ATTACHMENT, MAGIC};

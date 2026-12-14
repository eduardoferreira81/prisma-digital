/* Origin-bound IndexedDB. Backups are portable, checksum-checked, not encrypted.
 * Whole-workspace optimistic writes preserve consistency across tabs. */
import { emptyData, validateData, orderTotals, id, COST_KINDS, COST_CATALOG_LIMIT } from './domain.mjs';

export const MAX_BACKUP_BYTES = 40 * 1024 * 1024;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain';
const types = new Set(ATTACHMENT_ACCEPT.split(','));
const extensions = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp',
  gif:'image/gif', pdf:'application/pdf', txt:'text/plain' };
const DB = 'prisma-changeorder', DB_VERSION = 1, STORE = 'workspace', KEY = 'main';
const FORMAT = 'prisma-changeorder-backup', FORMAT_VERSION = 1;
const encoder = new TextEncoder();
const utf8Length = text => encoder.encode(text).byteLength;
const ISO_STAMP = '2000-01-01T00:00:00.000Z';
const payload = (createdAt, data) => ({ format: FORMAT, version: FORMAT_VERSION, createdAt, data });
// The export writes a fixed 64-character hex digest. JSON's null is four bytes.
const ENVELOPE_BYTES = utf8Length(JSON.stringify({ ...payload(ISO_STAMP, null), checksum: '0'.repeat(64) })) - 4;
const ARCHIVE_MAGIC = 'PRISMA-CHANGEORDER-BACKUP-2\n';
const ARCHIVE_PREFIX = ARCHIVE_MAGIC.length + 8 + 64;
// This bounds the parsed text manifest, not the workspace or binary payloads.
const MAX_ARCHIVE_METADATA_BYTES = 64 * 1024 * 1024;
const dummyDigest='0'.repeat(64);
const unsafeKey = key => key === '__proto__' || key === 'prototype' || key === 'constructor';

function portableJson(data) {
  try {
    return JSON.stringify(data, function (key, value) {
      const original = this[key];
      if (unsafeKey(key) || original !== value) throw new Error('Non-JSON property');
      if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
          (typeof value === 'number' && Number.isFinite(value))) return value;
      if (Array.isArray(value) && Object.keys(value).length === value.length) return value;
      if (value && typeof value === 'object' &&
          [Object.prototype, null].includes(Object.getPrototypeOf(value))) return value;
      throw new Error('Non-JSON value');
    });
  } catch (cause) {
    throw fail('This workspace includes a value that cannot be kept in a portable backup.', 'WorkspaceFormatError', cause);
  }
}

let sharedDb;

function fail(message, name, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.name = name;
  return error;
}

async function database() {
  if (!globalThis.indexedDB) throw fail('Local database is unavailable in this browser or mode.', 'StorageUnavailableError');
  if (!sharedDb) {
    let pending;
    pending = new Promise((resolve, reject) => {
      let request, blocked = false;
      try { request = indexedDB.open(DB, DB_VERSION); }
      catch (cause) { reject(fail('Could not open local storage.', 'StorageUnavailableError', cause)); return; }
      request.onblocked = () => {
        blocked = true;
        reject(fail('Close other ChangeOrder tabs and reopen to finish updating local storage.', 'StorageBlockedError'));
      };
      request.onupgradeneeded = ({ oldVersion }) => {
        if (oldVersion < 1) request.result.createObjectStore(STORE);
        // Add explicit oldVersion-specific migrations here before bumping DB_VERSION.
      };
      request.onerror = () => {
        const cause = request.error;
        reject(fail(cause?.name === 'VersionError'
          ? 'This workspace uses a newer database. Reopen it with an up-to-date ChangeOrder.'
          : 'Could not open local storage. Check your browser privacy settings and available space.',
        'StorageUnavailableError', cause));
      };
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) { db.close(); return; }
        db.onversionchange = () => { db.close(); if (sharedDb === pending) sharedDb = undefined; };
        db.onclose = () => { if (sharedDb === pending) sharedDb = undefined; };
        resolve(db);
      };
    });
    sharedDb = pending;
    pending.catch(() => { if (sharedDb === pending) sharedDb = undefined; });
  }
  return sharedDb;
}

function txFailure(cause) {
  if (cause?.name === 'QuotaExceededError') {
    return fail('The browser has no room to save this change. Free storage or remove attachments, then retry.', 'StorageQuotaError', cause);
  }
  return fail('Local storage could not complete the operation. Your previous saved state was not replaced.', 'StorageTransactionError', cause);
}

function copyValidated(data) {
  // Clone synchronously so the caller cannot mutate objects during an asynchronous write.
  const copy = structuredClone(data);
  const validated = validateData(copy);
  const final = validated && typeof validated === 'object' ? validated : copy;
  // Do not allow stripFiles to hide unsafe or unsupported metadata; only
  // attachment payloads themselves are converted at this boundary.
  const records=[];
  const metadata=stripFiles(final,a=>{
    const file = asFile(a);
    if (!types.has(a.type) || file.type !== a.type || file.size < 1 || file.size > MAX_ATTACHMENT_BYTES)
      throw fail('One attachment has unsupported or invalid data.', 'AttachmentTypeError');
    a.data = file;
    records.push({size:file.size,sha256:dummyDigest});
    return records.length-1;
  });
  // Reserve the fixed-width backup timestamp before a save can succeed.
  if (metadata.settings.lastBackupAt===undefined && Object.hasOwn(metadata.settings,'lastBackupAt'))
    throw fail('This workspace includes a value that cannot be kept in a portable backup.', 'WorkspaceFormatError');
  metadata.settings={...metadata.settings,lastBackupAt:ISO_STAMP};
  const estimated=utf8Length(portableJson(archiveManifest(metadata,records)));
  if(estimated>MAX_ARCHIVE_METADATA_BYTES)
    throw fail('Workspace record metadata exceeds its backup capacity. Binary attachments do not count toward this limit.','WorkspaceSizeError');
  return final;
}

function decodeRecord(record) {
  if (record === undefined) return { data: emptyData(), revision: 0 };
  if (!record || !Number.isSafeInteger(record.revision) || record.revision < 1 || !record.data) {
    throw fail('Local data has an unreadable format. It was not overwritten.', 'StorageIntegrityError');
  }
  const checked = validateData(record.data);
  return { data: checked && typeof checked === 'object' ? checked : record.data, revision: record.revision };
}

export async function load() {
  const db = await database();
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(STORE, 'readonly'); }
    catch (e) { reject(txFailure(e)); return; }
    const get = tx.objectStore(STORE).get(KEY);
    tx.oncomplete = () => {
      try { resolve(decodeRecord(get.result)); }
      catch (e) { reject(e); }
    };
    tx.onabort = () => reject(txFailure(tx.error));
  });
}

export async function save(data, expectedRevision) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision === Number.MAX_SAFE_INTEGER) {
    throw fail('Refresh your workspace before saving.', 'InvalidRevisionError');
  }
  const safe = copyValidated(data);
  for (const order of safe.orders) for (const a of order.attachments ?? []) {
    const check = a.type === 'text/plain' ? a.data : a.data.slice(0,16);
    if (!validBytes(new Uint8Array(await check.arrayBuffer()),a.type))
      throw fail('One attachment does not match its declared file type.', 'AttachmentTypeError');
  }
  const db = await database();
  return new Promise((resolve, reject) => {
    let tx, operationError, next;
    try { tx = db.transaction(STORE, 'readwrite'); }
    catch (e) { reject(txFailure(e)); return; }
    const store = tx.objectStore(STORE);
    const get = store.get(KEY);
    tx.oncomplete = () => resolve(next);
    tx.onabort = () => reject(operationError || txFailure(tx.error));
    get.onsuccess = () => {
      try {
        const current = get.result == null ? (get.result === undefined ? 0 : -1) : get.result.revision;
        if (!Number.isSafeInteger(current) || current < 0 || (get.result && (current === 0 || !get.result.data))) {
          throw fail('The local workspace is unreadable and was not overwritten.', 'StorageIntegrityError');
        }
        if (current !== expectedRevision) {
          throw fail('A different tab saved a newer version. Reload to use its changes before saving again.', 'RevisionConflictError');
        }
        next = current + 1;
        store.put({ revision: next, data: safe }, KEY);
      } catch (e) {
        operationError = e?.name === 'QuotaExceededError' ? txFailure(e) : e;
        tx.abort();
      }
    };
  });
}

async function digest(value) {
  if (!globalThis.crypto?.subtle) {
    throw fail('Backup verification needs a secure browser origin. Open ChangeOrder from HTTPS or its localhost launcher.', 'SecureOriginRequiredError');
  }
  const hash = await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function stripFiles(data, map=(a)=>null) {
  return {...data, orders: data.orders.map((order,i)=>order.attachments ?
    {...order, attachments:order.attachments.map((a,j)=>({...a,data:map(a,i,j)}))}:order)};
}

function asFile(a) {
  if (a.data instanceof Blob) return a.data;
  try {
    const prefix = 'data:' + a.type + ';base64,';
    if (typeof a.data !== 'string' || !a.data.startsWith(prefix)) throw new Error();
    const contents = a.data.slice(prefix.length);
    if (!contents || contents.length > Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4 ||
        contents.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(contents)) throw new Error();
    let bytes;
    if(typeof Uint8Array.fromBase64==='function') bytes=Uint8Array.fromBase64(contents);
    else {const bin=atob(contents); bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);}
    return new Blob([bytes],{type:a.type});
  } catch {
    throw fail('One attachment has unsupported or invalid data.', 'AttachmentTypeError');
  }
}

async function checkedFile(a) {
  const file=asFile(a);
  if (!types.has(a.type) || file.type!==a.type || file.size<1 || file.size>MAX_ATTACHMENT_BYTES)
    throw fail('One attachment has unsupported or invalid data.', 'AttachmentTypeError');
  const bytes=await file.arrayBuffer();
  if (!validBytes(new Uint8Array(bytes),a.type))
    throw fail('One attachment does not match its declared file type.', 'AttachmentTypeError');
  return {file, hash:await digest(bytes)};
}

function archiveManifest(data,files,createdAt=ISO_STAMP) {
  return {format:FORMAT,version:2,createdAt,data,files};
}
// The backup uses ordered binary files and a hashed JSON manifest, with no
// fixed workspace byte ceiling. Each payload is hashed one file at a time.
export async function createArchive(data) {
  const safe=copyValidated(data);
  const parts=[];
  const files=[];
  const metadata=stripFiles(safe,a=>{files.push(a);return files.length-1;});
  const records=[];
  for (const a of files) {
    const {file,hash}=await checkedFile(a);
    records.push({size:file.size,sha256:hash}); parts.push(file);
  }
  const manifest=encoder.encode(portableJson(archiveManifest(metadata,records,new Date().toISOString())));
  const length=manifest.byteLength.toString(16).padStart(8,'0');
  if(manifest.byteLength>MAX_ARCHIVE_METADATA_BYTES) throw fail('Backup metadata is too large.', 'BackupSizeError');
  const blob=new Blob([ARCHIVE_MAGIC,length,await digest(manifest),manifest,...parts],{type:'application/octet-stream'});
  return blob;
}

export async function parseArchive(file) {
  if (!(file instanceof Blob)) throw fail('Choose a ChangeOrder backup file.', 'BackupFormatError');
  if (await file.slice(0,ARCHIVE_MAGIC.length).text() !== ARCHIVE_MAGIC) {
    if (file.size > MAX_BACKUP_BYTES) throw fail('Legacy JSON backup exceeds its 40 MiB format limit.', 'BackupSizeError');
    return copyValidated(await parseBackup(await file.text()));
  }
  const prefix=await file.slice(ARCHIVE_MAGIC.length,ARCHIVE_PREFIX).text();
  if (!/^[a-f0-9]{72}$/.test(prefix)) throw fail('Backup header is incomplete or damaged.', 'BackupFormatError');
  const metadataBytes=Number.parseInt(prefix.slice(0,8),16);
  let offset=ARCHIVE_PREFIX+metadataBytes;
  if (metadataBytes>MAX_ARCHIVE_METADATA_BYTES)
    throw fail('Backup metadata exceeds the supported size.', 'BackupSizeError');
  if (offset>file.size || !metadataBytes) throw fail('Backup metadata is truncated.', 'BackupIntegrityError');
  const bytes=await file.slice(ARCHIVE_PREFIX,offset).arrayBuffer();
  if (await digest(bytes)!==prefix.slice(8)) throw fail('Backup metadata checksum does not match.', 'BackupIntegrityError');
  let manifest;
  try {
    manifest=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes),(key,value)=>{
      if (unsafeKey(key)) throw new Error('Unsafe property');
      return value;
    });
  } catch(cause) { throw fail('Backup metadata is not readable.', 'BackupFormatError', cause); }
  if (!manifest || manifest.format!==FORMAT || manifest.version!==2 || !Number.isFinite(Date.parse(manifest.createdAt)) ||
      !Array.isArray(manifest.files) || !Array.isArray(manifest.data?.orders))
    throw fail('Backup metadata is missing or invalid.', 'BackupFormatError');
  // Pair physical payloads with their exact ordered references, no missing
  // entries, duplicated references, ignored payloads or trailing data.
  let cursor=0;
  for (const order of manifest.data.orders) {
    if (!order || (order.attachments!=null && !Array.isArray(order.attachments)))
      throw fail('Backup attachment references are invalid.', 'BackupDataError');
    for (const a of order.attachments??[]) {
      const entry=manifest.files[cursor];
      if (!a || a.data!==cursor || !entry || !Number.isSafeInteger(entry.size) || entry.size<1 ||
          entry.size>MAX_ATTACHMENT_BYTES || !types.has(a.type) || !/^[a-f0-9]{64}$/.test(entry.sha256) || offset+entry.size>file.size)
        throw fail('Backup attachment references are invalid or incomplete.', 'BackupIntegrityError');
      a.data=file.slice(offset,offset+entry.size,a.type);
      const {hash}=await checkedFile(a);
      if (hash!==entry.sha256) throw fail('An attachment checksum does not match. Nothing was replaced.', 'BackupIntegrityError');
      offset+=entry.size; cursor++;
    }
  }
  if (offset!==file.size || cursor!==manifest.files.length)
    throw fail('Backup contains unexpected or incomplete attachment data.', 'BackupIntegrityError');
  try { return copyValidated(manifest.data); }
  catch(cause) { throw fail('Backup records failed integrity checks. Nothing was replaced.', 'BackupDataError', cause); }
}

// Compatibility API for legacy JSON only. New exports always use createArchive.
export async function createBackup(data) {
  const safe=copyValidated(data);
  const files=[];
  const metadata=stripFiles(safe, a=>{files.push(a);return files.length-1;});
  for (const order of metadata.orders) for (const a of order.attachments??[]) {
    const {file}=await checkedFile(files[a.data]);
    const bytes=new Uint8Array(await file.arrayBuffer());
    let binary='';
    for(let i=0;i<bytes.length;i+=0x8000) binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    a.data='data:'+a.type+';base64,'+btoa(binary);
  }
  const serializer=portableJson(metadata);
  const stampBytes = metadata.settings.lastBackupAt === ISO_STAMP ? 0 :
    utf8Length(JSON.stringify({...metadata.settings,lastBackupAt:ISO_STAMP})) - utf8Length(JSON.stringify(metadata.settings));
  if (utf8Length(serializer)+ENVELOPE_BYTES+Math.max(0,stampBytes)>MAX_BACKUP_BYTES)
    throw fail('Data exceeds the legacy JSON backup limit.', 'WorkspaceSizeError');
  const body = payload(new Date().toISOString(), metadata);
  const checksum = await digest(JSON.stringify(body));
  return JSON.stringify({ ...body, checksum });
}

export async function parseBackup(text) {
  if (typeof text !== 'string') throw fail('Choose a ChangeOrder JSON backup.', 'BackupFormatError');
  if (text.length > MAX_BACKUP_BYTES || utf8Length(text) > MAX_BACKUP_BYTES) {
    throw fail('Backup exceeds 40 MiB.', 'BackupSizeError');
  }
  let parsed;
  try {
    parsed = JSON.parse(text, (key, value) => {
      if (unsafeKey(key)) throw new Error('Unsafe property');
      return value;
    });
  } catch (cause) {
    throw fail('This backup is not readable JSON.', 'BackupFormatError', cause);
  }
  if (!parsed || typeof parsed !== 'object' || parsed.format !== FORMAT || !Number.isSafeInteger(parsed.version)) {
    throw fail('This is not a ChangeOrder backup.', 'BackupFormatError');
  }
  if (parsed.version !== FORMAT_VERSION) {
    throw fail('This backup version is not supported by this release. Check for a compatible ChangeOrder release.', 'BackupVersionError');
  }
  if (typeof parsed.createdAt !== 'string' || parsed.createdAt.length > 32 ||
      !Number.isFinite(Date.parse(parsed.createdAt)) || typeof parsed.checksum !== 'string' ||
      !/^[a-f0-9]{64}$/.test(parsed.checksum) || !parsed.data) {
    throw fail('Backup metadata is missing or invalid.', 'BackupFormatError');
  }
  if (await digest(JSON.stringify(payload(parsed.createdAt, parsed.data))) !== parsed.checksum) {
    throw fail('Backup checksum does not match. The file may be incomplete or changed.', 'BackupIntegrityError');
  }
  try {
    const safe=copyValidated(parsed.data);
    for(const order of safe.orders) for(const a of order.attachments??[]) await checkedFile(a);
    return parsed.data;
  }
  catch (cause) { throw fail('Backup records failed integrity checks. Nothing was replaced.', 'BackupDataError', cause); }
}

export async function requestPersistence() {
  const storage = globalThis.navigator?.storage;
  if (!storage?.persist) return false;
  try {
    if (storage.persisted && await storage.persisted()) return true;
    return Boolean(await storage.persist());
  } catch { return false; }
}

const csvCell = input => {
  let value = input == null ? '' : String(input);
  if (typeof input === 'string' && (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value))) value = "'" + value;
  return '"' + value.replaceAll('"', '""') + '"';
};

const catalogHeaders = ['Category','Description','Unit Cost','Currency'];
export const CATALOG_CSV_MAX_BYTES = 256 * 1024;
const formulaRisk = /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@＝＋－＠])/u;
const catalogTextPrefix = 'Prisma text: ';
const catalogDescription = value => value.startsWith(catalogTextPrefix) || formulaRisk.test(value) ? catalogTextPrefix+value : value;
const quote = value => '"'+String(value).replaceAll('"','""')+'"';

export function catalogToCsv(settings, { template = false }={}) {
  const items=template?[{kind:'Materials',description:'Example: Galvanized screws',unitCents:125}]:settings.costCatalog??[];
  const rows=[catalogHeaders,...items.map(x=>[x.kind,catalogDescription(x.description),(x.unitCents/100).toFixed(2),settings.currency])];
  return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
}

// Quoted fields (including embedded line breaks), doubled quotes and CRLF/LF
// are supported. The header chooses comma or semicolon regardless of body text.
function readCatalogRows(input) {
  const chars=input.replace(/^\uFEFF/u,'');
  const header=chars.split(/[\r\n]/u,1)[0];
  const delimiter=header.includes(';')&&!header.includes(',')?';':',';
  const rows=[];
  let row=[],field='',mode='open',line=1,firstLine=1;
  const invalid=()=>{throw new Error('Malformed CSV near line '+line+'.');};
  const cell=()=>{row.push(field);field='';mode='open';if(row.length>4)invalid();};
  function record(){
    cell();
    if(row.some(v=>v.trim()))rows.push({values:row,line:firstLine});
    row=[];firstLine=line+1;
    if(rows.length>COST_CATALOG_LIMIT+1)throw new Error('Use no more than '+COST_CATALOG_LIMIT+' CSV items at a time.');
  }
  for(let i=0;i<chars.length;i++){
    const c=chars[i],newline=c==='\n'||c==='\r';
    if(mode==='quoted'){
      if(c==='"'){
        if(chars[i+1]==='"'){field+='"';i++;}
        else mode='closed';
      }else {
        field+=c;
        if(c==='\n'||(c==='\r'&&chars[i+1]!=='\n'))line++;
      }
    }else if(c===delimiter)cell();
    else if(newline){
      record();if(c==='\r'&&chars[i+1]==='\n')i++;line++;
    }else if(mode==='closed')invalid();
    else if(c==='"'){if(field)invalid();mode='quoted';}
    else field+=c;
  }
  if(mode==='quoted')invalid();
  if(field||row.length||mode==='closed')record();
  return {rows,delimiter};
}

export function previewCatalogCsv(input, settings) {
  if(typeof input!=='string'||utf8Length(input)>CATALOG_CSV_MAX_BYTES||input.includes('\u0000'))
    throw new Error('Choose a UTF-8 catalog CSV up to 256 KiB.');
  const {rows,delimiter}=readCatalogRows(input);
  const headings=rows.shift()?.values;
  if(!headings||headings.length!==4||!headings.every((value,i)=>value.trim().toLowerCase()===catalogHeaders[i].toLowerCase()))
    throw new Error('Use the template headers: Category, Description, Unit Cost, Currency.');
  const matchKey=row=>row.kind+'\u0000'+row.description.trim().normalize('NFC').toLowerCase();
  const existing=settings.costCatalog??[],prices=new Map();
  for(const row of existing){
    const key=matchKey(row);
    if(!prices.has(key))prices.set(key,new Set());
    prices.get(key).add(row.unitCents);
  }
  const added=[];
  let skipped=0;
  for(const {values,line} of rows){
    const bad=why=>{throw new Error('CSV line '+line+': '+why);};
    if(values.length!==4)bad('Expected four columns.');
    let [category,description,cost,currency]=values;
    category=category.trim();cost=cost.trim();currency=currency.trim();
    const kind=COST_KINDS.find(k=>k.toLowerCase()===category.toLowerCase());
    if(!kind)bad('Use Materials, Labor, Equipment, or Other.');
    if(description.startsWith(catalogTextPrefix)){
      const plain=description.slice(catalogTextPrefix.length);
      if(plain.startsWith(catalogTextPrefix)||formulaRisk.test(plain))description=plain;
    }
    description=description.trim();
    if(!description.length||description.length>180)bad('Description must have 1 to 180 characters.');
    if(currency.toUpperCase()!==settings.currency)bad('Currency must match this workspace ('+settings.currency+'). No conversion is performed.');
    if(delimiter===';')cost=cost.replace(',','.');
    if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(cost))bad('Use a nonnegative amount with up to two decimals and no grouping.');
    const [whole,decimal='']=cost.split('.');
    const unitCents=Number(whole)*100+Number(decimal.padEnd(2,'0'));
    if(unitCents>100_000_000_000)bad('Enter an amount up to one billion.');
    const entry={description,kind,unitCents},key=matchKey(entry);
    if(prices.has(key)){
      const amounts=prices.get(key);
      if(amounts.size!==1||!amounts.has(unitCents))
        bad('This category and description already have a different price. Edit it manually or rename the CSV item. Nothing will be imported.');
      skipped++;
    } else {
      added.push(entry);prices.set(key,new Set([unitCents]));
    }
  }
  if(existing.length+added.length>COST_CATALOG_LIMIT)
    throw new Error('The catalog would exceed '+COST_CATALOG_LIMIT+' items. Nothing will be imported.');
  return {added,skipped};
}

export function toCsv(data) {
  const projects = new Map(data.projects.map(p => [p.id, p]));
  const customers = new Map(data.customers.map(c => [c.id, c]));
  const headers = ['Code','Date','Project','Customer','Title','Status','Currency','Cost','Estimated',
    'Approved','Completed','Billed','Unbilled','Outstanding','Archived'];
  const lines = [headers];
  const metrics = ['costCents','estimatedCents','approvedCents','completedCents','billedCents','unbilledCents','outstandingCents'];
  for (const order of data.orders) {
    const project = projects.get(order.projectId);
    const totals = orderTotals(order);
    lines.push([order.code, order.date, project?.name, customers.get(project?.customerId)?.name,
      order.title, order.status, data.settings.currency,
      ...metrics.map(key => (Number(totals[key] ?? 0) / 100).toFixed(2)), order.archived ? 'Yes' : 'No']);
  }
  return '\uFEFF' + lines.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const at = (bytes, sig, start = 0) => sig.every((byte, i) => bytes[start + i] === byte);
function validBytes(bytes, type) {
  if (type === 'image/jpeg') return at(bytes, [255,216,255]);
  if (type === 'image/png') return at(bytes, [137,80,78,71,13,10,26,10]);
  if (type === 'image/gif') return at(bytes, [71,73,70,56]) && [55,57].includes(bytes[4]) && bytes[5] === 97;
  if (type === 'image/webp') return at(bytes, [82,73,70,70]) && at(bytes, [87,69,66,80], 8);
  if (type === 'application/pdf') return at(bytes, [37,80,68,70,45]);
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(text);
  } catch { return false; }
}

export async function readAttachment(file) {
  if (!file || typeof file.name !== 'string' || typeof file.arrayBuffer !== 'function' ||
      !Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_ATTACHMENT_BYTES) {
    throw fail('Choose a non-empty attachment of 5 MiB or less.', 'AttachmentSizeError');
  }
  const ext = file.name.toLowerCase().split('.').pop();
  const type = file.type?.toLowerCase() || extensions[ext];
  if (!types.has(type) || extensions[ext] !== type) {
    throw fail('Use a JPEG, PNG, WebP, GIF, PDF, or UTF-8 text attachment.', 'AttachmentTypeError');
  }
  const header = type==='text/plain'?file:file.slice(0,16);
  const bytes = new Uint8Array(await header.arrayBuffer());
  if (bytes.byteLength !== header.size || !validBytes(bytes, type)) {
    throw fail('The attachment contents do not match the selected file type.', 'AttachmentTypeError');
  }
  const name = file.name.replace(/[\x00-\x1f\x7f/\\]/gu, '_').slice(0, 220);
  return { id: id(), name, type, data: file.slice(0,file.size,type) };
}

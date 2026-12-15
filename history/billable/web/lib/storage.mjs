/* Origin-bound IndexedDB. Backups are portable, checksum-checked, not encrypted.
 * Whole-workspace optimistic writes preserve consistency across tabs. */
import { emptyWorkspace, validateWorkspace } from './workspace.mjs';
import { validateFinance } from './finance.mjs';

export const BACKUP_EXTENSION = '.pbak';
export const BACKUP_MIME = 'application/octet-stream';
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain';
const types = new Set(ATTACHMENT_ACCEPT.split(','));
const extensions = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp',
  gif:'image/gif', pdf:'application/pdf', txt:'text/plain' };
const DB = 'prisma-billable-data', DB_VERSION = 1, STORE = 'workspace', KEY = 'main';
const FORMAT = 'prisma-billable-backup', FORMAT_VERSION = 1;
const encoder = new TextEncoder();
const utf8Length = text => encoder.encode(text).byteLength;
const ISO_STAMP = '2000-01-01T00:00:00.000Z';
const ARCHIVE_MAGIC = 'PRISMA-BILLABLE-BACKUP-1\n';
const ARCHIVE_PREFIX = ARCHIVE_MAGIC.length + 8 + 64;
// The manifest is bounded independently of the binary payloads.
const MAX_ARCHIVE_METADATA_BYTES = 64 * 1024 * 1024;
const MAX_BACKUP_FILES = 100000;
const dummyDigest = '0'.repeat(64);
const unsafeKey = key => key === '__proto__' || key === 'prototype' || key === 'constructor';

function portableJson(data) {
  try {
    return JSON.stringify(data, function (key, value) {
      const original = this[key];
      if (unsafeKey(key) || original !== value) throw new Error('Non-JSON property');
      if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
          (typeof value === 'number' && Number.isFinite(value))) return value;
      if (Array.isArray(value) && Object.keys(value).length === value.length &&
          Object.keys(value).every((k,i) => k === String(i))) return value;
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
        reject(fail('Close other Prisma Billable tabs and reopen to finish updating local storage.', 'StorageBlockedError'));
      };
      request.onupgradeneeded = ({ oldVersion }) => {
        if (oldVersion < 1) request.result.createObjectStore(STORE);
        // Add explicit oldVersion-specific migrations here before bumping DB_VERSION.
      };
      request.onerror = () => {
        const cause = request.error;
        reject(fail(cause?.name === 'VersionError'
          ? 'This workspace uses a newer database. Reopen it with an up-to-date Prisma Billable.'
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
  const validated = validateWorkspace(copy);
  const final = validated && typeof validated === 'object' ? validated : copy;
  validateFinance(final);
  // Do not allow stripFiles to hide unsafe or unsupported metadata; only
  // attachment payloads themselves are converted at this boundary.
  const records=[];
  const metadata=stripFiles(final,a=>{
    const file = asFile(a);
    if (!types.has(a.type) || file.type !== a.type || file.size < 1 || file.size > MAX_ATTACHMENT_BYTES)
      throw fail('One attachment has unsupported or invalid data.', 'AttachmentTypeError');
    a.data = file;
    if (records.length>=MAX_BACKUP_FILES) throw fail('Too many receipt files for this workspace.', 'WorkspaceSizeError');
    records.push({size:file.size,sha256:dummyDigest});
    return records.length-1;
  });
  const estimated=utf8Length(portableJson(archiveManifest(metadata,records)));
  if(estimated>MAX_ARCHIVE_METADATA_BYTES)
    throw fail('Workspace record metadata exceeds its backup capacity. Binary attachments do not count toward this limit.','WorkspaceSizeError');
  return final;
}

function decodeRecord(record) {
  if (record === undefined) return { data: emptyWorkspace(), revision: 0 };
  if (!record || !Number.isSafeInteger(record.revision) || record.revision < 1 || !record.data) {
    throw fail('Local data has an unreadable format. It was not overwritten.', 'StorageIntegrityError');
  }
  const checked = validateWorkspace(record.data);
  const data = checked && typeof checked === 'object' ? checked : record.data;
  validateFinance(data);
  return { data, revision: record.revision };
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
  for (const a of attachments(safe)) {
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
    throw fail('Backup verification needs a secure browser origin. Open Prisma Billable from HTTPS or its localhost launcher.', 'SecureOriginRequiredError');
  }
  const hash = await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function* attachments(data) {
  for (const expense of data.expenses) if (expense.attachment != null) yield expense.attachment;
}
function stripFiles(data,map) {
  return {...data, expenses:data.expenses.map(expense => expense.attachment == null ? expense :
    {...expense, attachment:{...expense.attachment, data:map(expense.attachment)}})};
}
function asFile(a) {
  if (!a || typeof a.id !== 'string' || !a.id.trim() || a.id.length > 255 ||
      typeof a.name !== 'string' || !a.name.trim() || a.name.length > 220 ||
      /[\x00-\x1f\x7f<>:"|?*/\\]/u.test(a.name) || !types.has(a.type) ||
      extensions[a.name.toLowerCase().split('.').pop()]!==a.type || !(a.data instanceof Blob))
    throw fail('An attachment has invalid metadata or contents.', 'AttachmentTypeError');
  return a.data;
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
  return {format:FORMAT,version:FORMAT_VERSION,createdAt,data,files};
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
  const blob=new Blob([ARCHIVE_MAGIC,length,await digest(manifest),manifest,...parts],{type:BACKUP_MIME});
  return blob;
}

export async function parseArchive(file) {
  if (!(file instanceof Blob)) throw fail('Choose a Prisma Billable backup file.', 'BackupFormatError');
  if (await file.slice(0,ARCHIVE_MAGIC.length).text() !== ARCHIVE_MAGIC) {
    throw fail('Not a Prisma Billable .pbak file. Backups from other products cannot be restored here.', 'BackupFormatError');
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
  if (!manifest || manifest.format!==FORMAT || manifest.version!==FORMAT_VERSION ||
      typeof manifest.createdAt!=='string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(manifest.createdAt) ||
      !Number.isFinite(Date.parse(manifest.createdAt)) ||
      !Array.isArray(manifest.files) || manifest.files.length > MAX_BACKUP_FILES || !Array.isArray(manifest.data?.expenses))
    throw fail('Backup metadata is missing or invalid.', 'BackupFormatError');
  // Pair physical payloads with their exact ordered references, no missing
  // entries, duplicated references, ignored payloads or trailing data.
  let cursor=0;
  for (const expense of manifest.data.expenses) {
    if (!expense || typeof expense!=='object' || Array.isArray(expense))
      throw fail('Backup expense data is invalid.', 'BackupDataError');
    const a=expense.attachment;
    if (a==null) continue;
    const entry=manifest.files[cursor];
    if (typeof a!=='object' || Array.isArray(a) || a.data!==cursor || !entry ||
        !Number.isSafeInteger(entry.size) || entry.size<1 || entry.size>MAX_ATTACHMENT_BYTES ||
        !types.has(a.type) || !/^[a-f0-9]{64}$/.test(entry.sha256) || offset+entry.size>file.size)
      throw fail('Backup attachment references are invalid or incomplete.', 'BackupIntegrityError');
    a.data=file.slice(offset,offset+entry.size,a.type);
    const {hash}=await checkedFile(a);
    if (hash!==entry.sha256) throw fail('An attachment checksum does not match. Nothing was replaced.', 'BackupIntegrityError');
    offset+=entry.size; cursor++;
  }
  if (offset!==file.size || cursor!==manifest.files.length)
    throw fail('Backup contains unexpected or incomplete attachment data.', 'BackupIntegrityError');
  try { return copyValidated(manifest.data); }
  catch(cause) { throw fail('Backup records failed integrity checks. Nothing was replaced.', 'BackupDataError', cause); }
}

export async function requestPersistence() {
  const storage = globalThis.navigator?.storage;
  if (!storage?.persist) return false;
  try {
    if (storage.persisted && await storage.persisted()) return true;
    return Boolean(await storage.persist());
  } catch { return false; }
}

// Prevent spreadsheet formulas without altering numeric values known to be totals.
export function csvCell(input) {
  let value = input == null ? '' : String(input);
  if (typeof input === 'string' && (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value))) value = "'" + value;
  return '"' + value.replaceAll('"', '""') + '"';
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
  const base = file.name.slice(0,file.name.lastIndexOf('.')).replace(/[\x00-\x1f\x7f<>:"|?*/\\]/gu,'_').trim();
  const basename = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/iu.test(base) ? '_'+base : base;
  const name = (basename || 'receipt').slice(0,219-ext.length)+'.'+ext;
  return { id: crypto.randomUUID(), name, type, data: file.slice(0,file.size,type) };
}

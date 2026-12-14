/* Password protection for a portable .pbak, not for the live database.
 * Web Crypto supplies PBKDF2 and AES-GCM; no application crypto primitives. */
import { BACKUP_MIME, createArchive, parseArchive } from './storage.mjs';

const encode = new TextEncoder();
const FAMILY = 'PRISMA-BILLABLE-PROTECTED-';
const MAGIC = FAMILY + '1\n';
const MAGIC_BYTES = encode.encode(MAGIC);
const SALT_BYTES = 16;
const NONCE_PREFIX_BYTES = 8;
const TAG_BYTES = 16;
const CHUNK_BYTES = 1024 * 1024;
const ITERATIONS = 600_000;
const SALT_AT = MAGIC_BYTES.length;
const NONCE_AT = SALT_AT + SALT_BYTES;
const LENGTH_AT = NONCE_AT + NONCE_PREFIX_BYTES;
const HEADER_BYTES = LENGTH_AT + 8;
const MAX_CHUNKS = 0xffffffff;

function fail(message, name, cause) {
  const error = new Error(message, cause === undefined ? undefined : {cause});
  error.name = name;
  return error;
}

function cryptoAPI() {
  if (!globalThis.crypto?.subtle)
    throw fail('Password-protected backups need a secure app origin. Open the installed app or its localhost launcher.', 'SecureOriginRequiredError');
  return globalThis.crypto;
}

function passwordBytes(password, encrypting) {
  if (typeof password !== 'string' || !password.length)
    throw fail('Enter the backup password.', 'BackupPasswordRequiredError');
  if (password.length > 1024 || /[\uD800-\uDFFF]/u.test(password))
    throw fail('The backup password must be well-formed Unicode and at most 1024 UTF-8 bytes.', 'BackupPasswordLengthError');
  if (encrypting && [...password].length < 12)
    throw fail('Use a unique passphrase of at least 12 characters.', 'BackupPasswordLengthError');
  const bytes = encode.encode(password);
  if (bytes.byteLength > 1024) {
    bytes.fill(0);
    throw fail('The backup password cannot exceed 1024 UTF-8 bytes.', 'BackupPasswordLengthError');
  }
  return bytes;
}

async function deriveKey(api, passwordBuffer, salt, usage) {
  const input = await api.subtle.importKey('raw', passwordBuffer, 'PBKDF2', false, ['deriveKey']);
  return api.subtle.deriveKey(
    {name:'PBKDF2', salt, iterations:ITERATIONS, hash:'SHA-256'},
    input, {name:'AES-GCM', length:256}, false, [usage]
  );
}

function chunkCount(byteLength) {
  const chunks = Math.ceil(byteLength / CHUNK_BYTES);
  if (!Number.isSafeInteger(byteLength) || byteLength < 1 || chunks > MAX_CHUNKS)
    throw fail('This protected backup has an invalid or unsupported size.', 'BackupSizeError');
  return chunks;
}

function chunkParameters(header, index) {
  const iv = new Uint8Array(12);
  iv.set(header.subarray(NONCE_AT, LENGTH_AT));
  new DataView(iv.buffer).setUint32(NONCE_PREFIX_BYTES, index, false);
  const additionalData = new Uint8Array(HEADER_BYTES + 4);
  additionalData.set(header);
  new DataView(additionalData.buffer).setUint32(HEADER_BYTES, index, false);
  return {name:'AES-GCM', iv, additionalData, tagLength:TAG_BYTES * 8};
}

export async function isProtectedBackup(file) {
  return file instanceof Blob && (await file.slice(0, FAMILY.length).text()) === FAMILY;
}

export async function createProtectedArchive(data, password) {
  const api = cryptoAPI(), input = passwordBytes(password, true);
  try {
    const archive = await createArchive(data);
    const chunks = chunkCount(archive.size);
    const header = new Uint8Array(HEADER_BYTES);
    header.set(MAGIC_BYTES);
    api.getRandomValues(header.subarray(SALT_AT, LENGTH_AT));
    new DataView(header.buffer).setBigUint64(LENGTH_AT, BigInt(archive.size), false);
    const key = await deriveKey(api, input, header.subarray(SALT_AT, NONCE_AT), 'encrypt');
    input.fill(0);
    const parts = [header];
    for (let i = 0; i < chunks; i++) {
      const from = i * CHUNK_BYTES;
      const raw = new Uint8Array(await archive.slice(from, from + CHUNK_BYTES).arrayBuffer());
      try {
        parts.push(new Blob([await api.subtle.encrypt(chunkParameters(header, i), key, raw)]));
      } finally { raw.fill(0); }
    }
    return new Blob(parts, {type:BACKUP_MIME});
  } finally { input.fill(0); }
}

export async function parseProtectedArchive(file, password) {
  if (!(file instanceof Blob) || !await isProtectedBackup(file))
    throw fail('Choose a password-protected Prisma Billable .pbak file.', 'BackupFormatError');
  const header = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer());
  if (header.byteLength < HEADER_BYTES)
    throw fail('The protected backup header is truncated.', 'BackupIntegrityError');
  if (!MAGIC_BYTES.every((byte, i) => header[i] === byte))
    throw fail('This protected backup format is not supported by this version of Prisma Billable.', 'BackupFormatError');
  const length = Number(new DataView(header.buffer).getBigUint64(LENGTH_AT, false));
  const chunks = chunkCount(length);
  if (file.size !== HEADER_BYTES + length + chunks * TAG_BYTES)
    throw fail('The protected backup is truncated or contains unexpected trailing data.', 'BackupIntegrityError');
  const api = cryptoAPI(), input = passwordBytes(password, false);
  let key;
  try { key = await deriveKey(api, input, header.subarray(SALT_AT, NONCE_AT), 'decrypt'); }
  finally { input.fill(0); }
  const parts = [];
  for (let i = 0, offset = HEADER_BYTES; i < chunks; i++) {
    const wireBytes = Math.min(CHUNK_BYTES, length - i * CHUNK_BYTES) + TAG_BYTES;
    const ciphertext = await file.slice(offset, offset + wireBytes).arrayBuffer();
    let raw;
    try { raw = new Uint8Array(await api.subtle.decrypt(chunkParameters(header, i), key, ciphertext)); }
    catch (cause) {
      throw fail('The password is incorrect or the protected backup was altered. Nothing was replaced.', 'BackupAuthenticationError', cause);
    }
    try { parts.push(new Blob([raw])); }
    finally { raw.fill(0); }
    offset += wireBytes;
  }
  // Authenticate the complete container before exposing records to the inner
  // parser. The caller must still commit via the usual revision-checked save.
  return parseArchive(new Blob(parts, {type:BACKUP_MIME}));
}

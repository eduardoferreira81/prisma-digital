// Read-only verification of a QA report directory and its SHA-256 manifest.
'use strict';
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const { createHash } = require('node:crypto');

async function verify(directory) {
  const root = await fsp.realpath(directory);
  const manifestName = 'manifest-sha256.json';
  const manifest = path.join(root, manifestName);
  if (!(await fsp.lstat(manifest)).isFile()) throw new Error('Manifest must be a regular file.');
  const raw = await fsp.readFile(manifest, 'utf8');
  const entries = JSON.parse(raw.replace(/^\uFEFF/, ''));
  if (!Array.isArray(entries)) throw new Error('Manifest must be an array.');
  const expected = new Map();
  for (const entry of entries) {
    const name = typeof entry.file === 'string' ? entry.file.replace(/\\/g, '/') : '';
    if (!name || path.posix.isAbsolute(name) || path.win32.isAbsolute(name) ||
        name.split('/').some(part => !part || part === '.' || part === '..' || part.includes(':')) ||
        name === manifestName || !/^[a-f0-9]{64}$/i.test(entry.sha256 || '') || expected.has(name)) {
      throw new Error('Invalid or duplicate manifest entry.');
    }
    expected.set(name, entry.sha256.toLowerCase());
  }
  const errors = [];
  let checked = 0;
  async function walk(dir, prefix = '') {
    for (const item of await fsp.readdir(dir, { withFileTypes: true })) {
      const name = prefix + item.name;
      const full = path.join(dir, item.name);
      if (name === manifestName) continue;
      if (item.isSymbolicLink()) { errors.push('Link not allowed: ' + name); continue; }
      if (item.isDirectory()) { await walk(full, name + '/'); continue; }
      if (!item.isFile()) { errors.push('Unsupported entry: ' + name); continue; }
      if (!expected.has(name)) { errors.push('Unlisted: ' + name); continue; }
      const hash = createHash('sha256');
      for await (const chunk of fs.createReadStream(full)) hash.update(chunk);
      if (hash.digest('hex') !== expected.get(name)) errors.push('Hash mismatch: ' + name);
      expected.delete(name);
      checked++;
    }
  }
  await walk(root);
  for (const name of expected.keys()) errors.push('Missing: ' + name);
  return { checked, errors };
}

if (require.main === module) {
  if (!process.argv[2]) { console.error('Usage: node verify-evidence-manifest.cjs <directory>'); process.exitCode = 2; }
  else verify(process.argv[2]).then(result => {
    console.log(JSON.stringify(result, null, 2));
    if (result.errors.length) process.exitCode = 1;
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { verify };

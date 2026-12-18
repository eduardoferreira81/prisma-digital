'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { verify } = require('./verify-evidence-manifest.cjs');

test('checks hashes, missing and unlisted files and rejects traversal', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'prisma-manifest-test-'));
  const manifest = path.join(dir, 'manifest-sha256.json');
  const evidence = path.join(dir, 'evidence.txt');
  const extra = path.join(dir, 'extra.txt');
  t.after(async () => {
    for (const file of [manifest, evidence, extra]) await fs.unlink(file).catch(() => {});
    await fs.rmdir(dir);
  });
  const digest = createHash('sha256').update('fixture').digest('hex');
  const entry = { file: 'evidence.txt', sha256: digest };
  const write = entries => fs.writeFile(manifest, JSON.stringify(entries));
  await fs.writeFile(evidence, 'fixture');
  await write([entry]);
  assert.deepEqual(await verify(dir), { checked: 1, errors: [] });
  await fs.writeFile(evidence, 'changed');
  await fs.writeFile(extra, 'extra');
  assert.deepEqual((await verify(dir)).errors.sort(), [
    'Hash mismatch: evidence.txt', 'Unlisted: extra.txt'
  ]);
  await fs.unlink(evidence);
  assert.ok((await verify(dir)).errors.includes('Missing: evidence.txt'));
  await write([{ ...entry, file: '../outside.txt' }]);
  await assert.rejects(verify(dir), /Invalid/);
});

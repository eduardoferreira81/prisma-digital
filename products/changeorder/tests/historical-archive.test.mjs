import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createArchive, parseArchive } from '../web/lib/storage.mjs';

test('read a genuine 1.1.0 archive and round-trip it with 1.1.1', {
  skip: !process.env.CO_PREVIOUS_WEB
}, async () => {
  const previous = file => import(pathToFileURL(resolve(process.env.CO_PREVIOUS_WEB, 'lib', file)).href);
  const { demoData } = await previous('domain.mjs');
  const old = await previous('storage.mjs');
  const workspace = demoData();
  const order = workspace.orders.find(o => o.status === 'Billed');
  const contents = 'Fictitious QA attachment created using the historical serializer.\n';
  order.attachments = [await old.readAttachment(new File([contents], 'historic-qa.txt', {type: 'text/plain'}))];
  const before = await old.createArchive(workspace);
  const restored = await parseArchive(before);
  assert.equal(restored.orders.length, workspace.orders.length);
  const read = data => data.orders.find(o => o.id === order.id);
  for (const data of [restored, await parseArchive(await createArchive(restored))]) {
    const current = read(data);
    for (const key of ['title','status','projectId','events','bills','receipts'])
      assert.deepEqual(current[key], order[key], key);
    assert.ok(current.events.some(e => e.status === 'Approved' && Number.isSafeInteger(e.approvedCents)));
    const attachment = current.attachments[0];
    assert.equal(attachment.name, 'historic-qa.txt');
    assert.equal(createHash('sha256').update(Buffer.from(await attachment.data.arrayBuffer())).digest('hex'),
                 createHash('sha256').update(contents).digest('hex'));
  }
});

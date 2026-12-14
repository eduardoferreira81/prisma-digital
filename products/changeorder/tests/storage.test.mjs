import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { emptyData, demoData } from '../web/lib/domain.mjs';
import * as storage from '../web/lib/storage.mjs';
import { nearLimit } from './storage-boundary-fixture.mjs';
const { MAX_BACKUP_BYTES, MAX_ATTACHMENT_BYTES, createBackup, parseBackup, createArchive, parseArchive, toCsv, readAttachment } = storage;

test('backup round-trips a fixture and rejects conflicting format, version, checksum and unsafe keys', async () => {
  const demo = demoData();
  const text = await createBackup(demo);
  assert.deepEqual(await parseBackup(text), demo);
  const raw = JSON.parse(text);
  const changed = { ...raw, data: { ...raw.data, settings: { ...raw.data.settings, actor: 'edited bytes' } } };
  await assert.rejects(parseBackup(JSON.stringify(changed)), { name: 'BackupIntegrityError' });
  await assert.rejects(parseBackup(JSON.stringify({ ...raw, version: 99 })), { name: 'BackupVersionError' });
  await assert.rejects(parseBackup('{}'), { name: 'BackupFormatError' });
  await assert.rejects(parseBackup('{"__proto__":{"evil":true}}'), { name: 'BackupFormatError' });
  await assert.rejects(parseBackup(' '.repeat(MAX_BACKUP_BYTES + 1)), { name: 'BackupSizeError' });
});

test('validated photo and text cannot be replaced by content with a false MIME type', async () => {
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFioAAAAASUVORK5CYII=', 'base64');
  const photo = await readAttachment(new File([bytes], 'change.png', {type: 'image/png'}));
  assert.equal(photo.name, 'change.png');
  assert.deepEqual(Buffer.from(await photo.data.arrayBuffer()),bytes);
  assert.equal((await readAttachment(new File(['notes'], 'job.txt'))).type, 'text/plain');
  await assert.rejects(readAttachment(new File(['<svg>'], 'change.png', {type:'image/png'})), { name: 'AttachmentTypeError' });
  await assert.rejects(readAttachment(new File(['<svg>'], 'change.svg', {type:'image/svg+xml'})), { name:'AttachmentTypeError' });
  await assert.rejects(readAttachment(new File([], 'job.txt', {type:'text/plain'})), {name:'AttachmentSizeError'});
  const data = demoData();
  data.orders[0].attachments = [photo];
  assert.deepEqual((await parseBackup(await createBackup(data))).orders[0].attachments, [{...photo,data:'data:image/png;base64,'+bytes.toString('base64')}]);
});

test('maximum-size legacy JSON remains readable, with precise timestamp accounting', async () => {
  const data = await nearLimit(demoData, storage);
  const backup = await createBackup(data);
  assert.equal(Buffer.byteLength(backup), MAX_BACKUP_BYTES);
  const restored = await parseBackup(backup);
  assert.deepEqual(restored, data);
  for (let i = 0; i < 6; ++i) {
    const size = i < 5 ? MAX_ATTACHMENT_BYTES : MAX_ATTACHMENT_BYTES - 12_288;
    const original = Buffer.alloc(size, 48 + i);
    original[size - 1] = 120;
    const bytes = Buffer.from(restored.orders[0].attachments[i].data.split(',')[1], 'base64');
    assert.ok(original.equals(bytes), 'attachment '+i+' bytes are preserved');
  }
  const withoutStamp = structuredClone(data);
  delete withoutStamp.settings.lastBackupAt;
  await createBackup(withoutStamp);
  withoutStamp.orders[0].notes += 'z';
  await assert.rejects(createBackup(withoutStamp), {name:'WorkspaceSizeError'});
  data.orders[0].notes += 'z';
  await assert.rejects(createBackup(data), {name:'WorkspaceSizeError'});
  await assert.rejects(parseBackup(backup + ' '), {name:'BackupSizeError'});
});

test('raw attachment size rejects 5 MiB + 1 even when the encoded length is unchanged', async () => {
  const exact = new File(['x'.repeat(MAX_ATTACHMENT_BYTES)], 'exact.txt', {type:'text/plain'});
  const overContent = 'x'.repeat(MAX_ATTACHMENT_BYTES + 1);
  const over = new File([overContent], 'over.txt', {type:'text/plain'});
  const good = await readAttachment(exact);
  await assert.rejects(readAttachment(over), {name:'AttachmentSizeError'});
  const data = demoData();
  const encoded = Buffer.from(overContent).toString('base64');
  assert.equal(encoded.length, Math.ceil(good.data.size/3)*4);
  data.orders[0].attachments = [{ ...good, data:'data:text/plain;base64,' + encoded }];
  await assert.rejects(createBackup(data), /attachment/i);
});

test('non-JSON and unsafe workspace values cannot be accepted for future export', async () => {
  for (const value of [undefined, new Date(), new Map(), NaN, new Set(), 1n, [, 'hole'], Object.assign([1], {more: 2})]) {
    const data = demoData();
    data.orders[0].extra = value;
    await assert.rejects(createBackup(data), {name:'WorkspaceFormatError'});
  }
  const data = demoData();
  data.orders[0].extra = JSON.parse('{"nested":{"constructor":true}}');
  await assert.rejects(createBackup(data), {name:'WorkspaceFormatError'});
});

test('CSV escapes quotation, multiline fields and spreadsheet formulas', () => {
  const data = demoData();
  data.orders[0].title = '  =HYPERLINK("http://example.com")\n';
  assert.match(toCsv(data), /"'  =HYPERLINK\(""http:\/\/example\.com""\)\n"/);
  assert.match(toCsv(emptyData()), /"Code","Date","Project"/);
});

const browserTest = process.env.PLAYWRIGHT_MODULE && process.env.CHROME_EXECUTABLE;
test('real-browser IndexedDB reload, conflict, simultaneous writes and clean-profile attachment restore',
  { skip: !browserTest, timeout: 90000 }, async () => {
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const modules = new Map(['/storage.mjs','/domain.mjs'].map(name => [name, new URL('../web/lib' + name, import.meta.url)]));
  const legacyStorage = process.env.PRISMA_LEGACY_STORAGE_FILE;
  if (legacyStorage) modules.set('/legacy-storage.mjs', legacyStorage);
  modules.set('/storage-boundary-fixture.mjs', new URL('./storage-boundary-fixture.mjs', import.meta.url));
  let transmitted;
  const server = createServer(async (req, res) => {
    if (req.url === '/boundary-export' && req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      transmitted = Buffer.concat(chunks);
      res.end(); return;
    }
    if (req.url === '/boundary-export' && transmitted) { res.end(transmitted); return; }
    const mod = modules.get(req.url);
    if (!mod) { res.writeHead(200, { 'Content-Type':'text/html' }); res.end('<!doctype html><title>Storage test</title>'); return; }
    res.writeHead(200, {'Content-Type':'text/javascript'}); res.end(await readFile(mod));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ executablePath:process.env.CHROME_EXECUTABLE, args:['--no-sandbox'] });
    const origin = 'http://127.0.0.1:' + server.address().port;
    const ctx = await browser.newContext();
    const a = await ctx.newPage();
    const b = await ctx.newPage();
    await a.goto(origin); await b.goto(origin);
    const build = await a.evaluate(async legacy => {
      const store = await import(legacy ? '/legacy-storage.mjs' : '/storage.mjs');
      const { demoData } = await import('/domain.mjs');
      const before = await store.load();
      const data = demoData();
      data.orders[0].attachments = [await store.readAttachment(new File(['test'], 'fixture.txt', { type:'text/plain' }))];
      const revision = await store.save(data, before.revision);
      return { backup: await store.createBackup(data), revision, before };
    }, Boolean(legacyStorage));
    assert.equal(build.before.revision, 0); assert.equal(build.revision, 1);
    await a.reload();
    const get = page => page.evaluate(async () => {
      const loaded=await (await import('/storage.mjs')).load();
      for (const order of loaded.data.orders) for (const a of order.attachments??[]) {
        if(a.data instanceof Blob) a.data='data:'+a.type+';base64,'+btoa(await a.data.text());
      }
      return loaded;
    });
    const first = await get(a);
    assert.equal(first.data.orders[0].attachments[0].name, 'fixture.txt');
    const attempt = (page, actor) => page.evaluate(async ({ data, revision, actor }) => {
      const store = await import('/storage.mjs');
      data.settings.actor = actor;
      try { return await store.save(data, revision); } catch (e) { return e.name; }
    }, { ...first, actor });
    const races = await Promise.all([attempt(a, 'Alice'), attempt(b, 'Ben')]);
    assert.equal(races.filter(x => x === 2).length, 1);
    assert.equal(races.filter(x => x === 'RevisionConflictError').length, 1);
    assert.equal((await get(a)).revision, 2);
    assert.equal((await get(b)).revision, 2);
    const fresh = await browser.newContext();
    const target = await fresh.newPage();
    await target.goto(origin);
    assert.equal((await get(target)).revision, 0);
    const restored = await target.evaluate(async backup => {
      const store = await import('/storage.mjs');
      const data = await store.parseBackup(backup);
      await store.save(data, 0);
      return (await store.load()).revision;
    }, build.backup);
    assert.equal(restored, 1);
    assert.deepEqual(await get(target), first);
    const scale = await a.evaluate(async () => {
      const store = await import('/storage.mjs');
      const { demoData } = await import('/domain.mjs');
      const data = demoData();
      data.orders[0].notes='UTF-8: é, 💎, and escaping';
      // Multi-project workspace with 120 photos. 12 of them are at the
      // exact attachment limit, the others are valid single-pixel GIFs.
      const photo=Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'),c=>c.charCodeAt(0));
      const n=120, originalProject=data.projects.find(x=>x.id===data.orders[0].projectId);
      for(let i=0;i<4;i++){
        const project={...originalProject,id:'scale-project-'+i,name:'Field job '+i};
        data.projects.push(project);
        data.orders.push({...structuredClone(data.orders[0]),id:'scale-order-'+i,projectId:project.id,code:'CO-SCALE-'+i,attachments:[]});
      }
      for(let i=0;i<n;i++){
        const size=i<12?store.MAX_ATTACHMENT_BYTES:photo.length;
        const bytes=new Uint8Array(size);bytes.set(photo);
        if(i<12)bytes[bytes.length-1]=i+1;
        data.orders[data.orders.length-1-(i%4)].attachments.push(await store.readAttachment(new File([bytes], 'photo-' + i + '.gif', {type:'image/gif'})));
      }
      const saved = await store.save(data, 2);
      const committed=await store.load();
      const archive=await store.createArchive(committed.data);
      await fetch('/boundary-export', {method:'POST', body:archive});
      return {saved,revision:committed.revision,size:archive.size};
    });
    assert.equal(scale.saved,3);
    assert.equal(scale.revision,3);
    assert.ok(scale.size>60*1024*1024);
    assert.equal(transmitted.length,scale.size);
    const nearRestored = await target.evaluate(async () => {
      const store = await import('/storage.mjs');
      const data = await store.parseArchive(await (await fetch('/boundary-export')).blob());
      await store.save(data, 1);
      return (await store.load()).revision;
    });
    assert.equal(nearRestored, 2);
    await target.reload();
    const restoredHashes = await target.evaluate(async () => {
      const { data } = await (await import('/storage.mjs')).load();
      return Object.fromEntries(await Promise.all(data.orders.flatMap(x=>x.attachments??[]).map(async a => {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await a.data.arrayBuffer()));
        return [a.name,Array.from(hash, x => x.toString(16).padStart(2,'0')).join('')];
      })));
    });
    const { createHash } = await import('node:crypto');
    const photo=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
    assert.equal(Object.keys(restoredHashes).length,120);
    for (let i=0; i<120; ++i) {
      const bytes=Buffer.alloc(i<12? MAX_ATTACHMENT_BYTES : photo.length);
      photo.copy(bytes);
      if(i<12)bytes[bytes.length-1]=i+1;
      assert.equal(restoredHashes['photo-'+i+'.gif'], createHash('sha256').update(bytes).digest('hex'));
    }
    await fresh.close();
    await ctx.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});

test('scalable backup rejects a changed attachment, truncated file, trailing bytes, malformed header and accepts legacy JSON',async()=>{
  const data=demoData();
  data.orders[0].attachments=[await readAttachment(new File(['documentary photo note'],'site.txt',{type:'text/plain'}))];
  const archive=await createArchive(data);
  const restored=await parseArchive(archive);
  assert.equal(await restored.orders[0].attachments[0].data.text(),'documentary photo note');
  assert.equal(restored.orders[0].attachments[0].data.type,'text/plain');
  await assert.rejects(parseArchive(new Blob([archive.slice(0,-1),'z'])),{name:'BackupIntegrityError'});
  await assert.rejects(parseArchive(archive.slice(0,-1)),{name:'BackupIntegrityError'});
  await assert.rejects(parseArchive(new Blob([archive,'z'])),{name:'BackupIntegrityError'});
  await assert.rejects(parseArchive(new Blob([archive.slice(0,36)])),/header/i);
  const legacy=await parseArchive(new Blob([await createBackup(data)]));
  assert.equal(await legacy.orders[0].attachments[0].data.text(),'documentary photo note');
});

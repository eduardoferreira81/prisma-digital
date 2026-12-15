'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { HOME, isAppUrl, isAppDocument, isDownloadUrl, makeBundleHandler } = require('../protocol.cjs');
const handler = makeBundleHandler(path.resolve(__dirname, '../../web'));
const get = url => handler(new Request(url));

test('only the fixed private host is an allowed app URL', () => {
  assert(isAppUrl(HOME));
  for (const url of ['prisma://changeorder.evil/', 'prisma://changeorder@evil/', 'prisma://evil@changeorder/', 'prisma://changeorder:3210/', 'http://changeorder/', 'file:///index.html', 'invalid']) {
    assert.equal(isAppUrl(url), false, url);
  }
  assert(isAppDocument(HOME + '#content'));
  assert(!isAppDocument(HOME + 'app.mjs'));
  assert(isDownloadUrl('blob:' + HOME + 'random-token'));
  assert(!isDownloadUrl('blob:https://example.com/random-token'));
});

test('bundled application and imports have expected mime and isolation headers', async () => {
  for (const [name, mime] of Object.entries({
    '': 'text/html; charset=UTF-8', 'theme.css': 'text/css; charset=UTF-8',
    'theme-preference.js': 'text/javascript; charset=UTF-8',
    'app.mjs': 'text/javascript; charset=UTF-8', 'lib/storage.mjs': 'text/javascript; charset=UTF-8',
    'assets/icon-192.png': 'image/png'
  })) {
    const result = await get(HOME + name);
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('content-type'), mime);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    assert.match(result.headers.get('content-security-policy'), /connect-src 'none'/);
    assert((await result.arrayBuffer()).byteLength > 0);
  }
});

test('non-allowlisted files cannot be loaded by the private protocol', async () => {
  for (const name of ['package.json', '.git/config', '%2fsecret', '%252e%252e/package.json', '../package.json', 'sw.js', 'lib/main.cjs', 'assets/missing.png', 'constructor', '__proto__']) {
    assert.equal((await get(HOME + name)).status, 404, name);
  }
  assert.equal((await get('prisma://wrong/app.mjs')).status, 404);
  assert.equal((await handler(new Request(HOME, { method:'POST', body:'example' }))).status, 405);
  const head = await handler(new Request(HOME, { method:'HEAD' }));
  assert.equal(head.status, 200);
  assert(Number(head.headers.get('content-length')) > 0);
  assert.equal(await head.text(), '');
});

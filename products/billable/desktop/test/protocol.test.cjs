'use strict';
const assert = require('node:assert/strict');
const { mkdir, mkdtemp, rm, writeFile, readFile } = require('node:fs/promises');
const { test } = require('node:test');
const os = require('node:os');
const path = require('node:path');
const { HOME, ASSETS, isAppUrl, isAppDocument, isDownloadUrl, makeBundleHandler } = require('../protocol.cjs');

test('only the independent Billable origin can navigate or offer a blob download', () => {
  assert.equal(HOME, 'prisma-billable://app/');
  assert(isAppUrl(HOME));
  for (const url of ['prisma-billable://app.evil/', 'prisma-billable://app@evil/', 'prisma-billable://evil@app/', 'prisma-billable://app:3210/', 'https://app/', 'prisma://changeorder/', 'file:///index.html', 'invalid']) {
    assert.equal(isAppUrl(url), false, url);
  }
  assert(isAppDocument(HOME + '#content'));
  assert(!isAppDocument(HOME + 'app.mjs'));
  assert(isDownloadUrl('blob:' + HOME + 'random-token'));
  assert(!isDownloadUrl('blob:prisma://changeorder/random-token'));
  assert(!isDownloadUrl('blob:https://example.com/random-token'));
});

test('explicit routes, response types and renderer restrictions (synthetic fixtures)', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'prisma-billable-protocol-'));
  t.after(() => rm(directory, { recursive:true, force:true }));
  for (const name of [...Object.keys(ASSETS),'nonroutable.txt']) {
    const file = path.join(directory,name);
    await mkdir(path.dirname(file), {recursive:true});
    await writeFile(file, name);
  }
  const handle = makeBundleHandler(directory);
  const get = name => handle(new Request(HOME + name));
  for (const [name,mime] of Object.entries(ASSETS)) {
    const result = await get(name);
    assert.equal(result.status,200);
    assert.equal(result.headers.get('content-type'),mime);
    assert.equal(result.headers.get('cache-control'),'no-store');
    const policy = result.headers.get('content-security-policy');
    for (const expected of ["connect-src 'none'","script-src 'self'","frame-src 'none'","form-action 'none'"])
      assert(policy.includes(expected), expected);
    assert.equal(await result.text(),name);
  }
  for (const name of ['nonroutable.txt','package.json','.git/config','%2fsecret','%252e%252e/package.json','../package.json','sw.js','lib/main.cjs','assets/missing.png','constructor','__proto__']) {
    assert.equal((await get(name)).status,404,name);
  }
  assert.equal((await handle(new Request('prisma://changeorder/app.mjs'))).status,404);
  assert.equal((await handle(new Request(HOME,{method:'POST',body:'example'}))).status,405);
  const head = await handle(new Request(HOME,{method:'HEAD'}));
  assert.equal(head.status,200);
  assert.equal(head.headers.get('content-length'),'10');
  assert.equal(await head.text(),'');
});

test('the real desktop icon is a pinned PNG route', async () => {
  const root = path.resolve(__dirname, '../../web');
  const key = 'assets/prisma-app-icon.png';
  const bytes = await readFile(path.join(root,key));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const response = await makeBundleHandler(root)(new Request(HOME+key));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/png');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
});

test('NSIS reads markers inside the expected program subdirectories, never the workspace', async () => {
  const source = await readFile(path.resolve(__dirname,'../installer/setup.nsi'),'utf8');
  const matches = source.split('\n').filter(line => /IfFileExists .*MARKER/.test(line));
  assert.equal(matches.length,10);
  for (const line of matches)
    assert.match(line,/\$INSTDIR\\(?:app|\.previous|\.staging)\\\$\{MARKER\}/);
  assert.match(source,/RequestExecutionLevel user/);
  assert.match(source,/Local\\PrismaBillableSetup/);
  assert(!source.includes('$APPDATA'));
  assert(!source.includes('ChangeOrder'));
  assert(!source.includes('FileWrite')); // The installer does not write application data.
});

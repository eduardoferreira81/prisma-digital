'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const nodePath = require('node:path');
const asar = require('@electron/asar');
const desktop = nodePath.resolve(__dirname,'..');
const staged = nodePath.resolve(process.argv[2] || nodePath.join(desktop,'out','win-unpacked'));
const {HOME,isAppUrl} = require('../protocol.cjs');
const expected = require('../package.json');
const archive = nodePath.join(staged,'resources','app.asar');
const app = JSON.parse(asar.extractFile(archive,'package.json'));
assert.equal(app.name,'prisma-billable-desktop');
assert.equal(app.version,expected.version);
assert.equal(HOME,'prisma-billable://app/');
assert(!isAppUrl('prisma://changeorder/'));
for (const filename of ['main.cjs','preload.cjs','protocol.cjs'])
  assert(asar.extractFile(archive,filename).equals(fs.readFileSync(nodePath.join(desktop,filename))),filename);
const { verifyAsarIntegrity } = require('../verify-asar-integrity.cjs');
verifyAsarIntegrity(staged,expected.build.productName).then(result=>{
  console.log('PASS: exact ASAR renderer bytes, Win32 embedded integrity resource and hardened fuses; header SHA-256: '+result.headerSHA256);
}).catch(error=>{console.error(error);process.exitCode=1;});

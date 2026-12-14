'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const nodePath = require('node:path');
const asar = require('@electron/asar');
const desktop = nodePath.resolve(__dirname,'..');
const staged = nodePath.resolve(process.argv[2] || nodePath.join(desktop,'out','win-unpacked'));
const {HOME,ASSETS,isAppUrl} = require('../protocol.cjs');
const expected = require('../package.json');
const archive = nodePath.join(staged,'resources','app.asar');
const app = JSON.parse(asar.extractFile(archive,'package.json'));
assert.equal(app.name,'prisma-billable-desktop');
assert.equal(app.version,expected.version);
assert.equal(HOME,'prisma-billable://app/');
assert(!isAppUrl('prisma://changeorder/'));
for (const filename of ['main.cjs','preload.cjs','protocol.cjs'])
  assert(asar.extractFile(archive,filename).equals(fs.readFileSync(nodePath.join(desktop,filename))),filename);
const web = nodePath.resolve(desktop,'../web');
const built = nodePath.join(staged,'resources','web');
let validated=0;
function scan(directory) {
  for (const entry of fs.readdirSync(directory,{withFileTypes:true})) {
    const candidate = nodePath.join(directory,entry.name);
    if (entry.isDirectory()) scan(candidate);
    else {
      const relative = nodePath.relative(built,candidate);
      assert(entry.isFile() && Object.hasOwn(ASSETS,relative.split(nodePath.sep).join('/')),relative);
      assert(fs.readFileSync(candidate).equals(fs.readFileSync(nodePath.join(web,relative))),relative);
      ++validated;
    }
  }
}
scan(built);
const exact = fs.readdirSync(web,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).length;
assert.equal(validated,exact);
console.log('PASS: packaged main/preload/protocol match source; exact web overlay ('+validated+' files); product '+app.version+'.');

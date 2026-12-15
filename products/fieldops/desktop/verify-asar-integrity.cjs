'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { FuseV1Options, getCurrentFuseWire } = require('@electron/fuses');
const { NtExecutable, NtExecutableResource } = require('resedit');
const { readAsarHeader } = require('app-builder-lib/out/asar/asar');

async function verifyAsarIntegrity(directory, productName) {
  const executable = path.join(directory, productName + '.exe');
  const archive = path.join(directory, 'resources', 'app.asar');
  const hash = createHash('sha256').update((await readAsarHeader(archive)).header).digest('hex');
  const pe = NtExecutable.from(fs.readFileSync(executable));
  const resources = NtExecutableResource.from(pe).entries.filter(({type,id}) =>
    type === 'INTEGRITY' && id === 'ELECTRONASAR');
  assert.equal(resources.length, 1, 'Expected exactly one Electron integrity resource');
  const manifest = JSON.parse(Buffer.from(resources[0].bin).toString('utf8'));
  const expected = [];
  for (const name of fs.readdirSync(path.join(directory, 'resources')).filter(n => n.endsWith('.asar')).sort()) {
    const {header} = await readAsarHeader(path.join(directory, 'resources', name));
    expected.push({file: path.win32.join('resources', name), alg: 'SHA256',
      value: createHash('sha256').update(header).digest('hex')});
  }
  assert.deepEqual(manifest, expected);
  const asar = await import('@electron/asar');
  const source = path.resolve(__dirname, 'build/web');
  const expectedWeb = fs.readdirSync(source, {recursive:true, withFileTypes:true})
    .filter(x => x.isFile()).map(x => path.relative(source, path.join(x.parentPath, x.name)).split(path.sep).join('/')).sort();
  assert(expectedWeb.includes('index.html'));
  assert.deepEqual(asar.listPackage(archive).map(x=>x.replace(/^[/\\]/,'').replaceAll('\\','/'))
    .filter(x=>x.startsWith('build/web/') && !asar.statFile(archive,path.normalize(x)).files).sort(),
    expectedWeb.map(x=>'build/web/'+x));
  for (const name of expectedWeb) {
    const entry = path.join('build','web',name);
    const stat = asar.statFile(archive,entry);
    const bytes = fs.readFileSync(path.join(source,name));
    assert(!stat.unpacked && stat.integrity?.algorithm === 'SHA256', entry);
    assert.equal(stat.integrity.hash, createHash('sha256').update(bytes).digest('hex'), entry);
    assert.deepEqual(asar.extractFile(archive,entry),bytes,entry);
  }
  assert(!fs.existsSync(path.join(directory, 'resources', 'web')), 'Web payload must not remain loose');
  const fuses = await getCurrentFuseWire(executable);
  for (const name of ['EnableEmbeddedAsarIntegrityValidation','OnlyLoadAppFromAsar'])
    assert.equal(fuses[FuseV1Options[name]], 49, name);
  for (const name of ['RunAsNode','EnableNodeOptionsEnvironmentVariable','EnableNodeCliInspectArguments','GrantFileProtocolExtraPrivileges'])
    assert.equal(fuses[FuseV1Options[name]], 48, name);
  return { headerSHA256: hash, fuses };
}
module.exports = { verifyAsarIntegrity };

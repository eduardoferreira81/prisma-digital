import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const git = (...args) => execFileSync('git', args, { cwd: new URL('../../', import.meta.url) });
const filesIn = (...paths) => git('ls-files', '-z', '--', ...paths).toString().split('\0').filter(Boolean);
const root = new URL('../../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('products/fieldops/desktop/validators.manifest.json', root)));
const fieldOps = ['desktop/validators.cjs', ...Object.keys(manifest.inputs)]
  .map(name => 'products/fieldops/' + name);
const backups = filesIn(':(glob)products/billable/tests/fixtures/*.pbak',
  ':(glob)products/fieldops/qa/fixtures/*.pfbak');

test('byte-exact desktop validator inputs, bundle and archive fixtures are not subject to Git EOL conversion', () => {
  assert.ok(backups.some(file => file.endsWith('/from-billable-010.pbak')));
  assert.ok(backups.some(file => file.endsWith('/fieldops-030-fictional.pfbak')));
  for (const file of [...fieldOps, ...backups]) {
    const attrs = git('check-attr', '-z', 'text', '--', file).toString().split('\0');
    assert.deepEqual(attrs.slice(0,3), [file, 'text', 'unset'], file);
    assert.deepEqual(readFileSync(new URL(file, root)), git('cat-file', 'blob', 'HEAD:' + file), file);
  }
});

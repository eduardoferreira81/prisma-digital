import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
// Deliberately import CJS storage first, then an ESM dependent of currency.
// This layout reproduced the 0.3.0 TDZ failure on Node 22.16.0.
import {WorkspaceStore,validateState} from '../desktop/storage.cjs';
import {seedDemo} from '../src/demo.mjs';
import {isWorkspaceCurrency as rendererCurrency} from '../src/domain/currency-030.mjs';
import {validateQuoteManifest as rendererQuotes} from '../src/domain/work.mjs';
const require=createRequire(import.meta.url);
const bundle=require('../desktop/validators.cjs');
test('CJS desktop and ESM renderer initialize independently and use matching canonical validators',()=>{
 assert.equal(typeof WorkspaceStore,'function');
 for(const x of ['USD','JPY','KWD','XXX','constructor',null])assert.equal(bundle.isWorkspaceCurrency(x),rendererCurrency(x));
 const snapshot=seedDemo(new Date('2026-12-12T17:00:00Z'));
 assert.equal(validateState(snapshot),snapshot);
 assert.equal(bundle.validateQuoteManifest(snapshot),rendererQuotes(snapshot));
 const bad={...snapshot,settings:{...snapshot.settings,currency:'XXX'}};
 assert.throws(()=>validateState(bad),/Invalid workspace settings/);
});
test('the generated bundle agrees byte-for-byte with committed input and output hashes',()=>{
 require('../scripts/verify-validators.cjs').verify();
});

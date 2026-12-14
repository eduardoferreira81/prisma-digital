'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),manifest=require('../desktop/validators.manifest.json');
const epoch=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
function verify(){
 if(manifest.version!=='0.27.3'||!Object.hasOwn(manifest.inputs,'desktop/validators.entry.mjs')||epoch('desktop/validators.cjs')!==manifest.output)
  throw Error('The desktop validation bundle is missing or changed. Regenerate it.');
 for(const [f,hash] of Object.entries(manifest.inputs))if(epoch(f)!==hash)throw Error('A validated domain input changed: '+f+'. Regenerate the desktop bundle.');
}
module.exports={verify};
if(require.main===module){verify();console.log('PASS: exact desktop-validator bundle and domain-source hashes.');}

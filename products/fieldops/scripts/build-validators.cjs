'use strict';
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),opts={cwd:root,encoding:'utf8'};
const version='0.27.3',bin=process.env.ESBUILD_BINARY||'esbuild';
if(execFileSync(bin,['--version'],opts).trim()!==version)throw Error('Use esbuild '+version+' to regenerate validators.');
const meta=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'fieldops-domain-')),'metadata.json');
const hash=f=>createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
try{
 execFileSync(bin,['desktop/validators.entry.mjs','--bundle','--platform=node','--format=cjs','--target=node22','--outfile=desktop/validators.cjs','--metafile='+meta,'--log-level=error'],opts);
 const inputs=Object.keys(JSON.parse(fs.readFileSync(meta,'utf8')).inputs).sort();
 const manifest={version,output:hash('desktop/validators.cjs'),inputs:Object.fromEntries(inputs.map(f=>[f,hash(f)]))};
 fs.writeFileSync(path.join(root,'desktop/validators.manifest.json'),JSON.stringify(manifest,null,2)+'\n');
}finally{fs.rmSync(path.dirname(meta),{force:true,recursive:true});}

'use strict';
// Read-only verification of setup payloads against their unpacked build outputs.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const [repo,seven,work,...products]=process.argv.slice(2);
if(!repo||!seven||!work||![repo,seven,work].every(p=>path.isAbsolute(p))) throw Error('Pass absolute repo, 7z and QA work paths.');
fs.mkdirSync(work,{recursive:true});
const names={fieldops:'Prisma-FieldOps-0.4.1-Setup-x64.exe',changeorder:'Prisma-ChangeOrder-1.1.1-Setup-x64.exe',billable:'Prisma-Billable-0.3.0-Setup-x64.exe'};
function hash(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
function files(dir,rel=''){
 const found=[];
 for(const ent of fs.readdirSync(path.join(dir,rel),{withFileTypes:true})){
  const next=path.join(rel,ent.name);
  if(ent.isDirectory())found.push(...files(dir,next));
  else if(ent.isFile())found.push(next);
  else throw Error('Unexpected file type: '+next);
 }
 return found;
}
const results=[];
if(products.some(p=>!Object.hasOwn(names,p)))throw Error('Unknown product.');
for(const [product,setup] of Object.entries(names)){
 if(products.length&&!products.includes(product))continue;
 const out=path.join(repo,'products',product,'desktop','out');
 const temp=fs.mkdtempSync(path.join(work,'payload-'+product+'-'));
 try{
  execFileSync(seven,['x',path.join(out,setup),'-y','-o'+temp],{stdio:'pipe',maxBuffer:10e6});
  const original=path.join(out,'win-unpacked'),extracted=path.join(temp,'.staging');
  const expected=files(original);
  for(const file of expected) if(hash(path.join(original,file))!==hash(path.join(extracted,file))) throw Error(product+' mismatch '+file);
  results.push({product,setupSha256:hash(path.join(out,setup)),verifiedFiles:expected.length,allUnpackedFilesMatch:true});
 }finally{
  if(path.dirname(fs.realpathSync(temp))!==fs.realpathSync(work))throw Error('Unsafe cleanup path');
  fs.rmSync(temp,{recursive:true,force:true});
 }
}
console.log(JSON.stringify(results,null,2));

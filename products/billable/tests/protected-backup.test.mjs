import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDecipheriv,createHash,pbkdf2Sync} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProtectedArchive,isProtectedBackup,parseProtectedArchive} from '../web/lib/backup-crypto.mjs';
import {parseArchive,readAttachment} from '../web/lib/storage.mjs';
import {emptyWorkspace} from '../web/lib/workspace.mjs';

const password='  Fixture senha açai 🔑  ';
const signature=Buffer.from('PRISMA-BILLABLE-PROTECTED-1\n');
const headerLength=signature.length+32;
const chunkLength=1024*1024;
const tagLength=16;
const privateReceipt='synthetic secret receipt bytes';
async function workspace(bytes=privateReceipt){
 const data=emptyWorkspace();
 data.clients.push({id:'test-client',name:'Confidential studio title'});
 data.projects.push({id:'test-project',clientId:'test-client',name:'Private project',pricing:'hourly'});
 data.expenses.push({id:'test-expense',projectId:'test-project',date:'2026-12-12',cents:1500,category:'Tools',
  description:'Private memo',reimbursable:false,attachment:await readAttachment(new File([bytes],'private-receipt.txt',{type:'text/plain'}))});
 return data;
}

test('Password-encrypted export protects content and retains original data and attachment bytes',async()=>{
 const data=await workspace();
 const first=await createProtectedArchive(data,password),next=await createProtectedArchive(data,password);
 assert.equal(await isProtectedBackup(first),true);
 const bytes=Buffer.from(await first.arrayBuffer()),later=Buffer.from(await next.arrayBuffer());
 assert.deepEqual(bytes.subarray(0,signature.length),signature);
 for(const word of ['private-receipt.txt','Confidential studio title','Private memo',privateReceipt,password,'prisma-billable-backup'])assert.equal(bytes.includes(word),false);
 assert.notDeepEqual(bytes.subarray(signature.length,signature.length+16),later.subarray(signature.length,signature.length+16));
 assert.notDeepEqual(bytes.subarray(signature.length+16,signature.length+24),later.subarray(signature.length+16,signature.length+24));
 const restored=await parseProtectedArchive(first,password);
 assert.equal(restored.expenses[0].attachment.id,data.expenses[0].attachment.id);
 assert.equal(await restored.expenses[0].attachment.data.text(),privateReceipt);
 assert.deepEqual(restored.clients,data.clients);
 await assert.rejects(parseProtectedArchive(first,password.trim()),{name:'BackupAuthenticationError'});
 await assert.rejects(parseProtectedArchive(first,''),{name:'BackupPasswordRequiredError'});
 await assert.rejects(createProtectedArchive(data,'short'),{name:'BackupPasswordLengthError'});
 await assert.rejects(createProtectedArchive(data,'🌍'.repeat(257)),{name:'BackupPasswordLengthError'});
 await assert.rejects(createProtectedArchive(data,password+'\uD800'),{name:'BackupPasswordLengthError'});
});

test('Wire format cross-check: independent Node/OpenSSL AES-256-GCM decoder reconstructs legacy archive',async()=>{
 const data=await workspace('x'.repeat(2*chunkLength));
 const bytes=Buffer.from(await (await createProtectedArchive(data,password)).arrayBuffer());
 const header=bytes.subarray(0,headerLength);
 const size=Number(header.readBigUInt64BE(signature.length+24));
 const key=pbkdf2Sync(password,header.subarray(signature.length,signature.length+16),600_000,32,'sha256');
 const pieces=[];
 let offset=headerLength;
 for(let i=0;i<Math.ceil(size/chunkLength);i++){
  const n=Math.min(chunkLength,size-i*chunkLength),iv=Buffer.alloc(12),seq=Buffer.alloc(4);
  header.copy(iv,0,signature.length+16,signature.length+24);
  iv.writeUInt32BE(i,8);seq.writeUInt32BE(i);
  const decipher=createDecipheriv('aes-256-gcm',key,iv,{authTagLength:tagLength});
  decipher.setAAD(Buffer.concat([header,seq]));
  decipher.setAuthTag(bytes.subarray(offset+n,offset+n+tagLength));
  pieces.push(decipher.update(bytes.subarray(offset,offset+n)),decipher.final());
  offset+=n+tagLength;
 }
 assert.equal(offset,bytes.length);
 const result=await parseArchive(new Blob(pieces));
 assert.equal(await result.expenses[0].attachment.data.text(),'x'.repeat(2*chunkLength));
});

test('Protected backups reject modified header, altered body/tag, reordered chunks, truncation and trailing data',async()=>{
 const first=await createProtectedArchive(await workspace('a'.repeat(2*chunkLength)),password);
 const bytes=Buffer.from(await first.arrayBuffer());
 for(const index of [signature.length,signature.length+16,headerLength,headerLength+chunkLength,bytes.length-1]){
  const bad=Buffer.from(bytes);bad[index]^=1;
  await assert.rejects(parseProtectedArchive(new Blob([bad]),password),{name:'BackupAuthenticationError'});
 }
 const invalidCount=Buffer.from(bytes);
 invalidCount.fill(255,signature.length+24,headerLength);
 await assert.rejects(parseProtectedArchive(new Blob([invalidCount]),password),{name:'BackupSizeError'});
 const unsupported=Buffer.from(bytes);unsupported[signature.length-2]=50;
 assert.equal(await isProtectedBackup(new Blob([unsupported])),true);
 await assert.rejects(parseProtectedArchive(new Blob([unsupported]),password),{name:'BackupFormatError'});
 const firstEnd=headerLength+chunkLength+tagLength;
 const secondEnd=firstEnd+chunkLength+tagLength;
 await assert.rejects(parseProtectedArchive(new Blob([
  bytes.subarray(0,headerLength),bytes.subarray(firstEnd,secondEnd),bytes.subarray(headerLength,firstEnd),bytes.subarray(secondEnd)
 ]),password),{name:'BackupAuthenticationError'});
 await assert.rejects(parseProtectedArchive(first.slice(0,first.size-1),password),{name:'BackupIntegrityError'});
 await assert.rejects(parseProtectedArchive(first.slice(0,signature.length+1),password),{name:'BackupIntegrityError'});
 await assert.rejects(parseProtectedArchive(new Blob([first,'trailing data']),password),{name:'BackupIntegrityError'});
});

test('Frozen 0.1.0 and 0.2.0 plaintext archive files restore and convert into protected backups',async()=>{
 for(const version of ['010','020']){
  const old=await readFile(new URL('./fixtures/from-billable-'+version+'.pbak',import.meta.url));
  if(version==='020')assert.equal(createHash('sha256').update(old).digest('hex'),
   'e7bce96c5f31cd8030abd93678875966f1021821ca92240561020454a3658e61');
  const original=new Blob([old]);
  assert.equal(await isProtectedBackup(original),false);
  const data=await parseArchive(original);
  if(version==='020'){
   assert.equal(data.expenses[0].cents,3000);
   assert.equal(await data.expenses[0].attachment.data.text(),'Synthetic receipt exported by 0.2.0');
  }
  const next=await parseProtectedArchive(await createProtectedArchive(data,password),password);
  assert.deepEqual(next.entries,data.entries);
  assert.deepEqual(next.settings,data.settings);
  assert.equal(await next.expenses[0].attachment.data.text(),await data.expenses[0].attachment.data.text());
 }
});

test('100,000 records plus 25 MiB of attachment payload round-trip under authentication',{timeout:30000},async t=>{
 const bytes='x'.repeat(5*chunkLength), data=await workspace(bytes), size=100_000, epoch=Date.UTC(2026,11,12);
 const receipt=data.expenses[0];
 for(let i=1;i<5;i++){
  data.expenses.push({...receipt,id:'expense-'+i,attachment:{...receipt.attachment,id:'receipt-'+i}});
 }
 data.entries=Array.from({length:size},(_,i)=>({
  id:'record-'+i,projectId:'test-project',date:new Date(epoch+i*2000).toISOString().slice(0,10),
  startMs:epoch+i*2000,endMs:epoch+i*2000+1000,durationMs:1000,roundedMs:1000,
  billable:true,rateCents:6000,costRateCents:4500,notes:'Synthetic protected-backup volume test'
 }));
 const start=performance.now();
 const file=await createProtectedArchive(data,password);
 const beforeRestore=performance.now();
 const restored=await parseProtectedArchive(file,password);
 const afterRestore=performance.now();
 assert.deepEqual(restored.entries,data.entries);
 assert.equal(restored.expenses.length,5);
 for(const e of restored.expenses)assert.equal(await e.attachment.data.text(),bytes);
 t.diagnostic(`Node ${process.version}, ${process.platform}/${process.arch}; ${file.size} bytes; encrypt/serialize ${(beforeRestore-start).toFixed(0)} ms; decrypt/validate ${(afterRestore-beforeRestore).toFixed(0)} ms; peak RSS ${process.resourceUsage().maxRSS} KiB.`);
});

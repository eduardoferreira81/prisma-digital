import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {WorkspaceStore,unpack} from '../desktop/storage.cjs';
import {seedDemo} from '../src/demo.mjs';
const seeded=()=>({...seedDemo(new Date('2026-12-12T17:00:00Z')),revision:1});
async function use(cb){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fieldops-migrate-'));
 try {await cb(dir);} finally {await fs.rm(dir,{recursive:true,force:true});}
}
test('0.2 protected portable archive opens in a separate 0.3 profile without changing old files or USD',()=>use(async dir=>{
 const next=new WorkspaceStore(path.join(dir,'target')), data=seeded();
 const archive=await fs.readFile(new URL('../qa/fixtures/fieldops-020-fictional.pfbak',import.meta.url));
 const p=await next.preview('live',archive,'previous version');
 assert.equal(p.summary.currency,'USD');assert.equal(p.summary.requiresCheckpoint,false);
 const done=await next.restore('live',p.token,0,{protect:true});
 assert.deepEqual(done.state,data);assert.equal(done.checkpointName,null);
 assert.deepEqual(await fs.readFile(new URL('../qa/fixtures/fieldops-020-fictional.pfbak',import.meta.url)),archive);
}));
test('protect replace checkpoints old bytes, rejects short passwords and can export authenticated archive',()=>use(async dir=>{
 const source=new WorkspaceStore(path.join(dir,'source'));const target=new WorkspaceStore(path.join(dir,'target'));
 const old=seeded(), incoming=structuredClone(old);
 old.settings.company='Target before migration';incoming.settings.company='From older workspace';
 await target.save('live',old,0);await source.save('live',incoming,0);
 const bytes=await source.backup('live','import');
 const p=await target.preview('live',bytes,'import');assert.equal(p.summary.requiresCheckpoint,true);
 await assert.rejects(target.restore('live',p.token,1,{protect:true,checkpointPassword:'short'}),/8 characters/);
 assert.deepEqual((await target.load('live')).state,old);assert.deepEqual(await target.recoveryCopies('live'),[]);
 const restored=await target.restore('live',p.token,1,{protect:true,checkpointPassword:' long secret '});
 assert.equal(restored.state.settings.company,'From older workspace');
 const [name]=await target.recoveryCopies('live');assert.equal(name,restored.checkpointName);
 const saved=await target.recoveryCopy('live',name);
 await assert.rejects(unpack(saved,'long secret'));
 assert.deepEqual((await unpack(saved,' long secret ')).state,old);
 await assert.rejects(target.recoveryCopy('live','../workspace.json'));
}));
test('interruption after validated safety copy does not publish replacement; retry remains possible',()=>use(async dir=>{
 let fail=false;
 const dest=new WorkspaceStore(path.join(dir,'target'),{writeStage:()=>{if(fail)throw Error('injected before publish');}});
 const old=seeded(), next=structuredClone(old);
 next.settings.company='Replacement';
 const source=new WorkspaceStore(path.join(dir,'source'));
 await dest.save('live',old,0);await source.save('live',next,0);
 const p=await dest.preview('live',await source.backup('live'));
 fail=true;
 await assert.rejects(dest.restore('live',p.token,1,{protect:true,checkpointPassword:'checkpoint'}),/injected/);
 assert.deepEqual((await dest.load('live')).state,old);
 assert.equal((await dest.recoveryCopies('live')).length,1);
 fail=false;
 assert.equal((await dest.restore('live',p.token,1,{protect:true,checkpointPassword:'checkpoint'})).state.settings.company,'Replacement');
}));
test('frozen 0.3 protected archive migrates a real attachment with byte-exact reconciliation',()=>use(async dir=>{
 const bytes=await fs.readFile(new URL('../qa/fixtures/fieldops-030-fictional.pfbak',import.meta.url));
 const dst=new WorkspaceStore(path.join(dir,'target')),preview=await dst.preview('live',bytes,'previous version');
 assert.equal(preview.summary.currency,'USD');assert.equal(preview.summary.attachments,1);
 const r=await dst.restore('live',preview.token,0,{protect:true});
 const snapshot=(await unpack(bytes,'previous version')).state;
 assert.deepEqual(r.state,snapshot);
 assert.equal((await dst.load('live')).state.attachments[0].bytes,snapshot.attachments[0].bytes);
 assert.deepEqual(await fs.readFile(new URL('../qa/fixtures/fieldops-030-fictional.pfbak',import.meta.url)),bytes);
}));

test('portable rollback restores the target safety copy after forward migration',()=>use(async dir=>{
 const old=await fs.readFile(new URL('../qa/fixtures/fieldops-030-fictional.pfbak',import.meta.url));
 const source=await fs.readFile(new URL('../qa/fixtures/fieldops-020-fictional.pfbak',import.meta.url));
 const target=new WorkspaceStore(path.join(dir,'isolated-qa-profile'));
 const first=await target.preview('live',old,'previous version');
 const before=await target.restore('live',first.token,0,{protect:true});
 const second=await target.preview('live',source,'previous version');
 const moved=await target.restore('live',second.token,before.state.revision,{protect:true,checkpointPassword:'fictional rollback first'});
 assert.equal(moved.state.attachments.length,0);
 const archive=await target.recoveryCopy('live',moved.checkpointName);
 const undo=await target.preview('live',archive,'fictional rollback first');
 const restored=await target.restore('live',undo.token,moved.state.revision,{protect:true,checkpointPassword:'fictional rollback second'});
 const {revision,...expected}=before.state,{revision:actualRevision,...actual}=restored.state;
 assert.ok(actualRevision>revision);
 assert.deepEqual(actual,expected);
 assert.equal((await target.recoveryCopies('live')).length,2);
}));

test('authentic 0.4.0-generated backup restores and persists in a disposable candidate profile',()=>use(async dir=>{
 const fixture=new URL('../qa/fixtures/fieldops-040-fictional.pfbak',import.meta.url);
 const bytes=await fs.readFile(fixture);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'b040ebc196fc23df3eb377884343697deb961160d89df8ddf4cc7184a809921c');
 const legacy=(await unpack(bytes,'previous version')).state;
 assert.match(legacy.settings.company,/Fictional demo/);
 for(const kind of ['customers','jobs','estimates','catalog','movements','receipts'])assert.ok(legacy[kind].length,kind);
 const profile=path.join(dir,'candidate');
 const store=new WorkspaceStore(profile);
 const p=await store.preview('live',bytes,'previous version');
 assert.equal(p.summary.currency,'USD');
 await store.restore('live',p.token,0,{protect:true});
 const reopened=(await new WorkspaceStore(profile).load('live')).state;
 assert.deepEqual(reopened,legacy);
 assert.deepEqual(await fs.readFile(fixture),bytes);
}));

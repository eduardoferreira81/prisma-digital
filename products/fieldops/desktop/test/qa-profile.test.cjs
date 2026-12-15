'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const test=require('node:test');
const {QA_PROFILE,createQaProfile}=require('../qa-profile.cjs');
const {WorkspaceStore}=require('../storage.cjs');

function sandbox(t) {
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fieldops-qa-profile-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
test('new QA profile cleanup cannot remove old workspace stages or installer stages',async t=>{
 const dir=sandbox(t);
 const old=path.join(dir,'Prisma FieldOps 0.4.1 QA','workspaces','live');
 const installer=path.join(dir,'Programs','Prisma FieldOps 0.4.1 QA','.staging');
 const stage='.workspace.json.stage-11111111-1111-4111-8111-111111111111';
 for(const place of [old,installer]){
  fs.mkdirSync(place,{recursive:true});fs.writeFileSync(path.join(place,stage),'synthetic sentinel');
 }
 const profile=createQaProfile(dir);
 assert.deepEqual(createQaProfile(dir),profile);
 assert.notEqual(profile.root,path.dirname(path.dirname(old)));
 assert.equal(path.dirname(profile.session),profile.root);
 const fresh=path.join(profile.workspaces,'live',stage);
 fs.writeFileSync(fresh,'synthetic cleanup input');
 await new WorkspaceStore(profile.workspaces).purgeStages();
 assert.equal(fs.existsSync(fresh),false);
 for(const place of [old,installer]) assert.equal(fs.readFileSync(path.join(place,stage),'utf8'),'synthetic sentinel');
});
test('refuses a profile alias or a workspace alias before opening storage',t=>{
 const dir=sandbox(t);
 const destination=path.join(dir,'unrelated');
 fs.mkdirSync(destination);
 const profilePath=path.join(dir,QA_PROFILE);
 fs.symlinkSync(destination,profilePath,'junction');
 assert.throws(()=>createQaProfile(dir),/ordinary directories/);
 fs.unlinkSync(profilePath);
 const profile=createQaProfile(dir);
 const live=path.join(profile.workspaces,'live');
 fs.rmdirSync(live);
 fs.symlinkSync(destination,live,'junction');
 assert.throws(()=>createQaProfile(dir),/ordinary directories/);
});

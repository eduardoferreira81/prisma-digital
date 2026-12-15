'use strict';
const fs=require('node:fs');
const path=require('node:path');

const QA_PROFILE='Prisma FieldOps 0.4.1 QA - First Release Validation';
function isolatedDirectory(parent,name) {
 const child=path.join(parent,name);
 try { fs.mkdirSync(child,{mode:0o700}); } catch(error) { if(error.code!=='EEXIST') throw error; }
 if(!fs.lstatSync(child).isDirectory() || path.relative(child,fs.realpathSync(child))!=='')
  throw new Error('FieldOps QA profile must use ordinary directories, not aliases.');
 return child;
}
function createQaProfile(appData) {
 const root=isolatedDirectory(fs.realpathSync(appData),QA_PROFILE);
 const session=isolatedDirectory(root,'session');
 const workspaces=isolatedDirectory(root,'workspaces');
 for (const mode of ['live','demo']) isolatedDirectory(workspaces,mode);
 return {root,session,workspaces};
}
module.exports={QA_PROFILE,createQaProfile};

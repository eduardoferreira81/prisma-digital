'use strict';
// Read-only inventory of versions in the fetched origin refs. Fetch separately.
const {execFileSync}=require('node:child_process');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
const refs=git('for-each-ref','refs/remotes/origin','--format=%(objectname) %(refname:short)').split(/\r?\n/).filter(Boolean);
const records=refs.map(line=>{
 const [commit,ref]=line.split(' '),apps={};
 for(const product of ['fieldops','changeorder','billable']){
  try{apps[product]=JSON.parse(git('show',commit+':products/'+product+'/desktop/package.json')).version;}catch{apps[product]=null;}
 }
 function releases(dir){try{return git('ls-tree','--name-only',commit+':'+dir).split(/\r?\n/).filter(x=>/^\d+\.\d+(?:\.\d+)?(?:-rc\.\d+)?$/.test(x));}catch{return [];}}
 return {ref,commit,apps,handbook:releases('products/profit-handbook/releases'),maker:releases('products/maker-profit-kit/releases')};
});
process.stdout.write(JSON.stringify({scope:'Fetched origin refs; refs can include aliases',records},null,2)+'\n');

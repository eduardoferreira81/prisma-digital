'use strict';
// Read-only package inspection. Config paths stay outside the repository.
// PRISMA_ASAR_MODULE points to the locally installed @electron/asar module.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const asar=require(process.env.PRISMA_ASAR_MODULE||'@electron/asar');
if(!process.argv[2])throw Error('Pass a QA configuration JSON path.');
const config=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
const manifest=JSON.parse(fs.readFileSync(config.manifest,'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const fileHash=p=>hash(fs.readFileSync(p));
const patterns={privateKey:/-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/,
 githubToken:/\bgh[pousr]_[A-Za-z0-9]{36,255}\b/,awsAccessKey:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
 jwt:/\beyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{16,}\b/};
const results=[];
for(const item of config.products){
 const expected=manifest.records.find(r=>r.product===item.product);if(!expected)throw Error('Unknown product');
 const resources=path.join(item.unpacked,'resources'),bundle=path.join(resources,'app.asar');
 if(fileHash(bundle)!==expected.asarSha256.toLowerCase())throw Error(item.product+' ASAR mismatch');
 const notices=[['LICENSE.electron.txt',path.join(item.runtime,'LICENSE'),path.join(item.unpacked,'LICENSE.electron.txt')],
  ['LICENSES.chromium.html',path.join(item.runtime,'LICENSES.chromium.html'),path.join(item.unpacked,'LICENSES.chromium.html')],
  ['LICENSE-NSIS.txt',path.join(item.desktop,'installer','LICENSE-NSIS.txt'),path.join(resources,'LICENSE-NSIS.txt')],
  ['THIRD-PARTY-NOTICES.txt',path.join(item.desktop,'THIRD-PARTY-NOTICES.txt'),path.join(resources,'THIRD-PARTY-NOTICES.txt')],
  ['default_app.asar',path.join(item.runtime,'resources','default_app.asar'),path.join(resources,'default_app.asar')]];
 const licenseChecks=notices.map(([name,source,packaged])=>({name,sourceSha256:fileHash(source),packagedSha256:fileHash(packaged),match:fileHash(source)===fileHash(packaged)}));
 const findings=[],hosts=new Set();let scanned=0,files=0;
 for(const raw of asar.listPackage(bundle)){
  const name=raw.replace(/^[\\/]+/,'').replaceAll('\\','/');
  const nativeName=name.split('/').join(path.sep);
  const stat=asar.statFile(bundle,nativeName);if(stat.files)continue;files++;
  if(/(?:^|\/)(?:\.env(?:\..*)?|id_rsa|id_ed25519|[^/]+\.(?:pem|p12|pfx|key))$/i.test(name))findings.push({file:name,type:'sensitive-file-name'});
  if(!/\.(?:cjs|mjs|js|html|css|json|svg|txt|webmanifest)$/i.test(name)||stat.size>5*1024*1024)continue;
  const text=asar.extractFile(bundle,nativeName).toString('utf8');scanned++;
  for(const [type,re] of Object.entries(patterns))if(re.test(text))findings.push({file:name,type});
  for(const m of text.matchAll(/https?:\/\/([a-z0-9.-]+)(?::\d+)?/gi))hosts.add(m[1].toLowerCase());
 }
 results.push({product:item.product,asarSha256:expected.asarSha256,files,scannedTextFiles:scanned,licenseChecks,
  secretPatternFindings:findings,referencedHttpHosts:[...hosts].sort()});
}
process.stdout.write(JSON.stringify({scope:'Static ASAR patterns and packaged notice integrity; not a legal or exhaustive security audit',results},null,2)+'\n');
if(results.some(r=>r.secretPatternFindings.length||r.licenseChecks.some(c=>!c.match)))process.exitCode=1;

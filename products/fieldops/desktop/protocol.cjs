'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const HOME='prisma-fieldops://app/';
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'};
const policy="default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; object-src 'none'; connect-src 'none'; worker-src 'none'; child-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'";
const headers={'Content-Security-Policy':policy,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'};
function appURL(input) {
 try { const u=new URL(input); return u.protocol==='prisma-fieldops:'&&u.host==='app'&&!u.username&&!u.password&&!u.search ? u:null; }
 catch { return null; }
}
function isAppDocument(input) { const u=appURL(input); return !!u && ['/', '/index.html'].includes(u.pathname); }
async function bundle(root) {
 const map=new Map([['/index.html',path.join(root,'index.html')]]);
 async function walk(base) {
  for(const ent of await fs.readdir(base,{withFileTypes:true})) {
   if(!/^[\w.-]+$/.test(ent.name) || ent.name.startsWith('.')) throw new Error('Invalid packaged resource name.');
   const file=path.join(base,ent.name);
   if(ent.isDirectory()) await walk(file);
   else if(ent.isFile() && Object.hasOwn(MIME,path.extname(ent.name)) && path.extname(ent.name)!=='.html') map.set('/'+path.relative(root,file).split(path.sep).join('/'),file);
   else throw new Error('Unsupported packaged resource.');
  }
 }
 for(const folder of ['assets','src']) await walk(path.join(root,folder));
 return async request=>{
   const u=appURL(request.url);
   const file=u && map.get(u.pathname==='/' ? '/index.html':u.pathname);
   if(!file) return new Response('Not found',{status:404,headers});
   if(!['GET','HEAD'].includes(request.method)) return new Response('Not allowed',{status:405,headers});
   try {
    const data=await fs.readFile(file);
    return new Response(request.method==='HEAD'?null:data,{headers:{...headers,'Content-Type':MIME[path.extname(file)],'Content-Length':String(data.length)}});
   } catch { return new Response('Application resource unavailable',{status:500,headers}); }
 };
}
module.exports={appURL,bundle,HOME,isAppDocument};

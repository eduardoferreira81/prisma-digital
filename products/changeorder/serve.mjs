import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
const host='127.0.0.1', port=48731, address=`http://${host}:${port}`;
const files=new Set([
 'index.html','theme.css','theme-preference.js','directory.css','orders.css','report.css','app.mjs','manifest.webmanifest','sw.js',
 'assets/prisma-digital.png','assets/icon-192.png','assets/icon-512.png',
 'lib/domain.mjs','lib/storage.mjs','lib/orders.mjs','lib/directory.mjs','lib/reports.mjs'
]);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=createServer(async(req,res)=>{
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
 try {
  if(req.headers.host!==`${host}:${port}`){res.writeHead(421,headers);return res.end('Use the loopback address printed in the terminal.');}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{...headers,Allow:'GET, HEAD'});return res.end();}
  const url=new URL(req.url,address),path=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(!files.has(path)){res.writeHead(404,headers);return res.end('Not found');}
  const content=await readFile(fileURLToPath(new URL('web/'+path,import.meta.url)));
  res.writeHead(200,{...headers,'Content-Type':mime[extname(path)],'Content-Length':content.length,'X-Frame-Options':'DENY'});
  res.end(req.method==='HEAD'?undefined:content);
 }catch{res.writeHead(500,headers);res.end('The local app bundle could not be read. Re-extract all files.');}
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?`Port ${port} is already in use. Check whether ChangeOrder is already running; do not change ports while using existing data.`:error.message);process.exitCode=1;});
server.listen(port,host,()=>console.log(`Prisma ChangeOrder: ${address}/\nOpen this address in a regular browser profile. Keep this terminal open while using the local launcher. Ctrl+C stops it.`));

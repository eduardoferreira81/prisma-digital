import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const host='127.0.0.1',port=48732;
const files=new Set(['index.html','theme.js','style.css','excellence.css','calendar.css','print.css','lib/periods.mjs','lib/analytics.mjs','lib/calendar.mjs','lib/demo.mjs','app.mjs','assets/prisma-digital.png','lib/workspace.mjs','lib/finance.mjs','lib/storage.mjs','lib/backup-crypto.mjs','lib/time.mjs','lib/imports.mjs','lib/import-clockify.mjs']);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.png':'image/png'};
const server=createServer(async(req,res)=>{
 if(!['HEAD','GET'].includes(req.method)||req.headers.host!==host+':'+port){res.writeHead(405);res.end();return;}
 const u=new URL(req.url,'http://'+host+':'+port),key=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(!files.has(key)){res.writeHead(404);res.end();return;}
 try{const b=await readFile(new URL('web/'+key,import.meta.url));res.writeHead(200,{'Content-Type':types[extname(key)],'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(req.method==='HEAD'?null:b);}
 catch{res.writeHead(500);res.end('Unable to open the local bundle.');}
});
server.listen(port,host,()=>console.log('Prisma Billable: http://'+host+':'+port+'/'));

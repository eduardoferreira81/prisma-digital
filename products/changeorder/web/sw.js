/* Release: increment APP_VERSION with every change to the offline bundle. */
const APP_VERSION='1.1.1-theme-qa.1';
const CACHE_PREFIX='prisma-changeorder:';
const CACHE=CACHE_PREFIX+APP_VERSION;
const FILES=['./','index.html','theme.css','theme-preference.js','directory.css','orders.css','report.css','app.mjs','manifest.webmanifest','assets/prisma-digital.png','assets/icon-192.png','assets/icon-512.png','lib/domain.mjs','lib/storage.mjs','lib/orders.mjs','lib/directory.mjs','lib/reports.mjs'];
const approved=new Set(FILES.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(FILES.map(x=>new Request(new URL(x,self.registration.scope),{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith(CACHE_PREFIX) && key!==CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==location.origin || !url.href.startsWith(self.registration.scope))return;
  if(approved.has(url.href)||event.request.mode==='navigate') {
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const hit=await cache.match(approved.has(url.href)?event.request:new URL('./',self.registration.scope));
      return hit??fetch(event.request);
    })());
  }
});

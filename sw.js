'use strict';
const base=self.registration.scope;
const prefix='trender:'+base+':';
const cacheName=prefix+'dual-1';
const url=name=>new URL(name,base).href;
const required=['index.html','training-v3.html','training-v3.webmanifest','icon-v3.png'];
const optional=['manifest.webmanifest','icon.png'];
const paths=new Set([...required,...optional].map(url));
const alias=new Map([['','index.html'],['index_v3.html','training-v3.html']].map(([a,b])=>[url(a),url(b)]));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(cacheName);
 await store.addAll(required.map(n=>new Request(url(n),{cache:'reload'})));
 await Promise.allSettled(optional.map(n=>store.add(new Request(url(n),{cache:'reload'}))));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||req.headers.has('range'))return;
 const font=['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname);
 if(!font){u.search='';u.hash=''}
 const key=alias.get(u.href)||u.href;
 if(!paths.has(key)&&!font)return;
 const cache=caches.open(cacheName);
 const cached=cache.then(c=>c.match(key)).catch(()=>null);
 // Cache only successful responses. Keep the network refresh alive on slow connections.
 const request=async()=>{
   if(font){const hit=await cached;if(hit)return {r:hit}}
   const r=await fetch(key,{cache:'no-cache',credentials:font?'omit':'same-origin'});
   if(!r.ok||r.redirected)throw Error('offline');
   const copy=r.clone();
   return {r,write:cache.then(c=>c.put(key,copy)).catch(()=>{} )};
 };
 const net=request();
 event.waitUntil(net.then(x=>x.write).catch(()=>{}));
 const offline=async()=>await cached||new Response('Нет сети. Открой трекер при подключении к интернету.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
 event.respondWith(Promise.race([net.then(x=>x.r).catch(offline),new Promise(resolve=>setTimeout(async()=>{const hit=await cached;if(hit)resolve(hit)},2500))]));
});

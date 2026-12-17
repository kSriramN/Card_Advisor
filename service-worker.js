const CACHE='cardwise-manager-v31';
const files=['./','./index.html','./manifest.webmanifest','./icon.svg','./pay.js?v=31','./pay.css?v=31','./jsQR.js','./offers.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cardwise-manager-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   try{
     const res=await fetch(e.request,{cache:'no-cache'});
     if(res.ok&&!url.search)await cache.put(e.request,res.clone());
     if(res.ok)return res;
     return await cache.match(e.request)||res;
   }catch{
     return await cache.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await cache.match('./index.html'):Response.error());
   }
 })());
});

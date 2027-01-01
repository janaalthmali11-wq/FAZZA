const cacheName='fazza-figma-v28';
const versioned=['main.js','sharing.js','peer.js','cloud.js','firestore.js','style.css','figma.css','figma-ui.js','flow-ui.js','figma-frames.js','ux-metrics.js'].map(p=>p+'?v=28');
const assets=['./','index.html',...versioned,'manifest.webmanifest',...['charger.png','calculator.png','umbrella.png','welcome.png','icon192.png','icon512.png',...[400,600,700].map(n=>'inter-latin-'+n+'-normal.woff2')].map(p=>'assets/'+p)];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName);
 await c.addAll(assets.map(p=>new Request(new URL(p,self.location.href),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('fazza-')&&k!==cacheName).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.endsWith('cloud-config.json'))return;
 e.respondWith((async()=>{
  try{return await fetch(e.request,{cache:'no-store'})}
  catch{
   const saved=await caches.match(e.request);
   if(saved)return saved;
   if(/\/(dashboard|evaluation)(\.html)?$/.test(u.pathname))return Response.error();
   if(e.request.mode==='navigate'){const home=await caches.match(new URL('./',self.location.href));if(home)return home;}
   return Response.error();
  }
 })());
});

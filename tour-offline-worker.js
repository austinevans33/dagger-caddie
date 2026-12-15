const cacheName='dcc-tour-capture-v1';
const runtime='app/61f9e9de0a/';
const shells=['tour.html','shared-tour.html'];
const modules=[
 'signature-tour.js','signature-shared-tour.js','tour-career.js','tour-universe.js',
 'simulator-handicap.js','simulator-ratings.js','florida-course-factory.js','tour-career-recovery.js',
 'tour-roster.js','signature-system.js','signature-system.css','signature-tour.css',
 'tour-scorecard-import.js','tour-trackman-layout.js','firebase-config.js','shared-tour-capture.js'
];
const assets=new Set([...shells,...modules.map(file=>runtime+file)]);
const base=new URL(self.registration.scope);
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...assets].map(file=>new URL(file,base).href))));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('dcc-tour-capture-')&&key!==cacheName).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const {request}=event;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
 const file=url.pathname.slice(base.pathname.length);
 if(!assets.has(file))return;
 event.respondWith((async()=>{
  try{
   const response=await fetch(request);
   if(response.ok){
    const cache=await caches.open(cacheName);
    await cache.put(url.origin+url.pathname,response.clone()).catch(()=>{});
   }
   return response;
  }catch(error){
   const saved=await caches.match(url.origin+url.pathname);
   if(saved)return saved;
   throw error;
  }
 })());
});

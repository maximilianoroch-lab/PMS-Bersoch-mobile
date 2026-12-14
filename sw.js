const CACHE='pms-bersoch-shell-20261214-v2';
const ASSETS=['./manifest.webmanifest','./icon-192.png','./icon-512.png','./audio-summary.png','./ai-advisor.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(a=>new Request(a,{cache:'reload'})))));});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==CACHE&&k.startsWith('pms-bersoch'))await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/.netlify/'))return;
 if(e.request.mode==='navigate'||u.pathname.endsWith('/index.html')||u.pathname.endsWith('/privacy-client.js')){e.respondWith(fetch(e.request,{cache:'no-store'}));return;}
 if(ASSETS.some(a=>u.pathname.endsWith(a.slice(1))))e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});

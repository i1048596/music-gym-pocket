const cacheName='music-gym-9'
const assets=['./','./index.html','./studio.css','./studio.js','./sounds.js','./trainer.js','./create.js','./extras.js','./jam.js','./icon.png','./small.png','./app.webmanifest','./CREDITS.txt','./piano.mp3','./electric.mp3','./guitar-acoustic.mp3','./bass-electric.mp3','./violin.mp3','./flute.mp3','./grand.mp3','./ep2.mp3','./nylon.mp3']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('music-gym-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(cacheName).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))
})

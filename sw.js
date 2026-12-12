// Neko Nine service worker.
// Pages and scripts: network first so updates arrive, but if the network hasn't answered within
// NET_WAIT the cached copy is used (a weak signal no longer holds up the start), and the network
// answer still refreshes the cache for next time. Offline: cache. Old caches go on activate.
// The recorded song (4.5MB) is not downloaded on install: it is cached once the first night is
// cleared (the page asks for it), since only the second lap's ending and the title after it use it.
const CACHE='neko-nine-v10';
const CORE=['./','./index.html','./manifest.webmanifest','./js/loop.js','./js/sprites.js','./js/audio.js','./js/title.js','./js/engine.js','./js/stages.js','./js/render.js','./js/main.js','./icons/favicon-32.png','./icons/icon-192.png'];
const THEME='./audio/theme.mp3';
const NET_WAIT=3000;
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
self.addEventListener('message',e=>{
  if(e.data==='warm-theme') e.waitUntil(caches.open(CACHE).then(c=>c.match(THEME).then(r=>r||c.add(THEME))).catch(()=>{}));
});
function put(req,res){ const cp=res.clone(); return caches.open(CACHE).then(c=>c.put(req,cp)).catch(()=>{}); }
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const url=new URL(req.url);
  // web fonts never change at a given URL: cache first, so the title keeps its fonts offline
  if(FONT_HOSTS.includes(url.hostname)){
    e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{ if(r&&(r.ok||r.type==='opaque')) e.waitUntil(put(req,r)); return r; })));
    return;
  }
  if(url.origin!==location.origin) return;
  const fromCache=()=>caches.match(req).then(r=>r||(req.mode==='navigate'?caches.match('./index.html'):undefined));
  const net=fetch(req).then(r=>{ if(r&&r.status===200) e.waitUntil(put(req,r)); return r; });
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(new Promise(resolve=>{
    let done=false;
    const finish=r=>{ if(!done){ done=true; resolve(r); } };
    // slow network: answer from the cache if it has this file, otherwise keep waiting
    const timer=setTimeout(()=>caches.match(req).then(r=>{ if(r) finish(r); }),NET_WAIT);
    net.then(r=>{ clearTimeout(timer); finish(r); },
      ()=>{ clearTimeout(timer); fromCache().then(r=>finish(r||Response.error())); });
  }));
});

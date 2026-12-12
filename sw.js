// Neko Nine service worker.
// Pages and scripts: network first so updates arrive, but if the network hasn't answered within
// NET_WAIT the cached copy is used (a weak signal no longer holds up the start), and the network
// answer still refreshes the cache for next time. Offline: cache. Old caches go on activate.
// The recorded song (4.5MB) is not downloaded on install: it is cached once the first night is
// cleared (the page asks for it), since only the second lap's ending and the title after it use it.
// The same file also runs as the preview build's worker (the site's /preview/ folder). Each keeps
// caches under its own prefix and clears only its own old ones, and the published worker leaves
// everything under /preview/ to the network and the preview's own worker.
const BASE=new URL('./',location).pathname;
const PREVIEW=/\/preview\/$/.test(BASE);
const PREFIX=PREVIEW?'neko-nine-preview-':'neko-nine-v';
const CACHE=PREFIX+'27';
const CORE=['./','./index.html','./manifest.webmanifest','./js/loop.js','./js/sprites.js','./js/audio.js','./js/title.js','./js/engine.js','./js/stages.js','./js/render.js','./js/main.js','./icons/favicon-32.png','./icons/icon-192.png'];
const THEME='./audio/theme.mp3';
const NET_WAIT=3000;
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
self.addEventListener('message',e=>{
  if(e.data==='warm-theme') e.waitUntil(caches.open(CACHE).then(c=>c.match(THEME).then(r=>r||c.add(THEME))).catch(()=>{}));
});
// iPhone Safari asks for <audio> files in pieces (a Range header) and will not play a whole-file
// answer to that. A cached file (always stored whole) is cut to the asked range here.
async function ranged(req,res){
  const h=req.headers.get('range');
  if(!h||!res||res.status!==200) return res;
  const m=/^bytes=(\d*)-(\d*)$/.exec(h.trim());
  if(!m||(m[1]===''&&m[2]==='')) return res;
  const buf=await res.arrayBuffer(), size=buf.byteLength;
  let start, end;
  if(m[1]===''){ start=Math.max(0,size-(+m[2])); end=size-1; }
  else { start=+m[1]; end=m[2]===''?size-1:Math.min(+m[2],size-1); }
  if(start>=size||start>end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(buf.slice(start,end+1),{status:206,headers:{
    'Content-Type':res.headers.get('Content-Type')||'application/octet-stream',
    'Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
}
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
  if(url.pathname.startsWith(BASE+'preview/')) return;
  // the song never changes under the same cache version: once cached, play it from there
  // (no 3s wait on a weak signal, no second download), cut to the range iPhone asks for
  if(url.pathname.endsWith('/audio/theme.mp3')){
    e.respondWith(caches.match(THEME).then(hit=>hit?ranged(req,hit):fetch(req)));
    return;
  }
  const fromCache=()=>caches.match(req).then(r=>r?ranged(req,r):(req.mode==='navigate'?caches.match('./index.html'):undefined));
  const net=fetch(req).then(r=>{ if(r&&r.status===200) e.waitUntil(put(req,r)); return r; });
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(new Promise(resolve=>{
    let done=false;
    const finish=r=>{ if(!done){ done=true; resolve(r); } };
    // slow network: answer from the cache if it has this file, otherwise keep waiting
    const timer=setTimeout(()=>caches.match(req).then(r=>r&&ranged(req,r)).then(r=>{ if(r) finish(r); }),NET_WAIT);
    net.then(r=>{ clearTimeout(timer); finish(r); },
      ()=>{ clearTimeout(timer); fromCache().then(r=>finish(r||Response.error())); });
  }));
});

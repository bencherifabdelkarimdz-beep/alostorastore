const V='alo-v17';
const SHELL=['./','index.html','app.css','app.js','core.js','firebase-config.js','manifest.webmanifest','logo-h.png','globe.js','globe.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL).catch(()=>{})));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  if(/googleapis\.com|firebaseio|firestore|identitytoolkit|securetoken/.test(u.host)&&!/fonts/.test(u.host))return;
  const ok=u.origin===location.origin||/jsdelivr|fonts\.(googleapis|gstatic)|gstatic\.com/.test(u.host);
  if(!ok)return;
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(e.request);const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r;}).catch(()=>hit);return hit||net;}));
});

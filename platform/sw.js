const V='alo-v21';
const SHELL=['./','index.html','app.css','app.js','core.js','curriculum.js','theme.css','offline.js','firebase-config.js','manifest.webmanifest','logo-h.png','globe.js','globe.css','icon-192.png'];
const FB='https://www.gstatic.com/firebasejs/10.14.1/',KX='https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
const LIBS=[FB+'firebase-app.js',FB+'firebase-auth.js',FB+'firebase-firestore.js',KX+'katex.min.js',KX+'contrib/auto-render.min.js','https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap'];
// كل ملف وحده: تعثر ملف واحد لا يمنع حفظ البقية. وreload كي لا تختلط نسختان من ملفات المنصة
async function fill(c){
  const put=(u,o)=>fetch(u,o).then(r=>r.ok&&c.put(u,r)).catch(()=>{});
  const kx=fetch(KX+'katex.min.css').then(async r=>{if(!r.ok)return;const t=await r.clone().text();await c.put(KX+'katex.min.css',r);await Promise.all([...new Set(t.match(/fonts\/[\w-]+\.woff2/g)||[])].map(f=>put(KX+f)));}).catch(()=>{});
  await Promise.all([...SHELL.map(u=>put(u,{cache:'reload'})),...LIBS.map(u=>put(u)),kx]);
}
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(fill));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  if(/googleapis\.com|firebaseio|firestore|identitytoolkit|securetoken/.test(u.host)&&!/fonts/.test(u.host))return;
  const own=u.origin===location.origin;
  const ok=own||/jsdelivr|fonts\.(googleapis|gstatic)|gstatic\.com/.test(u.host);
  if(!ok)return;
  // الملفات الخارجية تُطلب بوضع cors دائما، وإلا وصلت معتمة ولم تُحفظ للعمل دون إنترنت
  const req=own?e.request:new Request(e.request.url,{mode:'cors',credentials:'omit'});
  const nav=e.request.mode==='navigate';
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(e.request.url,{ignoreSearch:nav});const net=fetch(req).then(r=>{if(r.ok&&r.status===200)c.put(e.request.url,r.clone());return r;}).catch(()=>hit||Response.error());return hit||net;}));
});

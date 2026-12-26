const V='alo-v24',L='alo-lib-1';
const SHELL=['./','index.html','app.css','app.js','core.js','curriculum.js','theme.css','install.js','install.css','offline.js','firebase-config.js','manifest.webmanifest','logo-h.png','globe.js','globe.css','icon-192.png'];
// المكتبات والخطوط لا تتغير: تُحفظ مرة واحدة ولا يعاد تحميلها مع كل تحديث. عند ترقية مكتبة ارفع رقم L
const LIBS=['firebase/firebase-app.js','firebase/firebase-auth.js','firebase/firebase-firestore.js','katex/katex.min.js','katex/katex.min.css','katex/contrib/auto-render.min.js','cairo/cairo.css',
  ...['arabic','latin'].flatMap(s=>[400,600,800].map(w=>`cairo/cairo-${s}-${w}-normal.woff2`)),
  ...['AMS-Regular','Caligraphic-Regular','Main-Bold','Main-Italic','Main-Regular','Math-Italic','Size1-Regular','Size2-Regular','Size3-Regular','Size4-Regular'].map(f=>`katex/fonts/KaTeX_${f}.woff2`)].map(u=>'vendor/'+u);
const isLib=u=>u.origin===location.origin&&u.pathname.includes('/platform/vendor/');
// كل ملف وحده: تعثر ملف واحد لا يمنع حفظ البقية. وreload كي لا تختلط نسختان من ملفات المنصة
const put=(c,u,o)=>fetch(u,o).then(r=>r.ok&&c.put(u,r)).catch(()=>{});
self.addEventListener('install',e=>{
  e.waitUntil(Promise.all([
    caches.open(V).then(c=>Promise.all(SHELL.map(u=>put(c,u,{cache:'reload'})))),
    caches.open(L).then(c=>Promise.all(LIBS.map(async u=>(await c.match(u))||put(c,u))))]));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('alo-')&&x!==V&&x!==L).map(x=>caches.delete(x))).then(d=>d.length)).then(async n=>{await self.clients.claim();if(!n)return;
  // تحديث وصل: صفحات التصفح تُفتح بالنسخة الجديدة فورا بدل انتظار فتح المنصة مرتين. لا نمس لوحة المشرف ولا موضوعا أو واجبا مفتوحا
  for(const c of await self.clients.matchAll({type:'window'})){const u=new URL(c.url);if(/\/platform\/(index\.html)?$/.test(u.pathname)&&/^(#\/(mine|all|unit\/.*)?)?$/.test(u.hash))c.navigate(c.url).catch(()=>{});}}));});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  if(isLib(u)){e.respondWith(caches.open(L).then(async c=>(await c.match(u.href))||fetch(e.request).then(r=>{if(r.status===200)c.put(u.href,r.clone());return r;})));return;}
  if(u.searchParams.has('t'))return; // فحص سرعة الإنترنت لا يُحفظ
  const nav=e.request.mode==='navigate';
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(nav?u.origin+u.pathname:e.request.url);const net=fetch(e.request).then(r=>{if(r.status===200)c.put(nav?u.origin+u.pathname:e.request.url,r.clone());return r;}).catch(()=>hit||Response.error());return hit||net;}));
});

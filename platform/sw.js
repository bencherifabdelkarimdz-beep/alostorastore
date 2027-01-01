const V='alo-v50-indibat',L='alo-lib-1';
const SHELL=['./','index.html','app.css','app.js','core.js','curriculum.js','marks.js','device.js','disc.js','theme.css','look.css','edu.css','tahiya.webp','nav-home.webp','nav-plan.webp','nav-mine.webp','nav-books.webp','nav-me.webp','nav-hw.webp','nav-news.webp','nav-zoom.webp','khatm.png','install.js','push.js','badge-96.png','install.css','offline.js','progress.js','errors.js','book.js','kutub.js','names.js','rumuz.js','firebase-config.js','manifest.webmanifest','logo-h.png','globe.js','globe.css','icon-192.png'];
// المكتبات والخطوط لا تتغير: تُحفظ مرة واحدة ولا يعاد تحميلها مع كل تحديث. عند ترقية مكتبة ارفع رقم L
const LIBS=['firebase/firebase-app.js','firebase/firebase-auth.js','firebase/firebase-firestore.js','firebase/firebase-messaging.js','katex/katex.min.js','katex/katex.min.css','katex/contrib/auto-render.min.js','cairo/cairo.css',
  ...['arabic','latin'].flatMap(s=>[400,600,800].map(w=>`cairo/cairo-${s}-${w}-normal.woff2`)),
  ...['AMS-Regular','Caligraphic-Regular','Main-Bold','Main-Italic','Main-Regular','Math-Italic','Size1-Regular','Size2-Regular','Size3-Regular','Size4-Regular'].map(f=>`katex/fonts/KaTeX_${f}.woff2`),
  ...['reem-kufi-arabic-700','noto-naskh-arabic-arabic-400','noto-naskh-arabic-arabic-700','playpen-sans-arabic-arabic-400','playpen-sans-arabic-arabic-700'].map(f=>`khutut/${f}-normal.woff2`)].map(u=>'vendor/'+u);
// صفحات الكتب مثلها: لا تتغير، فتُحفظ كل صفحة قرأها التلميذ ولا تُحمَّل مرتين
const isLib=u=>u.origin===location.origin&&/\/platform\/(vendor|books)\//.test(u.pathname);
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
  for(const c of await self.clients.matchAll({type:'window'})){const u=new URL(c.url);if(/\/platform\/(index\.html)?$/.test(u.pathname)&&/^(#\/(mine|all|kutub|plan|me|marks|unit\/.*|plan\/.*|term\/.*)?)?$/.test(u.hash))c.navigate(c.url).catch(()=>{});}}));});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  if(isLib(u)){e.respondWith(caches.open(L).then(async c=>(await c.match(u.href))||fetch(e.request).then(r=>{if(r.status===200)c.put(u.href,r.clone());return r;})));return;}
  if(u.searchParams.has('t'))return; // فحص سرعة الإنترنت لا يُحفظ
  const nav=e.request.mode==='navigate';
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(nav?u.origin+u.pathname:e.request.url);const net=fetch(e.request).then(r=>{if(r.status===200)c.put(nav?u.origin+u.pathname:e.request.url,r.clone());return r;}).catch(()=>hit||Response.error());return hit||net;}));
});
// إشعار من الأستاذ والمنصة مغلقة. يجب عرض إشعار مع كل رسالة وإلا أوقف Safari الإشعارات
self.addEventListener('push',e=>{let d={};try{d=e.data.json().data||{};}catch(x){}
  e.waitUntil(self.registration.showNotification(d.title||'منصة الأسطورة',{body:d.body||'لديك جديد في المنصة.',icon:'icon-192.png',badge:'badge-96.png',tag:d.tag||'alo',dir:'rtl',lang:'ar',data:{url:d.url}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();const h=(e.notification.data||{}).url,to=new URL(/^#\//.test(h||'')?'./'+h:'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window'}).then(async L=>{const c=L.find(x=>/\/platform\/(index\.html)?$/.test(new URL(x.url).pathname));
    if(c){await c.focus().catch(()=>{});try{return await c.navigate(to);}catch(x){}}
    return self.clients.openWindow(to);}));});

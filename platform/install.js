// تثبيت المنصة على أندرويد وويندوز وآيفون، وصفحة «فحص الجهاز».
import { toast, esc } from './core.js';

const UA = navigator.userAgent;
export const IOS = /iphone|ipad|ipod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1); // الآيباد يعرّف نفسه كحاسوب ماك
const ANDROID = /android/i.test(UA);
const OS = IOS ? 'ios' : ANDROID ? 'android' : 'pc';
// متصفحات التطبيقات (فيسبوك وتيك توك...) لا تستطيع تثبيت أي تطبيق، وذاكرتها منفصلة عن Chrome وSafari
export const IN_APP = /FBAN|FBAV|FB_IAB/.test(UA) ? 'فيسبوك' : /Instagram/.test(UA) ? 'إنستغرام' : /musical_ly|TikTok|Bytedance|trill/i.test(UA) ? 'تيك توك'
  : /; wv\)/.test(UA) || (IOS && !/Safari\//.test(UA) && !navigator.standalone) ? 'هذا التطبيق' : '';
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
const SITE = new URL('./', location.href).href.split('?')[0];
const LINK = SITE + '?install';

let ev = null, waiting = null;
export const canPrompt = () => !!ev;
const paint = () => { document.querySelectorAll('#inst').forEach((b) => { b.hidden = !ev; }); if (waiting) waiting(); };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e; paint(); });
addEventListener('appinstalled', () => { ev = null; paint(); toast('ثُبّت التطبيق ✅ ستجده بين تطبيقات جهازك', 'ok'); });
// رابط قصير يصلح للنشر ولرمز المسح: ‎platform/?install
if (new URLSearchParams(location.search).has('install') && !isInstalled()) history.replaceState(null, '', location.pathname + '#/install');
else if (isInstalled() && location.hash === '#/install') history.replaceState(null, '', location.pathname + location.search + '#/');

export async function doInstall() {
  if (!ev) { location.hash = '#/install'; return; }
  const e = ev; ev = null;
  e.prompt();
  await e.userChoice.catch(() => {});
  paint();
}

/* الآيفون يعطي التطبيق المثبت ذاكرة منفصلة عن Safari، فيظهر للمنصة كأنه جهاز آخر ويُمنع التلميذ من حسابه.
   لذلك تحمل أيقونة التثبيت معرّف الجهاز نفسه، ولا يُقرأ إلا داخل التطبيق المثبت كي لا ينفع نسخ الرابط. */
const ID = /^[\w-]{8,64}$/;
export function adoptDevice() {
  const d = new URLSearchParams(location.search).get('d') || '';
  return navigator.standalone && ID.test(d) ? d : '';
}
let man = null;
function carryDevice() {
  if (!IOS || isInstalled() || man) return;
  let d = ''; try { d = localStorage.getItem('alo-device') || ''; if (!d) { d = crypto.randomUUID(); localStorage.setItem('alo-device', d); } } catch (e) { return; }
  // دون ملف manifest يحفظ Safari عنوان الصفحة الحالي كما هو، ومعه المعرّف
  man = document.querySelector('link[rel=manifest]'); if (man) man.remove();
  history.replaceState(null, '', `${location.pathname}?d=${encodeURIComponent(d)}#/install`);
}
export function leaveInstall() {
  waiting = null;
  if (!man) return;
  document.head.append(man); man = null;
  history.replaceState(null, '', location.pathname + location.hash);
}

const copy = (text, msg) => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
  .catch(() => { const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) throw 0; })
  .then(() => toast(msg, 'ok'), () => toast('تعذّر النسخ، انسخ الرابط يدويًّا'));
const chromeLink = () => `intent://${LINK.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(LINK)};end`;
const escapeBtn = () => (ANDROID ? `<a class="btn pri" href="${esc(chromeLink())}">افتح في Chrome</a>` : '<button class="btn pri" type="button" data-in="copy">انسخ الرابط</button>');
const escapeHow = () => (ANDROID ? 'اضغط الزر لتفتح المنصة في Chrome، ثم ثبّتها وادخل بحسابك هناك.' : 'انسخ الرابط، ثم افتح Safari والصقه في خانة العنوان، ثم ثبّت المنصة وادخل بحسابك هناك.');
// يظهر فوق صفحة الدخول قبل أن يربط التلميذ حسابه بمتصفح مؤقت
export const inAppBar = () => (IN_APP ? `<div class="wrap"><div class="inapp" role="note"><p><b>أنت داخل متصفح ${IN_APP}.</b> ${escapeHow()}</p>${escapeBtn()}</div></div>` : '');
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-in=copy]')) copy(LINK, 'نُسخ الرابط، الصقه في Safari'); });

export function installCard() {
  if (isInstalled()) return '';
  return `<div class="promo"><div><b>ثبّت المنصة كتطبيق على جهازك</b><span>تفتح من أيقونتها مباشرة، وتقرأ مواضيعك المفتوحة دون إنترنت.</span></div><button class="btn pri" style="width:auto;margin:0" data-act="install">ثبّت التطبيق</button></div>`;
}

const SHARE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2"/></svg>';
const STEPS = {
  android: ['أندرويد', ['افتح المنصة في متصفح Chrome.', 'اضغط زر «ثبّت التطبيق» أعلى هذه الصفحة. إن لم يظهر الزر فافتح قائمة Chrome <b dir="ltr">⋮</b> واختر «إضافة إلى الشاشة الرئيسية» ثم «تثبيت».', 'افتح «الأسطورة BAC» من شاشة هاتفك وادخل بحسابك.']],
  ios: ['آيفون', ['افتح هذه الصفحة نفسها في متصفح Safari.', `اضغط زر المشاركة ${SHARE} في شريط Safari. إن لم تجده فاضغط <b dir="ltr">•••</b> ثم «مشاركة».`, 'انزل في القائمة واختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».', 'افتح «الأسطورة BAC» من شاشة هاتفك وادخل بحسابك من داخل التطبيق.']],
  pc: ['ويندوز', ['افتح المنصة في متصفح Edge أو Chrome (متصفح Firefox لا يثبّتها كتطبيق).', 'اضغط زر «ثبّت التطبيق» أعلى هذه الصفحة. إن لم يظهر الزر فاضغط أيقونة التثبيت في آخر شريط العنوان.', 'افتح «الأسطورة BAC» من قائمة ابدأ أو من سطح المكتب.']]
};
export function installHtml() {
  const tabs = Object.entries(STEPS);
  return `<main class="wrap inst"><div class="panel">
   <div class="insth"><img src="icon-192.png" alt="" width="76" height="76"><div><h1>منصة الأسطورة BAC</h1><p>تطبيق تلاميذ الأستاذ بن شريف عبد الكريم. يعمل على الهاتف والحاسوب دون متجر تطبيقات.</p></div></div>
   ${isInstalled() ? '<p class="okline">التطبيق مثبّت على هذا الجهاز.</p><a class="btn pri" href="#/">افتح المنصة</a>'
    : IN_APP ? `<div class="inapp" role="note"><p><b>أنت داخل متصفح ${IN_APP}، ولا يمكن التثبيت منه.</b> ${escapeHow()}</p>${escapeBtn()}</div>`
    : `<button class="btn pri" id="goinst" type="button" ${ev ? '' : 'hidden'}>ثبّت التطبيق</button>`}
   <div class="itabs" role="tablist" aria-label="نوع الجهاز">${tabs.map(([k, [n]]) => `<button type="button" role="tab" id="it-${k}" aria-controls="isteps" aria-selected="${k === OS}" tabindex="${k === OS ? 0 : -1}" data-os="${k}">${n}</button>`).join('')}</div>
   <div id="isteps" role="tabpanel" aria-labelledby="it-${OS}">${steps(OS)}</div>
   <p class="ihint">حسابك يعمل على جهاز واحد، فثبّت التطبيق على الجهاز الذي ستراجع عليه ثم ادخل منه.</p>
   ${OS === 'pc' ? '<div class="iqr"><img src="qr-install.svg" alt="رمز مسح يفتح صفحة التثبيت على الهاتف" width="116" height="116"><p>للتثبيت على هاتفك: امسح الرمز بكاميرا الهاتف.</p></div>' : ''}
   <div class="ilinks"><a href="#/check">افحص جهازي</a><a href="#/">تابع في المتصفح</a></div>
  </div></main>`;
}
const steps = (k) => `<ol>${STEPS[k][1].map((s) => `<li>${s}</li>`).join('')}</ol>`;
export function wireInstall(root) {
  carryDevice();
  const b = root.querySelector('#goinst');
  if (b) { b.addEventListener('click', doInstall); waiting = () => { b.hidden = !ev; }; }
  const T = [...root.querySelectorAll('[data-os]')];
  const pick = (t) => { T.forEach((x) => { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; }); const p = root.querySelector('#isteps'); p.innerHTML = steps(t.dataset.os); p.setAttribute('aria-labelledby', t.id); t.focus(); };
  T.forEach((t, i) => { t.addEventListener('click', () => pick(t)); t.addEventListener('keydown', (e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); pick(T[(i + d + T.length) % T.length]); } }); });
}

/* ---------- فحص الجهاز ---------- */
const browser = () => { const m = [[/Edg(?:A|iOS)?\/(\d+)/, 'Edge'], [/SamsungBrowser\/(\d+)/, 'Samsung Internet'], [/OPR\/(\d+)/, 'Opera'], [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'], [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'], [/Version\/(\d+)[\d.]* .*Safari/, 'Safari']]; for (const [r, n] of m) { const x = UA.match(r); if (x) return `${n} ${x[1]}`; } return 'متصفح غير معروف'; };
// منذ الإصدار 26 يكتب Safari رقم نظام قديما ثابتا، والرقم الصحيح في Version
const iosV = () => { const v = +(UA.match(/Version\/(\d+)/) || [])[1], o = +(UA.match(/OS (\d+)[_\d]* like/) || [])[1], n = v >= 26 ? v : o; return n ? ' iOS ' + n : ''; };
const system = () => (IOS ? (/iPad|Macintosh/.test(UA) ? 'آيباد' : 'آيفون') + iosV() : ANDROID ? 'أندرويد ' + ((UA.match(/Android (\d+)/) || [])[1] || '') : /Windows/.test(UA) ? 'ويندوز' : /Mac/.test(UA) ? 'ماك' : /Linux|CrOS/.test(UA) ? 'لينكس' : 'نظام غير معروف').trim();
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
const reach = (u) => within(fetch(u, { mode: 'no-cors', cache: 'no-store', credentials: 'omit' }), 9000);
// كل فحص يعيد [الحالة، النتيجة، ما يفعله التلميذ]. الحالات: ok سليم، warn يعمل مع نقص، bad معطل
const CHECKS = [
  ['المتصفح', async () => (IN_APP ? ['bad', `متصفح ${IN_APP}`, escapeHow()] : ['ok', `${browser()} على ${system()}`])],
  ['التثبيت', async () => (isInstalled() ? ['ok', 'مثبّت ومفتوح كتطبيق'] : ['warn', 'مفتوح في المتصفح', '<a href="#/install">ثبّت التطبيق</a> ليفتح أسرع ويعمل دون إنترنت.'])],
  ['سرعة الإنترنت', async () => {
    if (!navigator.onLine) return ['bad', 'لا يوجد اتصال', 'شغّل بيانات الهاتف أو الواي فاي ثم أعد الفحص.'];
    const t = performance.now(); await within(fetch('icon-192.png?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.blob()), 12000); const ms = Math.round(performance.now() - t);
    return ms < 1500 ? ['ok', `جيدة (${ms} م.ث)`] : ['warn', `بطيئة (${ms} م.ث)`, 'تعمل المنصة، وقد يتأخر أول فتح. اقترب من الواي فاي إن استطعت.'];
  }],
  ['خادم الحسابات', async () => { await Promise.all([reach('https://firestore.googleapis.com/'), reach('https://identitytoolkit.googleapis.com/')]); return ['ok', 'متصل']; }, 'لا يصل جهازك إلى خادم الحسابات. أوقف مانع الإعلانات أو VPN ثم أعد الفحص.'],
  ['حفظ البيانات على الجهاز', async () => {
    localStorage.setItem('alo-t', '1'); localStorage.removeItem('alo-t');
    await within(new Promise((ok, no) => { const o = indexedDB.open('alo-check', 1); o.onsuccess = () => { o.result.close(); indexedDB.deleteDatabase('alo-check'); ok(); }; o.onerror = () => no(o.error); }), 5000);
    const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
    return e && e.quota - e.usage < 30e6 ? ['warn', 'المساحة قليلة', 'احذف بعض الملفات من جهازك كي تُحفظ المواضيع.'] : ['ok', 'يعمل'];
  }, 'المتصفح يمنع الحفظ. اخرج من وضع التصفح الخفي ثم أعد الفحص.'],
  ['القراءة دون إنترنت', async () => {
    if (!('serviceWorker' in navigator)) return ['bad', 'غير مدعومة', 'استعمل Chrome أو Edge أو Safari محدَّثًا.'];
    const soon = ['warn', 'يكتمل الحفظ الآن', 'أبق المنصة مفتوحة دقيقة وأنت متصل، ثم أعد الفحص.'];
    try { await within(navigator.serviceWorker.ready, 12000); } catch (e) { const g = await navigator.serviceWorker.getRegistration(); if (g && (g.installing || g.waiting)) return soon; throw e; }
    const has = await Promise.all(['app.js', 'vendor/katex/katex.min.js', 'vendor/firebase/firebase-firestore.js'].map((u) => caches.match(new URL(u, location.href).href)));
    return has.every(Boolean) ? ['ok', 'جاهزة'] : soon;
  }, 'حدّث المتصفح، ثم أعد الفحص.'],
  ['عرض المعادلات', async () => { await document.fonts.ready; if (!window.katex) throw 0; const h = window.katex.renderToString('\\int_0^1 e^{x}\\,dx=e-1'); return ['ok', `<span dir="ltr">${h}</span>`, '', 'تعمل']; }, 'أعد تحميل الصفحة وأنت متصل.'],
  ['الإشعارات', async () => (!('Notification' in window) ? ['warn', 'غير متاحة هنا', IOS ? 'على الآيفون تعمل بعد تثبيت التطبيق.' : 'ثبّت التطبيق أو حدّث المتصفح.'] : Notification.permission === 'granted' ? ['ok', 'مفعّلة'] : Notification.permission === 'denied' ? ['warn', 'ممنوعة', 'اسمح بها من إعدادات المتصفح لهذا الموقع.'] : ['warn', 'غير مفعّلة بعد', 'فعّلها من زر «فعّل الإشعارات» في برنامجك.'])]
];
const WORD = { ok: 'سليم', warn: 'تنبيه', bad: 'مشكلة', run: 'جارٍ الفحص' };
export const checkHtml = () => `<main class="wrap inst"><div class="panel"><h1>فحص الجهاز</h1><p class="ihint" id="csum" role="status">جارٍ الفحص…</p>
  <ul class="checks">${CHECKS.map(([n], i) => `<li data-i="${i}" class="run"><b>${n}</b><span class="cv">…</span><em>${WORD.run}</em><small></small></li>`).join('')}</ul>
  <div class="ilinks"><button class="btn pri" type="button" id="ccopy" disabled>انسخ التقرير للأستاذ</button><button class="btn" type="button" id="cagain">أعد الفحص</button><a href="#/">العودة إلى المنصة</a></div></div></main>`;
export async function runCheck(root) {
  const box = root.querySelector('.checks'), n = { ok: 0, warn: 0, bad: 0 };
  root.querySelector('#cagain').addEventListener('click', () => { root.querySelector('main').outerHTML = checkHtml(); runCheck(root); });
  const res = await Promise.all(CHECKS.map(async ([name, fn, fix], i) => {
    let r; try { r = await fn(); } catch (e) { r = ['bad', 'لا يعمل', fix || 'أعد الفحص بعد قليل.']; }
    const li = box.querySelector(`[data-i="${i}"]`); n[r[0]]++;
    li.className = r[0]; li.querySelector('.cv').innerHTML = r[1]; li.querySelector('em').textContent = WORD[r[0]]; li.querySelector('small').innerHTML = r[2] || '';
    return `${name}: ${WORD[r[0]]} (${r[3] || r[1]})`;
  }));
  if (!box.isConnected) return;
  root.querySelector('#csum').textContent = n.bad ? `وجدنا ${n.bad === 1 ? 'مشكلة واحدة' : n.bad === 2 ? 'مشكلتين' : n.bad + ' مشاكل'}. اتبع الحل المكتوب تحتها.` : n.warn ? 'المنصة تعمل على جهازك، مع تنبيهات يمكن تحسينها.' : 'كل شيء يعمل على جهازك.';
  const v = 'caches' in window ? ((await caches.keys()).find((k) => /^alo-v/.test(k)) || '') : '';
  const c = root.querySelector('#ccopy'); c.disabled = false;
  const rep = `فحص منصة الأسطورة ${v}\n${res.join('\n')}\nالشاشة: ${screen.width}×${screen.height}`;
  c.addEventListener('click', () => copy(rep, 'نُسخ التقرير، أرسله إلى الأستاذ'));
  window.__check = { ...n, rep };
}

/* نسخة جديدة وصلت والمنصة مفتوحة: زر واحد بدل انتظار الفتح التالي */
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (document.querySelector('.newv')) return;
    const d = document.createElement('div'); d.className = 'newv'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>وصل تحديث للمنصة.</span><button class="btn sm pri" type="button">حدّث الآن</button>';
    d.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(d);
  });
}

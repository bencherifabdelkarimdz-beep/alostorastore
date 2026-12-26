import { backend, STREAMS, LEVELS, KINDS, TERMS, LINKS, REQ_TYPES, REQ_LABEL, HW, isHwReq, COURSES, streamsForLevel, renderRich, typeset, esc, toast, arErr, fmtDate, subInfo, TERM_DAYS, SUB_PRICE, TRIAL_DAYS, UNIT_NAMES, UNIT_ORDER } from './core.js';
import { saveOffline, loadOffline, clearOffline } from './offline.js';

const root = document.getElementById('app');
const S = { user: null, profile: null, topics: null, kind: 'all', term: 'all', unit: 'all', sec: 'topics', q: '', tab: 'in', ready: false, vtab: 'st', shown: {}, busy: false, err: '', loadingTopics: false, zoom: 1, notes: [], reqs: [], offline: false, offNow: 0 };
const demo = backend.mode === 'demo';
const sub = (p) => subInfo(p, S.offline ? S.offNow : Date.now());
const OFF_MSG = 'لا يوجد اتصال بالإنترنت. اتصل ثم أعد المحاولة.';
const sendReq = (r) => (S.offline || navigator.onLine === false ? Promise.reject(new Error(OFF_MSG)) : backend.createRequest(r));

const doneKey = () => 'alostora_done_' + (S.user ? S.user.uid : '');
const getDone = () => { try { return new Set(JSON.parse(localStorage.getItem(doneKey()) || '[]')); } catch (e) { return new Set(); } };
const setDone = (set) => localStorage.setItem(doneKey(), JSON.stringify([...set]));

/* ---------- حماية المحتوى (ردع، لا حظر مطلق: المتصفح لا يستطيع منع تصوير الشاشة تقنيا) ---------- */
setInterval(() => { document.body.classList.toggle('veil', !document.hasFocus() && !!S.user); }, 400);
function protect() {
  document.body.classList.add('prot');
  const on = () => document.body.classList.add('veil'), off = () => document.body.classList.remove('veil');
  window.addEventListener('blur', on); window.addEventListener('focus', off);
  document.addEventListener('visibilitychange', () => (document.hidden ? on() : off()));
  const inField = (e) => e.target && e.target.closest && e.target.closest('input,textarea,select');
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  ['copy', 'cut', 'dragstart', 'selectstart'].forEach((ev) => document.addEventListener(ev, (e) => { if (!inField(e)) e.preventDefault(); }));
  document.addEventListener('keydown', (e) => {
    const k = (e.key || '').toLowerCase();
    if (e.key === 'PrintScreen') { on(); try { navigator.clipboard.writeText(' '); } catch (x) {} setTimeout(off, 2500); e.preventDefault(); }
    if ((e.ctrlKey || e.metaKey) && ['p', 's', 'u', 'c', 'a'].includes(k) && !inField(e)) e.preventDefault();
    if (e.metaKey && e.shiftKey) { on(); setTimeout(off, 2500); }
    if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(k))) e.preventDefault();
  });
  window.addEventListener('beforeprint', on); window.addEventListener('afterprint', off);
}
protect();

/* ---------- نقاط الخبرة والمتابعة والمفضلة (محلية في المتصفح) ---------- */
const stKey = () => 'alostora_stats_' + (S.user ? S.user.uid : '');
const getStats = () => { try { return JSON.parse(localStorage.getItem(stKey()) || '{}'); } catch (e) { return {}; } };
const saveStats = (s) => localStorage.setItem(stKey(), JSON.stringify(s));
const dayNum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
function touchStreak() {
  const s = getStats(), today = dayNum();
  if (s.last !== today) { s.streak = s.last === today - 1 ? (s.streak || 0) + 1 : 1; s.last = today; saveStats(s); }
  return s;
}
function addXp(n, why) { const s = getStats(); const before = Math.floor((s.xp || 0) / 100); s.xp = (s.xp || 0) + n; saveStats(s); toast('+' + n + ' نقطة خبرة · ' + why); if (Math.floor(s.xp / 100) > before) toast('🎉 ارتقيتَ إلى المستوى ' + (Math.floor(s.xp / 100) + 1)); }
const favKey = () => 'alostora_fav_' + (S.user ? S.user.uid : '');
const getFav = () => { try { return new Set(JSON.parse(localStorage.getItem(favKey()) || '[]')); } catch (e) { return new Set(); } };
const setFav = (set) => localStorage.setItem(favKey(), JSON.stringify([...set]));
const unlockKey = () => 'alostora_unlock_' + (S.user ? S.user.uid : '');
const getUnlocked = () => { try { return new Set(JSON.parse(localStorage.getItem(unlockKey()) || '[]')); } catch (e) { return new Set(); } };

/* شعار الأستاذ قبل كل تمرين (ليس علامة مائية)؛ وإن لم توجد عناوين تمارين فثلاث مرات في الوسط */
const IC = {
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  dl: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 21h16"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  back: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  plus: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6M11 8v6"/>',
  minus: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>'
};
const ic = (n, s = 18) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const STAMP = '<span class="stamp">حصريات الأسطورة</span>';
/* ختم تاريخ النشر بالأحمر: يُؤخذ من createdAt (لا يتغيّر عند تعديل الموضوع) فيبقى تاريخ الختم الأصلي */
function fmtPub(t) {
  const v = (t && (t.stampAt || t.createdAt)) || 0;
  if (!v) return '';
  const d = new Date(v), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const dateStamp = (t) => { const s = fmtPub(t); return s ? `<span class="dstamp"><i>نُشر</i><bdi dir="ltr">${s}</bdi></span>` : ''; };
const dateStampWm = (t) => { const s = fmtPub(t); return s ? `<div class="dstamp-wm" aria-hidden="true"><span class="dstamp"><i>نُشر</i><bdi dir="ltr">${s}</bdi></span></div>` : ''; };
/* ترتيب الرياضيات بالتدريج: أول صفحتين فورًا والبقية قبل وصولها للشاشة */
function lazyTypeset(doc) {
  if (!doc) return;
  const sheets = [...doc.querySelectorAll('.sheet')];
  if (!sheets.length) { typeset(doc); return; }
  const go = (el) => { if (el.dataset.ts) return; el.dataset.ts = '1'; typeset(el); };
  sheets.slice(0, 2).forEach(go);
  const rest = sheets.slice(2);
  if (!rest.length) return;
  if (!('IntersectionObserver' in window)) { rest.forEach(go); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { go(e.target); io.unobserve(e.target); } }), { rootMargin: '900px 0px' });
  rest.forEach((el) => io.observe(el));
}
/* علامة مائية خاصة بالتلميذ: تبقى حتى في لقطة الشاشة */
function wmUrl() {
  const who = (S.profile && (S.profile.email || S.profile.name)) || '';
  const txt = ('الأسطورة · ' + who).replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="240"><text x="180" y="120" transform="rotate(-24 180 120)" text-anchor="middle" font-family="Tajawal,Arial,sans-serif" font-size="19" font-weight="700" fill="#8b0a14" fill-opacity=".085">${txt}</text></svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
/* عارض بشكل ورقة PDF: كل تمرين في صفحة مستقلة برأسها (الشعار + الختم) وتذييلها */
function paperHtml(html, t) {
  const vip = t.access === 'vip';
  const re = /<h[1-6][^>]*>(?:(?!<\/h[1-6]>)[\s\S])*?(?:تمرين|التمرين)/g;
  const idx = []; let m;
  while ((m = re.exec(html))) idx.push(m.index);
  let parts;
  if (!idx.length) parts = [html];
  else { parts = []; idx.forEach((s, i) => parts.push(html.slice(i ? s : 0, idx[i + 1] ?? html.length))); }
  const n = parts.length;
  const ds = dateStamp(t), dsWm = dateStampWm(t);
  const head = `<div class="sh-head"><img src="logo-h.png" alt="الأسطورة" decoding="async">${vip ? STAMP : ''}</div>`;
  return parts.map((p, i) => `<section class="sheet">${head}${dsWm}${i === 0 ? `<h2 class="sh-title">${esc(t.title)}</h2>${ds ? `<div class="sh-stampline">${ds}</div>` : ''}` : ''}<div class="sh-body">${p.replace(/<h[345]>\s*(التمرين\s*\d+)\s*(?:—|-)?\s*([\s\S]*?)<\/h[345]>/, (x, a, b) => '<div class="exh"><span class="exn">' + a + '</span><span class="exs">' + b + '</span></div>')}</div>${vip ? `<div class="sh-sign">${STAMP}<img src="logo-h.png" alt="الأسطورة" decoding="async"><span>الأسطورة مر من هنا</span></div>` : ''}
    <div class="sh-foot"><span>الأستاذ بن شريف عبد الكريم · Alostoramath</span><span>صفحة <bdi dir="ltr">${i + 1} / ${n}</bdi></span></div></section>`).join('');
}
function withLogos(html, vip) {
  const logo = '<div class="logo-mid"><img src="logo-h.png" alt="الأسطورة" height="84" decoding="async"></div>';
  const re = /<h[1-6][^>]*>(?:(?!<\/h[1-6]>)[\s\S])*?(?:تمرين|التمرين)/g;
  const lg = vip ? '<div class="logo-mid vip">' + STAMP + logo.replace('<div class="logo-mid">', '').replace(/<\/div>$/, '') + '</div>' : logo;
  if (re.test(html)) return html.replace(re, (m) => lg + m);
  const parts = html.split('\n');
  if (parts.length < 6) return html;
  [3, 2, 1].forEach((k) => parts.splice(Math.max(1, Math.floor((parts.length * k) / 4)), 0, logo));
  return parts.join('\n');
}
const socials = () => `<div class="social"><a href="${LINKS.fb}" target="_blank" rel="noopener">فيسبوك</a><a href="${LINKS.tg}" target="_blank" rel="noopener">تيليغرام</a><a href="${LINKS.ig}" target="_blank" rel="noopener">إنستغرام</a><a href="${LINKS.tt}" target="_blank" rel="noopener">تيك توك</a></div>`;
let installEv = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard() {
  if (isStandalone()) return '';
  return `<div class="promo" style="margin:10px 0"><div><b>📲 ثبّت منصة الأسطورة كتطبيق على هاتفك</b> <button class="btn sm pri" data-act="install" ${installEv || isIos() ? '' : 'id="inst2" hidden'} style="margin-inline-start:8px">ثبّت التطبيق</button>
  <div style="font-size:.85em;opacity:.8;margin-top:6px">${isIos() ? 'على الآيفون: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية».' : 'على أندرويد: اضغط «ثبّت التطبيق»، أو من قائمة Chrome ⋮ اختر «تثبيت التطبيق».'}</div></div></div>`;
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; document.querySelectorAll('#inst,#inst2').forEach((b) => { b.hidden = false; }); });
if ('serviceWorker' in navigator) { // قد ينتهي تحميل الصفحة قبل أن تجهز خلفية البيانات، فلا ننتظر حدث load بعد وقوعه
  const reg = () => navigator.serviceWorker.register('sw.js').catch(() => {});
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
}
{ let n = 0; const tk = setInterval(() => { if (window.renderMathInElement || ++n > 40) { clearInterval(tk); typeset(document.querySelector('.math-bg')); } }, 250); }

const header = (right) => `<header class="top"><div class="wrap">
  <a class="brand" href="#/"><img class="logo-badge logo-wide" src="logo-h.png" alt="Alostoramath — الأستاذ بن شريف عبد الكريم" height="58"><span class="brandtxt"><b>منصة الأسطورة</b></span></a>
  <span class="sp"></span>${right || ''}</div></header>`;
const topNav = () => `${S.notes.some(isHw) ? `<a class="btn sm" href="#/homework">واجباتي${hwTodo().length ? ` <b class="nb">${hwTodo().length}</b>` : ''}</a>` : ''}<a class="btn sm" href="#/services">الخدمات</a><button class="btn sm" id="inst" data-act="install" hidden>ثبّت التطبيق</button>`;
const offBar = () => (S.offline ? `<div class="demo offbar">📴 أنت دون إنترنت: تقرأ مواضيعك المحفوظة على هذا الجهاز حتى ${fmtDate(S.offUntil)} <button class="btn sm" onclick="window.__on()">أعد الاتصال</button></div>` : '');
const demoBar = () => offBar() + (S.profile && S.profile.preview
  ? `<div class="demo" style="background:#14325a;color:#cfe6ff;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap">معاينة المشرف: ترى المنصة كما يراها التلميذ. شعبة التلميذ:
     <select onchange="window.__pv(this.value)" style="width:auto;padding:4px 8px">${['sciences', 'maths', 'tech'].map((k) => `<option value="${k}" ${S.profile.stream === k ? 'selected' : ''}>${STREAMS[k]}</option>`).join('')}</select>
     <a class="btn sm" href="admin.html" style="margin:0">العودة للوحة المشرف</a></div>`
  : demo ? '<div class="demo">وضع تجريبي: البيانات وهمية ومحفوظة في متصفحك فقط</div>' : '');
window.__pv = (st) => { S.profile.stream = st; S.profile.vipTopics = []; S.topics = null; render(); };
const footer = () => `<div class="foot"><span class="motto">الأسطورة مر من هنا، أفسحوا الطريق</span><span class="pw">تحيات أبو حرب أسيد في العالم الموازي</span>${socials()}© 2026 الأستاذ بن شريف عبد الكريم · <a href="../">متجر الأسطورة</a></div>`;
const logoutBtn = '<button class="btn sm" data-act="logout">خروج</button>';

function deviceId() {
  try { let d = localStorage.getItem('alo-device'); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)); localStorage.setItem('alo-device', d); } return d; } catch (e) { return 'nolocalstorage'; }
}
/* ---------- الواجبات المنزلية والإشعارات ---------- */
const isHw = (n) => n.kind === 'hw';
const hwReqs = (n) => S.reqs.filter((r) => r.type === HW + n.id);
const hwTodo = () => S.notes.filter((n) => isHw(n) && !hwReqs(n).length);
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
const told = new Set();
let stopNotes = null;
function watchNotes() {
  const uid = S.user.uid;
  stopNotes = backend.watchNotifications(uid, async (ns) => {
    if (!S.user || S.user.uid !== uid) return;
    const before = new Set(S.notes.map((n) => n.id));
    S.notes = ns;
    const fresh = ns.filter((n) => !n.read && !told.has(n.id));
    fresh.forEach((n) => { told.add(n.id); toast(n.text, isHw(n) ? 'ok' : ''); if (!isHw(n)) backend.markRead(n.id).catch(() => {}); });
    if (S.topics) saveOffline(uid, S);
    // وصل واجب والمنصة مفتوحة: نعيد قراءة المواضيع لأن الواجب قد يفتح موضوعًا جديدًا
    if (S.topics && ns.some((n) => isHw(n) && !before.has(n.id) && !S.topics.some((t) => t.id === n.topicId && !t.locked))) {
      try { const pr = await backend.getProfile(uid), tp = await backend.listTopicsForStudent(pr); S.profile = pr; S.topics = tp; saveOffline(uid, S); } catch (e) { /* عند الزيارة التالية */ }
    }
    if (/^#\/(homework)?$/.test(location.hash || '#/') && !typing()) render();
  });
}
const quick = (p, t = 9000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'unavailable' }), t))]);
const isNet = (e) => navigator.onLine === false || ['unavailable', 'auth/network-request-failed'].includes(e && e.code);
async function goOffline() {
  const v = await loadOffline(S.user.uid);
  if (!v || v.stale) { S.noNet = v ? 'stale' : 'none'; return false; }
  Object.assign(S, { offline: true, offNow: v.now, offUntil: v.until, profile: v.profile, topics: v.topics, notes: v.notes || [], reqs: v.reqs || [] });
  return true;
}
async function boot(u) {
  if (stopNotes) { stopNotes(); stopNotes = null; }
  Object.assign(S, { user: u, profile: null, topics: null, notes: [], reqs: [], offline: false, noNet: '' });
  if (u) {
    try {
      if (navigator.onLine === false && !demo) throw { code: 'unavailable' };
      S.profile = await quick(backend.getProfile(u.uid));
    } catch (e) { if (isNet(e)) await goOffline(); }
    if (!S.profile && !S.noNet) { try { if (await backend.isAdmin(u.uid)) S.profile = { uid: u.uid, name: 'معاينة المشرف', level: '3as', stream: 'sciences', status: 'approved', courses: [], vipTopics: [], preview: true }; } catch (e) { /* ليس مشرفًا */ } }
    if (S.profile && !S.offline && S.profile.status !== 'approved') clearOffline(u.uid);
  }
  S.ready = true; render();
}
window.__on = () => { if (S.user) boot(S.user); };
window.addEventListener('online', () => { if (S.offline || S.noNet) window.__on(); });
backend.onAuth(boot);
window.addEventListener('hashchange', render);

async function render() {
  if (!S.ready) return;
  const h = location.hash || '#/';
  if (h === '#/install') return viewInstall();
  if (!S.user) return viewAuth();
  if (!S.profile && S.noNet) return viewState('📴', 'لا يوجد اتصال بالإنترنت', S.noNet === 'stale' ? 'مرّت مدة طويلة دون اتصال. اتصل بالإنترنت مرة واحدة لتُجدَّد مواضيعك المحفوظة.' : 'اتصل بالإنترنت لفتح المنصة. بعد أول دخول تبقى مواضيعك المفتوحة محفوظة على جهازك.');
  if (!S.profile) return viewComplete();
  if (S.profile.status === 'pending') return viewState('⏳', 'طلبك قيد المراجعة', 'سجّلتَ بنجاح يا ' + esc(S.profile.name) + '. سيراجع الأستاذ طلبك ويقبله قريبًا، وبعدها تفتح لك مواضيع شعبتك. أعد زيارة هذه الصفحة لاحقًا.');
  if (S.profile.status === 'blocked') return viewState('🚫', 'لم يُقبل طلبك', 'تواصل مع الأستاذ إن كنتَ ترى أنّ في الأمر خطأ.');
  // قفل الحساب على جهاز واحد: يُربط بأول جهاز يدخل منه بعد القبول
  if (!S.profile.preview) {
    const did = deviceId();
    if (!S.profile.deviceId) { try { await backend.bindDevice(S.user.uid, did); S.profile.deviceId = did; } catch (e) { /* يُعاد عند الدخول التالي */ } }
    else if (S.profile.deviceId !== did) return viewState('📱', 'هذا الحساب مرتبط بجهاز آخر', 'حسابك مفتوح على جهاز واحد فقط. إن غيّرتَ هاتفك أو حاسوبك فتواصل مع الأستاذ ليفرّغ الجهاز القديم.');
    if (!S.offline && !stopNotes) watchNotes();
  }
  if (!followDone()) return viewFollow();
  if (!S.topics && !S.loadingTopics) {
    S.loadingTopics = true;
    viewDash();
    const uid = S.user.uid;
    try {
      const [topics, reqs] = await quick(Promise.all([backend.listTopicsForStudent(S.profile), S.profile.preview ? [] : backend.myRequests(uid).catch(() => S.reqs)]), 25000);
      S.topics = topics; S.reqs = reqs;
      if (!S.profile.preview) saveOffline(uid, S);
    } catch (e) { if (!(isNet(e) && await goOffline())) { S.topics = []; toast(arErr(e), 'err'); } }
    S.loadingTopics = false;
    return render();
  }
  if (h === '#/services') return viewServices();
  if (h === '#/subscribe') return viewSubscribe();
  if (h === '#/homework') return viewHomework();
  const hm = h.match(/^#\/hw\/(.+)$/);
  if (hm) return viewHw(decodeURIComponent(hm[1]));
  const m = h.match(/^#\/topic\/(.+)$/);
  if (m && S.topics) return viewTopic(decodeURIComponent(m[1]));
  viewDash();
}

/* بوابة الاشتراك في صفحات الأستاذ: تظهر مرة واحدة لكل حساب على هذا الجهاز */
const FOLLOW = [['fb', 'فيسبوك', 'facebook'], ['tg', 'تيليغرام', 'telegram'], ['ig', 'إنستغرام', 'instagram'], ['tt', 'تيك توك', 'tiktok']];
const fkey = () => 'alo-follow-' + (S.user && S.user.uid);
const followDone = () => { try { return localStorage.getItem(fkey()) === '1'; } catch (e) { return true; } };
function viewFollow() {
  const seen = S.fseen || (S.fseen = {});
  const all = () => FOLLOW.every(([k]) => seen[k]);
  root.innerHTML = `${demoBar()}${header('')}
  <main class="wrap auth"><div class="panel" style="max-width:520px;margin:20px auto;text-align:center">
   <h2 style="margin-top:0">${STAMP}</h2>
   <h2>يرجى الاشتراك في صفحات الأستاذ كلها</h2>
   <p style="opacity:.85">اشترك في الصفحات التالية (اضغط كل زر وتابع الصفحة)، ثم ارجع إلى هنا واضغط «متابعة» لتتصفح مواضيعك.</p>
   <div style="display:grid;gap:10px;margin:18px 0">${FOLLOW.map(([k, n]) => `<a class="btn ${seen[k] ? '' : 'pri'}" data-f="${k}" href="${LINKS[k]}" target="_blank" rel="noopener" style="margin:0;text-decoration:none">${seen[k] ? '✓ ' : ''}${n}</a>`).join('')}</div>
   <button class="btn pri" id="fgo" ${all() ? '' : 'disabled'} style="margin:0;${all() ? '' : 'opacity:.45'}">متابعة وتصفح مواضيعك ←</button>
   <p id="fhint" style="font-size:.85em;opacity:.7;margin-bottom:0">${all() ? '' : 'يُفتح زر المتابعة بعد الضغط على الصفحات الأربع.'}</p>
  </div></main>`;
  root.querySelectorAll('[data-f]').forEach((a) => a.addEventListener('click', () => { seen[a.dataset.f] = 1; a.classList.remove('pri'); a.textContent = '✓ ' + a.textContent.replace('✓ ', ''); if (all()) { const b = root.querySelector('#fgo'); b.disabled = false; b.style.opacity = ''; root.querySelector('#fhint').textContent = ''; } }));
  root.querySelector('#fgo').addEventListener('click', () => { try { localStorage.setItem(fkey(), '1'); } catch (e) {} render(); });
}
/* صفحة التحميل المباشر: تعمل قبل الدخول (يصل إليها زر المتجر) */
function viewInstall() {
  const ios = isIos(), done = isStandalone();
  root.innerHTML = `${demoBar()}${header('')}
  <main class="wrap auth"><div class="panel" style="max-width:520px;margin:20px auto;text-align:center">
   <img src="icon-192.png" alt="" width="96" height="96" style="border-radius:22px">
   <h2>منصة الأسطورة BAC</h2>
   <p style="opacity:.85">تطبيق تلاميذ الأستاذ بن شريف عبد الكريم: مواضيع حصرية بحلولها المفصلة، على هاتفك بضغطة زر.</p>
   ${done ? '<p class="ok">✓ التطبيق مثبّت على هذا الجهاز.</p><a class="btn pri" href="#/" style="margin:0">افتح المنصة</a>' : `
   <button class="btn pri" id="goinst" style="margin:12px 0;font-size:1.15em">📲 حمّل التطبيق الآن</button>
   <p id="insthint" style="font-size:.9em;opacity:.8">${ios ? 'على الآيفون: افتح الرابط في Safari، ثم اضغط زر المشاركة واختر «إضافة إلى الشاشة الرئيسية».' : 'اضغط الزر ليُثبَّت التطبيق على هاتفك. وإن لم يظهر شيء فافتح قائمة Chrome (⋮) واختر «تثبيت التطبيق».'}</p>
   <a href="#/" style="font-size:.9em">أو تابع في المتصفح ←</a>`}
  </div></main>`;
  const b = root.querySelector('#goinst');
  if (b) b.addEventListener('click', () => { if (installEv) installEv.prompt(); else root.querySelector('#insthint').style.fontWeight = '800'; });
}
function bind(sel, ev, fn) { root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn)); }
function acts(map) {
  root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', (e) => { const f = map[el.dataset.act]; if (f) f(el, e); }));
}
const doLogout = () => { if (S.user) clearOffline(S.user.uid); S.topics = null; location.hash = '#/'; backend.signOut(); };

/* ---------- الدخول والتسجيل ---------- */
function viewAuth() {
  const up = S.tab === 'up';
  const lvl = document.getElementById('lvl') ? document.getElementById('lvl').value : '3as';
  root.innerHTML = `${demoBar()}${header('<a class="btn sm" href="../">المتجر</a>')}
  <main class="wrap auth">
   <section class="hero">
     <img class="logo-badge logo-hero" src="logo-h.png" alt="Alostoramath" height="150">
     <div class="hero-stamp"><span class="dstamp">✦ منصة الأسطورة · معتمدة ✦</span></div>
     <div class="motto">أبسط مما ترى، وأعمق مما تظن</div><div class="slogan">الأسطورة مر من هنا · أفسحوا الطريق</div>
     <h1>كل الرياضيات <span>في مكان واحد</span> — من المتوسط إلى الجامعة</h1>
     <p>مهما كانت سنتك وشعبتك، تجد كل ما تبحث عنه في الرياضيات في مشوارك الدراسي جاهزًا بحلوله المفصّلة: <b>المتوسط</b> حتى الرابعة متوسط، <b>الثانوي</b> بجميع سنواته، و<b>الجامعي</b> — وبكالوريا جميع الشعب العلمية.</p>
     <div class="social" style="justify-content:flex-start;margin-top:22px"><a href="${LINKS.fb}" target="_blank" rel="noopener">فيسبوك</a><a href="${LINKS.tg}" target="_blank" rel="noopener">تيليغرام</a><a href="${LINKS.ig}" target="_blank" rel="noopener">إنستغرام</a><a href="${LINKS.tt}" target="_blank" rel="noopener">تيك توك</a></div>
     <div class="feat">
       <div><i>🎯</i><span><b>لكل مستوى وكل سنة</b><span>من الرابعة متوسط إلى البكالوريا والجامعة — بكالوريا جميع الشعب العلمية.</span></span></div>
       <div><i>🧠</i><span><b>حاول أولًا ثم افتح الحل</b><span>الحل المفصّل مخفي حتى تقرّر أنت إظهاره، وتتابع ما أنجزته.</span></span></div>
       <div><i>📝</i><span><b>انضمّ بخطوات بسيطة</b><span>اضغط «تسجيل جديد»، اكتب اسمك فقط، وقدّم طلب الانضمام لتصبح من أشبال الأسطورة.</span></span></div>
     </div>
   </section>
   <section class="panel">
     ${demo ? `<div class="note">وضع تجريبي. جرّب بحساب جاهز:<br><button class="btn sm" data-act="fill" data-e="tilmidh@demo.dz">تلميذ مقبول</button><button class="btn sm" data-act="fill" data-e="jadid@demo.dz">تلميذ قيد المراجعة</button><button class="btn sm" data-act="reset">إعادة التجربة</button><br><small>كلمة السر لكل الحسابات: demo123</small></div>` : ''}
     <div class="tabs"><button class="${up ? '' : 'on'}" data-act="tab" data-t="in">دخول</button><button class="${up ? 'on' : ''}" data-act="tab" data-t="up">تسجيل جديد</button></div>
     <form id="f" autocomplete="on" novalidate>
       ${up ? `<label>الاسم واللقب</label><input name="name" required autocomplete="name">` : ''}
       <label>البريد الإلكتروني ${up ? '<small style="opacity:.7;font-weight:400">(للدخول لاحقًا)</small>' : ''}</label><input name="email" type="email" required dir="ltr" autocomplete="email" style="text-align:right">
       <label>كلمة السر</label><input name="password" type="password" required minlength="6" dir="ltr" autocomplete="${up ? 'new-password' : 'current-password'}" style="text-align:right">
       ${up ? `<div class="row2"><div><label>المستوى</label><select name="level" id="lvl">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === lvl ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
       <div><label>الشعبة</label><select name="stream" id="str">${streamsForLevel(lvl).map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join('')}</select></div></div>` : ''}
       ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
       <button class="btn pri" ${S.busy ? 'disabled' : ''}>${up ? 'أنشئ حسابي' : 'ادخل'}</button>
     </form>
   </section>
  </main>${footer()}`;
  acts({
    tab: (el) => { S.tab = el.dataset.t; S.err = ''; viewAuth(); },
    fill: (el) => { const f = root.querySelector('#f'); f.email.value = el.dataset.e; f.password.value = 'demo123'; },
    reset: () => { backend.resetDemo(); toast('أُعيدت البيانات التجريبية'); }
  });
  const lv = root.querySelector('#lvl');
  if (lv) lv.addEventListener('change', () => {
    root.querySelector('#str').innerHTML = streamsForLevel(lv.value).map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join('');
  });
  root.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    S.err = '';
    if (up && !f.name.trim()) { S.err = 'اكتب اسمك واللقب.'; return viewAuth(); }
    S.busy = true; e.target.querySelector('button.pri').disabled = true;
    try {
      if (up) await backend.signUp({ email: f.email.trim(), password: f.password, name: f.name.trim(), phone: (f.phone || '').trim(), stream: f.stream, level: f.level });
      else await backend.signIn(f.email.trim(), f.password);
    } catch (er) { S.err = arErr(er); S.busy = false; viewAuth(); return; }
    S.busy = false;
  });
}

function viewState(icon, title, text) {
  root.innerHTML = `${demoBar()}${header(`<span class="chip">${esc(S.profile ? S.profile.name : '')}</span>${logoutBtn}`)}
  <main class="wrap"><div class="state"><div class="big">${icon}</div><h2>${title}</h2><p>${text}</p>
  <button class="btn" data-act="refresh">تحديث الحالة</button></div></main>${footer()}`;
  acts({
    logout: doLogout,
    refresh: window.__on
  });
}

function viewComplete() {
  root.innerHTML = `${demoBar()}${header(logoutBtn)}<main class="wrap"><div class="state"><h2>أكمل بياناتك</h2><p>حسابك جاهز، ينقصه اسمك وشعبتك.</p>
  <form id="f" class="panel" style="text-align:right"><label>الاسم واللقب</label><input name="name" required>
  <div class="row2"><div><label>المستوى</label><select name="level" id="lvl">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
  <div><label>الشعبة</label><select name="stream" id="str">${streamsForLevel('3as').map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join('')}</select></div></div>
  <button class="btn pri">حفظ</button></form></div></main>`;
  acts({ logout: doLogout });
  const lv = root.querySelector('#lvl');
  lv.addEventListener('change', () => { root.querySelector('#str').innerHTML = streamsForLevel(lv.value).map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join(''); });
  root.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try { await backend.createProfile(S.user.uid, S.user.email, { name: f.name.trim(), stream: f.stream, level: f.level }); S.profile = await backend.getProfile(S.user.uid); render(); }
    catch (er) { toast(arErr(er), 'err'); }
  });
}

/* ---------- دورة الدوال الحصرية ---------- */
const hasCourse = (p) => (p.courses || []).length > 0;
function courseBanner(p) {
  const own = (p.courses || []).filter((c) => COURSES[c]), rest = Object.keys(COURSES).filter((c) => !own.includes(c));
  const ok = own.length ? `<div class="promo" style="border-color:var(--green)"><div><b>${ic('check')} دوراتك المفتوحة</b><span>${own.map((c) => esc(COURSES[c])).join(' · ')} — مواضيعها الحصرية تظهر في القائمة أدناه.</span></div></div>` : '';
  if (!rest.length) return ok;
  return ok + `<div class="promo"><div><b>${ic('lock')} دورات حصرية</b><span>${rest.map((c) => esc(COURSES[c])).join(' · ')}. اطلب الفتح من الأستاذ، أو ادعُه ليفتحها بحضورك.</span></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" style="width:auto;margin:0" data-act="reqcourse">اطلب الفتح من الأستاذ</button></div></div>`;
}
const lockedVip = () => (S.topics || []).filter((t) => t.access === 'vip' && t.locked);
const pubVip = (t) => t.access === 'vip' && !t.private;
function vipBanner() {
  const L = lockedVip(), tot = (S.topics || []).filter(pubVip).length;
  if (!tot) return '';
  return `<div class="promo vipb"><div>${STAMP}<span>${tot - L.length ? `مفتوح لك ${tot - L.length} من ${tot}. ` : ''}${L.length ? 'الباقي مقفل: يفتحه لك الأستاذ من لوحته بعد حضورك الحصة.' : 'كل الحصريات مفتوحة لحسابك.'}</span></div>
    ${L.length ? `<button class="btn pri" style="width:auto;margin:0" data-act="reqvip">${ic('lock', 16)} اطلب فتح الحصريات</button>` : ''}</div>`;
}
function loadScript(src) {
  return new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
function pdfDialog(t) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;padding:16px';
  d.innerHTML = `<form class="panel" style="max-width:380px;width:100%"><h3 style="margin-top:0">${ic('dl', 20)} تحميل PDF محمي</h3>
   <p style="font-size:.9em">يُفتح الملف بعد التحميل بكلمة سر فقط. الأستاذ هو من يُدخلها بنفسه، وتصبح كلمة سر الملف ولا تُحفظ في الجهاز.</p>
   <input name="p" type="password" dir="ltr" autocomplete="off" placeholder="كلمة السر" required>
   <div class="pgs" style="margin-top:10px;font-size:.9em;color:var(--mut)"></div>
   <div style="display:flex;gap:8px;margin-top:14px"><button class="btn pri" type="submit">إنشاء الملف</button><button class="btn" type="button" data-x>إلغاء</button></div></form>`;
  document.body.appendChild(d);
  d.querySelector('input').focus();
  d.querySelector('[data-x]').onclick = () => d.remove();
  d.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const code = new FormData(ev.target).get('p'), btn = ev.target.querySelector('.pri'), pg = d.querySelector('.pgs');
    btn.disabled = true;
    try { await backend.checkVip(code); } catch (e) { btn.disabled = false; toast('كلمة السر غير صحيحة', 'err'); return; }
    try {
      pg.textContent = 'جارٍ تحميل أدوات الإنشاء…';
      await Promise.all([loadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'), loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js')]);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, encryption: { userPassword: code, ownerPassword: code + '·' + Math.random().toString(36).slice(2), userPermissions: ['print'] } });
      const sheets = [...document.querySelectorAll('#doc .sheet')];
      for (let i = 0; i < sheets.length; i++) {
        pg.textContent = `جارٍ إنشاء الصفحة ${i + 1} من ${sheets.length}…`;
        await new Promise((r) => setTimeout(r, 30));
        const cv = await window.html2canvas(sheets[i], { scale: 1.8, backgroundColor: '#ffffff', useCORS: true, onclone: (doc) => { doc.querySelectorAll('.sheet').forEach((s) => (s.style.cssText += ';width:794px;box-shadow:none;border-radius:0;content-visibility:visible')); } });
        const w = 210, h = Math.min(297, (cv.height / cv.width) * w);
        if (i) pdf.addPage();
        pdf.addImage(cv.toDataURL('image/jpeg', 0.86), 'JPEG', 0, 0, w, h);
      }
      pdf.save(t.title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) + '.pdf');
      d.remove(); toast('تم إنشاء الملف — لا يُفتح إلا بكلمة السر');
    } catch (e) { btn.disabled = false; pg.textContent = ''; toast('تعذّر إنشاء الملف، أعد المحاولة', 'err'); }
  });
}
// الفتح لا يتم على جهاز التلميذ. التلميذ يرسل طلبًا، والأستاذ يفتح من لوحته بحسابه.
async function reqCourse() {
  try { await sendReq({ uid: S.user.uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: 'course', message: 'أرجو فتح دورة الدوال الحصرية لحسابي' }); toast('✅ تم إرسال طلبك بنجاح — بعد قبوله من الأستاذ سيصلك إشعار ويُفتح لك الموضوع', 'ok'); }
  catch (e) { toast(arErr(e), 'err'); }
}
async function reqVip() {
  try { await sendReq({ uid: S.user.uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: 'vip', message: 'أرجو فتح المواضيع الحصرية لحسابي' }); toast('✅ تم إرسال طلبك بنجاح — بعد قبوله من الأستاذ سيصلك إشعار ويُفتح لك الموضوع', 'ok'); }
  catch (e) { toast(arErr(e), 'err'); }
}


// التعرّف التلقائي على وحدة الموضوع من عنوانه (لتنظيم المواضيع الحالية بلا عمل يدوي)
const guessUnit = (s) => {
  s = s || '';
  if (/الأسية\s*واللوغا|اللوغا[^ ]*\s*والأسية|أسية ولوغ/.test(s)) return UNIT_NAMES.explog;
  if (/لوغاريتم|اللوغاريتمي|نيبير|\bln\b/i.test(s)) return UNIT_NAMES.log;
  if (/أسّية|أسية|الأسّية|دالة أسّ?ية|exp/i.test(s)) return UNIT_NAMES.exp;
  if (/المركبة|الأعداد العقدية|عقدي|complex/i.test(s)) return UNIT_NAMES.complex;
  if (/الحساب التكاملي|التكامل|تكاملي|الدوال الأصلية|الأصلية/.test(s)) return UNIT_NAMES.primint;
  if (/متتالي/.test(s)) return UNIT_NAMES.seq;
  if (/احتمال|الاحتمالات/.test(s)) return UNIT_NAMES.proba;
  if (/الإحصاء|إحصاء|التعديل الخطي|السحب/.test(s)) return UNIT_NAMES.stat;
  if (/الهندسة في الفضاء|الهندسة الفضائية|في الفضاء|المستوي|الأشعة|جداء سلّمي|جداء سلمي/.test(s)) return UNIT_NAMES.space;
  if (/تفاضلية|معادلة تفاضلية/.test(s)) return UNIT_NAMES.diff;
  if (/النهايات|الاستمرار|الاشتقاق|اشتقاق|دراسة دالة|دراسة الدوال|تغيّرات|تغيرات دالة/.test(s)) return UNIT_NAMES.deriv;
  return '';
};
const sectionOf = (t) => {
  if (t.private) return '📬 واجباتي المنزلية';
  if (t.unit && UNIT_NAMES[t.unit]) return UNIT_NAMES[t.unit];
  if (t.section) return t.section;
  if (t.stream === 'mt') return '🎯 خاص بشعبتي الرياضيات والتقني رياضي';
  const s = t.title || '';
  if (t.stream === 'maths' && /الوسيطية/.test(s)) return '🎯 الدوال الوسيطية — خاص بشعبة الرياضيات';
  const g = guessUnit(s);
  if (g) return g;
  if (/السلسلة 0|دوال لا بدّ منها/.test(s)) return UNIT_NAMES.explog;
  if (/دورة الفصل الأول/.test(s)) return 'دورة الفصل الأول وجميع أفكاره';
  if (/جميع أفكار الفصل الأول/.test(s)) return 'نماذج جميع أفكار الفصل الأول';
  if (t.access === 'course') return COURSES[t.course || 'functions'] || 'دورة حصرية';
  const tm = TERMS[t.term || ''];
  return tm && tm !== 'غير محدد' ? 'مواضيع ' + tm : 'مواضيع أخرى';
};
const UNIT_RANK = new Map(UNIT_ORDER.map((k, i) => [UNIT_NAMES[k], i]));
const sections = (list) => { const m = new Map(); list.forEach((t) => { const k = sectionOf(t); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return [...m.entries()].sort((a, b) => (UNIT_RANK.has(a[0]) ? UNIT_RANK.get(a[0]) : 100) - (UNIT_RANK.has(b[0]) ? UNIT_RANK.get(b[0]) : 100)); };
// الشعبة والمستوى والسنة بالأصفر الذهبي
const goldText = (t) => [STREAMS[t.stream], LEVELS[t.level], t.year].filter(Boolean).map((x) => esc(String(x))).join(' · ');
const card = (t, done, fav) => `<a class="card" href="#/topic/${encodeURIComponent(t.id)}">
        ${done.has(t.id) ? '<span class="done">✓</span>' : ''}${fav.has(t.id) ? '<span class="favmark">⭐</span>' : ''}
        <span class="tag ${t.kind}">${KINDS[t.kind] || ''}</span>${t.stream === 'mt' ? ' <span class="tag" style="background:#10263f;color:#9fd0ff">رياضيات · تقني</span>' : ''}${pubVip(t) ? ' ' + STAMP : ''}${t.locked ? ' <span class="tag" style="background:#3a1216;color:#ffb4b4">' + ic('lock', 13) + ' مقفل</span>' : ''}
        <h3>${esc(t.title)}</h3>
        <div class="meta gold">${goldText(t)}</div>${t.term ? `<div class="meta">${TERMS[t.term] || ''}</div>` : ''}</a>`;

/* ---------- أشبال الأسطورة + الانضباط + ذكّرني ---------- */
const CUBS = [['قندوز لينة', ''], ['بوكرابيلة يحي', 'BAC 2026 · علوم تجريبية'], ['بريشي نورهان', 'BAC 2026 · رياضيات'], ['قندوسي وائل', 'BAC 2026 · علوم تجريبية'], ['بشلاغم نورهان', 'BAC 2023 · علوم تجريبية'], ['قادة آسيا', 'BAC 2026 · علوم تجريبية']];
const honorBoard = () => `<section class="honor" aria-label="أشبال سبقوكم للعلامة الكاملة"><div class="stars" aria-hidden="true">${'<i></i>'.repeat(14)}</div>
  <div class="h-top"><span class="trophy" aria-hidden="true">🏆</span><div><h2>أشبال سبقوكم للعلامة الكاملة <b class="full" dir="ltr">20/20</b> رياضيات في البكالوريا</h2><p>سيروا على خطاهم .... أفسحوا الطريق</p></div></div>
  <div class="cubs">${CUBS.map(([n, d], i) => `<div class="cub" style="--d:${i * 0.35}s"><span class="medal">${i + 1}</span><em class="sc" dir="ltr">20/20</em><b>${n}</b>${d ? `<small>${d}</small>` : ''}</div>`).join('')}</div></section>`;
const REM_MSGS = [
  ['حان وقت تمرين اليوم ✍️', 'ألم الانضباط خير من ألم الندم والانتكاسة.'],
  ['حلّ تمرين اليوم الآن', 'ما تقوم به الآن لن ينفعك من دردشات ومشاهدات… توقّف وابدأ الآن.'],
  ['لا تؤجّل!', 'عشر دقائق من الحل أفضل من ساعة من التسويف.'],
  ['تمرين واحد فقط', 'ابدأ بتمرين واحد من منصة الأسطورة، والباقي يأتي وحده.'],
  ['آخر تنبيه اليوم', 'العلامة الكاملة تُصنع بالعادة اليومية. افتح المنصة وحلّ تمرينك.']
];
const REM_AT = [5, 10, 60, 120, 180];
let remTimers = [];
function remOn() { return localStorage.getItem('alo-remind') === '1'; }
function armReminders() {
  remTimers.forEach(clearTimeout); remTimers = [];
  if (!remOn() || !('Notification' in window) || Notification.permission !== 'granted') return;
  REM_AT.forEach((m, i) => remTimers.push(setTimeout(async () => {
    const [t, b] = REM_MSGS[i];
    try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) { reg.showNotification(t, { body: b, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'alo-rem-' + i, dir: 'rtl', lang: 'ar' }); return; } } catch (e) { /* احتياطي */ }
    try { new Notification(t, { body: b, icon: 'icon-192.png', dir: 'rtl', lang: 'ar' }); } catch (e) { toast(t + ' — ' + b); }
  }, m * 60000)));
}
async function toggleRemind() {
  if (remOn()) { localStorage.setItem('alo-remind', '0'); armReminders(); toast('أُوقف التذكير'); viewDash(); return; }
  if (!('Notification' in window)) { toast('متصفحك لا يدعم الإشعارات، ثبّت المنصة كتطبيق'); return; }
  const r = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (r !== 'granted') { toast('اسمح بالإشعارات من المتصفح ليعمل التذكير'); return; }
  localStorage.setItem('alo-remind', '1'); armReminders(); toast('فُعّل التذكير ✅ ستصلك تنبيهات بعد 5 د، 10 د، ساعة، ساعتين، 3 ساعات'); viewDash();
}
const disciplineBlock = () => `<section class="disc"><div><h3>${ic('shield', 20)} الأسطورة للانضباط</h3><p>تطبيق يحجب مواقع التواصل والتطبيقات الملهية في أوقات المراجعة، حتى تركّز على هدفك.</p><p class="meta">قريبًا على هاتفك — سيعلمك الأستاذ عند صدوره.</p></div>
  <div class="remind"><b>⏰ ذكّرني بتمرين اليوم</b><span>تنبيهات تحفيزية تصلك بعد 5 د ثم 10 د ثم ساعة ثم ساعتين ثم 3 ساعات من فتحك للمنصة.</span>
  <button class="btn ${remOn() ? '' : 'pri'}" style="width:auto" data-act="remind">${remOn() ? 'إيقاف التذكير' : 'فعّل التذكير'}</button></div></section>`;

/* ---------- لوحة التلميذ ---------- */
function viewDash() {
  const p = S.profile, done = getDone();
  const all = S.topics || [];
  const q = S.q.trim().toLowerCase();
  const isEx = (t) => t.kind === 'devoir' || t.kind === 'test';
  const exMode = S.sec === 'exams';
  const exCount = all.filter(isEx).length;
  const list = all.filter((t) => (exMode ? isEx(t) : !isEx(t)) && (S.kind === 'all' || (S.kind === 'fav' ? getFav().has(t.id) : t.kind === S.kind)) && (S.term === 'all' || (t.term || '') === S.term) && (exMode || S.unit === 'all' || sectionOf(t) === S.unit) && (!q || (t.title + ' ' + (t.year || '')).toLowerCase().includes(q)));
  const unitChips = exMode ? [] : UNIT_ORDER.map((k) => UNIT_NAMES[k]).filter((nm) => all.some((t) => !isEx(t) && sectionOf(t) === nm));
  const pct = all.length ? Math.round((all.filter((t) => done.has(t.id)).length / all.length) * 100) : 0;
  const kinds = exMode ? ['all', 'devoir', 'test'] : ['all', 'fav', ...Object.keys(KINDS).filter((k) => k !== 'devoir' && k !== 'test')];
  const st = touchStreak(), xp = st.xp || 0, fav = getFav(), lastId = localStorage.getItem('alostora_last_' + S.user.uid);
  const lastT = all.find((t) => t.id === lastId);
  root.innerHTML = `${demoBar()}${header(`${topNav()}<span class="chip">${esc(p.name)}</span>${logoutBtn}`)}
  <main class="wrap">
   <div class="toplogo"><img class="logo-badge" src="logo-h.png" alt="Alostoramath — الأستاذ بن شريف عبد الكريم"></div>
   <section class="greet">
     <div class="ring" style="--p:${pct}"><span>${pct}%</span></div>
     <div><h2>السلام عليكم، هنيئًا لك أول خطوات النجاح</h2><p class="bism">بسم الله بدأنا ....</p>
       <p><span class="chip gold">${LEVELS[p.level] || ''}</span> <span class="chip gold">${STREAMS[p.stream] || ''}</span></p>
       <div class="gstats"><span class="chip">🔥 ${st.streak || 1} يوم متتالٍ</span><span class="chip">⭐ ${xp} نقطة</span><span class="chip">🏅 المستوى ${Math.floor(xp / 100) + 1}</span></div>
       <p>${S.topics ? `أنجزتَ ${all.filter((t) => done.has(t.id)).length} من ${all.length} موضوعًا` : 'جارٍ تحميل مواضيعك…'}</p></div>
   </section>
   ${notesBox()}
   ${hwBanner()}
   ${subBanner(p)}
   ${honorBoard()}${disciplineBlock()}
   ${installCard()}
   ${lastT ? `<a class="continue" href="#/topic/${encodeURIComponent(lastT.id)}"><span>تابع من حيث توقفت</span><b>${esc(lastT.title)}</b></a>` : ''}
   ${vipBanner()}
   ${courseBanner(p)}
   <div class="promo"><div><b>خدمات خاصة بتلاميذ الأستاذ</b><span>حصة خاصة عن بُعد · نسخة من المؤلفات · خطة عمل لوحدة الدوال</span></div><a class="btn pri" style="width:auto;margin:0" href="#/services">اطلب الآن</a></div>
   <div class="maintabs"><button class="${exMode ? '' : 'on'}" data-act="sec" data-k="topics">📚 المواضيع والسلاسل</button><button class="${exMode ? 'on' : ''}" data-act="sec" data-k="exams">📝 الفروض والاختبارات${exCount ? ' (' + exCount + ')' : ''}</button></div>
   <div class="bar"><input id="q" type="search" placeholder="ابحث في المواضيع…" value="${esc(S.q)}">
     <div class="kinds">${kinds.map((k) => `<button class="${S.kind === k ? 'on' : ''}" data-act="kind" data-k="${k}">${k === 'all' ? 'الكل' : k === 'fav' ? '⭐ المفضلة' : KINDS[k]}</button>`).join('')}</div></div>
   ${exMode ? '' : `<div class="kinds terms"><span class="meta">الفصل:</span>${['all', 't1', 't2', 't3'].map((k) => `<button class="${S.term === k ? 'on' : ''}" data-act="term" data-k="${k}">${k === 'all' ? 'كل الفصول' : TERMS[k]}${k === 'all' ? '' : ' (' + all.filter((t) => (t.term || '') === k).length + ')'}</button>`).join('')}</div>`}
   ${unitChips.length ? `<div class="kinds units"><span class="meta">الوحدة:</span><button class="${S.unit === 'all' ? 'on' : ''}" data-act="unit" data-k="all">كل الوحدات</button>${unitChips.map((nm) => `<button class="${S.unit === nm ? 'on' : ''}" data-act="unit" data-k="${esc(nm)}">${esc(nm)}</button>`).join('')}</div>` : ''}
   <div id="grid">${
     !S.topics ? '<div class="grid"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>'
     : exMode ? ['t1', 't2', 't3', ''].map((tk, si) => { const items = list.filter((t) => (t.term || '') === tk); if (!items.length && tk === '') return ''; return `<details class="secb c${si % 8}" open><summary><span class="sn">${si + 1}</span><b>${tk ? 'فروض واختبارات ' + TERMS[tk] : 'فروض واختبارات أخرى'}</b><span class="cnt">${items.length}</span></summary>${items.length ? `<div class="grid">${items.map((t) => card(t, done, fav)).join('')}</div>` : '<div class="empty">ستُضاف قريبًا.</div>'}</details>`; }).join('')
     : list.length ? sections(list).map(([name, items], si) => `<details class="secb c${si % 8}" open><summary><span class="sn">${si + 1}</span><b>${esc(name)}</b><span class="cnt">${items.length}</span></summary><div class="grid">${items.map((t) => card(t, done, fav)).join('')}</div></details>`).join('')
     : `<div class="empty">${all.length ? 'لا نتائج مطابقة.' : 'لم تُضف مواضيع لشعبتك بعد، سيعلمك الأستاذ عند نشرها.'}</div>`
   }</div>
  </main>${footer()}`;
  armReminders();
  acts({ remind: toggleRemind, reqvip: reqVip, reqcourse: reqCourse, logout: doLogout, install: () => installEv ? installEv.prompt() : (isIos() ? toast('اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»') : toast('افتح قائمة Chrome ⋮ ثم اختر «تثبيت التطبيق»')), kind: (el) => { S.kind = el.dataset.k; viewDash(); }, term: (el) => { S.term = el.dataset.k; viewDash(); }, unit: (el) => { S.unit = el.dataset.k; viewDash(); }, sec: (el) => { S.sec = el.dataset.k; S.kind = 'all'; S.unit = 'all'; viewDash(); } });
  const qi = root.querySelector('#q');
  qi.addEventListener('input', () => { S.q = qi.value; const pos = qi.selectionStart; viewDash(); const n = root.querySelector('#q'); n.focus(); n.setSelectionRange(pos, pos); });
}

/* ---------- خانة إشعارات التلميذ: ما الذي تم قبوله/فتحه ---------- */
function notesBox() {
  const L = (S.notes || []).filter((n) => !isHw(n)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  if (!L.length) return '';
  return `<div class="notesbox"><div class="nbh"><b>🔔 إشعاراتك</b><span class="meta">آخر ما تم قبوله وفتحه لك</span></div>
   ${L.map((n) => `<div class="noteItem"><span class="nok">✓</span><div class="grow"><span>${esc(n.text)}</span><small class="meta">${fmtDate(n.createdAt)}</small></div></div>`).join('')}</div>`;
}

/* ---------- واجباتي المنزلية ---------- */
const hwState = (n) => { const rs = hwReqs(n); return !rs.length ? ['pending', 'لم ترسل حلك بعد'] : rs.every((r) => r.status === 'done') ? ['approved', 'راجعه الأستاذ'] : ['approved', 'وصل حلك إلى الأستاذ']; };
function hwBanner() {
  const L = hwTodo(); if (!L.length) return '';
  const n = L[0];
  return `<a class="promo hwb" href="#/hw/${encodeURIComponent(n.id)}"><div><b>📬 ${n.read ? 'واجب منزلي ينتظر حلك' : 'وصلك واجب منزلي جديد'}: ${esc(n.title)}</b><span>${esc(n.message)}</span></div><span class="btn pri">افتح الواجب</span></a>${L.length > 1 ? `<p class="meta" style="margin:-6px 6px 14px"><a href="#/homework">لديك ${L.length} واجبات لم ترسل حلها</a></p>` : ''}`;
}
const pageHead = (back, title) => `${demoBar()}${header(`${topNav()}<span class="chip">${esc(S.profile.name)}</span>${logoutBtn}`)}<main class="wrap"><div class="vh"><a class="btn sm" href="${back}">${ic('back', 16)} ${back === '#/' ? 'الرئيسية' : 'واجباتي'}</a><h1 style="margin-top:14px">${title}</h1>`;
function viewHomework() {
  const L = S.notes.filter(isHw);
  root.innerHTML = `${pageHead('#/', 'واجباتي المنزلية')}</div>
   <div class="list">${L.map((n) => { const [c, t] = hwState(n); return `<a class="item hwi" href="#/hw/${encodeURIComponent(n.id)}"><div class="grow"><b>${n.read ? '' : '🔴 '}${esc(n.title)}</b><small>${esc(n.message)}</small></div><span class="st ${c}">${t}</span><small>${fmtDate(n.createdAt)}</small></a>`; }).join('') || '<div class="empty">لا واجبات بعد. يظهر هنا كل واجب يرسله إليك الأستاذ.</div>'}</div></main>${footer()}`;
  acts({ logout: doLogout });
}
const linkify = (s) => esc(s).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>');
function viewHw(id) {
  const n = S.notes.find((x) => x.id === id && isHw(x));
  if (!n) { // قد لا تكون الإشعارات وصلت بعد
    root.innerHTML = `${pageHead('#/homework', 'الواجب المنزلي')}</div><div class="empty">جارٍ فتح الواجب…</div></main>`; acts({ logout: doLogout });
    setTimeout(() => { if (location.hash === '#/hw/' + encodeURIComponent(id)) { if (S.notes.some((x) => x.id === id)) viewHw(id); else location.hash = '#/homework'; } }, 2500);
    return;
  }
  if (!n.read && !S.offline) { n.read = true; backend.markRead(n.id).catch(() => {}); }
  const rs = hwReqs(n), [c, st] = hwState(n), t = (S.topics || []).find((x) => x.id === n.topicId), dk = 'alo-draft-' + id;
  root.innerHTML = `${pageHead('#/homework', esc(n.title))}<span class="st ${c}">${st}</span> <small class="meta">${fmtDate(n.createdAt)}</small></div>
   <div class="panel hwp"><h3>رسالة الأستاذ</h3><p>${linkify(n.message)}</p>
    ${t ? `<a class="btn pri" href="#/topic/${encodeURIComponent(t.id)}">${ic('file')} افتح موضوع الواجب</a>` : '<p class="meta">الموضوع غير متاح الآن. راجع الأستاذ.</p>'}</div>
   ${rs.length ? `<div class="panel hwp"><h3>ما أرسلته</h3>${rs.map((r) => `<div class="hws">${linkify(r.message)}<small class="meta">${fmtDate(r.createdAt)}</small></div>`).join('')}</div>` : ''}
   <form class="panel hwp" id="hwf"><h3>${rs.length ? 'أرسل إضافة أو تصحيحًا' : 'أرسل حلك إلى الأستاذ'}</h3>
    <label for="hwt">حلك</label><textarea id="hwt" name="message" required minlength="2" maxlength="20000" placeholder="اكتب خطوات الحل والنتائج. ويمكنك لصق رابط صورة حلك من Google Drive."></textarea>
    <button class="btn pri">إرسال الحل</button></form></main>${footer()}`;
  acts({ logout: doLogout });
  root.querySelectorAll('.hws,.hwp p').forEach(typeset);
  const f = root.querySelector('#hwf'), ta = f.message, btn = f.querySelector('button');
  try { ta.value = localStorage.getItem(dk) || ''; } catch (e) { /* لا مسودة */ }
  ta.addEventListener('input', () => { try { localStorage.setItem(dk, ta.value); } catch (e) { /* لا مسودة */ } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = ta.value.trim(); if (!message) return;
    btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
    const slow = setTimeout(() => toast('الاتصال ضعيف. أبقِ هذه الصفحة مفتوحة حتى يصل حلك.', 'err'), 12000);
    try {
      const r = { uid: S.user.uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: HW + n.id, message };
      await sendReq(r);
      S.reqs = [{ ...r, id: 'l' + Date.now(), status: 'new', createdAt: Date.now() }, ...S.reqs];
      localStorage.removeItem(dk); saveOffline(S.user.uid, S);
      toast('✅ وصل حلك إلى الأستاذ', 'ok');
      if (!rs.length) addXp(30, 'إرسال واجب منزلي');
      if (location.hash === '#/hw/' + encodeURIComponent(id)) viewHw(id);
    } catch (er) { toast(er.message === OFF_MSG ? 'لا يوجد اتصال. حلك محفوظ هنا، أرسله عند عودة الإنترنت.' : arErr(er), 'err'); btn.disabled = false; btn.textContent = 'إرسال الحل'; }
    clearTimeout(slow);
  });
}

/* ---------- الاشتراك ---------- */
function subBanner(p) {
  if (!p || p.preview) return '';
  const s = sub(p);
  if (s.paid) return `<a class="subbar ok" href="#/subscribe"><span>✅ اشتراكك مفعّل — حتى ${fmtDate(s.until)}</span><b>${s.daysLeft} يومًا متبقية</b></a>`;
  if (s.trial) return `<a class="subbar trial" href="#/subscribe"><span>🎁 فترة تجريبية مجانية — متبقٍّ ${s.daysLeft} يومًا</span><b>فعّل اشتراكك</b></a>`;
  return `<a class="subbar exp" href="#/subscribe"><span>⛔ انتهت فترتك التجريبية — المحتوى مقفل</span><b>فعّل الآن</b></a>`;
}
function subWall(ctx) {
  const s = sub(S.profile);
  const head = s.expired ? 'انتهت فترتك التجريبية' : 'فعّل اشتراكك';
  return `<div class="panel subwall" style="max-width:560px;margin:24px auto">
    <div style="font-size:2.4em;line-height:1;text-align:center">${ic('lock', 44)}</div>
    <h3 style="text-align:center;margin:6px 0">${head}</h3>
    <p style="text-align:center">اشترك ${ctx} — <b>${SUB_PRICE}</b> لكل فصل دراسي (${TERM_DAYS} يومًا).</p>
    <ol class="help" style="padding-right:22px;line-height:2.1;margin:14px 0">
      <li>ادفع <b>${SUB_PRICE}</b> عبر <b>BaridiMob</b> أو <b>CCP</b> إلى حساب الأستاذ.</li>
      <li>أرسل إشعار الدفع للأستاذ عبر <a href="${LINKS.fb}" target="_blank" rel="noopener">صفحتنا</a> أو تيليغرام.</li>
      <li>يصلك <b>رمز تفعيل</b>، أدخله هنا فيُفعَّل اشتراكك فورًا.</li>
    </ol>
    <form id="rdm" class="row2" style="grid-template-columns:1fr auto;gap:10px;align-items:end">
      <div><label>رمز التفعيل</label><input name="code" placeholder="ALO-XXXX-XXXX" dir="ltr" autocomplete="off" style="text-align:center;text-transform:uppercase" required></div>
      <button class="btn pri" style="width:auto">تفعيل</button>
    </form>
    <p class="help" style="text-align:center;margin-top:12px">ليس لديك رمز؟ <a href="#/services">اطلب حصة أو تواصل مع الأستاذ</a></p>
  </div>`;
}
function wireRedeem() {
  acts({ logout: doLogout, reqvip: reqVip });
  const f = root.querySelector('#rdm');
  if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = f.code.value.trim();
    if (!code) return;
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = '…';
    try {
      const until = await backend.redeemCode(S.user.uid, code);
      S.profile.subUntil = until;
      toast('🎉 تم تفعيل اشتراكك — مفعّل حتى ' + fmtDate(until), 'ok');
      location.hash = '#/'; render();
    } catch (err) { toast(arErr(err), 'err'); btn.disabled = false; btn.textContent = 'تفعيل'; }
  });
}
function viewSubscribe() {
  const p = S.profile;
  root.innerHTML = `${demoBar()}${header(`${topNav()}<span class="chip">${esc(p.name)}</span>${logoutBtn}`)}
   <main class="wrap"><div class="vh"><a class="btn sm" href="#/">${ic('back', 16)} الرئيسية</a><h1 style="margin-top:14px">الاشتراك</h1></div>
   ${subBanner(p)}
   ${subWall('في منصة الأسطورة')}</main>${footer()}`;
  wireRedeem();
}

/* ---------- عارض الموضوع ---------- */
function viewTopic(id) {
  const all = S.topics, i = all.findIndex((t) => t.id === id);
  if (i < 0) { location.hash = '#/'; return; }
  if (S.curTopic !== id) { S.curTopic = id; S.vtab = 'st'; }
  const t = all[i], done = getDone();
  if (t.locked) {
    root.innerHTML = `${demoBar()}${header(`${topNav()}<span class="chip">${esc(S.profile.name)}</span>${logoutBtn}`)}
    <main class="wrap"><div class="vh"><a class="btn sm noprint" href="#/">${ic('back', 16)} كل المواضيع</a>
     <h1 style="margin-top:14px">${esc(t.title)}</h1>${STAMP}</div>
     <div class="panel" style="max-width:520px;margin:24px auto;text-align:center">
      <div style="font-size:2.4em;line-height:1">${ic('lock', 44)}</div>
      <h3>هذا الموضوع مقفل</h3>
      <p>يُفتح لك من الأستاذ بعد حضورك الحصة. يفتحه من لوحته مباشرةً.</p>
      <button class="btn pri" style="width:auto" data-act="reqvip">${ic('key', 16)} اطلب الفتح من الأستاذ</button>
     </div></main>${footer()}`;
    acts({ reqvip: reqVip, logout: doLogout });
    return;
  }
  const sb = sub(S.profile);
  if (!sb.active && !S.profile.preview) {
    root.innerHTML = `${demoBar()}${header(`${topNav()}<span class="chip">${esc(S.profile.name)}</span>${logoutBtn}`)}
    <main class="wrap"><div class="vh"><a class="btn sm noprint" href="#/">${ic('back', 16)} كل المواضيع</a>
     <h1 style="margin-top:14px">${esc(t.title)}</h1></div>
     ${subWall('لفتح هذا الموضوع وكامل المنصة')}</main>${footer()}`;
    wireRedeem();
    return;
  }
  const hw = S.notes.find((n) => isHw(n) && n.topicId === id), todo = hw && !hwReqs(hw).length;
  const showSol = S.vtab === 'sol';
  const unlocked = !!S.shown[id] || getUnlocked().has(id) || !(t.quiz && t.quiz.length);
  localStorage.setItem('alostora_last_' + S.user.uid, id);
  const fav = getFav().has(id);
  const prev = all[i - 1], next = all[i + 1];
  root.innerHTML = `${demoBar()}${header(`${topNav()}<span class="chip">${esc(S.profile.name)}</span>${logoutBtn}`)}
  <main class="wrap">
   <div class="vh"><a class="btn sm noprint" href="#/">${ic('back', 16)} كل المواضيع</a>
     <div style="margin-top:14px"><span class="tag ${t.kind}">${KINDS[t.kind] || ''}</span> <span class="chip gold">${goldText(t)}</span>${t.term ? ` <span class="meta chip">${TERMS[t.term] || ''}</span>` : ''}</div>
     <h1>${esc(t.title)}</h1><div class="titlestamp">${t.access === 'vip' ? STAMP : ''}${dateStamp(t)}</div></div>
   <div class="vtabs"><button class="btn ${showSol ? '' : 'on'}" data-act="tab" data-t="st">${ic('file')} نص الموضوع</button>
     <button class="btn ${showSol ? 'on' : ''}" data-act="tab" data-t="sol">${ic('book')} الحل المفصّل ${unlocked && !todo ? '' : ic('lock', 15)}</button>
     <span class="sp"></span>
     <button class="btn" data-act="fav">${ic('star')} ${fav ? 'في المفضلة' : 'أضف للمفضلة'}</button>
     <button class="btn" data-act="exam">${ic('timer')} وضع الاختبار</button>
     <button class="btn" data-act="done">${ic('check')} ${done.has(id) ? 'تمّت مراجعته' : 'علّمه كمُنجَز'}</button></div>
   ${hw ? `<a class="promo hwb noprint" href="#/hw/${encodeURIComponent(hw.id)}"><div><b>📬 واجب منزلي من الأستاذ</b><span>${esc(hw.message)}</span></div><span class="btn sm pri">${todo ? 'أرسل حلك' : '✓ أرسلتَ حلك'}</span></a>` : ''}
   ${S.timer && S.timer.id === id ? '<div class="timerbar">⏱ الوقت المتبقي: <b id="tm">--:--:--</b> <button class="btn sm" data-act="stopt">إيقاف</button></div>' : ''}
   ${showSol && todo ? `<div class="doc quiz" style="text-align:center"><h3>الحل يُفتح بعد أن ترسل حلك</h3><p class="meta">هذا الموضوع واجب منزلي. أرسل محاولتك للأستاذ أولًا.</p><a class="btn pri" style="width:auto" href="#/hw/${encodeURIComponent(hw.id)}">أرسل حلك</a></div>`
     : showSol && !unlocked ? quizHtml(t)
     : `<div class="pdfbar noprint"><button class="btn sm" data-act="zout" aria-label="تصغير">${ic('minus')}</button><b id="zl">${Math.round(S.zoom * 100)}%</b><button class="btn sm" data-act="zin" aria-label="تكبير">${ic('plus')}</button><span class="sp"></span><button class="btn sm pri" data-act="pdf">${ic('dl')} تحميل PDF محمي</button></div>
     <article class="doc pdfview" id="doc" style="--z:${S.zoom};--wm:${wmUrl()}">${paperHtml(renderRich(showSol ? t.solution : t.statement), t) || '<p class="meta">لا يوجد محتوى نصي هنا.</p>'}
        ${(showSol ? t.solutionUrl : t.statementUrl) ? `<p><a class="btn" target="_blank" rel="noopener" href="${esc(showSol ? t.solutionUrl : t.statementUrl)}">فتح الملف المرفق (PDF)</a></p>` : ''}</article>`}
   <div class="nav2 noprint">${next ? `<a class="btn" href="#/topic/${encodeURIComponent(next.id)}">← ${esc(next.title.slice(0, 30))}</a>` : '<span></span>'}${prev ? `<a class="btn" href="#/topic/${encodeURIComponent(prev.id)}">${esc(prev.title.slice(0, 30))} →</a>` : '<span></span>'}</div>
  </main>${footer()}`;
  lazyTypeset(root.querySelector('#doc'));
  if (showSol && !unlocked && !todo) typeset(root.querySelector('.quiz'));
  window.scrollTo(0, 0);
  startTimer(id);
  acts({
    logout: doLogout,
    tab: (el) => { S.vtab = el.dataset.t; viewTopic(id); },
    zin: () => { S.zoom = Math.min(1.6, +(S.zoom + 0.1).toFixed(2)); viewTopic(id); },
    zout: () => { S.zoom = Math.max(0.7, +(S.zoom - 0.1).toFixed(2)); viewTopic(id); },
    pdf: () => pdfDialog(t),
    install: () => installEv ? installEv.prompt() : (isIos() ? toast('اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»') : toast('افتح قائمة Chrome ⋮ ثم اختر «تثبيت التطبيق»')),
    fav: () => { const f = getFav(); f.has(id) ? f.delete(id) : f.add(id); setFav(f); viewTopic(id); },
    exam: () => { S.timer = { id, end: Date.now() + 210 * 60000 }; S.vtab = 'st'; viewTopic(id); },
    stopt: () => { S.timer = null; viewTopic(id); },
    submitq: () => gradeQuiz(t),
    done: () => { const d = getDone(); if (d.has(id)) d.delete(id); else { d.add(id); addXp(20, 'مراجعة موضوع'); } setDone(d); viewTopic(id); }
  });
}

function startTimer(id) {
  clearInterval(S.tmi);
  const el = root.querySelector('#tm');
  if (!el || !S.timer || S.timer.id !== id) return;
  const tick = () => {
    const left = Math.max(0, S.timer.end - Date.now()), p = (n) => String(n).padStart(2, '0');
    el.textContent = p(Math.floor(left / 3600000)) + ':' + p(Math.floor(left / 60000) % 60) + ':' + p(Math.floor(left / 1000) % 60);
    if (!left) { clearInterval(S.tmi); S.timer = null; toast('انتهى وقت الاختبار! سلّم ورقتك وراجع الحل.'); }
  };
  tick(); S.tmi = setInterval(tick, 1000);
}

/* ---------- اختبار الاستعداد قبل إظهار الحل ---------- */
const PASS = 4;
function shuffle(a) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
const inl = (s) => renderRich(s).replace(/^<p>|<\/p>$/g, '');
function quizHtml(t) {
  if (!S.qz || S.qz.id !== t.id) S.qz = { id: t.id, order: t.quiz.map((q) => shuffle(q.o.map((_, i) => i))), res: null };
  const r = S.qz.res;
  return `<div class="doc quiz"><div style="text-align:center"><div style="font-size:2.4rem">🧠</div><h3 style="color:var(--gold);margin:.2em 0">اختبار الاستعداد قبل الحل</h3>
   <p class="meta">أجب عن ${t.quiz.length} أسئلة من الموضوع نفسه. تحتاج ${PASS} إجابات صحيحة على الأقل لتفتح الحل المفصّل، فهذا دليل أنك حاولت فعلًا.</p></div>
   ${r ? `<div class="${r.ok ? 'note' : 'err'}" style="text-align:center">${r.ok ? 'أحسنت!' : 'نتيجتك ' + r.n + ' من ' + t.quiz.length + '. عُد إلى نص الموضوع وحاول مرة أخرى ثم أعد الاختبار.'}</div>` : ''}
   ${t.quiz.map((q, qi) => `<div class="qq"><b>${qi + 1}) ${inl(q.q)}</b>${S.qz.order[qi].map((oi) => `<label class="opt"><input type="radio" name="q${qi}" value="${oi}"><span>${inl(q.o[oi])}</span></label>`).join('')}</div>`).join('')}
   <div style="text-align:center"><button class="btn pri" style="width:auto" data-act="submitq">تحقّق من إجاباتي</button></div></div>`;
}
function gradeQuiz(t) {
  let n = 0;
  t.quiz.forEach((q, qi) => { const c = root.querySelector(`input[name=q${qi}]:checked`); if (c && Number(c.value) === q.a) n++; });
  const ok = n >= PASS;
  if (ok) {
    const u = getUnlocked(); u.add(t.id); localStorage.setItem(unlockKey(), JSON.stringify([...u])); S.shown[t.id] = true; S.qz = null;
    addXp(50, 'فتح الحل بعد المحاولة');
  } else S.qz = { id: t.id, order: t.quiz.map((q) => shuffle(q.o.map((_, i) => i))), res: { ok, n } };
  viewTopic(t.id);
}

/* ---------- الخدمات ---------- */
async function viewServices() {
  const p = S.profile;
  root.innerHTML = `${demoBar()}${header(`${topNav()}<span class="chip">${esc(p.name)}</span>${logoutBtn}`)}
  <main class="wrap"><div class="vh"><a class="btn sm" href="#/">← الرئيسية</a><h1>خدمات الأستاذ لتلاميذه</h1><p class="meta">اختر الخدمة واكتب طلبك، وسيتواصل معك الأستاذ بعد مراجعته.</p></div>
  <div class="svc">${Object.entries(REQ_TYPES).map(([k, v]) => `<form class="panel" data-type="${k}"><h3 style="margin-top:0;color:var(--gold)">${{ course: '🔓', zoom: '🎥', books: '📚', plan: '🗺️' }[k] || '📩'} ${v}</h3>
    <p class="meta">${{ course: 'اطلب من الأستاذ فتح مواضيع الدورة الحصرية لحسابك، ويصلك إشعار عند فتحها.', zoom: 'حصة فردية أو لمجموعة صغيرة عبر زوم، تحدد فيها الدرس والوقت المناسب.', books: 'اطلب نسخة من مجلات الأستاذ وسلاسله وكتبه، واذكر العنوان الذي تريده.', plan: 'اذكر الوحدة (مثلًا الدوال الأسية واللوغاريتمية) ومستواك، فتصلك خطة عمل ومنهجية دراسة.' }[k] || ''}</p>
    <label>رسالتك</label><textarea name="message" required minlength="6" placeholder="${{ course: 'اسمك، والدورة التي تريد فتحها…', zoom: 'الدرس المطلوب، الأيام والساعات المناسبة…', books: 'عنوان المجلة أو الكتاب المطلوب…', plan: 'الوحدة التي تريد خطة لها ومستواك الحالي…' }[k] || 'اكتب طلبك…'}"></textarea>
    <label>هاتفك للتواصل</label><input name="phone" type="tel" dir="ltr" style="text-align:right" value="${esc(p.phone || '')}">
    <button class="btn pri">إرسال الطلب</button></form>`).join('')}</div>
  <h3 style="margin-top:34px">طلباتي</h3><div class="list" id="myreq"><div class="skel"></div></div>
  <div class="banner"><b>تابع الأستاذ على صفحاته</b>${socials()}</div></main>${footer()}`;
  acts({ logout: doLogout, install: () => installEv ? installEv.prompt() : (isIos() ? toast('اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»') : toast('افتح قائمة Chrome ⋮ ثم اختر «تثبيت التطبيق»')) });
  root.querySelectorAll('form[data-type]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)); const btn = f.querySelector('button'); btn.disabled = true;
    try { await sendReq({ uid: S.user.uid, name: p.name, email: S.user.email, phone: (d.phone || '').trim(), type: f.dataset.type, message: d.message.trim() }); toast('✅ تم إرسال طلبك بنجاح — بعد قبوله من الأستاذ سيصلك إشعار ويُفتح لك الموضوع', 'ok'); viewServices(); }
    catch (er) { toast(arErr(er), 'err'); btn.disabled = false; }
  }));
  try {
    const rs = (S.offline ? S.reqs : await backend.myRequests(S.user.uid)).filter((r) => !isHwReq(r));
    const box = root.querySelector('#myreq');
    if (box) box.innerHTML = rs.length ? rs.map((r) => `<div class="item"><div class="grow"><b>${esc(REQ_LABEL(r.type))}</b><small>${esc(r.message)}</small></div><span class="st ${r.status === 'done' ? 'approved' : 'pending'}">${r.status === 'done' ? 'تمت المعالجة' : 'قيد الانتظار'}</span><small>${fmtDate(r.createdAt)}</small></div>`).join('') : '<div class="empty">لا طلبات بعد.</div>';
  } catch (e) { const box = root.querySelector('#myreq'); if (box) box.innerHTML = ''; }
}

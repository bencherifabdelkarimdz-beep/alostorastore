import { backend as server, STREAMS, LEVELS, KINDS, TERMS, LINKS, REQ_TYPES, REQ_LABEL, HW, isHwReq, solAsk, ASK, COURSES, streamsForLevel, renderRich, typeset, esc, toast, arErr, fmtDate, subInfo, TERM_DAYS, SUB_PRICE, TRIAL_DAYS, UNIT_NAMES } from './core.js';
import { titleHtml, numText } from './names.js';
import { curriculum, unitsIn, findUnit, place, scopeOf, SCOPE_NAMES, TERM_KEYS, weekAt, termAt, weeksText, shelf, BOXES, BAC_BOXES, BAC_TERM, FUNC_BOXES, FUNC_TERM } from './curriculum.js';
import { parseCode, findByCode, keepCode, keptCode } from './rumuz.js';
import { FIELDS, PAPERS as WITH_PAPER, fieldName, markOf, showMark, isDob, packDob, parseBareme, CLS, parseJoin } from './marks.js';
import { packDev, thisDevice, trusted, devCode, DEV, NOID, isDevReq } from './device.js';
import { discOf, isOut, showDay, WHY, RULE, MAX_HW, MAX_ABS } from './disc.js';
import { saveOffline, loadOffline, clearOffline } from './offline.js';
import { syncProgress, touchProgress, stopProgress } from './progress.js';
import { report, watchErrors, repair } from './errors.js';
import { bookOf, bookHtml, mountBook, pageJpeg, leaves } from './book.js';
import { KUTUB, KGROUPS, FOR, forStream, topicOf, orderText, ordered } from './kutub.js';
import { pushCard, pushSwitch, wirePush, refreshPush, leavePush } from './push.js';
import { doInstall, installCard, canPrompt, inAppBar, installHtml, wireInstall, checkHtml, runCheck, adoptDevice, leaveInstall } from './install.js';

const root = document.getElementById('app');
// رابط مباشر لتسجيل مستوى معين: ?level=2as
const LVL0 = ((l) => (LEVELS[l] ? l : ''))(new URLSearchParams(location.search).get('level'));
const S = { openU: {}, user: null, profile: null, topics: null, kind: 'all', q: '', utab: {}, route: '', homeY: 0, tab: LVL0 ? 'up' : 'in', lvl: LVL0 || '3as', ready: false, vtab: 'st', shown: {}, busy: false, err: '', loadingTopics: false, zoom: 1, notes: [], reqs: [], offline: false, offNow: 0, fast: false };
// الفتح الفوري (openFast) يعرض النسخة المحفوظة قبل أن يؤكد الخادم الحساب. كل طلب إلى الخادم في هذه الثواني ينتظر التأكيد بدل أن يُرفض
let signedIn; const signed = new Promise((ok) => { signedIn = ok; });
const NOW = ['onAuth', 'signOut', 'watchNotifications', 'resetDemo'];
const backend = new Proxy(server, { get: (o, k) => (typeof o[k] !== 'function' || NOW.includes(k) ? o[k] : (...a) => (S.fast ? signed.then(() => o[k](...a)) : o[k](...a))) });
const demo = backend.mode === 'demo';
// نسخة متجر Google Play: يفتحها التطبيق بالرابط ?app=play. دخول وقراءة فقط، بلا سعر ولا رمز تفعيل ولا روابط إلى صفحات البيع،
// لأن سياسة المتجر تمنع توجيه المستخدم إلى دفع خارج نظامه. تُحفظ في الجلسة لا في الجهاز: التطبيق ومتصفح Chrome يتقاسمان التخزين نفسه
const PLAY = (() => { const on = new URLSearchParams(location.search).get('app') === 'play'; try { if (on) sessionStorage.setItem('alo-app', 'play'); return on || sessionStorage.getItem('alo-app') === 'play'; } catch (e) { return on; } })();
// المتوسط يبقى على الموقع: وجوده في المتجر يعني جمهورا دون 13 سنة وشروطا أخرى
const levelOpts = (cur) => Object.entries(LEVELS).filter(([k]) => !PLAY || !k.endsWith('am')).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join('');
const sub = (p) => subInfo(p, S.offline || S.fast ? S.offNow : Date.now());
const OFF_MSG = 'لا يوجد اتصال بالإنترنت. اتصل ثم أعد المحاولة.';
const sendReq = (r) => (S.offline || navigator.onLine === false ? Promise.reject(new Error(OFF_MSG)) : backend.createRequest(r));

const doneKey = () => 'alostora_done_' + (S.user ? S.user.uid : '');
const getDone = () => { try { return new Set(JSON.parse(localStorage.getItem(doneKey()) || '[]')); } catch (e) { return new Set(); } };
const setDone = (set) => { localStorage.setItem(doneKey(), JSON.stringify([...set])); touchProgress(); };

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
const saveStats = (s) => { localStorage.setItem(stKey(), JSON.stringify(s)); touchProgress(); };
const dayNum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
function touchStreak() {
  const s = getStats(), today = dayNum();
  if (s.last !== today) { s.streak = s.last === today - 1 ? (s.streak || 0) + 1 : 1; s.last = today; saveStats(s); }
  return s;
}
function addXp(n, why) { const s = getStats(); const before = Math.floor((s.xp || 0) / 100); s.xp = (s.xp || 0) + n; saveStats(s); toast('+' + n + ' نقطة خبرة · ' + why); if (Math.floor(s.xp / 100) > before) toast('🎉 ارتقيتَ إلى المستوى ' + (Math.floor(s.xp / 100) + 1)); }
const favKey = () => 'alostora_fav_' + (S.user ? S.user.uid : '');
const getFav = () => { try { return new Set(JSON.parse(localStorage.getItem(favKey()) || '[]')); } catch (e) { return new Set(); } };
const setFav = (set) => { localStorage.setItem(favKey(), JSON.stringify([...set])); touchProgress(); };
const unlockKey = () => 'alostora_unlock_' + (S.user ? S.user.uid : '');
const getUnlocked = () => { try { return new Set(JSON.parse(localStorage.getItem(unlockKey()) || '[]')); } catch (e) { return new Set(); } };

/* شعار الأستاذ قبل كل تمرين (ليس علامة مائية)؛ وإن لم توجد عناوين تمارين فثلاث مرات في الوسط */
const IC = {
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  open: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.6-2"/>',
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
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  pen: '<path d="m4 20 1-5L16 4l4 4L9 19z"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 3 9 3 12 0v-5"/>',
  fwd: '<path d="m15 5-7 7 7 7"/>',
  home: '<path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  inbox: '<path d="M4 13 6.5 5h11L20 13v6H4z"/><path d="M4 13h5l1 3h4l1-3h5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>'
};
const ic = (n, s = 18) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const STAMP = '<span class="stamp">حصريات الأسطورة</span>';
/* الختم الرسمي: مستطيل أحمر أسفل كل ورقة، خارج نص التمرين والحل */
const SEAL = '<span class="seal">مواضيع الأستاذ<b>بن شريف عبد الكريم</b></span>';
/* ختم تاريخ النشر بالأحمر: يُؤخذ من createdAt (لا يتغيّر عند تعديل الموضوع) فيبقى تاريخ الختم الأصلي */
function fmtPub(t) {
  const v = (t && (t.stampAt || t.createdAt)) || 0;
  if (!v) return '';
  const d = new Date(v), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const dateStamp = (t) => { const s = fmtPub(t); return s ? `<span class="dstamp"><i>نُشر</i><bdi dir="ltr">${s}</bdi></span>` : ''; };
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
/* نسخة من هذه؟ يُكتب حساب التلميذ في تذييل كل ورقة بدل العلامة المائية */
const copyOf = () => { const p = S.profile || {}; return p.preview ? '' : (S.user && S.user.email) || p.email || p.name || ''; };
/* عارض بشكل ورقة PDF: كل تمرين في صفحة مستقلة برأسها (الشعار + الختم) وتذييلها */
// موضوع بنسختين من صفحاته: تُعرض النسخة التي اختارها التلميذ من زر «الخط»
const bkPick = (html) => (paper() === 'note' && bookOf(html, 1)) || bookOf(html);
function paperHtml(html, t) {
  const bk = bkPick(html);
  if (bk) return bookHtml(bk, copyOf());
  const vip = t.access === 'vip';
  const re = /<h[1-6][^>]*>(?:(?!<\/h[1-6]>)[\s\S])*?(?:تمرين|التمرين)/g;
  const idx = []; let m;
  while ((m = re.exec(html))) idx.push(m.index);
  let parts;
  if (!idx.length) parts = [html];
  else { parts = []; idx.forEach((s, i) => parts.push(html.slice(i ? s : 0, idx[i + 1] ?? html.length))); }
  const n = parts.length;
  const ds = dateStamp(t), who = copyOf();
  const head = `<div class="sh-head"><img src="logo-h.png" alt="الأسطورة" decoding="async">${vip ? STAMP : ''}</div>`;
  return parts.map((p, i) => `<section class="sheet">${head}${i === 0 ? `<h2 class="sh-title">${esc(t.title)}</h2>${ds ? `<div class="sh-stampline">${ds}</div>` : ''}` : ''}<div class="sh-body">${p.replace(/<h[345]>\s*(التمرين\s*\d+)\s*(?:—|-)?\s*([\s\S]*?)<\/h[345]>/, (x, a, b) => '<div class="exh"><span class="exn">' + a + '</span><span class="exs">' + b + '</span></div>')}</div><div class="sh-sign">${SEAL}<img class="khatm" src="khatm.png" alt="ختم alostoramath" decoding="async"></div>
    <div class="sh-foot"><span>${who ? `نسخة <bdi dir="ltr">${esc(who)}</bdi>` : 'Alostoramath'}</span><span>صفحة <bdi dir="ltr">${i + 1} / ${n}</bdi></span></div></section>`).join('');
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
if ('serviceWorker' in navigator) { // قد ينتهي تحميل الصفحة قبل أن تجهز خلفية البيانات، فلا ننتظر حدث load بعد وقوعه
  const reg = () => navigator.serviceWorker.register('sw.js').catch(() => {});
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
}
{ let n = 0; const tk = setInterval(() => { if (window.renderMathInElement || ++n > 40) { clearInterval(tk); typeset(document.querySelector('.math-bg')); } }, 250); }

const header = (right) => `<header class="top"><div class="wrap">
  <a class="brand" href="#/"><img class="logo-badge logo-wide" src="logo-h.png" alt="Alostoramath — الأستاذ بن شريف عبد الكريم" height="58"><span class="brandtxt"><b>منصة الأسطورة</b></span></a>
  <span class="sp"></span>${right || ''}</div></header>`;
// قسم السنة الثانية ثانوي
const Y2 = '2as';
// أيقونات الشريط السفلي ومربعات الرئيسية: صور ثلاثية الأبعاد (nav-*.webp)
const n3 = (k) => `<img class="n3" src="nav-${k}.webp" width="48" height="48" alt="">`;
const NAV = [['#/', 'home', 'الرئيسية'], ['#/plan', 'plan', 'الأقسام'], ['#/mine', 'mine', 'حصرياتي'], ['#/all', 'books', 'الكتب'], ['#/me', 'me', 'حسابي']];
const navOn = (h) => { const r = location.hash || '#/'; return h === '#/' ? r === '#/' : h === '#/plan' ? /^#\/(plan|unit|term)/.test(r) : h === '#/me' ? /^#\/(me|homework|hw|services|subscribe)/.test(r) : r.startsWith(h); };
const navLinks = () => NAV.map(([h, i, t]) => `<a href="${h}" ${navOn(h) ? 'aria-current="page"' : ''}>${n3(i)}<span>${t}</span>${h === '#/me' && hwTodo().length ? `<b class="nb">${hwTodo().length}</b>` : ''}</a>`).join('');
const topNav = () => `<nav class="topnav" aria-label="أقسام المنصة">${navLinks()}</nav><button class="btn sm" id="inst" data-act="install" ${canPrompt() ? '' : 'hidden'}>ثبّت التطبيق</button>`;
const top = () => `${demoBar()}${header(topNav())}`;
const offBar = () => (S.offline ? `<div class="demo offbar">📴 أنت دون إنترنت: تقرأ مواضيعك المحفوظة على هذا الجهاز حتى ${fmtDate(S.offUntil)} <button class="btn sm" onclick="window.__on()">أعد الاتصال</button></div>` : '');
const demoBar = () => offBar() + (S.profile && S.profile.preview
  ? `<div class="demo" style="background:#14325a;color:#cfe6ff;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap">معاينة المشرف: ترى المنصة كما يراها التلميذ. شعبة التلميذ:
     <select onchange="window.__pv(this.value)" style="width:auto;padding:4px 8px">${[['3as', 'sciences'], ['3as', 'maths'], ['3as', 'tech'], [Y2, 'sciences']].concat([[S.profile.level, S.profile.stream]]).filter(([l, k], i, A) => A.findIndex((x) => x[0] === l && x[1] === k) === i).map(([l, k]) => `<option value="${l}/${k}" ${S.profile.level === l && S.profile.stream === k ? 'selected' : ''}>${LEVELS[l]}، ${STREAMS[k]}</option>`).join('')}</select>
     <a class="btn sm" href="admin.html" style="margin:0">العودة للوحة المشرف</a></div>`
  : demo ? '<div class="demo">وضع تجريبي: البيانات وهمية ومحفوظة في متصفحك فقط</div>' : '');
window.__pv = (v) => { [S.profile.level, S.profile.stream] = v.split('/'); if (/^#\/(unit|term)\//.test(location.hash)) location.hash = '#/'; if (/^#\/plan\//.test(location.hash)) history.replaceState(null, '', '#/plan/' + v); S.profile.vipTopics = []; S.topics = null; render(); };
// شريط سفلي ثابت على الهاتف. خارج الرأس كي لا يقيّده تمويه الرأس
// في صفحة الموضوع يحل شريط أدوات القراءة محل شريط الأقسام على الهاتف
const footer = () => `${S.profile && S.profile.status === 'approved' && S.topics ? `<nav class="botnav" aria-label="أقسام المنصة">${navLinks()}</nav>` : ''}<div class="foot"><span class="motto">الأسطورة مر من هنا، أفسحوا الطريق</span><span class="pw">تحيات أبو حرب أسيد في العالم الموازي</span>${socials()}© 2026 الأستاذ بن شريف عبد الكريم · ${PLAY ? '' : '<a href="../mawsuat.html">موسوعة الأسطورة</a> · <a href="../">متجر الأسطورة</a> · <a href="#/install">تثبيت التطبيق</a> · '}<a href="#/check">فحص الجهاز</a> · <a href="privacy.html">سياسة الخصوصية</a></div>`;
const logoutBtn = '<button class="btn sm" data-act="logout">خروج</button>';

function deviceId() {
  try { let d = localStorage.getItem('alo-device'); if (!d && (d = adoptDevice())) localStorage.setItem('alo-device', d); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)); localStorage.setItem('alo-device', d); } return d; } catch (e) { return 'nolocalstorage'; }
}
/* ---------- الواجبات المنزلية والإشعارات ---------- */
const isHw = (n) => n.kind === 'hw', isMark = (n) => n.kind === 'mark', isWarn = (n) => n.kind === 'warn';
const hwReqs = (n) => S.reqs.filter((r) => r.type === HW + n.id);
const hwTodo = () => S.notes.filter((n) => isHw(n) && !hwReqs(n).length);
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
const told = new Set();
let stopNotes = null, stopWait = null;
function watchNotes() {
  if (S.fast) return; // تبدأ بعد تأكيد الحساب
  const uid = S.user.uid;
  stopNotes = backend.watchNotifications(uid, async (ns) => {
    if (!S.user || S.user.uid !== uid) return;
    const before = new Set(S.notes.map((n) => n.id));
    S.notes = ns;
    const fresh = ns.filter((n) => !n.read && !told.has(n.id));
    fresh.forEach((n) => { if (isWarn(n)) return; told.add(n.id); toast(n.text, isHw(n) ? 'ok' : ''); if (!isHw(n) && !isMark(n)) backend.markRead(n.id).catch(() => {}); });
    if (S.topics) saveOffline(uid, S);
    // وصل واجب أو قبول أو فتح والمنصة مفتوحة: نعيد قراءة المواضيع كي لا تبقى مقفلة أمام التلميذ حتى يعيد فتح المنصة
    const at = /^#\/topic\/(.+)$/.exec(location.hash), shut = () => !!at && (S.topics || []).some((t) => t.id === decodeURIComponent(at[1]) && t.locked), was = shut(), solved = pageSol();
    if (S.topics && ns.some((n) => !before.has(n.id) && (isHw(n) ? !S.topics.some((t) => t.id === n.topicId && !t.locked) : !n.read))) {
      try { const pr = await backend.getProfile(uid); if (pr && pr.status !== 'approved') { S.profile = pr; clearOffline(uid); const d = document.querySelector('.warnbox'); if (d) d.close(); return render(); } const tp = await backend.listTopicsForStudent(pr); S.profile = pr; S.topics = tp; saveOffline(uid, S); } catch (e) { /* عند الزيارة التالية */ }
    }
    // بعد تحديث الملف: إنذار سبق إعادة التلميذ إلى المنصة لا يظهر له من جديد
    warnDialog(ns.filter((n) => isWarn(n) && !n.read && (!n.createdAt || n.createdAt > ((S.profile.disc || {}).clr || 0))));
    if ((/^#\/(homework|mine|plan|me|marks)?$/.test(location.hash || '#/') || (was && !shut()) || (!solved && pageSol())) && !typing()) render();
  });
}
// هل فُتح الحل المفصل لموضوع الصفحة المعروضة (صفحة الواجب أو موضوعه)؟
const pageSol = () => { const m = /^#\/(hw|topic)\/(.+)$/.exec(location.hash); if (!m) return false; const k = decodeURIComponent(m[2]), id = m[1] === 'hw' ? (S.notes.find((n) => n.id === k) || {}).topicId : k; return (S.topics || []).some((t) => t.id === id && t.solOpen); };
// الإنذار يظهر في نافذة عند فتح المنصة، ويبقى يظهر حتى يضغط التلميذ «قرأت الإنذار»
function warnDialog(L) {
  if (!L.length || S.profile.status !== 'approved' || document.querySelector('dialog[open]')) return;
  const d = document.createElement('dialog'); d.className = 'pickbox warnbox';
  d.innerHTML = `<form method="dialog"><h3>${L.length > 1 ? 'إنذارات من الأستاذ' : 'رسالة من الأستاذ'}</h3>${L.map((n) => `<p>${esc(n.text)}<small class="meta">${fmtDate(n.createdAt)}</small></p>`).join('')}<div class="pickgo"><button class="btn pri">قرأت الإنذار</button></div></form>`;
  document.body.append(d);
  d.addEventListener('close', () => { d.remove(); L.forEach((n) => { n.read = true; backend.markRead(n.id).catch(() => {}); }); });
  d.showModal();
}
// عدد الواجبات غير المسلّمة والغيابات، في الرئيسية وفي «حسابي» ما دام هناك شيء مسجل
function discBox() {
  const D = discOf(S.profile); if (!D.hw.length && !D.un) return '';
  return `<section class="warnb"><h2>${D.due ? '⛔ بلغت حد الشطب من المنصة' : '⚠️ إنذاراتك'}</h2>
   <p class="wn"><span>واجبات لم تسلّمها: <b>${D.hw.length}</b> من ${MAX_HW}</span><span>غيابات غير مبررة: <b>${D.un}</b>، والمسموح ${MAX_ABS}</span></p>
   <details><summary>التفاصيل</summary><ul>${D.hw.map((x) => `<li>واجب لم تسلّمه: ${esc(x.t)}</li>`).join('')}${D.abs.map((x) => `<li>غياب يوم <bdi>${showDay(x.d)}</bdi>${x.s ? '، ' + esc(x.s) : ''}: ${x.j ? 'مبرر' : 'غير مبرر'}</li>`).join('')}</ul></details>
   <p class="meta">${D.due ? 'راجع الأستاذ في أقرب وقت قبل أن يشطب حسابك.' : RULE}</p></section>`;
}
const quick = (p, t = 9000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'unavailable' }), t))]);
const isNet = (e) => navigator.onLine === false || ['unavailable', 'auth/network-request-failed'].includes(e && e.code);
async function goOffline() {
  const v = await loadOffline(S.user.uid);
  if (!v || v.stale) { S.noNet = v ? 'stale' : 'none'; return false; }
  Object.assign(S, { offline: true, offNow: v.now, offUntil: v.until, profile: v.profile, topics: v.topics, notes: v.notes || [], reqs: v.reqs || [] });
  return true;
}
/* ---------- الفتح الفوري ---------- */
// آخر تلميذ فتح المنصة على هذا الجهاز: تُعرض نسخته المحفوظة فورا، ثم يتأكد الخادم من حسابه وتصل المواضيع الجديدة في الخلفية
const LAST = 'alo-last';
const keepLast = (u) => { try { if (u) localStorage.setItem(LAST, JSON.stringify({ uid: u.uid, email: u.email })); else localStorage.removeItem(LAST); } catch (e) { /* وضع خفي */ } };
let authSeen = false;
async function openFast() {
  let l; try { l = JSON.parse(localStorage.getItem(LAST)); } catch (e) { return; }
  if (!l || !l.uid) return;
  const v = await loadOffline(l.uid);
  // نسخة قديمة أو حساب غير مقبول أو جهاز آخر: ننتظر الخادم كالمعتاد
  if (authSeen || !v || v.stale || !v.topics || v.profile.status !== 'approved' || !v.profile.deviceId || v.profile.deviceId !== deviceId()) return;
  Object.assign(S, { user: l, offNow: v.now, profile: v.profile, topics: v.topics, notes: v.notes || [], reqs: v.reqs || [], fast: true, ready: true });
  document.body.classList.add('fresh');
  render();
}
const endFast = () => { S.fast = false; document.body.classList.remove('fresh'); };
// هل تتغير الصفحة المفتوحة بما وصل؟ من يقرأ موضوعا لم يتغير لا يُعاد رسمه تحت عينيه
const viewKey = () => {
  const m = /^#\/topic\/(.+)$/.exec(location.hash);
  if (!m) return JSON.stringify([S.profile, S.topics, S.notes, S.reqs]);
  const t = (S.topics || []).find((x) => x.id === decodeURIComponent(m[1])) || {};
  return JSON.stringify([t.title, t.statement, t.solution, t.statementUrl, t.solutionUrl, t.quiz, !!t.locked, sub(S.profile).active, S.notes.filter((n) => n.topicId === t.id).map((n) => n.id)]);
};
// تعيد true إن اكتمل التحديث في الخلفية، وfalse إن وجب الفتح من البداية
async function refresh(u) {
  let pr, topics, reqs;
  try {
    pr = await quick(server.getProfile(u.uid));
    if (!pr || pr.status !== 'approved' || pr.deviceId !== S.profile.deviceId) return false;
    [topics, reqs] = await quick(Promise.all([server.listTopicsForStudent(pr), server.myRequests(u.uid).catch(() => S.reqs)]), 25000);
  } catch (e) {
    if (!S.user || S.user.uid !== u.uid || !isNet(e)) return false;
    endFast(); if (!(await goOffline())) return false;
    render(); return true;
  }
  if (!S.user || S.user.uid !== u.uid) return true; // خرج أثناء التحديث
  const was = viewKey();
  endFast();
  Object.assign(S, { profile: pr, topics, reqs });
  saveOffline(u.uid, S);
  if (was !== viewKey() && !typing()) render(); else if (!stopNotes) watchNotes();
  return true;
}
// بعد أن تُفتح المنصة: ما لا يحتاجه التلميذ فورا
function settled(u) {
  watchErrors(u.uid); refreshPush(u.uid);
  syncProgress(u.uid).then((news) => { if (news && S.user && S.user.uid === u.uid && /^#\/(me|plan|mine|all|(unit|term)\/.*)?$/.test(location.hash || '#/') && !typing()) render(); });
}
async function boot(u) {
  authSeen = true; signedIn();
  if (S.fast && u && u.uid === S.user.uid) { S.user = u; if (await refresh(u)) { if (S.user && !S.offline) settled(u); return; } }
  endFast(); stopProgress(); watchErrors('');
  if (stopNotes) { stopNotes(); stopNotes = null; }
  if (stopWait) { stopWait(); stopWait = null; }
  Object.assign(S, { user: u, profile: null, topics: null, notes: [], reqs: [], offline: false, noNet: '' });
  if (u) {
    try {
      if (navigator.onLine === false && !demo) throw { code: 'unavailable' };
      S.profile = await quick(backend.getProfile(u.uid));
    } catch (e) { if (isNet(e)) await goOffline(); }
    if (!S.profile && !S.noNet) { try { if (await backend.isAdmin(u.uid)) S.profile = { uid: u.uid, name: 'معاينة المشرف', level: '3as', stream: 'sciences', status: 'approved', courses: [], vipTopics: [], preview: true }; } catch (e) { /* ليس مشرفًا */ } }
    if (S.profile && !S.offline && S.profile.status !== 'approved') clearOffline(u.uid);
    if (S.profile && !S.offline) keepLast(S.profile.status === 'approved' && !S.profile.preview ? u : null);
    if (S.profile && !S.profile.preview) { S.sib = false; S.tab = 'in'; accSet([...accs().filter((x) => x !== u.uid), u.uid]); }
  }
  S.ready = true; render();
  if (S.profile && !S.offline && !S.profile.preview) settled(u);
}
window.__on = () => { if (S.user) boot(S.user); };
window.addEventListener('online', () => { if (S.offline || S.noNet) window.__on(); });
backend.onAuth(boot);
openFast();
window.addEventListener('hashchange', () => { if (S.route === '#/') S.homeY = window.scrollY; render(); });

const clsView = (h) => { if (!S.profile.cls) return null; const p = h.match(/^#\/paper\/(t[123])\/(\w+)$/); return h === '#/marks' ? viewMarks : p ? () => viewPaper(p[1], p[2]) : null; };
// كل رسم يمر من هنا: عطل في صفحة لا يترك التلميذ أمام شاشة بيضاء، واسم الصفحة يظهر في شريط المتصفح وقارئ الشاشة
async function render() {
  const from = S.shownAt, at = location.hash || '#/';
  try { await draw(); } catch (e) { report(e); return viewCrash(); }
  if (!S.ready) return;
  const h = root.querySelector('main h1'), name = at === '#/' ? '' : h ? h.textContent.trim().slice(0, 70) : '';
  document.title = (name ? name + ' | ' : '') + 'منصة الأسطورة';
  if (from !== at) { S.shownAt = at; root.classList.remove('enter'); if (from) { void root.offsetWidth; root.classList.add('enter'); const m = root.querySelector('main'); if (m && !typing()) { m.tabIndex = -1; m.focus({ preventScroll: true }); } } }
}
function viewCrash() {
  root.innerHTML = `${demoBar()}${header('')}
  <main class="wrap"><div class="state" role="alert"><div class="big">🛠️</div><h2>تعذّر فتح هذه الصفحة</h2><p>أعد المحاولة. وإن تكرر الأمر فاضغط «أصلح المنصة»: يُعاد تحميل ملفاتها، ولا يضيع حسابك ولا تقدمك.</p>
  <button class="btn pri" data-act="again">أعد المحاولة</button> <button class="btn" data-act="home">الرئيسية</button> <button class="btn" data-act="repair">أصلح المنصة</button></div></main>`;
  acts({ again: () => location.reload(), home: () => { location.hash = '#/'; render(); }, repair: (el) => { el.disabled = true; repair().catch((e) => { el.disabled = false; toast(arErr(e), 'err'); }); } });
}
async function draw() {
  if (!S.ready) return;
  const h = location.hash || '#/';
  if (h === '#/install') { root.innerHTML = `${demoBar()}${header('')}${installHtml()}`; return wireInstall(root); }
  leaveInstall();
  if (h === '#/check') { root.innerHTML = `${demoBar()}${header('')}${checkHtml()}`; return runCheck(root); }
  if (parseJoin(h)) joinKeep(h);
  if (parseCode(h)) keepCode(parseCode(h));
  if (!S.user) return viewAuth();
  // قبل كل الأقفال: من لم يُقبل بعد، أو رُفض، أو غيّر جهازه، يستطيع حذف حسابه أيضا
  if (h === '#/delete') return viewDelete();
  if (!S.profile && S.noNet) return viewState('📴', 'لا يوجد اتصال بالإنترنت', S.noNet === 'stale' ? 'مرّت مدة طويلة دون اتصال. اتصل بالإنترنت مرة واحدة لتُجدَّد مواضيعك المحفوظة.' : 'اتصل بالإنترنت لفتح المنصة. بعد أول دخول تبقى مواضيعك المفتوحة محفوظة على جهازك.');
  if (!S.profile) return viewComplete();
  if (S.profile.status === 'pending') return viewWelcome();
  if (isOut(S.profile)) return viewState('⛔', 'شُطبت من منصة الأسطورة', `السبب: ${WHY[S.profile.disc.out.why] || 'قرار الأستاذ'}. لا تُفتح لك مواضيع المنصة ولا مزاياها. لإعادة حسابك تواصل مع الأستاذ.`);
  if (S.profile.status === 'blocked') return viewState('🚫', 'لم يُقبل طلبك', 'تواصل مع الأستاذ إن كنتَ ترى أنّ في الأمر خطأ.');
  // قفل الحساب على جهاز واحد: يُربط بأول جهاز يدخل منه بعد القبول
  if (!S.profile.preview) {
    const did = deviceId(), P = S.profile, at = trusted(P);
    if (at && at !== did) return viewDevice(did);
    if (!P.deviceId) { try { await backend.bindDevice(S.user.uid, did); P.deviceId = did; } catch (e) { /* يُعاد عند الدخول التالي */ } }
    if (!S.offline && !P.sdev && !(P.dev && P.dev.id === did) && P.deviceId === did) { P.dev = { id: did, name: '' }; thisDevice(did).then((dev) => { P.dev = dev; return backend.saveDev(P, dev); }).catch(() => {}); }
    if (!S.offline && !stopNotes) watchNotes();
  }
  if (!PLAY && !followDone()) return viewFollow();
  if (!S.topics && !S.loadingTopics) {
    S.loadingTopics = true;
    // العلامات وأوراق القسم لا تحتاج قائمة المواضيع، فتُفتح فورا وتصل المواضيع بعدها
    const early = clsView(h); if (early) { S.route = h; early(); } else viewDash();
    const uid = S.user.uid;
    try {
      const [topics, reqs] = await quick(Promise.all([backend.listTopicsForStudent(S.profile), S.profile.preview ? [] : backend.myRequests(uid).catch(() => S.reqs)]), 25000);
      S.topics = topics; S.reqs = reqs;
      if (!S.profile.preview) saveOffline(uid, S);
    } catch (e) { if (!(isNet(e) && await goOffline())) { S.topics = []; toast(arErr(e), 'err'); } }
    S.loadingTopics = false;
    return early && !S.offline && location.hash === h ? undefined : render();
  }
  // باركود موضوع: يُفتح موضوعه مباشرة، ومن مسحه قبل قبوله يصل إليه عند أول دخول بعده
  const code = S.topics && (parseCode(h) || (h === '#/' && keptCode()));
  if (code) { const t = findByCode(code, S.topics); keepCode(''); if (t) { history.replaceState(null, '', '#/topic/' + encodeURIComponent(t.id)); await render(); return scanAsk(t); } if (parseCode(h)) return viewNoCode(); }
  // صفحة جديدة تبدأ من أعلاها، والعودة إلى البرنامج ترجع إلى حيث كان التلميذ
  if (S.route !== h) { S.route = h; if (h.startsWith('#/units/')) S.tview = 'unit'; setTimeout(() => window.scrollTo(0, h === '#/' ? S.homeY : 0), 0); }
  const pl = h.match(/^#\/plan(?:\/(\w+))?(?:\/(\w+))?$/);
  if (pl) {
    // المشرف في وضع المعاينة ينتقل فعلا إلى القسم الذي يختاره، فيرى مواضيعه
    if (pl[1] && S.profile.preview && LEVELS[pl[1]]) { const st = streamsForLevel(pl[1]).includes(pl[2]) ? pl[2] : defStream(pl[1]); if (!mine(pl[1], st)) return window.__pv(pl[1] + '/' + st); }
    return viewPlan(pl[1], pl[2]);
  }
  if (parseJoin(h)) return viewJoin(parseJoin(h));
  const cv = clsView(h); if (cv) return cv();
  if (h === '#/me') return viewMe();
  if (h === '#/all') return viewAll();
  const tm = h.match(/^#\/term\/(t[123]|bac|func|other)$/);
  if (tm) return viewTerm(tm[1]);
  const us = h.match(/^#\/units\/(t[123])$/);
  if (us) return viewTerm(us[1]);
  if (h === '#/mine') return viewMine();
  const um = h.match(/^#\/unit\/(\w+)\/(\w+)$/);
  if (um) return viewUnit(um[1], um[2]);
  if (h === '#/kutub' && isBac()) return viewKutub();
  if (h === '#/services') return viewServices();
  if (h === '#/subscribe') return PLAY ? viewMe() : viewSubscribe();
  if (h === '#/homework') return viewHomework();
  const hm = h.match(/^#\/hw\/(.+)$/);
  if (hm) return viewHw(decodeURIComponent(hm[1]));
  const m = h.match(/^#\/topic\/(.+)$/);
  if (m && S.topics) return viewTopic(decodeURIComponent(m[1]));
  viewDash();
}

function viewNoCode() {
  root.innerHTML = `${top()}
  <main class="wrap"><div class="state"><div class="big">🔎</div><h2>هذا الموضوع غير موجود في قسمك</h2><p>قد يكون لشعبة أو سنة أخرى، أو لم ينشره الأستاذ بعد. أنت مسجل في ${LEVELS[S.profile.level] || ''}، ${STREAMS[S.profile.stream] || ''}.</p>
  <p><a class="btn pri" href="#/all">كل المواضيع</a> <a class="btn" href="#/">الرئيسية</a></p></div></main>${footer()}`;
  acts({ logout: doLogout });
}
const codeNote = (txt) => (keptCode() ? `<div class="note2 codenote" role="status">📌 ${txt}</div>` : '');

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
function bind(sel, ev, fn) { root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn)); }
function acts(map) {
  root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', (e) => { const f = map[el.dataset.act]; if (f) f(el, e); }));
}
const doLogout = () => { keepLast(null); stopProgress(); if (S.user) clearOffline(S.user.uid); S.topics = null; location.hash = '#/'; leavePush().finally(() => backend.signOut()); };

/* ---------- الدخول والتسجيل ---------- */
// الحسابات التي فُتحت في هذا المتصفح: جهاز واحد لحساب واحد، ومن شاركه أخوه الجهاز يسجل وينتظر إذن الأستاذ
const accs = () => { try { const l = JSON.parse(localStorage.getItem('alo-acc') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const accSet = (l) => { try { localStorage.setItem('alo-acc', JSON.stringify(l.slice(-20))); } catch (e) { /* وضع خفي */ } };
function viewAuth() {
  const up = S.tab === 'up', one = up && !S.sib && accs().length > 0;
  const lvl = document.getElementById('lvl') ? document.getElementById('lvl').value : S.lvl;
  root.innerHTML = `${demoBar()}${header(PLAY ? '' : '<a class="btn sm" href="../">المتجر</a>')}
  ${inAppBar()}<main class="wrap auth">
   ${codeNote('وصلت من باركود موضوع. ادخل إلى حسابك أو سجّل، فيصل طلب فتحه إلى الأستاذ مباشرة بعد قبولك.')}
   <section class="hero">
     <img class="logo-badge logo-hero" src="logo-h.png" alt="Alostoramath" height="150">
     <div class="hero-stamp"><span class="dstamp">✦ منصة الأسطورة · معتمدة ✦</span></div>
     <div class="motto">أبسط مما ترى، وأعمق مما تظن</div><div class="slogan">الأسطورة مر من هنا · أفسحوا الطريق</div>
     <h1>كل الرياضيات <span>في مكان واحد</span> — ${PLAY ? 'من الثانوي' : 'من المتوسط'} إلى الجامعة</h1>
     <p>مهما كانت سنتك وشعبتك، تجد كل ما تبحث عنه في الرياضيات في مشوارك الدراسي جاهزًا بحلوله المفصّلة: ${PLAY ? '' : '<b>المتوسط</b> حتى الرابعة متوسط، '}<b>الثانوي</b> بجميع سنواته، و<b>الجامعي</b> — وبكالوريا جميع الشعب العلمية.</p>
     <div class="years" role="group" aria-label="اختر سنتك">${[['3as', 'السنة الثالثة ثانوي', 'بكالوريا 2027'], [Y2, 'السنة الثانية ثانوي', 'دروس وكتيبات']].map(([l, a, b]) => `<button type="button" class="${up && lvl === l ? 'on' : ''}" data-act="year" data-l="${l}"><b>${a}</b><small>${b}</small></button>`).join('')}</div>
     <div class="social" style="justify-content:flex-start;margin-top:22px"><a href="${LINKS.fb}" target="_blank" rel="noopener">فيسبوك</a><a href="${LINKS.tg}" target="_blank" rel="noopener">تيليغرام</a><a href="${LINKS.ig}" target="_blank" rel="noopener">إنستغرام</a><a href="${LINKS.tt}" target="_blank" rel="noopener">تيك توك</a></div>
     <div class="feat">
       <div><i>🎯</i><span><b>لكل مستوى وكل سنة</b><span>${PLAY ? 'من الأولى ثانوي' : 'من الرابعة متوسط'} إلى البكالوريا والجامعة — بكالوريا جميع الشعب العلمية.</span></span></div>
       <div><i>🧠</i><span><b>حاول أولًا ثم افتح الحل</b><span>الحل المفصّل مخفي حتى تقرّر أنت إظهاره، وتتابع ما أنجزته.</span></span></div>
       <div><i>📝</i><span><b>انضمّ بخطوات بسيطة</b><span>اضغط «تسجيل جديد»، اكتب اسمك فقط، وقدّم طلب الانضمام لتصبح من أشبال الأسطورة.</span></span></div>
     </div>
   </section>
   <section class="panel">
     ${demo ? `<div class="note">وضع تجريبي. جرّب بحساب جاهز:<br><button class="btn sm" data-act="fill" data-e="tilmidh@demo.dz">تلميذ مقبول</button><button class="btn sm" data-act="fill" data-e="jadid@demo.dz">تلميذ قيد المراجعة</button><button class="btn sm" data-act="reset">إعادة التجربة</button><br><small>كلمة السر لكل الحسابات: demo123</small></div>` : ''}
     <div class="tabs"><button class="${up ? '' : 'on'}" data-act="tab" data-t="in">دخول</button><button class="${up ? 'on' : ''}" data-act="tab" data-t="up">تسجيل جديد</button></div>
     ${one ? `<div class="onedev"><h2>على هذا الجهاز حساب مسجل</h2><p>لكل هاتف أو حاسوب حساب واحد. إن كان الحساب لك فادخل به، ولا تنشئ حسابا ثانيا.</p><button type="button" class="btn pri" data-act="tab" data-t="in">ادخل بحسابي</button><p>إن كنت شخصا آخر، كأخ أو أخت على الجهاز نفسه، فسجّل باسمك. لا يُقبل حسابك إلا بإذن الأستاذ.</p><button type="button" class="btn" data-act="sib">أنا شخص آخر</button></div>` : ''}
     <form id="f" autocomplete="on" novalidate${one ? ' hidden' : ''}>
       ${up ? `<label for="f-n">الاسم واللقب</label><input id="f-n" name="name" required autocomplete="name">${joinSaved() ? '<small class="help">اكتبهما بالعربية كما في قائمة قسمك في الثانوية.</small>' + dobField() : ''}` : ''}
       <label for="f-e">البريد الإلكتروني ${up ? '<small style="opacity:.7;font-weight:400">(للدخول لاحقًا)</small>' : ''}</label><input id="f-e" name="email" type="email" required dir="ltr" autocomplete="email" style="text-align:right">
       <label for="f-p">كلمة السر</label><input id="f-p" name="password" type="password" required minlength="6" dir="ltr" autocomplete="${up ? 'new-password' : 'current-password'}" style="text-align:right">
       ${up ? `<div class="row2"><div><label>المستوى</label><select name="level" id="lvl">${levelOpts(lvl)}</select></div>
       <div><label>الشعبة</label><select name="stream" id="str">${streamsForLevel(lvl).map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join('')}</select></div></div>` : ''}
       ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
       <button class="btn pri" ${S.busy ? 'disabled' : ''}>${up ? 'أنشئ حسابي' : 'ادخل'}</button>
       ${up ? '<p class="help">يُسجَّل نوع جهازك ورقم له مع حسابك، ويراهما الأستاذ. الدخول من جهاز آخر يحتاج إلى قبوله.</p><p class="help">بإنشاء الحساب توافق على <a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a>. إن كان عمرك أقل من 13 سنة فاطلب من وليّك أن يسجّلك.</p>' : ''}
     </form>
   </section>
  </main>${footer()}`;
  acts({
    tab: (el) => { S.tab = el.dataset.t; S.err = ''; S.sib = false; viewAuth(); },
    sib: () => { S.sib = true; viewAuth(); root.querySelector('#f-n').focus(); },
    year: (el) => { const old = document.getElementById('lvl'); if (old) old.remove(); S.tab = 'up'; S.lvl = el.dataset.l; S.err = ''; viewAuth(); const n = root.querySelector('#f-n'); n.scrollIntoView({ block: 'center' }); n.focus({ preventScroll: true }); },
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
    if (up && 'dob' in f && !isDob(f.dob)) { S.err = 'اكتب تاريخ ميلادك.'; const v = f.name, m = f.email; viewAuth(); root.querySelector('#f-n').value = v; root.querySelector('#f-e').value = m; return; }
    S.busy = true; e.target.querySelector('button.pri').disabled = true;
    try {
      if (up) await backend.signUp({ email: f.email.trim(), password: f.password, name: f.name.trim(), phone: packDev(await thisDevice(deviceId()), packDob(f.dob, joinCid(), (f.phone || '').trim())), stream: f.stream, level: f.level });
      else await backend.signIn(f.email.trim(), f.password);
    } catch (er) { S.err = arErr(er); S.busy = false; viewAuth(); return; }
    S.busy = false;
  });
}

// من ينتظر القبول تُفتح له المنصة وحدها عند وصول إشعار القبول
function waitAccept() {
  if (stopWait || S.offline) return;
  const uid = S.user.uid;
  stopWait = backend.watchNotifications(uid, async (ns) => {
    if (!ns.length) return;
    try { const p = await backend.getProfile(uid); if (S.user && S.user.uid === uid && p && p.status === 'approved') boot(S.user); } catch (e) { /* زر «تحقّق من القبول» */ }
  });
}
/* بعد التسجيل: تهنئة باسم المسجَّل، ثم ما ينتظره */
function viewWelcome() {
  root.innerHTML = `${demoBar()}${header(logoutBtn)}
  <main class="wrap"><section class="welcome"><img class="logo-badge" src="logo-h.png" alt="الأستاذ بن شريف عبد الكريم">
   <p class="w1">تهانينا</p><h1>${esc(S.profile.name)}</h1><p class="w2">مرحبًا بك مع أشبال الأسطورة</p>
   <div class="w3"><b>طلبك وصل، وهو الآن عند الأستاذ</b><span>عندما يقبله تفتح لك دروس وتمارين ${esc(STREAMS[S.profile.stream] || 'شعبتك')}، ${LEVELS[S.profile.level] || ''}. تُفتح المنصة هنا وحدها عند قبوله.</span></div>
   ${codeNote('الموضوع الذي مسحت باركوده محفوظ لك، ويصل طلب فتحه إلى الأستاذ وحده بعد قبولك.')}
   ${accs().length > 1 ? '<div class="note">على هذا الجهاز أكثر من حساب، فلا يُقبل حسابك إلا بعد أن يتأكد الأستاذ من صاحبه.</div>' : ''}
   ${joinSaved() && !S.profile.dob ? `<form class="panel jdob">${dobField()}<button class="btn">أرسل تاريخ الميلاد</button></form>` : ''}
   ${pushCard()}
   <button class="btn pri" data-act="refresh">تحقّق من القبول</button></section></main>${footer()}`;
  const jf = root.querySelector('.jdob');
  if (jf) jf.addEventListener('submit', async (e) => { e.preventDefault(); const v = jf.elements.dob.value, b = jf.querySelector('button'); if (!isDob(v)) return toast('اكتب تاريخ ميلادك', 'err'); b.disabled = true; try { await backend.setDob({ dev: await thisDevice(deviceId()), ...S.profile, uid: S.user.uid }, v, joinCid()); S.profile.dob = v; jf.remove(); toast('وصل إلى الأستاذ', 'ok'); } catch (x) { toast(arErr(x), 'err'); b.disabled = false; } });
  acts({ logout: doLogout, refresh: window.__on });
  wirePush(root, S.user.uid, render);
  waitAccept();
}

// حساب فُتح من جهاز غير جهازه: لا يُفتح إلا بعد أن يقبله الأستاذ
async function viewDevice(did) {
  const uid = S.user.uid, dev = await thisDevice(did);
  let r = null; try { r = (await backend.myRequests(uid)).find((x) => x.type === DEV + did) || null; } catch (e) { /* دون إنترنت */ }
  if (!S.user || S.user.uid !== uid) return;
  const st = did === NOID ? 'noid' : !r ? 'ask' : r.status === 'new' ? 'wait' : 'no';
  root.innerHTML = `${demoBar()}${header(`<span class="chip">${esc(S.profile.name)}</span>${logoutBtn}`)}
  <main class="wrap"><div class="state"><div class="big">📱</div><h2>${st === 'wait' ? 'طلبك عند الأستاذ' : st === 'no' ? 'لم يقبل الأستاذ هذا الجهاز' : 'هذا جهاز جديد على حسابك'}</h2>
  <p>${{ ask: 'حسابك مرتبط بجهاز آخر. إن غيّرت هاتفك أو حاسوبك فاطلب من الأستاذ قبول هذا الجهاز. بعد القبول يتوقف حسابك على الجهاز القديم.', wait: 'يُفتح حسابك هنا وحده عندما يقبل هذا الجهاز.', no: 'ادخل من جهازك الأول، أو تواصل مع الأستاذ.', noid: 'متصفحك يمنع حفظ البيانات، فلا يمكن التعرف على جهازك. اخرج من التصفح الخفي أو افتح المنصة في Chrome أو Safari.' }[st]}</p>
  ${st === 'noid' ? '' : `<p class="help">هذا الجهاز: <bdi>${esc(dev.name)}</bdi><br>رقمه: <b dir="ltr">${devCode(did)}</b></p>`}
  ${st === 'ask' ? '<button class="btn pri" data-act="askdev">اطلب قبول هذا الجهاز</button>' : '<button class="btn" data-act="refresh">تحديث الحالة</button>'}</div></main>${footer()}`;
  acts({ logout: doLogout, refresh: window.__on, askdev: async (el) => {
    el.disabled = true;
    try { await sendReq({ uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: DEV + did, message: dev.name }); viewDevice(did); } catch (e) { toast(arErr(e), 'err'); el.disabled = false; }
  } });
  if (stopWait || S.offline || st !== 'wait') return;
  stopWait = backend.watchNotifications(uid, async () => {
    try { const p = await backend.getProfile(uid); if (!S.user || S.user.uid !== uid || !p) return; if (trusted(p) === did) return boot(S.user); const q = (await backend.myRequests(uid)).find((x) => x.type === DEV + did); if (q && q.status !== 'new' && stopWait) { stopWait(); stopWait = null; viewDevice(did); } } catch (e) { /* زر «تحديث الحالة» */ }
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
  <div class="row2"><div><label>المستوى</label><select name="level" id="lvl">${levelOpts('3as')}</select></div>
  <div><label>الشعبة</label><select name="stream" id="str">${streamsForLevel('3as').map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join('')}</select></div></div>
  <button class="btn pri">حفظ</button></form></div></main>`;
  acts({ logout: doLogout });
  const lv = root.querySelector('#lvl');
  lv.addEventListener('change', () => { root.querySelector('#str').innerHTML = streamsForLevel(lv.value).map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join(''); });
  root.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try { await backend.createProfile(S.user.uid, S.user.email, { name: f.name.trim(), phone: packDev(await thisDevice(deviceId()), ''), stream: f.stream, level: f.level }); S.profile = await backend.getProfile(S.user.uid); render(); }
    catch (er) { toast(arErr(er), 'err'); }
  });
}

/* ---------- دورة الدوال الحصرية ---------- */
const lockedVip = () => (S.topics || []).filter((t) => t.access === 'vip' && t.locked);
const pubVip = (t) => t.access === 'vip' && !t.private;
function vipBanner() {
  const L = lockedVip(), gen = L.some((t) => !t.ask), tot = (S.topics || []).filter(pubVip).length;
  if (!tot) return '';
  return `<div class="promo vipb"><div>${STAMP}<span>${tot - L.length ? `مفتوح لك ${tot - L.length} من ${tot}. ` : ''}${gen ? 'الباقي مقفل: يفتحه لك الأستاذ من لوحته بعد حضورك الحصة.' : L.length ? 'الباقي يُفعَّل بطلب منك: افتح الموضوع واضغط «اطلب التفعيل».' : 'كل الحصريات مفتوحة لحسابك.'}</span></div>
    ${gen ? `<button class="btn pri" style="width:auto;margin:0" data-act="reqvip">${ic('lock', 16)} اختر موضوعًا واطلب فتحه</button>` : ''}</div>`;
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
      const bk = bkPick(renderRich(S.vtab === 'sol' ? t.solution : t.statement));
      await Promise.all([bk || loadScript('vendor/pdf/html2canvas.min.js'), loadScript('vendor/pdf/jspdf.umd.min.js')]);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, encryption: { userPassword: code, ownerPassword: code + '·' + Math.random().toString(36).slice(2), userPermissions: ['print'] } });
      for (let i = 1; bk && i <= bk.n; i++) { pg.textContent = `جارٍ إنشاء الصفحة ${i} من ${bk.n}…`; if (i > 1) pdf.addPage(); pdf.addImage(await pageJpeg(bk, i), 'JPEG', 0, 0, 210, 297); }
      const sheets = bk ? [] : [...document.querySelectorAll('#doc .sheet')];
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
const askPending = (t) => S.reqs.some((r) => r.type === ASK + t.id && r.status !== 'done');
async function reqAsk(t, after = () => viewTopic(t.id)) {
  if (askPending(t)) return;
  const r = { uid: S.user.uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: ASK + t.id, message: 'أرجو فتح: ' + (t.no ? numText(t) + '، ' : '') + t.title };
  try { await sendReq(r); S.reqs = [{ ...r, id: 'l' + Date.now(), status: 'new', createdAt: Date.now() }, ...S.reqs]; toast('✅ وصل طلبك إلى الأستاذ. سيصلك إشعار عند فتح الموضوع.', 'ok'); after(); }
  catch (e) { toast(arErr(e), 'err'); }
}
// مسح باركود موضوع مقفل: يصل طلب فتحه إلى الأستاذ دون ضغط أي زر، ويُفتح أمام التلميذ حين يقبله الأستاذ
async function scanAsk(t) {
  if (t.locked && !S.offline && !S.profile.preview && !askPending(t)) await reqAsk(t, () => { if (location.hash === '#/topic/' + encodeURIComponent(t.id)) viewTopic(t.id); });
}
// زر «أرسل طلبًا» أمام الموضوع في القوائم: يتحول إلى «طلبك عند الأستاذ» دون مغادرة الصفحة
const rowReq = { rowreq: (el) => {
  const t = (S.topics || []).find((x) => x.id === el.dataset.id); if (!t || el.disabled) return;
  el.disabled = true; el.textContent = 'جارٍ الإرسال…';
  return reqAsk(t, () => root.querySelectorAll('[data-act=rowreq]').forEach((b) => { if (b.dataset.id === t.id) b.outerHTML = '<em class="stt wt" tabindex="-1">طلبك عند الأستاذ</em>'; }))
    .finally(() => { el.disabled = false; el.textContent = REQ; });
} };
const REQ = 'أرسل طلبًا';
// لا طلب عام: يختار التلميذ الموضوع المقفل ويطلبه من صفحته، فيصل اسمه إلى الأستاذ
function reqVip() {
  S.kind = 'locked'; S.q = '';
  if (location.hash === '#/all') viewAll(); else location.hash = '#/all';
}


/* ---------- مكان الموضوع في المنهج: الفصل ثم الوحدة ثم النوع (curriculum.js) ---------- */
const placed = new WeakMap();
const whereIs = (t) => { const key = S.profile.level + S.profile.stream; let v = placed.get(t); if (!v || v.key !== key) { v = { key, ...place(t, S.profile.level, S.profile.stream) }; placed.set(t, v); } return v; };
const cur = () => curriculum(S.profile.level, S.profile.stream);
// رمز كل وحدة كما يكتبه التلميذ في كراسه
const GLYPH = { deriv: 'f ′', exp: 'e<sup>x</sup>', log: 'ln', explog: 'e<sup>x</sup>', lim: 'lim', study: 'f', param: 'f<sub>m</sub>', seq: 'u<sub>n</sub>', primint: '∫', arith: 'ℤ', proba: 'P', complex: 'z', space: 'D', stat: 'Σ', diff: 'y ′', genfun: 'f', bary: 'G', angles: 'θ', homo: 'h', dot: 'u·v', percent: '%', eq2: 'x<sup>2</sup>', num: 'ℝ', vect: 'AB', ref: 'O', alg: 'x', plane: '∆' };
const SPECIAL = { mix: 'مواضيع شاملة لعدة وحدات', exams: 'الفروض والاختبارات' };
const unitTitle = (k, term) => SPECIAL[k] || (findUnit(cur(), k, term) || findUnit(cur(), k) || {}).name || UNIT_NAMES[k] || '';
const termTitle = (k) => (k === 'other' ? 'مواضيع عامة' : k === 'bac' ? BAC_TERM : k === 'func' ? FUNC_TERM : TERMS[k]);
const shelfOf = (t) => shelf(t, S.profile.level, whereIs(t));
const backTo = (t) => { const k = shelfOf(t).term; return `<a class="btn sm noprint" href="#/term/${k}">${ic('back', 16)} ${termTitle(k)}</a>`; };
const whereText = (t) => { const w = whereIs(t); return w.term === 'other' ? unitTitle(w.unit) : termTitle(w.term) + '، ' + unitTitle(w.unit, w.term); };
const inUnit = (term, k) => (S.topics || []).filter((t) => { const w = whereIs(t); return w.term === term && w.unit === k; });
// وحدات الفصل بترتيب التوزيع السنوي، ثم أي وحدة لها مواضيع ولم ترد فيه، ثم الشامل والاختبارات
function unitKeys(term) {
  const base = unitsIn(cur(), term).map((x) => x.k), used = new Set((S.topics || []).map(whereIs).filter((w) => w.term === term).map((w) => w.unit));
  return [...base, ...Object.keys(UNIT_NAMES).filter((k) => used.has(k) && !base.includes(k)), ...Object.keys(SPECIAL).filter((k) => used.has(k))];
}
const count = (n, [one, two, few, many]) => (n === 1 ? one : n === 2 ? two : n <= 10 ? n + ' ' + few : n + ' ' + many);
const N = { lesson: ['درس واحد', 'درسان', 'دروس', 'درسًا'], ex: ['سلسلة واحدة', 'سلسلتان', 'سلاسل', 'سلسلة'], bac: ['موضوع بكالوريا', 'موضوعا بكالوريا', 'مواضيع بكالوريا', 'موضوع بكالوريا'], exam: ['موضوع واحد', 'موضوعان', 'مواضيع', 'موضوعًا'], summary: ['ملخص واحد', 'ملخصان', 'ملخصات', 'ملخصًا'], rev: ['موضوع مراجعة', 'موضوعا مراجعة', 'مواضيع مراجعة', 'موضوع مراجعة'] };
const countText = (L) => ['lesson', 'summary', 'ex', 'bac', 'exam', 'rev'].map((k) => { const n = L.filter((t) => whereIs(t).type === k).length; return n ? count(n, N[k]) : ''; }).filter(Boolean).join('، ');
// الشعبة والمستوى والسنة بالأصفر الذهبي
const goldText = (t) => [STREAMS[t.stream], LEVELS[t.level], t.year].filter(Boolean).map((x) => esc(String(x))).join(' · ');
// غلاف البطاقة بأيقونات موسوعة الأسطورة
const COVER = { lesson: '📘', serie: '📝', exclusive: '⭐', bac: '🏆', test: '✍️', devoir: '📄', summary: '🗒️', revision: '🔁', func: '📈' };
const CK = { lesson: '--k:#00774c;--k2:#00a86b', serie: '--k:#1a56c4;--k2:#4a95ff', bac: '--k:#d9560a;--k2:#ff9a3c', exclusive: '--k:#5f1fd0;--k2:#a066ff', summary: '--k:#067484;--k2:#19b7cb', revision: '--k:#a3154f;--k2:#e9558f', func: '--k:#a34a00;--k2:#e07a1f' };
const tname = (t) => titleHtml(t, S.topics || [], esc);
const card = (t, done, fav) => `<a class="card" href="#/topic/${encodeURIComponent(t.id)}"><span class="cover" style="${CK[t.kind] || ''}" aria-hidden="true">${isRef(t) ? '📚' : COVER[t.kind] || '📄'}</span>
        ${done.has(t.id) ? '<span class="done">✓</span>' : ''}${fav.has(t.id) ? '<span class="favmark">⭐</span>' : ''}
        <span class="tag ${t.kind}">${KINDS[t.kind] || ''}</span>${t.private ? ' <span class="tag exclusive">واجب خاص</span>' : ''}${pubVip(t) ? ' ' + STAMP : ''}${t.locked ? ' <span class="tag" style="background:#3a1216;color:#ffb4b4">' + ic('lock', 13) + (askPending(t) ? ' طلبك عند الأستاذ' : ' مقفل') + '</span>' : ''}
        <h3>${tname(t)}</h3>
        <div class="meta gold">${goldText(t)}</div><div class="meta">${whereText(t)}</div></a>`;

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
  if (remOn()) { localStorage.setItem('alo-remind', '0'); armReminders(); toast('أُوقف التذكير'); render(); return; }
  if (!('Notification' in window)) { toast('متصفحك لا يدعم الإشعارات، ثبّت المنصة كتطبيق'); return; }
  const r = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (r !== 'granted') { toast('اسمح بالإشعارات من المتصفح ليعمل التذكير'); return; }
  localStorage.setItem('alo-remind', '1'); armReminders(); toast('فُعّل التذكير ✅ ستصلك تنبيهات بعد 5 د، 10 د، ساعة، ساعتين، 3 ساعات'); render();
}
const disciplineBlock = () => `<section class="disc"><div><h3>${ic('shield', 20)} الأسطورة للانضباط</h3><p>تطبيق يحجب مواقع التواصل والتطبيقات الملهية في أوقات المراجعة، حتى تركّز على هدفك.</p><p class="meta">قريبًا على هاتفك — سيعلمك الأستاذ عند صدوره.</p></div>
  <div class="remind"><b>⏰ ذكّرني بتمرين اليوم</b><span>تنبيهات تحفيزية تصلك بعد 5 د ثم 10 د ثم ساعة ثم ساعتين ثم 3 ساعات من فتحك للمنصة.</span>
  <button class="btn ${remOn() ? '' : 'pri'}" style="width:auto" data-act="remind">${remOn() ? 'إيقاف التذكير' : 'فعّل التذكير'}</button></div></section>`;

/* ---------- ألوان الفصول والوحدة الحالية ---------- */
// خمري للفصل الأول، أخضر للثاني، أزرق للثالث: اللون نفسه في الرئيسية والبرنامج وصفحة الوحدة
const TCOL = { t1: '#8f0d05', t2: '#00704a', t3: '#1a5fd0', bac: '#6d22e8', func: '#a34a00' };
const tcol = (k) => TCOL[k] || '#39424f';
const nowUnit = (term) => { const w = weekAt(Date.now()); return termAt(Date.now()) === term ? (unitsIn(cur(), term).filter((x) => x.w && x.w[0] <= w && w <= x.w[1]).pop() || {}).k : ''; };
// وحدة اليوم من التوزيع السنوي. في أسابيع الاختبارات نأخذ الوحدة القادمة، ومن لا توزيع له فوحدة آخر موضوع
function todayUnit() {
  const w = weekAt(Date.now()), term = termAt(Date.now()), k = nowUnit(term);
  if (k) return { term, k };
  const next = TERM_KEYS.flatMap((t) => unitsIn(cur(), t).map((x) => ({ term: t, k: x.k, w: x.w }))).find((x) => x.w && x.w[0] > w);
  if (next) return next;
  const t = latestTopic(); if (!t) return null;
  const p = whereIs(t); return { term: p.term, k: p.unit };
}
const glyph = (k, i) => (SPECIAL[k] ? ic(k === 'mix' ? 'book' : 'timer', 18) : `<i>${GLYPH[k] || i + 1}</i>`);
const unitRow = (term, k, i, here) => {
  const L = inUnit(term, k), u = findUnit(cur(), k, term), done = getDone(), d = L.filter((t) => done.has(t.id)).length, all = L.length > 0 && d === L.length, sc = scopeOf(S.profile.level, S.profile.stream, k);
  const past = u && u.w && u.w[1] < weekAt(Date.now());
  const tag = L.length ? 'summary' : `a href="#/unit/${term}/${k}"`;
  const row = `<${tag} class="urow yr ${L.length ? '' : 'none'} ${here ? 'here' : ''} ${past || all ? 'past' : ''}" style="--c:${tcol(term)}"><span class="uno" aria-hidden="true">${all ? ic('check', 20) : glyph(k, i)}</span>
    <span class="ub"><b>${esc(unitTitle(k, term))}</b><small>${[here ? 'أنت هنا،' : '', u ? weeksText(u) : '', sc === 'mt' || sc === 'maths' ? `(${SCOPE_NAMES[sc]})` : ''].filter(Boolean).join(' ')}</small></span>
    <span class="uc">${L.length ? `${countText(L)}<small>أنجزت ${d} من ${L.length}</small>` : '<small>لا مواضيع بعد</small>'}</span></${tag.split(' ')[0]}>`;
  if (!L.length) return `<div class="ud">${row}</div>`;
  return `<details class="ud" data-u="${term}/${k}" style="--c:${tcol(term)}" ${S.openU[term + '/' + k] ?? here ? 'open' : ''}>${row}<div class="rows">${L.map((t) => topicRow(t, done, KINDS[t.kind] || '')).join('')}<a class="row more" href="#/unit/${term}/${k}">${ic('fwd', 22)}<span><b>صفحة الوحدة ومحتواها</b></span></a></div></details>`;
};
// حالة الموضوع بكلمة واضحة
const state = (t, done) => (!t.locked ? (done.has(t.id) ? ['dn', '✓ أنجزته'] : ['op', 'مفتوح']) : askPending(t) ? ['wt', 'طلبك عند الأستاذ'] : t.ask ? ['rq', 'اطلب التفعيل'] : ['lk', 'مقفل']);
const topicRow = (t, done, small) => { const [c, x] = state(t, done); if (t.locked && c !== 'wt') return `<div class="row rq"><a href="#/topic/${encodeURIComponent(t.id)}"><b>${tname(t)}</b><small>${small}</small></a><button class="stt rq" data-act="rowreq" data-id="${esc(t.id)}" aria-label="${REQ} لفتح: ${esc(t.title)}">${REQ}</button></div>`; return `<a class="row" href="#/topic/${encodeURIComponent(t.id)}"><span><b>${tname(t)}</b><small>${small}</small></span><em class="stt ${c}">${x}</em></a>`; };

/* ---------- فصول السنة، وداخل كل فصل: المواضيع حسب النوع ---------- */
const inTerm = (term) => (S.topics || []).filter((t) => shelfOf(t).term === term);
const termKeys = () => [...TERM_KEYS, ...['func', 'bac', 'other'].filter((k) => (k !== 'other' && S.profile.level === '3as') || inTerm(k).length)];
function termCards() {
  const now = (todayUnit() || {}).term, done = getDone();
  return `<div class="tms">${termKeys().map((k) => { const L = inTerm(k), d = L.filter((t) => done.has(t.id)).length; return `<a class="tm ${k === now ? 'now' : ''}" style="--c:${tcol(k)}" href="#/term/${k}"><span><b>${termTitle(k)}</b><small>${L.length ? count(L.length, N.exam) + (d ? `، أنجزت ${d}` : '') : 'لا مواضيع بعد'}</small></span>${k === now ? '<em>أنت هنا</em>' : ic('fwd', 20)}</a>`; }).join('')}</div>`;
}
// الخانة الحمراء في الرئيسية: الفصل، ثم وحداته، ثم الموضوع أو طلبه
function browseBox() {
  return `<nav class="brw" aria-labelledby="brwh"><h2 id="brwh">تصفّح من هنا المواضيع حسب الفصول والوحدات</h2><p>وأرسل طلبًا للموضوع الذي تريد معاينته</p>
   <div>${termKeys().map((k) => { const n = inTerm(k).length; return `<a class="${TERM_KEYS.includes(k) ? '' : 'wide'}" href="#/${TERM_KEYS.includes(k) ? 'units' : 'term'}/${k}"><b>${termTitle(k)}</b><small>${n ? count(n, N.exam) : 'لا مواضيع بعد'}</small></a>`; }).join('')}</div></nav>`;
}
const steps = () => `<ol class="stp"><li>اضغط الوحدة لترى مواضيعها.</li><li>الموضوع المفتوح: اضغط عنوانه واقرأه.</li><li>الموضوع المقفل: اضغط «${REQ}»، ويصلك إشعار حين يفتحه لك الأستاذ.</li></ol>`;
function viewTerm(term) {
  if (!S.topics) return viewDash();
  const L = inTerm(term), done = getDone(), now = todayUnit() || {}, units = TERM_KEYS.includes(term), by = units && S.tview === 'unit' ? 'unit' : 'type';
  // داخل النوع: بترتيب وحدات التوزيع السنوي
  const order = TERM_KEYS.flatMap((k) => unitKeys(k).map((u) => k + '/' + u)), at = (t) => { const w = whereIs(t), i = order.indexOf(w.term + '/' + w.unit); return i < 0 ? 999 : i; };
  const small = (t) => { const w = whereIs(t); return [esc(unitTitle(w.unit === 'exams' ? 'mix' : w.unit, w.term)), t.private ? 'واجب خاص' : ''].filter(Boolean).join('، '); };
  const sub2 = (t, k) => (k === 'exam' ? KINDS[t.kind] || '' : small(t));
  const F = Object.entries(term === 'bac' ? BAC_BOXES : term === 'func' ? FUNC_BOXES : BOXES).map(([k, name]) => [k, name, L.filter((t) => shelfOf(t).box === k).map((t, i) => [t, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map((x) => x[0])]).filter((x) => x[2].length);
  root.innerHTML = `${top()}
  <main class="wrap term" style="--c:${tcol(term)}"><div class="vh band"><a class="btn sm" href="#/plan">${ic('back', 16)} الأقسام</a><h1>${termTitle(term)}</h1><p class="crumb">${LEVELS[S.profile.level] || ''} <i aria-hidden="true">◂</i> ${STREAMS[S.profile.stream] || ''}</p>${term === 'func' ? '<p>دوال مقترحة لبكالوريا 2027، مع المتتاليات والتكاملات.</p>' : ''}</div>
   ${units ? `<div class="picks" role="group" aria-label="طريقة العرض">${[['type', 'حسب النوع'], ['unit', 'حسب الوحدة']].map(([k, t]) => `<button class="${by === k ? 'on' : ''}" aria-pressed="${by === k}" data-act="tview" data-k="${k}">${t}</button>`).join('')}</div>` : ''}
   ${by === 'unit' ? (unitKeys(term).length ? steps() : '') + (unitKeys(term).map((k, i) => unitRow(term, k, i, now.term === term && now.k === k)).join('') || `<div class="empty">لا مواضيع في ${termTitle(term)} بعد.</div>`)
    : F.map(([k, name, X], i) => `<details class="fd" ${i === 0 || X.length <= 3 ? 'open' : ''}><summary><b>${name}</b><small>${count(X.length, N.exam)}</small></summary><div class="rows">${X.map((t) => topicRow(t, done, sub2(t, k))).join('')}</div></details>`).join('') || `<div class="empty">لا مواضيع في ${termTitle(term)} بعد.${units ? ' اضغط «حسب الوحدة» لترى برنامجه.' : ''}</div>`}
   <h2 class="pickh" style="margin-top:20px">فصول السنة</h2>
   <nav class="picks" aria-label="فصول السنة">${termKeys().map((k) => `<a class="${k === term ? 'on' : ''}" ${k === term ? 'aria-current="true"' : ''} href="#/${by === 'unit' && TERM_KEYS.includes(k) ? 'units' : 'term'}/${k}">${termTitle(k)}</a>`).join('')}</nav>
  </main>${footer()}`;
  root.querySelectorAll('details[data-u]').forEach((d) => d.addEventListener('toggle', () => { S.openU[d.dataset.u] = d.open; }));
  acts({ ...rowReq, install: doInstall, tview: (el) => { S.tview = el.dataset.k; viewTerm(term); root.querySelector('.picks button.on').focus(); } });
}
/* ---------- الأقسام: السنة ثم الشعبة ثم الفصل ---------- */
// التلميذ يفتح مواضيع سنته وشعبته فقط (قواعد Firestore)، ويرى في بقية السنوات والشعب البرنامج دون مواضيع.
// نسخة المتجر دون المتوسط، إلا لمن هو مسجل فيه
const levelKeys = () => ['3as', '2as', '1as', '4am', '3am', '2am', '1am', 'univ'].filter((k) => !PLAY || !k.endsWith('am') || k === S.profile.level);
const mine = (l, st) => l === S.profile.level && st === S.profile.stream;
const defStream = (l) => { const o = streamsForLevel(l); return o.includes(S.profile.stream) ? S.profile.stream : o[0]; };
function otherPlan(l, st) {
  const c = curriculum(l, st), who = l === 'univ' || l.endsWith('am') ? LEVELS[l] : `${LEVELS[l]}، ${STREAMS[st]}`;
  const head = `<div class="note2">هذا قسم ${who}. مواضيعه تُفتح لتلاميذ هذا القسم، وأنت مسجل في ${LEVELS[S.profile.level] || ''}، ${STREAMS[S.profile.stream] || ''}. <a href="#/plan">عد إلى قسمك</a></div>`;
  if (!c) return head + '<div class="empty">لم يُضف برنامج هذا المستوى بعد.</div>';
  return head + TERM_KEYS.map((term) => { const U = unitsIn(c, term); return U.length ? `<section class="yterm" style="--c:${tcol(term)}"><h2>${termTitle(term)}</h2><div>${U.map((u, i) => `<details class="ud" style="--c:${tcol(term)}"><summary class="urow yr" style="--c:${tcol(term)}"><span class="uno" aria-hidden="true">${glyph(u.k, i)}</span><span class="ub"><b>${esc(u.name)}</b><small>${weeksText(u)}</small></span><span class="uc"></span></summary><ol class="uitems">${u.items.map((x) => `<li>${renderRich(x)}</li>`).join('')}</ol></details>`).join('')}</div></section>` : ''; }).join('');
}
function viewPlan(l, st) {
  if (!l || !levelKeys().includes(l)) l = S.profile.level;
  if (!streamsForLevel(l).includes(st)) st = l === S.profile.level ? S.profile.stream : defStream(l);
  const own = mine(l, st), streams = streamsForLevel(l);
  const chip = (on, href, t, me) => `<a class="${on ? 'on' : ''}" ${on ? 'aria-current="true"' : ''} href="${href}">${t}${me ? ' <small>قسمك</small>' : ''}</a>`;
  root.innerHTML = `${top()}
  <main class="wrap plan"><div class="vh band"><h1>أقسام الأسطورة</h1></div>
   <h2 class="pickh">السنة والمستوى</h2>
   <nav class="picks" aria-label="السنة والمستوى">${levelKeys().map((k) => chip(k === l, '#/plan/' + k, LEVELS[k], k === S.profile.level)).join('')}</nav>
   ${streams.length > 1 ? `<h2 class="pickh">الشعبة</h2><nav class="picks" aria-label="الشعبة">${streams.map((k) => chip(k === st, `#/plan/${l}/${k}`, STREAMS[k], mine(l, k))).join('')}</nav>` : ''}
   ${own ? `<h2 class="pickh">الفصل</h2>${termCards()}` : otherPlan(l, st)}
  </main>${footer()}`;
  if (!own) typeset(root.querySelector('main'));
  acts({ install: doInstall });
}
const levelsBox = () => `<section class="lvls" aria-labelledby="lvh"><h2 id="lvh">السنوات والمستويات</h2><div>${levelKeys().map((k) => `<a href="#/plan/${k}" class="${k === S.profile.level ? 'on' : ''}"><b>${LEVELS[k]}</b><small>${k === S.profile.level ? 'قسمك' : k === '3as' ? 'بكالوريا' : k === '4am' ? 'شهادة التعليم المتوسط' : ''}</small></a>`).join('')}</div></section>`;

/* ---------- الرئيسية: درس اليوم ---------- */
function viewDash() {
  const p = S.profile, all = S.topics || [];
  touchStreak();
  const now = S.topics ? todayUnit() : null, u = now && findUnit(cur(), now.k, now.term);
  const lastT = all.find((t) => t.id === localStorage.getItem('alostora_last_' + S.user.uid) && !t.locked && !getDone().has(t.id)), fresh = latestTopic(), go = lastT || fresh;
  const week = weekAt(Date.now()), done = getDone(), mineL = mineGroups().flatMap((g) => g.L).filter((t) => t.access === 'vip' || t.access === 'course'), own = mineL.length;
  const since = Date.now() - 7 * 864e5, news = all.filter((t) => !t.private && pubAt(t) >= since).sort((a, b) => pubAt(b) - pubAt(a)).slice(0, 3);
  const block = (h, L, more) => (L.length ? `<section class="blk"><h2>${h}</h2><div class="rows">${L.map((t) => topicRow(t, done, `${KINDS[t.kind] || ''}، ${termTitle(shelfOf(t).term)}`)).join('')}${more || ''}</div></section>` : '');
  const tile = (h, e, k, name, small) => `<a class="tile" style="--k:${k}" href="${h}">${n3(e)}<span><b>${name}</b>${small ? `<small>${small}</small>` : ''}</span></a>`;
  const todo = hwTodo().length;
  root.innerHTML = `${top()}
  <main class="today" style="--c:${tcol(now && now.term)}">
   <section class="hero2"><div class="wrap">
     <img class="tahiya" src="tahiya.webp" width="760" height="175" alt="تحيات أبو حرب أسيد إليكم">
     <h1>الأسطورة <b>Education</b></h1><p class="motto">أبسط مما ترى، وأعمق مما تظن</p>
     <p class="hi">السلام عليكم <b>${esc(p.name)}</b>، هنيئًا لك أول خطوات النجاح</p>
   </div></section>
   <div class="wrap">
   ${sub(p).active ? '' : subBanner(p)}
   ${discBox()}
   ${newMarks().length ? marksBox() : ''}
   ${S.topics ? browseBox() : ''}
   <section class="gift"><h2>${!S.topics ? 'جارٍ التحميل…' : now ? `📖 درس اليوم: <a href="#/unit/${now.term}/${now.k}">${esc(unitTitle(now.k, now.term))}</a>` : '📖 مواضيعك'}</h2>
     <p>${now && u ? [week ? 'وصلنا إلى الأسبوع ' + week : '', termTitle(now.term)].filter(Boolean).join('، ') : `${LEVELS[p.level] || ''}، ${STREAMS[p.stream] || ''}`}</p>
     ${go ? `<a class="go" href="#/topic/${encodeURIComponent(go.id)}"><span><small>${lastT ? 'تابع من حيث توقفت' : 'آخر موضوع منشور'}</small><b>${esc(go.title)}</b></span>${ic('fwd', 24)}</a>` : ''}</section>
   <nav class="tiles" aria-label="أقسام المنصة">
     ${tile('#/plan', 'plan', '#ff7a18', 'أقسام الأسطورة', 'السنة والشعبة والفصل')}
     ${tile('#/mine', 'mine', '#7b2ff7', 'حصرياتي', own ? 'المفتوح لك: ' + own : 'ما يفتحه لك الأستاذ')}
     ${tile('#/all', 'books', '#00a86b', 'الكتب والمواضيع', 'ابحث بالعنوان أو الرقم')}
     ${tile('#/homework', 'hw', '#1f6feb', 'واجباتي', todo ? count(todo, ['واجب ينتظرك', 'واجبان ينتظرانك', 'واجبات تنتظرك', 'واجبًا ينتظرك']) : 'حُلّها وأرسلها')}
     ${tile(fresh ? '#/topic/' + encodeURIComponent(fresh.id) : '#/all', 'news', '#e91e63', 'جديد الأسطورة', fresh ? fmtDate(pubAt(fresh)) : '')}
     ${tile('#/services', 'zoom', '#0aa7b8', 'حصة على زوم', 'اطلب حصتك من هنا')}</nav>
   ${newMarks().length ? '' : marksBox()}
   ${isBac() ? kutubBox() : ''}
   ${hwBanner()}
   ${block('مواضيعك المفتوحة لك', mineL.slice(0, 3), own > 3 ? `<a class="row more" href="#/mine"><span><b>كل مواضيعك المفتوحة: ${own}</b></span>${ic('fwd', 20)}</a>` : '')}
   ${block('جديد هذا الأسبوع', news)}
   ${levelsBox()}
   ${S.topics ? '' : '<div class="skel"></div>'}
   ${notesBox()}
   ${p.preview || S.offline ? '' : pushCard()}
   ${honorBoard()}
   </div></main>${footer()}`;
  armReminders();
  acts({ ...rowReq, reqvip: reqVip, install: doInstall });
  wirePush(root, S.user.uid, render);
}

/* ---------- حسابي: الواجبات والاشتراك والخدمات والتذكير ---------- */
function viewMe() {
  const p = S.profile, all = S.topics || [], done = getDone(), n = all.filter((t) => done.has(t.id)).length, st = touchStreak(), xp = st.xp || 0, todo = hwTodo().length;
  const row = (h, i, b, small) => `<a class="row" href="${h}">${ic(i, 22)}<span><b>${b}</b><small>${small}</small></span></a>`;
  root.innerHTML = `${top()}
  <main class="wrap me"><div class="vh band"><h1 class="kuf">${esc(p.name)}</h1><p><span class="chip gold">${LEVELS[p.level] || ''}</span> <span class="chip gold">${STREAMS[p.stream] || ''}</span></p></div>
   <p class="mst"><b>${n}</b> من ${all.length} موضوعًا أنجزتها<span>${st.streak || 1} يوم متتالٍ، ${xp} نقطة، المستوى ${Math.floor(xp / 100) + 1}</span></p>
   ${subBanner(p)}
   ${discBox()}
   <div class="rows">
    ${row('#/homework', 'inbox', 'واجباتي المنزلية', todo ? count(todo, ['واجب ينتظر حلك', 'واجبان ينتظران حلك', 'واجبات تنتظر حلك', 'واجبًا ينتظر حلك']) : 'لا واجب ينتظر حلك')}
    ${p.cls ? row('#/marks', 'cap', 'علاماتي', 'قسم ' + esc(p.clsName || '') + ' بالثانوية') : ''}
    ${isBac() ? row('#/kutub', 'book', KTITLE, 'كتب تلاميذ البكالوريا') : ''}
    ${row('#/services', 'chat', 'خدمات الأستاذ', 'فتح الدورات، حصة زوم، الكتب، خطة عمل')}
   </div>
   ${pushSwitch()}${disciplineBlock()}
   ${lockedVip().length ? vipBanner() : ''}
   ${installCard()}
   <p style="text-align:center;margin:26px 0">${logoutBtn}</p>
   ${p.preview ? '' : '<p class="meta" style="text-align:center"><a href="privacy.html">سياسة الخصوصية</a> · <a href="#/delete">حذف حسابي</a></p>' + `<p class="meta" style="text-align:center">رقم هذا الجهاز: <b dir="ltr">${devCode(deviceId())}</b></p>`}</main>${footer()}`;
  acts({ remind: toggleRemind, reqvip: reqVip, logout: doLogout, install: doInstall });
  wirePush(root, S.user.uid, render);
}

/* ---------- حذف الحساب: من داخل المنصة، ومن صفحة delete-account.html ---------- */
// ما يخص هذا الحساب على هذا الجهاز. معرّف الجهاز نفسه يبقى لأنه ليس خاصا بحساب
function forgetLocal(uid) {
  accSet(accs().filter((x) => x !== uid));
  try { Object.keys(localStorage).filter((k) => k.endsWith(uid) || /^alo-(draft-|push$)/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* وضع خفي */ }
  keepLast(null); stopProgress();
  return clearOffline(uid);
}
function viewDelete() {
  const uid = S.user.uid;
  root.innerHTML = `${demoBar()}${header(logoutBtn)}
  <main class="wrap"><form id="del" class="panel" style="max-width:560px;margin:24px auto">
   <h1 style="margin-top:0;font-size:1.5em">حذف حسابي</h1>
   <p>الحساب: <b dir="ltr">${esc(S.user.email)}</b></p>
   <p>يُحذف نهائيًا ولا يمكن استرجاعه:</p>
   <ul style="line-height:2;padding-right:22px"><li>حساب الدخول، واسمك وبريدك وهاتفك</li><li>طلباتك وحلول الواجبات التي أرسلتها</li><li>إشعاراتك وكل ما فُتح لك من مواضيع</li><li>ما بقي من مدة اشتراكك، دون تعويض تلقائي</li></ul>
   <label for="del-p">اكتب كلمة السر للتأكيد</label><input id="del-p" name="password" type="password" required dir="ltr" autocomplete="current-password" style="text-align:right">
   <label class="chk" style="margin:14px 0"><input type="checkbox" name="sure" required><span>أفهم أن الحذف نهائي</span></label>
   <div class="err" id="del-e" role="alert" hidden></div>
   <button class="btn red">احذف حسابي نهائيًا</button>
   <p style="text-align:center"><a href="#/me">رجوع دون حذف</a></p></form></main>${footer()}`;
  acts({ logout: doLogout });
  const f = root.querySelector('#del'), btn = f.querySelector('button'), err = f.querySelector('#del-e');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'جارٍ الحذف…'; err.hidden = true;
    // وإلا أعادت مراقبة الإشعارات حفظ نسخة على الجهاز أثناء الحذف
    if (stopNotes) { stopNotes(); stopNotes = null; }
    try {
      if (navigator.onLine === false && !demo) throw { code: 'unavailable' };
      await backend.deleteAccount(f.password.value);
      await forgetLocal(uid);
      location.hash = '#/';
      toast('حُذف حسابك وبياناتك نهائيًا.', 'ok');
    } catch (er) {
      err.textContent = /wrong-password|invalid-credential/.test(er.code || '') ? 'كلمة السر غير صحيحة.' : er.code === 'permission-denied' ? 'لم يكتمل الحذف. راسل الأستاذ من صفحاته أسفله ليحذف حسابك.' : arErr(er);
      err.hidden = false; btn.disabled = false; btn.textContent = 'احذف حسابي نهائيًا';
    }
  });
}

/* ---------- صفحة الوحدة: دروس، تمارين وسلاسل، بكالوريا، ومحتوى التوزيع السنوي ---------- */
const UTABS = [['lesson', 'الدروس'], ['summary', 'الملخصات'], ['ex', 'التمارين'], ['bac', 'البكالوريا'], ['rev', 'المراجعة']];
const UEMPTY = { lesson: 'لم يُنشر درس في هذه الوحدة بعد.', ex: 'لم تُنشر تمارين في هذه الوحدة بعد.', bac: 'لم تُنشر مواضيع بكالوريا في هذه الوحدة بعد.' };
// كتاب الوحدة يظهر أولا فوق كل الأقسام ليكون مرجعا، وفي الفصلين إن امتدت الوحدة عليهما
const isRef = (t) => t.kind === 'lesson' && /^كتاب الأستاذ/.test(t.title || '');
const unitBooks = (k) => (S.topics || []).filter((t) => isRef(t) && whereIs(t).unit === k);
function viewUnit(term, k) {
  const name = unitTitle(k, term), keys = unitKeys(term);
  if (!S.topics) return viewDash();
  if (!name || !(TERMS[term] || term === 'other')) { location.hash = '#/'; return; }
  const L = inUnit(term, k), u = findUnit(cur(), k, term), sc = scopeOf(S.profile.level, S.profile.stream, k), done = getDone(), fav = getFav();
  const books = k === 'mix' ? [] : unitBooks(k), of = (ty) => L.filter((t) => whereIs(t).type === ty && !books.includes(t)), id = term + '/' + k, tabs = k === 'exams' ? [] : UTABS.filter(([ty]) => ty === 'lesson' || ty === 'ex' || (ty === 'bac' && S.profile.level === '3as') || of(ty).length);
  const tab = S.utab[id] || (tabs.find(([ty]) => of(ty).length) || ['lesson'])[0], show = tabs.length ? of(tab) : L, empty = tab === 'lesson' && books.length ? 'درس هذه الوحدة في كتابها أعلاه.' : UEMPTY[tab];
  const other = TERM_KEYS.find((t) => t !== term && findUnit(cur(), k, t));
  const i = keys.indexOf(k), step = (j, lab) => (keys[j] ? `<a class="btn" href="#/unit/${term}/${keys[j]}"><small>${lab}</small> ${esc(unitTitle(keys[j], term))}</a>` : '<span></span>');
  root.innerHTML = `${top()}
  <main class="wrap unit" style="--c:${tcol(term)}">
   <div class="vh band"><a class="btn sm" href="#/term/${term}">${ic('back', 16)} ${termTitle(term)}</a>
    <h1 class="kuf">${esc(name)}</h1>
    <p class="umeta">${[u ? weeksText(u) + (u.w ? ' من التوزيع السنوي' : '') : '', SCOPE_NAMES[sc] || ''].filter(Boolean).map((x) => `<span class="chip">${x}</span>`).join(' ')}${L.length ? ` <span class="chip">أنجزت ${L.filter((t) => done.has(t.id)).length} من ${L.length}</span>` : ''}</p></div>
   ${books.length ? `<section class="uref"><h2>${ic('book', 20)} كتاب الوحدة، مرجعك الأول</h2><div class="grid">${books.map((t) => card(t, done, fav)).join('')}</div></section>` : ''}
   ${tabs.length ? `<div class="utabs">${tabs.map(([ty, t]) => `<button class="${ty === tab ? 'on' : ''}" aria-pressed="${ty === tab}" data-act="utab" data-k="${ty}">${t} <b>${of(ty).length}</b></button>`).join('')}</div>` : ''}
   ${show.length ? `<div class="grid">${show.map((t) => card(t, done, fav)).join('')}</div>` : `<div class="empty uempty">${empty}</div>`}
   ${u && u.items.length ? `<section class="prog"><h2>${u.w ? 'محتوى الوحدة حسب التوزيع السنوي' : 'محتوى الوحدة'}</h2><ol>${u.items.map((x) => `<li>${renderRich(x)}</li>`).join('')}</ol>${other ? `<p class="meta"><a href="#/unit/${other}/${k}">${TERM_KEYS.indexOf(other) > TERM_KEYS.indexOf(term) ? 'تتواصل هذه الوحدة في ' : 'بدأت هذه الوحدة في '}${TERMS[other]}</a></p>` : ''}</section>` : ''}
   <div class="nav2">${step(i - 1, 'السابقة:')}${step(i + 1, 'التالية:')}</div>
  </main>${footer()}`;
  typeset(root.querySelector('.prog'));
  acts({ logout: doLogout, install: doInstall, utab: (el) => { S.utab[id] = el.dataset.k; viewUnit(term, k); const b = root.querySelector('.utabs .on'); if (b) b.focus(); } });
}

/* ---------- المواضيع المفتوحة لك: كل ما يستطيع التلميذ فتحه الآن، مجموعا في مكان واحد ---------- */
const MINE = 'مواضيعك الحصرية الخاصة بك';
// ما فتحه الأستاذ لهذا التلميذ أولا، ثم المفتوح لكل المقبولين
function mineGroups() {
  const open = (S.topics || []).filter((t) => !t.locked), own = (S.profile.courses || []).filter((c) => COURSES[c]), of = (c) => open.filter((t) => t.access === 'course' && (t.course || 'functions') === c);
  return [
    { h: 'حصريات الأسطورة', L: open.filter(pubVip) },
    ...own.map((c) => ({ h: COURSES[c], L: of(c) })),
    { h: 'واجبات خاصة بك', L: open.filter((t) => t.private) },
    { h: 'مفتوحة لكل تلميذ مقبول', L: open.filter((t) => t.access !== 'vip' && t.access !== 'course') }
  ].filter((g) => g.L.length);
}
const mineNone = () => `<div class="empty">حسابك مقبول، ولم يفتح لك الأستاذ أي موضوع حصري بعد. ستجد هنا كل موضوع يفتحه لك.${lockedVip().some((t) => !t.ask) ? '<br><button class="btn pri" style="width:auto" data-act="reqvip">اختر موضوعًا واطلب فتحه</button>' : ''}</div>`;
// آخر موضوع نُشر ويستطيع التلميذ فتحه
const pubAt = (t) => t.stampAt || t.createdAt || 0;
const latestTopic = () => (S.topics || []).filter((x) => !x.locked && !x.private && pubAt(x)).sort((a, b) => pubAt(b) - pubAt(a))[0];
function viewMine() {
  if (!S.topics) return viewDash();
  const G = mineGroups(), n = G.reduce((s, g) => s + g.L.length, 0), done = getDone(), fav = getFav();
  root.innerHTML = `${top()}
  <main class="wrap mine"><div class="vh band"><h1>${MINE}</h1><p class="meta">${n ? 'اضغط أي موضوع لفتحه.' : ''}</p></div>
   ${sub(S.profile).active ? '' : subBanner(S.profile)}
   ${n ? '' : mineNone()}
   ${G.map((g) => `<section><h2>${esc(g.h)}</h2><div class="grid">${g.L.map((t) => card(t, done, fav)).join('')}</div></section>`).join('')}
   ${n && lockedVip().length ? vipBanner() : ''}</main>${footer()}`;
  acts({ logout: doLogout, install: doInstall, reqvip: reqVip });
}

/* ---------- كل المواضيع: بحث وتصفية ---------- */
function viewAll() {
  const all = S.topics || [], kinds = ['all', 'fav', ...(all.some((t) => t.locked) ? ['locked'] : []), ...Object.keys(KINDS).filter((k) => all.some((t) => t.kind === k))];
  if (!kinds.includes(S.kind)) S.kind = 'all';
  root.innerHTML = `${top()}
  <main class="wrap"><div class="vh band has-bar"><h1>الكتب والمواضيع</h1><p>كتب وسلاسل ومواضيع الأستاذ بن شريف عبد الكريم لشعبتك، في مكان واحد.</p></div>
   <div class="bar"><input id="q" type="search" aria-label="ابحث بالعنوان أو الرقم أو الوحدة أو السنة" placeholder="ابحث بالعنوان أو الرقم أو الوحدة أو السنة" value="${esc(S.q)}">
    <div class="kinds">${kinds.map((k) => `<button class="${S.kind === k ? 'on' : ''}" aria-pressed="${S.kind === k}" data-k="${k}">${k === 'all' ? 'الكل' : k === 'fav' ? '⭐ المفضلة' : k === 'locked' ? '🔒 المقفلة' : KINDS[k]}</button>`).join('')}</div></div>
   <p class="meta" id="qn" role="status"></p><div class="grid" id="grid"></div></main>${footer()}`;
  const flat = (s) => String(s).toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
  const draw = () => {
    const done = getDone(), fav = getFav(), ws = flat(S.q).split(/\s+/).filter(Boolean);
    const L = all.filter((t) => (S.kind === 'all' || (S.kind === 'fav' ? fav.has(t.id) : S.kind === 'locked' ? t.locked : t.kind === S.kind)) && ws.every((w) => flat(numText(t) + ' ' + t.title + ' ' + (t.year || '') + ' ' + whereText(t)).includes(w)));
    root.querySelector('#grid').innerHTML = L.map((t) => card(t, done, fav)).join('');
    root.querySelector('#qn').textContent = L.length ? count(L.length, N.exam) + (S.kind === 'locked' ? '. افتح الموضوع الذي تريده واضغط زر الطلب.' : '') : !all.length ? 'لم تُضف مواضيع لشعبتك بعد.' : S.kind === 'fav' && !fav.size ? 'لا مواضيع في المفضلة. افتح موضوعًا واضغط «أضف للمفضلة».' : 'لا نتائج. جرّب كلمة أخرى أو اختر «الكل».';
  };
  draw();
  const q = root.querySelector('#q');
  q.addEventListener('input', () => { S.q = q.value; draw(); });
  root.querySelectorAll('.kinds button').forEach((b) => b.addEventListener('click', () => { S.kind = b.dataset.k; root.querySelectorAll('.kinds button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); draw(); }));
  acts({ logout: doLogout, install: doInstall });
}

/* ---------- كتب الأستاذ ومؤلفاته: لتلاميذ البكالوريا ---------- */
const KTITLE = 'كتب الأستاذ ومؤلفاته';
const isBac = () => S.profile.level === '3as';
const kcover = (w) => (w.art ? `<span class="kcov kart"><img src="logo-h.png" alt="" loading="lazy"><b>${w.n}</b></span>` : `<img class="kcov" src="covers/${w.k}.webp" width="400" height="566" alt="" loading="lazy">`);
function kutubBox() {
  const L = KUTUB.filter((w) => !w.art && forStream(w, S.profile.stream));
  return `<a class="kbox" href="#/kutub"><span class="kfan" aria-hidden="true">${L.slice(0, 3).map(kcover).join('')}</span><span class="ktx"><b>${KTITLE}</b><small>كتب خاصة بتلاميذ البكالوريا</small></span>${ic('fwd', 24)}</a>`;
}
function viewKutub() {
  if (!S.topics) return viewDash();
  const done = getDone(), st = S.profile.stream;
  const act = (w) => {
    const t = topicOf(w, S.topics), [c, x] = t ? state(t, done) : [];
    if (t && (!t.locked || t.ask)) return `<em class="stt ${c}">${x}</em><a class="btn sm ${t.locked ? '' : 'pri'}" href="#/topic/${encodeURIComponent(t.id)}">${t.locked ? 'صفحة الكتاب' : 'اقرأ الكتاب'}</a>`;
    // الطلب من هنا يحمل اسم الكتاب، فيعرف الأستاذ ما يفتحه
    return ordered(w, S.reqs) || (t && askPending(t)) ? '<em class="stt wt">طلبك عند الأستاذ</em>' : `${t ? '<em class="stt lk">مقفل</em>' : ''}<button class="btn sm pri" data-act="korder" data-k="${w.k}">${t ? 'اطلب فتحه' : 'اطلبه من الأستاذ'}</button>`;
  };
  const item = (w, own) => `<article class="kb">${kcover(w)}<div><h3>${w.n}</h3><p>${w.d}.</p><p class="kmeta">${[FOR[w.s] + (w.also ? ' وتسيير واقتصاد' : ''), w.c ? count(w.c, ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة']) : ''].filter(Boolean).join('، ')}</p>${own ? `<p class="kact">${act(w)}</p>` : ''}</div></article>`;
  const other = KUTUB.filter((w) => !forStream(w, st));
  root.innerHTML = `${top()}
  <main class="wrap kutub"><div class="vh band"><a class="btn sm" href="#/">${ic('back', 16)} الرئيسية</a><h1>${KTITLE}</h1><p>كتب خاصة بتلاميذ البكالوريا، من تأليف الأستاذ بن شريف عبد الكريم.</p></div>
   ${Object.entries(KGROUPS).map(([g, h]) => [h, KUTUB.filter((w) => w.g === g && forStream(w, st))]).filter((x) => x[1].length).map(([h, L]) => `<section><h2>${h}</h2><div class="kbs">${L.map((w) => item(w, 1)).join('')}</div></section>`).join('')}
   ${other.length ? `<details class="fd"><summary><b>كتب لشعب أخرى</b><small>${other.length}</small></summary><div class="kbs">${other.map((w) => item(w)).join('')}</div></details>` : ''}
  </main>${footer()}`;
  acts({ logout: doLogout, install: doInstall, korder: async (el) => {
    const w = KUTUB.find((x) => x.k === el.dataset.k); if (!w || el.disabled) return; el.disabled = true;
    const t = topicOf(w, S.topics); // المنشور يُطلب بمعرّفه فيفتحه الأستاذ بضغطة
    const r = { uid: S.user.uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: t ? ASK + t.id : 'books', message: orderText(w) };
    try { await sendReq(r); S.reqs = [{ ...r, id: 'l' + Date.now(), status: 'new', createdAt: Date.now() }, ...S.reqs]; toast('وصل طلبك إلى الأستاذ.', 'ok'); viewKutub(); }
    catch (e) { toast(arErr(e), 'err'); el.disabled = false; }
  } });
}

/* ---------- خانة إشعارات التلميذ: ما الذي تم قبوله/فتحه ---------- */
function notesBox() {
  const L = (S.notes || []).filter((n) => !isHw(n) && n.kind !== 'cls').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6);
  if (!L.length) return '';
  const to = (n) => (n.topicId ? '#/topic/' + encodeURIComponent(n.topicId) : isMark(n) && S.profile.cls ? '#/marks' : isWarn(n) ? '#/me' : '');
  const row = (n) => `<${to(n) ? `a href="${to(n)}"` : 'div'} class="noteItem"><span class="nok">${isWarn(n) ? '!' : '✓'}</span><div class="grow"><span>${esc(n.text)}</span><small class="meta">${fmtDate(n.createdAt)}</small></div></${to(n) ? 'a' : 'div'}>`;
  return `<div class="notesbox"><div class="nbh"><b>🔔 إشعاراتك</b></div>${row(L[0])}
   ${L.length > 1 ? `<details><summary>إشعارات سابقة (${L.length - 1})</summary>${L.slice(1).map(row).join('')}</details>` : ''}</div>`;
}

/* ---------- علاماتي: لتلاميذ أقسام الأستاذ بالثانوية فقط ---------- */
// رابط القسم يُحفظ على الجهاز: قد يفتحه من لم يُقبل بعد، فيجده في الرئيسية بعد قبوله
const JK = 'alo-join';
const joinSaved = () => { try { return localStorage.getItem(JK) || ''; } catch (e) { return ''; } };
const joinCid = () => (parseJoin(joinSaved()) || {}).cid || '';
const dobField = () => '<label for="f-d">تاريخ الميلاد</label><input id="f-d" name="dob" type="date" required min="1990-01-01" max="2016-12-31" autocomplete="bday"><small class="help">يطابقه الأستاذ مع قائمة القسم، ولا يراه غيره. يُحذف من حسابك بعد التأكيد.</small>';
const joinKeep = (h) => { try { if (h) localStorage.setItem(JK, h); else localStorage.removeItem(JK); } catch (e) { /* لهذه الزيارة فقط */ } };
const newMarks = () => S.notes.filter((n) => isMark(n) && !n.read);
// إعلان في الرئيسية يبقى حتى يفتح التلميذ علاماته
function marksBox() {
  const j = !S.profile.cls && parseJoin(joinSaved());
  if (j && !S.profile.preview) return `<a class="promo hwb mkb" href="${esc(joinSaved())}"><div><b>هل أنت من قسم ${esc(j.name)} بالثانوية؟</b><span>أرسل طلبك إلى الأستاذ لتظهر لك علاماتك.</span></div><span class="btn pri">تابع</span></a>`;
  if (!S.profile.cls) return '';
  const n = newMarks()[0], mk = n && (n.keys || []).length;
  return `<a class="promo hwb mkb" href="#/marks"><div><b>${n ? esc(n.text) : '📊 علاماتي'}</b><span>قسم ${esc(S.profile.clsName || '')}، الأستاذ بن شريف عبد الكريم</span></div><span class="btn ${n ? 'pri' : ''}">${mk ? 'شاهد علامتك' : 'افتحها'}</span></a>`;
}
// أوراق القسم تُقرأ مرة في الزيارة، وتُجدَّد عند وصول إشعار جديد
async function loadPapers(fresh) {
  if (S.papers && S.papers.cid === S.profile.cls && !fresh) return false;
  if (S.offline) return false;
  const cid = S.profile.cls;
  S.papers = { cid, L: await backend.listPapers({ cid, level: S.profile.level }) }; return true;
}
const paperOf = (t, k) => (S.papers && S.papers.cid === S.profile.cls ? S.papers.L : []).find((x) => x.term === t && x.k === k);
const partOf = (p, sol) => { const pg = (sol ? p.so : p.st) || [], tx = (sol ? p.solution : p.statement) || '', url = (sol ? p.solutionUrl : p.statementUrl) || ''; return pg.length || tx || url ? { pg, tx, url } : null; };
function viewMarks() {
  const p = S.profile, now = termAt(Date.now()), T = TERM_KEYS.filter((t) => t === now || FIELDS.some(([k]) => markOf(p, t, k) !== null || paperOf(t, k))).sort((a, b) => (b === now) - (a === now) || TERM_KEYS.indexOf(b) - TERM_KEYS.indexOf(a));
  // الجديد يبقى مميزا حتى يغادر التلميذ المنصة، والإعلان يختفي من الرئيسية
  S.mnew = S.mnew || new Set();
  const news = newMarks().length > 0;
  loadPapers(news).then((x) => { if (x && location.hash === '#/marks') viewMarks(); }).catch(() => {});
  if (!S.offline) newMarks().forEach((n) => { n.read = true; (n.keys || []).forEach((k) => S.mnew.add(n.term + k)); backend.markRead(n.id).catch(() => {}); });
  root.innerHTML = `${top()}
  <main class="wrap marks"><div class="vh band"><a class="btn sm" href="#/">${ic('back', 16)} الرئيسية</a><h1>علاماتي</h1><p>${esc(p.name)}، قسم ${esc(p.clsName || '')}</p></div>
   ${T.map((t) => { const L = FIELDS.map(([k, n]) => [k, n, markOf(p, t, k), paperOf(t, k)]).filter((x) => x[2] !== null || x[3]); return `<section class="mterm" style="--c:${tcol(t)}"><h2>${TERMS[t]}</h2>${L.length ? `<dl>${L.map(([k, n, v, w]) => `<div><dt>${n}${S.mnew.has(t + k) ? ' <em>جديدة</em>' : ''}</dt><dd>${v === null ? '<small>لا علامة بعد</small>' : `<bdi dir="ltr"><b>${showMark(v)}</b>/20</bdi>`}</dd>${w ? `<dd class="mpp">${partOf(w) ? `<a class="btn sm" href="#/paper/${t}/${k}">${ic('file', 16)} نص الموضوع</a>` : ''}${partOf(w, 1) ? `<a class="btn sm" href="#/paper/${t}/${k}" data-sol>${ic('check', 16)} الحل المفصل والتنقيط</a>` : ''}</dd>` : ''}</div>`).join('')}</dl>` : '<p class="meta">لم يضع الأستاذ علامات هذا الفصل بعد. يصلك إشعار عند وضعها.</p>'}</section>`; }).join('')}
   <p class="meta">علاماتك لا يراها إلا أنت والأستاذ. إن وجدت خطأ فراجع الأستاذ في القسم.</p></main>${footer()}`;
  acts({ install: doInstall });
  bind('.mpp a', 'click', (e) => { S.ptab = e.currentTarget.hasAttribute('data-sol') ? 'sol' : 'st'; });
}
// نص الفرض وحله: الصفحات تصل واحدة واحدة عند الاقتراب منها، فتفتح الورقة فورا
async function viewPaper(t, k) {
  const at = location.hash;
  if (!paperOf(t, k)) {
    root.innerHTML = `${top()}<main class="wrap"><div class="empty">جارٍ فتح الموضوع…</div></main>`;
    try { await loadPapers(); } catch (e) { toast(arErr(e), 'err'); }
    if (location.hash !== at) return;
    if (!paperOf(t, k)) { root.querySelector('.empty').innerHTML = `${S.offline || navigator.onLine === false ? OFF_MSG : 'لم يعد هذا الموضوع مرفقًا.'}<br><a class="btn sm" href="#/marks">علاماتي</a>`; return; }
  }
  const p = paperOf(t, k), v = markOf(S.profile, t, k), A = partOf(p), B = partOf(p, 1), sol = (S.ptab === 'sol' && !!B) || !A, X = sol ? B : A, br = parseBareme(p.bareme);
  const rich = X && X.tx ? renderRich(X.tx) : '', bk = rich && bookOf(rich);
  root.innerHTML = `${top()}
  <main class="wrap topic" style="--c:${tcol(t)}"><div class="vh"><a class="btn sm" href="#/marks">${ic('back', 16)} علاماتي</a><h1>${fieldName(k)}، ${TERMS[t]}</h1>${v === null ? '' : `<p class="pmark">علامتك <bdi dir="ltr"><b>${showMark(v)}</b>/20</bdi></p>`}</div>
   ${br.length ? `<section class="mterm brm"><h2>التنقيط</h2><dl>${br.map(([n, x]) => `<div><dt>${esc(n)}</dt><dd>${x === null ? '' : `<b>${showMark(x)}</b> ن`}</dd></div>`).join('')}</dl></section>` : ''}
   ${A && B ? `<div class="seg"><button class="${sol ? '' : 'on'}" aria-pressed="${!sol}" data-act="ptab" data-k="st">نص الموضوع</button><button class="${sol ? 'on' : ''}" aria-pressed="${sol}" data-act="ptab" data-k="sol">الحل المفصل</button></div>` : ''}
   <article class="doc pdfview ${X.pg.length || bk ? 'bkdoc' : 'pp-' + paper()}" id="doc" style="--z:${S.zoom}">${X.pg.length ? leaves(X.pg, copyOf()) : X.tx ? paperHtml(rich, { title: fieldName(k) }) : ''}</article>
   ${X.url ? `<p><a class="btn" target="_blank" rel="noopener" href="${esc(X.url)}">فتح الملف المرفق (PDF)</a></p>` : ''}
   ${X.pg.length || bk ? `<div class="tools" role="toolbar" aria-label="أدوات القراءة"><button data-act="zout" aria-label="تصغير">${ic('minus', 22)}</button><b id="zl">${Math.round(S.zoom * 100)}%</b><button data-act="zin" aria-label="تكبير">${ic('plus', 22)}</button></div>` : ''}</main>${footer()}`;
  const doc = root.querySelector('#doc');
  let q = Promise.resolve(); // صفحة بعد صفحة: تصل الأولى أسرع على الإنترنت البطيء
  if (X.pg.length) mountBook(doc, { b: p.id, load: (i) => (q = q.catch(() => {}).then(() => pageSrc(X.pg[i - 1].id))) }); else if (bk) mountBook(doc, bk); else lazyTypeset(doc);
  acts({ install: doInstall, zin: () => bkZoom(0.2), zout: () => bkZoom(-0.2), ptab: (el) => { S.ptab = el.dataset.k; const y = scrollY; viewPaper(t, k); scrollTo(0, y); } });
}
const psrc = new Map();
const pageSrc = (id) => { if (!psrc.has(id)) { const j = backend.paperPage(id).then((b) => URL.createObjectURL(new Blob([b]))); psrc.set(id, j); j.catch(() => psrc.delete(id)); } return psrc.get(id); };
// رابط القسم: طلب يؤكده الأستاذ. لا يُظهر شيئا لمن ليس من تلاميذه
function viewJoin(c) {
  const p = S.profile, sent = S.reqs.some((r) => r.type === CLS + c.cid && r.status === 'new'), inIt = p.cls === c.cid;
  if (sent || inIt) joinKeep('');
  root.innerHTML = `${top()}
  <main class="wrap"><div class="panel" style="max-width:520px;margin:24px auto;text-align:center"><h1 style="margin-top:0;font-size:1.5em">قسم ${esc(c.name)}</h1>
   ${inIt ? '<p>أنت مسجل في هذا القسم.</p><a class="btn pri" href="#/marks">افتح علاماتي</a>' : sent ? '<p>طلبك عند الأستاذ. يصلك إشعار عندما يؤكده.</p><a class="btn" href="#/">الرئيسية</a>'
    : `<p>هذا الرابط لتلاميذ الأستاذ بن شريف عبد الكريم في الثانوية. أرسل طلبك باسم <b>${esc(p.name)}</b>، وبعد أن يؤكده الأستاذ تظهر لك علاماتك.</p>${p.dob || p.preview ? '' : `<div class="jdob">${dobField()}</div>`}<button class="btn pri" data-act="join" ${p.preview ? 'disabled' : ''}>أنا من هذا القسم</button>`}</div></main>${footer()}`;
  acts({ install: doInstall, join: async (el) => {
    const di = root.querySelector('#f-d'); if (di && !isDob(di.value)) { toast('اكتب تاريخ ميلادك', 'err'); return di.focus(); }
    el.disabled = true;
    const r = { uid: S.user.uid, name: p.name, email: S.user.email, phone: p.phone || '', type: CLS + c.cid, message: 'أنا من تلاميذ قسم ' + c.name };
    try { if (di || !p.dev) { const dev = p.dev || await thisDevice(deviceId()), dob = di ? di.value : p.dob; await backend.setDob({ ...p, dev, uid: S.user.uid }, dob, c.cid); p.dob = dob; p.dev = dev; } await sendReq(r); S.reqs = [{ ...r, id: 'l' + Date.now(), status: 'new', createdAt: Date.now() }, ...S.reqs]; joinKeep(''); viewJoin(c); } catch (e) { toast(arErr(e), 'err'); el.disabled = false; }
  } });
}

/* ---------- واجباتي المنزلية ---------- */
const hwState = (n) => { const rs = hwReqs(n); return !rs.length ? (n.due && n.due < Date.now() ? ['blocked', 'انتهى الأجل ولم تسلّم'] : ['pending', 'لم ترسل حلك بعد']) : rs.every((r) => r.status === 'done') ? ['approved', 'راجعه الأستاذ'] : ['approved', 'وصل حلك إلى الأستاذ']; };
const dueLine = (n) => (n.due ? `<small class="due${n.due < Date.now() ? ' late' : ''}">${n.due < Date.now() ? 'انتهى أجل التسليم يوم' : 'آخر أجل للتسليم:'} ${fmtDate(n.due)}</small>` : '');
function hwBanner() {
  const L = hwTodo(); if (!L.length) return '';
  const n = L[0];
  return `<a class="promo hwb" href="#/hw/${encodeURIComponent(n.id)}"><div><b>📬 ${n.read ? 'واجب منزلي ينتظر حلك' : 'وصلك واجب منزلي جديد'}: ${esc(n.title)}</b><span>${esc(n.message)}</span>${dueLine(n)}</div><span class="btn pri">افتح الواجب</span></a>${L.length > 1 ? `<p class="meta" style="margin:-6px 6px 14px"><a href="#/homework">لديك ${L.length} واجبات لم ترسل حلها</a></p>` : ''}`;
}
const pageHead = (back, title) => `${top()}<main class="wrap"><div class="vh band"><a class="btn sm" href="${back}">${ic('back', 16)} ${back === '#/me' ? 'حسابي' : 'واجباتي'}</a><h1 style="margin-top:14px">${title}</h1>`;
function viewHomework() {
  const L = S.notes.filter(isHw);
  root.innerHTML = `${pageHead('#/me', 'واجباتي المنزلية')}</div>
   <div class="list">${L.map((n) => { const [c, t] = hwState(n); return `<a class="item hwi" href="#/hw/${encodeURIComponent(n.id)}"><div class="grow"><b>${n.read ? '' : '🔴 '}${esc(n.title)}</b><small>${esc(n.message)}</small>${hwReqs(n).length ? '' : dueLine(n)}</div><span class="st ${c}">${t}</span><small>${fmtDate(n.createdAt)}</small></a>`; }).join('') || '<div class="empty">لا واجبات بعد. يظهر هنا كل واجب يرسله إليك الأستاذ.</div>'}</div><p class="meta" style="text-align:center">${RULE}</p></main>${footer()}`;
  acts({ logout: doLogout });
}
// الحل المفصل للواجب: يُسلّم التلميذ حله، ثم يطلبه، ثم يوافق الأستاذ فيُفتح له وحده
function solBox(n, t) {
  const sent = hwReqs(n).length, asked = S.reqs.some((r) => r.type === solAsk(n.id));
  const body = t.solution || t.solutionUrl ? `<p>الحل المفصل مفتوح لك.</p><button class="btn pri" data-act="gosol">افتح الحل المفصل</button>`
    : !sent ? '<p>سلّم حلك أولًا، ثم اطلب الحل المفصل من هنا.</p>'
    : asked ? '<p role="status"><b>✅ وصل طلبك إلى الأستاذ.</b> حين يوافق يصلك إشعار ويُفتح الحل هنا.</p>'
    : `<p>سلّمت حلك. اطلب الآن الحل المفصل، ويُفتح لك بعد موافقة الأستاذ.</p><button class="btn pri" data-act="asksol">اطلب الحل المفصل</button>`;
  return `<div class="panel hwp solb noprint"><h3>الحل المفصل</h3>${body}</div>`;
}
const solActs = (n, t, again) => ({
  gosol: () => { S.curTopic = t.id; S.vtab = 'sol'; const h = '#/topic/' + encodeURIComponent(t.id); if (location.hash === h) viewTopic(t.id); else location.hash = h; },
  asksol: async (el) => {
    el.disabled = true;
    const r = { uid: S.user.uid, name: S.profile.name, email: S.user.email, phone: S.profile.phone || '', type: solAsk(n.id), message: 'أطلب الحل المفصل: ' + n.title };
    try { await sendReq(r); S.reqs = [{ ...r, id: 'l' + Date.now(), status: 'new', createdAt: Date.now() }, ...S.reqs]; saveOffline(S.user.uid, S); toast('✅ وصل طلبك إلى الأستاذ', 'ok'); again(); } catch (e) { toast(arErr(e), 'err'); el.disabled = false; }
  }
});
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
  root.innerHTML = `${pageHead('#/homework', esc(n.title))}<span class="st ${c}">${st}</span> <small class="meta">${fmtDate(n.createdAt)}</small>${rs.length ? '' : dueLine(n)}</div>
   <div class="panel hwp"><h3>رسالة الأستاذ</h3><p>${linkify(n.message)}</p>
    ${t ? `<a class="btn pri" href="#/topic/${encodeURIComponent(t.id)}">${ic('file')} افتح موضوع الواجب</a>` : '<p class="meta">الموضوع غير متاح الآن. راجع الأستاذ.</p>'}</div>
   ${rs.length ? `<div class="panel hwp"><h3>ما أرسلته</h3>${rs.map((r) => `<div class="hws">${linkify(r.message)}<small class="meta">${fmtDate(r.createdAt)}</small></div>`).join('')}</div>` : ''}
   ${t && t.hwOf ? solBox(n, t) : ''}
   <form class="panel hwp" id="hwf"><h3>${rs.length ? 'أرسل إضافة أو تصحيحًا' : 'أرسل حلك إلى الأستاذ'}</h3>
    <label for="hwt">حلك</label><textarea id="hwt" name="message" required minlength="2" maxlength="20000" placeholder="اكتب خطوات الحل والنتائج. ويمكنك لصق رابط صورة حلك من Google Drive."></textarea>
    <button class="btn pri">إرسال الحل</button></form></main>${footer()}`;
  acts({ logout: doLogout, ...(t ? solActs(n, t, () => viewHw(id)) : {}) });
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
  if (PLAY) return s.active ? '' : '<div class="subbar exp"><span>بعض المحتوى غير متاح لحسابك حاليًا.</span></div>';
  if (s.paid) return `<a class="subbar ok" href="#/subscribe"><span>✅ اشتراكك مفعّل — حتى ${fmtDate(s.until)}</span><b>${s.daysLeft} يومًا متبقية</b></a>`;
  if (s.trial) return `<a class="subbar trial" href="#/subscribe"><span>🎁 فترة تجريبية مجانية — متبقٍّ ${s.daysLeft} يومًا</span><b>فعّل اشتراكك</b></a>`;
  return `<a class="subbar exp" href="#/subscribe"><span>⛔ انتهت فترتك التجريبية — المحتوى مقفل</span><b>فعّل الآن</b></a>`;
}
function subWall(ctx) {
  if (PLAY) return `<div class="panel subwall" style="max-width:560px;margin:24px auto;text-align:center">${ic('lock', 44)}<h3>هذا المحتوى غير متاح لحسابك حاليًا</h3><p>يظهر هنا تلقائيًا كل ما هو مفتوح لحسابك.</p></div>`;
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
  root.innerHTML = `${top()}
   <main class="wrap"><div class="vh band"><a class="btn sm" href="#/me">${ic('back', 16)} حسابي</a><h1 style="margin-top:14px">الاشتراك</h1></div>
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
    root.innerHTML = `${top()}
    <main class="wrap"><div class="vh">${backTo(t)}
     <h1 style="margin-top:14px">${tname(t)}</h1>${STAMP}</div>
     <div class="panel" style="max-width:520px;margin:24px auto;text-align:center">
      <div style="font-size:2.4em;line-height:1">${ic('lock', 44)}</div>
      <h3>${askPending(t) ? 'ينتظر فتح الأستاذ' : 'هذا الموضوع مقفل'}</h3>
      ${askPending(t) ? `<p class="askok" role="status"><b>✅ وصل طلبك إلى الأستاذ</b><br>حين يفتحه لك يصلك إشعار «ابدأ التصفح»، ويُفتح الموضوع بحله في هذه الصفحة وحده.</p>${pushCard()}` : `<p>${t.ask ? 'يُفعَّل هذا الموضوع بطلب منك. اضغط الزر، ويصلك إشعار حين يفعّله الأستاذ لحسابك.' : 'يُفتح لك من الأستاذ بعد حضورك الحصة. اضغط الزر، فيصله طلبك باسم هذا الموضوع.'}</p>
      <button class="btn pri" style="width:auto" data-act="reqask">${ic('key', 16)} ${t.ask ? 'اطلب التفعيل' : 'اطلب فتح هذا الموضوع'}</button>`}
     </div></main>${footer()}`;
    acts({ reqask: () => reqAsk(t), logout: doLogout }); if (askPending(t)) wirePush(root, S.user.uid, render);
    return;
  }
  const sb = sub(S.profile);
  if (!sb.active && !S.profile.preview) {
    root.innerHTML = `${top()}
    <main class="wrap"><div class="vh">${backTo(t)}
     <h1 style="margin-top:14px">${esc(t.title)}</h1></div>
     ${subWall('لفتح هذا الموضوع وكامل المنصة')}</main>${footer()}`;
    wireRedeem();
    return;
  }
  const hw = S.notes.find((n) => isHw(n) && n.topicId === id), todo = hw && !hwReqs(hw).length && !t.solOpen;
  const showSol = S.vtab === 'sol';
  const rich = renderRich(showSol ? t.solution : t.statement), bk = bkPick(rich), two = !!bookOf(rich, 1);
  const unlocked = !!S.shown[id] || getUnlocked().has(id) || !(t.quiz && t.quiz.length);
  localStorage.setItem('alostora_last_' + S.user.uid, id);
  const fav = getFav().has(id);
  const w = whereIs(t), sib = all.filter((x) => { const y = whereIs(x); return y.term === w.term && y.unit === w.unit && y.type === w.type; }), si = sib.indexOf(t);
  const prev = sib[si - 1], next = sib[si + 1], lesson = t.kind === 'lesson', inBook = !!bookOf(renderRich(t.statement)) && !bookOf(renderRich(t.statement), 1), hasSol = !(lesson || t.hwOf || inBook) || t.solution || t.solutionUrl; // كتاب التمارين فيه حلوله
  const shut = showSol && (todo || !unlocked);
  root.innerHTML = `${top()}
  <main class="wrap topic" style="--c:${tcol(w.term)}">
   <div class="vh">${backTo(t)}
     <h1>${tname(t)}</h1><div class="titlestamp"><span class="tag ${t.kind}">${KINDS[t.kind] || ''}</span> <span class="chip gold">${goldText(t)}</span>${t.access === 'vip' ? STAMP : ''}${dateStamp(t)}</div></div>
   ${hasSol ? `<div class="seg noprint"><button class="${showSol ? '' : 'on'}" aria-pressed="${!showSol}" data-act="tab" data-t="st">${inBook ? 'الكتاب' : lesson ? 'الدرس' : 'نص الموضوع'}</button><button class="${showSol ? 'on' : ''}" aria-pressed="${showSol}" data-act="tab" data-t="sol">${unlocked && !todo ? '' : ic('lock', 15) + ' '}الحل المفصل</button></div>` : ''}
   ${hw ? `<a class="promo hwb noprint" href="#/hw/${encodeURIComponent(hw.id)}"><div><b>📬 واجب منزلي من الأستاذ</b><span>${esc(hw.message)}</span></div><span class="btn sm pri">${hwReqs(hw).length ? '✓ أرسلتَ حلك' : 'أرسل حلك'}</span></a>` : ''}
   ${t.hwOf && !hasSol ? (hw ? solBox(hw, t) : '<p class="meta noprint">الحل غير مرفق بهذا الواجب.</p>') : ''}
   ${S.timer && S.timer.id === id ? '<div class="timerbar">⏱ الوقت المتبقي: <b id="tm">--:--:--</b> <button class="btn sm" data-act="stopt">إيقاف</button></div>' : ''}
   ${showSol && todo ? `<div class="doc quiz" style="text-align:center"><h3>الحل يُفتح بعد أن ترسل حلك</h3><p class="meta">هذا الموضوع واجب منزلي. أرسل محاولتك للأستاذ أولًا.</p><a class="btn pri" style="width:auto" href="#/hw/${encodeURIComponent(hw.id)}">أرسل حلك</a></div>`
     : showSol && !unlocked ? quizHtml(t)
     : `${bk && !two ? '' : `<div class="pswitch noprint"><span>الخط</span>${(two ? [['off', 'خط البكالوريا'], ['note', 'الخط اليدوي']] : PAPERS).map(([k, v]) => `<button aria-pressed="${paper() === k}" data-act="paper" data-k="${k}">${v}</button>`).join('')}</div>`}
     <article class="doc pdfview${bk ? ' bkdoc' : ' pp-' + paper()}" id="doc" style="--z:${S.zoom}">${paperHtml(renderRich(showSol ? t.solution : t.statement), t) || '<p class="meta">لا يوجد محتوى نصي هنا.</p>'}
        ${(showSol ? t.solutionUrl : t.statementUrl) ? `<p><a class="btn" target="_blank" rel="noopener" href="${esc(showSol ? t.solutionUrl : t.statementUrl)}">فتح الملف المرفق (PDF)</a></p>` : ''}</article>`}
   <div class="nav2 noprint">${next ? `<a class="btn" href="#/topic/${encodeURIComponent(next.id)}">← ${esc(next.title.slice(0, 30))}</a>` : '<span></span>'}${prev ? `<a class="btn" href="#/topic/${encodeURIComponent(prev.id)}">${esc(prev.title.slice(0, 30))} →</a>` : '<span></span>'}</div>
   <div class="tools noprint" role="toolbar" aria-label="أدوات القراءة">
    ${shut ? '' : `<button data-act="zout" aria-label="تصغير">${ic('minus', 22)}</button><b id="zl">${Math.round(S.zoom * 100)}%</b><button data-act="zin" aria-label="تكبير">${ic('plus', 22)}</button><button data-act="pdf" aria-label="تحميل PDF محمي">${ic('dl', 22)}<span>PDF</span></button>`}
    ${lesson || inBook ? '' : `<button data-act="exam">${ic('timer', 22)}<span>اختبار</span></button>`}
    <button data-act="fav" aria-pressed="${fav}" class="${fav ? 'on' : ''}">${ic('star', 22)}<span>المفضلة</span></button>
    <button class="fin" data-act="done" aria-pressed="${done.has(id)}">${done.has(id) ? ic('check', 18) + ' أنجزته' : 'علّمه منجزا'}</button></div>
  </main>${footer()}`;
  if (bk && root.querySelector('#doc')) mountBook(root.querySelector('#doc'), bk); else lazyTypeset(root.querySelector('#doc'));
  if (showSol && !unlocked && !todo) typeset(root.querySelector('.quiz'));
  window.scrollTo(0, 0);
  startTimer(id);
  acts({
    logout: doLogout, ...(hw ? solActs(hw, t, () => viewTopic(id)) : {}),
    tab: (el) => { S.vtab = el.dataset.t; viewTopic(id); },
    zin: () => { if (bk) return bkZoom(0.2); S.zoom = Math.min(1.6, +(S.zoom + 0.1).toFixed(2)); viewTopic(id); },
    zout: () => { if (bk) return bkZoom(-0.2); S.zoom = Math.max(0.7, +(S.zoom - 0.1).toFixed(2)); viewTopic(id); },
    pdf: () => pdfDialog(t),
    paper: (el) => { try { localStorage.setItem('alo-paper', el.dataset.k); } catch (e) { /* لهذه الزيارة فقط */ } S.paper = el.dataset.k; const y = window.scrollY; viewTopic(id); window.scrollTo(0, y); },
    install: doInstall,
    fav: () => { const f = getFav(); f.has(id) ? f.delete(id) : f.add(id); setFav(f); viewTopic(id); },
    exam: () => { S.timer = { id, end: Date.now() + 210 * 60000 }; S.vtab = 'st'; viewTopic(id); },
    stopt: () => { S.timer = null; viewTopic(id); },
    submitq: () => gradeQuiz(t),
    done: () => { const d = getDone(); if (d.has(id)) d.delete(id); else { d.add(id); addXp(20, 'مراجعة موضوع'); } setDone(d); viewTopic(id); }
  });
}

// تكبير الكتاب دون إعادة رسم الصفحة: يبقى التلميذ في المكان الذي يقرؤه
function bkZoom(d) {
  const doc = root.querySelector('#doc'), top = doc.getBoundingClientRect().top, at = (innerHeight / 3 - top) / doc.offsetHeight;
  S.zoom = Math.max(1, Math.min(2.4, +(Math.max(1, S.zoom) + d).toFixed(2)));
  doc.style.setProperty('--z', S.zoom); root.querySelector('#zl').textContent = Math.round(S.zoom * 100) + '%';
  if (at > 0) scrollBy(0, doc.getBoundingClientRect().top + at * doc.offsetHeight - innerHeight / 3);
}
// خط الورقة: الرسمي كمواضيع البكالوريا، أو الكراس بخط اليد. يُحفظ اختيار التلميذ على جهازه
const PAPERS = [['off', 'ورقة رسمية'], ['note', 'كراس']];
const paper = () => { if (!S.paper) { try { S.paper = localStorage.getItem('alo-paper'); } catch (e) { /* الافتراضي */ } if (S.paper !== 'note') S.paper = 'off'; } return S.paper; };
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
    const u = getUnlocked(); u.add(t.id); localStorage.setItem(unlockKey(), JSON.stringify([...u])); touchProgress(); S.shown[t.id] = true; S.qz = null;
    addXp(50, 'فتح الحل بعد المحاولة');
  } else S.qz = { id: t.id, order: t.quiz.map((q) => shuffle(q.o.map((_, i) => i))), res: { ok, n } };
  viewTopic(t.id);
}

/* ---------- الخدمات ---------- */
async function viewServices() {
  const p = S.profile;
  root.innerHTML = `${top()}
  <main class="wrap"><div class="vh band"><a class="btn sm" href="#/me">${ic('back', 16)} حسابي</a><h1>خدمات الأستاذ لتلاميذه</h1><p class="meta">اختر الخدمة واكتب طلبك، وسيتواصل معك الأستاذ بعد مراجعته.</p></div>
  <div class="svc">${Object.entries(REQ_TYPES).map(([k, v]) => `<form class="panel" data-type="${k}"><h3 style="margin-top:0;color:var(--gold)">${{ course: '🔓', zoom: '🎥', books: '📚', plan: '🗺️' }[k] || '📩'} ${v}</h3>
    <p class="meta">${{ course: 'اطلب من الأستاذ فتح مواضيع الدورة الحصرية لحسابك، ويصلك إشعار عند فتحها.', zoom: 'حصة فردية أو لمجموعة صغيرة عبر زوم، تحدد فيها الدرس والوقت المناسب.', books: 'اطلب نسخة من مجلات الأستاذ وسلاسله وكتبه، واذكر العنوان الذي تريده.', plan: 'اذكر الوحدة (مثلًا الدوال الأسية واللوغاريتمية) ومستواك، فتصلك خطة عمل ومنهجية دراسة.' }[k] || ''}</p>
    <label>رسالتك</label><textarea name="message" required minlength="6" placeholder="${{ course: 'اسمك، والدورة التي تريد فتحها…', zoom: 'الدرس المطلوب، الأيام والساعات المناسبة…', books: 'عنوان المجلة أو الكتاب المطلوب…', plan: 'الوحدة التي تريد خطة لها ومستواك الحالي…' }[k] || 'اكتب طلبك…'}"></textarea>
    <label>هاتفك للتواصل</label><input name="phone" type="tel" dir="ltr" style="text-align:right" value="${esc(p.phone || '')}">
    <button class="btn pri">إرسال الطلب</button></form>`).join('')}</div>
  <h3 style="margin-top:34px">طلباتي</h3><div class="list" id="myreq"><div class="skel"></div></div>
  <div class="banner"><b>تابع الأستاذ على صفحاته</b>${socials()}</div></main>${footer()}`;
  acts({ logout: doLogout, install: doInstall });
  root.querySelectorAll('form[data-type]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)); const btn = f.querySelector('button'); btn.disabled = true;
    try { await sendReq({ uid: S.user.uid, name: p.name, email: S.user.email, phone: (d.phone || '').trim(), type: f.dataset.type, message: d.message.trim() }); toast('✅ تم إرسال طلبك بنجاح — بعد قبوله من الأستاذ سيصلك إشعار ويُفتح لك الموضوع', 'ok'); viewServices(); }
    catch (er) { toast(arErr(er), 'err'); btn.disabled = false; }
  }));
  try {
    const rs = (S.offline ? S.reqs : await backend.myRequests(S.user.uid)).filter((r) => !isHwReq(r) && !isDevReq(r));
    const box = root.querySelector('#myreq');
    if (box) box.innerHTML = rs.length ? rs.map((r) => `<div class="item"><div class="grow"><b>${esc(REQ_LABEL(r.type))}</b><small>${esc(r.message)}</small></div><span class="st ${r.status === 'done' ? 'approved' : 'pending'}">${r.status === 'done' ? 'تمت المعالجة' : 'قيد الانتظار'}</span><small>${fmtDate(r.createdAt)}</small></div>`).join('') : '<div class="empty">لا طلبات بعد.</div>';
  } catch (e) { const box = root.querySelector('#myreq'); if (box) box.innerHTML = ''; }
}

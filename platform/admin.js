import { sameDevice, devCode, devReqs, isDevReq, DEV } from './device.js';
import { twinGroups } from './twins.js';
import { backend, COURSES, STREAMS, fitsStream, LEVELS, KINDS, TERMS, STATUS, streamsForLevel, renderRich, typeset, esc, toast, arErr, fmtDate, subInfo, TERM_DAYS, SUB_PRICE, REQ_LABEL, HW, solAsk, isSolAsk, solId, ASK, isAskReq, UNIT_NAMES, announce } from './core.js?v=publish19';
import { discOf, isOut, hwWarn } from './disc.js';
import { missingNumbers, titleHtml, numText } from './names.js';
import { codeLink } from './rumuz.js';
import { TEMPLATES, PHRASES, holes } from './templates.js';
import { pushPane, resumePush } from './push-send.js';
import { isClsReq, isClsCourse, joinReqs } from './marks.js';
import { curriculum, repStream, unitsIn, findUnit, place, scopeOf, SCOPE_NAMES, TERM_KEYS, termAt, weeksText, shelf, BOXES, BAC_BOXES, BAC_TERM, FUNC_BOXES, FUNC_TERM } from './curriculum.js';

const root = document.getElementById('app');
const A = { reqs: null, user: null, isAdmin: false, ready: false, tab: 'req', users: null, topics: null, codes: null, fStatus: 'pending', fq: '', edit: null, send: null, hw: null, sols: [], openHw: new Set(), err: '', fl: 'all', fs: 'all' };
const demo = backend.mode === 'demo';

const header = (right) => `<header class="top"><div class="wrap">
  <a class="brand" href="./admin.html"><img class="logo-badge" src="logo-h.png" alt="" height="46"><span><b>لوحة المشرف</b><small>منصة الأسطورة</small></span></a>
  <span class="sp"></span>${right || ''}</div></header>`;
const demoBar = () => (demo ? '<div class="demo">وضع تجريبي: البيانات وهمية. حساب المشرف: admin@demo.dz / demo123</div>' : '');
const bind = (map) => root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', (e) => { const f = map[el.dataset.act]; if (f) f(el, e); }));

backend.onAuth(async (u) => {
  A.user = u; A.isAdmin = false; A.users = null; A.topics = null;
  if (u) A.isAdmin = await backend.isAdmin(u.uid);
  A.ready = true; render();
  if (stopSols) { stopSols(); stopAsks(); stopSols = null; }
  if (A.isAdmin) { stopSols = backend.watchSubmissions(gotSols); stopAsks = backend.watchAsks(gotAsks); resumePush(); }
});
/* وصول حل من تلميذ: تنبيه فوري ما دامت اللوحة مفتوحة، ورقم على تبويب الواجبات */
let stopSols = null, solsKnown = null;
function gotSols(list) {
  const fresh = solsKnown ? list.filter((r) => !solsKnown.has(r.id)) : [];
  solsKnown = new Set(list.map((r) => r.id)); A.sols = list;
  fresh.forEach((r) => toast((isSolAsk(r) ? '🔑 طلب الحل المفصل: ' : '📥 وصل حل واجب من ') + nameOf(r.uid, r.name), 'ok'));
  if (A.users && A.topics && !A.edit && !A.send && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) viewMain();
}
/* طلب فتح موضوع: يظهر فورا والرقم على تبويب الطلبات يتغير، دون إعادة فتح اللوحة */
let stopAsks = null, asksKnown = null;
function gotAsks(list) {
  const first = !asksKnown, fresh = first ? [] : list.filter((r) => r.status === 'new' && !asksKnown.has(r.id));
  asksKnown = new Set(list.map((r) => r.id));
  if (first || !A.reqs) return;
  A.reqs = [...list, ...A.reqs.filter((r) => !isAskReq(r))].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!fresh.length) return;
  toast(fresh.length > 1 ? `🔔 وصل ${fresh.length} طلبات لفتح مواضيع` : '🔔 ' + nameOf(fresh[0].uid, fresh[0].name) + ' يطلب فتح: ' + ((askedTopic(fresh[0]) || {}).title || 'موضوع'), 'ok');
  if (A.users && A.topics && !A.edit && !A.send && !A.busy && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) viewMain();
}
const nameOf = (uid, alt) => { const u = (A.users || []).find((x) => x.uid === uid); return u ? u.name : (alt || 'تلميذ'); };

async function loadUsers() { A.users = await backend.listUsers(); }
async function loadReqs() { try { A.reqs = (await backend.listRequests()).filter((r) => !String(r.type || '').startsWith(HW)); } catch (e) { A.reqs = []; } }
async function loadTopics() {
  A.topics = await backend.listAllTopics();
  // ترحيل تلقائي: مواضيع الدورات القديمة بلا حقل course تُنسب إلى دورة الدوال
  for (const t of A.topics) if (t.access === 'course' && !t.course) { try { await backend.saveTopic({ ...t, course: 'functions' }); t.course = 'functions'; } catch (e) { /* يبقى كما هو */ } }
  const L = missingNumbers(A.topics); // رقم ثابت لكل موضوع جديد
  if (L.length) { try { await backend.setNumbers(L); const m = new Map(L.map((x) => [x.id, x.no])); A.topics.forEach((t) => { if (m.has(t.id)) t.no = m.get(t.id); }); } catch (e) { /* يعاد عند الفتح القادم */ } }
}
const tname = (t) => titleHtml(t, A.topics, esc);
// ما يعرّف الموضوع بعد اسمه: نوعه وشعبته ومكانه وتاريخ نشره
const about = (t) => [KINDS[t.kind], STREAMS[t.stream], spot(t), t.createdAt ? fmtDate(t.createdAt) : ''].filter(Boolean).join(' · ');

async function render() {
  if (!A.ready) return;
  if (!A.user) return viewLogin();
  if (!A.isAdmin) return viewDenied();
  try {
    if (!A.users) await loadUsers();
    if (!A.topics) await loadTopics();
    if (!A.reqs) await loadReqs();
  } catch (e) { toast(arErr(e), 'err'); }
  const m = location.hash.match(/^#send=([\w,-]+)$/);
  if (m) { history.replaceState(null, '', location.pathname); const L = A.topics.filter((t) => m[1].split(',').includes(t.id)); if (L.length) A.send = L; }
  const w = location.hash.match(/^#who=([\w-]+)$/);
  if (w) { history.replaceState(null, '', location.pathname); const t = A.topics.find((x) => x.id === w[1]); if (t) { viewMain(); return topicBox(t); } }
  // رابط خاص بالأستاذ فيه قوائم أقسامه. ما بعد # لا يصل إلى أي خادم، ويُمحى من العنوان فور قراءته
  const g = location.hash.match(/^#qism(?:=([\w-]+))?$/);
  if (g) { history.replaceState(null, '', location.pathname); A.tab = 'qism'; A.pack = g[1] || ''; }
  if (A.send) return viewSend();
  if (A.edit) return viewEditor();
  viewMain();
}

function viewLogin() {
  root.innerHTML = `${demoBar()}${header('')}<main class="wrap"><div class="state" style="margin-top:8vh"><div class="big">🛡️</div><h2>دخول المشرف</h2>
  <form id="f" class="panel" style="text-align:right">
   <label>البريد الإلكتروني</label><input name="email" type="email" autocomplete="username" required dir="ltr" style="text-align:right" value="${demo ? 'admin@demo.dz' : ''}">
   <label>كلمة السر</label><input name="password" type="password" autocomplete="current-password" required dir="ltr" style="text-align:right" value="${demo ? 'demo123' : ''}">
   ${A.err ? `<div class="err">${esc(A.err)}</div>` : ''}<button class="btn pri">ادخل</button></form></div></main>`;
  root.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); A.err = '';
    try { await backend.signIn(f.email.trim(), f.password); } catch (er) { A.err = arErr(er); viewLogin(); }
  });
}

function viewDenied() {
  root.innerHTML = `${header('<button class="btn sm" data-act="out">خروج</button>')}<main class="wrap"><div class="state"><div class="big">⛔</div><h2>ليست لديك صلاحية المشرف</h2>
  <p>هذه الصفحة لمشرف المنصة فقط. إن كنت أنت المشرف فأضف حسابك إلى مجموعة admins كما في دليل الإعداد.</p>
  <p class="help" dir="ltr">UID: ${esc(A.user.uid)}</p><a class="btn" href="./">صفحة التلاميذ</a></div></main>`;
  bind({ out: () => backend.signOut() });
}

/* ---------- الواجهة الرئيسية ---------- */
function viewMain() {
  const pend = A.users.filter((u) => u.status === 'pending').length;
  const ndev = devReqs(A.reqs).length, ndue = A.users.filter((u) => u.status === 'approved' && discOf(u).due).length;
  const nsol = A.sols.filter((r) => r.status === 'new').length;
  const nreq = (A.reqs || []).filter((r) => r.status === 'new' && !isClsReq(r) && !isDevReq(r)).length, ncls = joinReqs(A.reqs).length;
  const tabs = [['req', 'طلبات التسجيل'], ['cur', 'المنهج'], ['top', 'المواضيع'], ['hw', 'الواجبات المنزلية'], ['disc', 'الغيابات والإنذارات'], ['qism', 'أقسامي في الثانوية'], ['subs', 'الاشتراكات والأكواد'], ['svc', 'طلبات الخدمات'], ['acc', 'الطلبات المقبولة ✅'], ['ov', 'نظرة عامة']];
  root.innerHTML = `${demoBar()}${header('<a class="btn sm" href="./" target="_blank">صفحة التلاميذ</a><button class="btn sm" data-act="out">خروج</button>')}
  <main class="wrap"><div class="atabs">${tabs.map(([k, v]) => `<button class="${A.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${v}${k === 'req' && pend + ndev ? `<b>${pend + ndev}</b>` : ''}${k === 'hw' && nsol ? `<b>${nsol}</b>` : ''}${k === 'disc' && ndue ? `<b>${ndue}</b>` : ''}${k === 'qism' && ncls ? `<b>${ncls}</b>` : ''}${k === 'svc' && nreq ? `<b>${nreq}</b>` : ''}</button>`).join('')}</div>
  <div id="pane"></div></main>`;
  bind({ out: () => backend.signOut(), tab: (el) => { A.tab = el.dataset.t; viewMain(); } });
  ({ req: paneReq, cur: paneCur, top: paneTop, hw: paneHw, subs: paneSubs, svc: paneSvc, acc: paneAcc, disc: async (p) => (await import('./inzar.js')).paneDisc(p, { users: A.users, pickBox, again: viewMain, reload: loadUsers }), qism: async (p) => (await import('./qism.js')).paneQism(p, { users: A.users, reqs: A.reqs, topics: A.topics, pack: () => { const x = A.pack; A.pack = ''; return x; }, pickBox, devLine, twinAsk, again: viewMain, reload: () => Promise.all([loadUsers(), loadReqs()]) }), ov: paneOv })[A.tab](root.querySelector('#pane'));
}

function subRow(u) {
  const s = subInfo(u);
  const badge = s.paid ? `<span class="st approved">مشترك حتى ${fmtDate(s.until)}</span>`
    : s.trial ? `<span class="st pending">تجريبي · ${s.daysLeft} يومًا</span>`
    : '<span class="st blocked">اشتراك منتهٍ</span>';
  return `<div class="crsrow">${badge}
    <button class="btn sm grn" data-act="gsub" data-u="${u.uid}" data-d="${TERM_DAYS}">+ فصل (${SUB_PRICE})</button>
    <button class="btn sm grn" data-act="gsub" data-u="${u.uid}" data-d="365">+ سنة كاملة</button>
    ${s.until ? `<button class="btn sm red" data-act="unsub" data-u="${u.uid}">سحب الاشتراك</button>` : ''}</div>`;
}

async function loadCodes() { try { A.codes = await backend.listCodes(); } catch (e) { A.codes = []; } }

function paneSubs(pane) {
  if (!A.codes) { loadCodes().then(() => { if (A.tab === 'subs') viewMain(); }); pane.innerHTML = '<div class="empty">جارٍ التحميل…</div>'; return; }
  const codes = A.codes, unused = codes.filter((c) => !c.used), used = codes.filter((c) => c.used);
  const nameOf = (uid) => { const u = (A.users || []).find((x) => x.uid === uid); return u ? esc(u.name) : esc(uid || ''); };
  pane.innerHTML = `<div class="panel" style="text-align:right;max-width:none">
     <h3 style="margin-top:0">توليد أكواد تفعيل</h3>
     <p class="help">الكود يفعّل اشتراك التلميذ تلقائيًّا عند إدخاله. ادفع التلميذ عبر BaridiMob/CCP ثم أرسل له كودًا.</p>
     <div class="bar" style="align-items:end">
       <div><label>العدد</label><input id="cn" type="number" min="1" max="50" value="5" style="max-width:90px"></div>
       <div><label>المدة</label><select id="cd" style="max-width:200px"><option value="${TERM_DAYS}">فصل دراسي (${TERM_DAYS} يومًا)</option><option value="365">سنة كاملة (365 يومًا)</option><option value="30">شهر (30 يومًا)</option></select></div>
       <button class="btn pri" style="width:auto;margin:0" data-act="gen">توليد الأكواد</button>
     </div>
   </div>
   <div class="panel" style="text-align:right;max-width:none;margin-top:14px">
     <h3 style="margin-top:0">إجراءات جماعية</h3>
     <p class="help">عند إطلاق نظام الاشتراك، امنح كل التلاميذ المقبولين فترة مجانية حتى لا يُقفل المحتوى عنهم فجأة.</p>
     <div class="bar"><button class="btn grn" data-act="bulk30" style="width:auto;margin:0">🎁 منح 30 يومًا مجانية لكل المقبولين</button><button class="btn" data-act="bulkterm" style="width:auto">منح فصل كامل لكل المقبولين</button></div>
   </div>
   <div class="stats" style="margin-top:14px"><div class="stat"><b style="color:var(--green)">${unused.length}</b><span>أكواد متاحة</span></div><div class="stat"><b>${used.length}</b><span>مستعملة</span></div><div class="stat"><b>${codes.length}</b><span>الإجمالي</span></div></div>
   <h3 style="margin:18px 0 8px">الأكواد المتاحة</h3>
   <div class="list">${unused.length ? unused.map((c) => `<div class="item"><div class="grow"><b dir="ltr" style="letter-spacing:1px">${esc(c.code)}</b><small>${Math.round((c.days || 0))} يومًا · أُنشئ ${fmtDate(c.createdAt)}</small></div><button class="btn sm" data-act="cp" data-c="${esc(c.code)}">نسخ</button></div>`).join('') : '<div class="empty">لا أكواد متاحة. ولّد بعضها بالأعلى.</div>'}</div>
   ${used.length ? `<h3 style="margin:18px 0 8px">أكواد مستعملة</h3><div class="list">${used.map((c) => `<div class="item"><div class="grow"><b dir="ltr" style="letter-spacing:1px;opacity:.7">${esc(c.code)}</b><small>استعمله: ${nameOf(c.usedBy)} · ${c.usedAt ? fmtDate(c.usedAt) : ''}</small></div><span class="st approved">مستعمل</span></div>`).join('')}</div>` : ''}`;
  pane.querySelector('[data-act=gen]').addEventListener('click', async () => {
    const n = Math.max(1, Math.min(50, +pane.querySelector('#cn').value || 1)), d = +pane.querySelector('#cd').value;
    try { const out = await backend.genCodes(n, d); await loadCodes(); toast('تم توليد ' + out.length + ' كودًا'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  });
  pane.querySelectorAll('[data-act=cp]').forEach((b) => b.addEventListener('click', () => { try { navigator.clipboard.writeText(b.dataset.c); toast('نُسخ الكود ' + b.dataset.c); } catch (e) { toast(b.dataset.c); } }));
  const bulk = async (days, label) => {
    const us = (A.users || []).filter((u) => u.status === 'approved');
    if (!us.length) { toast('لا مقبولين'); return; }
    if (!confirm('منح ' + label + ' لكل المقبولين (' + us.length + ' تلميذًا)؟')) return;
    try { for (const u of us) await backend.grantSub(u.uid, days); await loadUsers(); toast('تم المنح لـ ' + us.length + ' تلميذًا'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  };
  const b30 = pane.querySelector('[data-act=bulk30]'); if (b30) b30.addEventListener('click', () => bulk(30, '30 يومًا'));
  const bt = pane.querySelector('[data-act=bulkterm]'); if (bt) bt.addEventListener('click', () => bulk(TERM_DAYS, 'فصل كامل'));
}

// واجبات خاصة مفتوحة للتلميذ: لا تدخل في «فتح كل المواضيع» ولا في «سحب كل الحصريات»

/* ما يستطيع التلميذ فتحه فعلا: القبول وحده لا يفتح الحصريات ولا مواضيع الدورات */
const forUser = (u) => A.topics.filter((t) => t.published && !t.private && !t.hwOf && t.level === u.level && fitsStream(t.stream, u.stream));
const inCourse = (u, c) => forUser(u).filter((t) => t.access === 'course' && (t.course || 'functions') === c).length;
const openTo = (u) => forUser(u).filter((t) => (t.access === 'vip' ? (u.vipTopics || []).includes(t.id) : t.access === 'course' ? (u.courses || []).includes(t.course || 'functions') : true)).length;
const openLine = (u) => { const n = openTo(u), all = forUser(u).length; return all ? `<small class="opn ${n ? '' : 'zero'}">${n ? `مفتوح له ${n} من ${all}` : `لا يرى إلا العناوين: كل المواضيع مقفلة عليه (${all})`}</small>` : ''; };
const courseMsg = (u, c) => 'تم فتح ' + COURSES[c] + ' لحسابك من الأستاذ 🎉 ' + (u && inCourse(u, c) ? 'تجد مواضيعها في «حصرياتي».' : 'تظهر مواضيعها في «حصرياتي» عند نشرها.');
// مواضيع بطلب: لا يقفلها «إعادة القفل» للجميع، ويفعّلها الأستاذ لكل تلميذ وحده
const askFor = (u) => forUser(u).filter((t) => t.access === 'vip' && t.ask);
const hasTopic = (u, id) => (u.vipTopics || []).includes(id);
async function activate(u, t) {
  await backend.setVipTopics(u.uid, [t.id]);
  await backend.notify(u.uid, '✅ تم الفتح، ابدأ التصفح الآن: ' + t.title, t.id).catch(() => {});
}
/* ---------- ما يُفتح لكل تلميذ: لا شيء يُفتح وحده، بل ما يختاره الأستاذ ---------- */
// نافذة اختيار واحدة: rows = [{ id, name, sub, on, group }]. ok(on) تصله المعرّفات المختارة، ونص الزر يتبع الاختيار
function pickBox({ title, help, rows, none, label, ok, warn, search, all }) {
  const d = document.createElement('dialog');
  d.className = 'pickbox';
  const groups = [...new Set(rows.map((r) => r.group || ''))];
  d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><p class="${warn ? 'note' : 'help'}">${esc(help)}</p>
   ${search && rows.length > 8 ? '<input type="search" data-find aria-label="ابحث بالاسم" placeholder="ابحث بالاسم">' : ''}
   ${rows.length > 1 && (!search || all) ? '<div class="pickall"><button type="button" class="btn sm" data-all="1">حدّد الكل</button><button type="button" class="btn sm" data-all="">ألغِ التحديد</button></div>' : ''}
   <div class="picklist">${rows.length ? groups.map((g) => `${g ? `<h4>${esc(g)}</h4>` : ''}${rows.filter((r) => (r.group || '') === g).map((r) => `<label class="chk"><input type="checkbox" value="${esc(r.id)}" ${r.on ? 'checked' : ''}><span>${r.html || esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span></label>`).join('')}`).join('') : `<div class="empty">${esc(none)}</div>`}</div>
   <div class="err" role="alert" hidden></div><div class="pickgo"><button type="button" class="btn ${warn ? 'red' : 'pri'}" data-go></button><button class="btn" value="x">إلغاء</button></div></form>`;
  document.body.append(d);
  const boxes = [...d.querySelectorAll('.picklist input')], go = d.querySelector('[data-go]');
  const chosen = () => boxes.filter((b) => b.checked).map((b) => b.value);
  const paint = () => { const t = label(chosen()); go.textContent = t; };
  d.addEventListener('change', paint);
  d.querySelectorAll('[data-all]').forEach((b) => b.addEventListener('click', () => { boxes.forEach((x) => { if (!x.closest('label').hidden) x.checked = !!b.dataset.all; }); paint(); }));
  const find = d.querySelector('[data-find]');
  if (find) find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); boxes.forEach((b) => { const l = b.closest('label'); l.hidden = !!q && !l.textContent.toLowerCase().includes(q); }); });
  d.addEventListener('close', () => d.remove());
  go.addEventListener('click', async () => {
    go.disabled = true; go.textContent = 'جارٍ الحفظ…';
    try { const msg = await ok(chosen()); await Promise.all([loadUsers(), loadReqs()]); d.close(); toast(msg, 'ok'); viewMain(); } catch (e) { const er = d.querySelector('.err'); er.textContent = arErr(e); er.hidden = false; go.disabled = false; paint(); } // التنبيه العادي يختفي خلف النافذة
  });
  paint();
  d.showModal();
}
// باركود الموضوع: صورة جاهزة للطباعة أو النشر، يمسحها التلميذ فيُفتح له الموضوع مباشرة
async function qrBox(t) {
  if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/qrcode/qrcode.js'; s.onload = ok; s.onerror = () => no({ code: 'unavailable' }); document.head.append(s); });
  const url = codeLink(t.no), q = window.qrcode(0, 'M'); q.addData(url); q.make();
  const W = 900, n = q.getModuleCount(), u = Math.floor(700 / (n + 4)), c = document.createElement('canvas'), g = c.getContext('2d'), F = '"Reem Kufi", Cairo, sans-serif';
  const wrap = (s) => s.split(' ').reduce((L, w) => { const x = L[L.length - 1] + ' ' + w; if (L[L.length - 1] && g.measureText(x).width > W - 90) L.push(w); else L[L.length - 1] = x.trim(); return L; }, ['']);
  g.font = '700 38px ' + F; const lines = wrap(t.title), top = 110 + lines.length * 54, size = u * (n + 4);
  c.width = W; c.height = top + size + 150; g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height); g.strokeStyle = '#0a7d3b'; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, c.height - 28);
  g.textAlign = 'center'; g.direction = 'rtl'; g.fillStyle = '#d3121b'; g.font = '700 42px ' + F; g.fillText('موضوع رقم ' + t.no, W / 2, 82);
  g.fillStyle = '#0f4c5c'; g.font = '700 38px ' + F; lines.forEach((l, i) => g.fillText(l, W / 2, 140 + i * 54));
  const x0 = (W - size) / 2; g.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x0 + (k + 2) * u, top + (r + 2) * u, u, u);
  g.fillStyle = '#0a7d3b'; g.font = '700 38px ' + F; g.fillText('امسح الباركود ليفتح لك الموضوع وحلّه', W / 2, top + size + 40);
  g.fillStyle = '#0f4c5c'; g.font = '700 32px ' + F; g.fillText('منصة الأسطورة، الأستاذ بن شريف عبد الكريم', W / 2, top + size + 92);
  const d = document.createElement('dialog'), png = c.toDataURL('image/png'); d.className = 'pickbox qrbox';
  d.innerHTML = `<form method="dialog"><h3>باركود ${esc(numText(t))}</h3><p class="help">يفتح الموضوع مباشرة لمن قبلته وفتحته له. ومن لم يُقبل بعد يسجّل أولا، ثم يُفتح له الموضوع بعد قبولك.</p>
   <img src="${png}" alt="باركود: ${esc(t.title)}" style="display:block;max-width:100%;max-height:52vh;margin:0 auto 12px"><p class="help" dir="ltr" style="word-break:break-all;text-align:center">${esc(url)}</p>
   <div class="pickgo"><a class="btn pri" download="barcode-${t.no}.png" href="${png}">حمّل الصورة</a><button class="btn" value="x">إغلاق</button></div></form>`;
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
}
const newest = (a, b) => (b.createdAt || 0) - (a.createdAt || 0);
const vipOf = (u) => forUser(u).filter((t) => t.access === 'vip').sort(newest);
// صفوف مواضيع التلميذ: الحصريات الأحدث أولا، ثم الدورات التي فيها مواضيع لشعبته أو هي مفتوحة له
const accessRows = (u) => [
  ...vipOf(u).map((t) => ({ id: t.id, name: t.title, html: tname(t), sub: about(t), on: hasTopic(u, t.id), group: 'المواضيع الحصرية، الأحدث أولًا' })),
  ...Object.entries(COURSES).filter(([k]) => inCourse(u, k) || (u.courses || []).includes(k)).map(([k, v]) => ({ id: 'course:' + k, name: v, sub: inCourse(u, k) + ' من المواضيع', on: (u.courses || []).includes(k), group: 'الدورات' }))
];
// يطبّق الاختيار: يفتح ما أُضيف ويقفل ما أُزيل، ولا يمس الواجبات الخاصة ولا ما لا يظهر في القائمة. يعيد عناوين ما فُتح
async function applyAccess(u, on) {
  const rows = accessRows(u), add = rows.filter((r) => !r.on && on.includes(r.id)), off = rows.filter((r) => r.on && !on.includes(r.id));
  const isC = (r) => r.id.startsWith('course:'), ids = (L) => L.filter((r) => !isC(r)).map((r) => r.id);
  if (ids(add).length) await backend.setVipTopics(u.uid, ids(add));
  if (ids(off).length) await backend.shutVip(u.uid, ids(off));
  for (const r of add.filter(isC)) await backend.setCourse(u.uid, r.id.slice(7), true);
  for (const r of off.filter(isC)) await backend.setCourse(u.uid, r.id.slice(7), false);
  for (const id of ids(add)) await closeAsks(u, { id });
  return { add, off };
}
// نص الإشعار، ومعرّف الموضوع إن كان واحدا كي يفتحه الإشعار مباشرة
const tellOpened = (u, head, add) => {
  const one = add.length === 1 && !add[0].id.startsWith('course:') ? add[0].id : undefined;
  return backend.notify(u.uid, head + (add.length === 1 ? add[0].name : add.length + ' من المواضيع والدورات. تجدها في «حصرياتي».'), one).catch(() => {});
};
// قبول التلميذ: يفتح حسابه وما اختاره الأستاذ فقط، ثم إشعار يراه
function acceptBox(u) {
  const rows = accessRows(u);
  pickBox({
    title: 'قبول ' + u.name, rows, search: true, all: true, none: 'لا مواضيع حصرية منشورة لشعبته بعد.',
    help: 'اختر ما تفتحه له الآن. ما لا تختاره يبقى مقفلًا، وتفتحه له متى شئت من زر «مواضيعه».',
    label: (on) => (on.length ? 'اقبله وافتح له ' + on.length : 'اقبله دون فتح أي موضوع'),
    async ok(on) {
      if (isOut(u)) await backend.setDisc([{ uid: u.uid, set: { 'disc.out': null, 'disc.clr': Date.now() } }]); // كان مشطوبا: يعود ويبدأ العد من جديد
      await backend.setStatus(u.uid, 'approved');
      try { await backend.startTrial(u.uid); } catch (e) { /* التجربة */ }
      const { add } = await applyAccess(u, on);
      if (add.length) await tellOpened(u, 'قبلك الأستاذ في منصة الأسطورة ✅ وفتح لك: ', add);
      else await tell(u.uid, 'قبلك الأستاذ في منصة الأسطورة ✅ كل موضوع يفتحه لك تجده في «حصرياتي».');
      return 'قُبل ' + u.name + (add.length ? '، وفُتح له ما اخترته' : ' دون فتح أي موضوع') + '، ووصله إشعار';
    }
  });
}
// مواضيع تلميذ مقبول: فتح وقفل من نافذة واحدة. وreq طلب فتح يُغلق بعد الحفظ
function accessBox(u, req) {
  const rows = accessRows(u), diff = (on) => [rows.filter((r) => !r.on && on.includes(r.id)).length, rows.filter((r) => r.on && !on.includes(r.id)).length];
  pickBox({
    title: 'مواضيع ' + u.name, rows, search: true, all: true, none: 'لا مواضيع حصرية منشورة لشعبته بعد.',
    help: 'المحدَّد مفتوح له، وغير المحدَّد مقفل. يصله إشعار بما تفتحه، ولا يصله إشعار بما تقفله.',
    label: (on) => { const [a, b] = diff(on); return a || b ? 'احفظ: ' + [a ? 'فتح ' + a : '', b ? 'قفل ' + b : ''].filter(Boolean).join('، ') : 'لا تغيير'; },
    async ok(on) {
      if (req && !diff(on)[0]) throw new Error('اختر ما تفتحه له، أو أغلق النافذة واضغط «رفض».');
      const { add, off } = await applyAccess(u, on);
      if (req) await backend.setRequestStatus(req.id, 'done');
      if (add.length) await tellOpened(u, req ? 'قبل الأستاذ طلبك وفتح لك: ' : 'فتح لك الأستاذ 🎉 ', add);
      return add.length || off.length ? 'حُفظت مواضيع ' + u.name : 'لم يتغير شيء';
    }
  });
}
// لمن يُفتح موضوع واحد: نسخ الشعب لها العنوان نفسه، وكل تلميذ يأخذ نسخة شعبته
function topicBox(t) {
  const copies = A.topics.filter((x) => x.access === 'vip' && !x.private && !x.hwOf && x.published && x.title === t.title && x.level === t.level);
  const mine = (u) => copies.find((x) => x.level === u.level && fitsStream(x.stream, u.stream));
  const us = A.users.filter((u) => u.status === 'approved' && mine(u));
  const diff = (on) => [us.filter((u) => !hasTopic(u, mine(u).id) && on.includes(u.uid)), us.filter((u) => hasTopic(u, mine(u).id) && !on.includes(u.uid))];
  pickBox({
    title: 'لمن تفتح: ' + (t.no ? numText(t) + '، ' : '') + t.title, none: 'لا تلميذ مقبولًا في هذه الشعبة بعد.',
    rows: us.map((u) => ({ id: u.uid, name: u.name, sub: STREAMS[u.stream] || '', on: hasTopic(u, mine(u).id) })),
    help: 'المحدَّد مفتوح له، وغير المحدَّد مقفل عليه. يصل إشعار إلى من تفتحه لهم.',
    label: (on) => { const [a, b] = diff(on); return a.length || b.length ? 'احفظ: ' + [a.length ? 'فتح لـ ' + a.length : '', b.length ? 'قفل على ' + b.length : ''].filter(Boolean).join('، ') : 'لا تغيير'; },
    async ok(on) {
      const [a, b] = diff(on);
      for (const u of a) { await activate(u, mine(u)); await closeAsks(u, mine(u)); }
      for (const u of b) await backend.shutVip(u.uid, [mine(u).id]);
      return a.length || b.length ? 'حُفظ الموضوع لمن اخترتهم' : 'لم يتغير شيء';
    }
  });
}
// ما يقفله «أعد القفل»: الحصريات المفتوحة والدورات. تبقى الواجبات الخاصة، وتبقى المواضيع التي فُعّلت بطلب من التلميذ
const relockIds = (u) => (u.vipTopics || []).filter((id) => A.topics.some((t) => t.id === id && !t.private && !t.hwOf && !t.ask));
const realC = (u) => (u.courses || []).filter((c) => !isClsCourse(c)); // رمز القسم ليس دورة
const relockable = () => A.users.filter((u) => u.status === 'approved' && (relockIds(u).length || realC(u).length));
function relockBox() {
  const us = relockable();
  pickBox({
    title: 'إعادة قفل المواضيع', warn: true, none: 'لا شيء مفتوح لتقفله.',
    help: 'انتبه: يُقفل كل ما هو مفتوح لمن تحددهم من الحصريات والدورات، ومنه ما اتفقت معهم عليه، فالمنصة لا تميّز بين ما فتحته أنت وما فُتح وحده. أزل التحديد عمن تريد إبقاء مواضيعه. لا تُقفل الواجبات الخاصة ولا ما فعّلته بطلب التلميذ، ولا يصلهم إشعار.',
    rows: us.map((u) => ({ id: u.uid, name: u.name, sub: 'مفتوح له: ' + relockIds(u).length + ' من الحصريات، ' + realC(u).length + ' من الدورات', on: true })),
    label: (on) => (on.length ? 'أعد القفل على ' + on.length : 'لم تحدد أحدًا'),
    async ok(on) {
      const L = us.filter((u) => on.includes(u.uid));
      for (const u of L) {
        if (relockIds(u).length) await backend.shutVip(u.uid, relockIds(u));
        for (const c of realC(u)) await backend.setCourse(u.uid, c, false);
      }
      return L.length ? 'أُعيد القفل على ' + L.length + ' من تلاميذك. افتح لكل واحد ما تريده من زر «مواضيعه».' : 'لم يتغير شيء';
    }
  });
}
const tell = (uid, text) => backend.notify(uid, text).catch(() => {}); // الفتح تم، والإشعار إضافة

// جهاز التسجيل، ومن سجّل من الجهاز نفسه. يستعملها تبويب الأقسام أيضا
export function devLine(users, u) {
  const S = sameDevice(users, u);
  return `${u.dev ? `<small class="dvn">📱 جهازه: <bdi>${esc(u.dev.name)}</bdi>، رقمه <b dir="ltr">${devCode(u.dev.id)}</b></small>` : ''}${S.length ? `<small class="dvs">⚠ الجهاز نفسه عليه ${S.length === 1 ? 'حساب آخر' : 'حسابات أخرى'}: ${S.slice(0, 4).map((x) => `<bdi>${esc(x.name)}</bdi>`).join('، ')}${S.length > 4 ? '…' : ''}</small>` : ''}`;
}
// قبول حساب ثان على جهاز واحد لا يتم إلا بإذن صريح من الأستاذ. يعيد false إن تراجع
export async function twinAsk(u) {
  const S = sameDevice(A.users, u).filter((x) => x.status !== 'blocked'); if (!S.length) return true;
  if (!confirm(`على جهاز ${u.name} حساب آخر: ${S.map((x) => x.name).join('، ')}.\n\nإن كانا شخصين مختلفين، كأخوين على هاتف واحد، فاضغط «موافق» لتسمح بالحسابين معا. وإلا فاضغط «إلغاء».`)) return false;
  for (const x of S) await backend.allowTwins([u.uid, x.uid]);
  return true;
}
// من يريد فتح حسابه من جهاز غير جهازه
function devPanel() {
  const L = devReqs(A.reqs).map((r) => [r, A.users.find((u) => u.uid === r.uid)]).filter(([, u]) => u); if (!L.length) return '';
  return `<section class="devask"><h3>يطلبون الدخول من جهاز جديد (${L.length})</h3>${L.map(([r, u]) => { const id = r.type.slice(DEV.length), S = sameDevice(A.users, { uid: u.uid, twinOk: u.twinOk, deviceId: id }); return `<div class="twu"><div class="grow"><b>${esc(u.name)}</b><small>${LEVELS[u.level] || ''} · <span dir="ltr">${esc(u.email)}</span> · ${fmtDate(r.createdAt)}</small><small>الجديد: <bdi>${esc(r.message)}</bdi>، رقمه <b dir="ltr">${devCode(id)}</b></small><small>المعتمد: ${u.dev && u.dev.name ? `<bdi>${esc(u.dev.name)}</bdi>، ` : ''}رقمه <b dir="ltr">${devCode(u.deviceId || (u.dev || {}).id)}</b></small>${S.length ? `<small class="dvs">⚠ الجهاز الجديد عليه حساب آخر: ${S.slice(0, 4).map((x) => `<bdi>${esc(x.name)}</bdi>`).join('، ')}</small>` : ''}</div><button class="btn sm grn" data-act="devyes" data-r="${r.id}">اقبل الجهاز</button><button class="btn sm red" data-act="devno" data-r="${r.id}">ارفض</button></div>`; }).join('')}<p class="help">بعد القبول يعمل الحساب على الجهاز الجديد وحده، ويتوقف على القديم.</p></section>`;
}
const allOpen = (u) => [realC(u), (u.vipTopics || []).filter((id) => !A.topics.some((t) => t.id === id && (t.private || t.hwOf)))];
function twinPanel() {
  const G = twinGroups(A.users); if (!G.length) return '';
  return `<details class="twins"${A.twOpen ? ' open' : ''}><summary>⚠ حسابات قد تكون لشخص واحد (${G.length})</summary><p class="help">سُجلت من هاتف أو حاسوب واحد، أو بالاسم نفسه. الأقدم أولا.</p>
   ${G.map((g, n) => `<section class="twg"><h4>${g.device && g.name ? 'الجهاز نفسه والاسم نفسه' : g.device ? 'سُجلت من الجهاز نفسه' : 'مسجلون بالاسم نفسه'}</h4>
    ${g.users.map((u) => `<div class="twu"><div class="grow"><b>${esc(u.name)} <span class="st ${u.status}">${STATUS[u.status]}</span></b><small>${LEVELS[u.level] || ''} · <span dir="ltr">${esc(u.email)}</span> · ${fmtDate(u.createdAt)}</small>${u.dev ? `<small>📱 <bdi>${esc(u.dev.name)}</bdi></small>` : ''}</div><button class="btn sm red" data-act="st" data-u="${u.uid}" data-s="blocked">ارفض هذا الحساب</button></div>`).join('')}
    <button class="btn sm grn" data-act="twok" data-n="${n}">أشخاص مختلفون، اسمح بهم</button></section>`).join('')}</details>`;
}
const discLine = (u) => { const D = discOf(u); return D.hw.length || D.un ? `<small class="dvs">⚠ واجبات لم يسلّمها: ${D.hw.length}، غيابات غير مبررة: ${D.un}</small>` : ''; };
function paneReq(pane) {
  const q = A.fq.trim().toLowerCase();
  const rows = A.users.filter((u) => (A.fStatus === 'all' || u.status === A.fStatus) && (!q || (u.name + u.email).toLowerCase().includes(q)));
  pane.innerHTML = `<div class="bar"><select id="fs" style="max-width:200px"><option value="pending" ${A.fStatus === 'pending' ? 'selected' : ''}>قيد المراجعة</option><option value="approved" ${A.fStatus === 'approved' ? 'selected' : ''}>المقبولون</option><option value="blocked" ${A.fStatus === 'blocked' ? 'selected' : ''}>المرفوضون</option><option value="all" ${A.fStatus === 'all' ? 'selected' : ''}>الكل</option></select>
   <input id="fq" type="search" placeholder="بحث بالاسم أو البريد" value="${esc(A.fq)}"></div>
   ${devPanel()}${twinPanel()}
   ${relockable().length ? `<div class="item"><div class="grow"><b>لـ ${relockable().length} من تلاميذك المقبولين مواضيع أو دورات مفتوحة</b><small>لتغيير مواضيع تلميذ واحد اضغط «مواضيعه» أمام اسمه.</small></div><button class="btn sm red" data-act="relock">🔒 أعد القفل</button></div>` : ''}
   <div class="list">${rows.length ? rows.map((u) => `<div class="item"><div class="grow"><b>${esc(u.name)} <span class="st ${u.status}">${isOut(u) ? 'مشطوب' : STATUS[u.status]}</span></b>${discLine(u)}
     <small><b class="gold">${LEVELS[u.level] || ''} · ${STREAMS[u.stream] || ''}</b> · <span dir="ltr">${esc(u.email)}</span>${u.phone ? ` · <span dir="ltr">${esc(u.phone)}</span>` : ''} · ${fmtDate(u.createdAt)}</small>${u.status === 'approved' ? openLine(u) : ''}${devLine(A.users, u)}</div>
     ${u.status !== 'approved' ? `<button class="btn sm grn" data-act="accept" data-u="${u.uid}">✓ قبول</button>` : ''}
     ${u.status !== 'blocked' ? `<button class="btn sm red" data-act="st" data-u="${u.uid}" data-s="blocked">رفض</button>` : ''}
     ${u.status !== 'pending' ? `<button class="btn sm" data-act="st" data-u="${u.uid}" data-s="pending">إعادة للمراجعة</button>` : ''}
     ${u.status === 'approved' ? `<div class="crsrow">${Object.entries(COURSES).map(([k, v]) => { const on = (u.courses || []).includes(k); return `<button class="cchip ${on ? 'on' : ''}" data-act="crs" data-u="${u.uid}" data-c="${k}" data-on="${on ? 0 : 1}" title="${on ? 'اضغط لسحب' : 'اضغط لفتح'} ${esc(v)}">${on ? '✓' : '🔒'} ${esc(v.replace('دورة ', '').replace(' الحصرية', ''))} (${inCourse(u, k)})</button>`; }).join('')}${Object.keys(COURSES).every((k) => (u.courses || []).includes(k)) ? '' : `<button class="btn sm grn" data-act="all" data-u="${u.uid}">🔑 فتح كل الدورات</button>`}</div>` : ''}
     ${u.status === 'approved' && askFor(u).length ? `<div class="crsrow">${askFor(u).map((t) => `<button class="cchip ${hasTopic(u, t.id) ? 'on' : ''}" data-act="askon" data-u="${u.uid}" data-i="${t.id}" title="${esc(t.title)}" ${hasTopic(u, t.id) ? 'disabled' : ''}>${hasTopic(u, t.id) ? '✓ مفعّل: ' : '🔑 فعّل له: '}${tname(t)}</button>`).join('')}</div>` : ''}
     ${u.deviceId ? `<button class="btn sm" data-act="dev" data-u="${u.uid}">📱 مرتبط بجهاز — تفريغ الجهاز</button>` : (u.status === 'approved' ? '<small>📱 لم يدخل بعد</small>' : '')}
     ${u.status === 'approved' && allOpen(u).flat().length ? `<button class="btn sm red" data-act="lockall" data-u="${u.uid}">🔒 اقفل كل الدورات</button>` : ''}${u.status === 'approved' && u.lockWas ? `<button class="btn sm" data-act="unlockall" data-u="${u.uid}">🔓 أعد ما كان مفتوحا</button>` : ''}
     ${u.status === 'approved' ? `<button class="btn sm grn" data-act="mine" data-u="${u.uid}">🔑 مواضيعه</button>` : ''}
     ${u.status === 'approved' ? subRow(u) : ''}</div>`).join('') : '<div class="empty">لا يوجد تلاميذ في هذه القائمة.</div>'}</div>`;
  const doing = (sel, fn) => pane.querySelectorAll(`[data-act=${sel}]`).forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { const m = await fn(b); if (!m) { b.disabled = false; return; } await Promise.all([loadUsers(), loadReqs()]); toast(m, 'ok'); viewMain(); } catch (e) { toast(arErr(e), 'err'); b.disabled = false; } }));
  const reqOf = (b) => { const r = A.reqs.find((x) => x.id === b.dataset.r); return [r, A.users.find((x) => x.uid === r.uid), r.type.slice(DEV.length)]; };
  doing('devyes', async (b) => {
    const [r, u, id] = reqOf(b); if (!await twinAsk({ uid: u.uid, name: u.name, twinOk: u.twinOk, deviceId: id })) return '';
    await backend.acceptDevice(u, { id, name: String(r.message || '').slice(0, 60) });
    for (const x of devReqs(A.reqs).filter((y) => y.uid === u.uid)) await backend.setRequestStatus(x.id, 'done');
    await tell(u.uid, 'قبل الأستاذ جهازك الجديد ✅ حسابك مفتوح عليه الآن.'); return `قُبل جهاز ${u.name} الجديد`;
  });
  doing('devno', async (b) => { const [r, u] = reqOf(b); await backend.setRequestStatus(r.id, 'no'); await tell(u.uid, 'لم يقبل الأستاذ الدخول إلى حسابك من جهاز آخر.'); return `رُفض الجهاز، ويبقى ${u.name} على جهازه الأول`; });
  doing('lockall', async (b) => { const u = A.users.find((x) => x.uid === b.dataset.u), [C, V] = allOpen(u); if (!confirm(`قفل كل الدورات والمواضيع الحصرية على ${u.name}؟\n\nالدورات: ${C.length}، الحصريات: ${V.length}. يبقى حسابه مقبولا، وتستطيع إعادتها كما كانت بضغطة واحدة. لا يصله إشعار.`)) return ''; const w = u.lockWas || { courses: [], vip: [] }; await backend.lockAll(u, C, V, { courses: [...new Set([...w.courses, ...C])], vip: [...new Set([...w.vip, ...V])] }); return `قُفلت كل الدورات على ${u.name}`; });
  doing('unlockall', async (b) => { const u = A.users.find((x) => x.uid === b.dataset.u); await backend.unlockAll(u); return `أُعيد إلى ${u.name} ما كان مفتوحا له`; });
  const tw = pane.querySelector('.twins');
  if (tw) {
    const G = twinGroups(A.users); tw.addEventListener('toggle', () => { A.twOpen = tw.open; });
    tw.querySelectorAll('[data-act=twok]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { await backend.allowTwins(G[+b.dataset.n].users.map((u) => u.uid)); await loadUsers(); toast('سُمح بهذه الحسابات، ولن تظهر هنا مرة أخرى', 'ok'); viewMain(); } catch (e) { toast(arErr(e), 'err'); b.disabled = false; } }));
  }
  pane.querySelector('#fs').addEventListener('change', (e) => { A.fStatus = e.target.value; viewMain(); });
  const fq = pane.querySelector('#fq');
  fq.addEventListener('input', () => { A.fq = fq.value; const p = fq.selectionStart; paneReq(pane); const n = pane.querySelector('#fq'); n.focus(); n.setSelectionRange(p, p); });
  pane.querySelectorAll('[data-act=all]').forEach((b) => b.addEventListener('click', async () => {
    try {
      for (const c of Object.keys(COURSES)) await backend.setCourse(b.dataset.u, c, true);
      await tell(b.dataset.u, 'فتح لك الأستاذ كل الدورات الحصرية 🎉 تجد مواضيعها في «حصرياتي».');
      await loadUsers(); toast('تم فتح كل الدورات'); viewMain();
    } catch (e) { toast(arErr(e), 'err'); }
  }));
  const userOf = (b) => A.users.find((x) => x.uid === b.dataset.u);
  pane.querySelectorAll('[data-act=accept]').forEach((b) => b.addEventListener('click', async () => { const u = userOf(b); try { if (await twinAsk(u)) acceptBox(u); } catch (e) { toast(arErr(e), 'err'); } }));
  pane.querySelectorAll('[data-act=mine]').forEach((b) => b.addEventListener('click', () => accessBox(userOf(b))));
  const rl = pane.querySelector('[data-act=relock]');
  if (rl) rl.addEventListener('click', relockBox);
  pane.querySelectorAll('[data-act=crs]').forEach((b) => b.addEventListener('click', async () => {
    const on = b.dataset.on === '1', c = b.dataset.c;
    try {
      await backend.setCourse(b.dataset.u, c, on);
      const u = A.users.find((x) => x.uid === b.dataset.u), empty = on && !inCourse(u, c);
      if (on) await tell(u.uid, courseMsg(u, c));
      await loadUsers(); toast(empty ? 'فُتحت الدورة، لكن لا موضوع منشورًا فيها لشعبته. الحصريات تُفتح من زر «مواضيعه».' : on ? 'تم الفتح وأُرسل إشعار للتلميذ' : 'تم السحب', empty ? 'err' : ''); viewMain();
    } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=askon]').forEach((b) => b.addEventListener('click', async () => {
    const u = A.users.find((x) => x.uid === b.dataset.u), t = A.topics.find((x) => x.id === b.dataset.i); b.disabled = true;
    try { await activate(u, t); await closeAsks(u, t); await loadUsers(); toast('فُتح لـ ' + u.name + ': ' + (t.no ? numText(t) + '، ' : '') + t.title, 'ok'); viewMain(); } catch (e) { toast(arErr(e), 'err'); b.disabled = false; }
  }));
  pane.querySelectorAll('[data-act=dev]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('تفريغ الجهاز؟ سيُربط حساب التلميذ بأول جهاز يدخل منه بعد ذلك.')) return;
    try { await backend.resetDevice(userOf(b)); await loadUsers(); toast('تم التفريغ'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=gsub]').forEach((b) => b.addEventListener('click', async () => {
    const days = +b.dataset.d;
    try {
      const until = await backend.grantSub(b.dataset.u, days);
      try { await backend.notify(b.dataset.u, 'فعّل لك الأستاذ اشتراكك في منصة الأسطورة ✅ مفعّل حتى ' + fmtDate(until)); } catch (e) { /* الإشعارات */ }
      await loadUsers(); toast('تم تفعيل الاشتراك حتى ' + fmtDate(until)); viewMain();
    } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=unsub]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('سحب اشتراك هذا التلميذ؟ سيعود المحتوى مقفلًا له.')) return;
    try { await backend.setSubUntil(b.dataset.u, 0); await loadUsers(); toast('تم سحب الاشتراك'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=st]').forEach((b) => b.addEventListener('click', async () => {
    try { await backend.setStatus(b.dataset.u, b.dataset.s); await loadUsers(); toast('تم التحديث'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
}

/* ---------- المنهج: كل موضوع في مكانه من الفصل والوحدة ---------- */
const SPECIAL = { mix: 'مواضيع شاملة لعدة وحدات', exams: 'الفروض والاختبارات' };
const unitLabel = (cu, w) => SPECIAL[w.unit] || (findUnit(cu, w.unit, w.term) || findUnit(cu, w.unit) || {}).name || UNIT_NAMES[w.unit] || '';
const termLabel = (k) => (k === 'other' ? 'مواضيع عامة' : TERMS[k]);
// المكان الذي يراه التلميذ. موضوع الشعب المشتركة يُحسب بشعبة تمثلها
const spot = (t) => { const st = repStream(t.stream, t.level), w = place(t, t.level, st), h = shelf(t, t.level, w), u = w.unit === 'exams' ? '' : unitLabel(curriculum(t.level, st), w); return [h.term === 'bac' ? BAC_TERM : h.term === 'func' ? FUNC_TERM : termLabel(h.term), BOXES[h.box] || BAC_BOXES[h.box] || FUNC_BOXES[h.box], u].filter(Boolean).join(' ◂ '); };
const unitOptions = (level, stream, sel, first) => {
  const st = repStream(stream, level), cu = curriculum(level, st), seen = new Set(), opt = (k, n) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(n)}</option>`;
  const groups = cu ? TERM_KEYS.map((T) => `<optgroup label="${TERMS[T]}">${unitsIn(cu, T).filter((x) => !seen.has(x.k) && seen.add(x.k)).map((x) => opt(x.k, x.name)).join('')}</optgroup>`).join('') : '';
  const rest = Object.entries(UNIT_NAMES).filter(([k]) => !seen.has(k) && (!cu || k === sel)).map(([k, n]) => opt(k, n)).join('');
  return `<option value="">${esc(first)}</option>${groups}${rest}`;
};
// شعبة الموضوع الجديد: مشتركة إن كانت الوحدة مشتركة. ولا نستعمل المشترك قبل أن يستعمله الأستاذ، لأنه يحتاج قواعد Firestore الجديدة
const streamFor = (level, stream, k) => { const sc = scopeOf(level, stream, k); return level === '3as' && (sc === 'sci' || sc === 'mt') && A.topics.some((t) => ['sci', 'mt'].includes(t.stream)) ? sc : stream; };
const blank = (o) => ({ title: '', level: '3as', stream: 'sciences', kind: 'exclusive', access: 'free', year: '2027', term: termAt(Date.now()), order: 0, published: false, statement: '', solution: '', statementUrl: '', solutionUrl: '', ...o });
function paneCur(pane) {
  const levels = Object.keys(LEVELS).filter((l) => ['sciences', 'st1'].some((s) => curriculum(l, s)));
  if (!levels.includes(A.cl)) A.cl = '3as';
  const streams = Object.keys(STREAMS).filter((s) => !['sci', 'mt', 'all'].includes(s) && curriculum(A.cl, s));
  if (!streams.includes(A.cs)) A.cs = streams[0];
  const cu = curriculum(A.cl, A.cs), L = A.topics.filter((t) => t.level === A.cl && !t.private && fitsStream(t.stream, A.cs)).map((t) => ({ t, w: place(t, A.cl, A.cs) }));
  const num = (a, ty) => a.filter((x) => x.w.type === ty).length;
  const row = (T, k, u) => { const a = L.filter((x) => x.w.term === T && x.w.unit === k), sc = u ? scopeOf(A.cl, A.cs, k) : '', open = A.co === T + k;
    return `<div class="crow ${a.length ? '' : 'none'}"><button class="chead" aria-expanded="${open}" data-open="${T + k}"><b>${esc(unitLabel(cu, { term: T, unit: k }))}</b><small>${[u ? weeksText(u) : '', sc === 'mt' || sc === 'maths' ? SCOPE_NAMES[sc] : ''].filter(Boolean).join('، ')}</small></button>
      <span class="cnum"><span>دروس <b>${num(a, 'lesson')}</b></span><span>تمارين <b>${num(a, 'ex') + num(a, 'exam')}</b></span><span>بكالوريا <b>${num(a, 'bac')}</b></span></span>
      ${u ? `<span class="cadd"><button class="btn sm" data-add="lesson" data-t="${T}" data-k="${k}">+ درس</button><button class="btn sm" data-add="serie" data-t="${T}" data-k="${k}">+ تمارين</button></span>` : ''}
      ${open ? `<ul class="clist">${a.length ? a.map(({ t }) => `<li><button data-edit="${t.id}">${tname(t)}</button> <small>${KINDS[t.kind] || ''}، ${STREAMS[t.stream] || ''}${t.published ? '' : '، مسودة'}</small></li>`).join('') : '<li><small>لا مواضيع في هذه الوحدة بعد.</small></li>'}</ul>` : ''}</div>`; };
  pane.innerHTML = `<div class="bar"><select id="cl" aria-label="المستوى" style="max-width:220px">${levels.map((k) => `<option value="${k}" ${A.cl === k ? 'selected' : ''}>${LEVELS[k]}</option>`).join('')}</select>
    <select id="cs" aria-label="الشعبة" style="max-width:260px">${streams.map((k) => `<option value="${k}" ${A.cs === k ? 'selected' : ''}>${STREAMS[k]}</option>`).join('')}</select></div>
    <p class="help" style="margin:0 0 16px">هكذا يرى تلميذ هذه الشعبة منهجه، حسب التوزيع السنوي 2026-2027. اضغط على الوحدة لترى مواضيعها، ولنقل موضوع إلى وحدة أخرى غيّر وحدته من تبويب «المواضيع».</p>
    ${[...TERM_KEYS, 'other'].map((T) => { const us = unitsIn(cu, T), have = new Set(L.filter((x) => x.w.term === T).map((x) => x.w.unit)), extra = [...have].filter((k) => !us.some((u) => u.k === k));
      return us.length || extra.length ? `<section class="cterm"><h3>${termLabel(T)}</h3>${us.map((u) => row(T, u.k, u)).join('')}${extra.map((k) => row(T, k)).join('')}</section>` : ''; }).join('')}`;
  pane.querySelector('#cl').addEventListener('change', (e) => { A.cl = e.target.value; viewMain(); });
  pane.querySelector('#cs').addEventListener('change', (e) => { A.cs = e.target.value; viewMain(); });
  pane.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.open; A.co = A.co === id ? '' : id; paneCur(pane); pane.querySelector(`[data-open="${id}"]`).focus(); }));
  pane.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => { A.edit = { ...A.topics.find((t) => t.id === b.dataset.edit) }; render(); }));
  pane.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { const { add, t, k } = b.dataset; A.edit = blank({ level: A.cl, stream: streamFor(A.cl, A.cs, k), kind: add, term: t, unit: k }); render(); }));
}

function paneTop(pane) {
  const rows = A.topics.filter((t) => !t.hwOf && (A.fl === 'all' || t.level === A.fl) && (A.fs === 'all' || t.stream === A.fs));
  pane.innerHTML = `<div class="bar"><button class="btn pri" style="width:auto;margin:0" data-act="new">+ موضوع جديد</button><button class="btn" data-act="imp">استيراد ملف JSON</button><button class="btn" data-act="syncv">مزامنة قفل الحصريات</button><button class="btn" data-act="tosci">تحويل المواضيع الحالية إلى كل الشعب العلمية</button><input type="file" id="impf" accept=".json" hidden>
   <input type="search" id="tq" aria-label="ابحث بالاسم أو الرقم" placeholder="ابحث بالاسم أو الرقم" value="${esc(A.tq || '')}" style="max-width:240px">
   <select id="fl" style="max-width:180px"><option value="all">كل المستويات</option>${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${A.fl === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
   <select id="fs2" style="max-width:200px"><option value="all">كل الشعب</option>${Object.entries(STREAMS).filter(([k]) => k !== 'all').map(([k, v]) => `<option value="${k}" ${A.fs === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
   <div class="list">${rows.length ? rows.map((t) => `<div class="item" data-top><div class="grow"><b>${tname(t)}</b>
    <small><b class="gold">${LEVELS[t.level] || ''} · ${STREAMS[t.stream] || ''}${t.year ? ' · ' + esc(t.year) : ''}</b> · ${KINDS[t.kind] || ''}</small>
    <label class="uset">الوحدة <select data-unit="${t.id}">${unitOptions(t.level, t.stream, t.unit || '', 'تلقائي: ' + spot({ ...t, unit: '' }))}</select></label></div>
    <span class="st ${t.published ? 'approved' : 'pending'}">${t.published ? 'منشور' : 'مسودة'}</span>
    ${t.private ? '<span class="st pending">واجب خاص</span>' : ''}<button class="btn sm grn" data-act="hw" data-id="${t.id}">📬 أرسله كواجب</button>${t.published && t.access === 'vip' && !t.private && !t.hwOf ? `<button class="btn sm" data-act="who" data-id="${t.id}">🔑 لمن أفتحه</button>` : ''}
    ${t.no && t.published && !t.private ? `<button class="btn sm" data-act="qr" data-id="${t.id}">🔳 باركود</button>` : ''}<button class="btn sm" data-act="edit" data-id="${t.id}">تعديل</button></div>`).join('') : '<div class="empty">لا مواضيع بعد. اضغط «موضوع جديد».</div>'}</div>`;
  const tq = pane.querySelector('#tq'), sift = () => { A.tq = tq.value; const q = tq.value.trim().toLowerCase(); pane.querySelectorAll('[data-top]').forEach((el, i) => { el.hidden = !!q && !(numText(rows[i]) + ' ' + rows[i].title).toLowerCase().includes(q); }); };
  tq.addEventListener('input', sift); sift();
  pane.querySelector('#fl').addEventListener('change', (e) => { A.fl = e.target.value; viewMain(); });
  pane.querySelector('#fs2').addEventListener('change', (e) => { A.fs = e.target.value; viewMain(); });
  pane.querySelectorAll('[data-unit]').forEach((x) => x.addEventListener('change', async () => {
    const t = A.topics.find((y) => y.id === x.dataset.unit), old = t.unit || '';
    x.disabled = true;
    try { await backend.saveTopic({ id: t.id, unit: x.value }); t.unit = x.value; toast('يظهر الآن في: ' + spot(t)); } catch (e) { x.value = old; toast(arErr(e), 'err'); }
    x.disabled = false;
  }));
  pane.querySelector('[data-act=tosci]').addEventListener('click', async () => {
    const L = A.topics.filter((t) => t.level === '3as' && ['sciences', 'maths', 'tech'].includes(t.stream));
    if (!L.length) { toast('لا مواضيع لتحويلها'); return; }
    if (!confirm('سيُحوَّل ' + L.length + ' موضوعًا إلى «كل الشعب العلمية». تأكد أنك نشرت قواعد Firestore الجديدة أولًا. متابعة؟')) return;
    try { let n = 0; for (const t of L) { await backend.saveTopic({ id: t.id, stream: 'sci' }); n++; } await loadTopics(); toast('تم تحويل ' + n + ' موضوعًا'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  });
  const impf = pane.querySelector('#impf');
  pane.querySelector('[data-act=imp]').addEventListener('click', () => impf.click());
  pane.querySelector('[data-act=syncv]').addEventListener('click', async () => { try { const n = await backend.syncVipIndex(); toast('تمت المزامنة: ' + n + ' موضوع حصري'); } catch (e) { toast(arErr(e), 'err'); } });
  impf.addEventListener('change', async () => {
    try {
      const arr = JSON.parse(await impf.files[0].text()); let n = 0;
      for (const t of arr) for (const st of t.streams || [t.stream]) {
        const ex = A.topics.find((x) => !x.hwOf && x.title === t.title && x.stream === st);
        const { streams, ...rest } = t; await backend.saveTopic({ ...(ex ? { id: ex.id } : {}), ...rest, stream: st }); n++;
      }
      await loadTopics(); toast('تم استيراد ' + n + ' موضوع'); viewMain();
    } catch (er) { toast(arErr(er), 'err'); }
  });
  pane.querySelector('[data-act=new]').addEventListener('click', () => {
    A.edit = blank({});
    render();
  });
  pane.querySelectorAll('[data-act=qr]').forEach((b) => b.addEventListener('click', () => qrBox(A.topics.find((x) => x.id === b.dataset.id)).catch((e) => toast(arErr(e), 'err'))));
  pane.querySelectorAll('[data-act=who]').forEach((b) => b.addEventListener('click', () => topicBox(A.topics.find((x) => x.id === b.dataset.id))));
  pane.querySelectorAll('[data-act=hw]').forEach((b) => b.addEventListener('click', () => { const t = A.topics.find((x) => x.id === b.dataset.id); A.send = A.topics.filter((x) => !x.hwOf && x.title === t.title && x.level === t.level); render(); }));
  pane.querySelectorAll('[data-act=edit]').forEach((b) => b.addEventListener('click', () => { A.edit = { ...A.topics.find((t) => t.id === b.dataset.id) }; render(); }));
}

// الموضوع الذي يطلبه التلميذ. الاسم المعروض من المنصة نفسها لا من نص الطلب
const askedTopic = (r) => isAskReq(r) && A.topics.find((t) => t.id === r.type.slice(ASK.length));
function reqText(r) {
  const t = askedTopic(r), who = `<small dir="ltr" style="display:block;text-align:right">${esc(r.phone || '')} · ${esc(r.email || '')}</small>`;
  if (t) return `<small class="askw">${esc(r.name)} يطلب فتح:</small><b class="askt">${tname(t)}</b><small>${esc(about(t))}</small>${who}`;
  const note = isAskReq(r) ? 'هذا الموضوع لم يعد موجودًا في المنصة.' : r.type === 'vip' ? 'طلب عام: لم يحدد التلميذ الموضوع.' : '';
  return `<b>${esc(r.name)} · ${esc(REQ_LABEL(r.type))}</b><small>${esc(r.message)}</small>${note ? `<small class="askw">${note}</small>` : ''}${who}`;
}
// طلب فتح: يختار الأستاذ ما يفتحه من نافذة مواضيع التلميذ، والموضوع الذي بطلب يُفعَّل بضغطة
function openPick(r) {
  if (!(A.users || []).some((x) => x.uid === r.uid)) return '';
  if (isAskReq(r)) return askedTopic(r) ? `<button class="btn grn" data-askreq="${r.id}">🔓 افتحه له</button><button class="btn sm" data-seet="${esc(r.type.slice(ASK.length))}">عرض الموضوع</button>` : '';
  return `<button class="btn sm grn" data-openreq="${r.id}">🔑 اختر ما تفتحه له</button>${r.type === 'vip' ? `<button class="btn sm" data-which="${r.id}">اسأله أي موضوع يريد</button>` : ''}`;
}
const isOpenReq = (r) => r.type === 'vip' || r.type === 'course' || isAskReq(r);
// طلبات هذا الموضوع من هذا التلميذ تُغلق بعد تفعيله
async function closeAsks(u, t) {
  for (const r of (A.reqs || []).filter((x) => x.status !== 'done' && x.uid === u.uid && x.type === ASK + t.id)) await backend.setRequestStatus(r.id, 'done');
  await loadReqs();
}

// طلبات الحصة: كل من مسح باركود الموضوع نفسه يُفتح لهم بضغطة واحدة
function askGroups() {
  const g = new Map();
  for (const r of A.reqs || []) {
    const t = r.status !== 'done' && askedTopic(r), u = t && A.users.find((x) => x.uid === r.uid && x.status === 'approved');
    if (u) g.set(t, (g.get(t) || new Set()).add(u));
  }
  return [...g].map(([t, us]) => ({ t, us: [...us] })).filter((x) => x.us.length > 1);
}
function paneSvc(pane) {
  const G = askGroups();
  const rs = (A.reqs || []).filter((r) => r.status !== 'done' && !isClsReq(r) && !isDevReq(r));
  pane.innerHTML = `<p class="help">الطلبات الجديدة التي تنتظر معالجتك. عند الضغط «تمّت المعالجة» يصل إشعار للتلميذ وينتقل الطلب إلى «الطلبات المقبولة». في طلب فتح موضوع اضغط «افتحه له»، فيُفتح ذلك الموضوع وحده ويصل إشعار إلى التلميذ.</p>
   ${G.length ? `<div class="list askall">${G.map(({ t, us }, i) => `<div class="item"><div class="grow"><small class="askw">طلبات الفتح: ${us.length}</small><b class="askt">${tname(t)}</b><small>${esc(us.map((u) => u.name).join('، '))}</small></div><button class="btn grn" data-askall="${i}">🔓 افتحه لهم جميعًا (${us.length})</button></div>`).join('')}</div>` : ''}
   <div class="list">${rs.length ? rs.map((r) => `<div class="item"><div class="grow">${reqText(r)}</div>
    <span class="st pending">جديد</span>
    ${isOpenReq(r) ? openPick(r) : ''}<button class="btn sm ${isOpenReq(r) ? '' : 'grn'}" data-id="${r.id}" data-u="${esc(r.uid || '')}" data-t="${esc(r.type)}">${isOpenReq(r) ? 'رفض' : 'تمّت المعالجة'}</button></div>`).join('') : '<div class="empty">لا طلبات جديدة. 🎉</div>'}</div>`;
  wireOpen(pane);
  pane.querySelectorAll('[data-askall]').forEach((b) => b.addEventListener('click', async () => {
    const { t, us } = G[+b.dataset.askall]; b.disabled = true; A.busy = true; let n = 0;
    try { for (const u of us) { b.textContent = `جارٍ الفتح… ${n + 1} من ${us.length}`; await activate(u, t); await closeAsks(u, t); n++; } toast(`فُتح لـ ${n} من التلاميذ: ${t.title}`, 'ok'); }
    catch (e) { toast(`فُتح لـ ${n} من ${us.length}. ${arErr(e)}`, 'err'); }
    A.busy = false; await loadUsers().catch(() => {}); viewMain();
  }));
  pane.querySelectorAll('button[data-id]').forEach((b) => b.addEventListener('click', async () => { await backend.setRequestStatus(b.dataset.id, 'done'); if (b.dataset.u) { try { await backend.notify(b.dataset.u, isOpenReq({ type: b.dataset.t }) ? 'لم يُقبل طلبك: ' + ((askedTopic({ type: b.dataset.t }) || {}).title || REQ_LABEL(b.dataset.t)) + '. تواصل مع الأستاذ.' : 'تمّت معالجة طلبك: ' + REQ_LABEL(b.dataset.t) + ' ✅ سيتواصل معك الأستاذ قريبًا.'); } catch (e) { /* قواعد الإشعارات غير منشورة بعد */ } } await loadReqs(); toast('تمّت المعالجة'); viewMain(); }));
}

function wireOpen(pane) {
  pane.querySelectorAll('[data-askreq]').forEach((b) => b.addEventListener('click', async () => {
    const r = A.reqs.find((x) => x.id === b.dataset.askreq), u = A.users.find((x) => x.uid === r.uid), t = A.topics.find((x) => x.id === r.type.slice(ASK.length));
    if (!t) return toast('هذا الموضوع لم يعد موجودًا في المنصة', 'err');
    b.disabled = true;
    try { await activate(u, t); await closeAsks(u, t); await loadUsers(); toast('فُتح لـ ' + u.name + ': ' + (t.no ? numText(t) + '، ' : '') + t.title, 'ok'); viewMain(); } catch (e) { toast(arErr(e), 'err'); b.disabled = false; }
  }));
  pane.querySelectorAll('[data-seet]').forEach((b) => b.addEventListener('click', () => { A.edit = { ...A.topics.find((t) => t.id === b.dataset.seet) }; render(); }));
  pane.querySelectorAll('[data-which]').forEach((b) => b.addEventListener('click', async () => {
    const r = A.reqs.find((x) => x.id === b.dataset.which); b.disabled = true;
    try { await backend.notify(r.uid, 'أي موضوع تريد؟ من «الكتب والمواضيع» اختر «المقفلة»، وافتح الموضوع الذي تريده واضغط زر الطلب، فيصل اسمه إلى الأستاذ.'); await backend.setRequestStatus(r.id, 'done'); await loadReqs(); toast('وصل السؤال إلى ' + r.name + '، وأُغلق الطلب العام', 'ok'); viewMain(); } catch (e) { toast(arErr(e), 'err'); b.disabled = false; }
  }));
  pane.querySelectorAll('[data-openreq]').forEach((b) => b.addEventListener('click', () => { const r = A.reqs.find((x) => x.id === b.dataset.openreq); accessBox(A.users.find((x) => x.uid === r.uid), r); }));
}

/* ---------- الطلبات المقبولة: خدمات عولجت + تلاميذ قُبِلوا ---------- */
function paneAcc(pane) {
  const done = (A.reqs || []).filter((r) => r.status === 'done' && !isClsReq(r) && !isDevReq(r)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const appr = (A.users || []).filter((u) => u.status === 'approved').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  pane.innerHTML = `<div class="accwrap">
   <h3 class="acch">✅ طلبات خدمات عولجت (${done.length})</h3>
   <div class="list">${done.length ? done.map((r) => `<div class="item accitem"><div class="grow"><b>${esc(r.name)} · ${esc(REQ_LABEL(r.type))}</b><small>${esc(r.message)}</small></div><span class="st approved">مقبول ✅</span></div>`).join('') : '<div class="empty">لا شيء بعد.</div>'}</div>
   <h3 class="acch" style="margin-top:22px">🎓 تلاميذ مقبولون (${appr.length})</h3>
   <div class="list">${appr.length ? appr.map((u) => `<div class="item accitem"><div class="grow"><b>${esc(u.name)}</b><small>${STREAMS[u.stream] || ''} · ${LEVELS[u.level] || ''}</small></div><span class="st approved">مقبول ✅</span></div>`).join('') : '<div class="empty">لا شيء بعد.</div>'}</div>
  </div>`;
}

function paneOv(pane) {
  const c = (s) => A.users.filter((u) => u.status === s).length;
  const byStream = Object.keys(STREAMS).filter((k) => !['all', 'sci', 'mt'].includes(k)).map((k) => [k, A.users.filter((u) => u.stream === k && u.status === 'approved').length, A.topics.filter((t) => t.published && !t.hwOf && fitsStream(t.stream, k)).length]).filter((r) => r[1] || r[2]);
  pane.innerHTML = `<div class="stats"><div class="stat"><b>${A.users.length}</b><span>كل المسجَّلين</span></div><div class="stat"><b style="color:var(--gold)">${c('pending')}</b><span>قيد المراجعة</span></div><div class="stat"><b style="color:var(--green)">${c('approved')}</b><span>مقبولون</span></div><div class="stat"><b>${A.topics.filter((t) => t.published && !t.hwOf).length}</b><span>موضوعًا منشورًا</span></div></div>
  <div class="list">${byStream.map(([k, u, t]) => `<div class="item"><div class="grow"><b>${STREAMS[k]}</b></div><span class="chip">${u} تلميذ مقبول</span><span class="chip">${t} موضوع متاح</span></div>`).join('') || '<div class="empty">لا بيانات بعد.</div>'}</div><div id="pushp"></div><div id="errp"></div>`;
  pushPane(pane.querySelector('#pushp'), A.user.uid);
  errPane(pane.querySelector('#errp'));
}
// الأعطال التي وقعت عند التلاميذ (errors.js)، والعطل نفسه عند عدة تلاميذ سطر واحد
async function errPane(box) {
  let L;
  try { L = await backend.listErrors(); } catch (e) { box.innerHTML = `<h3>أعطال المنصة عند التلاميذ</h3><p class="help">${e && e.code === 'permission-denied' ? 'يعمل هذا السجل بعد نشر قواعد Firestore الجديدة.' : esc(arErr(e))}</p>`; return; }
  const G = new Map(); L.forEach((x) => { const g = G.get(x.msg) || { ...x, who: new Set() }; g.who.add(x.uid); G.set(x.msg, g); });
  box.innerHTML = `<h3>أعطال المنصة عند التلاميذ</h3>${G.size ? `<div class="list">${[...G.values()].map((g) => `<div class="item"><div class="grow"><b dir="ltr" style="overflow-wrap:anywhere;font-weight:600">${esc(g.msg)}</b><small>${fmtDate(g.at)}، ${esc(g.dev)}، صفحة <bdi>${esc(g.page)}</bdi>، <bdi>${esc(g.v)}</bdi></small></div><span class="chip">تلاميذ: ${g.who.size}</span></div>`).join('')}</div><button class="btn sm" id="errc">امسح السجل</button>` : '<div class="empty">لا أعطال مسجلة.</div>'}`;
  const b = box.querySelector('#errc');
  if (b) b.addEventListener('click', async () => { b.disabled = true; try { await backend.clearErrors(L.map((x) => x.id)); } catch (e) { toast(arErr(e), 'err'); } errPane(box); });
}

/* ---------- الواجبات المنزلية ---------- */
// التلاميذ الذين يستطيعون فتح الموضوع: مقبولون، من مستواه وشعبته، ولهم دورته إن كان خاصًا بدورة
const fitsUser = (t, u) => u.status === 'approved' && u.level === t.level && fitsStream(t.stream, u.stream) && (t.access !== 'course' || (u.courses || []).includes(t.course || 'functions'));
// نموذج «خاص بـ» والرسالة: يُستعمل في محرر الموضوع وفي صفحة الإرسال. getTopics تعيد المواضيع كما هي الآن في النموذج
// النص وحده: إن كُتب الحل داخل نص الموضوع تحت عنوان «حل» أو «تصحيح» يُحذف حتى العنوان التالي
const SOLH = /^(#{1,4})\s*\**\s*(ال)?(حل|حلول|تصحيح|إجابة|اجابة)\s*\**\s*($|[:：\d(]|(ال)?(مفصل|مفصّل|تمرين|تمارين|جزء|سؤال|نموذجي|موضوع|تفصيلي))/;
const SOLB = /^\s*\**\s*(ال)?(حل|تصحيح)(\s+(المفصل|المفصّل|النموذجي|التفصيلي))?\s*[:：]?\s*\**\s*[:：]?\s*$/;
function onlyText(s) {
  let cut = 0;
  return String(s || '').split('\n').filter((l) => {
    const h = l.match(/^(#{1,4})\s/), sol = l.match(SOLH);
    if (sol) cut = cut ? Math.min(cut, sol[1].length) : sol[1].length;
    else if (!cut && SOLB.test(l)) cut = 9;
    else if (cut && h && h[1].length <= cut) cut = 0;
    return !cut;
  }).join('\n').trim();
}
const hasSol = (t) => !!(t.solution || t.solutionUrl);
// هل يصل التلميذ الآن إلى الموضوع الأصلي وفيه حله؟
const openNow = (t, us) => (t.published && t.access !== 'vip') || us.some((u) => t.id && (u.vipTopics || []).includes(t.id));
const dayOf = (n) => { const d = new Date(Date.now() + n * 864e5); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
function hwBox(box, getTopics, onChange) {
  const st = { to: 'all', ids: new Set(), q: '' };
  const pool = () => A.users.filter((u) => getTopics().some((t) => fitsUser(t, u)));
  const chosen = () => pool().filter((u) => (st.to === 'all' ? true : st.to === 'pick' ? st.ids.has(u.uid) : u.stream === st.to));
  box.innerHTML = `<label for="hwto">خاص بـ</label><select id="hwto"></select><div id="hwpick"></div>
    <label for="hwm">الرسالة التي تصل إلى التلاميذ</label><textarea id="hwm" maxlength="2000" style="min-height:110px">وصلك واجب منزلي جديد. حلّه على ورقتك، ثم أرسل حلك من صفحة «واجباتي».</textarea>
    <label for="hwd">آخر أجل للتسليم</label><input type="date" id="hwd" min="${dayOf(0)}" value="${dayOf(7)}"><p class="help">بعده تستطيع إنذار من لم يسلّم من تبويب «الواجبات المنزلية».</p>
    <label class="chk big" style="margin-top:14px"><input type="checkbox" id="hwns" checked> أرسل النص فقط، والحل بموافقتك بعد التسليم</label>
    <div id="hwnb"><p class="help">الحل لا يصل إلى أجهزة التلاميذ. من سلّم حله يطلب الحل المفصل، وتوافق له من تبويب «الواجبات المنزلية».</p>
     <label class="chk" id="hwlk"><input type="checkbox" checked><span>الموضوع الأصلي مفتوح للتلاميذ ومعه الحل. أقفله حتى لا يرجعوا إليه.</span></label>
     <label class="chk" id="hwpdf"><input type="checkbox"><span>أرفق ملف PDF الخاص بالموضوع (فعّله فقط إن كان الملف دون حل)</span></label>
     <details class="hwpv"><summary>عاين ما يصل إلى التلميذ</summary><p class="help" id="hwcut">حُذف من النص جزء عنوانه «الحل».</p><div class="doc pv"></div></details></div>
    <p class="help" id="hwn"></p>`;
  const ns = box.querySelector('#hwns'), lk = box.querySelector('#hwlk'), pdf = box.querySelector('#hwpdf'), pv = box.querySelector('.hwpv');
  const noSol = () => {
    const T = getTopics();
    box.querySelector('#hwnb').hidden = !ns.checked;
    lk.hidden = !T.some((t) => hasSol(t) && openNow(t, chosen())); pdf.hidden = !T.some((t) => t.statementUrl);
    if (pv.open) { const x = T[0], c = onlyText(x.statement); box.querySelector('#hwcut').hidden = c === String(x.statement || '').trim(); const d = pv.querySelector('.doc'); d.innerHTML = renderRich(c) || '<p class="help">لا نص في هذا الموضوع. اكتب نصه، أو أرفق ملف PDF.</p>'; typeset(d); }
  };
  ns.addEventListener('change', () => count()); pv.addEventListener('toggle', noSol);
  const sel = box.querySelector('#hwto'), pick = box.querySelector('#hwpick'), n = box.querySelector('#hwn');
  const count = () => { const c = chosen(), ex = c.filter((u) => !subInfo(u).active).length; n.textContent = (c.length ? 'سيصل إلى ' + c.length + ' من التلاميذ المقبولين.' : 'لم تختر أي تلميذ بعد، أو لا يوجد تلميذ مقبول بهذا المستوى وهذه الشعبة.') + (ex ? ' منهم ' + ex + ' انتهى اشتراكهم، فلن يفتحوا الموضوع قبل التجديد.' : ''); noSol(); onChange(c.length); };
  const rows = () => { const q = st.q.trim().toLowerCase(), L = pool().filter((u) => !q || (u.name + ' ' + u.email).toLowerCase().includes(q));
    pick.querySelector('.pick').innerHTML = L.map((u) => `<label class="chk"><input type="checkbox" value="${u.uid}" ${st.ids.has(u.uid) ? 'checked' : ''}><span>${esc(u.name)} <small>${STREAMS[u.stream] || ''}${subInfo(u).active ? '' : ' · اشتراك منتهٍ'}</small></span></label>`).join('') || '<div class="empty">لا يوجد تلميذ مطابق.</div>';
    pick.querySelectorAll('input[type=checkbox]').forEach((c) => c.addEventListener('change', () => { c.checked ? st.ids.add(c.value) : st.ids.delete(c.value); count(); })); };
  const draw = () => {
    const P = pool(), ss = [...new Set(P.map((u) => u.stream))];
    if (st.to !== 'all' && st.to !== 'pick' && !ss.includes(st.to)) st.to = 'all';
    sel.innerHTML = `<option value="all">كل التلاميذ المعنيين بالموضوع (${P.length})</option>${ss.map((k) => `<option value="${k}">شعبة ${STREAMS[k]} (${P.filter((u) => u.stream === k).length})</option>`).join('')}<option value="pick">تلميذ أو تلاميذ أختارهم بالاسم</option>`;
    sel.value = st.to;
    if (st.to === 'pick') { pick.innerHTML = '<input type="search" id="hwq" placeholder="ابحث عن تلميذ بالاسم" style="margin-top:8px"><div class="pick"></div>'; const q = pick.querySelector('#hwq'); q.value = st.q; q.addEventListener('input', () => { st.q = q.value; rows(); }); rows(); } else pick.innerHTML = '';
    count();
  };
  sel.addEventListener('change', () => { st.to = sel.value; draw(); });
  draw();
  return { draw, users: chosen, message: () => box.querySelector('#hwm').value.trim(),
    opts: () => ({ due: +new Date(box.querySelector('#hwd').value + 'T23:59:59') || 0, noSol: ns.checked, lock: !lk.hidden && lk.querySelector('input').checked, pdf: !pdf.hidden && pdf.querySelector('input').checked }) };
}
// يرسل الواجب، وينشر الموضوع إن كان مسودة لأن التلميذ لا يفتح إلا المنشور
// دون الحل: يُرسل نسخة فيها النص وحده، لأن وثيقة الموضوع الأصلي تحمل الحل معها إلى الجهاز
const noText = (L, o) => o.noSol && L.some((t) => !onlyText(t.statement) && !(o.pdf && t.statementUrl));
const NOTEXT = 'لا نص في هذا الموضوع ليصل إلى التلاميذ. اكتب نصه، أو أرفق ملف PDF، أو أرسله مع الحل.';
async function sendTextOnly(topics, users, message, o) {
  const pairs = users.map((u) => [u, topics.find((x) => fitsUser(x, u))]), used = [...new Set(pairs.map(([, t]) => t))], copy = new Map(), locked = o.lock ? topics.filter((t) => t.published && t.access !== 'vip') : [];
  try {
    // نقفل الأصل قبل أن يصل الإشعار، لأن المنصة تعيد قراءة المواضيع فور وصوله
    for (const t of locked) await backend.saveTopic({ id: t.id, access: 'vip', private: false });
    for (const t of used) {
      const w = place(t, t.level, repStream(t.stream, t.level)), unit = t.unit || (SPECIAL[w.unit] ? '' : w.unit);
      copy.set(t.id, await backend.saveTopic({ title: t.title, level: t.level, stream: t.stream, kind: t.kind || 'serie', year: t.year || '', term: t.term || '', unit, order: t.order || 0,
        statement: onlyText(t.statement), statementUrl: (o.pdf && t.statementUrl) || '', solution: '', solutionUrl: '', quiz: [], access: 'vip', private: true, published: true, hwOf: t.id }));
    }
    await backend.sendHomework(pairs.map(([u, t]) => ({ uid: u.uid, topicId: copy.get(t.id), title: t.title, grant: true, ...(o.lock && (u.vipTopics || []).includes(t.id) ? { shut: t.id } : {}) })), message, o.due);
  } catch (e) { for (const id of copy.values()) await backend.deleteTopic(id).catch(() => {}); for (const t of locked) await backend.saveTopic({ id: t.id, access: t.access || 'free', private: !!t.private }).catch(() => {}); throw e; }
}
async function sendHw(topics, users, message, o) {
  if (o.noSol) {
    await sendTextOnly(topics, users, message, o);
    A.hw = null; A.tab = 'hw'; toast('📬 أُرسل الواجب دون الحل إلى ' + users.length + ' من التلاميذ', 'ok'); return;
  }
  const items = users.map((u) => { const t = topics.find((x) => fitsUser(x, u)); return { uid: u.uid, topicId: t.id, title: t.title, grant: t.access === 'vip' }; });
  for (const t of topics) if (!t.published && items.some((i) => i.topicId === t.id)) await backend.saveTopic({ id: t.id, published: true });
  await backend.sendHomework(items, message, o.due);
  A.hw = null; A.tab = 'hw';
  toast('📬 أُرسل الواجب إلى ' + items.length + ' من التلاميذ', 'ok');
}
function viewSend() {
  const L = A.send, t = L[0], ids = L.map((x) => x.id);
  root.innerHTML = `${demoBar()}${header('<button class="btn sm" data-act="back">← رجوع</button>')}
  <main class="wrap" style="max-width:680px"><h2 style="margin:24px 0 6px">إرسال واجب منزلي</h2><p class="meta">${esc(t.title)} · <span class="gold">${LEVELS[t.level] || ''} · ${[...new Set(L.map((x) => STREAMS[x.stream]))].join('، ')}</span></p>
  <form id="f" class="panel"><div id="hwb"></div>${L.some((x) => !x.published) ? '<p class="help" id="hwdr">هذا الموضوع مسودة، وسيُنشر عند الإرسال.</p>' : ''}<button class="btn pri"></button></form></main>`;
  const f = root.querySelector('#f'), btn = f.querySelector('.pri');
  const box = hwBox(root.querySelector('#hwb'), () => L, (n) => { btn.textContent = n ? 'أرسل الواجب إلى ' + n : 'أرسل الواجب'; btn.disabled = !n; const d = f.querySelector('#hwdr'); if (d) d.hidden = f.querySelector('#hwns').checked; });
  bind({ back: () => { A.send = null; render(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const us = box.users(), msg = box.message();
    if (!msg) return toast('اكتب الرسالة التي تصل إلى التلاميذ', 'err');
    if (noText(L, box.opts())) return toast(NOTEXT, 'err');
    btn.disabled = true;
    try { await sendHw(L, us, msg, box.opts()); A.send = null; await Promise.all([loadTopics(), loadUsers()]); render(); } catch (er) { toast(arErr(er), 'err'); btn.disabled = false; }
  });
}
/* ---------- الحل المفصل لمن سلّم، والإنذار لمن لم يسلّم ---------- */
const solsOf = (n) => A.sols.filter((r) => r.type === HW + n.id && r.uid === n.uid);
const asksOf = (n) => A.sols.filter((r) => r.type === solAsk(n.id) && r.uid === n.uid && r.status === 'new');
const userOf = (n) => A.users.find((u) => u.uid === n.uid && u.status === 'approved');
// نسخة الواجب التي أُرسلت دون حل، وأصلها فيه الحل: يُفتح بالموافقة
const solSrc = (n) => { const t = A.topics.find((x) => x.id === n.topicId), o = t && t.hwOf && !hasSol(t) && A.topics.find((x) => x.id === t.hwOf); return o && hasSol(o) ? [t, o] : null; };
const solOn = (n) => { const u = userOf(n); return !!u && (u.vipTopics || []).includes(solId(n.topicId)); };
const canApprove = (n) => !!(userOf(n) && solsOf(n).length && !solOn(n) && solSrc(n));
async function approveSol(L) {
  for (const id of new Set(L.map((n) => n.topicId))) {
    const [t, o] = solSrc(L.find((n) => n.topicId === id));
    await backend.saveTopic({ id: solId(id), title: t.title, level: t.level, stream: t.stream, kind: t.kind || 'serie', year: t.year || '', term: t.term || '', unit: t.unit || '', order: t.order || 0,
      statement: '', statementUrl: '', solution: o.solution || '', solutionUrl: o.solutionUrl || '', quiz: [], access: 'vip', private: true, published: true, hwOf: t.hwOf, solOf: id });
  }
  await backend.openSol(L.map((n) => ({ uid: n.uid, topicId: n.topicId, title: n.title, reqs: asksOf(n).map((r) => r.id) })));
  A.sols.forEach((r) => { if (L.some((n) => r.uid === n.uid && r.type === solAsk(n.id))) r.status = 'done'; });
  await Promise.all([loadTopics(), loadUsers()]);
}
const warned = (n) => { const u = userOf(n); return !!u && !!(((u.disc || {}).hw || {})[n.id]); };
const lazy = (L) => L.filter((n) => userOf(n) && !solsOf(n).length && !warned(n));
function warnBox(L) {
  const N = lazy(L), due = L[0].due, early = due && due > Date.now();
  pickBox({
    title: 'إنذار من لم يسلّم', warn: true, search: true, all: true, none: 'كل من أُرسل إليه سلّم حله أو أُنذر من قبل.',
    help: (early ? 'انتبه: لم ينته أجل التسليم بعد، آخره ' + fmtDate(due) + '. ' : '') + 'يصل الإنذار إلى من تحددهم ويُحسب عليهم. الواجب الثاني يبلغ بالتلميذ حد الشطب، والشطب نفسه لا يتم إلا بضغطة منك.',
    rows: N.map((n) => { const u = userOf(n), k = discOf(u).hw.length, on = subInfo(u).active; return { id: n.id, name: u.name, sub: [n.read ? 'فتح الواجب ولم يسلّم' : 'لم يفتح الواجب', on ? '' : 'اشتراكه منتهٍ فلا يستطيع فتحه', k ? 'سُجل عليه من قبل: ' + k : ''].filter(Boolean).join('، '), on }; }),
    label: (on) => (on.length ? 'أنذر ' + on.length : 'لم تحدد أحدًا'),
    async ok(on) {
      if (!on.length) throw new Error('حدد من تنذره، أو أغلق النافذة.');
      await backend.setDisc(N.filter((n) => on.includes(n.id)).map((n) => ({ uid: n.uid, set: { ['disc.hw.' + n.id]: { t: n.title, at: Date.now() } }, text: hwWarn(discOf(userOf(n)).hw.length + 1, n.title) })));
      return 'وصل الإنذار إلى ' + on.length + ' من التلاميذ';
    }
  });
}
function paneHw(pane) {
  if (!A.hw) { backend.listHomework().then((h) => { A.hw = h; if (A.tab === 'hw' && !A.edit && !A.send) viewMain(); }).catch((e) => toast(arErr(e), 'err')); pane.innerHTML = '<div class="empty">جارٍ التحميل…</div>'; return; }
  const groups = [...A.hw.reduce((m, n) => m.set(n.batch, [...(m.get(n.batch) || []), n]), new Map()).entries()];
  pane.innerHTML = `<p class="help">لإرسال واجب جديد: من تبويب «المواضيع» اضغط «📬 أرسله كواجب» أمام الموضوع، أو أضف موضوعًا جديدًا وفعّل خيار الواجب.</p>
  <div class="list">${groups.map(([b, L]) => {
    const done = L.filter((n) => solsOf(n).length), fresh = L.reduce((k, n) => k + solsOf(n).filter((r) => r.status === 'new').length, 0), asks = L.filter((n) => asksOf(n).length && canApprove(n)).length, ready = L.filter(canApprove).length, late = lazy(L).length, over = L[0].due && L[0].due < Date.now();
    const own = [...new Set(L.map((n) => n.topicId))].map((id) => A.topics.find((t) => t.id === id)).filter((t) => t && t.hwOf), shut = own.some((t) => !hasSol(t)), can = shut && own.some((t) => { const o = A.topics.find((x) => x.id === t.hwOf); return o && hasSol(o); });
    return `<details class="item hwg" data-b="${b}" ${A.openHw.has(b) ? 'open' : ''}><summary><b>${esc(L[0].title)}</b><small>${esc(L[0].message)}</small>
      <span class="hwc"><span class="chip">${fmtDate(L[0].createdAt)}</span><span class="chip">أُرسل إلى ${L.length}</span><span class="chip">فتحه ${L.filter((n) => n.read).length}</span><span class="chip">وصل حل ${done.length}</span>${own.length ? `<span class="chip">${shut ? 'الحل بموافقتك' : 'نُشر الحل للجميع'}</span>` : ''}${L[0].due ? `<span class="chip">${over ? 'انتهى الأجل' : 'آخر أجل'} ${fmtDate(L[0].due)}</span>` : ''}${asks ? `<span class="st pending">يطلبون الحل: ${asks}</span>` : ''}${fresh ? `<span class="st pending">${fresh} حل جديد</span>` : ''}</span></summary>
      <div class="hwdo">${ready ? `<button class="btn sm grn" data-act="okall" data-b="${b}">وافق على الحل لكل من سلّم (${ready})</button>` : ''}${late ? `<button class="btn sm red" data-act="warnhw" data-b="${b}">أنذر من لم يسلّم (${late})</button>` : ''}</div>${shut && !can ? '<p class="help">لا حل في الموضوع الأصلي لتفتحه لهم. أضف الحل إليه من تبويب «المواضيع».</p>' : ''}
      ${[...L].sort((x, y) => solsOf(y).length - solsOf(x).length).map((n) => { const S = solsOf(n); return `<div class="hwr"><b>${esc(nameOf(n.uid))}</b> <span class="st ${S.length ? 'approved' : 'pending'}">${S.length ? 'أرسل حله' : n.read ? 'فتح الواجب' : 'لم يفتحه بعد'}</span>${n.due && S.length && Math.min(...S.map((r) => r.createdAt)) > n.due ? ' <span class="st pending">بعد الأجل</span>' : ''}${warned(n) ? ' <span class="st blocked">أُنذر</span>' : ''}${solOn(n) ? ' <span class="st approved">الحل مفتوح له</span>' : canApprove(n) ? ` <button class="btn sm grn" data-act="oksol" data-n="${n.id}">${asksOf(n).length ? 'يطلب الحل: وافق له' : 'افتح له الحل'}</button>` : ''}
        ${S.map((r) => `<div class="hws">${esc(r.message).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>')}<small class="meta">${fmtDate(r.createdAt)}</small>${r.status === 'new' ? `<button class="btn sm grn" data-act="ok" data-id="${r.id}" data-u="${n.uid}" data-n="${n.id}">✓ راجعته</button>` : '<small class="meta">راجعتَه</small>'}</div>`).join('')}</div>`; }).join('')}
      ${can ? `<button class="btn sm grn" data-act="solhw" data-b="${b}">انشر الحل للجميع، حتى من لم يسلّم</button> ` : ''}<button class="btn sm red" data-act="delhw" data-b="${b}">سحب هذا الواجب</button></details>`; }).join('') || '<div class="empty">لم ترسل أي واجب بعد.</div>'}</div>`;
  pane.querySelectorAll('.hws').forEach(typeset);
  pane.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => (d.open ? A.openHw.add(d.dataset.b) : A.openHw.delete(d.dataset.b))));
  const approve = (b, L, msg) => { b.disabled = true; approveSol(L).then(() => { toast(msg, 'ok'); viewMain(); }).catch((e) => { toast(arErr(e), 'err'); b.disabled = false; }); };
  pane.querySelectorAll('[data-act=oksol]').forEach((b) => b.addEventListener('click', () => { const n = A.hw.find((x) => x.id === b.dataset.n); approve(b, [n], 'فُتح الحل المفصل لـ ' + nameOf(n.uid) + '، ووصله إشعار'); }));
  pane.querySelectorAll('[data-act=okall]').forEach((b) => b.addEventListener('click', () => { const L = A.hw.filter((n) => n.batch === b.dataset.b && canApprove(n)); approve(b, L, 'فُتح الحل المفصل لـ ' + L.length + ' ممن سلّموا، ووصلهم إشعار'); }));
  pane.querySelectorAll('[data-act=warnhw]').forEach((b) => b.addEventListener('click', () => warnBox(A.hw.filter((n) => n.batch === b.dataset.b))));
  pane.querySelectorAll('[data-act=ok]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      await backend.setRequestStatus(b.dataset.id, 'done');
      const n = A.hw.find((x) => x.id === b.dataset.n);
      try { await backend.notify(b.dataset.u, 'راجع الأستاذ حلك للواجب: ' + n.title + ' ✅'); } catch (e) { /* الإشعارات */ }
      A.sols.forEach((x) => { if (x.id === b.dataset.id) x.status = 'done'; }); toast('تم، ووصل إشعار للتلميذ'); viewMain();
    } catch (e) { toast(arErr(e), 'err'); b.disabled = false; }
  }));
  pane.querySelectorAll('[data-act=solhw]').forEach((b) => b.addEventListener('click', async () => {
    const L = A.hw.filter((n) => n.batch === b.dataset.b), left = L.filter((n) => !solsOf(n).length).length;
    if (!confirm('نشر الحل لـ ' + L.length + ' من التلاميذ؟' + (left ? ' منهم ' + left + ' لم يرسلوا حلهم بعد.' : ''))) return;
    b.disabled = true;
    try {
      for (const id of new Set(L.map((n) => n.topicId))) { const t = A.topics.find((x) => x.id === id), o = t && A.topics.find((x) => x.id === t.hwOf); if (o) await backend.saveTopic({ id, solution: o.solution || '', solutionUrl: o.solutionUrl || '', solOpen: true }); }
      for (const r of L.flatMap(asksOf)) { await backend.setRequestStatus(r.id, 'done'); r.status = 'done'; }
      await Promise.all(L.map((n) => backend.notify(n.uid, '📖 نشر الأستاذ حل الواجب: ' + n.title).catch(() => {})));
      await loadTopics(); toast('نُشر الحل، ووصل إشعار إلى التلاميذ', 'ok'); viewMain();
    } catch (e) { toast(arErr(e), 'err'); b.disabled = false; }
  }));
  pane.querySelectorAll('[data-act=delhw]').forEach((b) => b.addEventListener('click', async () => {
    const L = A.hw.filter((n) => n.batch === b.dataset.b);
    if (!confirm('سحب الواجب من ' + L.length + ' من التلاميذ؟ يختفي من صفحاتهم، ولا تظهر لك الحلول التي وصلت منه، وتُلغى إنذارات من لم يسلّمه.')) return;
    // الموضوع الخاص بالواجب يُقفل معه، إلا إن وصل التلميذ في واجب آخر. أما غيره فيبقى مفتوحًا كما هو
    const rows = L.map((n) => ({ ...n, revoke: A.topics.some((t) => t.id === n.topicId && t.private) && !A.hw.some((x) => x.batch !== n.batch && x.uid === n.uid && x.topicId === n.topicId) }));
    const undo = L.filter((n) => A.users.some((u) => u.uid === n.uid && ((u.disc || {}).hw || {})[n.id])).map((n) => ({ uid: n.uid, set: { ['disc.hw.' + n.id]: null } }));
    try { await backend.deleteHomework(rows); await backend.setDisc(undo); for (const id of new Set(L.map((n) => n.topicId))) if (A.topics.some((t) => t.id === id && t.hwOf) && !A.hw.some((x) => x.batch !== b.dataset.b && x.topicId === id)) { await backend.deleteTopic(id); if (A.topics.some((t) => t.id === solId(id))) await backend.deleteTopic(solId(id)); } A.hw = null; await loadTopics(); await loadUsers(); toast('سُحب الواجب'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
}

const quizToText = (qz) => (qz || []).map((q) => [q.q, ...q.o.map((o, i) => (i === q.a ? '*' : '') + o)].join('\n')).join('\n\n');
const textToQuiz = (s) => String(s || '').split(/\n\s*\n/).map((b) => b.split('\n').map((x) => x.trim()).filter(Boolean)).filter((l) => l.length >= 3).map((l) => {
  const o = l.slice(1), a = o.findIndex((x) => x.startsWith('*'));
  return { q: l[0], o: o.map((x) => x.replace(/^\*/, '').trim()), a: a < 0 ? 0 : a };
});

/* ---------- محرر الموضوع ---------- */
const TITLE_OF = { lesson: 'درس', summary: 'ملخص', serie: 'سلسلة', devoir: 'فرض', test: 'اختبار', revision: 'مراجعة', bac: 'نموذج' };
/* موضوع جديد أو تعديله، في ثلاث خطوات: القالب ثم المحتوى ثم النشر. النموذج واحد، وكل خطوة تُظهر قسمها */
function viewEditor() {
  const t = A.edit, live = !!(t.id && t.published);
  const opts = (o, cur) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(v)}</option>`).join('');
  root.innerHTML = `${demoBar()}${header('<button class="btn sm" data-act="back">← رجوع</button>')}
  <main class="wrap ed"><div class="edh"><h1 class="kuf">${t.id ? 'تعديل الموضوع' : 'موضوع جديد'}</h1>
   <nav class="steps" aria-label="خطوات النشر">${['القالب', 'المحتوى', 'النشر'].map((x, i) => (t.id && !i ? '' : `<button type="button" data-act="step" data-n="${i + 1}">${t.id ? '' : i + 1 + '. '}${x}</button>`)).join('')}</nav></div>
   <form id="f" novalidate><div class="editor"><div class="edl">
   <section data-s="1"><h2>اختر قالبًا، والهيكل يُكتب وحده</h2>
     <div class="tpls">${TEMPLATES.map((x) => `<button type="button" class="tpl" data-act="tpl" data-id="${x.id}" style="--c:${x.c}"><b class="kuf">${x.name}</b><span>${x.use}</span></button>`).join('')}</div>
     <div class="edb"><button type="button" class="btn pri" data-act="use">ابدأ بهذا القالب</button><button type="button" class="btn" data-act="empty">صفحة فارغة</button></div></section>
   <section data-s="2"><label>العنوان</label><input name="title" value="${esc(t.title)}">
     <button type="button" class="btn sm" id="sug" data-act="sug" hidden></button>
     <div class="row2"><div><label>المستوى</label><select name="level">${opts(LEVELS, t.level)}</select></div>
     <div><label>الشعبة</label><select name="stream">${opts(STREAMS, t.stream)}</select></div></div>
     <div class="row2"><div><label>النوع</label><select name="kind">${opts(KINDS, t.kind)}</select></div>
     <div><label>الفصل</label><select name="term">${opts(TERMS, t.term || '')}</select></div></div>
     <label>الوحدة</label><select name="unit"></select>
     <p class="help" id="where" role="status"></p>
     <label>نص الموضوع</label><textarea name="statement" id="st">${esc(t.statement || '')}</textarea>
     <label>الحل المفصّل</label><textarea name="solution" id="so" placeholder="اكتب الحل، أو أدرج عبارة جاهزة من الأسفل">${esc(t.solution || '')}</textarea>
     <div class="phr"><b>عبارات جاهزة بصياغتك، تُضاف إلى الحل حيث تقف</b>${PHRASES.map(([n], i) => `<button type="button" data-act="phr" data-i="${i}">+ ${n}</button>`).join('')}</div>
     <details><summary>كيف أكتب الرياضيات والعناوين؟</summary><p class="help">الرياضيات بين <code>$ $</code> داخل السطر و <code>$$ $$</code> في سطر مستقل. العناوين <code># عنوان</code>، القوائم <code>- نقطة</code> أو <code>1. نقطة</code>، الخط الغليظ <code>**نص**</code>.</p></details>
     <details><summary>خيارات إضافية: السنة، الترتيب، ملفات PDF، أسئلة الاستعداد</summary>
     <div class="row2"><div><label>السنة</label><input name="year" value="${esc(t.year || '')}"></div>
     <div><label>الترتيب (الأكبر يظهر أولًا)</label><input name="order" type="number" value="${t.order || 0}"></div></div>
     <div class="row2"><div><label>رابط ملف الموضوع PDF</label><input name="statementUrl" dir="ltr" value="${esc(t.statementUrl || '')}"></div>
     <div><label>رابط ملف الحل PDF</label><input name="solutionUrl" dir="ltr" value="${esc(t.solutionUrl || '')}"></div></div>
     <label>أسئلة الاستعداد قبل إظهار الحل (يُفضَّل 5)</label><textarea name="quiz" id="qz" style="min-height:180px">${esc(quizToText(t.quiz))}</textarea>
     <p class="help">كل سؤال في كتلة: السطر الأول السؤال، ثم الخيارات كلٌّ في سطر، وضع <code>*</code> قبل الخيار الصحيح. افصل بين الأسئلة بسطر فارغ.</p></details>
     <div class="edb"><button type="button" class="btn pri" data-act="step" data-n="3">التالي: النشر</button></div></section>
   <section data-s="3"><label>من يراه</label><select name="access"><option value="free" ${(t.access || 'free') === 'free' ? 'selected' : ''}>كل تلميذ مقبول</option><option value="course" ${t.access === 'course' ? 'selected' : ''}>🔒 حصري لدورة (تفتحها أنت للتلميذ)</option><option value="vip" ${t.access === 'vip' && !t.private && !t.ask ? 'selected' : ''}>🔐 حصريات الأسطورة (لمن تختاره)</option><option value="ask" ${t.access === 'vip' && !t.private && t.ask ? 'selected' : ''}>🔑 بطلب (يطلبه التلميذ وتفعّله له)</option><option value="private" ${t.private && t.access === 'vip' ? 'selected' : ''}>📬 واجب خاص (لا يراه إلا من ترسله إليهم)</option></select>
     <div id="crs"><label>الدورة</label><select name="course">${opts(COURSES, t.course || 'functions')}</select></div>
     <input type="checkbox" name="published" ${t.published ? 'checked' : ''} hidden>
     <p class="help" id="whol" hidden>يُنشر مقفلًا، ثم تختار لمن تفتحه${live ? ' من زر «لمن أفتحه» في قائمة المواضيع' : ''}. لا يُفتح لأحد وحده.</p>
     <div id="annb"><label id="annl" class="chk" ${live ? 'hidden' : ''}><input type="checkbox" id="ann" ${t.published ? '' : 'checked'}> 🔔 <span>عند النشر: أرسل إشعارًا إلى التلاميذ المقبولين</span></label></div>
     <div class="hwbox"><label class="chk big"><input type="checkbox" id="hwon"> 📬 أرسله كواجب منزلي</label><div id="hwb" hidden></div></div>
     <p class="note" id="miss" role="status" hidden></p>
     <div class="edb"><button class="btn pri" id="save"></button><button class="btn" id="draft" value="draft">${live ? 'احفظه وأخفِه عن التلاميذ' : 'احفظه مسودة'}</button></div>
     ${t.id ? '<button type="button" class="btn red" data-act="del">حذف الموضوع</button>' : ''}</section>
   </div>
   <div class="sticky"><div class="vtabs"><button type="button" class="btn on" data-act="pv" data-w="st">معاينة النص</button><button type="button" class="btn" data-act="pv" data-w="so">معاينة الحل</button></div>
     <article class="doc pv" id="pv"></article></div></div></form></main>`;
  const f = root.querySelector('#f'), pv = root.querySelector('#pv');
  let which = 'st';
  let step = t.id ? 2 : 1, pick = TEMPLATES.find((x) => x.kind === t.kind && t.kind !== 'exclusive') || TEMPLATES[0];
  const draw = () => { const v = step === 1 ? pick.body : (which === 'st' ? f.statement : f.solution).value, h = step === 1 ? pick.eg : f.title.value;
    pv.innerHTML = `<img src="logo-h.png" alt="" class="pvl"><h3 class="pvt">${esc(h)}</h3>` + (renderRich(v) || '<p class="help">اكتب شيئًا لتراه هنا.</p>'); typeset(pv); };
  const show = (n) => { step = n; f.querySelectorAll('[data-s]').forEach((x) => { x.hidden = +x.dataset.s !== n; });
    root.querySelectorAll('.steps button').forEach((b) => (+b.dataset.n === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    root.querySelectorAll('.tpl').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === pick.id));
    root.querySelector('.vtabs').hidden = n === 1; const m = holes(f.statement.value), q = f.querySelector('#miss'); q.hidden = !m; q.textContent = `بقي ${m === 1 ? 'فراغ واحد' : m === 2 ? 'فراغان' : m + (m > 10 ? ' فراغًا' : ' فراغات')} في نص الموضوع لم تكتبه بعد.`; draw(); };
  const start = (x) => { const s = f.statement.value.trim(); if (s && !TEMPLATES.some((y) => y.body === s) && !confirm('سيُستبدل النص الذي كتبته بهيكل القالب. هل تتابع؟')) return;
    f.statement.value = x ? x.body : ''; if (!f.title.value.trim() || TEMPLATES.some((y) => y.title === f.title.value)) f.title.value = x ? x.title : ''; f.title.placeholder = x ? 'مثال: ' + x.eg : '';
    if (x && !t.unit) f.elements.kind.value = x.kind; where(); show(2); scrollTo(0, 0); f.title.focus(); };
  // الوحدات تتبع المستوى والشعبة، والسطر تحتها يخبر أين يجد التلميذ الموضوع
  const el = f.elements, where = () => { f.querySelector('#where').textContent = 'يظهر للتلميذ في: ' + spot({ title: el.title.value, level: el.level.value, stream: el.stream.value, kind: el.kind.value, term: el.term.value, unit: el.unit.value, access: el.access.value, course: el.course.value, section: t.section });
    const s = suggest(), b = f.querySelector('#sug'); b.hidden = !s || s === el.title.value.trim(); b.textContent = 'استعمل العنوان المقترح: ' + s; b.dataset.t = s; };
  // عنوان موحد: النوع ورقمه ثم الوحدة. الرقم هو التالي لمواضيع النوع نفسه في الوحدة نفسها والمستوى والشعبة
  const suggest = () => { const n = TITLE_OF[el.kind.value], st = repStream(el.stream.value, el.level.value), u = el.unit.value; if (!n || !u) return '';
    const same = A.topics.filter((x) => x.id !== t.id && x.kind === el.kind.value && x.level === el.level.value && x.stream === el.stream.value && !x.private && !/^\s*بكالوريا/.test(x.title || '') && place(x, x.level, st).unit === (/^(test|devoir)$/.test(x.kind) ? 'exams' : u) && (!/^(test|devoir)$/.test(x.kind) || x.unit === u)).length;
    return `${n} ${same + 1}: ${unitLabel(curriculum(el.level.value, st), { unit: u })}`; };
  const fillUnits = (sel) => { el.unit.innerHTML = unitOptions(el.level.value, el.stream.value, sel, 'تلقائي من العنوان'); where(); };
  fillUnits(t.unit || '');
  const crs = () => { const v = el.access.value; f.querySelector('#crs').hidden = v !== 'course'; f.querySelector('#annb').hidden = v === 'vip'; f.querySelector('#whol').hidden = v !== 'vip'; f.querySelector('#annl span').textContent = 'عند النشر: أرسل إشعارًا إلى التلاميذ المقبولين' + (v === 'ask' ? '، ويبقى مقفلًا حتى تفعّله لمن يطلبه' : ''); }; el.access.addEventListener('change', crs); crs();
  ['level', 'stream'].forEach((k) => el[k].addEventListener('change', () => fillUnits(el.unit.value)));
  f.addEventListener('input', where);
  let tm; f.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 250); });
  // الواجب: يتبع المستوى والشعبة والوصول المختارة في النموذج نفسه
  const hwon = f.querySelector('#hwon'), hwb = f.querySelector('#hwb'), save = f.querySelector('#save');
  let hw = null;
  const cur = () => { const a = f.elements.access.value; return [{ id: t.id, statement: f.statement.value, solution: f.solution.value, statementUrl: f.statementUrl.value.trim(), solutionUrl: f.solutionUrl.value.trim(), published: f.published.checked, level: f.elements.level.value, stream: f.elements.stream.value, access: a === 'private' || a === 'ask' ? 'vip' : a, course: f.elements.course.value }]; };
  const label = (n) => { save.textContent = hwon.checked ? (n ? 'حفظ وإرسال الواجب إلى ' + n : 'حفظ وإرسال الواجب') : live ? 'احفظ التعديلات' : 'انشر الموضوع'; f.querySelector('#draft').hidden = hwon.checked; };
  label(); show(step);
  hwon.addEventListener('change', () => {
    hwb.hidden = !hwon.checked;
    if (hwon.checked) { if (!t.id && f.elements.access.value === 'free') { f.elements.access.value = 'private'; crs(); } if (hw) hw.draw(); else hw = hwBox(hwb, cur, label); } else label();
  });
  ['level', 'stream', 'access', 'course', 'published', 'statement', 'solution', 'statementUrl', 'solutionUrl'].forEach((k) => f.elements[k].addEventListener('change', () => { if (hw && hwon.checked) hw.draw(); }));
  const tabs = () => root.querySelectorAll('[data-act=pv]').forEach((b) => b.classList.toggle('on', b.dataset.w === which));
  ['statement', 'solution'].forEach((k) => f[k].addEventListener('focus', () => { which = k === 'solution' ? 'so' : 'st'; tabs(); draw(); }));
  bind({
    back: () => { A.edit = null; render(); },
    step: (b) => { show(+b.dataset.n); scrollTo(0, 0); },
    tpl: (b) => { pick = TEMPLATES.find((x) => x.id === b.dataset.id); show(1); },
    sug: (b) => { f.title.value = b.dataset.t; where(); draw(); },
    use: () => start(pick), empty: () => start(null),
    phr: (b) => { const o = f.solution, a = o.selectionStart, p = PHRASES[+b.dataset.i][1]; o.setRangeText((a && !/\s$/.test(o.value.slice(0, a)) ? '\n' : '') + p, a, o.selectionEnd, 'end'); o.focus(); which = 'so'; tabs(); draw(); },
    pv: (el) => { which = el.dataset.w; tabs(); draw(); },
    del: async () => { if (!confirm('حذف هذا الموضوع نهائيًا؟')) return; try { await backend.deleteTopic(t.id); A.edit = null; await loadTopics(); toast('حُذف الموضوع'); render(); } catch (e) { toast(arErr(e), 'err'); } }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!e.submitter && step !== 3) return; // زر Enter في حقل لا ينشر
    const draft = !!e.submitter && e.submitter.id === 'draft';
    f.published.checked = hwon.checked ? !!t.published : !draft;
    const d = Object.fromEntries(new FormData(f));
    const topic = { ...(t.id ? { id: t.id } : {}), title: d.title.trim(), level: d.level, stream: d.stream, kind: d.kind, access: d.access === 'private' || d.access === 'ask' ? 'vip' : d.access || 'free', ask: d.access === 'ask', private: d.access === 'private', ...(d.access === 'course' ? { course: d.course || 'functions' } : {}), term: d.term, unit: d.unit || '', year: d.year.trim(), order: Number(d.order) || 0,
      statement: d.statement, solution: d.solution, quiz: textToQuiz(d.quiz), statementUrl: d.statementUrl.trim(), solutionUrl: d.solutionUrl.trim(), published: !!d.published || (hwon.checked && !hw.opts().noSol) };
    if (!topic.title || TEMPLATES.some((x) => x.title.trim() === topic.title)) { show(2); f.title.focus(); return toast('اكتب عنوان الموضوع', 'err'); }
    if (!draft && holes(topic.statement)) { show(2); f.statement.focus(); return toast('أكمل الفراغات في نص الموضوع قبل نشره، أو احفظه مسودة', 'err'); }
    const us = hwon.checked ? hw.users() : null, msg = us && hw.message();
    if (us && !us.length) return toast('اختر من يصله الواجب', 'err');
    if (us && !msg) return toast('اكتب الرسالة التي تصل إلى التلاميذ', 'err');
    const o = us && hw.opts(), vip = topic.access === 'vip' && !topic.private && !topic.ask, pick = !us && !live && topic.published && vip, ann = !us && !vip && topic.published && !topic.private && f.querySelector('#ann').checked;
    if (us && noText([topic], o)) return toast(NOTEXT, 'err');
    save.disabled = true;
    try { topic.id = await backend.saveTopic(topic); } catch (er) { toast(arErr(er), 'err'); save.disabled = false; return; }
    A.edit = null;
    try { if (us) await sendHw([topic], us, msg, o); else if (ann) { const n = await announce(topic, await backend.listUsers()); toast(n && topic.ask ? `نُشر الموضوع مقفلًا، ووصل إشعاره إلى ${n} من تلاميذك المقبولين` : n ? `نُشر الموضوع، ووصل إشعاره إلى ${n} من تلاميذك المقبولين` : 'نُشر الموضوع. لا تلميذ مقبولًا في هذه الشعبة بعد.', 'ok'); } else toast(topic.published ? 'حُفظ الموضوع، والتلاميذ يرونه' : 'حُفظ مسودة، لا يراه التلاميذ'); } catch (er) { if (ann) toast('نُشر الموضوع، لكن لم يكتمل إرسال الإشعار: ' + arErr(er), 'err'); else { toast('حُفظ الموضوع، لكن لم يُرسل الواجب: ' + arErr(er), 'err'); A.send = [topic]; } }
    await Promise.all([loadTopics(), loadUsers()]); await render();
    if (pick) topicBox(topic);
  });
}

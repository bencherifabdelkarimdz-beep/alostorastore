import { backend, COURSES, STREAMS, fitsStream, LEVELS, KINDS, TERMS, STATUS, streamsForLevel, renderRich, typeset, esc, toast, arErr, fmtDate } from './core.js';

const root = document.getElementById('app');
const A = { reqs: null, user: null, isAdmin: false, ready: false, tab: 'req', users: null, topics: null, fStatus: 'pending', fq: '', edit: null, err: '', fl: 'all', fs: 'all' };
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
});

async function loadUsers() { A.users = await backend.listUsers(); }
async function loadReqs() { try { A.reqs = await backend.listRequests(); } catch (e) { A.reqs = []; } }
async function loadTopics() {
  A.topics = await backend.listAllTopics();
  // ترحيل تلقائي: مواضيع الدورات القديمة بلا حقل course تُنسب إلى دورة الدوال
  for (const t of A.topics) if (t.access === 'course' && !t.course) { try { await backend.saveTopic({ ...t, course: 'functions' }); t.course = 'functions'; } catch (e) { /* يبقى كما هو */ } }
}

async function render() {
  if (!A.ready) return;
  if (!A.user) return viewLogin();
  if (!A.isAdmin) return viewDenied();
  try {
    if (!A.users) await loadUsers();
    if (!A.topics) await loadTopics();
    if (!A.reqs) await loadReqs();
  } catch (e) { toast(arErr(e), 'err'); }
  if (A.edit) return viewEditor();
  viewMain();
}

function viewLogin() {
  root.innerHTML = `${demoBar()}${header('')}<main class="wrap"><div class="state" style="margin-top:8vh"><div class="big">🛡️</div><h2>دخول المشرف</h2>
  <form id="f" class="panel" style="text-align:right">
   <label>البريد الإلكتروني</label><input name="email" type="email" required dir="ltr" style="text-align:right" value="${demo ? 'admin@demo.dz' : ''}">
   <label>كلمة السر</label><input name="password" type="password" required dir="ltr" style="text-align:right" value="${demo ? 'demo123' : ''}">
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
  const nreq = (A.reqs || []).filter((r) => r.status === 'new').length;
  const tabs = [['req', 'طلبات التسجيل'], ['top', 'المواضيع'], ['svc', 'طلبات الخدمات'], ['ov', 'نظرة عامة']];
  root.innerHTML = `${demoBar()}${header('<a class="btn sm" href="./" target="_blank">صفحة التلاميذ</a><button class="btn sm" data-act="out">خروج</button>')}
  <main class="wrap"><div class="atabs">${tabs.map(([k, v]) => `<button class="${A.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${v}${k === 'req' && pend ? `<b>${pend}</b>` : ''}${k === 'svc' && nreq ? `<b>${nreq}</b>` : ''}</button>`).join('')}</div>
  <div id="pane"></div></main>`;
  bind({ out: () => backend.signOut(), tab: (el) => { A.tab = el.dataset.t; viewMain(); } });
  ({ req: paneReq, top: paneTop, svc: paneSvc, ov: paneOv })[A.tab](root.querySelector('#pane'));
}

function paneReq(pane) {
  const q = A.fq.trim().toLowerCase();
  const rows = A.users.filter((u) => (A.fStatus === 'all' || u.status === A.fStatus) && (!q || (u.name + u.email).toLowerCase().includes(q)));
  pane.innerHTML = `<div class="bar"><select id="fs" style="max-width:200px"><option value="pending" ${A.fStatus === 'pending' ? 'selected' : ''}>قيد المراجعة</option><option value="approved" ${A.fStatus === 'approved' ? 'selected' : ''}>المقبولون</option><option value="blocked" ${A.fStatus === 'blocked' ? 'selected' : ''}>المرفوضون</option><option value="all" ${A.fStatus === 'all' ? 'selected' : ''}>الكل</option></select>
   <button class="btn sm grn" data-act="vipeveryone" style="width:auto">🔓 فتح كل المواضيع لكل المقبولين</button><input id="fq" type="search" placeholder="بحث بالاسم أو البريد" value="${esc(A.fq)}"></div>
   <div class="list">${rows.length ? rows.map((u) => `<div class="item"><div class="grow"><b>${esc(u.name)} <span class="st ${u.status}">${STATUS[u.status]}</span></b>
     <small><b class="gold">${LEVELS[u.level] || ''} · ${STREAMS[u.stream] || ''}</b> · <span dir="ltr">${esc(u.email)}</span>${u.phone ? ` · <span dir="ltr">${esc(u.phone)}</span>` : ''} · ${fmtDate(u.createdAt)}</small></div>
     ${u.status !== 'approved' ? `<button class="btn sm grn" data-act="st" data-u="${u.uid}" data-s="approved">قبول</button><button class="btn sm grn" data-act="stall" data-u="${u.uid}">قبول وفتح كل الدورات</button>` : ''}
     ${u.status !== 'blocked' ? `<button class="btn sm red" data-act="st" data-u="${u.uid}" data-s="blocked">رفض</button>` : ''}
     ${u.status !== 'pending' ? `<button class="btn sm" data-act="st" data-u="${u.uid}" data-s="pending">إعادة للمراجعة</button>` : ''}
     ${u.status === 'approved' ? `<div class="crsrow">${Object.entries(COURSES).map(([k, v]) => { const on = (u.courses || []).includes(k); return `<button class="cchip ${on ? 'on' : ''}" data-act="crs" data-u="${u.uid}" data-c="${k}" data-on="${on ? 0 : 1}" title="${on ? 'اضغط لسحب' : 'اضغط لفتح'} ${esc(v)}">${on ? '✓' : '🔒'} ${esc(v.replace('دورة ', '').replace(' الحصرية', ''))}</button>`; }).join('')}${Object.keys(COURSES).every((k) => (u.courses || []).includes(k)) ? '' : `<button class="btn sm grn" data-act="all" data-u="${u.uid}">🔑 فتح كل الدورات</button>`}</div>` : ''}
     ${u.deviceId ? `<button class="btn sm" data-act="dev" data-u="${u.uid}">📱 مرتبط بجهاز — تفريغ الجهاز</button>` : (u.status === 'approved' ? '<small>📱 لم يدخل بعد</small>' : '')}
     ${u.status === 'approved' ? `<button class="btn sm grn" data-act="vipall" data-u="${u.uid}">🔓 فتح كل المواضيع</button>` : ''}
     ${(u.vipTopics || []).length ? `<button class="btn sm red" data-act="vipg" data-u="${u.uid}">🔒 سحب كل الحصريات (${u.vipTopics.length})</button>` : ''}</div>`).join('') : '<div class="empty">لا يوجد تلاميذ في هذه القائمة.</div>'}</div>`;
  pane.querySelector('#fs').addEventListener('change', (e) => { A.fStatus = e.target.value; viewMain(); });
  const fq = pane.querySelector('#fq');
  fq.addEventListener('input', () => { A.fq = fq.value; const p = fq.selectionStart; paneReq(pane); const n = pane.querySelector('#fq'); n.focus(); n.setSelectionRange(p, p); });
  pane.querySelectorAll('[data-act=all],[data-act=stall]').forEach((b) => b.addEventListener('click', async () => {
    try {
      if (b.dataset.act === 'stall') await backend.setStatus(b.dataset.u, 'approved');
      for (const c of Object.keys(COURSES)) await backend.setCourse(b.dataset.u, c, true);
      try { await backend.notify(b.dataset.u, 'فتح لك الأستاذ كل الدورات الحصرية 🎉'); } catch (e) { /* الإشعارات */ }
      await loadUsers(); toast('تم: قبول وفتح كل الدورات'); viewMain();
    } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=crs]').forEach((b) => b.addEventListener('click', async () => {
    const on = b.dataset.on === '1', c = b.dataset.c;
    try {
      await backend.setCourse(b.dataset.u, c, on);
      if (on) { try { await backend.notify(b.dataset.u, 'تم فتح ' + COURSES[c] + ' لحسابك من الأستاذ 🎉 تجد مواضيعها في القائمة.'); } catch (e) { /* قواعد الإشعارات غير منشورة بعد */ } }
      await loadUsers(); toast(on ? 'تم الفتح وأُرسل إشعار للتلميذ' : 'تم السحب'); viewMain();
    } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=dev]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('تفريغ الجهاز؟ سيُربط حساب التلميذ بأول جهاز يدخل منه بعد ذلك.')) return;
    try { await backend.resetDevice(b.dataset.u); await loadUsers(); toast('تم التفريغ'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
  const ve = pane.querySelector('[data-act=vipeveryone]');
  if (ve) ve.addEventListener('click', async () => {
    const ids = A.topics.filter((t) => t.access === 'vip').map((t) => t.id), us = A.users.filter((u) => u.status === 'approved');
    if (!ids.length || !us.length) { toast('لا شيء لفتحه'); return; }
    if (!confirm('فتح ' + ids.length + ' موضوعًا لكل المقبولين (' + us.length + ' تلميذًا)؟')) return;
    try { for (const u of us) await backend.setVipTopics(u.uid, ids); await loadUsers(); toast('تم الفتح لـ ' + us.length + ' تلميذًا'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  });
  pane.querySelectorAll('[data-act=vipall]').forEach((x) => x.addEventListener('click', async () => {
    const ids = A.topics.filter((t) => t.access === 'vip').map((t) => t.id);
    if (!ids.length) { toast('لا توجد مواضيع حصرية'); return; }
    try {
      await backend.setVipTopics(x.dataset.u, ids);
      try { await backend.notify(x.dataset.u, 'فتح لك الأستاذ كل المواضيع الحصرية 🎉'); } catch (e) { /* الإشعارات */ }
      await loadUsers(); toast('تم فتح ' + ids.length + ' موضوعًا'); viewMain();
    } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=vipg]').forEach((x) => x.addEventListener('click', async () => {
    if (!confirm('سحب كل المواضيع الحصرية المفتوحة لهذا التلميذ؟')) return;
    try { await backend.revokeVip(x.dataset.u); await loadUsers(); toast('تم السحب'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
  pane.querySelectorAll('[data-act=st]').forEach((b) => b.addEventListener('click', async () => {
    try { await backend.setStatus(b.dataset.u, b.dataset.s); if (b.dataset.s === 'approved') { try { await backend.notify(b.dataset.u, 'تم قبول طلبك في منصة الأسطورة ✅ مرحبًا بك.'); } catch (e) { /* قواعد الإشعارات غير منشورة بعد */ } } await loadUsers(); toast('تم التحديث'); viewMain(); } catch (e) { toast(arErr(e), 'err'); }
  }));
}

function paneTop(pane) {
  const rows = A.topics.filter((t) => (A.fl === 'all' || t.level === A.fl) && (A.fs === 'all' || t.stream === A.fs));
  pane.innerHTML = `<div class="bar"><button class="btn pri" style="width:auto;margin:0" data-act="new">+ موضوع جديد</button><button class="btn" data-act="imp">استيراد ملف JSON</button><button class="btn" data-act="syncv">مزامنة قفل الحصريات</button><button class="btn" data-act="tosci">تحويل المواضيع الحالية إلى كل الشعب العلمية</button><input type="file" id="impf" accept=".json" hidden>
   <select id="fl" style="max-width:180px"><option value="all">كل المستويات</option>${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${A.fl === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
   <select id="fs2" style="max-width:200px"><option value="all">كل الشعب</option>${Object.entries(STREAMS).filter(([k]) => k !== 'all').map(([k, v]) => `<option value="${k}" ${A.fs === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
   <div class="list">${rows.length ? rows.map((t) => `<div class="item"><div class="grow"><b>${esc(t.title)}</b>
    <small><b class="gold">${LEVELS[t.level] || ''} · ${STREAMS[t.stream] || ''}${t.year ? ' · ' + esc(t.year) : ''}</b> · ${KINDS[t.kind] || ''}</small></div>
    <span class="st ${t.published ? 'approved' : 'pending'}">${t.published ? 'منشور' : 'مسودة'}</span>
    <button class="btn sm" data-act="edit" data-id="${t.id}">تعديل</button></div>`).join('') : '<div class="empty">لا مواضيع بعد. اضغط «موضوع جديد».</div>'}</div>`;
  pane.querySelector('#fl').addEventListener('change', (e) => { A.fl = e.target.value; viewMain(); });
  pane.querySelector('#fs2').addEventListener('change', (e) => { A.fs = e.target.value; viewMain(); });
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
        const ex = A.topics.find((x) => x.title === t.title && x.stream === st);
        const { streams, ...rest } = t; await backend.saveTopic({ ...(ex ? { id: ex.id } : {}), ...rest, stream: st }); n++;
      }
      await loadTopics(); toast('تم استيراد ' + n + ' موضوع'); viewMain();
    } catch (er) { toast(arErr(er), 'err'); }
  });
  pane.querySelector('[data-act=new]').addEventListener('click', () => {
    A.edit = { title: '', level: '3as', stream: 'sciences', kind: 'exclusive', access: 'free', year: '2027', term: 't1', order: 0, published: false, statement: '', solution: '', statementUrl: '', solutionUrl: '' };
    render();
  });
  pane.querySelectorAll('[data-act=edit]').forEach((b) => b.addEventListener('click', () => { A.edit = { ...A.topics.find((t) => t.id === b.dataset.id) }; render(); }));
}

function paneSvc(pane) {
  const T = { zoom: 'حصة زوم', books: 'نسخة من المؤلفات', plan: 'خطة عمل' };
  const rs = A.reqs || [];
  pane.innerHTML = `<div class="list">${rs.length ? rs.map((r) => `<div class="item"><div class="grow"><b>${esc(r.name)} · ${T[r.type] || r.type}</b><small>${esc(r.message)}</small><small dir="ltr" style="text-align:right">${esc(r.phone || '')} · ${esc(r.email || '')}</small></div>
    <span class="st ${r.status === 'done' ? 'approved' : 'pending'}">${r.status === 'done' ? 'تمت' : 'جديد'}</span>
    ${r.status === 'done' ? '' : `<button class="btn sm grn" data-id="${r.id}">تمّت المعالجة</button>`}</div>`).join('') : '<div class="empty">لا طلبات خدمات بعد.</div>'}</div>`;
  pane.querySelectorAll('button[data-id]').forEach((b) => b.addEventListener('click', async () => { await backend.setRequestStatus(b.dataset.id, 'done'); await loadReqs(); viewMain(); }));
}

function paneOv(pane) {
  const c = (s) => A.users.filter((u) => u.status === s).length;
  const byStream = Object.keys(STREAMS).filter((k) => !['all', 'sci', 'mt'].includes(k)).map((k) => [k, A.users.filter((u) => u.stream === k && u.status === 'approved').length, A.topics.filter((t) => t.published && fitsStream(t.stream, k)).length]).filter((r) => r[1] || r[2]);
  pane.innerHTML = `<div class="stats"><div class="stat"><b>${A.users.length}</b><span>كل المسجَّلين</span></div><div class="stat"><b style="color:var(--gold)">${c('pending')}</b><span>قيد المراجعة</span></div><div class="stat"><b style="color:var(--green)">${c('approved')}</b><span>مقبولون</span></div><div class="stat"><b>${A.topics.filter((t) => t.published).length}</b><span>موضوعًا منشورًا</span></div></div>
  <div class="list">${byStream.map(([k, u, t]) => `<div class="item"><div class="grow"><b>${STREAMS[k]}</b></div><span class="chip">${u} تلميذ مقبول</span><span class="chip">${t} موضوع متاح</span></div>`).join('') || '<div class="empty">لا بيانات بعد.</div>'}</div>`;
}

const quizToText = (qz) => (qz || []).map((q) => [q.q, ...q.o.map((o, i) => (i === q.a ? '*' : '') + o)].join('\n')).join('\n\n');
const textToQuiz = (s) => String(s || '').split(/\n\s*\n/).map((b) => b.split('\n').map((x) => x.trim()).filter(Boolean)).filter((l) => l.length >= 3).map((l) => {
  const o = l.slice(1), a = o.findIndex((x) => x.startsWith('*'));
  return { q: l[0], o: o.map((x) => x.replace(/^\*/, '').trim()), a: a < 0 ? 0 : a };
});

/* ---------- محرر الموضوع ---------- */
function viewEditor() {
  const t = A.edit;
  root.innerHTML = `${demoBar()}${header('<button class="btn sm" data-act="back">← رجوع</button>')}
  <main class="wrap"><h2 style="margin:24px 0 6px">${t.id ? 'تعديل الموضوع' : 'موضوع جديد'}</h2>
   <div class="editor"><form id="f" class="panel">
     <label>العنوان</label><input name="title" required value="${esc(t.title)}">
     <div class="row2"><div><label>المستوى</label><select name="level">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${t.level === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
     <div><label>الشعبة</label><select name="stream">${Object.entries(STREAMS).map(([k, v]) => `<option value="${k}" ${t.stream === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
     <div class="row2"><div><label>النوع</label><select name="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${t.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
     <div><label>الفصل</label><select name="term">${Object.entries(TERMS).map(([k, v]) => `<option value="${k}" ${(t.term || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
     <div class="row2"><div><label>السنة</label><input name="year" value="${esc(t.year || '')}"></div>
     <div><label>الترتيب (الأكبر يظهر أولًا)</label><input name="order" type="number" value="${t.order || 0}"></div></div>
     <label>نص الموضوع</label><textarea name="statement" id="st">${esc(t.statement || '')}</textarea>
     <p class="help">الرياضيات بين <code>$ $</code> داخل السطر و <code>$$ $$</code> في سطر مستقل. العناوين <code># عنوان</code>، القوائم <code>- نقطة</code> أو <code>1. نقطة</code>، الخط الغليظ <code>**نص**</code>.</p>
     <label>الحل المفصّل</label><textarea name="solution" id="so">${esc(t.solution || '')}</textarea>
     <label>أسئلة الاستعداد قبل إظهار الحل (اختياري، ويُفضَّل 5)</label><textarea name="quiz" id="qz" style="min-height:180px">${esc(quizToText(t.quiz))}</textarea>
     <p class="help">كل سؤال في كتلة: السطر الأول السؤال، ثم الخيارات كلٌّ في سطر، وضع <code>*</code> قبل الخيار الصحيح. افصل بين الأسئلة بسطر فارغ.</p>
     <div class="row2"><div><label>رابط ملف الموضوع PDF (اختياري)</label><input name="statementUrl" dir="ltr" value="${esc(t.statementUrl || '')}"></div>
     <div><label>رابط ملف الحل PDF (اختياري)</label><input name="solutionUrl" dir="ltr" value="${esc(t.solutionUrl || '')}"></div></div>
     <label>الوصول</label><select name="access"><option value="free" ${(t.access || 'free') === 'free' ? 'selected' : ''}>مجاني (لكل تلميذ مقبول)</option><option value="course" ${t.access === 'course' ? 'selected' : ''}>🔒 حصري لدورة (تفتحها أنت للتلميذ)</option><option value="vip" ${t.access === 'vip' ? 'selected' : ''}>🔐 حصريات الأسطورة (كلمة سر)</option></select>
     <label>الدورة (إن كان الوصول «حصري لدورة»)</label><select name="course">${Object.entries(COURSES).map(([k, v]) => `<option value="${k}" ${(t.course || 'functions') === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
     <label style="display:flex;gap:10px;align-items:center;margin-top:18px;color:var(--text)"><input type="checkbox" name="published" ${t.published ? 'checked' : ''}> منشور (يراه التلاميذ المقبولون)</label>
     <button class="btn pri">حفظ</button>
     ${t.id ? '<button type="button" class="btn red" style="width:100%;margin-top:10px" data-act="del">حذف الموضوع</button>' : ''}
   </form>
   <div class="sticky"><div class="vtabs"><button type="button" class="btn on" data-act="pv" data-w="st">معاينة النص</button><button type="button" class="btn" data-act="pv" data-w="so">معاينة الحل</button></div>
     <article class="doc pv" id="pv"></article></div></div></main>`;
  const f = root.querySelector('#f'), pv = root.querySelector('#pv');
  let which = 'st';
  const draw = () => { pv.innerHTML = renderRich((which === 'st' ? f.statement : f.solution).value) || '<p class="help">اكتب شيئًا لتراه هنا.</p>'; typeset(pv); };
  draw();
  let tm; f.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 250); });
  bind({
    back: () => { A.edit = null; render(); },
    pv: (el) => { which = el.dataset.w; root.querySelectorAll('[data-act=pv]').forEach((b) => b.classList.toggle('on', b === el)); draw(); },
    del: async () => { if (!confirm('حذف هذا الموضوع نهائيًا؟')) return; try { await backend.deleteTopic(t.id); A.edit = null; await loadTopics(); toast('حُذف الموضوع'); render(); } catch (e) { toast(arErr(e), 'err'); } }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const topic = { ...(t.id ? { id: t.id } : {}), title: d.title.trim(), level: d.level, stream: d.stream, kind: d.kind, access: d.access || 'free', ...(d.access === 'course' ? { course: d.course || 'functions' } : {}), term: d.term, year: d.year.trim(), order: Number(d.order) || 0,
      statement: d.statement, solution: d.solution, quiz: textToQuiz(d.quiz), statementUrl: d.statementUrl.trim(), solutionUrl: d.solutionUrl.trim(), published: !!d.published };
    if (!topic.title) return toast('اكتب عنوان الموضوع', 'err');
    try { await backend.saveTopic(topic); A.edit = null; await loadTopics(); toast('تم الحفظ'); render(); } catch (er) { toast(arErr(er), 'err'); }
  });
}

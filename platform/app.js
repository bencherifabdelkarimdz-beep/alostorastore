import { backend, STREAMS, LEVELS, KINDS, TERMS, streamsForLevel, renderRich, typeset, esc, toast, arErr, fmtDate } from './core.js';

const root = document.getElementById('app');
const S = { user: null, profile: null, topics: null, kind: 'all', q: '', tab: 'in', ready: false, vtab: 'st', shown: {}, busy: false, err: '', loadingTopics: false };
const demo = backend.mode === 'demo';

const doneKey = () => 'alostora_done_' + (S.user ? S.user.uid : '');
const getDone = () => { try { return new Set(JSON.parse(localStorage.getItem(doneKey()) || '[]')); } catch (e) { return new Set(); } };
const setDone = (set) => localStorage.setItem(doneKey(), JSON.stringify([...set]));

const header = (right) => `<header class="top"><div class="wrap">
  <a class="brand" href="#/"><img class="logo-badge" src="../logo-v.jpg" alt="الأسطورة" height="46"><span><b>منصة الأسطورة</b><small>الأستاذ بن شريف عبد الكريم</small></span></a>
  <span class="sp"></span>${right || ''}</div></header>`;
const demoBar = () => (demo ? '<div class="demo">وضع تجريبي: البيانات وهمية ومحفوظة في متصفحك فقط</div>' : '');
const footer = () => '<div class="foot"><span class="motto">الأسطورة مر من هنا، أفسحوا الطريق</span>© 2026 الأستاذ بن شريف عبد الكريم · <a href="../">متجر الأسطورة</a></div>';
const logoutBtn = '<button class="btn sm" data-act="logout">خروج</button>';

backend.onAuth(async (u) => {
  S.user = u; S.profile = null; S.topics = null;
  if (u) { try { S.profile = await backend.getProfile(u.uid); } catch (e) { S.profile = null; } }
  S.ready = true; render();
});
window.addEventListener('hashchange', render);

async function render() {
  if (!S.ready) return;
  const h = location.hash || '#/';
  if (!S.user) return viewAuth();
  if (!S.profile) return viewComplete();
  if (S.profile.status === 'pending') return viewState('⏳', 'طلبك قيد المراجعة', 'سجّلتَ بنجاح يا ' + esc(S.profile.name) + '. سيراجع الأستاذ طلبك ويقبله قريبًا، وبعدها تفتح لك مواضيع شعبتك. أعد زيارة هذه الصفحة لاحقًا.');
  if (S.profile.status === 'blocked') return viewState('🚫', 'لم يُقبل طلبك', 'تواصل مع الأستاذ إن كنتَ ترى أنّ في الأمر خطأ.');
  if (!S.topics && !S.loadingTopics) {
    S.loadingTopics = true;
    viewDash();
    try { S.topics = await backend.listTopicsForStudent(S.profile); } catch (e) { S.topics = []; toast(arErr(e), 'err'); }
    S.loadingTopics = false;
  }
  const m = h.match(/^#\/topic\/(.+)$/);
  if (m && S.topics) return viewTopic(decodeURIComponent(m[1]));
  viewDash();
}

function bind(sel, ev, fn) { root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn)); }
function acts(map) {
  root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', (e) => { const f = map[el.dataset.act]; if (f) f(el, e); }));
}
const doLogout = () => { S.topics = null; location.hash = '#/'; backend.signOut(); };

/* ---------- الدخول والتسجيل ---------- */
function viewAuth() {
  const up = S.tab === 'up';
  const lvl = document.getElementById('lvl') ? document.getElementById('lvl').value : '3as';
  root.innerHTML = `${demoBar()}${header('<a class="btn sm" href="../">المتجر</a>')}
  <main class="wrap auth">
   <section class="hero">
     <img class="logo-badge" src="../logo-v.jpg" alt="الأسطورة" height="120"><div class="motto">أبسط مما ترى، وأعمق مما تظن</div><div class="slogan">الأسطورة مر من هنا · أفسحوا الطريق</div>
     <h1>مواضيع <span>حصرية</span> بحلولها المفصّلة، لشعبتك أنت</h1>
     <p>منصة خاصة بتلاميذ الأستاذ بن شريف عبد الكريم: تسجّل مرة واحدة، فتجد مواضيع مستواك وشعبتك مع الحل الكامل لكل تمرين.</p>
     <div class="feat">
       <div><i>🎯</i><span><b>على قدر شعبتك</b><span>علوم تجريبية، رياضيات، تقني رياضي، تسيير واقتصاد، آداب وفلسفة.</span></span></div>
       <div><i>🧠</i><span><b>حاول أولًا ثم افتح الحل</b><span>الحل المفصّل مخفي حتى تقرّر أنت إظهاره، وتتابع ما أنجزته.</span></span></div>
       <div><i>🔒</i><span><b>للمسجَّلين فقط</b><span>تُفتح المواضيع بعد أن يقبل الأستاذ طلب تسجيلك.</span></span></div>
     </div>
   </section>
   <section class="panel">
     ${demo ? `<div class="note">وضع تجريبي. جرّب بحساب جاهز:<br><button class="btn sm" data-act="fill" data-e="tilmidh@demo.dz">تلميذ مقبول</button><button class="btn sm" data-act="fill" data-e="jadid@demo.dz">تلميذ قيد المراجعة</button><button class="btn sm" data-act="reset">إعادة التجربة</button><br><small>كلمة السر لكل الحسابات: demo123</small></div>` : ''}
     <div class="tabs"><button class="${up ? '' : 'on'}" data-act="tab" data-t="in">دخول</button><button class="${up ? 'on' : ''}" data-act="tab" data-t="up">تسجيل جديد</button></div>
     <form id="f" autocomplete="on" novalidate>
       ${up ? `<label>الاسم واللقب</label><input name="name" required autocomplete="name">` : ''}
       <label>البريد الإلكتروني</label><input name="email" type="email" required dir="ltr" autocomplete="email" style="text-align:right">
       <label>كلمة السر</label><input name="password" type="password" required minlength="6" dir="ltr" autocomplete="${up ? 'new-password' : 'current-password'}" style="text-align:right">
       ${up ? `<div class="row2"><div><label>المستوى</label><select name="level" id="lvl">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === lvl ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
       <div><label>الشعبة</label><select name="stream" id="str">${streamsForLevel(lvl).map((k) => `<option value="${k}">${STREAMS[k]}</option>`).join('')}</select></div></div>
       <label>رقم الهاتف (اختياري)</label><input name="phone" type="tel" dir="ltr" autocomplete="tel" style="text-align:right">` : ''}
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
    refresh: async () => { S.profile = await backend.getProfile(S.user.uid); render(); }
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

/* ---------- لوحة التلميذ ---------- */
function viewDash() {
  const p = S.profile, done = getDone();
  const all = S.topics || [];
  const q = S.q.trim().toLowerCase();
  const list = all.filter((t) => (S.kind === 'all' || t.kind === S.kind) && (!q || (t.title + ' ' + (t.year || '')).toLowerCase().includes(q)));
  const pct = all.length ? Math.round((all.filter((t) => done.has(t.id)).length / all.length) * 100) : 0;
  const kinds = ['all', ...Object.keys(KINDS)];
  root.innerHTML = `${demoBar()}${header(`<span class="chip">${esc(p.name)}</span>${logoutBtn}`)}
  <main class="wrap">
   <section class="greet">
     <div class="ring" style="--p:${pct}"><span>${pct}%</span></div>
     <div><h2>أهلًا ${esc(p.name.split(' ')[0])} 👋</h2>
       <p><span class="chip">${LEVELS[p.level] || ''}</span> <span class="chip">${STREAMS[p.stream] || ''}</span></p>
       <p>${S.topics ? `أنجزتَ ${all.filter((t) => done.has(t.id)).length} من ${all.length} موضوعًا` : 'جارٍ تحميل مواضيعك…'}</p></div>
   </section>
   <div class="bar"><input id="q" type="search" placeholder="ابحث في المواضيع…" value="${esc(S.q)}">
     <div class="kinds">${kinds.map((k) => `<button class="${S.kind === k ? 'on' : ''}" data-act="kind" data-k="${k}">${k === 'all' ? 'الكل' : KINDS[k]}</button>`).join('')}</div></div>
   <div class="grid" id="grid">${
     !S.topics ? '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'
     : list.length ? list.map((t) => `<a class="card" href="#/topic/${encodeURIComponent(t.id)}">
        ${done.has(t.id) ? '<span class="done">✓</span>' : ''}
        <span class="tag ${t.kind}">${KINDS[t.kind] || ''}</span>
        <h3>${esc(t.title)}</h3>
        <div class="meta">${[t.year, TERMS[t.term || '']].filter((x) => x && x !== 'غير محدد').join(' · ')}</div></a>`).join('')
     : `<div class="empty" style="grid-column:1/-1">${all.length ? 'لا نتائج مطابقة.' : 'لم تُضف مواضيع لشعبتك بعد، سيعلمك الأستاذ عند نشرها.'}</div>`
   }</div>
  </main>${footer()}`;
  acts({ logout: doLogout, kind: (el) => { S.kind = el.dataset.k; viewDash(); } });
  const qi = root.querySelector('#q');
  qi.addEventListener('input', () => { S.q = qi.value; const pos = qi.selectionStart; viewDash(); const n = root.querySelector('#q'); n.focus(); n.setSelectionRange(pos, pos); });
}

/* ---------- عارض الموضوع ---------- */
function viewTopic(id) {
  const all = S.topics, i = all.findIndex((t) => t.id === id);
  if (i < 0) { location.hash = '#/'; return; }
  if (S.curTopic !== id) { S.curTopic = id; S.vtab = 'st'; }
  const t = all[i], done = getDone();
  const showSol = S.vtab === 'sol';
  const unlocked = !!S.shown[id];
  const prev = all[i - 1], next = all[i + 1];
  root.innerHTML = `${demoBar()}${header(`<span class="chip">${esc(S.profile.name)}</span>${logoutBtn}`)}
  <main class="wrap">
   <div class="vh"><a class="btn sm noprint" href="#/">← كل المواضيع</a>
     <div style="margin-top:14px"><span class="tag ${t.kind}">${KINDS[t.kind] || ''}</span> <span class="meta chip">${[t.year, TERMS[t.term || '']].filter((x) => x && x !== 'غير محدد').join(' · ') || LEVELS[t.level]}</span></div>
     <h1>${esc(t.title)}</h1></div>
   <div class="vtabs"><button class="btn ${showSol ? '' : 'on'}" data-act="tab" data-t="st">نص الموضوع</button>
     <button class="btn ${showSol ? 'on' : ''}" data-act="tab" data-t="sol">الحل المفصّل ${unlocked ? '' : '🔒'}</button>
     <span class="sp"></span>
     <button class="btn" data-act="done">${done.has(id) ? '✓ تمّت مراجعته' : 'علّمه كمُنجَز'}</button>
     <button class="btn" data-act="print">طباعة</button></div>
   ${showSol && !unlocked
     ? `<div class="doc lock"><div style="font-size:3rem">🤔</div><h3 style="color:var(--gold)">هل حاولتَ حلّ الموضوع بنفسك؟</h3><p>الحل المفصّل يفيدك أكثر بعد أن تجرّب. عندما تكون جاهزًا اضغط على الزر.</p><button class="btn pri" style="width:auto" data-act="reveal">أظهر الحل المفصّل</button></div>`
     : `<article class="doc" id="doc">${renderRich(showSol ? t.solution : t.statement) || '<p class="meta">لا يوجد محتوى نصي هنا.</p>'}
        ${(showSol ? t.solutionUrl : t.statementUrl) ? `<p><a class="btn" target="_blank" rel="noopener" href="${esc(showSol ? t.solutionUrl : t.statementUrl)}">فتح الملف المرفق (PDF)</a></p>` : ''}</article>`}
   <div class="nav2 noprint">${next ? `<a class="btn" href="#/topic/${encodeURIComponent(next.id)}">← ${esc(next.title.slice(0, 30))}</a>` : '<span></span>'}${prev ? `<a class="btn" href="#/topic/${encodeURIComponent(prev.id)}">${esc(prev.title.slice(0, 30))} →</a>` : '<span></span>'}</div>
  </main>${footer()}`;
  typeset(root.querySelector('#doc'));
  window.scrollTo(0, 0);
  acts({
    logout: doLogout,
    tab: (el) => { S.vtab = el.dataset.t; viewTopic(id); },
    reveal: () => { S.shown[id] = true; viewTopic(id); },
    print: () => window.print(),
    done: () => { const d = getDone(); d.has(id) ? d.delete(id) : d.add(id); setDone(d); viewTopic(id); }
  });
}

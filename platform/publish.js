// نشر موضوع جاهز بفتح رابط واحد: publish.html?t=<المعرّف>#<المفتاح>
// الموضوع مشفّر في inbox/<المعرّف>.enc (المستودع عام)، والمفتاح في الرابط فقط بعد # فلا يصل إلى الخادم.
// الكتابة في Firestore تتم بحساب المشرف المسجَّل في هذا المتصفح، كما في لوحة المشرف.
import { backend, STREAMS, LEVELS, esc, arErr, announce, fitsStream } from './core.js?v=publish17';
import './push-send.js';

const root = document.getElementById('app');
const id = new URLSearchParams(location.search).get('t') || '';
const key = location.hash.slice(1);
const LOCK = { free: 'مفتوح لكل التلاميذ المقبولين', course: 'لأصحاب الدورة فقط', vip: 'مقفل، تفتحه لمن تختار' };
const opens = (t) => t.access === 'vip' && !t.ask; // حصري يفتحه الأستاذ لمن يختار؛ أما الذي بطلب فيُفعَّل لمن طلبه
let topics = null, uid = null, busy = false;

const page = (icon, title, body) => {
  root.innerHTML = `<header class="top"><div class="wrap"><a class="brand" href="./admin.html"><img class="logo-badge" src="logo-h.png" alt="" height="46"><span><b>نشر موضوع</b><small>منصة الأسطورة</small></span></a></div></header>
  <main class="wrap"><div class="state" style="margin-top:6vh"><div class="big">${icon}</div><h2>${title}</h2>${body}</div></main>`;
};
const names = (ts) => ts.map((t) => `<p><b style="color:var(--gold)">${esc(t.title)}</b><br><small>${esc(LEVELS[t.level] || t.level)} · ${esc(STREAMS[t.stream] || t.stream)} · ${t.ask ? 'بطلب من التلميذ وتفعيل منك' : LOCK[t.access] || ''}</small></p>`).join('');
const links = '<p><a class="btn" href="./admin.html">لوحة المشرف</a> <a class="btn" href="./">صفحة التلاميذ</a></p>';
const on = (sel, fn) => root.querySelector(sel).addEventListener('click', fn);
const fail = (e) => page('⚠️', 'لم يتم النشر', `<div class="err">${esc(arErr(e))}</div><p><button class="btn pri" id="re">أعد المحاولة</button></p>`) || on('#re', () => location.reload());

async function load() {
  if (!/^[\w-]+$/.test(id) || !key) throw new Error('الرابط ناقص. افتحه كاملًا كما أُرسل إليك.');
  const r = await fetch(`inbox/${id}.enc?${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('لم يُعثر على الموضوع. إن أُرسل الرابط الآن فانتظر دقيقة ثم أعد المحاولة.');
  const buf = new Uint8Array(await r.arrayBuffer());
  try {
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, k, buf.slice(12))));
  } catch (e) { throw new Error('الرابط غير صحيح أو ناقص. افتحه كاملًا كما أُرسل إليك.'); }
}

async function run() {
  page('⏳', 'جارٍ النشر', '<p>لا تغلق الصفحة.</p>');
  topics = topics || await load();
  const all = await backend.listAllTopics();
  const old = topics.flatMap((t) => all.filter((x) => !x.hwOf && x.title === t.title && x.level === t.level));
  if (old.length) return exists(old);
  // «كل الشعب العلمية» و«رياضيات وتقني رياضي» لا تظهر للتلاميذ إلا بعد نشر قواعد Firestore الجديدة:
  // إن لم تُستعمل في أي موضوع بعد، ننشر نسخة لكل شعبة كي لا يختفي الموضوع
  const sci = all.some((x) => x.stream === 'sci' || x.stream === 'mt'), SPLIT = { sci: ['sciences', 'maths', 'tech'], mt: ['maths', 'tech'] };
  const ids = [];
  try {
    for (const t of topics) {
      const { streams, ...rest } = t;
      for (const st of streams.flatMap((s) => (SPLIT[s] && !sci ? SPLIT[s] : [s]))) ids.push(await backend.saveTopic({ ...rest, stream: st }));
    }
  } catch (e) { // لا نترك الموضوع منشورا لبعض الشعب فقط
    for (const i of ids) { try { await backend.deleteTopic(i); } catch (er) { /* يبقى */ } }
    throw e;
  }
  let n = 0;
  try { // النشر تم: إشعار بالمواضيع التي لا تنتظر اختيار الأستاذ. الحصري يبقى مقفلا ومعه زر الاختيار
    const us = await backend.listUsers(), seen = new Set();
    for (const t of (await backend.listAllTopics()).filter((x) => ids.includes(x.id) && !opens(x))) { await announce(t, us); us.forEach((u) => { if (u.status === 'approved' && u.level === t.level && fitsStream(t.stream, u.stream)) seen.add(u.uid); }); }
    n = seen.size;
  } catch (e) { return done(ids, 'نُشر الموضوع، ولم يكتمل إرسال الإشعار'); }
  await done(ids, 'نُشر الموضوع في المنصة', n);
}

// الموضوع منشور من قبل: لا نكتب فوق تعديلاتك إلا بطلبك
function exists(old) {
  page('📌', 'هذا الموضوع موجود في المنصة', `${names(old)}<p>لم يتغير شيء. إن كان الرابط لنسخة مصححة فاضغط «حدّث المحتوى»؛ يتغير النص والحل والأسئلة فقط، ويبقى القفل والترتيب كما ضبطتهما.</p>
  <p><button class="btn pri" id="up">حدّث المحتوى</button></p>${openBtn(old)}${sendBtn(old)}${links}`);
  on('#up', guard(async () => {
    page('⏳', 'جارٍ التحديث', '');
    for (const o of old) {
      const { statement, solution, quiz } = topics.find((t) => t.title === o.title && t.level === o.level);
      await backend.saveTopic({ id: o.id, statement, solution, quiz });
    }
    await done(old.map((o) => o.id), 'تم تحديث الموضوع');
  }));
  bindOpen(old);
}

async function done(ids, msg, n) {
  const saved = (await backend.listAllTopics()).filter((t) => ids.includes(t.id));
  if (saved.length !== ids.length) throw new Error('لم يظهر الموضوع بعد الحفظ. تحقق من لوحة المشرف.');
  const vip = saved.filter(opens), ask = saved.some((t) => t.ask);
  page('✅', msg, `${names(saved)}${n !== undefined && ask ? `<p>${n ? `وصل إشعاره إلى ${n} من تلاميذك المقبولين. ` : ''}الموضوع مقفل: يطلبه التلميذ من صفحته، فتجد طلبه في لوحة المشرف وتفعّله له.</p>` : n ? `<p>وصل إشعاره إلى ${n} من تلاميذك المقبولين.</p>` : ''}${n !== undefined && vip.length ? '<p>الموضوع مقفل على الجميع حتى تختار لمن تفتحه.</p>' : ''}${openBtn(vip)}${sendBtn(saved)}${links}`);
  bindOpen(saved);
}

const sendBtn = (ts) => `<p><a class="btn" href="./admin.html#send=${ts.map((t) => t.id).join(',')}">📬 أرسله كواجب منزلي مع رسالة</a></p>`;
// زر لكل عنوان: نسخ الشعب تُفتح معا من نافذة «لمن أفتحه» في لوحة المشرف
const openBtn = (ts) => {
  const L = ts.filter(opens).filter((t, i, a) => a.findIndex((x) => x.title === t.title) === i);
  return L.length ? L.map((t) => `<p><a class="btn pri" href="./admin.html#who=${t.id}">🔑 ${L.length > 1 ? 'لمن تفتح: ' + esc(t.title) : 'اختر لمن تفتحه'}</a></p>`).join('') + '<p><button class="btn" id="op">افتحه لكل التلاميذ المقبولين</button></p>' : '';
};
function bindOpen(list) {
  if (!root.querySelector('#op')) return;
  on('#op', guard(async () => {
    const ids = list.filter(opens).map((t) => t.id);
    const us = (await backend.listUsers()).filter((u) => u.status === 'approved');
    if (!confirm(`سيُفتح هذا الموضوع وحده لـ ${us.length} تلميذًا مقبولًا. متابعة؟`)) return;
    page('⏳', 'جارٍ الفتح', '');
    for (const u of us) { await backend.setVipTopics(u.uid, ids); await backend.notify(u.uid, 'فتح لك الأستاذ موضوعًا جديدًا 🎉 تجده في «حصرياتي».').catch(() => {}); }
    page('🔓', `فُتح الموضوع لـ ${us.length} تلميذًا`, `${links}`);
  }));
}

function guard(fn) { return async () => { if (busy) return; busy = true; try { await fn(); } catch (e) { fail(e); } busy = false; }; }

function login(err) {
  page('🛡️', 'دخول المشرف', `<p>سجّل الدخول مرة واحدة بحساب المشرف، وسيُنشر الموضوع مباشرة.</p><form id="f" class="panel" style="text-align:right">
  <label>البريد الإلكتروني</label><input name="email" type="email" required dir="ltr" autocomplete="username">
  <label>كلمة السر</label><input name="password" type="password" required dir="ltr" autocomplete="current-password">
  ${err ? `<div class="err">${esc(err)}</div>` : ''}<button class="btn pri">ادخل وانشر</button></form>`);
  root.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = new FormData(e.target);
    try { await backend.signIn(f.get('email').trim(), f.get('password')); } catch (er) { login(arErr(er)); }
  });
}

backend.onAuth(async (u) => {
  if (!u) { uid = null; return login(); }
  if (u.uid === uid) return; // لا نعيد النشر عند تجديد الجلسة
  uid = u.uid;
  if (!(await backend.isAdmin(u.uid))) {
    page('⛔', 'هذا الحساب ليس حساب المشرف', '<p>اخرج منه ثم ادخل بحساب المشرف.</p><p><button class="btn pri" id="out">خروج</button></p>');
    return on('#out', () => backend.signOut());
  }
  guard(run)();
});

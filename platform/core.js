// الطبقة المشتركة بين صفحة التلميذ وصفحة المشرف: الثوابت، عرض النصوص والرياضيات، وخلفية البيانات.
import { CONFIG } from './firebase-config.js';
import { CLS, clsCourse, isClsCourse, packDob, unpackDob } from './marks.js';
import { packDev, unpackDev, isDevReq } from './device.js';
export { UNIT_NAMES, UNIT_ORDER } from './curriculum.js';

export const DEMO = !CONFIG || !CONFIG.apiKey;

export const STREAMS = {
  sciences: 'علوم تجريبية',
  maths: 'رياضيات',
  tech: 'تقني رياضي',
  gestion: 'تسيير واقتصاد',
  lettres: 'آداب وفلسفة',
  st1: 'جذع مشترك علوم وتكنولوجيا',
  lt1: 'جذع مشترك آداب',
  sci: 'كل الشعب العلمية',
  mt: 'رياضيات وتقني رياضي فقط',
  all: 'كل الشعب'
};
// هل موضوع بشعبة ts يظهر لتلميذ شعبته ps؟ (sci = علوم تجريبية + رياضيات + تقني رياضي، mt = رياضيات + تقني رياضي فقط)
export const fitsStream = (ts, ps) => ts === ps || ts === 'all' || (ts === 'sci' && ['sciences', 'maths', 'tech'].includes(ps)) || (ts === 'mt' && ['maths', 'tech'].includes(ps));
export const streamsFor = (ps) => [ps, 'all', ...(['sciences', 'maths', 'tech'].includes(ps) ? ['sci'] : []), ...(['maths', 'tech'].includes(ps) ? ['mt'] : [])];
export const LEVELS = {
  univ: 'جامعي',
  '3as': 'الثالثة ثانوي', '2as': 'الثانية ثانوي', '1as': 'الأولى ثانوي',
  '4am': 'الرابعة متوسط', '3am': 'الثالثة متوسط', '2am': 'الثانية متوسط', '1am': 'الأولى متوسط'
};
export const KINDS = {
  lesson: 'درس',
  exclusive: 'موضوع حصري',
  bac: 'بكالوريا',
  test: 'اختبار',
  devoir: 'فرض',
  serie: 'سلسلة تمارين',
  summary: 'ملخص',
  revision: 'موضوع مراجعة',
  func: 'دالة شاملة'
};
export const TERMS = { '': 'غير محدد', t1: 'الفصل الأول', t2: 'الفصل الثاني', t3: 'الفصل الثالث' };
export const STATUS = { pending: 'قيد المراجعة', approved: 'مقبول', blocked: 'مرفوض' };
export const LINKS = {
  fb: 'https://facebook.com/alostoramathdz',
  tg: 'https://t.me/alostoramathdz',
  ig: 'https://instagram.com/alostoramathdz',
  tt: 'https://tiktok.com/@alostoramath',
  store: '../'
};
// أضف هنا أي دورة جديدة: المفتاح بالإنجليزية بلا مسافات، والقيمة اسمها. تظهر تلقائيًّا في لوحة المشرف وفي نموذج المواضيع
export const COURSES = { functions: 'دورة الدوال الحصرية', parametric: 'دورة الدوال الوسيطية', sequences: 'دورة المتتاليات', complex: 'دورة الأعداد المركبة', probability: 'دورة الاحتمالات' };
export const VIP_EMAIL = 'vip@alostora.dz';
// تسميات طلبات لا تظهر كبطاقات في صفحة الخدمات
// موضوع بطلب (ask): لا يفتحه القبول ولا «فتح كل المواضيع»، بل يطلبه التلميذ من صفحته ويفعّله الأستاذ له وحده. النوع ask:<معرّف الموضوع>
export const ASK = 'ask:';
export const isAskReq = (r) => String(r.type || '').startsWith(ASK);
export const REQ_LABEL = (t) => (isAskReq({ type: t }) ? 'تفعيل موضوع' : String(t || '').startsWith(CLS) ? 'الانضمام إلى قسم الأستاذ بالثانوية' : isDevReq({ type: t }) ? 'الدخول من جهاز جديد' : '') || REQ_TYPES[t] || { vip: 'فتح المواضيع الحصرية' }[t] || t;
// حل واجب منزلي: يُحفظ في requests بنوع hw:<معرّف الواجب>، فلا يحتاج إلى تغيير قواعد Firestore
export const HW = 'hw:';
export const isHwReq = (r) => String(r.type || '').startsWith(HW);
// طلب الحل المفصل بعد تسليم الواجب: hw:<معرّف الواجب>:sol ، فيصل مع الحلول ولا يظهر مع طلبات الخدمات
export const solAsk = (id) => HW + id + ':sol';
export const isSolAsk = (r) => /^hw:.+:sol$/.test(r.type || '');
// الحل وثيقة وحده، تُفتح لمن وافق له الأستاذ (vipTopics)، فلا يصل إلى جهاز من لم يسلّم. معرّفها من معرّف نسخة الواجب
export const solId = (id) => 'sol_' + id;
const withSol = (L) => { const S = L.filter((t) => t.solOf); return S.length ? L.filter((t) => !t.solOf).map((t) => { const s = S.find((x) => x.solOf === t.id); return s ? { ...t, solution: s.solution || '', solutionUrl: s.solutionUrl || '', solOpen: true } : t; }) : L; };
export const REQ_TYPES = { course: 'فتح دورة الدوال الحصرية', zoom: 'حصة خاصة عن بُعد (Zoom)', books: 'نسخة من مؤلفات الأستاذ', plan: 'خطة عمل ودراسة لوحدة من المنهج' };
export const streamsForLevel = (l) => {
  if (l === 'univ') return ['all'];           // جامعي: عام
  if (l && l.endsWith('am')) return ['all'];  // متوسط: لا شعب، عام لكل التلاميذ
  if (l === '1as') return ['st1', 'lt1'];     // جذوع مشتركة
  return ['sciences', 'maths', 'tech', 'gestion', 'lettres']; // 2as / 3as
};

/* ---------- الاشتراك: تجربة مجانية ثم اشتراك فصلي ---------- */
export const TRIAL_DAYS = 30;        // فترة تجريبية مجانية
export const TERM_DAYS = 120;        // فصل دراسي ≈ 4 أشهر
export const SUB_PRICE = '2000 دج';  // ثمن الفصل
// حالة اشتراك التلميذ من ملفه (trialStart و subUntil بالميلي ثانية)
export const subInfo = (p, now = Date.now()) => {
  if (!p) return { active: false, trial: false, paid: false, expired: false, until: 0, trialEnd: 0, daysLeft: 0 };
  const trialEnd = (p.trialStart || p.createdAt || now) + TRIAL_DAYS * 86400e3;
  const until = p.subUntil || 0;
  const paid = now < until;
  const trial = !paid && now < trialEnd;
  const active = paid || trial;
  const daysLeft = Math.max(0, Math.ceil(((paid ? until : trialEnd) - now) / 86400e3));
  return { active, paid, trial, expired: !active, until, trialEnd, daysLeft };
};
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const randCode = () => 'ALO-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function fmtDate(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleDateString('ar-DZ-u-nu-latn', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (e) {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/* ---------- عرض النص مع الرياضيات ---------- */
export function renderRich(src) {
  const maths = [];
  let t = String(src ?? '').replace(/\r/g, '');
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (m) => { maths.push(m); return '@@M' + (maths.length - 1) + '@@'; });
  t = t.replace(/\$([^$\n]+?)\$/g, (m) => { maths.push(m); return '@@M' + (maths.length - 1) + '@@'; });
  t = esc(t);
  const inline = (s) =>
    s
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)/g, '<img alt="$1" src="$2" loading="lazy">')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const out = [];
  let list = null;
  let para = [];
  const lineCls = (l) => (/^\*\*\d+\)\*\*/.test(l) ? 'ln q1' : /^\s*(?:[أبجدهـو]|[a-z])\s*[–-]\s/.test(l) ? 'ln q2' : 'ln');
  const flushP = () => { if (para.length) { out.push('<div class="pl">' + para.map((l) => '<div class="' + lineCls(l) + '">' + inline(l) + '</div>').join('') + '</div>'); para = []; } };
  const flushL = () => {
    if (list) { out.push('<' + list.t + '>' + list.items.map((i) => '<li>' + inline(i) + '</li>').join('') + '</' + list.t + '>'); list = null; }
  };
  for (const raw of t.split('\n')) {
    const l = raw.trimEnd();
    let m;
    if (!l.trim()) { flushP(); flushL(); continue; }
    if ((m = l.match(/^(#{1,3})\s+(.*)$/))) { flushP(); flushL(); const n = m[1].length + 2; out.push('<h' + n + '>' + inline(m[2]) + '</h' + n + '>'); }
    else if ((m = l.match(/^\s*[-*]\s+(.*)$/))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); }
    else if ((m = l.match(/^&gt;\s?(.*)$/))) { flushP(); flushL(); out.push('<blockquote>' + inline(m[1]) + '</blockquote>'); }
    else if ((m = l.match(/^\[\[book:([\w-]+):([\w-]+):(\d+)\]\]$/))) { flushP(); flushL(); out.push(`<div class="book" data-b="${m[1]}" data-k="${m[2]}" data-n="${m[3]}"><p class="meta">📖 كتاب من ${m[3]} صفحة، يظهر بصفحاته كاملة في صفحة التلميذ.</p></div>`); }
    else if (l.trim() === '---') { flushP(); flushL(); out.push('<hr>'); }
    else { flushL(); para.push(l); }
  }
  flushP(); flushL();
  return out.join('\n').replace(/@@M(\d+)@@/g, (m, i) => esc(fixBrackets(maths[+i])));
}

/* في الصفحات العربية (RTL) تنعكس الأقواس المربعة المفردة ] [ داخل الصيغ؛ نستبدلها بأقواس معرّفة الحجم فلا تنعكس */
function fixBrackets(m) {
  if (/\\(left|right|sqrt\s*\[|big|Big)|\\\\\s*\[/.test(m)) return m;
  return m.replace(/\]/g, '\\bigr]').replace(/\[/g, '\\bigl[');
}

export function typeset(el) {
  if (window.renderMathInElement && el) {
    window.renderMathInElement(el, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
      throwOnError: false
    });
  }
}

export function toast(msg, kind) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const d = document.createElement('div');
  d.className = 'toast ' + (kind || '');
  d.textContent = msg;
  box.appendChild(d);
  const life = kind === 'ok' ? 5200 : 3200;
  setTimeout(() => d.classList.add('out'), life);
  setTimeout(() => d.remove(), life + 500);
}

const AUTH_ERRORS = {
  'auth/email-already-in-use': 'هذا البريد مسجَّل من قبل، جرّب الدخول بدل التسجيل.',
  'auth/invalid-credential': 'البريد أو كلمة السر غير صحيحة.',
  'auth/wrong-password': 'البريد أو كلمة السر غير صحيحة.',
  'auth/user-not-found': 'البريد أو كلمة السر غير صحيحة.',
  'auth/weak-password': 'كلمة السر ضعيفة: اكتب 6 أحرف على الأقل.',
  'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.',
  'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلًا ثم أعد المحاولة.',
  'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت.',
  'unavailable': 'لا يوجد اتصال بالإنترنت.',
  'permission-denied': 'ليست لديك صلاحية لهذا الإجراء.'
};
export const arErr = (e) => AUTH_ERRORS[e && (e.code || e.message)] || (e && e.message) || 'حدث خطأ غير متوقع.';

// كل إشعار يُكتب يُعلن هنا، فترسله صفحات المشرف إلى الهواتف أيضا (push-send.js)
const pushed = (list) => document.dispatchEvent(new CustomEvent('alo-push', { detail: list }));

/* ---------- خلفية Firebase ---------- */
async function firebaseBackend() {
  const base = './vendor/firebase/'; // نسخة 10.14.1 محفوظة في المستودع: أسرع، ولا تتوقف المنصة على مواقع خارجية
  const [{ initializeApp, deleteApp }, A, S] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
  ]);
  const app = initializeApp(CONFIG);
  const auth = A.getAuth(app);
  const db = S.getFirestore(app);
  const ms = (v) => (v && v.toMillis ? v.toMillis() : v || 0);
  const prof = (d) => (d.exists() ? unpackDob(unpackDev({ uid: d.id, ...d.data(), createdAt: ms(d.data().createdAt), trialStart: ms(d.data().trialStart), subUntil: ms(d.data().subUntil) })) : null);
  const topic = (d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt), updatedAt: ms(d.data().updatedAt) });
  const sortT = (a) => a.sort((x, y) => ((y.stampAt || y.createdAt || 0) - (x.stampAt || x.createdAt || 0)) || ((y.order || 0) - (x.order || 0)));
  // فهرس خفيف (عنوان فقط) للمواضيع الحصرية ليرى التلميذ أنّها موجودة ومقفلة دون محتواها
  const mirror = async (id, t) => {
    const ref = S.doc(db, 'vipIndex', id);
    if (t.access === 'vip' && !t.private) await S.setDoc(ref, { title: t.title || '', stream: t.stream, level: t.level, kind: t.kind || 'serie', year: t.year || '', term: t.term || '', unit: t.unit || '', section: t.section || '', order: t.order || 0, published: t.published === true, access: 'vip', ask: t.ask === true, ...(t.no ? { no: t.no } : {}) });
    else { try { await S.deleteDoc(ref); } catch (e) { /* لا شيء */ } }
  };
  // قوائم لوحة المشرف (التلاميذ والطلبات): تُقرأ كاملة مرة واحدة، ثم لا يصل إلا ما تغيّر.
  // كانت كل نقرة «قبول» تعيد قراءة كل الحسابات، فيقترب الاستعمال من حد Firebase المجاني.
  const live = {};
  const liveList = async (name) => {
    if (!live[name]) {
      const L = live[name] = { docs: [] };
      L.first = new Promise((ok, no) => {
        const drop = (e) => { if (live[name] === L) delete live[name]; no(e); };
        L.stop = S.onSnapshot(S.collection(db, name), (s) => { L.docs = s.docs; if (!s.metadata.fromCache) ok(); }, drop);
        setTimeout(() => { if (!L.on) { L.stop(); drop({ code: 'unavailable' }); } }, 45000);
      });
      L.first.then(() => { L.on = true; }, () => {});
    }
    const L = live[name];
    await L.first;
    return L.docs;
  };
  A.onAuthStateChanged(auth, () => { for (const k of Object.keys(live)) { live[k].stop(); delete live[k]; } });
  return {
    mode: 'firebase',
    onAuth: (cb) => A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
    async signUp({ email, password, name, phone, stream, level }) {
      const c = await A.createUserWithEmailAndPassword(auth, email, password);
      await S.setDoc(S.doc(db, 'users', c.user.uid), {
        name, email, phone: phone || '', stream, level, status: 'pending', createdAt: S.serverTimestamp()
      });
    },
    async createProfile(uid, email, { name, phone, stream, level }) {
      await S.setDoc(S.doc(db, 'users', uid), {
        name, email, phone: phone || '', stream, level, status: 'pending', createdAt: S.serverTimestamp()
      });
    },
    signIn: (email, password) => A.signInWithEmailAndPassword(auth, email, password),
    signOut: () => A.signOut(auth),
    // حذف نهائي بطلب صاحب الحساب: كل ما يحمل معرّفه، ثم ملفه، ثم حساب الدخول نفسه.
    // كلمة السر تُطلب أولا لأن Firebase يرفض حذف حساب لم يدخل صاحبه حديثا، فلا نصل إلى نصف حذف
    async deleteAccount(password) {
      const u = auth.currentUser;
      await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
      if (await this.isAdmin(u.uid)) throw new Error('هذا حساب المشرف، ولا يُحذف من هنا.');
      for (const c of ['requests', 'notifications', 'pushTokens']) {
        const ds = (await S.getDocs(S.query(S.collection(db, c), S.where('uid', '==', u.uid)))).docs;
        for (let i = 0; i < ds.length; i += 400) {
          const b = S.writeBatch(db);
          ds.slice(i, i + 400).forEach((d) => b.delete(d.ref));
          await b.commit();
        }
      }
      // تقدمه وبلاغات أعطاله. قبل نشر قواعدها لا يوجد منها شيء، فالمنع هنا ليس فشلا
      const gone = (e) => { if (e.code !== 'permission-denied') throw e; };
      await S.deleteDoc(S.doc(db, 'progress', u.uid)).catch(gone);
      await S.getDocs(S.query(S.collection(db, 'errors'), S.where('uid', '==', u.uid))).then((q) => Promise.all(q.docs.map((d) => S.deleteDoc(d.ref)))).catch(gone);
      await S.deleteDoc(S.doc(db, 'users', u.uid));
      await A.deleteUser(u);
    },
    async getProfile(uid) { return prof(await S.getDoc(S.doc(db, 'users', uid))); },
    async isAdmin(uid) { try { return (await S.getDoc(S.doc(db, 'admins', uid))).exists(); } catch (e) { return false; } },
    async listUsers() { return (await liveList('users')).map(prof).sort((a, b) => b.createdAt - a.createdAt); },
    setDob: (u, dob, cid) => S.updateDoc(S.doc(db, 'users', u.uid), { phone: packDev(u.sdev ? null : u.dev, packDob(dob, cid, u.phone)) }),
    // بعد التأكيد: يُمحى تاريخ الميلاد، ويُثبَّت جهاز التسجيل في حقل لا يكتبه إلا المشرف
    settle: (u) => S.updateDoc(S.doc(db, 'users', u.uid), { phone: u.phone || '', ...(u.dev ? { sdev: u.dev } : {}) }),
    setStatus: (uid, status) => S.updateDoc(S.doc(db, 'users', uid), { status }),
    async listTopicsForStudent(p) {
      const col = S.collection(db, 'topics');
      const mk = (st, ac) => S.getDocsFromServer(S.query(col, S.where('published', '==', true), S.where('level', '==', p.level), S.where('stream', '==', st), S.where('access', '==', ac)));
      const mkI = (st) => S.getDocsFromServer(S.query(S.collection(db, 'vipIndex'), S.where('published', '==', true), S.where('level', '==', p.level), S.where('stream', '==', st)));
      const sts = streamsFor(p.stream);
      // الشعب الإضافية (sci/mt) لا تُسقط القائمة كلها إن لم تُحدَّث قواعد Firestore بعد
      const ok = (pr, st) => (st === p.stream || st === 'all' ? pr : pr.catch((e) => { if (e.code === 'unavailable') throw e; return { docs: [] }; }));
      const jobs = sts.map((st) => ok(mk(st, 'free'), st));
      for (const c of (p.courses || []).filter((x) => !isClsCourse(x))) { // أوراق القسم تُقرأ عند فتح «علاماتي» فقط
        const mc = (st) => S.getDocsFromServer(S.query(col, S.where('published', '==', true), S.where('level', '==', p.level), S.where('stream', '==', st), S.where('access', '==', 'course'), S.where('course', '==', c)));
        sts.forEach((st) => jobs.push(ok(mc(st), st)));
      }
      const [rs, ix] = await Promise.all([Promise.all(jobs), Promise.all(sts.map((st) => ok(mkI(st), st)))]);
      // الحصريات: القائمة تظهر للجميع (عناوين فقط)، والمحتوى لا يُقرأ إلا للمواضيع التي فتحها الأستاذ لهذا التلميذ
      const mine = new Set(p.vipTopics || []);
      const vips = await Promise.all(ix.flatMap((r) => r.docs).map(async (d) => {
        if (mine.has(d.id)) { try { const g = await S.getDocFromServer(S.doc(db, 'topics', d.id)); if (g.exists()) return topic(g); } catch (e) { if (e.code === 'unavailable') throw e; /* وإلا يبقى مقفلًا */ } }
        return { id: d.id, ...d.data(), access: 'vip', locked: true, statement: '', solution: '', createdAt: 0, updatedAt: 0 };
      }));
      // الواجبات الخاصة لا تظهر في الفهرس: تُقرأ مباشرة لمن أُرسلت إليه
      const seen = new Set(vips.map((t) => t.id));
      const priv = await Promise.all([...mine].filter((id) => !seen.has(id)).map(async (id) => {
        try { const t = topic(await S.getDocFromServer(S.doc(db, 'topics', id))); return t.access === 'vip' ? t : null; } catch (e) { if (e.code === 'unavailable') throw e; return null; }
      }));
      return sortT(withSol([...rs.flatMap((r) => r.docs).map(topic), ...vips, ...priv.filter(Boolean)]));
    },
    // فتح/سحب دورة عن بعد من لوحة المشرف (المشرف مسجَّل دخوله، فلا حاجة لكلمة سر)
    setCourse: (uid, course, on) => S.updateDoc(S.doc(db, 'users', uid), { courses: on ? S.arrayUnion(course) : S.arrayRemove(course) }),
    // قفل الحساب على جهاز واحد: يُربط عند أول دخول بعد القبول، ويفرّغه المشرف
    bindDevice: (uid, deviceId) => S.updateDoc(S.doc(db, 'users', uid), { deviceId }),
    resetDevice: (u) => S.updateDoc(S.doc(db, 'users', u.uid), { deviceId: '', sdev: S.deleteField(), phone: packDob(u.dob, u.jc, u.phone) }),
    // التلميذ يسجل نوع جهازه المرتبط إن سجّل قبل هذه الميزة
    saveDev: (u, dev) => S.updateDoc(S.doc(db, 'users', u.uid), { phone: packDev(dev, packDob(u.dob, u.jc, u.phone)) }),
    acceptDevice: (u, dev) => S.updateDoc(S.doc(db, 'users', u.uid), { deviceId: dev.id, sdev: dev, phone: packDob(u.dob, u.jc, u.phone) }),
    // قفل كل ما فُتح لحساب واحد دفعة واحدة، مع حفظه في lockWas ليعاد كما كان
    lockAll: (u, courses, vip, was) => S.updateDoc(S.doc(db, 'users', u.uid), { ...(courses.length ? { courses: S.arrayRemove(...courses) } : {}), ...(vip.length ? { vipTopics: S.arrayRemove(...vip) } : {}), lockWas: was }),
    unlockAll: (u) => S.updateDoc(S.doc(db, 'users', u.uid), { ...(u.lockWas.courses.length ? { courses: S.arrayUnion(...u.lockWas.courses) } : {}), ...(u.lockWas.vip.length ? { vipTopics: S.arrayUnion(...u.lockWas.vip) } : {}), lockWas: S.deleteField() }),
    // الأستاذ يسمح بحسابات تشترك في جهاز أو اسم، فلا يُنبَّه إليها بعد ذلك
    async allowTwins(uids) { const b = S.writeBatch(db); for (const u of uids) b.update(S.doc(db, 'users', u), { twinOk: S.arrayUnion(...uids.filter((x) => x !== u)) }); await b.commit(); },
    // إشعارات داخل المنصة
    async notify(uid, text, topicId) {
      await S.addDoc(S.collection(db, 'notifications'), { uid, text, ...(topicId ? { topicId } : {}), read: false, createdAt: S.serverTimestamp() });
      pushed([{ uid, title: 'منصة الأسطورة', body: text, url: topicId ? '#/topic/' + encodeURIComponent(topicId) : '#/mine' }]);
    },
    // ---- إشعارات الهاتف: وثيقة لكل جهاز، معرّفها عنوانه في Firebase Cloud Messaging ----
    fcmUrl: `https://fcm.googleapis.com/v1/projects/${CONFIG.projectId}/messages:send`,
    async deviceToken(reg) {
      const M = await import(base + 'firebase-messaging.js');
      return M.getToken(M.getMessaging(app), { serviceWorkerRegistration: reg });
    },
    savePush: (uid, token) => S.setDoc(S.doc(db, 'pushTokens', token), { uid, at: S.serverTimestamp() }),
    dropPush: (token) => S.deleteDoc(S.doc(db, 'pushTokens', token)),
    async countPush() { return (await S.getCountFromServer(S.collection(db, 'pushTokens'))).data().count; },
    // أجهزة كل تلميذ، الأحدث أولا، وثلاثة على الأكثر
    async pushDevices(uids) {
      const out = {}, parts = [];
      for (let i = 0; i < uids.length; i += 30) parts.push(uids.slice(i, i + 30));
      const rs = await Promise.all(parts.map((p) => S.getDocs(S.query(S.collection(db, 'pushTokens'), S.where('uid', 'in', p)))));
      rs.flatMap((r) => r.docs).map((d) => ({ id: d.id, uid: d.data().uid, at: ms(d.data().at) })).sort((a, b) => b.at - a.at)
        .forEach((d) => { const L = out[d.uid] || (out[d.uid] = []); if (L.length < 3) L.push(d.id); });
      return out;
    },
    // إذن إرسال الإشعارات فقط، من حساب Google صاحب المشروع. نربطه بحساب المشرف الحالي ولا نسجّل الدخول به:
    // تسجيل الدخول بـGoogle بنفس البريد قد يلغي كلمة سر حساب المشرف
    // consent: يعيد إظهار خانة الإذن لمن تركها فارغة
    async googleToken(consent) {
      const G = A.GoogleAuthProvider, p = new G(), u = auth.currentUser;
      p.addScope('https://www.googleapis.com/auth/firebase.messaging');
      p.setCustomParameters({ prompt: consent ? 'consent select_account' : 'select_account' });
      const linked = u.providerData.some((x) => x.providerId === 'google.com');
      let c;
      try { c = G.credentialFromResult(await (linked ? A.reauthenticateWithPopup(u, p) : A.linkWithPopup(u, p))); }
      catch (e) { c = /credential-already-in-use|email-already-in-use/.test(e.code) ? G.credentialFromError(e) : null; if (!c || !c.accessToken) throw e; }
      return c.accessToken;
    },
    // نسيان حساب Google المربوط كي يُختار غيره. لا يُفك إلا إن بقي الدخول بكلمة السر
    async googleForget() {
      const u = auth.currentUser, has = (id) => u.providerData.some((x) => x.providerId === id);
      if (has('google.com') && has('password')) await A.unlink(u, 'google.com');
    },
    async myNotifications(uid) {
      const s = await S.getDocs(S.query(S.collection(db, 'notifications'), S.where('uid', '==', uid)));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt);
    },
    // تنبيه فوري ما دامت المنصة مفتوحة
    watchNotifications: (uid, cb) => S.onSnapshot(S.query(S.collection(db, 'notifications'), S.where('uid', '==', uid)),
      (s) => { if (!s.metadata.fromCache) cb(s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt)); }, () => {}),
    // ---- الواجبات المنزلية: وثيقة إشعار لكل تلميذ، ومعها فتح الموضوع له إن كان مقفلًا ----
    // due: آخر أجل للتسليم بالميلي ثانية، أو 0
    async sendHomework(items, message, due) {
      const batch = rid(), body = message + (due ? '\nآخر أجل للتسليم: ' + fmtDate(due) : '');
      for (let i = 0; i < items.length; i += 150) {
        const b = S.writeBatch(db), out = [];
        for (const x of items.slice(i, i + 150)) {
          const ref = S.doc(S.collection(db, 'notifications'));
          out.push({ uid: x.uid, title: '📬 واجب منزلي: ' + x.title, body, url: '#/hw/' + ref.id });
          b.set(ref, { uid: x.uid, kind: 'hw', batch, topicId: x.topicId, title: x.title, message, ...(due ? { due } : {}), text: '📬 واجب منزلي جديد: ' + x.title, read: false, createdAt: S.serverTimestamp() });
          if (x.grant) b.update(S.doc(db, 'users', x.uid), { vipTopics: S.arrayUnion(x.topicId) });
          if (x.shut) b.update(S.doc(db, 'users', x.uid), { vipTopics: S.arrayRemove(x.shut) });
        }
        await b.commit();
        pushed(out);
      }
    },
    async listHomework() {
      const s = await S.getDocs(S.query(S.collection(db, 'notifications'), S.where('kind', '==', 'hw')));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt);
    },
    async deleteHomework(rows) {
      for (let i = 0; i < rows.length; i += 200) {
        const b = S.writeBatch(db);
        for (const x of rows.slice(i, i + 200)) { b.delete(S.doc(db, 'notifications', x.id)); if (x.revoke) b.update(S.doc(db, 'users', x.uid), { vipTopics: S.arrayRemove(x.topicId, solId(x.topicId)) }); }
        await b.commit();
      }
    },
    // فتح الحل لمن سلّم الواجب: الفتح وإشعاره وإغلاق طلبه معا. rows = [{ uid, topicId, title, reqs }]
    async openSol(rows) {
      for (let i = 0; i < rows.length; i += 100) {
        const b = S.writeBatch(db), out = [];
        for (const x of rows.slice(i, i + 100)) {
          const text = '✅ وافق الأستاذ على طلبك: الحل المفصل مفتوح لك الآن. ' + x.title;
          b.update(S.doc(db, 'users', x.uid), { vipTopics: S.arrayUnion(solId(x.topicId)) });
          b.set(S.doc(S.collection(db, 'notifications')), { uid: x.uid, kind: 'sol', topicId: x.topicId, text, read: false, createdAt: S.serverTimestamp() });
          x.reqs.forEach((id) => b.update(S.doc(db, 'requests', id), { status: 'done' }));
          out.push({ uid: x.uid, title: 'منصة الأسطورة', body: text, url: '#/topic/' + encodeURIComponent(x.topicId) });
        }
        await b.commit();
        pushed(out);
      }
    },
    // الإنذارات والغيابات والشطب (disc.js): التغيير وإشعاره معا. items = [{ uid, set: { 'disc.abs.x': {…} أو null }, text }]
    async setDisc(items) {
      for (let i = 0; i < items.length; i += 150) {
        const b = S.writeBatch(db), out = [];
        for (const x of items.slice(i, i + 150)) {
          b.update(S.doc(db, 'users', x.uid), Object.fromEntries(Object.entries(x.set).map(([k, v]) => [k, v === null ? S.deleteField() : v])));
          if (!x.text) continue;
          b.set(S.doc(S.collection(db, 'notifications')), { uid: x.uid, kind: x.kind || 'warn', text: x.text, read: false, createdAt: S.serverTimestamp() });
          out.push({ uid: x.uid, title: 'منصة الأسطورة', body: x.text, url: '#/me' });
        }
        await b.commit();
        if (out.length) pushed(out);
      }
    },
    // ---- أقسام الأستاذ بالثانوية: القسم وثيقة في notifications باسم المشرف (لا يقرؤها تلميذ)، فلا يلزم تغيير قواعد Firestore ----
    async listClasses() {
      const s = await S.getDocs(S.query(S.collection(db, 'notifications'), S.where('kind', '==', 'cls')));
      return s.docs.map((d) => ({ doc: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    },
    // القواعد لا تسمح بتعديل وثيقة إشعار، فتغيير الاسم حذف ثم إنشاء بالمعرّف cid نفسه
    async saveClass({ doc, cid, name, level, stream, fid, roster }, uids) {
      // roster قائمة القسم الرسمية بترتيبها [{ n الاسم, u حساب التلميذ إن سجل, m علامات من لم يسجل }]: في وثيقة لا يقرؤها إلا الأستاذ
      const c = { cid: cid || rid(), name, level, stream, ...(fid ? { fid } : {}), ...(roster ? { roster } : {}) }, b = S.writeBatch(db), ref = S.doc(S.collection(db, 'notifications'));
      if (doc) b.delete(S.doc(db, 'notifications', doc));
      b.set(ref, { uid: auth.currentUser.uid, kind: 'cls', ...c, read: true, createdAt: S.serverTimestamp() });
      uids.forEach((u) => b.update(S.doc(db, 'users', u), { clsName: name }));
      await b.commit();
      return { doc: ref.id, ...c };
    },
    async deleteClass(c, uids) {
      const b = S.writeBatch(db);
      b.delete(S.doc(db, 'notifications', c.doc));
      uids.forEach((u) => b.update(S.doc(db, 'users', u), { cls: '', clsName: '', courses: S.arrayRemove(clsCourse(c.cid)) }));
      await b.commit();
      const ds = (await S.getDocs(S.query(S.collection(db, 'topics'), S.where('course', '==', clsCourse(c.cid))))).docs;
      for (let i = 0; i < ds.length; i += 400) { const x = S.writeBatch(db); ds.slice(i, i + 400).forEach((d) => x.delete(d.ref)); await x.commit(); }
    },
    // ---- أوراق القسم: نص الفرض وحله وتنقيطه. الورقة وثيقة kind=paper، وكل صفحة وثيقة kind=page تُقرأ وحدها عند وصول التلميذ إليها ----
    async listPapers(c) {
      const s = await S.getDocs(S.query(S.collection(db, 'topics'), S.where('published', '==', true), S.where('level', '==', c.level), S.where('stream', '==', 'all'), S.where('access', '==', 'course'), S.where('course', '==', clsCourse(c.cid)), S.where('kind', '==', 'paper')));
      return s.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async paperPage(id) { const g = await S.getDoc(S.doc(db, 'topics', id)); return g.data().data.toUint8Array(); },
    // الصفحات أولا ثم الورقة: لا يرى التلميذ ورقة ناقصة. وما بُدّل من الصفحات يُحذف مع حفظ الجديد
    async savePaper(c, term, k, patch, old, note, grant) {
      const base = { level: c.level, stream: 'all', access: 'course', course: clsCourse(c.cid), published: true }, next = { st: [], so: [], statement: '', solution: '', statementUrl: '', solutionUrl: '', bareme: '' }, made = [];
      for (const f of Object.keys(next)) if (old && old[f] !== undefined) next[f] = old[f];
      try {
        for (const f of Object.keys(patch)) {
          if (f !== 'st' && f !== 'so') { next[f] = patch[f]; continue; }
          next[f] = patch[f].map((p) => ({ id: 'pg_' + rid(), w: p.w, h: p.h }));
          for (let i = 0; i < patch[f].length; i += 3) await Promise.all(patch[f].slice(i, i + 3).map((p, j) => { const id = next[f][i + j].id; made.push(id); return S.setDoc(S.doc(db, 'topics', id), { ...base, kind: 'page', data: S.Bytes.fromUint8Array(p.bytes) }); }));
        }
        const b = S.writeBatch(db), keep = new Set([...next.st, ...next.so].map((p) => p.id));
        b.set(S.doc(db, 'topics', `p_${c.cid}_${term}_${k}`), { ...base, kind: 'paper', term, k, ...next, updatedAt: S.serverTimestamp() });
        if (old) [...(old.st || []), ...(old.so || [])].filter((p) => !keep.has(p.id)).forEach((p) => b.delete(S.doc(db, 'topics', p.id)));
        (grant || []).forEach((uid) => b.update(S.doc(db, 'users', uid), { courses: S.arrayUnion(clsCourse(c.cid)) })); // من أُضيف إلى القسم قبل هذه الخاصية
        if (note) note.uids.forEach((uid) => b.set(S.doc(S.collection(db, 'notifications')), { uid, kind: 'mark', term, keys: [], text: note.text, read: false, createdAt: S.serverTimestamp() }));
        await b.commit();
      } catch (e) { made.forEach((id) => S.deleteDoc(S.doc(db, 'topics', id)).catch(() => {})); throw e; }
      if (note && note.uids.length) pushed(note.uids.map((uid) => ({ uid, title: 'منصة الأسطورة', body: note.text, url: '#/marks' })));
    },
    async deletePaper(p) {
      const b = S.writeBatch(db);
      [p.id, ...(p.st || []).map((x) => x.id), ...(p.so || []).map((x) => x.id)].forEach((id) => b.delete(S.doc(db, 'topics', id)));
      await b.commit();
    },
    async setClass({ uid, cls }, c, text) {
      const b = S.writeBatch(db);
      if (cls && !(c && c.cid === cls)) b.update(S.doc(db, 'users', uid), { courses: S.arrayRemove(clsCourse(cls)) });
      b.update(S.doc(db, 'users', uid), { cls: c ? c.cid : '', clsName: c ? c.name : '', ...(c ? { courses: S.arrayUnion(clsCourse(c.cid)) } : {}) });
      if (text) b.set(S.doc(S.collection(db, 'notifications')), { uid, kind: 'mark', keys: [], text, read: false, createdAt: S.serverTimestamp() });
      await b.commit();
      if (text) pushed([{ uid, title: 'منصة الأسطورة', body: text, url: '#/marks' }]);
    },
    // العلامة وإشعارها معا: لا إشعار دون علامة، ولا علامة دون إشعار
    async saveMarks(items) {
      for (let i = 0; i < items.length; i += 150) {
        const b = S.writeBatch(db), out = [];
        for (const x of items.slice(i, i + 150)) {
          b.update(S.doc(db, 'users', x.uid), Object.fromEntries(Object.entries(x.set).map(([k, v]) => [`marks.${x.term}.${k}`, v === null ? S.deleteField() : v])));
          if (!x.text) continue;
          b.set(S.doc(S.collection(db, 'notifications')), { uid: x.uid, kind: 'mark', term: x.term, keys: x.keys, text: x.text, read: false, createdAt: S.serverTimestamp() });
          out.push({ uid: x.uid, title: 'منصة الأسطورة', body: x.text, url: '#/marks' });
        }
        await b.commit();
        if (out.length) pushed(out);
      }
    },
    watchSubmissions: (cb) => S.onSnapshot(S.query(S.collection(db, 'requests'), S.where('type', '>=', HW), S.where('type', '<', 'hw;')),
      (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt)), () => {}),
    // طلبات فتح المواضيع، مباشرة ما دامت لوحة المشرف مفتوحة (من مسح الباركود في الحصة مثلا)
    watchAsks: (cb) => S.onSnapshot(S.query(S.collection(db, 'requests'), S.where('type', '>=', ASK), S.where('type', '<', 'ask;')),
      (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) }))), () => {}),
    markRead: (id) => S.updateDoc(S.doc(db, 'notifications', id), { read: true }),
    // الأستاذ يدخل رمزه السري على جهاز التلميذ: يُفتح حسابه مؤقتًا في تطبيق ثانوي ويُمنح التلميذ الدورة، ولا يُحفظ الرمز
    // المنح (الدورات) يتم من لوحة المشرف فقط عبر setCourse بحساب المشرف المسجَّل.
    // الأستاذ يكتب الرمز فقط على جهاز التلميذ؛ الرمز هو كلمة سر حساب المنح في Firebase ولا يُخزَّن في الموقع
    // المنح (الحصريات) يتم من لوحة المشرف فقط عبر setVipTopics بحساب المشرف المسجَّل.
    // أُزيلت grantCourse و grantTopics: كانتا تسجّلان الدخول بكلمة سر تُكتب على جهاز التلميذ.
    // فتح مجموعة مواضيع حصرية لتلميذ عن بعد من لوحة المشرف
    setVipTopics: (uid, ids) => S.updateDoc(S.doc(db, 'users', uid), { vipTopics: S.arrayUnion(...ids) }),
    shutVip: (uid, ids) => S.updateDoc(S.doc(db, 'users', uid), { vipTopics: S.arrayRemove(...ids) }),
    async syncVipIndex() {
      const all = await this.listAllTopics();
      let n = 0;
      for (const t of all) { await mirror(t.id, t); if (t.access === 'vip') n++; }
      return n;
    },
    async checkVip(code) {
      const a2 = initializeApp(CONFIG, 'chk' + Date.now());
      try { const au = A.getAuth(a2); await A.signInWithEmailAndPassword(au, VIP_EMAIL, code); await A.signOut(au); } finally { await deleteApp(a2); }
    },
    // أوراق الأقسام وصفحاتها ليست مواضيع، وصورها ثقيلة، فلا تُحمَّل هنا. الشرط not-in يُسقط ما لا نوع له، فنتأكد بالعدد
    async listAllTopics() {
      const col = S.collection(db, 'topics'), K = ['paper', 'page'], n = (q) => S.getCountFromServer(q).then((r) => r.data().count);
      const [s, all, own] = await Promise.all([S.getDocs(S.query(col, S.where('kind', 'not-in', K))), n(col), n(S.query(col, S.where('kind', 'in', K)))]);
      const ds = s.size + own === all ? s.docs : (await S.getDocs(col)).docs.filter((d) => !K.includes(d.data().kind));
      return sortT(ds.map(topic));
    },
    async saveTopic(t) {
      const { id, ...data } = t;
      data.updatedAt = S.serverTimestamp();
      if (id) { await S.setDoc(S.doc(db, 'topics', id), data, { merge: true }); const g = await S.getDoc(S.doc(db, 'topics', id)); await mirror(id, g.data()); return id; }
      data.createdAt = S.serverTimestamp();
      const nid = (await S.addDoc(S.collection(db, 'topics'), data)).id;
      await mirror(nid, data);
      return nid;
    },
    // أرقام المواضيع: تُكتب وحدها، فلا يتغير تاريخ التعديل ولا المحتوى
    async setNumbers(L) {
      for (let i = 0; i < L.length; i += 200) {
        const b = S.writeBatch(db);
        for (const { id, no, vip } of L.slice(i, i + 200)) { b.update(S.doc(db, 'topics', id), { no }); if (vip) b.set(S.doc(db, 'vipIndex', id), { no }, { merge: true }); }
        await b.commit();
      }
    },
    async deleteTopic(id) { await S.deleteDoc(S.doc(db, 'topics', id)); try { await S.deleteDoc(S.doc(db, 'vipIndex', id)); } catch (e) { /* لا شيء */ } },
    async createRequest(r) { return (await S.addDoc(S.collection(db, 'requests'), { ...r, status: 'new', createdAt: S.serverTimestamp() })).id; },
    async myRequests(uid) { const s = await S.getDocs(S.query(S.collection(db, 'requests'), S.where('uid', '==', uid))); return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt); },
    async listRequests() { return (await liveList('requests')).map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt); },
    setRequestStatus: (id, status) => S.updateDoc(S.doc(db, 'requests', id), { status }),
    // ---- تقدم التلميذ (progress.js) والأعطال (errors.js) ----
    async loadProgress(uid) { const d = await S.getDocFromServer(S.doc(db, 'progress', uid)); return d.exists() ? d.data() : null; },
    saveProgress: (uid, p) => S.setDoc(S.doc(db, 'progress', uid), { d: p.d, f: p.f, u: p.u, xp: p.xp, last: p.last, streak: p.streak, at: S.serverTimestamp() }),
    reportError: (id, row) => S.setDoc(S.doc(db, 'errors', id), { ...row, at: S.serverTimestamp() }),
    async listErrors() { const s = await S.getDocs(S.query(S.collection(db, 'errors'), S.orderBy('at', 'desc'), S.limit(200))); return s.docs.map((d) => ({ id: d.id, ...d.data(), at: ms(d.data().at) })); },
    async clearErrors(ids) { const b = S.writeBatch(db); ids.forEach((id) => b.delete(S.doc(db, 'errors', id))); await b.commit(); },
    // ---- الاشتراك وأكواد التفعيل ----
    startTrial: (uid) => S.updateDoc(S.doc(db, 'users', uid), { trialStart: S.serverTimestamp() }),
    async grantSub(uid, days) {
      const r = S.doc(db, 'users', uid);
      const cur = ms((await S.getDoc(r)).data().subUntil);
      const until = Math.max(cur, Date.now()) + days * 86400e3;
      await S.updateDoc(r, { subUntil: until });
      return until;
    },
    setSubUntil: (uid, until) => S.updateDoc(S.doc(db, 'users', uid), { subUntil: until || 0 }),
    async genCodes(n, days) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const code = randCode();
        await S.setDoc(S.doc(db, 'codes', code), { code, days, used: false, usedBy: '', createdAt: S.serverTimestamp() });
        out.push(code);
      }
      return out;
    },
    async listCodes() {
      const s = await S.getDocs(S.collection(db, 'codes'));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt), usedAt: ms(d.data().usedAt) }))
        .sort((a, b) => (a.used === b.used ? b.createdAt - a.createdAt : (a.used ? 1 : -1)));
    },
    async redeemCode(uid, raw) {
      const code = (raw || '').trim().toUpperCase();
      if (!code) throw new Error('أدخل رمز التفعيل');
      const cref = S.doc(db, 'codes', code);
      const cs = await S.getDoc(cref);
      if (!cs.exists()) throw new Error('رمز غير صحيح');
      const c = cs.data();
      if (c.used) throw new Error('هذا الرمز مُستعمَل من قبل');
      const uref = S.doc(db, 'users', uid);
      const cur = ms((await S.getDoc(uref)).data().subUntil);
      const until = Math.max(cur, Date.now()) + (c.days || TERM_DAYS) * 86400e3;
      const batch = S.writeBatch(db);
      batch.update(cref, { used: true, usedBy: uid, usedAt: S.serverTimestamp() });
      batch.update(uref, { subUntil: until, lastCode: code });
      await batch.commit();
      return until;
    }
  };
}

/* ---------- خلفية تجريبية (localStorage) ---------- */
function demoBackend() {
  const KEY = 'alostora_platform_demo_v3';
  const now = Date.now();
  const sample = (id, o) => ({ id, published: true, order: 0, createdAt: now - o.age * 3600e3, updatedAt: now, statementUrl: '', solutionUrl: '', ...o });
  const seed = () => ({
    session: null,
    users: {
      u_admin: { email: 'admin@demo.dz', pw: 'demo123', admin: true, profile: { name: 'المشرف (تجريبي)', phone: '', stream: 'maths', level: '3as', status: 'approved', createdAt: now - 99 * 3600e3 } },
      u_sci: { email: 'tilmidh@demo.dz', pw: 'demo123', profile: { name: 'تلميذ تجريبي', phone: '0550000000', stream: 'sciences', level: '3as', status: 'approved', createdAt: now - 50 * 3600e3, trialStart: now - 10 * 86400e3 } },
      u_exp: { email: 'muntahi@demo.dz', pw: 'demo123', profile: { name: 'تلميذ منتهٍ اشتراكه', phone: '', stream: 'sciences', level: '3as', status: 'approved', createdAt: now - 60 * 86400e3, trialStart: now - 45 * 86400e3, subUntil: 0 } },
      u_new: { email: 'jadid@demo.dz', pw: 'demo123', profile: { name: 'تلميذة جديدة', phone: '0660000000', stream: 'sciences', level: '3as', status: 'pending', createdAt: now - 2 * 3600e3 } },
      u_mt: { email: 'riyadiyat@demo.dz', pw: 'demo123', profile: { name: 'تلميذ رياضيات', phone: '', stream: 'maths', level: '3as', status: 'pending', createdAt: now - 5 * 3600e3 } }
    },
    codes: {},
    topics: [
      sample('t1', { age: 3, title: 'موضوع حصري: دراسة دالة أسية ومتتالية', stream: 'sciences', level: '3as', kind: 'exclusive', year: '2027', term: 't1', order: 3, unit: 'exp',
        statement: '## التمرين الأول\n\nنعتبر الدالة $f$ المعرّفة على $\\mathbb{R}$ بـ $f(x)=(x-1)e^{x}$.\n\n1. احسب $\\lim_{x\\to -\\infty} f(x)$ و $\\lim_{x\\to +\\infty} f(x)$.\n2. ادرس اتجاه تغيّر الدالة $f$ ثم شكّل جدول تغيراتها.\n3. اكتب معادلة المماس عند النقطة ذات الفاصلة $0$.\n\n## التمرين الثاني\n\nالمتتالية $(u_n)$ معرّفة بـ $u_0=2$ و $u_{n+1}=\\dfrac{1}{2}u_n+3$.\n\n- بيّن أنّ $u_n<6$ من أجل كل عدد طبيعي $n$.\n- استنتج اتجاه تغيّر المتتالية ثم تقاربها.',
        solution: '## حل التمرين الأول\n\n**1)** لدينا $\\lim_{x\\to+\\infty}(x-1)e^{x}=+\\infty$.\n\nومن أجل $x\\to-\\infty$ نكتب $f(x)=xe^{x}-e^{x}$ ومنه $\\lim_{x\\to-\\infty}f(x)=0$.\n\n**2)** الدالة قابلة للاشتقاق و $f\'(x)=e^{x}+(x-1)e^{x}=xe^{x}$.\n\nإذن $f\'(x)$ من إشارة $x$: الدالة متناقصة تمامًا على $]-\\infty;0]$ ومتزايدة تمامًا على $[0;+\\infty[$.\n\n**3)** $f(0)=-1$ و $f\'(0)=0$ ومنه المماس: $y=-1$.\n\n## حل التمرين الثاني\n\nبالتراجع: $u_0=2<6$، ولو كان $u_n<6$ فإن $u_{n+1}<\\dfrac{6}{2}+3=6$.' }),
      sample('d1', { age: 2, title: 'درس: نهاية متتالية والمتتاليتان المتجاورتان', stream: 'sci', level: '3as', kind: 'lesson', year: '2027', term: 't2', order: 5, unit: 'seq',
        statement: '## المتتالية المتقاربة\n\nنقول إن المتتالية $(u_n)$ متقاربة إذا كانت نهايتها عددًا حقيقيًّا.\n\n## المتتاليتان المتجاورتان\n\nالمتتاليتان $(u_n)$ و $(v_n)$ متجاورتان إذا كانت إحداهما متزايدة والأخرى متناقصة وكانت $\\lim_{n\\to+\\infty}(u_n-v_n)=0$.', solution: '' }),
      sample('d2', { age: 9, title: 'سلسلة: القسمة الإقليدية والموافقات', stream: 'mt', level: '3as', kind: 'serie', year: '2027', term: 't2', order: 4, unit: 'arith', statement: 'ادرس حسب قيم العدد الطبيعي $n$ بواقي قسمة $3^n$ على $7$.', solution: 'البواقي دورية ودورها $6$.' }),
      sample('t2', { age: 20, title: 'بكالوريا 2025 (الدورة الأولى): الدوال اللوغاريتمية', stream: 'sciences', level: '3as', kind: 'bac', year: '2025', term: 't3', order: 2, unit: 'log',
        statement: 'نعتبر الدالة $g(x)=\\ln(x)-\\dfrac{1}{x}$ على المجال $]0;+\\infty[$.\n\n1. ادرس تغيرات $g$.\n2. بيّن أن المعادلة $g(x)=0$ تقبل حلًّا وحيدًا $\\alpha$ في $[1;2]$.',
        solution: '$g\'(x)=\\dfrac{1}{x}+\\dfrac{1}{x^{2}}>0$ إذن $g$ متزايدة تمامًا.\n\n$g(1)=-1<0$ و $g(2)=\\ln 2-\\dfrac12>0$ ومنه حسب مبرهنة القيم المتوسطة يوجد حل وحيد $\\alpha$.' }),
      sample('t3', { age: 40, title: 'سلسلة تمارين: النهايات والاستمرارية', stream: 'all', level: '3as', kind: 'serie', year: '', term: 't1', order: 1, unit: 'deriv',
        statement: 'احسب النهايات التالية:\n\n- $\\lim_{x\\to 2}\\dfrac{x^{2}-4}{x-2}$\n- $\\lim_{x\\to+\\infty}\\left(\\sqrt{x^{2}+x}-x\\right)$',
        solution: 'الأولى: $\\dfrac{x^{2}-4}{x-2}=x+2\\to 4$.\n\nالثانية: بالضرب في المرافق نجد النهاية $\\dfrac{1}{2}$.' }),
      sample('t4', { age: 6, title: 'موضوع حصري: الاحتمالات والأعداد المركبة', stream: 'maths', level: '3as', kind: 'exclusive', year: '2027', term: 't1', order: 3, statement: 'نص تجريبي لشعبة الرياضيات.', solution: 'حل تجريبي.' }),
      sample('t5', { age: 8, title: 'فرض الفصل الأول: المتتاليات', stream: 'sciences', level: '2as', kind: 'devoir', year: '2027', term: 't1', order: 1, statement: 'تجريبي لمستوى آخر.', solution: 'تجريبي.' })
    ]
  });
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } };
  let data = load();
  if (!data.codes) data.codes = {};
  const save = () => localStorage.setItem(KEY, JSON.stringify(data));
  save();
  let demoPapers = []; const demoPages = new Map();
  const listeners = [];
  const emit = () => listeners.forEach((cb) => cb(data.session ? { uid: data.session, email: data.users[data.session].email } : null));
  window.addEventListener('storage', (e) => { if (e.key === KEY) data = load(); });
  const jget = (k) => JSON.parse(localStorage.getItem(k) || '[]'), jset = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const watch = (get, cb) => { let last = ''; const f = () => { const v = JSON.stringify(get()); if (v !== last) { last = v; cb(JSON.parse(v)); } }; setTimeout(f, 50); const t = setInterval(f, 700); return () => clearInterval(t); };
  const wait = () => new Promise((r) => setTimeout(r, 120));
  const prof = (uid) => (data.users[uid] ? unpackDob(unpackDev({ uid, email: data.users[uid].email, ...data.users[uid].profile })) : null);
  const sortT = (a) => a.sort((x, y) => ((y.stampAt || y.createdAt || 0) - (x.stampAt || x.createdAt || 0)) || ((y.order || 0) - (x.order || 0)));
  return {
    mode: 'demo',
    onAuth(cb) { listeners.push(cb); setTimeout(() => cb(data.session ? { uid: data.session, email: data.users[data.session].email } : null), 0); },
    async signUp({ email, password, name, phone, stream, level }) {
      await wait();
      if (Object.values(data.users).some((u) => u.email === email)) throw { code: 'auth/email-already-in-use' };
      if (password.length < 6) throw { code: 'auth/weak-password' };
      const uid = 'u_' + Math.random().toString(36).slice(2, 9);
      data.users[uid] = { email, pw: password, profile: { name, phone: phone || '', stream, level, status: 'pending', createdAt: Date.now() } };
      data.session = uid; save(); emit();
    },
    async createProfile(uid, email, p) { data.users[uid].profile = { ...p, phone: p.phone || '', status: 'pending', createdAt: Date.now() }; save(); },
    async signIn(email, password) {
      await wait();
      const e = Object.entries(data.users).find(([, u]) => u.email === email && u.pw === password);
      if (!e) throw { code: 'auth/invalid-credential' };
      data.session = e[0]; save(); emit();
    },
    async signOut() { data.session = null; save(); emit(); },
    async deleteAccount(password) {
      await wait();
      const uid = data.session, u = data.users[uid];
      if (u.pw !== password) throw { code: 'auth/invalid-credential' };
      if (u.admin) throw new Error('هذا حساب المشرف، ولا يُحذف من هنا.');
      for (const k of ['alo_nt', 'alo_req']) jset(k, jget(k).filter((x) => x.uid !== uid));
      delete data.users[uid]; data.session = null; save(); emit();
    },
    async getProfile(uid) { await wait(); return prof(uid); },
    async isAdmin(uid) { return !!(data.users[uid] && data.users[uid].admin); },
    async listUsers() { await wait(); return Object.keys(data.users).filter((u) => !data.users[u].admin).map(prof).sort((a, b) => b.createdAt - a.createdAt); },
    async setDob(u, dob, cid) { data.users[u.uid].profile.phone = packDev(u.sdev ? null : u.dev, packDob(dob, cid, u.phone)); save(); },
    async settle(u) { Object.assign(data.users[u.uid].profile, { phone: u.phone || '' }, u.dev ? { sdev: u.dev } : {}); save(); },
    async setStatus(uid, status) { data.users[uid].profile.status = status; save(); },
    async listTopicsForStudent(p) {
      await wait();
      const mine = new Set(p.vipTopics || []);
      return sortT(withSol(data.topics.filter((t) => t.published && t.level === p.level && fitsStream(t.stream, p.stream) && (((t.access || 'free') === 'free') || (t.access === 'vip' && (!t.private || mine.has(t.id))) || (t.access === 'course' && (p.courses || []).includes(t.course || 'functions'))))
        .map((t) => (t.access === 'vip' && !mine.has(t.id) ? { ...t, locked: true, statement: '', solution: '' } : t))));
    },
    async setCourse(uid, course, on) { const pr = data.users[uid].profile; const st = new Set(pr.courses || []); on ? st.add(course) : st.delete(course); pr.courses = [...st]; save(); },
    async bindDevice(uid, deviceId) { data.users[uid].profile.deviceId = deviceId; save(); },
    async resetDevice(u) { const p = data.users[u.uid].profile; Object.assign(p, { deviceId: '', phone: packDob(u.dob, u.jc, u.phone) }); delete p.sdev; save(); },
    async saveDev(u, dev) { data.users[u.uid].profile.phone = packDev(dev, packDob(u.dob, u.jc, u.phone)); save(); },
    async acceptDevice(u, dev) { Object.assign(data.users[u.uid].profile, { deviceId: dev.id, sdev: dev, phone: packDob(u.dob, u.jc, u.phone) }); save(); },
    async lockAll(u, courses, vip, was) { const p = data.users[u.uid].profile; p.courses = (p.courses || []).filter((x) => !courses.includes(x)); p.vipTopics = (p.vipTopics || []).filter((x) => !vip.includes(x)); p.lockWas = was; save(); },
    async unlockAll(u) { const p = data.users[u.uid].profile; p.courses = [...new Set([...(p.courses || []), ...p.lockWas.courses])]; p.vipTopics = [...new Set([...(p.vipTopics || []), ...p.lockWas.vip])]; delete p.lockWas; save(); },
    async allowTwins(uids) { for (const u of uids) { const p = data.users[u].profile; p.twinOk = [...new Set([...(p.twinOk || []), ...uids.filter((x) => x !== u)])]; } save(); },
    async notify(uid, text, topicId) { const a = JSON.parse(localStorage.getItem('alo_nt') || '[]'); a.push({ id: 'n' + rid(), uid, text, topicId, read: false, createdAt: Date.now() }); localStorage.setItem('alo_nt', JSON.stringify(a)); },
    async myNotifications(uid) { return JSON.parse(localStorage.getItem('alo_nt') || '[]').filter((n) => n.uid === uid).sort((a, b) => b.createdAt - a.createdAt); },
    async markRead(id) { const a = JSON.parse(localStorage.getItem('alo_nt') || '[]'); a.forEach((n) => { if (n.id === id) n.read = true; }); localStorage.setItem('alo_nt', JSON.stringify(a)); },
    watchNotifications: (uid, cb) => watch(() => jget('alo_nt').filter((n) => n.uid === uid).sort((a, b) => b.createdAt - a.createdAt), cb),
    async sendHomework(items, message, due) {
      await wait(); const batch = rid(), a = jget('alo_nt');
      for (const x of items) {
        a.push({ id: 'n' + rid(), uid: x.uid, kind: 'hw', batch, topicId: x.topicId, title: x.title, message, ...(due ? { due } : {}), text: '📬 واجب منزلي جديد: ' + x.title, read: false, createdAt: Date.now() });
        if (x.grant) { const p = data.users[x.uid].profile; p.vipTopics = [...new Set([...(p.vipTopics || []), x.topicId])].filter((t) => t !== x.shut); }
      }
      jset('alo_nt', a); save();
    },
    async listHomework() { return jget('alo_nt').filter((n) => n.kind === 'hw').sort((a, b) => b.createdAt - a.createdAt); },
    async deleteHomework(rows) {
      const ids = rows.map((x) => x.id); jset('alo_nt', jget('alo_nt').filter((n) => !ids.includes(n.id)));
      for (const x of rows) if (x.revoke) { const p = data.users[x.uid].profile; p.vipTopics = (p.vipTopics || []).filter((t) => t !== x.topicId && t !== solId(x.topicId)); } save();
    },
    async openSol(rows) {
      const a = jget('alo_nt'), q = jget('alo_req');
      for (const x of rows) { const p = data.users[x.uid].profile; p.vipTopics = [...new Set([...(p.vipTopics || []), solId(x.topicId)])]; a.push({ id: 'n' + rid(), uid: x.uid, kind: 'sol', topicId: x.topicId, text: '✅ وافق الأستاذ على طلبك: الحل المفصل مفتوح لك الآن. ' + x.title, read: false, createdAt: Date.now() }); q.forEach((r) => { if (x.reqs.includes(r.id)) r.status = 'done'; }); }
      save(); jset('alo_nt', a); jset('alo_req', q);
    },
    async setDisc(items) {
      const a = jget('alo_nt');
      for (const x of items) {
        for (const [k, v] of Object.entries(x.set)) { const ks = k.split('.'), l = ks.pop(); let o = data.users[x.uid].profile; for (const s of ks) o = o[s] = o[s] || {}; if (v === null) delete o[l]; else o[l] = v; }
        if (x.text) a.push({ id: 'n' + rid(), uid: x.uid, kind: x.kind || 'warn', text: x.text, read: false, createdAt: Date.now() });
      }
      save(); jset('alo_nt', a);
    },
    async listClasses() { return jget('alo_cls').sort((a, b) => a.name.localeCompare(b.name, 'ar')); },
    async saveClass({ cid, name, level, stream, fid, roster }, uids) { const c = { cid: cid || rid(), name, level, stream, fid, roster }; jset('alo_cls', [...jget('alo_cls').filter((x) => x.cid !== c.cid), c]); uids.forEach((u) => { data.users[u].profile.clsName = name; }); save(); return c; },
    async deleteClass(c, uids) { jset('alo_cls', jget('alo_cls').filter((x) => x.cid !== c.cid)); uids.forEach((u) => Object.assign(data.users[u].profile, { cls: '', clsName: '' })); save(); },
    async setClass({ uid }, c, text) { Object.assign(data.users[uid].profile, { cls: c ? c.cid : '', clsName: c ? c.name : '' }); save(); if (text) jset('alo_nt', [...jget('alo_nt'), { id: 'n' + rid(), uid, kind: 'mark', keys: [], text, read: false, createdAt: Date.now() }]); },
    async listPapers(c) { return demoPapers.filter((p) => p.cid === c.cid); },
    async paperPage(id) { return demoPages.get(id); },
    async savePaper(c, term, k, patch, old) {
      const p = { st: [], so: [], ...old, ...patch, id: 'p_' + c.cid + term + k, cid: c.cid, term, k };
      for (const f of ['st', 'so']) if (patch[f]) p[f] = patch[f].map((x) => { const id = rid(); demoPages.set(id, x.bytes); return { id, w: x.w, h: x.h }; });
      demoPapers = [...demoPapers.filter((x) => x.id !== p.id), p];
    },
    async deletePaper(p) { demoPapers = demoPapers.filter((x) => x.id !== p.id); },
    async saveMarks(items) {
      const a = jget('alo_nt');
      for (const x of items) {
        const p = data.users[x.uid].profile, m = ((p.marks = p.marks || {})[x.term] = p.marks[x.term] || {});
        for (const [k, v] of Object.entries(x.set)) if (v === null) delete m[k]; else m[k] = v;
        if (x.text) a.push({ id: 'n' + rid(), uid: x.uid, kind: 'mark', term: x.term, keys: x.keys, text: x.text, read: false, createdAt: Date.now() });
      }
      save(); jset('alo_nt', a);
    },
    watchSubmissions: (cb) => watch(() => jget('alo_req').filter(isHwReq).sort((a, b) => b.createdAt - a.createdAt), cb),
    watchAsks: (cb) => watch(() => jget('alo_req').filter(isAskReq), cb),
    async shutVip(uid, ids) { const p = data.users[uid].profile; p.vipTopics = (p.vipTopics || []).filter((x) => !ids.includes(x)); save(); },
    async setVipTopics(uid, ids) { const p = data.users[uid].profile; p.vipTopics = [...new Set([...(p.vipTopics || []), ...ids])]; save(); },
    async syncVipIndex() { return 0; },
    async checkVip(code) { await wait(); if (code !== 'demo123') throw new Error('x'); },
    async listAllTopics() { await wait(); return sortT([...data.topics]); },
    async saveTopic(t) {
      const { id, ...rest } = t;
      if (id) { let i = data.topics.findIndex((x) => x.id === id); if (i < 0) i = data.topics.push({ id, createdAt: Date.now() }) - 1; data.topics[i] = { ...data.topics[i], ...rest, updatedAt: Date.now() }; save(); return id; }
      const nid = 't_' + Math.random().toString(36).slice(2, 9);
      data.topics.push({ id: nid, ...rest, createdAt: Date.now(), updatedAt: Date.now() }); save(); return nid;
    },
    async setNumbers(L) { for (const { id, no } of L) data.topics.find((t) => t.id === id).no = no; save(); },
    async deleteTopic(id) { data.topics = data.topics.filter((x) => x.id !== id); save(); },
    async createRequest(r) { const a = JSON.parse(localStorage.getItem('alo_req') || '[]'); a.push({ id: 'r' + rid(), ...r, status: 'new', createdAt: Date.now() }); localStorage.setItem('alo_req', JSON.stringify(a)); },
    async myRequests(uid) { return JSON.parse(localStorage.getItem('alo_req') || '[]').filter((x) => x.uid === uid); },
    async listRequests() { return JSON.parse(localStorage.getItem('alo_req') || '[]'); },
    async setRequestStatus(id, status) { const a = jget('alo_req'); a.forEach((x) => { if (x.id === id) x.status = status; }); jset('alo_req', a); },
    // ---- الاشتراك وأكواد التفعيل (تجريبي) ----
    async loadProgress(uid) { return JSON.parse(localStorage.getItem('alo_pg_' + uid) || 'null'); },
    async saveProgress(uid, p) { jset('alo_pg_' + uid, p); },
    async reportError(id, row) { const a = jget('alo_err'); if (!a.some((x) => x.id === id)) jset('alo_err', [{ id, ...row, at: Date.now() }, ...a]); },
    async listErrors() { return jget('alo_err'); },
    async clearErrors(ids) { jset('alo_err', jget('alo_err').filter((x) => !ids.includes(x.id))); },
    async startTrial(uid) { const pr = data.users[uid].profile; if (!pr.trialStart) { pr.trialStart = Date.now(); save(); } },
    async grantSub(uid, days) { const pr = data.users[uid].profile; const until = Math.max(pr.subUntil || 0, Date.now()) + days * 86400e3; pr.subUntil = until; save(); return until; },
    async setSubUntil(uid, until) { data.users[uid].profile.subUntil = until || 0; save(); },
    async genCodes(n, days) { const out = []; for (let i = 0; i < n; i++) { const code = randCode(); data.codes[code] = { code, days, used: false, usedBy: '', createdAt: Date.now() }; out.push(code); } save(); return out; },
    async listCodes() { await wait(); return Object.values(data.codes).sort((a, b) => (a.used === b.used ? b.createdAt - a.createdAt : (a.used ? 1 : -1))); },
    async redeemCode(uid, raw) {
      await wait();
      const code = (raw || '').trim().toUpperCase();
      const c = data.codes[code];
      if (!c) throw new Error('رمز غير صحيح');
      if (c.used) throw new Error('هذا الرمز مُستعمَل من قبل');
      const pr = data.users[uid].profile;
      const until = Math.max(pr.subUntil || 0, Date.now()) + (c.days || TERM_DAYS) * 86400e3;
      c.used = true; c.usedBy = uid; c.usedAt = Date.now(); pr.subUntil = until; pr.lastCode = code; save();
      return until;
    },
    resetDemo() { localStorage.removeItem('alo_nt'); localStorage.removeItem('alo_req'); localStorage.removeItem('alo_cls'); data = seed(); data.codes = data.codes || {}; save(); emit(); }
  };
}

export const backend = DEMO ? demoBackend() : await firebaseBackend();

// إشعار بموضوع منشور جديد لكل تلميذ مقبول تناسبه شعبته ومستواه. تعيد عدد من وصلهم. لا تفتح شيئا:
// الموضوع الذي بطلب يبقى مقفلا، والحصري لا يُعلن هنا بل يصل إشعاره إلى من يفتحه لهم الأستاذ
export async function announce(t, users) {
  if (t.access === 'vip' && !t.ask) return 0;
  const us = users.filter((u) => u.status === 'approved' && u.level === t.level && fitsStream(t.stream, u.stream) && (t.access !== 'course' || (u.courses || []).includes(t.course || 'functions')));
  for (const u of us) {
    await backend.notify(u.uid, '📘 موضوع جديد: ' + t.title + (t.ask ? '. افتحه واضغط «اطلب التفعيل».' : ''), t.id).catch(() => {});
  }
  return us.length;
}

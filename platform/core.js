// الطبقة المشتركة بين صفحة التلميذ وصفحة المشرف: الثوابت، عرض النصوص والرياضيات، وخلفية البيانات.
import { CONFIG } from './firebase-config.js';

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
export const LEVELS = { '3as': 'الثالثة ثانوي', '2as': 'الثانية ثانوي', '1as': 'الأولى ثانوي' };
export const KINDS = {
  exclusive: 'موضوع حصري',
  bac: 'بكالوريا',
  test: 'اختبار',
  devoir: 'فرض',
  serie: 'سلسلة تمارين'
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
export const COURSES = { functions: 'دورة الدوال الحصرية', sequences: 'دورة المتتاليات', complex: 'دورة الأعداد المركبة', probability: 'دورة الاحتمالات' };
export const VIP_EMAIL = 'vip@alostora.dz';
export const REQ_TYPES = { course: 'فتح دورة الدوال الحصرية', zoom: 'حصة خاصة عن بُعد (Zoom)', books: 'نسخة من مؤلفات الأستاذ', plan: 'خطة عمل ودراسة لوحدة من المنهج' };
export const streamsForLevel = (l) => (l === '1as' ? ['st1', 'lt1'] : ['sciences', 'maths', 'tech', 'gestion', 'lettres']);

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
  const lineCls = (l) => (/^\*\*\d+\)\*\*/.test(l) ? 'ln q1' : /^\s*(?:[أبجدهـو]|[a-z])\s*[–\-]\s/.test(l) ? 'ln q2' : 'ln');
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
  setTimeout(() => d.classList.add('out'), 3200);
  setTimeout(() => d.remove(), 3700);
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
  'permission-denied': 'ليست لديك صلاحية لهذا الإجراء.'
};
export const arErr = (e) => AUTH_ERRORS[e && (e.code || e.message)] || (e && e.message) || 'حدث خطأ غير متوقع.';

/* ---------- خلفية Firebase ---------- */
async function firebaseBackend() {
  const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
  const [{ initializeApp, deleteApp }, A, S] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
  ]);
  const app = initializeApp(CONFIG);
  const auth = A.getAuth(app);
  const db = S.getFirestore(app);
  const ms = (v) => (v && v.toMillis ? v.toMillis() : v || 0);
  const prof = (d) => (d.exists() ? { uid: d.id, ...d.data(), createdAt: ms(d.data().createdAt) } : null);
  const topic = (d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt), updatedAt: ms(d.data().updatedAt) });
  const sortT = (a) => a.sort((x, y) => (y.order || 0) - (x.order || 0) || y.createdAt - x.createdAt);
  // فهرس خفيف (عنوان فقط) للمواضيع الحصرية ليرى التلميذ أنّها موجودة ومقفلة دون محتواها
  const mirror = async (id, t) => {
    const ref = S.doc(db, 'vipIndex', id);
    if (t.access === 'vip') await S.setDoc(ref, { title: t.title || '', stream: t.stream, level: t.level, kind: t.kind || 'serie', year: t.year || '', term: t.term || '', order: t.order || 0, published: t.published === true, access: 'vip' });
    else { try { await S.deleteDoc(ref); } catch (e) { /* لا شيء */ } }
  };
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
    async getProfile(uid) { return prof(await S.getDoc(S.doc(db, 'users', uid))); },
    async isAdmin(uid) { try { return (await S.getDoc(S.doc(db, 'admins', uid))).exists(); } catch (e) { return false; } },
    async listUsers() {
      const s = await S.getDocs(S.collection(db, 'users'));
      return s.docs.map(prof).sort((a, b) => b.createdAt - a.createdAt);
    },
    setStatus: (uid, status) => S.updateDoc(S.doc(db, 'users', uid), { status }),
    async listTopicsForStudent(p) {
      const col = S.collection(db, 'topics');
      const mk = (st, ac) => S.getDocs(S.query(col, S.where('published', '==', true), S.where('level', '==', p.level), S.where('stream', '==', st), S.where('access', '==', ac)));
      const mkI = (st) => S.getDocs(S.query(S.collection(db, 'vipIndex'), S.where('published', '==', true), S.where('level', '==', p.level), S.where('stream', '==', st)));
      const sts = streamsFor(p.stream);
      // الشعب الإضافية (sci/mt) لا تُسقط القائمة كلها إن لم تُحدَّث قواعد Firestore بعد
      const ok = (pr, st) => (st === p.stream || st === 'all' ? pr : pr.catch(() => ({ docs: [] })));
      const jobs = sts.map((st) => ok(mk(st, 'free'), st));
      for (const c of (p.courses || [])) {
        const mc = (st) => S.getDocs(S.query(col, S.where('published', '==', true), S.where('level', '==', p.level), S.where('stream', '==', st), S.where('access', '==', 'course'), S.where('course', '==', c)));
        sts.forEach((st) => jobs.push(ok(mc(st), st)));
      }
      const [rs, ix] = await Promise.all([Promise.all(jobs), Promise.all(sts.map((st) => ok(mkI(st), st)))]);
      // الحصريات: القائمة تظهر للجميع (عناوين فقط)، والمحتوى لا يُقرأ إلا للمواضيع التي فتحها الأستاذ لهذا التلميذ
      const mine = new Set(p.vipTopics || []);
      const vips = await Promise.all(ix.flatMap((r) => r.docs).map(async (d) => {
        if (mine.has(d.id)) { try { const g = await S.getDoc(S.doc(db, 'topics', d.id)); if (g.exists()) return topic(g); } catch (e) { /* يبقى مقفلًا */ } }
        return { id: d.id, ...d.data(), access: 'vip', locked: true, statement: '', solution: '', createdAt: 0, updatedAt: 0 };
      }));
      return sortT([...rs.flatMap((r) => r.docs).map(topic), ...vips]);
    },
    // فتح/سحب دورة عن بعد من لوحة المشرف (المشرف مسجَّل دخوله، فلا حاجة لكلمة سر)
    setCourse: (uid, course, on) => S.updateDoc(S.doc(db, 'users', uid), { courses: on ? S.arrayUnion(course) : S.arrayRemove(course) }),
    // قفل الحساب على جهاز واحد: يُربط عند أول دخول بعد القبول، ويفرّغه المشرف
    bindDevice: (uid, deviceId) => S.updateDoc(S.doc(db, 'users', uid), { deviceId }),
    resetDevice: (uid) => S.updateDoc(S.doc(db, 'users', uid), { deviceId: '' }),
    // إشعارات داخل المنصة
    notify: (uid, text) => S.addDoc(S.collection(db, 'notifications'), { uid, text, read: false, createdAt: S.serverTimestamp() }),
    async myNotifications(uid) {
      const s = await S.getDocs(S.query(S.collection(db, 'notifications'), S.where('uid', '==', uid)));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt);
    },
    markRead: (id) => S.updateDoc(S.doc(db, 'notifications', id), { read: true }),
    // الأستاذ يدخل رمزه السري على جهاز التلميذ: يُفتح حسابه مؤقتًا في تطبيق ثانوي ويُمنح التلميذ الدورة، ولا يُحفظ الرمز
    async grantCourse(uid, adminEmail, pin, on = true, course = 'functions') {
      const a2 = initializeApp(CONFIG, 'grant' + Date.now());
      try {
        const au = A.getAuth(a2);
        await A.signInWithEmailAndPassword(au, adminEmail, pin);
        await S.updateDoc(S.doc(S.getFirestore(a2), 'users', uid), { courses: on ? S.arrayUnion(course) : S.arrayRemove(course) });
        await A.signOut(au);
      } finally { await deleteApp(a2); }
    },
    // الأستاذ يكتب الرمز فقط على جهاز التلميذ؛ الرمز هو كلمة سر حساب المنح في Firebase ولا يُخزَّن في الموقع
    async grantTopics(uid, code, ids) {
      const a2 = initializeApp(CONFIG, 'vip' + Date.now());
      try {
        const au = A.getAuth(a2);
        await A.signInWithEmailAndPassword(au, VIP_EMAIL, code);
        await S.updateDoc(S.doc(S.getFirestore(a2), 'users', uid), { vipTopics: S.arrayUnion(...ids) });
        await A.signOut(au);
      } finally { await deleteApp(a2); }
    },
    revokeVip: (uid) => S.updateDoc(S.doc(db, 'users', uid), { vipTopics: [] }),
    // فتح مجموعة مواضيع حصرية لتلميذ عن بعد من لوحة المشرف
    setVipTopics: (uid, ids) => S.updateDoc(S.doc(db, 'users', uid), { vipTopics: S.arrayUnion(...ids) }),
    async syncVipIndex() {
      const all = (await S.getDocs(S.collection(db, 'topics'))).docs.map(topic);
      let n = 0;
      for (const t of all) { await mirror(t.id, t); if (t.access === 'vip') n++; }
      return n;
    },
    async checkVip(code) {
      const a2 = initializeApp(CONFIG, 'chk' + Date.now());
      try { const au = A.getAuth(a2); await A.signInWithEmailAndPassword(au, VIP_EMAIL, code); await A.signOut(au); } finally { await deleteApp(a2); }
    },
    async listAllTopics() { return sortT((await S.getDocs(S.collection(db, 'topics'))).docs.map(topic)); },
    async saveTopic(t) {
      const { id, ...data } = t;
      data.updatedAt = S.serverTimestamp();
      if (id) { await S.setDoc(S.doc(db, 'topics', id), data, { merge: true }); const g = await S.getDoc(S.doc(db, 'topics', id)); await mirror(id, g.data()); return id; }
      data.createdAt = S.serverTimestamp();
      const nid = (await S.addDoc(S.collection(db, 'topics'), data)).id;
      await mirror(nid, data);
      return nid;
    },
    async deleteTopic(id) { await S.deleteDoc(S.doc(db, 'topics', id)); try { await S.deleteDoc(S.doc(db, 'vipIndex', id)); } catch (e) { /* لا شيء */ } },
    async createRequest(r) { return (await S.addDoc(S.collection(db, 'requests'), { ...r, status: 'new', createdAt: S.serverTimestamp() })).id; },
    async myRequests(uid) { const s = await S.getDocs(S.query(S.collection(db, 'requests'), S.where('uid', '==', uid))); return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt); },
    async listRequests() { const s = await S.getDocs(S.collection(db, 'requests')); return s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt); },
    setRequestStatus: (id, status) => S.updateDoc(S.doc(db, 'requests', id), { status })
  };
}

/* ---------- خلفية تجريبية (localStorage) ---------- */
function demoBackend() {
  const KEY = 'alostora_platform_demo_v1';
  const now = Date.now();
  const sample = (id, o) => ({ id, published: true, order: 0, createdAt: now - o.age * 3600e3, updatedAt: now, statementUrl: '', solutionUrl: '', ...o });
  const seed = () => ({
    session: null,
    users: {
      u_admin: { email: 'admin@demo.dz', pw: 'demo123', admin: true, profile: { name: 'المشرف (تجريبي)', phone: '', stream: 'maths', level: '3as', status: 'approved', createdAt: now - 99 * 3600e3 } },
      u_sci: { email: 'tilmidh@demo.dz', pw: 'demo123', profile: { name: 'تلميذ تجريبي', phone: '0550000000', stream: 'sciences', level: '3as', status: 'approved', createdAt: now - 50 * 3600e3 } },
      u_new: { email: 'jadid@demo.dz', pw: 'demo123', profile: { name: 'تلميذة جديدة', phone: '0660000000', stream: 'sciences', level: '3as', status: 'pending', createdAt: now - 2 * 3600e3 } },
      u_mt: { email: 'riyadiyat@demo.dz', pw: 'demo123', profile: { name: 'تلميذ رياضيات', phone: '', stream: 'maths', level: '3as', status: 'pending', createdAt: now - 5 * 3600e3 } }
    },
    topics: [
      sample('t1', { age: 3, title: 'موضوع حصري: دراسة دالة أسية ومتتالية', stream: 'sciences', level: '3as', kind: 'exclusive', year: '2027', term: 't1', order: 3,
        statement: '## التمرين الأول\n\nنعتبر الدالة $f$ المعرّفة على $\\mathbb{R}$ بـ $f(x)=(x-1)e^{x}$.\n\n1. احسب $\\lim_{x\\to -\\infty} f(x)$ و $\\lim_{x\\to +\\infty} f(x)$.\n2. ادرس اتجاه تغيّر الدالة $f$ ثم شكّل جدول تغيراتها.\n3. اكتب معادلة المماس عند النقطة ذات الفاصلة $0$.\n\n## التمرين الثاني\n\nالمتتالية $(u_n)$ معرّفة بـ $u_0=2$ و $u_{n+1}=\\dfrac{1}{2}u_n+3$.\n\n- بيّن أنّ $u_n<6$ من أجل كل عدد طبيعي $n$.\n- استنتج اتجاه تغيّر المتتالية ثم تقاربها.',
        solution: '## حل التمرين الأول\n\n**1)** لدينا $\\lim_{x\\to+\\infty}(x-1)e^{x}=+\\infty$.\n\nومن أجل $x\\to-\\infty$ نكتب $f(x)=xe^{x}-e^{x}$ ومنه $\\lim_{x\\to-\\infty}f(x)=0$.\n\n**2)** الدالة قابلة للاشتقاق و $f\'(x)=e^{x}+(x-1)e^{x}=xe^{x}$.\n\nإذن $f\'(x)$ من إشارة $x$: الدالة متناقصة تمامًا على $]-\\infty;0]$ ومتزايدة تمامًا على $[0;+\\infty[$.\n\n**3)** $f(0)=-1$ و $f\'(0)=0$ ومنه المماس: $y=-1$.\n\n## حل التمرين الثاني\n\nبالتراجع: $u_0=2<6$، ولو كان $u_n<6$ فإن $u_{n+1}<\\dfrac{6}{2}+3=6$.' }),
      sample('t2', { age: 20, title: 'بكالوريا 2025 (الدورة الأولى): الدوال اللوغاريتمية', stream: 'sciences', level: '3as', kind: 'bac', year: '2025', term: 't3', order: 2,
        statement: 'نعتبر الدالة $g(x)=\\ln(x)-\\dfrac{1}{x}$ على المجال $]0;+\\infty[$.\n\n1. ادرس تغيرات $g$.\n2. بيّن أن المعادلة $g(x)=0$ تقبل حلًّا وحيدًا $\\alpha$ في $[1;2]$.',
        solution: '$g\'(x)=\\dfrac{1}{x}+\\dfrac{1}{x^{2}}>0$ إذن $g$ متزايدة تمامًا.\n\n$g(1)=-1<0$ و $g(2)=\\ln 2-\\dfrac12>0$ ومنه حسب مبرهنة القيم المتوسطة يوجد حل وحيد $\\alpha$.' }),
      sample('t3', { age: 40, title: 'سلسلة تمارين: النهايات والاستمرارية', stream: 'all', level: '3as', kind: 'serie', year: '', term: 't1', order: 1,
        statement: 'احسب النهايات التالية:\n\n- $\\lim_{x\\to 2}\\dfrac{x^{2}-4}{x-2}$\n- $\\lim_{x\\to+\\infty}\\left(\\sqrt{x^{2}+x}-x\\right)$',
        solution: 'الأولى: $\\dfrac{x^{2}-4}{x-2}=x+2\\to 4$.\n\nالثانية: بالضرب في المرافق نجد النهاية $\\dfrac{1}{2}$.' }),
      sample('t4', { age: 6, title: 'موضوع حصري: الاحتمالات والأعداد المركبة', stream: 'maths', level: '3as', kind: 'exclusive', year: '2027', term: 't1', order: 3, statement: 'نص تجريبي لشعبة الرياضيات.', solution: 'حل تجريبي.' }),
      sample('t5', { age: 8, title: 'فرض الفصل الأول: المتتاليات', stream: 'sciences', level: '2as', kind: 'devoir', year: '2027', term: 't1', order: 1, statement: 'تجريبي لمستوى آخر.', solution: 'تجريبي.' })
    ]
  });
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } };
  let data = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(data));
  save();
  const listeners = [];
  const emit = () => listeners.forEach((cb) => cb(data.session ? { uid: data.session, email: data.users[data.session].email } : null));
  const wait = () => new Promise((r) => setTimeout(r, 120));
  const prof = (uid) => (data.users[uid] ? { uid, email: data.users[uid].email, ...data.users[uid].profile } : null);
  const sortT = (a) => a.sort((x, y) => (y.order || 0) - (x.order || 0) || y.createdAt - x.createdAt);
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
    async getProfile(uid) { await wait(); return prof(uid); },
    async isAdmin(uid) { return !!(data.users[uid] && data.users[uid].admin); },
    async listUsers() { await wait(); return Object.keys(data.users).filter((u) => !data.users[u].admin).map(prof).sort((a, b) => b.createdAt - a.createdAt); },
    async setStatus(uid, status) { data.users[uid].profile.status = status; save(); },
    async listTopicsForStudent(p) {
      await wait();
      const mine = new Set(p.vipTopics || []);
      return sortT(data.topics.filter((t) => t.published && t.level === p.level && fitsStream(t.stream, p.stream) && (((t.access || 'free') === 'free') || (t.access === 'vip') || (t.access === 'course' && (p.courses || []).includes(t.course || 'functions'))))
        .map((t) => (t.access === 'vip' && !mine.has(t.id) ? { ...t, locked: true, statement: '', solution: '' } : t)));
    },
    async setCourse(uid, course, on) { const pr = data.users[uid].profile; const st = new Set(pr.courses || []); on ? st.add(course) : st.delete(course); pr.courses = [...st]; save(); },
    async bindDevice(uid, deviceId) { data.users[uid].profile.deviceId = deviceId; save(); },
    async resetDevice(uid) { data.users[uid].profile.deviceId = ''; save(); },
    async notify(uid, text) { const a = JSON.parse(localStorage.getItem('alo_nt') || '[]'); a.push({ id: 'n' + Date.now(), uid, text, read: false, createdAt: Date.now() }); localStorage.setItem('alo_nt', JSON.stringify(a)); },
    async myNotifications(uid) { return JSON.parse(localStorage.getItem('alo_nt') || '[]').filter((n) => n.uid === uid).sort((a, b) => b.createdAt - a.createdAt); },
    async markRead(id) { const a = JSON.parse(localStorage.getItem('alo_nt') || '[]'); a.forEach((n) => { if (n.id === id) n.read = true; }); localStorage.setItem('alo_nt', JSON.stringify(a)); },
    async grantCourse(uid, email, pin, on = true, course = 'functions') {
      await wait();
      if (pin !== 'demo123') throw new Error('الرمز السري غير صحيح');
      const pr = data.users[uid].profile; const s = new Set(pr.courses || []); on ? s.add(course) : s.delete(course); pr.courses = [...s]; save();
    },
    async grantTopics(uid, code, ids) {
      await wait();
      if (code !== 'demo123') throw new Error('الرمز غير صحيح');
      const pr = data.users[uid].profile; pr.vipTopics = [...new Set([...(pr.vipTopics || []), ...ids])]; save();
    },
    async revokeVip(uid) { data.users[uid].profile.vipTopics = []; save(); },
    async setVipTopics(uid, ids) { const p = data.users[uid].profile; p.vipTopics = [...new Set([...(p.vipTopics || []), ...ids])]; save(); },
    async syncVipIndex() { return 0; },
    async checkVip(code) { await wait(); if (code !== 'demo123') throw new Error('x'); },
    async listAllTopics() { await wait(); return sortT([...data.topics]); },
    async saveTopic(t) {
      const { id, ...rest } = t;
      if (id) { const i = data.topics.findIndex((x) => x.id === id); data.topics[i] = { ...data.topics[i], ...rest, updatedAt: Date.now() }; save(); return id; }
      const nid = 't_' + Math.random().toString(36).slice(2, 9);
      data.topics.push({ id: nid, ...rest, createdAt: Date.now(), updatedAt: Date.now() }); save(); return nid;
    },
    async deleteTopic(id) { data.topics = data.topics.filter((x) => x.id !== id); save(); },
    async createRequest(r) { const a = JSON.parse(localStorage.getItem('alo_req') || '[]'); a.push({ id: 'r' + Date.now(), ...r, status: 'new', createdAt: Date.now() }); localStorage.setItem('alo_req', JSON.stringify(a)); },
    async myRequests(uid) { return JSON.parse(localStorage.getItem('alo_req') || '[]').filter((x) => x.uid === uid); },
    async listRequests() { return JSON.parse(localStorage.getItem('alo_req') || '[]'); },
    async setRequestStatus() {},
    resetDemo() { data = seed(); save(); emit(); }
  };
}

export const backend = DEMO ? demoBackend() : await firebaseBackend();

// جهة المشرف: كل إشعار تكتبه المنصة (قبول، موضوع، واجب...) يُرسل أيضا إلى هواتف أصحابه.
// الإرسال من متصفح الأستاذ نفسه بحساب Google صاحب مشروع Firebase: لا خادم، ولا كلفة، ولا مفتاح سري في الموقع.
// إذن Google يدوم ساعة ويبقى في ذاكرة الصفحة فقط. قبله تنتظر الإشعارات في هذا الجهاز ويظهر شريط «أرسلها الآن».
import { backend, toast, arErr, esc } from './core.js?v=publish13';

const Q = 'alo-push-queue', DAY = 86400e3;
const CONSOLE = 'https://console.firebase.google.com/project/alostora-platform/authentication/providers';
const FCM_API = 'https://console.cloud.google.com/apis/library/fcm.googleapis.com?project=alostora-platform';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const read = () => { try { return JSON.parse(localStorage.getItem(Q)) || []; } catch (e) { return []; } };
const write = (a) => { try { localStorage.setItem(Q, JSON.stringify(a)); } catch (e) { /* ممتلئ */ } };
const lock = (n, fn) => (navigator.locks ? navigator.locks.request(n, fn) : fn());
const drop = (keys) => lock('alo-push-q', () => write(read().filter((x) => !keys.has(x.key))));
let token = '', until = 0, timer = 0, busy = false, note = '', email = '', consent = false, other = false;
const ready = () => !!token && Date.now() < until;

// core.js يعلن كل إشعار كُتب في قاعدة البيانات: [{ uid, title, body, url }]
document.addEventListener('alo-push', (e) => {
  const at = Date.now(), add = e.detail.map((x) => ({ ...x, at, key: at + '-' + Math.random().toString(36).slice(2) }));
  Promise.resolve(lock('alo-push-q', () => write([...read(), ...add]))).then(() => { clearTimeout(timer); timer = setTimeout(work, 900); });
});

const post = (to, m) => fetch(backend.fcmUrl, {
  method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
  body: JSON.stringify({ message: { token: to, data: { title: m.title, body: m.body.slice(0, 300), url: m.url, tag: m.key }, webpush: { headers: { Urgency: 'high', TTL: String(3 * 86400) } } } })
});
// تعيد: sent وصل إلى خدمة الإشعارات، gone جهاز ألغى الإشعارات، auth يلزم إذن Google، deny رفض Google الإرسال والسبب في note، wait يعاد لاحقا
async function send(to, m) {
  let r; try { r = await post(to, m); } catch (e) { return 'wait'; }
  if (r.ok) return 'sent';
  if (r.status === 401 || r.status === 403) {
    const t = await r.text();
    if (/SENDER_ID_MISMATCH/.test(t)) return 'gone';
    if (r.status === 401 && !/THIRD_PARTY_AUTH_ERROR/.test(t)) { token = ''; return 'auth'; }
    await refused(t); return 'deny';
  }
  if (r.status === 404) return 'gone';
  if (r.status === 400) return /registration token/i.test(await r.text()) ? 'gone' : 'bad';
  return 'wait';
}

// Google يذكر سبب الرفض في الرد: لكل سبب علاج مختلف
const noScope = () => { token = ''; consent = true; return `لم تُؤشَّر خانة إذن إرسال الإشعارات${email ? ` للحساب ${mail()}` : ''}. أعد المحاولة وأشّر الخانة في نافذة Google.`; };
const mail = () => `<bdi dir="ltr">${esc(email)}</bdi>`;
async function refused(t) {
  if (/SERVICE_DISABLED|has not been used in project/.test(t)) note = `خدمة إرسال الإشعارات متوقفة في مشروعك. <a href="${FCM_API}" target="_blank" rel="noopener">افتح صفحتها</a> واضغط Enable (Activer)، وانتظر دقيقتين، ثم أعد المحاولة.`;
  else if (/SCOPE_INSUFFICIENT|insufficient authentication scopes/i.test(t)) note = noScope();
  else if (/cloudmessaging\.messages\.create|IAM_PERMISSION_DENIED/.test(t)) {
    if (other) return; // عدة رسائل رُفضت معا: يكفي فك الربط مرة
    token = ''; other = true;
    note = `الحساب ${email ? mail() : 'الذي اخترته'} لا يملك مشروع alostora-platform. اختر الحساب الذي تفتح به Firebase.`;
    await backend.googleForget().catch(() => {});
  } else {
    let e = {}; try { e = JSON.parse(t).error || {}; } catch (x) { /* رد غير مفهوم */ }
    note = `رفض Google الإرسال${email ? ` من الحساب ${mail()}` : ''}. أرسل صورة هذه الرسالة: <bdi dir="ltr">${esc(String(e.message || t).slice(0, 220))}</bdi>`;
  }
}

// يرسل ما ينتظر. من لم يفعّل الإشعارات على جهازه يرى إشعاره داخل المنصة فقط، فلا يبقى في الانتظار
const work = () => lock('alo-push-work', async () => {
  const all = read(), old = all.filter((x) => Date.now() - x.at > 2 * DAY), q = all.filter((x) => !old.includes(x));
  if (old.length) await drop(new Set(old.map((x) => x.key)));
  if (!q.length) { note = ''; return paint(); }
  let dev; try { dev = await backend.pushDevices([...new Set(q.map((x) => x.uid))]); } catch (e) { return paint(); }
  await drop(new Set(q.filter((x) => !dev[x.uid]).map((x) => x.key)));
  const L = q.filter((x) => dev[x.uid]);
  if (!L.length || !ready()) return paint(L.length);
  busy = true; note = ''; paint(L.length);
  let sent = 0, stop = ''; const jobs = L.slice(), done = new Set();
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let m; !stop && (m = jobs.shift());) {
      const rs = [];
      for (const d of dev[m.uid]) {
        const r = await send(d, m); rs.push(r);
        if (r === 'gone') backend.dropPush(d).catch(() => {});
        if (r === 'auth' || r === 'deny') { stop = r; break; }
      }
      // وصل إلى جهاز واحد على الأقل، أو لا فائدة من إعادته
      if (rs.includes('sent')) sent++;
      if (rs.includes('sent') || !rs.some((r) => ['auth', 'deny', 'wait'].includes(r))) done.add(m.key);
    }
  }));
  await drop(done); busy = false;
  if (sent) toast(`🔔 أُرسل ${sent === 1 ? 'إشعار واحد' : sent === 2 ? 'إشعاران' : 'إشعارات عددها ' + sent} إلى هواتف التلاميذ`, 'ok');
  paint(L.length - done.size);
});

// أي حساب اختير، وهل أُشّرت خانة الإذن؟ إن تعذر الجواب نكمل، والإرسال نفسه يبيّن السبب
const about = (t) => fetch('https://oauth2.googleapis.com/tokeninfo', { method: 'POST', body: new URLSearchParams({ access_token: t }) }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

// يُستدعى مباشرة من الضغطة: المتصفح يمنع النافذة إن سبقها انتظار
async function connect() {
  try {
    const t = await backend.googleToken(consent), i = await about(t);
    email = i.email || ''; other = false;
    if (i.scope && !i.scope.split(' ').includes(SCOPE)) { note = noScope(); return false; }
    token = t; until = Date.now() + 55 * 60e3; consent = false; note = ''; return true;
  } catch (e) {
    const c = (e && e.code) || '';
    if (/popup-closed|cancelled-popup/.test(c)) note = 'أُغلقت نافذة Google قبل أن تكتمل. أعد المحاولة.';
    else if (/popup-blocked/.test(c)) note = 'منع المتصفح نافذة Google. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.';
    else if (/operation-not-allowed/.test(c)) note = `فعّل Google أولًا في <a href="${CONSOLE}" target="_blank" rel="noopener">إعدادات Firebase</a>، ثم أعد المحاولة.`;
    else if (/user-mismatch/.test(c)) { await backend.googleForget().catch(() => {}); note = 'هذا غير الحساب المربوط من قبل. فُكّ الربط القديم، فأعد المحاولة واختر الحساب الذي تفتح به Firebase.'; }
    else { note = 'لم يكتمل الربط بحساب Google.'; toast(arErr(e), 'err'); }
    return false;
  }
}

function paint(n = 0) {
  let b = document.getElementById('pushbar');
  if (!n && !busy) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'pushbar'; b.className = 'pushbar'; b.setAttribute('role', 'status'); document.body.append(b); }
  b.innerHTML = busy ? '<span>🔔 جارٍ الإرسال إلى الهواتف…</span>'
    : `<span>🔔 ${n === 1 ? 'إشعار واحد ينتظر' : n === 2 ? 'إشعاران ينتظران' : n + (n < 11 ? ' إشعارات تنتظر' : ' إشعارًا ينتظر')} الإرسال إلى هواتف التلاميذ.${note ? `<small>${note}</small>` : ''}</span><button class="btn sm pri" type="button">${other ? 'اختر حسابًا آخر' : 'أرسلها الآن'}</button>`;
  const x = b.querySelector('button');
  if (x) x.addEventListener('click', async () => { x.disabled = true; if (!ready()) await connect(); await work(); });
}
// ما بقي من زيارة سابقة
export const resumePush = () => { if (backend.mode !== 'demo' && read().length) work(); };

/* بطاقة «نظرة عامة»: عدد الأجهزة، وتجربة على جهاز الأستاذ نفسه */
export async function pushPane(el, uid) {
  if (backend.mode === 'demo') { el.innerHTML = ''; return; }
  let n; try { n = await backend.countPush(); } catch (e) { n = -1; }
  if (!el.isConnected) return;
  el.innerHTML = `<div class="panel pushp"><h3>🔔 إشعارات الهاتف</h3>
    <p>${n < 0 ? 'لم تُنشر قواعد Firestore الجديدة بعد، لذلك لا يستطيع التلاميذ تفعيل الإشعارات.' : n ? `الأجهزة التي فعّلت الإشعارات: <b>${n}</b>` : 'لم يفعّل أي جهاز الإشعارات بعد.'}</p>
    ${ready() ? `<p>✓ حساب Google المربوط: ${email ? mail() : 'جاهز للإرسال'}</p>` : ''}
    <p class="help">اربط حساب Google صاحب مشروع Firebase، ثم أرسل إشعارًا إلى هذا الجهاز لتتأكد. يُطلب الربط مرة كل ساعة عند الإرسال.</p>
    <div class="bar"><button class="btn ${ready() ? '' : 'pri'}" type="button" data-p="g">${ready() ? 'غيّر حساب Google' : 'اربط حساب Google'}</button><button class="btn ${ready() ? 'pri' : ''}" type="button" data-p="t" ${ready() && n >= 0 ? '' : 'disabled'}>أرسل إشعارًا تجريبيًّا إلى هذا الجهاز</button></div>
    <div class="err" ${note ? '' : 'hidden'}>${note}</div></div>`;
  const on = (k, fn) => el.querySelector(`[data-p=${k}]`).addEventListener('click', async (e) => { e.target.disabled = true; await fn(); pushPane(el, uid); });
  on('g', async () => {
    if (ready()) { token = ''; note = ''; await backend.googleForget().catch(() => {}); return; } // ثم «اربط حساب Google» من جديد
    if (await connect()) work();
  });
  on('t', async () => {
    try {
      const { enablePush } = await import('./push.js');
      const r = await send(await enablePush(uid), { title: 'منصة الأسطورة', body: 'هذا إشعار تجريبي. هكذا تصل إشعاراتك إلى التلاميذ ✅', url: '#/', key: 'test' + Date.now() });
      if (r !== 'deny') note = r === 'sent' ? '' : 'لم يُرسل الإشعار. أعد المحاولة بعد قليل.';
      if (r === 'sent') toast('أُرسل الإشعار، وسيظهر على هذا الجهاز خلال ثوانٍ', 'ok');
    } catch (e) { note = e.message; }
  });
}

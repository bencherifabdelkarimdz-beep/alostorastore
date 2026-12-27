// جهة المشرف: كل إشعار تكتبه المنصة (قبول، موضوع، واجب...) يُرسل أيضا إلى هواتف أصحابه.
// الإرسال من متصفح الأستاذ نفسه بحساب Google صاحب مشروع Firebase: لا خادم، ولا كلفة، ولا مفتاح سري في الموقع.
// إذن Google يدوم ساعة ويبقى في ذاكرة الصفحة فقط. قبله تنتظر الإشعارات في هذا الجهاز ويظهر شريط «أرسلها الآن».
import { backend, toast, arErr } from './core.js?v=publish6';

const Q = 'alo-push-queue', DAY = 86400e3;
const CONSOLE = 'https://console.firebase.google.com/project/alostora-platform/authentication/providers';
const read = () => { try { return JSON.parse(localStorage.getItem(Q)) || []; } catch (e) { return []; } };
const write = (a) => { try { localStorage.setItem(Q, JSON.stringify(a)); } catch (e) { /* ممتلئ */ } };
const lock = (n, fn) => (navigator.locks ? navigator.locks.request(n, fn) : fn());
const drop = (keys) => lock('alo-push-q', () => write(read().filter((x) => !keys.has(x.key))));
let token = '', until = 0, timer = 0, busy = false, note = '';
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
// تعيد: sent وصل إلى خدمة الإشعارات، gone جهاز ألغى الإشعارات، auth يلزم إذن Google، deny الحساب ليس صاحب المشروع، wait يعاد لاحقا
async function send(to, m) {
  let r; try { r = await post(to, m); } catch (e) { return 'wait'; }
  if (r.ok) return 'sent';
  if (r.status === 401) { token = ''; return 'auth'; }
  if (r.status === 403) { const t = await r.text(); if (/SENDER_ID_MISMATCH/.test(t)) return 'gone'; token = ''; return 'deny'; }
  if (r.status === 404) return 'gone';
  if (r.status === 400) return /registration token/i.test(await r.text()) ? 'gone' : 'bad';
  return 'wait';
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
  note = stop === 'deny' ? 'حساب Google الذي اخترته ليس صاحب مشروع Firebase، أو لم تُؤشَّر خانة الإذن. أعد المحاولة بالحساب الصحيح.' : '';
  paint(L.length - done.size);
});

// يُستدعى مباشرة من الضغطة: المتصفح يمنع النافذة إن سبقها انتظار
async function connect() {
  try { token = await backend.googleToken(); until = Date.now() + 55 * 60e3; note = ''; return true; } catch (e) {
    const c = (e && e.code) || '';
    if (/popup-closed|cancelled-popup/.test(c)) note = 'أُغلقت نافذة Google قبل أن تكتمل. أعد المحاولة.';
    else if (/popup-blocked/.test(c)) note = 'منع المتصفح نافذة Google. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.';
    else if (/operation-not-allowed/.test(c)) note = `فعّل Google أولًا في <a href="${CONSOLE}" target="_blank" rel="noopener">إعدادات Firebase</a>، ثم أعد المحاولة.`;
    else if (/user-mismatch/.test(c)) note = 'اختر حساب Google نفسه الذي ربطته أول مرة.';
    else { note = 'لم يكتمل الربط بحساب Google.'; toast(arErr(e), 'err'); }
    return false;
  }
}

function paint(n = 0) {
  let b = document.getElementById('pushbar');
  if (!n && !busy) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'pushbar'; b.className = 'pushbar'; b.setAttribute('role', 'status'); document.body.append(b); }
  b.innerHTML = busy ? '<span>🔔 جارٍ الإرسال إلى الهواتف…</span>'
    : `<span>🔔 ${n === 1 ? 'إشعار واحد ينتظر' : n === 2 ? 'إشعاران ينتظران' : n + (n < 11 ? ' إشعارات تنتظر' : ' إشعارًا ينتظر')} الإرسال إلى هواتف التلاميذ.${note ? `<small>${note}</small>` : ''}</span><button class="btn sm pri" type="button">أرسلها الآن</button>`;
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
    <p class="help">اربط حساب Google صاحب مشروع Firebase، ثم أرسل إشعارًا إلى هذا الجهاز لتتأكد. يُطلب الربط مرة كل ساعة عند الإرسال.</p>
    <div class="bar"><button class="btn ${ready() ? '' : 'pri'}" type="button" data-p="g">${ready() ? '✓ حساب Google مربوط' : 'اربط حساب Google'}</button><button class="btn ${ready() ? 'pri' : ''}" type="button" data-p="t" ${ready() && n >= 0 ? '' : 'disabled'}>أرسل إشعارًا تجريبيًّا إلى هذا الجهاز</button></div>
    <div class="err" ${note ? '' : 'hidden'}>${note}</div></div>`;
  const on = (k, fn) => el.querySelector(`[data-p=${k}]`).addEventListener('click', async (e) => { e.target.disabled = true; await fn(); pushPane(el, uid); });
  on('g', async () => { if (await connect()) work(); });
  on('t', async () => {
    try {
      const { enablePush } = await import('./push.js');
      const r = await send(await enablePush(uid), { title: 'منصة الأسطورة', body: 'هذا إشعار تجريبي. هكذا تصل إشعاراتك إلى التلاميذ ✅', url: '#/', key: 'test' + Date.now() });
      note = r === 'deny' ? 'حساب Google هذا ليس صاحب مشروع Firebase، أو لم تُؤشَّر خانة الإذن. اربط الحساب الصحيح.' : r === 'sent' ? '' : 'لم يُرسل الإشعار. أعد المحاولة بعد قليل.';
      if (r === 'sent') toast('أُرسل الإشعار، وسيظهر على هذا الجهاز خلال ثوانٍ', 'ok');
    } catch (e) { note = e.message; }
  });
}

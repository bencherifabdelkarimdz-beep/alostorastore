// ترخيص GSM Flexy Pro — تجربة يومين بكل الصلاحيات ثم تفعيل بكود موقّع (ECDSA P-384).
// المفتاح العامّ فقط مُضمَّن هنا (آمن للنشر). الأكواد تُولَّد بالمفتاح الخاصّ الذي يبقى لدى صاحب البرنامج وحده.
// ملاحظة: هذا تحقّق من جهة العميل يكفي لسوق التجزئة؛ أمانه الحقيقي أنّ تزوير كود صالح دون المفتاح الخاصّ غير ممكن عمليًّا.

const PUBKEY_JWK = { "kty": "EC", "crv": "P-384", "x": "aLxS3LaPtFfD8heFLIrSHHHtbiDOIUM3McOBLAj7ObMNCbSnTZ8kNpeeg9ZppRDY", "y": "fSkVVZoVeI_TcCsSaC6rE-oTnH-2nFVgZYxOnSZnHqyZWsAndUmIJ5uuv-tZIuhb" };

// رقم واتساب الطلب (بصيغة دولية بلا +، مثل 213xxxxxxxxx). اتركه فارغًا لإخفاء زرّ الطلب.
export const ORDER_WA = '213655248301';
export const SUPPORT_PHONE = '0655 24 83 01';

const LKEY = 'flexypro.lic';
const TRIAL_MS = 2 * 24 * 60 * 60 * 1000; // يومان
const DAY = 24 * 60 * 60 * 1000;

function loadLic() { try { return JSON.parse(localStorage.getItem(LKEY)) || {}; } catch { return {}; } }
function saveLic(l) { try { localStorage.setItem(LKEY, JSON.stringify(l)); } catch { /* */ } }

function randId() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // بلا أحرف ملتبسة
  const u = new Uint8Array(8); (globalThis.crypto || crypto).getRandomValues(u);
  let s = ''; for (let i = 0; i < 8; i++) s += A[u[i] % A.length];
  return s.slice(0, 4) + '-' + s.slice(4);
}
export function getDeviceId() {
  const l = loadLic(); if (l.deviceId) return l.deviceId;
  l.deviceId = randId(); saveLic(l); return l.deviceId;
}

function todayInt(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
function intToDate(n) { const y = Math.floor(n / 10000), m = Math.floor((n % 10000) / 100), d = n % 100; return new Date(y, m - 1, d, 23, 59, 59); }
export function daysUntil(expInt) { if (!expInt) return Infinity; return Math.ceil((intToDate(expInt).getTime() - Date.now()) / DAY); }
export function fmtExp(expInt) { if (!expInt) return ''; const d = intToDate(expInt); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; }

function b64uDec(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
}

let _pubKey = null;
async function pub() {
  if (_pubKey) return _pubKey;
  _pubKey = await (globalThis.crypto || crypto).subtle.importKey('jwk', PUBKEY_JWK, { name: 'ECDSA', namedCurve: 'P-384' }, false, ['verify']);
  return _pubKey;
}

// يتحقّق من توقيع الكود ويعيد { ok, payload }. لا يفحص المدّة ولا الجهاز هنا.
export async function verifyCode(code) {
  try {
    const s = String(code || '').trim();
    if (!s.startsWith('FLEXY-')) return { ok: false };
    const body = s.slice(6); const dot = body.indexOf('.');
    if (dot < 1) return { ok: false };
    const msg = b64uDec(body.slice(0, dot)); const sig = b64uDec(body.slice(dot + 1));
    const ok = await (globalThis.crypto || crypto).subtle.verify({ name: 'ECDSA', hash: 'SHA-384' }, await pub(), sig, msg);
    if (!ok) return { ok: false };
    const payload = JSON.parse(new TextDecoder().decode(msg));
    return { ok: true, payload };
  } catch { return { ok: false }; }
}

// يفعّل بكود: يتحقّق من التوقيع ثم من الجهاز ثم من المدّة. يحفظ عند النجاح.
export async function activate(code) {
  const r = await verifyCode(code);
  if (!r.ok) return { ok: false, reason: 'bad' };
  const p = r.payload;
  if (p.d && p.d !== getDeviceId()) return { ok: false, reason: 'device' };
  if (p.e && p.e !== 0 && p.e < todayInt()) return { ok: false, reason: 'expired' };
  const l = loadLic(); l.code = String(code).trim(); l.exp = p.e || 0; l.plan = p.p || 'y'; l.activatedAt = Date.now(); saveLic(l);
  _status = l.exp && l.exp !== 0 ? { state: 'active', plan: l.plan, exp: l.exp } : { state: 'active', plan: l.plan, exp: 0, lifetime: true };
  return { ok: true, payload: p };
}

let _status = { state: 'loading' };
export function getStatus() { return _status; }
export function isPro() { return _status.state === 'active' || _status.state === 'trial'; }
export function trialHoursLeft() { return _status.state === 'trial' ? Math.max(1, Math.ceil((_status.msLeft || 0) / 3600000)) : 0; }

// يُستدعى مرّة عند الإقلاع: يتحقّق من الترخيص المحفوظ (ويُسقط أي كود مزوّر) ويبدأ التجربة.
export async function init() {
  getDeviceId();
  const l = loadLic();
  if (l.code) {
    const r = await verifyCode(l.code);
    const valid = r.ok && (!r.payload.d || r.payload.d === getDeviceId());
    if (valid && (!r.payload.e || r.payload.e === 0 || r.payload.e >= todayInt())) {
      _status = r.payload.e && r.payload.e !== 0 ? { state: 'active', plan: r.payload.p, exp: r.payload.e } : { state: 'active', plan: r.payload.p, exp: 0, lifetime: true };
      return _status;
    }
    if (valid && r.payload.e && r.payload.e < todayInt()) { _status = { state: 'expired', plan: r.payload.p, exp: r.payload.e }; return _status; }
    // كود غير صالح/مزوّر → احذفه وتابع للتجربة
    delete l.code; delete l.exp; delete l.plan; saveLic(l);
  }
  let fresh = false;
  if (!l.trialStart) { l.trialStart = Date.now(); saveLic(l); fresh = true; }
  const left = loadLic().trialStart + TRIAL_MS - Date.now();
  _status = left > 0 ? { state: 'trial', msLeft: left, fresh } : { state: 'locked' };
  return _status;
}

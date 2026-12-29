// تقدم التلميذ (المنجز والمفضلة والحلول المفتوحة والنقاط) يُحفظ في حسابه، فلا يضيع بتغيير الهاتف أو مسح بيانات المتصفح.
// الهاتف يبقى المرجع السريع في localStorage كما كان. وهنا نسخة لكل عنصر وقت آخر تغيير له: موجب = موجود، سالب = أُزيل.
// عند الدمج يفوز الأحدث، فلا يعود ما أزاله التلميذ، ولا يضيع ما أنجزه دون إنترنت.
import { backend } from './core.js';

const SETS = { d: 'alostora_done_', f: 'alostora_fav_', u: 'alostora_unlock_' };
const STATS = 'alostora_stats_', SHADOW = 'alostora_sync_', MAX = 1500;
const read = (k, dflt) => { try { return JSON.parse(localStorage.getItem(k)) || dflt; } catch (e) { return dflt; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* وضع خفي أو ذاكرة ممتلئة */ } };

export const alive = (map) => Object.keys(map || {}).filter((id) => map[id] > 0);

// يقارن القائمة الحالية بآخر نسخة، ويضع وقتا لكل ما تغيّر
export function stamp(map, ids, now) {
  const out = { ...map }, has = new Set(ids);
  has.forEach((id) => { if (!(out[id] > 0)) out[id] = now; });
  Object.keys(out).forEach((id) => { if (out[id] > 0 && !has.has(id)) out[id] = -now; });
  return out;
}

export function mergeMap(a = {}, b = {}) {
  const out = { ...a };
  Object.entries(b).forEach(([id, t]) => { if (!(id in out) || Math.abs(t) > Math.abs(out[id])) out[id] = t; });
  const all = Object.entries(out);
  return all.length <= MAX ? out : Object.fromEntries(all.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, MAX));
}

export function merge(a = {}, b = {}) {
  const la = a.last || 0, lb = b.last || 0;
  return {
    d: mergeMap(a.d, b.d), f: mergeMap(a.f, b.f), u: mergeMap(a.u, b.u),
    xp: Math.max(a.xp || 0, b.xp || 0), last: Math.max(la, lb),
    streak: la === lb ? Math.max(a.streak || 0, b.streak || 0) : (la > lb ? a.streak : b.streak) || 0
  };
}

// المقارنة لا تتأثر بترتيب المفاتيح، لأن Firestore يعيدها مرتبة
const flatMap = (m) => Object.entries(m || {}).sort((x, y) => (x[0] < y[0] ? -1 : 1));
export const same = (a, b) => !!a && !!b && JSON.stringify([flatMap(a.d), flatMap(a.f), flatMap(a.u), a.xp || 0, a.last || 0, a.streak || 0]) === JSON.stringify([flatMap(b.d), flatMap(b.f), flatMap(b.u), b.xp || 0, b.last || 0, b.streak || 0]);

export function collect(uid, now = Date.now()) {
  const old = read(SHADOW + uid, null), st = read(STATS + uid, {}), out = { xp: st.xp || 0, last: st.last || 0, streak: st.streak || 0 };
  // أول مرة: لا نعرف متى أُنجز ما على الجهاز، فيأخذ أقدم وقت كي لا يغلب ما في الحساب
  Object.entries(SETS).forEach(([k, key]) => { out[k] = stamp((old || {})[k], read(key + uid, []), old ? now : 1); });
  write(SHADOW + uid, out);
  return out;
}
function apply(uid, p) {
  Object.entries(SETS).forEach(([k, key]) => write(key + uid, alive(p[k])));
  write(STATS + uid, { ...read(STATS + uid, {}), xp: p.xp, last: p.last, streak: p.streak });
  write(SHADOW + uid, p);
}

let cloud = null, who = '', timer = 0;
// عند فتح المنصة: تعيد true إن وصل من الحساب ما لم يكن على هذا الجهاز
export async function syncProgress(uid) {
  who = ''; cloud = null;
  let c;
  try { c = await backend.loadProgress(uid); } catch (e) { return false; } // دون إنترنت، أو لم تُنشر القواعد بعد: يبقى كل شيء على الجهاز كما كان
  const mine = collect(uid), m = merge(mine, c || {});
  who = uid; cloud = c;
  if (!same(m, mine)) apply(uid, m);
  await push();
  return !same(m, mine);
}
async function push() {
  clearTimeout(timer); timer = 0;
  if (!who) return;
  const uid = who, m = merge(cloud || {}, collect(uid));
  if (same(m, cloud)) return;
  const before = cloud; cloud = m;
  try { await backend.saveProgress(uid, m); } catch (e) { cloud = before; } // تُعاد مع التغيير التالي أو عند الفتح التالي
}
// بعد كل تغيير: كتابة واحدة تجمع ما تغيّر خلال ثوان
export const touchProgress = () => { if (who && !timer) timer = setTimeout(push, 4000); };
export const stopProgress = () => { clearTimeout(timer); timer = 0; who = ''; cloud = null; };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden && timer) push(); });

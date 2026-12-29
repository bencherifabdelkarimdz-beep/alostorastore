// الجهاز الذي سجّل منه التلميذ: نوعه كما يعلنه المتصفح، ومعرّف عشوائي محفوظ فيه. يكشف حسابين سُجلا من جهاز واحد.
// المعرّف يتغير مع متصفح آخر أو تصفح خفي أو مسح البيانات، فالتنبيه قرينة يتحقق منها الأستاذ، وغيابه ليس دليلا.
// كتاريخ الميلاد: يُكتب في أول حقل phone عند التسجيل «dev:المعرّف:النوع|...»، وينقله الأستاذ إلى sdev عند تأكيد التلميذ، فلا يغيّره التلميذ بعدها
const ID = /^[\w-]{8,64}$/;
export const packDev = (dev, phone) => (dev && ID.test(dev.id) ? `dev:${dev.id}:${encodeURIComponent(String(dev.name || '').slice(0, 60))}|${phone || ''}` : phone || '');
export function unpackDev(p) {
  const m = p && /^dev:([\w-]{8,64}):([^|]*)\|(.*)$/s.exec(p.phone || '');
  if (!m) return p && p.sdev ? { ...p, dev: p.sdev } : p;
  let name = ''; try { name = decodeURIComponent(m[2]).slice(0, 60); } catch (e) { /* نوع غير مقروء */ }
  return { ...p, phone: m[3], dev: p.sdev || { id: m[1], name } };
}
// H: ما يعطيه Chrome على أندرويد عند السؤال (الطراز والإصدار). الآيفون لا يعلن طرازه لأي موقع
export function devName(ua, H = {}, touch = 0) {
  const br = /EdgA?\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'متصفح Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  const and = /Android/i.test(ua), old = and && (/Android [\d.]+; ([^;)]+?)(?: Build[^)]*)?[;)]/.exec(ua) || [])[1], model = (H.model || (old && old !== 'K' ? old : '')).trim();
  const os = /iPhone|iPod/.test(ua) ? 'هاتف آيفون' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'آيباد' : and ? (/Mobile/.test(ua) ? 'هاتف' : 'لوحة') + (model ? ' ' + model : ' أندرويد') : /Windows/.test(ua) ? 'حاسوب ويندوز' : /Macintosh/.test(ua) ? 'حاسوب ماك' : /CrOS/.test(ua) ? 'حاسوب Chromebook' : /Linux/.test(ua) ? 'حاسوب لينكس' : 'جهاز غير معروف';
  return (os + (br ? '، ' + br : '')).slice(0, 60);
}
export async function thisDevice(id) {
  let H = {};
  try { if (navigator.userAgentData) H = await Promise.race([navigator.userAgentData.getHighEntropyValues(['model']), new Promise((r) => setTimeout(r, 800, {}))]); } catch (e) { /* يكفي النوع */ }
  return { id, name: devName(navigator.userAgent, H, navigator.maxTouchPoints) };
}
// رقم قصير يظهر للتلميذ وللأستاذ. ليس رقم الهاتف التسلسلي (IMEI): لا يعطيه أي متصفح لأي موقع
export const devCode = (id) => { const x = String(id || '').replace(/[^\w]/g, '').slice(0, 8).toUpperCase(); return x.length > 4 ? x.slice(0, 4) + '-' + x.slice(4) : x; };
// الجهاز المعتمد: المرتبط بالحساب، وقبل أول دخول جهاز التسجيل. غيره ينتظر قبول الأستاذ
export const trusted = (p) => p.deviceId || (p.dev || {}).id || '';
export const NOID = 'nolocalstorage';
// طلب فتح الحساب من جهاز جديد: النوع في الرسالة
export const DEV = 'dev:';
export const isDevReq = (r) => String(r.type || '').startsWith(DEV);
export const devReqs = (reqs) => (reqs || []).filter((r) => isDevReq(r) && r.status === 'new' && ID.test(r.type.slice(DEV.length)));
// جهاز التسجيل، والجهاز المرتبط بالحساب بعد القبول
const ids = (u) => [(u.dev || {}).id, u.deviceId].filter((d) => d && ID.test(d) && d !== NOID);
// سمح الأستاذ بالحسابين معا
export const allowed = (a, b) => (a.twinOk || []).includes(b.uid) || (b.twinOk || []).includes(a.uid);
export const sameDevice = (users, u) => { const D = ids(u); return D.length ? users.filter((x) => x.uid !== u.uid && !allowed(x, u) && ids(x).some((d) => D.includes(d))) : []; };

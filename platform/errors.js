// الأعطال التي تقع عند التلاميذ تصل إلى «نظرة عامة» في لوحة المشرف، فتُصلح قبل أن يشتكوا.
// يُرسل نص العطل ومكانه في الكود ونوع الجهاز فقط: لا اسم ولا محتوى ولا عنوان الموضوع المفتوح.
import { backend } from './core.js';
import { devName } from './device.js';

const NOISE = /Script error|ResizeObserver|-extension:|NetworkError|Failed to fetch|Load failed|dynamically imported module|AbortError|The play\(\) request|QuotaExceeded/i;
const NET = ['unavailable', 'auth/network-request-failed', 'deadline-exceeded', 'cancelled'];

export function describe(e) {
  const m = e && (e.message || e.code) ? `${e.name || 'Error'}: ${e.message || e.code}` : String(e);
  const at = String((e && e.stack) || '').split('\n').map((l) => (/([\w.-]+\.(?:m?js|html))(?:\?[^:\s)]*)?:(\d+)(?::(\d+))?/.exec(l) || []).slice(1, 4).join(':')).filter(Boolean).slice(0, 4).join(' < ');
  return (m.replace(/https?:\/\/\S+/g, '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[بريد]').slice(0, 300) + (at ? ' @ ' + at : '')).slice(0, 600);
}
export const ignorable = (e) => !e || NET.includes(e.code) || NOISE.test(`${e.name || ''} ${e.message || e} ${e.stack || ''}`);
export const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

const sent = new Set();
let uid = '';
export const watchErrors = (u) => { uid = u || ''; };
export async function report(e) {
  try {
    if (!uid || sent.size >= 5 || navigator.onLine === false || ignorable(e)) return;
    const msg = describe(e), v = 'caches' in window ? ((await caches.keys()).find((k) => /^alo-v/.test(k)) || '') : '', id = `${uid}_${hash(v + msg)}`;
    if (sent.has(id)) return;
    sent.add(id);
    await backend.reportError(id, { uid, msg, v: v.slice(0, 40), page: (location.hash.split('/')[1] || 'home').replace(/[^\w-]/g, '').slice(0, 30), dev: devName(navigator.userAgent, {}, navigator.maxTouchPoints) });
  } catch (x) { /* بلاغ سبق إرساله، أو لم تُنشر القواعد بعد */ }
}
if (typeof window !== 'undefined') {
  window.addEventListener('error', (e) => { if (e.error) report(e.error); });
  window.addEventListener('unhandledrejection', (e) => report(e.reason));
}

// زر «أصلح المنصة»: يحذف ملفات المنصة المحفوظة ويجلبها من جديد. الحساب والتقدم والمواضيع المحفوظة لا تُمس
export async function repair() {
  if (navigator.onLine === false) throw new Error('اتصل بالإنترنت أولًا، ثم أعد المحاولة.');
  if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope.startsWith(new URL('./', location.href).href)) await r.unregister();
  if ('caches' in window) for (const k of await caches.keys()) if (/^alo-(v|lib)/.test(k)) await caches.delete(k);
  location.reload();
}

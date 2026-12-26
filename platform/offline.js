// القراءة دون إنترنت: نسخة من ملف التلميذ ومواضيعه المفتوحة تُحفظ على جهازه في كل زيارة وهو متصل.
// المواضيع المقفلة تصل من الخادم بلا محتوى، فلا يُحفظ منها إلا عنوانها.
import { subInfo } from './core.js';

export const OFFLINE_DAYS = 7; // بعدها يلزم اتصال واحد بالإنترنت ليتأكد القبول والاشتراك
const DAY = 86400e3;

const store = (mode, fn) => new Promise((ok, no) => {
  const o = indexedDB.open('alostora-offline', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('snap');
  o.onerror = () => no(o.error);
  o.onsuccess = () => {
    const tx = o.result.transaction('snap', mode), r = fn(tx.objectStore('snap'));
    tx.oncomplete = () => { o.result.close(); ok(r.result); };
    tx.onerror = tx.onabort = () => { o.result.close(); no(tx.error); };
  };
});

export const clearOffline = (uid) => store('readwrite', (s) => s.delete(uid)).catch(() => {});

export async function saveOffline(uid, { profile, topics, notes, reqs }) {
  // من لم يُقبل أو انتهت مدته لا يبقى على جهازه أي محتوى
  if (profile.preview || profile.status !== 'approved' || !subInfo(profile).active) return clearOffline(uid);
  const now = Date.now();
  try { await store('readwrite', (s) => s.put({ profile, topics, notes, reqs, savedAt: now, seen: now }, uid)); } catch (e) { return; }
  warm(topics);
}

// تعيد النسخة المحفوظة مع الوقت المعتمد (لا يرجع إلى الوراء إن أُخّرت ساعة الجهاز)، أو null
export async function loadOffline(uid) {
  try {
    const v = await store('readonly', (s) => s.get(uid));
    if (!v) return null;
    v.now = Math.max(Date.now(), v.seen);
    v.until = v.savedAt + OFFLINE_DAYS * DAY;
    if (v.now > v.until) return { stale: true };
    const { now, until, ...rest } = v;
    await store('readwrite', (s) => s.put({ ...rest, seen: now }, uid));
    return v;
  } catch (e) { return null; }
}

// رسوم المواضيع المفتوحة وملفات الصفحة نفسها تدخل ذاكرة التطبيق (sw.js) قبل أن ينقطع الاتصال
async function warm(topics) {
  if (!('serviceWorker' in navigator) || !window.caches) return;
  try {
    await navigator.serviceWorker.ready;
    const urls = new Set(performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(new URL('vendor/', location.href).href)));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // كي لا يحذف النظام المواضيع المحفوظة عند امتلاء الجهاز
    topics.filter((t) => !t.locked).forEach((t) => { for (const m of ((t.statement || '') + (t.solution || '')).matchAll(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/g)) if (m[1].startsWith(location.origin)) urls.add(m[1]); });
    for (const u of urls) if (!(await caches.match(u))) await fetch(u, { mode: 'cors', credentials: 'omit' }).catch(() => {});
  } catch (e) { /* تُحمَّل عند فتح الموضوع */ }
}

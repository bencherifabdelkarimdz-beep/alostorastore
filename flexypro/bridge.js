// عميل جسر المودم: يتصل بالبرنامج المحلي (flexy-bridge.ps1) على 127.0.0.1.
// المتصفحات تسمح بطلب http://127.0.0.1 من صفحة https (عنوان محلي موثوق)، والجسر يرسل ترويسات CORS.
export const BRIDGE_URL = 'http://127.0.0.1:8787';

async function withTimeout(url, opts, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal }); } finally { clearTimeout(t); }
}

// حالة الجسر: متصل؟ وما المنافذ المتاحة؟
export async function bridgeStatus(ms = 1500) {
  try {
    const r = await withTimeout(BRIDGE_URL + '/status', {}, ms);
    if (!r.ok) return { ok: false };
    const d = await r.json();
    return { ok: true, version: d.version || '', ports: Array.isArray(d.ports) ? d.ports : [] };
  } catch { return { ok: false }; }
}

// إرسال كود USSD عبر المودم وانتظار ردّ الشبكة.
export async function bridgeSend(ussd, port, ms = 30000) {
  try {
    const r = await withTimeout(BRIDGE_URL + '/ussd', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ussd, port }),
    }, ms);
    const d = await r.json();
    return { ok: !!d.ok, text: d.text || (d.ok ? 'تمّت' : 'فشل'), raw: d.raw || '', sim: !!d.sim };
  } catch {
    return { ok: false, text: 'تعذّر الاتصال بالجسر. تأكّد أن نافذة «جسر المودم» مفتوحة على الكمبيوتر.' };
  }
}

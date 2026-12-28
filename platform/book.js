// كتاب بصفحاته كما هي (الغلاف والقالب والشعار): سطر [[book:<المعرّف>:<المفتاح>:<عدد الصفحات>]] في نص الموضوع.
// كل صفحة صورة مشفرة في books/<المعرّف>/<الرقم>.enc (المستودع عام)، والمفتاح داخل الموضوع نفسه فلا يصل إلا لمن فُتح له.
// الصفحات لا تتغير بعد نشرها: عند تعديل كتاب يُعطى معرّفا جديدا، فتبقى الصفحات المقروءة محفوظة للقراءة دون إنترنت (sw.js).
import { esc } from './core.js';

const RE = /<div class="book" data-b="([\w-]+)" data-k="([\w-]+)" data-n="(\d+)">/;
let cur = { b: '', key: null, urls: new Map() };

// i: رقم النسخة حين يحمل الموضوع نسختين من صفحاته (سطران [[book:…]]: خط البكالوريا ثم الخط اليدوي)
export const bookOf = (html, i = 0) => { const m = [...String(html).matchAll(new RegExp(RE, 'g'))][i]; return m ? { b: m[1], k: m[2], n: +m[3] } : null; };

export function bookHtml({ n }, who) {
  return Array.from({ length: n }, (_, i) => `<section class="sheet bk" data-p="${i + 1}"><div class="bkp"><span class="bkw">الصفحة <bdi dir="ltr">${i + 1}</bdi></span></div>
    <div class="bkf"><span>${who ? `نسخة <bdi dir="ltr">${esc(who)}</bdi>` : 'Alostoramath'}</span><span>صفحة <bdi dir="ltr">${i + 1} / ${n}</bdi></span></div></section>`).join('');
}

// أوراق أقسام الثانوية: صفحات بمقاسها كما رفعها الأستاذ
export const leaves = (pg, who) => pg.map((p, i) => `<section class="sheet bk" data-p="${i + 1}"><div class="bkp" style="aspect-ratio:${+p.w}/${+p.h}"><span class="bkw">الصفحة <bdi dir="ltr">${i + 1}</bdi></span></div>
    <div class="bkf"><span>${who ? `نسخة <bdi dir="ltr">${esc(who)}</bdi>` : 'Alostoramath'}</span><span>صفحة <bdi dir="ltr">${i + 1} / ${pg.length}</bdi></span></div></section>`).join('');

function open(bk) {
  if (cur.b === bk.b) return cur;
  cur.urls.forEach((p) => p.then((u) => URL.revokeObjectURL(u), () => {}));
  const raw = Uint8Array.from(atob(bk.k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  cur = { b: bk.b, key: crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), urls: new Map() };
  return cur;
}
// رابط مؤقت لصورة الصفحة. الفشل لا يُحفظ، فتنجح إعادة المحاولة
function pageUrl(bk, p) {
  const c = open(bk);
  if (!c.urls.has(p)) {
    const job = (async () => {
      const r = await fetch(`books/${bk.b}/${p}.enc`);
      if (!r.ok) throw new Error('http ' + r.status);
      const buf = new Uint8Array(await r.arrayBuffer());
      return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, await c.key, buf.slice(12))], { type: 'image/webp' }));
    })();
    c.urls.set(p, job); job.catch(() => c.urls.delete(p));
  }
  return c.urls.get(p);
}

// تُحمَّل كل صفحة قبل وصولها إلى الشاشة بقليل، لا الكتاب كله دفعة واحدة
export function mountBook(doc, bk) {
  const fill = async (s) => {
    const box = s.querySelector('.bkp'), p = +s.dataset.p;
    if (s.dataset.on) return; s.dataset.on = '1';
    try {
      const im = new Image(); im.alt = `الصفحة ${p}`; im.draggable = false; im.src = await (bk.load ? bk.load(p) : pageUrl(bk, p)); await im.decode().catch(() => {});
      box.replaceChildren(im);
    } catch (e) {
      delete s.dataset.on;
      box.innerHTML = `<span class="bkw">تعذّر تحميل الصفحة <bdi dir="ltr">${p}</bdi>. تحقق من الإنترنت.<br><button class="btn sm" type="button">أعد المحاولة</button></span>`;
      box.querySelector('button').onclick = () => fill(s);
    }
  };
  const all = [...doc.querySelectorAll('.bk')];
  if (!('IntersectionObserver' in window)) { all.forEach(fill); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), { rootMargin: '1400px 0px' });
  all.forEach((s) => io.observe(s));
}

// صفحة الكتاب بصيغة JPEG لملف PDF المحمي
export async function pageJpeg(bk, p) {
  const im = new Image(); im.src = await pageUrl(bk, p); await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
  return c.toDataURL('image/jpeg', 0.82);
}

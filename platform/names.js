// تمييز المواضيع بعضها عن بعض: رقم ثابت لكل موضوع، وإبراز الجزء الذي ينفرد به عنوانه.
// رقم واحد لنسخ الشعب (العنوان والمستوى نفسهما)، ولا يتغير رقم أُعطي من قبل. الواجبات الخاصة لا تُرقّم.
const numbered = (t) => !t.private && !t.hwOf;
const same = (t) => t.level + '|' + String(t.title || '').trim();

// ما ينقصه رقم: [{ id, no, vip }]، الأقدم أولا
export function missingNumbers(topics) {
  const L = topics.filter(numbered).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)));
  const by = new Map(L.filter((t) => t.no).map((t) => [same(t), t.no]));
  let last = Math.max(0, ...L.map((t) => t.no || 0));
  return L.filter((t) => !t.no).map((t) => {
    if (!by.has(same(t))) by.set(same(t), ++last);
    return { id: t.id, no: by.get(same(t)), vip: t.access === 'vip' };
  });
}

// أجزاء العنوان كما هو مكتوب، مع الفواصل: «سلسلة كذا» « - » «الجزء 3» …
const BOOK = /^(كتاب الأستاذ بن شريف عبد الكريم في )/;
export const parts = (title) => String(title || '').trim().replace(BOOK, '$1\u0000').split(/(\u0000|\s+[-–—]\s+|:\s+)/).filter(Boolean);
const isSep = (s) => /^(\u0000|\s+[-–—]\s+|:\s+)$/.test(s);
const counts = new WeakMap();
// كم عنوانا مختلفا يرد فيه كل جزء
function countOf(topics) {
  let m = counts.get(topics);
  if (!m) {
    m = new Map();
    for (const x of new Set(topics.map((t) => String(t.title || '').trim()))) for (const s of new Set(parts(x))) m.set(s, (m.get(s) || 0) + 1);
    counts.set(topics, m);
  }
  return m;
}
// [{ s, on }]: on للجزء المميز. إن اشتركت كل الأجزاء مع عناوين أخرى يبقى العنوان كله بارزا
export function marked(title, topics) {
  const m = countOf(topics || []), P = parts(title).map((s) => ({ s: s.replace('\u0000', ''), sep: isSep(s), on: !isSep(s) && (/^الجزء|^الجزآن/.test(s) || (m.get(s) || 0) < 2) }));
  const any = P.some((p) => p.on);
  return P.filter((p) => p.s).map(({ s, sep, on }) => ({ s, on: any ? on : !sep }));
}
export const numText = (t) => (t.no ? 'رقم ' + t.no : '');
export const titleHtml = (t, topics, esc) => `${t.no ? `<span class="tno"><small>رقم</small> ${Number(t.no)}</span> ` : ''}${marked(t.title, topics).map((p) => (p.on ? `<span class="tdf">${esc(p.s)}</span>` : `<span class="tcm">${esc(p.s)}</span>`)).join('')}`;

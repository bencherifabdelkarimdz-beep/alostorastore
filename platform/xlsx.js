// قراءة «وثيقة حجز النقاط» الرسمية وملؤها داخل المتصفح: الملف لا يُرفع إلى أي مكان
// نبدّل خانات النقاط وحدها، ويبقى كل ما سواها في الملف كما أخرجه موقع الوزارة
import { MAX } from './marks.js';

const pipe = async (u8, T) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
const BAD = 'تعذّرت قراءة الملف. اختر ملف حجز النقاط بصيغة xlsx، وإن كان بصيغة xls فافتحه في إكسال واحفظه بصيغة xlsx.';
function unzip(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length); let e = u8.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error(BAD);
  const out = []; let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error(BAD);
    const n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), size = v.getUint32(p + 20, true), s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    out.push({ name: new TextDecoder().decode(u8.subarray(p + 46, p + 46 + n)), flag: v.getUint16(p + 8, true) & ~8, how: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true), full: v.getUint32(p + 24, true), data: u8.subarray(s, s + size) });
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const parts = [], dir = []; let at = 0, dn = 0;
  for (const f of files) {
    const nm = new TextEncoder().encode(f.name), head = (sig, extra) => { const h = new DataView(new ArrayBuffer(extra)); h.setUint32(0, sig, true); const o = extra === 46 ? 2 : 0; if (o) h.setUint16(4, 20, true); h.setUint16(4 + o, 20, true); h.setUint16(6 + o, f.flag, true); h.setUint16(8 + o, f.how, true); h.setUint16(12 + o, 33, true); h.setUint32(14 + o, f.crc, true); h.setUint32(18 + o, f.data.length, true); h.setUint32(22 + o, f.full, true); h.setUint16(26 + o, nm.length, true); return h; };
    const c = head(0x02014b50, 46); c.setUint32(42, at, true);
    parts.push(head(0x04034b50, 30).buffer, nm, f.data); dir.push(c.buffer, nm); at += 30 + nm.length + f.data.length; dn += 46 + nm.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dn, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const plain = (s) => s.replace(/&#(x?)([0-9a-f]+);/gi, (_, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const texts = (x) => plain([...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
const attr = (tag, a) => { const m = new RegExp(`\\s${a}="([^"]*)"`).exec(tag); return m ? plain(m[1]) : ''; };
const CELL = /<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
const sp = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const YEAR = { 'اولي': '1as', 'ثانيه': '2as', 'ثالثه': '3as' }, SHORT = { sciences: 'ع ت', maths: 'ر', tech: 'ت ر', gestion: 'ت إ', lettres: 'آ ف', st1: 'ج م ع ت', lt1: 'ج م آ' };
const fold = (s) => sp(String(s || '').normalize('NFKC').replace(/[\u064B-\u0652\u0670\u0640\u200b-\u200f]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' '));
// «ثالثة ثانوي علوم تجريبية 2» تصير { level:'3as', stream:'sciences', name:'3 ع ت 2' }
export function groupOf(title) {
  const m = /الفوج التربوي\s*[:：]?\s*(.*?)\s*(?:ماد[ةه]|$)/.exec(sp(title)); if (!m) return null;
  const t = fold(m[1]), y = Object.keys(YEAR).find((k) => t.includes(k)); if (!y) return null;
  const has = (w) => t.includes(w), level = YEAR[y], n = (/(\d+)\s*$/.exec(t) || [])[1] || '';
  const stream = level === '1as' ? (has('اداب') ? 'lt1' : 'st1') : has('تقني') ? 'tech' : has('تسيير') ? 'gestion' : has('لغات') || has('اداب') ? 'lettres' : has('رياضيات') ? 'maths' : 'sciences';
  return { level, stream, name: sp(`${level[0]} ${has('لغات') ? 'ل أ' : SHORT[stream]} ${n}`) };
}
const COLS = { tq: /^(التقييم|التقويم) المستمر/, mf: /الفروض/, ex: /^الاختبار/ }, BORN = /^تاريخ (ال)?(ميلاد|ازدياد)/;
// التاريخ نصا أو رقما من إكسال، بصيغة 2010-03-10
export function dateOf(v) {
  if (typeof v === 'number') return v > 20000 && v < 60000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : '';
  const t = String(v || ''), a = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t), b = !a && /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t), p = (x) => String(x).padStart(2, '0');
  return a ? `${a[1]}-${p(a[2])}-${p(a[3])}` : b ? `${b[3]}-${p(b[2])}-${p(b[1])}` : '';
}
export async function readBook(buf) {
  const files = unzip(new Uint8Array(buf)), txt = async (n) => { const f = files.find((x) => x.name === n); return f ? new TextDecoder().decode(f.how ? await pipe(f.data, DecompressionStream) : f.data) : ''; };
  const wb = await txt('xl/workbook.xml'), rel = await txt('xl/_rels/workbook.xml.rels'), sst = [...(await txt('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => texts(m[1] || ''));
  if (!wb) throw new Error(BAD);
  const to = Object.fromEntries([...rel.matchAll(/<Relationship\s[^>]*>/g)].map(([t]) => [attr(t, 'Id'), attr(t, 'Target')])), sheets = [];
  for (const [t] of wb.matchAll(/<sheet\s[^>]*>/g)) {
    const g = to[attr(t, 'r:id')] || '', path = g.startsWith('/') ? g.slice(1) : 'xl/' + g, xml = await txt(path), rows = new Map();
    for (const m of xml.matchAll(CELL)) {
      const [, col, r] = /([A-Z]+)(\d+)/.exec(attr(' ' + m[1], 'r')) || [], ty = attr(' ' + m[1], 't'), v = (/<v>([\s\S]*?)<\/v>/.exec(m[2] || '') || [])[1];
      const x = ty === 's' ? sst[+v] : ty === 'inlineStr' ? texts(m[2] || '') : v === undefined ? '' : ty === 'str' ? plain(v) : +v;
      if (col && x !== '' && x !== undefined) { if (!rows.has(+r)) rows.set(+r, {}); rows.get(+r)[col] = x; }
    }
    const L = [...rows].sort((a, b) => a[0] - b[0]), find = (o, re) => Object.keys(o).find((c) => typeof o[c] === 'string' && re.test(sp(o[c])));
    const head = L.find(([, o]) => find(o, /^اللقب/) && find(o, /^الاسم/)); if (!head) continue;
    const ttl = sp((L.map(([, o]) => Object.values(o).find((x) => /الفوج التربوي/.test(x))).find(Boolean)) || ''), a = find(head[1], /^اللقب/), b = find(head[1], /^الاسم/), bd = find(head[1], BORN), cols = Object.fromEntries(Object.entries(COLS).map(([k, re]) => [k, find(head[1], re)]));
    const tm = /الفصل (الأول|الثاني|الثالث)/.exec(ttl);
    sheets.push({ id: attr(t, 'name'), path, xml, cols, group: groupOf(ttl), term: tm ? { 'الأول': 't1', 'الثاني': 't2', 'الثالث': 't3' }[tm[1]] : '',
      rows: L.filter(([r, o]) => r > head[0] && (o[a] || o[b])).map(([r, o]) => ({ r, name: sp(`${o[a] || ''} ${o[b] || ''}`), d: bd ? dateOf(o[bd]) : '', m: Object.fromEntries(Object.entries(cols).filter(([, c]) => c && typeof o[c] === 'number' && o[c] >= 0 && o[c] <= MAX).map(([k, c]) => [k, o[c]])) })) });
  }
  if (!sheets.length) throw new Error('لا توجد قائمة تلاميذ في هذا الملف. اختر ملف حجز النقاط كما نزّلته من موقع الوزارة.');
  return { files, sheets };
}
// قوائم مضغوطة في رابط: [[معرف الورقة, الفصل, المستوى, الشعبة, الاسم, [[اسم التلميذ, ميلاده, التقييم, معدل الفروض, الاختبار]]]]
const PK = ['tq', 'mf', 'ex'];
export async function packLists(sheets) {
  const j = sheets.map((s) => [s.id, s.term, s.group.level, s.group.stream, s.group.name, s.rows.map((r) => [r.name, r.d.replace(/-/g, ''), ...PK.map((k) => r.m[k] ?? '')])]);
  return btoa(String.fromCharCode(...await pipe(new TextEncoder().encode(JSON.stringify(j)), CompressionStream))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function unpackLists(t) {
  try {
    const j = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), DecompressionStream)));
    return j.map(([id, term, level, stream, name, rows]) => ({ id: sp(id).slice(0, 40), term: /^t[123]$/.test(term) ? term : '', group: { level: /^[123]as$/.test(level) ? level : '3as', stream: SHORT[stream] ? stream : 'sciences', name: sp(name).slice(0, 40) },
      rows: rows.slice(0, 80).map(([n, d, ...v]) => ({ name: sp(n).slice(0, 80), d: dateOf(String(d).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3')), m: Object.fromEntries(PK.map((k, i) => [k, v[i]]).filter(([, x]) => typeof x === 'number' && x >= 0 && x <= MAX)) })) }));
  } catch (e) { throw new Error('الرابط ناقص. افتحه كاملا كما وصلك، أو أدخل الأقسام من الملف.'); }
}
const num = (c) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0);
export function setCell(xml, col, r, v) {
  return xml.replace(new RegExp(`(<row\\s[^>]*?\\br="${r}"[^>]*?>)([\\s\\S]*?)(</row>)`), (_, a, body, z) => {
    let done = false; const put = (at) => { done = true; const s = attr(' ' + at, 's'); return `<c r="${col}${r}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`; };
    let out = body.replace(CELL, (all, at) => (attr(' ' + at, 'r') === col + r ? put(at) : all));
    if (!done) out = body.replace(CELL, (all, at) => (!done && num(/[A-Z]+/.exec(attr(' ' + at, 'r'))[0]) > num(col) ? put('') + all : all));
    if (!done) out += put('');
    return a + out + z;
  });
}
// edits: Map من الورقة إلى [{ r, k, v }]
export function fillBook({ files }, edits) {
  const next = new Map();
  for (const [s, L] of edits) if (L.length) next.set(s.path, L.reduce((x, e) => setCell(x, s.cols[e.k], e.r, e.v), s.xml));
  return zip(files.map((f) => { if (!next.has(f.name)) return f; const data = new TextEncoder().encode(next.get(f.name)); return { ...f, how: 0, crc: crc(data), full: data.length, data }; }));
}

// ---- مطابقة الأسماء: ترتيب اللقب والاسم، والهمزات، والتاء المربوطة، و«عبد ال» لا تمنع المطابقة ----
export const nameKey = (s) => fold(s).split(' ').reduceRight((a, w) => { if (a.length && /^(عبد|بن|ابن|بو|ابو|ولد|ايت|سي)$/.test(w)) a[0] = w + a[0]; else if (w) a.unshift(w); return a; }, []).sort().join(' ');
const near = (a, b) => {
  if (a === b) return true; if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (d++) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } }
  return d + (a.length - i) + (b.length - j) <= 1;
};
// أقرب اسم في قائمة names: { i, sure }. المؤكد مطابق تماما ولا شبيه له، وغيره اقتراح فقط
export function matchName(name, names) {
  const k = nameKey(name), K = names.map(nameKey), eq = K.flatMap((x, i) => (x === k ? [i] : []));
  if (eq.length) return { i: eq[0], sure: eq.length === 1 };
  const T = k.split(' '); if (T.length < 2) return null;
  const c = K.flatMap((x, i) => { const Y = x.split(' '), [s, l] = Y.length < T.length ? [Y, [...T]] : [T, [...Y]]; return s.length > 1 && s.every((w) => { const j = l.findIndex((z) => near(w, z)); if (j < 0) return false; l.splice(j, 1); return true; }) ? [i] : []; });
  return c.length === 1 ? { i: c[0], sure: false } : null;
}

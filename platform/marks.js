// علامات تلاميذ أقسام الأستاذ بالثانوية. لا تظهر لغيرهم من تلاميذ المنصة.
// القسم والعلامات في ملف التلميذ نفسه (cls و clsName و marks): قواعد Firestore تسمح بقراءته لصاحبه وللأستاذ فقط، ولا يكتب هذه الحقول إلا الأستاذ
export const FIELDS = [['w1', 'الواجب المنزلي الأول', 'واجب 1'], ['w2', 'الواجب المنزلي الثاني', 'واجب 2'], ['f1', 'الفرض الأول', 'فرض 1'], ['f2', 'الفرض الثاني', 'فرض 2'], ['mf', 'معدل الفروض', 'معدل الفروض'], ['ex', 'الاختبار', 'الاختبار'], ['tq', 'التقويم المستمر', 'التقويم'], ['nd', 'الانضباط', 'الانضباط'], ['kr', 'الكراس', 'الكراس']];
// ما يُرفق به نص وحل مفصل وتنقيط
export const PAPERS = ['w1', 'w2', 'f1', 'f2', 'ex'];
// التلميذ يقرأ أوراق قسمه لأن هذا الرمز في courses من ملفه، والقواعد الحالية تحميها كمواضيع الدورات
export const clsCourse = (cid) => 'cls:' + cid;
export const isClsCourse = (c) => String(c).startsWith('cls:');
// «التمرين الأول: 6» في كل سطر. السطر دون عدد يظهر كما هو
export const parseBareme = (s) => String(s || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = /^(.*?)\s*[:：=]\s*([\d٠-٩]+(?:[.,٫][\d٠-٩]+)?)\s*(?:ن|نقاط|نقطة|نقط)?$/.exec(l), v = m ? parseMark(m[2]) : null; return m && !Number.isNaN(v) ? [m[1], v] : [l, null]; });
export const MAX = 20;
export const fieldName = (k) => (FIELDS.find((f) => f[0] === k) || ['', k])[1];
export const markOf = (u, term, k) => { const v = (((u || {}).marks || {})[term] || {})[k]; return typeof v === 'number' ? v : null; };
// معدل الفروض للملف الرسمي: من الفرضين إن وُضعا، وإلا فالمأخوذ من الملف نفسه
export function testsMean(u, term) {
  const L = ['f1', 'f2'].map((k) => markOf(u, term, k)).filter((v) => v !== null);
  return L.length ? Math.round(L.reduce((a, b) => a + b, 0) / L.length * 100) / 100 : markOf(u, term, 'mf');
}
export const showMark = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));
// ما يكتبه الأستاذ: 14 أو 14,5 أو 14.25 أو ١٤٫٥. الفارغ null (حذف العلامة)، وغير الصالح NaN
export function parseMark(s) {
  const t = String(s ?? '').trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٫،]/g, '.');
  if (!t) return null;
  return /^\d{1,2}(\.\d{1,2})?$/.test(t) && +t <= MAX ? +t : NaN;
}
// نص الإشعار. العلامة نفسها لا تُكتب فيه لأنه يظهر على شاشة الهاتف المقفلة
export function markText(term, added, changed) {
  const names = (ks) => ks.map(fieldName).join('، ');
  const say = (ks, one, many) => (ks.length ? (ks.length === 1 ? one + ' في ' : many + ' في: ') + names(ks) : '');
  return '📊 ' + [say(added, 'تم وضع علامتك', 'تم وضع علاماتك'), say(changed, 'عُدّلت علامتك', 'عُدّلت علاماتك')].filter(Boolean).join('، و') + ` (${term})`;
}
// تاريخ الميلاد يكتبه من يفتح رابط القسم، ليطابقه الأستاذ مع قائمته، ثم يُمحى من حسابه عند التأكيد.
// قواعد Firestore المنشورة لا تسمح للتلميذ إلا بحقول محددة، فيُحفظ مؤقتا في أول حقل phone: «dob:2010-03-10:معرّف القسم|الهاتف»
export const isDob = (d) => /^(19[89]\d|20[01]\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d || '');
export const packDob = (dob, cid, phone) => (isDob(dob) ? `dob:${dob}:${cid || ''}|${phone || ''}` : phone || '');
export function unpackDob(p) {
  const m = p && /^dob:(\d{4}-\d\d-\d\d):([a-z0-9]*)\|(.*)$/s.exec(p.phone || '');
  return m ? { ...p, phone: m[3], dob: isDob(m[1]) ? m[1] : '', jc: m[2] } : p;
}
export const showDob = (d) => String(d || '').split('-').reverse().join('/');
// الانضمام: رابط القسم يحمل معرّفه واسمه. الرابط لا يفتح شيئا، بل يرسل طلبا يؤكده الأستاذ
export const CLS = 'cls:';
export const isClsReq = (r) => String(r.type || '').startsWith(CLS);
export const joinHash = (c) => '#/join/' + c.cid + '/' + encodeURIComponent(c.name);
export function parseJoin(h) {
  const m = /^#\/join\/([a-z0-9]{4,30})\/(.{1,200})$/.exec(h || '');
  if (!m) return null;
  try { return { cid: m[1], name: decodeURIComponent(m[2]).slice(0, 40) }; } catch (e) { return null; }
}
export const joinReqs = (reqs) => (reqs || []).filter((r) => isClsReq(r) && r.status === 'new');

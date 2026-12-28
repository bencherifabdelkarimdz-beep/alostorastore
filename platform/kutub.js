// كتب الأستاذ ومؤلفاته لتلاميذ البكالوريا (#/kutub).
// k: معرّف الكتاب وغلافه في covers/<k>.webp (art: غلاف مكتوب، دون صورة)، n: العنوان، d: وصف قصير، c: عدد الصفحات،
// s: الشعبة كما في المواضيع (sci كل العلمية، mt رياضيات وتقني رياضي، all الكل)، g: القسم في الصفحة،
// p: بداية عنوان الكتاب في المنصة. بها يُعرف هل نُشر الكتاب وهل هو مفتوح للتلميذ.
import { fitsStream } from './core.js';

const T = 'كتاب الأستاذ بن شريف عبد الكريم في ';
const L = 'ملخص درس وتطبيقات للفهم وتمارين بنمط البكالوريا، بالحل المفصل';
const X = 'تمارين بنمط البكالوريا بالحل المفصل';
const b = (g, k, n, c, s, d, title = n) => ({ g, k, n, c, s, d, p: T + title + ':' });

export const KGROUPS = { lesson: 'كتب الدروس', ex: 'كتب التمارين', more: 'مؤلفات أخرى' };
export const FOR = { sci: 'الشعب العلمية', mt: 'رياضيات وتقني رياضي', maths: 'شعبة رياضيات', all: 'جميع الشعب' };
export const KUTUB = [
  b('lesson', 'ishtiqaq', 'الاشتقاقية والاستمرارية', 15, 'sci', L),
  b('lesson', 'mutataliyat', 'المتتاليات العددية', 31, 'sci', L),
  b('lesson', 'asliya', 'الدوال الأصلية والتكاملات', 27, 'sci', L),
  b('lesson', 'ihtimalat', 'الاحتمالات', 24, 'sci', L),
  b('lesson', 'murakkaba', 'الأعداد المركبة', 23, 'sci', L),
  b('lesson', 'qisma', 'القسمة في Z والموافقات', 35, 'mt', L),
  b('ex', 'usiya', 'الدالتان الأسية واللوغاريتمية', 12, 'sci', 'معادلات ومتراجحات ودراسة دالة، ' + X, 'الدالتين الأسية واللوغاريتمية'),
  b('ex', 'majami', 'المجاميع والجداءات', 15, 'sci', X),
  b('ex', 'tajzia', 'الدوال الأصلية والمكاملة بالتجزئة', 23, 'all', X),
  b('ex', 'wasitiya', 'الدوال الوسيطية الأسية واللوغاريتمية', 29, 'maths', 'مع المتتاليات العددية، ' + X),
  { g: 'more', k: 'nihayat', art: 1, n: 'سلسلة نهايات الدوال الأسية واللوغاريتمية', c: 25, s: 'sci', also: 'gestion', d: '24 دالة، صفحة لكل دالة، بالحل المفصل', p: 'سلسلة نهايات الدوال الأسية واللوغاريتمية' },
  { g: 'more', k: 'majalla-1', art: 1, n: 'مجلة الأسطورة في الرياضيات، العدد 1', s: 'maths', d: 'الدوال الأسية واللوغاريتمية: دروس وتطبيقات وتمارين', p: 'مجلة الأسطورة في الرياضيات' },
];

export const forStream = (w, stream) => fitsStream(w.s, stream) || w.also === stream;
export const topicOf = (w, topics) => (topics || []).find((t) => String(t.title || '').trim().startsWith(w.p));
// طلب الكتاب يصل إلى الأستاذ بنوع books الموجود، فلا تتغير قواعد Firestore
export const orderText = (w) => `أطلب: ${w.n}${w.art ? '' : ' (كتاب)'}`;
export const ordered = (w, reqs) => (reqs || []).some((r) => r.type === 'books' && r.status !== 'done' && r.message === orderText(w));

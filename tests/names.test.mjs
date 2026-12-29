import test from 'node:test';
import assert from 'node:assert/strict';
import { missingNumbers, marked, titleHtml } from '../platform/names.js';

const S3 = 'سلسلة المجاميع والجداءات - الجزء 3 - متتالية مساعدة كسرية', S4 = 'سلسلة المجاميع والجداءات - الجزء 4 - معطيات جاهزة';
const strong = (t, all) => marked(t, all.map((title) => ({ title }))).filter((p) => p.on).map((p) => p.s);

test('الأرقام: ثابتة، وواحدة لنسخ الشعب، والواجب الخاص لا يُرقّم', () => {
  const T = [
    { id: 'c', title: 'ج', level: '3as', createdAt: 3, access: 'vip' }, { id: 'a', title: 'أ', level: '3as', createdAt: 1 },
    { id: 'c2', title: 'ج', level: '3as', createdAt: 4 }, { id: 'h', title: 'واجب', level: '3as', createdAt: 2, private: true },
    { id: 'b', title: 'ب', level: '3as', createdAt: 2, no: 9 },
  ];
  const m = missingNumbers(T);
  assert.deepEqual(m, [{ id: 'a', no: 10, vip: false }, { id: 'c', no: 11, vip: true }, { id: 'c2', no: 11, vip: false }]);
  m.forEach((x) => { T.find((t) => t.id === x.id).no = x.no; });
  assert.deepEqual(missingNumbers(T), []);
});
test('الجزء المميز من العنوان هو البارز', () => {
  assert.deepEqual(strong(S3, [S3, S4]), ['الجزء 3', 'متتالية مساعدة كسرية']);
  const B = (x) => 'كتاب الأستاذ بن شريف عبد الكريم في ' + x + ': ملخص درس وتطبيقات';
  assert.deepEqual(strong(B('الاحتمالات'), [B('الاحتمالات'), B('الأعداد المركبة')]), ['الاحتمالات']);
  assert.deepEqual(strong('أ - ب', ['أ - ب', 'أ - ج', 'ب - د']), ['أ', 'ب']);
});
test('العنوان لا يتغير نصه، ويُؤمَّن من HTML', () => {
  assert.equal(marked(S3, []).map((p) => p.s).join(''), S3);
  assert.ok(!titleHtml({ title: '<img> - x', no: 2 }, [], (s) => s.replace(/</g, '&lt;')).includes('<img'));
});

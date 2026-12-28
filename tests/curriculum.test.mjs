// اختبارات وحدة لدوال المنهج النقيّة — تُشغَّل بـ: node --test
// لا تحتاج متصفحًا ولا Firebase ولا أي تبعية خارجية.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  UNIT_NAMES,
  UNIT_ORDER,
  TERM_KEYS,
  SCI,
  repStream,
  curriculum,
  weeksText,
  termAt,
  weekAt,
  scopeOf,
  unitsIn,
  findUnit,
  place,
  shelf,
} from '../platform/curriculum.js';

test('UNIT_NAMES و UNIT_ORDER متسقان', () => {
  assert.equal(typeof UNIT_NAMES.exp, 'string');
  assert.equal(UNIT_NAMES.exp, 'الدوال الأسية');
  assert.ok(UNIT_ORDER.includes('exp') && UNIT_ORDER.includes('log') && UNIT_ORDER.includes('seq'));
  assert.equal(UNIT_ORDER.length, Object.keys(UNIT_NAMES).length);
});

test('repStream يحوّل مفاتيح الشعب إلى الشعبة الممثِّلة', () => {
  assert.equal(repStream('sci', '3as'), 'sciences');
  assert.equal(repStream('mt', '3as'), 'tech');
  assert.equal(repStream('all', '1as'), 'st1');
  assert.equal(repStream('all', '3as'), 'sciences');
  assert.equal(repStream('maths', '3as'), 'maths'); // تمرير القيمة كما هي
});

test('weeksText يصوغ الأسابيع صياغة عربية صحيحة', () => {
  assert.equal(weeksText({ w: [3, 3] }), 'الأسبوع 3');
  assert.equal(weeksText({ w: [3, 4] }), 'الأسبوعان 3 و4');
  assert.equal(weeksText({ w: [3, 6] }), 'الأسابيع 3 إلى 6');
  assert.equal(weeksText({}), '');
});

test('termAt و weekAt يعطيان فصلًا وأسبوعًا صالحين', () => {
  assert.ok(TERM_KEYS.includes(termAt(Date.now())));
  assert.ok(Number.isInteger(weekAt(Date.now())) && weekAt(Date.now()) >= 0);
});

test('curriculum يُرجع توزيعًا للشعب العلمية ولا شيء لغير الموجود', () => {
  for (const s of SCI) assert.ok(curriculum('3as', s), 'توزيع 3as/' + s + ' موجود');
  assert.equal(curriculum('9xx', 'nope'), null);
});

test('scopeOf يصنّف نطاق الوحدة', () => {
  const sc = scopeOf('3as', 'maths', 'complex');
  assert.ok(['sci', 'mt', 'maths'].includes(sc) || sc === null);
});

test('unitsIn و findUnit يعملان على توزيع حقيقي', () => {
  const cur = curriculum('3as', 'sciences');
  const u1 = unitsIn(cur, 't1');
  assert.ok(Array.isArray(u1));
  if (u1.length) assert.equal(findUnit(cur, u1[0].k, 't1').k, u1[0].k);
});

test('الرف: كل نوع في مكانه، والمواضيع التحضيرية والدوال الشاملة للسنة الثالثة وحدها', () => {
  const at = (t, level = '3as') => { const h = shelf(t, level, place(t, level, 'sciences')); return h.term + '/' + h.box; };
  assert.equal(at({ kind: 'summary', title: 'ملخص: المتتاليات العددية', term: 't2' }), 't2/summary');
  assert.equal(at({ kind: 'devoir', title: 'فرض 1: الدوال الأسية', term: 't1' }), 't1/exam');
  assert.equal(at({ kind: 'revision', title: 'مراجعة: المتتاليات', term: 't2' }), 't2/rev');
  assert.equal(at({ kind: 'revision', title: 'مراجعة شاملة' }), 'bac/revall');
  assert.equal(at({ kind: 'bac', title: 'بكالوريا 2025 (الدورة الأولى): الدوال اللوغاريتمية' }), 'bac/past');
  assert.equal(at({ kind: 'bac', title: 'الموضوع الثاني: متتاليات ودوال' }), 'bac/model');
  assert.equal(at({ kind: 'revision', title: 'مراجعة شاملة' }, '2as'), 'other/rev');
  assert.equal(at({ kind: 'func', title: 'دالة أسية مع متتالية تراجعية وتكاملات', term: 't2' }), 'func/ft2');
  assert.equal(at({ kind: 'func', title: 'دالة لوغاريتمية', term: 't1', unit: 'log' }), 'func/ft1');
  assert.equal(at({ kind: 'func', title: 'دالة شاملة' }), 'func/fall');
  assert.equal(at({ kind: 'func', title: 'دالة شاملة', term: 't2' }, '2as'), 't2/ex');
  assert.equal(at({ kind: 'exclusive', title: 'مسألة: دراسة دالة أسية' }), 't1/ex');
});

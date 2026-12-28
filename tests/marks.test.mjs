import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELDS, parseMark, showMark, markOf, markText, joinHash, parseJoin, parseBareme } from '../platform/marks.js';

test('قراءة العلامة كما يكتبها الأستاذ', () => {
  for (const [s, v] of [['14', 14], ['14,5', 14.5], ['14.25', 14.25], ['١٤٫٥', 14.5], ['0', 0], ['20', 20], [' 9 ', 9], ['', null]]) assert.equal(parseMark(s), v, s);
  for (const s of ['21', '20.5', '-1', 'غ', '1.234', '1e1', '14,']) assert.ok(Number.isNaN(parseMark(s)), s);
  assert.equal(showMark(14.5), '14,5'); assert.equal(showMark(0), '0'); assert.equal(showMark(null), '');
});
test('الصفر علامة، والغائبة ليست صفرا', () => {
  assert.equal(markOf({ marks: { t2: { f1: 0 } } }, 't2', 'f1'), 0);
  assert.equal(markOf({}, 't2', 'f1'), null); assert.equal(markOf({ marks: { t2: { f1: 5 } } }, 't1', 'f1'), null);
});
test('نص الإشعار يذكر نوع العلامة ولا يذكر قيمتها', () => {
  assert.equal(markText('الفصل الثاني', ['f1'], []), '📊 تم وضع علامتك في الفرض الأول (الفصل الثاني)');
  assert.equal(markText('الفصل الأول', ['nd', 'kr'], ['w1']), '📊 تم وضع علاماتك في: الانضباط، الكراس، وعُدّلت علامتك في الواجب المنزلي الأول (الفصل الأول)');
  assert.equal(new Set(FIELDS.map((f) => f[0])).size, 8);
});
test('رابط القسم', () => {
  const c = { cid: 'mabc12xyz', name: '3 ع ت 1 / أ' };
  assert.deepEqual(parseJoin(joinHash(c)), c);
  for (const h of ['#/join/', '#/join/AB/x', '#/join/mabc12xyz/%E0%A4%A', '#/me', '']) assert.equal(parseJoin(h), null);
});
test('التنقيط', () => {
  assert.deepEqual(parseBareme('التمرين الأول: 6\n\nالتمرين الثاني : 5,5 ن\nالمسألة = ٨\nملاحظة'), [['التمرين الأول', 6], ['التمرين الثاني', 5.5], ['المسألة', 8], ['ملاحظة', null]]);
});

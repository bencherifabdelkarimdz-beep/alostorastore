import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupOf, nameKey, matchName, setCell, dateOf, packLists, unpackLists } from '../platform/xlsx.js';
import { testsMean, packDob, unpackDob, isDob, showDob } from '../platform/marks.js';

test('القسم من عنوان الورقة', () => {
  const t = (g) => `وثيقة حجز النقاط  الخاصة بـ:الفصل الأول السنة الدراسية : 2026-2027  الفوج التربوي : ${g} مادة : الرياضيات`;
  assert.deepEqual(groupOf(t('ثانية  ثانوي علوم تجريبية    1')), { level: '2as', stream: 'sciences', name: '2 ع ت 1' });
  assert.deepEqual(groupOf(t('ثالثة ثانوي تقني رياضي 2')), { level: '3as', stream: 'tech', name: '3 ت ر 2' });
  assert.deepEqual(groupOf(t('أولى ثانوي جذع مشترك علوم وتكنولوجيا 4')), { level: '1as', stream: 'st1', name: '1 ج م ع ت 4' });
  assert.equal(groupOf('شيء آخر'), null);
});
test('مطابقة الأسماء', () => {
  assert.equal(nameKey('بن عمر عبد القادر'), nameKey('عبدالقادر بن عمر')); assert.equal(nameKey('وهيبة أمينة'), nameKey('امينه وهيبه'));
  const L = ['تجريبي أمينة', 'تجريبي محمد ياسين', 'مثال زكرياء', 'مثال سارة', 'مثال سارة'];
  assert.deepEqual(matchName('امينة تجريبي', L), { i: 0, sure: true });
  assert.deepEqual(matchName('مثال زكريا', L), { i: 2, sure: false }); assert.deepEqual(matchName('ياسين تجريبي', L), { i: 1, sure: false });
  assert.equal(matchName('مثال سارة', L).sure, false); assert.equal(matchName('تجريبي', L), null); assert.equal(matchName('Amina T', L), null);
});
test('ملء الخانة', () => {
  const x = '<row r="9" spans="1:9"><c r="A9" s="2" t="s"><v>1</v></c><c r="E9" s="3"/><c r="G9" s="3" t="s"><v>4</v></c></row><row r="10"/>';
  assert.equal(setCell(x, 'E', 9, 14.5), x.replace('<c r="E9" s="3"/>', '<c r="E9" s="3"><v>14.5</v></c>'));
  assert.ok(setCell(x, 'G', 9, 7).includes('<c r="G9" s="3"><v>7</v></c></row>'));
  assert.ok(setCell(x, 'F', 9, 7).includes('<c r="E9" s="3"/><c r="F9"><v>7</v></c><c r="G9"'));
});
test('معدل الفروض', () => {
  assert.equal(testsMean({ marks: { t2: { f1: 10, f2: 13.25, mf: 3 } } }, 't2'), 11.63); assert.equal(testsMean({ marks: { t2: { f1: 0 } } }, 't2'), 0);
  assert.equal(testsMean({ marks: { t1: { mf: 7 } } }, 't1'), 7); assert.equal(testsMean({}, 't1'), null);
});
test('تاريخ الميلاد', () => {
  for (const v of ['2010-03-05', '5/3/2010', '05.03.2010', 40242]) assert.equal(dateOf(v), '2010-03-05', v);
  assert.equal(dateOf(''), ''); assert.equal(dateOf(14), '');
  const p = packDob('2010-03-05', 'mabc12', '0550'); assert.deepEqual(unpackDob({ phone: p }), { phone: '0550', dob: '2010-03-05', jc: 'mabc12' });
  assert.equal(packDob('', 'x', '0550'), '0550'); assert.deepEqual(unpackDob({ phone: '0550' }), { phone: '0550' }); assert.equal(isDob('2010-13-01'), false); assert.equal(showDob('2010-03-05'), '05/03/2010');
});
test('قوائم في رابط', async () => {
  const S = [{ id: '1', term: 't1', group: { level: '2as', stream: 'sciences', name: '2 ع ت 1' }, rows: [{ name: 'مثال سارة', d: '2010-03-05', m: { tq: 14, mf: 7.5, ex: 0 } }, { name: 'مثال ليلى', d: '', m: {} }] }];
  const t = await packLists(S); assert.match(t, /^[\w-]+$/); assert.deepEqual(await unpackLists(t), S); await assert.rejects(unpackLists(t.slice(0, 20)));
});

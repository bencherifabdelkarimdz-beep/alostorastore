// اختبارات الانضباط (platform/disc.js): حدود الشطب ونصوص الإنذار.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discOf, isOut, hwWarn, absWarn } from '../platform/disc.js';

const abs = (n, j = false) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['a' + j + i, { d: '2027-01-0' + (i + 1), j, at: 100 + i }]));
const hw = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['h' + i, { t: 'واجب', at: 100 + i }]));

test('تلميذ بلا سجل', () => assert.deepEqual(discOf({}), { hw: [], abs: [], un: 0, due: '' }));
test('الواجب الثاني يبلغ حد الشطب', () => {
  assert.equal(discOf({ disc: { hw: hw(1) } }).due, '');
  assert.equal(discOf({ disc: { hw: hw(2) } }).due, 'hw');
});
test('ثلاثة غيابات لا تكفي، والرابع يبلغ الحد، والمبرر لا يُحسب', () => {
  assert.equal(discOf({ disc: { abs: abs(3) } }).due, '');
  assert.equal(discOf({ disc: { abs: abs(4) } }).due, 'abs');
  const d = discOf({ disc: { abs: { ...abs(3), ...abs(4, true) } } });
  assert.equal(d.un, 3);
  assert.equal(d.due, '');
});
test('من أُعيد يبدأ عده من الصفر', () => assert.equal(discOf({ disc: { hw: hw(2), abs: abs(4), clr: 200 } }).due, ''));
test('المشطوب غير المرفوض عند التسجيل', () => {
  assert.equal(isOut({ status: 'blocked' }), false);
  assert.equal(isOut({ status: 'blocked', disc: { out: { at: 1, why: 'hw' } } }), true);
  assert.equal(isOut({ status: 'approved', disc: { out: { at: 1 } } }), false);
});
test('نصوص الإنذار تتبع العدد', () => {
  assert.match(hwWarn(1, 'س'), /واجبًا آخر/);
  assert.match(hwWarn(2, 'س'), /بلغت حد الشطب/);
  assert.match(absWarn(2, '2027-01-02'), /02\/01\/2027.*2 من 3/);
  assert.match(absWarn(3, '2027-01-02'), /أي غياب آخر/);
  assert.match(absWarn(4, '2027-01-02'), /بلغت حد الشطب/);
});

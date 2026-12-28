import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildPlan, replan, slots, wday, isoDay, dayIso, WORKS, WORK_LEVELS, MAX_PER_DAY, lessonTotal } from '../platform/study.js';

const from = isoDay('2026-12-27'); // يوم أحد

test('أيام الأسبوع والتواريخ', () => {
  assert.equal(wday(from), 0);
  assert.equal(dayIso(from), '2026-12-27');
  assert.deepEqual(slots([0], from, from + 14), [from, from + 7]);
});

test('البرنامج: مهام مرتبة في الأيام المختارة وحدها وقبل يوم الاختبار', () => {
  for (const [U, len] of [[1, 28], [3, 28], [6, 60], [3, 9], [2, 300]]) {
    const units = Array.from({ length: U }, (_, i) => 'k' + i), T = buildPlan(units, [6, 1, 4], from, from + len);
    assert.ok(T, `${U}/${len}`);
    T.forEach((t, i) => { assert.ok([6, 1, 4].includes(wday(t.d)) && t.d >= from && t.d < from + len); if (i) assert.ok(t.d >= T[i - 1].d); });
    units.forEach((u) => ['les', 'ex', 'bac'].forEach((s) => assert.equal(T.filter((t) => t.u === u && t.s === s).length, 1)));
    const per = {}; T.forEach((t) => { per[t.d] = (per[t.d] || 0) + 1; });
    assert.ok(Math.max(...Object.values(per)) <= MAX_PER_DAY);
    assert.equal(T.filter((t) => t.s === 'all').length, U > 1 ? 1 : 0);
  }
});

test('البرنامج: يرفض ما لا تكفيه الأيام', () => {
  assert.equal(buildPlan([], [0], from, from + 9), null);
  assert.equal(buildPlan(['a'], [], from, from + 9), null);
  assert.equal(buildPlan(['a', 'b', 'c', 'd', 'e'], [0], from, from + 7), null);
});

test('إعادة التوزيع: المنجز في مكانه والباقي من اليوم فصاعدا', () => {
  const T = buildPlan(['a', 'b'], [0, 2, 4], from, from + 28); T[0].ok = 1;
  const later = from + 10, R = replan(T, [0, 2, 4], later, from + 28);
  assert.equal(R.length, T.length);
  assert.equal(R.find((t) => t.ok).d, T[0].d);
  assert.ok(R.filter((t) => !t.ok).every((t) => t.d >= later));
  assert.equal(replan(T, [0], from + 27, from + 28), null);
});

test('المؤلفات: كل كتاب في الموسوعة موجود في الصفحة التعريفية، وصفحاته صحيحة', () => {
  const m = readFileSync(new URL('../mawsuat.html', import.meta.url), 'utf8');
  WORKS.forEach((w) => assert.ok(WORK_LEVELS[w.l] && w.n && w.d, w.n));
  WORKS.filter((w) => w.b).forEach((w) => {
    assert.ok(existsSync(new URL('../platform/books/' + w.b, import.meta.url)), w.b);
    assert.equal(+(m.match(new RegExp(`"b":"${w.b}","c":(\\d+)`)) || [])[1], w.c, w.b);
  });
});

test('المؤلفات: الأرقام الدولية صحيحة، وغلاف كل كتاب موجود', () => {
  const L = WORKS.filter((w) => w.isbn);
  assert.equal(L.length, 4);
  L.forEach((w) => {
    const d = w.isbn.replace(/-/g, '');
    assert.equal([...d].reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0) % 10, 0, w.n);
    if (w.img) assert.ok(existsSync(new URL('../platform/' + w.img, import.meta.url)), w.img);
  });
});

test('الحجز: المجموع يتبع عدد الحصص، والموضوع التحضيري بثمن واحد', () => {
  assert.deepEqual([1, 3, 10, 99, 0, NaN].map((n) => lessonTotal(0, n)), [500, 1500, 5000, 5000, 500, 500]);
  assert.deepEqual([lessonTotal(1, 4), lessonTotal(2, 1)], [1000, 1000]);
});

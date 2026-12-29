// اختبارات تقدم التلميذ (platform/progress.js) وبلاغات الأعطال (platform/errors.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { stamp, mergeMap, merge, same, alive, collect } = await import('../platform/progress.js').catch(async () => {
  // core.js يحتاج متصفحا: تكفي هنا الدوال النقية
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../platform/progress.js', import.meta.url), 'utf8').replace(/^import .*$/m, 'const backend = {};');
  return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
});

test('الجديد يأخذ وقته، والمحذوف يبقى أثره', () => {
  const a = stamp({}, ['x', 'y'], 10);
  assert.deepEqual(a, { x: 10, y: 10 });
  const b = stamp(a, ['y', 'z'], 20);
  assert.deepEqual(b, { x: -20, y: 10, z: 20 });
  assert.deepEqual(alive(b).sort(), ['y', 'z']);
});

test('ما أزاله التلميذ على هاتفه لا يعود من الحساب', () => {
  const cloud = { x: 10, y: 10 };
  assert.deepEqual(alive(mergeMap(cloud, stamp(cloud, ['y'], 30))), ['y']);
});

test('هاتف جديد فارغ يستعيد كل شيء من الحساب', () => {
  mem.clear();
  const m = merge(collect('u1', 50), { d: { a: 5, b: 6 }, f: { a: 7 }, u: {}, xp: 140, last: 20, streak: 4 });
  assert.deepEqual(alive(m.d).sort(), ['a', 'b']);
  assert.deepEqual([m.xp, m.last, m.streak], [140, 20, 4]);
});

test('ما أُنجز قبل هذه الميزة يُرفع، ولا يغلب ما في الحساب', () => {
  mem.clear();
  mem.set('alostora_done_u2', JSON.stringify(['old', 'gone']));
  const p = collect('u2', 99);
  assert.deepEqual(p.d, { old: 1, gone: 1 });
  assert.deepEqual(alive(merge(p, { d: { gone: -40 } }).d), ['old']);
});

test('المقارنة لا تتأثر بترتيب المفاتيح', () => {
  assert.ok(same({ d: { a: 1, b: 2 }, xp: 3 }, { d: { b: 2, a: 1 }, f: {}, u: {}, xp: 3, last: 0, streak: 0 }));
  assert.ok(!same({ d: { a: 1 } }, null));
});

test('القائمة لا تتجاوز ما تسمح به القواعد، ويبقى الأحدث', () => {
  const big = Object.fromEntries(Array.from({ length: 1600 }, (_, i) => ['t' + i, i + 1]));
  const m = mergeMap(big, {});
  assert.equal(Object.keys(m).length, 1500);
  assert.ok(m.t1599 && !m.t0);
});

const { readFileSync } = await import('node:fs');
const esrc = readFileSync(new URL('../platform/errors.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '');
const { describe, ignorable, hash } = await import('data:text/javascript;base64,' + Buffer.from('const backend = {}, devName = () => "";' + esrc).toString('base64'));

test('البلاغ فيه العطل ومكانه، دون روابط ولا بريد', () => {
  const e = new TypeError('x is undefined at https://site.dz/a?k=1 for sara@mail.dz');
  e.stack = 'TypeError: x\n  at f (https://h.io/platform/app.js?v=2:120:7)\n  at g (https://h.io/platform/core.js:9:1)';
  const s = describe(e);
  assert.match(s, /app\.js:120:7 < core\.js:9:1/);
  assert.doesNotMatch(s, /site\.dz|mail\.dz/);
  assert.ok(describe(new Error('ط'.repeat(5000))).length <= 600);
});

test('انقطاع الإنترنت وإضافات المتصفح ليست أعطالا', () => {
  assert.ok(ignorable({ code: 'unavailable' }));
  assert.ok(ignorable(new TypeError('Failed to fetch')));
  assert.ok(ignorable(null));
  assert.ok(!ignorable(new TypeError('x is not a function')));
  assert.match(hash('أي نص'), /^[a-z0-9]{1,10}$/);
});

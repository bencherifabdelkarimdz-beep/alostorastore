import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { KUTUB, KGROUPS, FOR, forStream, topicOf, orderText, ordered } from '../platform/kutub.js';

const keys = (st) => KUTUB.filter((w) => forStream(w, st)).map((w) => w.k);

test('كل كتاب له قسم وشعبة وغلاف، والمعرّفات لا تتكرر', () => {
  assert.equal(new Set(KUTUB.map((w) => w.k)).size, KUTUB.length);
  for (const w of KUTUB) {
    assert.ok(KGROUPS[w.g] && FOR[w.s], w.k);
    if (!w.art) assert.ok(existsSync(new URL(`../platform/covers/${w.k}.webp`, import.meta.url)), w.k);
  }
});

test('كل شعبة ترى كتبها', () => {
  assert.equal(keys('maths').length, KUTUB.length);
  assert.ok(!keys('sciences').includes('qisma') && !keys('sciences').includes('wasitiya'));
  assert.ok(keys('tech').includes('qisma') && !keys('tech').includes('wasitiya'));
  assert.deepEqual(keys('gestion'), ['tajzia', 'nihayat']);
});

test('الكتاب يُعرف بعنوانه في المنصة، ولا يختلط بغيره', () => {
  const t = (n) => ({ id: n, title: `كتاب الأستاذ بن شريف عبد الكريم في ${n}: تمارين` });
  const T = [t('الدوال الأصلية والمكاملة بالتجزئة'), t('الدوال الأصلية والتكاملات')];
  const by = (k) => KUTUB.find((w) => w.k === k);
  assert.equal(topicOf(by('asliya'), T), T[1]);
  assert.equal(topicOf(by('tajzia'), T), T[0]);
  assert.equal(topicOf(by('majami'), T), undefined);
});

test('الطلب المعلق وحده يمنع التكرار', () => {
  const w = KUTUB[0], r = { type: 'books', message: orderText(w), status: 'new' };
  assert.ok(ordered(w, [r]));
  assert.ok(!ordered(w, [{ ...r, status: 'done' }]) && !ordered(KUTUB[1], [r]));
});

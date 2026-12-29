import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyCode, daysUntil, fmtExp } from '../flexypro/license.js';

// كود اختبار «آمن»: منتهي الصلاحية (2020) ومربوط بجهاز وهمي TEST-0001 — موقّع صحيحًا
// فيجتاز التحقّق، لكنه لا يفعّل أي جهاز حقيقي (منتهٍ + جهاز مختلف)، فلا يُستغَلّ رغم نشره.
const HARMLESS = 'FLEXY-eyJ2IjoxLCJlIjoyMDIwMDEwMSwicCI6InkiLCJkIjoiVEVTVC0wMDAxIn0.9PonvAGP0Jus7YyIeRubgoYO5jSoHBfLVLB5yhV8198mw0eCNCrhbxpYxgJs7LYGydIkgqgMQkAwJjRn-84YoIdQNw6hEmgQmlrrDl8hAX5p2TXmfs3Syl0cF8xQ_IBN';

test('verifyCode: يقبل كودًا موقّعًا صحيحًا ويقرأ حمولته', async () => {
  const r = await verifyCode(HARMLESS);
  assert.equal(r.ok, true);
  assert.equal(r.payload.e, 20200101);
  assert.equal(r.payload.p, 'y');
  assert.equal(r.payload.d, 'TEST-0001');
});

test('verifyCode: يرفض كودًا مزوّر التوقيع (تبديل حرف)', async () => {
  const bad = HARMLESS.slice(0, -1) + (HARMLESS.slice(-1) === 'A' ? 'B' : 'A');
  assert.equal((await verifyCode(bad)).ok, false);
});

test('verifyCode: يرفض كودًا مزوّر الحمولة (رفع المدّة بتوقيع قديم)', async () => {
  const forged = Buffer.from(JSON.stringify({ v: 1, e: 20991231, p: 'y' })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const sig = HARMLESS.split('.')[1];
  assert.equal((await verifyCode('FLEXY-' + forged + '.' + sig)).ok, false);
});

test('verifyCode: يرفض نصًّا عشوائيًّا أو ناقصًا', async () => {
  assert.equal((await verifyCode('garbage')).ok, false);
  assert.equal((await verifyCode('')).ok, false);
  assert.equal((await verifyCode('FLEXY-nodot')).ok, false);
});

test('daysUntil/fmtExp: مدى الحياة والتواريخ', () => {
  assert.equal(daysUntil(0), Infinity);
  assert.equal(fmtExp(0), '');
  assert.equal(fmtExp(20271231), '31/12/2027');
});

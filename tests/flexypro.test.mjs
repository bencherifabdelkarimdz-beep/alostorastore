// اختبارات وحدة لمنطق GSM Flexy Pro — node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBalance } from '../flexypro/logic.js';

test('parseBalance يستخرج الرصيد من ردود الشبكة', () => {
  assert.equal(parseBalance('Votre solde est de 12450 DA'), 12450);
  assert.equal(parseBalance('رصيدك هو 2500 دج'), 2500);
  assert.equal(parseBalance('Solde: 1 800,00 DA'), 1800);
  assert.equal(parseBalance('رصيدك ٣٢٠٠ دج'), 3200);
  assert.equal(parseBalance(''), null);
  assert.equal(parseBalance('خطأ في الشبكة'), null);
});
import {
  normalizePhone, detectOperator, isValidPhone, buildUssd, telUri,
  isDuplicate, profitOf, debtBalance, rangeStart, report, toCsv, DEFAULT_OPERATORS, templateFor,
} from '../flexypro/logic.js';

test('templateFor و buildUssd حسب نوع الإرسال', () => {
  const ops = { djezzy: { name: 'جازي', ussd: '*770*{n}*{a}*{pin}#', ussdSub: '*700*{n}*{a}*{pin}#', pin: '0', prefixes: ['07'] } };
  assert.equal(templateFor(ops.djezzy, 'normal'), '*770*{n}*{a}*{pin}#');
  assert.equal(templateFor(ops.djezzy, 'sub'), '*700*{n}*{a}*{pin}#');
  assert.equal(templateFor(ops.djezzy, 'intl'), ''); // غير مضبوط
  assert.equal(buildUssd('djezzy', '0712345678', 200, ops, 'sub'), '*700*0712345678*200*0#');
  assert.equal(buildUssd('djezzy', '0712345678', 200, ops, 'intl'), '*770*0712345678*200*0#'); // يعود للعادي
});

test('normalizePhone يوحّد الصيغ المختلفة', () => {
  assert.equal(normalizePhone('0699 12 34 56'), '0699123456');
  assert.equal(normalizePhone('+213699123456'), '0699123456');
  assert.equal(normalizePhone('00213699123456'), '0699123456');
  assert.equal(normalizePhone('699123456'), '0699123456');
});

test('detectOperator يكشف المتعامل من البادئة', () => {
  assert.equal(detectOperator('0612345678'), 'mobilis');
  assert.equal(detectOperator('0712345678'), 'djezzy');
  assert.equal(detectOperator('0512345678'), 'ooredoo');
  assert.equal(detectOperator('0912345678'), '');
});

test('isValidPhone يقبل الأرقام الجزائرية فقط', () => {
  assert.ok(isValidPhone('0612345678'));
  assert.ok(!isValidPhone('061234')); // قصير
  assert.ok(!isValidPhone('0212345678')); // بادئة غير صحيحة
});

test('buildUssd و telUri', () => {
  assert.equal(buildUssd('djezzy', '0712345678', 200), '*770*0712345678*200*00000#');
  assert.equal(buildUssd('mobilis', '0612345678', 100), '*630*0612345678*04*100*11111#');
  assert.equal(telUri('*770*07*200*0#'), 'tel:*770*07*200*0%23');
});

test('isDuplicate يمنع التكرار ضمن النافذة فقط', () => {
  const now = 1_000_000;
  const txns = [{ phone: '0612345678', amount: 100, ts: now - 10_000 }];
  assert.ok(isDuplicate(txns, '0612345678', 100, now)); // خلال 45s
  assert.ok(!isDuplicate(txns, '0612345678', 200, now)); // مبلغ مختلف
  assert.ok(!isDuplicate(txns, '0612345678', 100, now + 60_000)); // بعد النافذة
});

test('profitOf يحسب الربح بالنسبة', () => {
  assert.equal(profitOf(1000, 'mobilis'), 50); // 5٪
  assert.equal(profitOf(200, 'djezzy'), 10);
});

test('debtBalance يجمع الديون ناقص التسديد', () => {
  const led = [
    { customerId: 'c1', type: 'debt', amount: 500 },
    { customerId: 'c1', type: 'pay', amount: 200 },
    { customerId: 'c2', type: 'debt', amount: 100 },
  ];
  assert.equal(debtBalance(led, 'c1'), 300);
  assert.equal(debtBalance(led, 'c2'), 100);
  assert.equal(debtBalance(led, 'cX'), 0);
});

test('rangeStart و report يجمعان ضمن المدة', () => {
  const now = new Date(2026, 5, 15, 12, 0, 0).getTime();
  const dayStart = rangeStart('day', now);
  assert.ok(dayStart <= now && new Date(dayStart).getHours() === 0);
  const txns = [
    { ts: now - 1000, op: 'mobilis', amount: 100, profit: 5, status: 'done' },
    { ts: now - 2000, op: 'djezzy', amount: 200, profit: 10, status: 'done' },
    { ts: now - 5 * 86400000, op: 'mobilis', amount: 999, profit: 50, status: 'done' }, // خارج اليوم
    { ts: now - 500, op: 'mobilis', amount: 50, profit: 2, status: 'cancelled' }, // ملغاة
  ];
  const r = report(txns, 'day', now);
  assert.equal(r.count, 2);
  assert.equal(r.sales, 300);
  assert.equal(r.profit, 15);
  assert.equal(r.byOp.mobilis.count, 1);
});

test('toCsv ينتج ترويسة وصفوفًا', () => {
  const csv = toCsv([{ ts: Date.now(), phone: '0612345678', op: 'mobilis', amount: 100, profit: 5, status: 'done' }]);
  const lines = csv.split('\r\n');
  assert.ok(lines[0].includes('الرقم'));
  assert.equal(lines.length, 2);
});

test('DEFAULT_OPERATORS مكتمل', () => {
  for (const k of ['mobilis', 'djezzy', 'ooredoo']) {
    assert.ok(DEFAULT_OPERATORS[k].ussd.includes('{n}') && DEFAULT_OPERATORS[k].ussd.includes('{a}'));
  }
});

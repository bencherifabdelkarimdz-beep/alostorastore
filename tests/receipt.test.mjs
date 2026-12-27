import { test } from 'node:test';
import assert from 'node:assert/strict';
import { receiptHtml, STATUS_AR } from '../flexypro/receipt.js';

const base = { shop: 'محل الأسطورة', shopPhone: '0550000000', op: 'جازي', phone: '0712345678', amount: 500, status: 'done', rno: 'ABC123', profit: 25 };

test('يحتوي بيانات الوصل الأساسية', () => {
  const h = receiptHtml(base);
  assert.match(h, /محل الأسطورة/);
  assert.match(h, /0550000000/);
  assert.match(h, /0712345678/);
  assert.match(h, /جازي/);
  assert.match(h, /500 دج/);
  assert.match(h, /تمّت/);
  assert.match(h, /ABC123/);
});

test('يخفي الربح افتراضيًّا ويُظهره عند الطلب', () => {
  assert.doesNotMatch(receiptHtml(base), /الربح/);
  assert.match(receiptHtml({ ...base, showProfit: true }), /الربح/);
});

test('عرض 80 مم يضبط حجم الصفحة', () => {
  assert.match(receiptHtml({ ...base, width: 80 }), /size:80mm/);
  assert.match(receiptHtml(base), /size:58mm/);
});

test('يهرّب المدخلات الخطرة', () => {
  const h = receiptHtml({ ...base, shop: '<script>x</script>' });
  assert.doesNotMatch(h, /<script>x<\/script>/);
  assert.match(h, /&lt;script&gt;/);
});

test('STATUS_AR يغطّي الحالات', () => {
  assert.equal(STATUS_AR.done, 'تمّت ✓');
  assert.ok(STATUS_AR.pending && STATUS_AR.debt);
});

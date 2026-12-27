// باني وصل حراري لعملية تعبئة — نصّ HTML جاهز للطابعات الحرارية (58mm / 80mm).
// دالة نقيّة بلا DOM ليسهل اختبارها.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dz = (n) => Number(n || 0).toLocaleString('en-US') + ' دج';

export const STATUS_AR = { done: 'تمّت ✓', pending: 'غير مؤكدة', debt: 'دين', cancelled: 'ملغاة' };

// o = { shop, shopPhone, op, date, amount, status, rno, profit, showProfit, width }
export function receiptHtml(o = {}) {
  const w = o.width === 80 ? '80mm' : '58mm';
  const pad = o.width === 80 ? '4mm' : '2mm';
  const base = o.width === 80 ? 13 : 12;
  const rows = [
    ['التاريخ', esc(o.date || '')],
    ['الرقم', `<span dir="ltr">${esc(o.phone || '')}</span>`],
    ['المتعامل', esc(o.op || '')],
    ['الحالة', esc(STATUS_AR[o.status] || o.status || '')],
    ['رقم الوصل', `<span dir="ltr">${esc(o.rno || '')}</span>`],
  ];
  if (o.showProfit) rows.push(['الربح', dz(o.profit)]);
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>وصل</title>
<style>
  @page{size:${w} auto;margin:0}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${w};background:#fff;color:#000}
  body{padding:${pad};font-family:'Tahoma','Arial',sans-serif;font-size:${base}px;line-height:1.5}
  .c{text-align:center}
  .shop{font-size:${base + 5}px;font-weight:800}
  .sub{font-size:${base - 2}px}
  hr{border:0;border-top:1px dashed #000;margin:5px 0}
  .t{font-weight:800;text-align:center;font-size:${base + 1}px;margin:2px 0}
  .row{display:flex;justify-content:space-between;gap:8px;margin:2px 0}
  .row span:last-child{font-weight:700}
  .amt{font-size:${base + 8}px;font-weight:800;text-align:center;margin:4px 0}
  .ft{font-size:${base - 3}px;text-align:center;margin-top:6px}
</style></head>
<body>
  <div class="c shop">${esc(o.shop || 'محلّي')}</div>
  ${o.shopPhone ? `<div class="c sub" dir="ltr">${esc(o.shopPhone)}</div>` : ''}
  <hr>
  <div class="t">وصل تعبئة رصيد</div>
  ${rows.map(([k, v]) => `<div class="row"><span>${k}</span><span>${v}</span></div>`).join('')}
  <hr>
  <div class="amt">${dz(o.amount)}</div>
  <hr>
  <div class="ft c">شكرًا لتعاملكم 🌿<br>${esc(o.shop || '')} — GSM Flexy Pro</div>
</body></html>`;
}

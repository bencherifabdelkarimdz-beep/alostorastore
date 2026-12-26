// يشغّل الخادم وينتظر نتيجة الجهاز، ثم يطبعها ويحدد نجاح الفحص.
process.env.INJECT = '1';
const T0 = Date.now(); let n = 0;
require('./serve.js')(8124, (r) => {
  console.log(r.ua, r.size.join('×'), 'فتح الصفحة', r.nav, 'ms');
  r.steps.forEach(([ok, n, x]) => console.log(ok ? 'PASS' : 'FAIL', n, x));
  r.errors.forEach((e) => console.log('ERROR', e)); if (r.cached) console.log('المحفوظ', r.cached); if (r.check) console.log(r.check);
  setTimeout(() => process.exit(r.ok ? 0 : 1), 500);
}, (l) => { // سجل بما طلبه الجهاز، لمعرفة أين توقف إن لم يرسل نتيجة
  if (/\/log|\/off|\/platform\/(\?|$)|sw\.js/.test(l)) console.log(((Date.now() - T0) / 1000).toFixed(1) + 's', decodeURIComponent(l)); else n++;
  if (/\/platform\/\?/.test(l)) require('fs').writeFileSync(__dirname + '/out/opened', '');
}).then(() => console.log('الخادم جاهز'));
setTimeout(() => { console.log('FAIL لم تصل أي نتيجة من الجهاز، وعدد الملفات المطلوبة', n); process.exit(1); }, +(process.env.WAIT || 300) * 1000);

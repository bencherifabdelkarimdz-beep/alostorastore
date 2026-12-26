// يشغّل الخادم وينتظر نتيجة الجهاز، ثم يطبعها ويحدد نجاح الفحص.
process.env.INJECT = '1';
require('./serve.js')(8124, (r) => {
  console.log(r.ua, r.size.join('×'), 'فتح الصفحة', r.nav, 'ms');
  r.steps.forEach(([ok, n, x]) => console.log(ok ? 'PASS' : 'FAIL', n, x));
  r.errors.forEach((e) => console.log('ERROR', e)); if (r.cached) console.log('المحفوظ', r.cached); if (r.check) console.log(r.check);
  setTimeout(() => process.exit(r.ok ? 0 : 1), 500);
}).then(() => console.log('الخادم جاهز'));
setTimeout(() => { console.log('FAIL لم تصل أي نتيجة من الجهاز'); process.exit(1); }, +(process.env.WAIT || 300) * 1000);

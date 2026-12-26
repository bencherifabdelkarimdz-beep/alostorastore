// رحلة تلميذ كاملة تجري داخل المتصفح نفسه، فتصلح لأي جهاز حقيقي أو محاكى دون أدوات قيادة.
(async () => {
  const out = { ua: navigator.userAgent, size: [innerWidth, innerHeight], steps: [], errors: [] };
  addEventListener('error', (e) => out.errors.push(e.message)); addEventListener('unhandledrejection', (e) => out.errors.push(String(e.reason && e.reason.message || e.reason)));
  const $ = (s) => document.querySelector(s), sleep = (t) => new Promise((r) => setTimeout(r, t));
  const till = async (f, n, ms = 30000) => { const t = Date.now(); for (;;) { const v = typeof f === 'string' ? $(f) : f(); if (v) return v; if (Date.now() - t > ms) throw new Error('لم يظهر: ' + n); await sleep(60); } };
  const step = async (n, f) => { const t = performance.now(); try { await f(); await sleep(250); const w = document.documentElement.scrollWidth; if (w > innerWidth + 1) throw new Error(`عرض زائد ${w} > ${innerWidth}`); out.steps.push([true, n, Math.round(performance.now() - t)]); } catch (e) { out.steps.push([false, n, e.message]); } };
  const go = (h) => { location.hash = h; };
  await step('فتح المنصة وظهور الدخول', () => till('#f [name=email]', 'الدخول'));
  await step('صفحة التثبيت', async () => { go('#/install'); await till('#isteps li', 'الخطوات'); });
  await step('الدخول بحساب تلميذ', async () => { go('#/'); await till('#f', 'النموذج'); localStorage.setItem('alo-follow-u_sci', '1'); $('#f').email.value = 'tilmidh@demo.dz'; $('#f').password.value = 'demo123'; $('#f button.pri').click(); await till('.urow', 'الوحدات'); });
  await step('فتح وحدة', async () => { (await till('.urow:not(.none)', 'وحدة فيها مواضيع')).click(); await till('.card', 'المواضيع'); });
  await step('فتح موضوع وعرض معادلاته', async () => { $('.card').click(); await till('.sheet .katex', 'المعادلات'); });
  await step('البحث في كل المواضيع', async () => { go('#/all'); await till('#q', 'البحث'); });
  await step('الواجبات', async () => { go('#/homework'); await till(() => /#\/homework/.test(location.hash) && $('main'), 'الواجبات'); });
  await step('فحص الجهاز', async () => { go('#/check'); await till(() => window.__check, 'نتيجة الفحص', 45000); out.check = window.__check.rep; });
  out.ok = !out.errors.length && out.steps.every((s) => s[0]);
  out.nav = Math.round((performance.getEntriesByType('navigation')[0] || {}).domContentLoadedEventEnd || 0);
  const body = JSON.stringify(out); document.title = out.ok ? 'CI-OK' : 'CI-FAIL';
  await fetch('/report', { method: 'POST', body });
})();

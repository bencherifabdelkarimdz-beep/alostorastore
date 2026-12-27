// رحلة تلميذ كاملة تجري داخل المتصفح نفسه، فتصلح لأي جهاز حقيقي أو محاكى دون أدوات قيادة.
(async () => {
  const saved = sessionStorage.getItem('ci'), FULL = !!saved || /ci=offline/.test(location.search);
  const out = saved ? JSON.parse(saved) : { ua: navigator.userAgent, size: [innerWidth, innerHeight], steps: [], errors: [] };
  addEventListener('error', (e) => out.errors.push(e.message)); addEventListener('unhandledrejection', (e) => out.errors.push(String(e.reason && e.reason.message || e.reason)));
  const $ = (s) => document.querySelector(s), sleep = (t) => new Promise((r) => setTimeout(r, t));
  const till = async (f, n, ms = 30000) => { const t = Date.now(); for (;;) { const v = typeof f === 'string' ? $(f) : f(); if (v) return v; if (Date.now() - t > ms) throw new Error('لم يظهر: ' + n); await sleep(60); } };
  const step = async (n, f) => { const t = performance.now(); if (FULL) fetch('/log?' + encodeURIComponent(n), { method: 'POST' }).catch(() => {}); try { await f(); await sleep(250); const w = document.documentElement.scrollWidth; if (w > innerWidth + 1) throw new Error(`عرض زائد ${w} > ${innerWidth}`); out.steps.push([true, n, Math.round(performance.now() - t)]); } catch (e) { out.steps.push([false, n, e.message]); } };
  const go = (h) => { location.hash = h; };
  if (saved) {
    await step('إعادة الفتح دون إنترنت', () => { go('#/'); return till('.today .tile', 'درس اليوم'); });
    await step('قراءة موضوع دون إنترنت', async () => {
      go('#/term/t1'); (await till('.fd a[href^="#/topic"]', 'المواضيع')).click(); await till('.sheet .katex', 'المعادلات');
      // load يطلب الخط فعلا وينتظره، أما check فقد يسبق بدء تحميله على جهاز بطيء
      for (const [f, s] of [['16px Cairo', 'أ'], ['16px KaTeX_Main', 'x'], ['16px Naskh', 'أ'], ['16px Yad', 'أ'], ['700 16px Kufi', 'أ']]) { const l = await document.fonts.load(f, s); if (!l.length || l.some((x) => x.status !== 'loaded')) throw new Error('خط ناقص: ' + f); }
    });
    return send();
  }
  await step('فتح المنصة وظهور الدخول', () => till('#f [name=email]', 'الدخول'));
  await step('صفحة التثبيت', async () => { go('#/install'); await till('#isteps li', 'الخطوات'); });
  await step('الدخول بحساب تلميذ', async () => { go('#/'); await till('#f', 'النموذج'); localStorage.setItem('alo-follow-u_sci', '1'); $('#f').email.value = 'tilmidh@demo.dz'; $('#f').password.value = 'demo123'; $('#f button.pri').click(); await till('.today .tile', 'درس اليوم'); });
  await step('فتح وحدة', async () => { go('#/plan'); (await till('.tm[href="#/term/t1"]', 'الفصل')).click(); await till('.fd a[href^="#/topic"]', 'المواضيع حسب النوع'); (await till('[data-k=unit]', 'حسب الوحدة')).click(); const s = await till('summary.urow', 'وحدة فيها مواضيع'); if (!s.parentElement.open) s.click(); (await till('.ud[open] a[href^="#/unit"]', 'صفحة الوحدة')).click(); await till('.card', 'المواضيع'); });
  await step('فتح موضوع وعرض معادلاته', async () => { $('.card').click(); await till('.sheet .katex', 'المعادلات'); });
  await step('البحث في كل المواضيع', async () => { go('#/all'); await till('#q', 'البحث'); });
  await step('الواجبات', async () => { go('#/homework'); await till(() => /#\/homework/.test(location.hash) && $('main'), 'الواجبات'); });
  await step('فحص الجهاز', async () => { go('#/check'); await till(() => window.__check, 'نتيجة الفحص', 45000); out.check = window.__check.rep; });
  if (FULL) {
    await step('حفظ المنصة للعمل دون إنترنت', async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!await Promise.race([navigator.serviceWorker.ready, sleep(120000)])) throw new Error('حالة العامل: ' + (reg ? JSON.stringify([!!reg.installing, !!reg.waiting, !!reg.active]) : 'غير مسجّل'));
      out.cached = (await Promise.all((await caches.keys()).map(async (k) => k + ':' + (await (await caches.open(k)).keys()).length))).join(' ');
    });
    if (out.steps.every((s) => s[0])) { sessionStorage.setItem('ci', JSON.stringify(out)); await fetch('/off'); return location.reload(); }
  }
  await send();
  async function send() {
  out.ok = !out.errors.length && out.steps.every((s) => s[0]);
  out.nav = Math.round((performance.getEntriesByType('navigation')[0] || {}).domContentLoadedEventEnd || 0);
  const body = JSON.stringify(out); document.title = out.ok ? 'CI-OK' : 'CI-FAIL';
  await fetch('/report', { method: 'POST', body });
  }
})();

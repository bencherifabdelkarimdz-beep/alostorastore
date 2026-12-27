// فحص المنصة على مقاسات ومتصفحات مختلفة:  node tests/devices.js chromium|msedge|chrome|webkit
const pw = require('playwright'), fs = require('fs'), path = require('path'), serve = require('./serve.js');
const which = process.argv[2] || 'chromium', PORT = 8124, U = `http://localhost:${PORT}/alostorastore/platform/`;
const OUT = path.join(process.env.OUT || path.join(__dirname, 'out')); fs.mkdirSync(OUT, { recursive: true });
const D = pw.devices, IOS = which === 'webkit';
const SETS = IOS ? { 'iphone-se': D['iPhone SE'], 'iphone-15': D['iPhone 15'], ipad: D['iPad (gen 7)'] }
  : { 'android-small': { ...D['Galaxy S9+'], viewport: { width: 340, height: 660 } }, 'android-pixel': D['Pixel 7'], 'windows-laptop': { viewport: { width: 1366, height: 768 } }, 'windows-wide': { viewport: { width: 1920, height: 1080 } } };
(async () => {
  const waiting = {}; let bad = 0;
  const stop = await serve(PORT, (r) => { const w = waiting[r.size[0]]; if (w) w(r); });
  const b = await (IOS ? pw.webkit.launch() : pw.chromium.launch(which === 'chromium' ? {} : { channel: which }));
  const say = (c, d, m) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', `[${which}/${d}]`, m); };
  await Promise.all(Object.entries(SETS).map(async ([name, dev]) => {
    const { defaultBrowserType, ...o } = dev, c = await b.newContext(o), p = await c.newPage(); let w = 0;
    try {
      const ext = new Set(); p.on('request', (r) => { const h = new URL(r.url()).host; if (h && h !== `localhost:${PORT}`) ext.add(h); });
      const got = new Promise((r) => { waiting[(w = o.viewport.width)] = r; });
      await p.goto(U + '?ci');
      const r = await Promise.race([got, new Promise((_, no) => setTimeout(() => no(new Error('انتهى الوقت دون نتيجة')), 90000))]);
      r.steps.forEach(([ok, n, x]) => say(ok, name, `${n} (${x}${ok ? ' ms' : ''})`));
      say(!r.errors.length, name, 'دون أخطاء ' + r.errors.join(' | '));
      const e = [...ext].filter((h) => !/^(firestore|identitytoolkit)\.googleapis\.com$/.test(h)); say(!e.length, name, 'لا طلبات لمواقع خارجية ' + e.join(' '));
      await p.screenshot({ path: path.join(OUT, `${which}-${name}-check.png`) });
      for (const h of ['', 'install']) { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForSelector(h ? '#isteps' : '.today'); await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, `${which}-${name}-${h || 'home'}.png`) }); }
      if (!IOS) { // WebKit في Playwright لا يشغّل Service Worker دون اتصال
        await p.goto(U); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForSelector('.today');
        const cdp = await c.newCDPSession(p), er = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter((x) => x.errorId !== 'in-incognito');
        say(!er.length, name, 'قابلة للتثبيت ' + JSON.stringify(er));
        const mf = await cdp.send('Page.getAppManifest'); say(!mf.errors.length, name, 'ملف التطبيق سليم ' + JSON.stringify(mf.errors));
        await c.setOffline(true); await p.reload(); await p.waitForSelector('.today .tile', { timeout: 15000 }); await p.evaluate(() => { location.hash = '#/term/t1'; }); await p.waitForSelector('.fd a[href^="#/topic"]', { state: 'attached' });
        await p.evaluate(() => document.querySelector('.fd a[href^="#/topic"]').click()); await p.waitForSelector('.sheet .katex'); 
        say(await p.evaluate(async () => (await Promise.all([document.fonts.load('16px Cairo', 'أ'), document.fonts.load('16px KaTeX_Main', 'x')])).every((l) => l.length && l.every((x) => x.status === 'loaded'))), name, 'تعمل دون إنترنت بخطوطها ومعادلاتها');
      }
    } catch (e) { say(false, name, e.message.split('\n')[0]); await p.screenshot({ path: path.join(OUT, `${which}-${name}-fail.png`) }).catch(() => {}); }
    await c.close();
  }));
  await b.close(); stop(); console.log(bad ? `${bad} فشل` : 'كل الفحوص ناجحة'); process.exit(bad ? 1 : 0);
})();

// خادم محلي للمنصة بوضعها التجريبي (بيانات وهمية، دون أي اتصال بحسابات التلاميذ).
// ‎/report يستقبل نتيجة tests/scenario.js من أي متصفح حقيقي.
const LIVE = process.env.LIVE; // LIVE=1 يبقي إعدادات Firebase الحقيقية
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), BASE = '/alostorastore';
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
module.exports = (port = 8124, onReport = () => {}, onLog = () => {}) => new Promise((ok) => {
  let off = false; // بعد ‎/off ينقطع كل شيء إلا إرسال النتيجة، كأن الإنترنت انقطع
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/report') { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { s.end('ok'); onReport(JSON.parse(b)); }); return; }
    onLog((off ? 'مقطوع ' : '') + u.pathname + u.search);
    if (u.pathname === '/log') return s.end('ok');
    if (u.pathname === '/off') { off = true; return s.end('ok'); }
    if (off) return q.socket.destroy();
    let p = decodeURIComponent(u.pathname);
    if (!p.startsWith(BASE + '/')) { s.writeHead(404); return s.end(); }
    p = p.slice(BASE.length); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    let b = fs.readFileSync(f);
    if (!LIVE && p === '/platform/firebase-config.js') b = "export const CONFIG={apiKey:''};";
    if (p === '/platform/index.html' && (process.env.INJECT || u.searchParams.has('ci'))) b = b.toString().replace('</body>', () => `<script>${fs.readFileSync(path.join(__dirname, 'scenario.js'))}</script></body>`); // داخل الصفحة نفسها كي يبقى معها دون إنترنت
    s.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); s.end(b);
  });
  srv.listen(port, () => ok(() => { srv.close(); srv.closeAllConnections(); }));
});

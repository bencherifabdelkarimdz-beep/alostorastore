#!/usr/bin/env node
// فحص سلامة المستودع قبل النشر — بلا أي تبعيّات خارجية.
// يشغّله البشر (npm run check) وتشغّله CI عند كل دفع. يفشل بأول خطأ حقيقي.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
let fails = 0;
const ok = (m) => console.log('  \x1b[32m✓\x1b[0m ' + m);
const bad = (m) => {
  console.log('  \x1b[31m✗ ' + m + '\x1b[0m');
  fails++;
};
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const walk = (dir, out = []) => {
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, name);
    if (/node_modules|\.git|tests\/out/.test(rel)) continue;
    const st = statSync(join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
};
const files = walk('.');

// 1) كل ملفات JavaScript سليمة نحويًّا
console.log('\n• فحص صياغة JavaScript');
const js = files.filter((f) => extname(f) === '.js' || extname(f) === '.mjs');
for (const f of js) {
  try {
    execFileSync(process.execPath, ['--check', join(ROOT, f)], { stdio: 'pipe' });
  } catch (e) {
    bad(
      `صياغة خاطئة: ${f}\n${String(e.stderr || e)
        .split('\n')
        .slice(0, 3)
        .join('\n')}`,
    );
  }
}
if (!fails) ok(`${js.length} ملف JavaScript سليم`);

// 2) كل ملفات JSON صالحة
console.log('\n• فحص JSON');
let jbad = 0;
for (const f of files.filter((f) => extname(f) === '.json' || f.endsWith('.webmanifest'))) {
  try {
    JSON.parse(read(f));
  } catch (e) {
    bad(`JSON غير صالح: ${f} — ${e.message}`);
    jbad++;
  }
}
if (!jbad) ok('كل ملفات JSON صالحة');

// 3) مفتاح Firebase الحقيقي موجود، ولم تتسرّب نسخة الوضع التجريبي الفارغة
console.log('\n• أمان إعدادات Firebase');
const cfg = read('platform/firebase-config.js');
if (/apiKey:\s*['"][A-Za-z0-9_-]{20,}['"]/.test(cfg)) ok('مفتاح Firebase الحقيقي موجود في firebase-config.js');
else bad('مفتاح Firebase ناقص في firebase-config.js (قد تُنشر المنصة في الوضع التجريبي)');
if (/apiKey:\s*['"]['"]/.test(cfg)) bad('تسرّبت نسخة الوضع التجريبي الفارغة (apiKey فارغ) إلى الملف المنشور');
else ok('لا تسرّب لنسخة الوضع التجريبي');

// 4) لا روابط محلية مكسورة في صفحات المنصّة (كل ملف مشار إليه موجود فعلًا)
console.log('\n• الروابط المحلية في صفحات المنصّة');
let lbad = 0;
for (const page of ['platform/index.html', 'platform/admin.html', 'platform/privacy.html', 'platform/delete-account.html', 'flexypro/index.html']) {
  const h = read(page);
  const baseDir = page.slice(0, page.lastIndexOf('/'));
  const refs = [...h.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:)?\/\/|^data:|^mailto:|^#/.test(u));
  for (const u of new Set(refs)) {
    const clean = u.split(/[?#]/)[0];
    try {
      statSync(join(ROOT, baseDir, clean));
    } catch {
      bad(`${page}: رابط مكسور إلى ${u}`);
      lbad++;
    }
  }
}
if (!lbad) ok('كل الروابط المحلية في صفحات المنصّة وتطبيق الفليكسي تشير إلى ملفات موجودة');
const idx = read('platform/index.html');
if (/vendor\/katex\/katex\.min\.js/.test(idx)) ok('KaTeX مستضاف محليًّا (يعمل دون إنترنت)');
else bad('مرجع KaTeX مفقود في platform/index.html');

// 5) رقم نسخة الـ Service Worker موجود (ليُدفع التحديث للأجهزة)
console.log('\n• الـ Service Worker');
const sw = read('platform/sw.js');
if (/const V\s*=\s*['"][\w-]+['"]/.test(sw)) ok('نسخة الـ Service Worker محدّدة: ' + (sw.match(/const V\s*=\s*['"]([\w-]+)['"]/) || [])[1]);
else bad('رقم نسخة الـ Service Worker مفقود في platform/sw.js');

// كل ملف تحتاجه صفحة التلميذ موجود في قائمة الحفظ SHELL، وإلا فتحت المنصة ناقصة دون إنترنت
const shell = new Set([...(sw.match(/const SHELL=\[([^\]]*)\]/) || ['', ''])[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
const need = new Set([...idx.matchAll(/<(?:script|link|img)[^>]*(?:src|href)="([\w.-]+\.(?:js|css|png|webp))"/g)].map((m) => m[1]));
const visit = (f) => {
  need.add(f);
  for (const m of read('platform/' + f).matchAll(/(?:^|\n)\s*(?:import|export)[^'"\n]*from\s*'\.\/([\w.-]+\.js)'/g)) if (!need.has(m[1]) || !seen.has(m[1])) (seen.add(m[1]), visit(m[1]));
};
const seen = new Set(['app.js']);
visit('app.js');
const lost = [...need].filter((f) => !shell.has(f));
const ghost = [...shell].filter((f) => f !== './' && !files.includes('platform/' + f));
if (lost.length) bad('ملفات تحتاجها صفحة التلميذ وليست في SHELL داخل sw.js: ' + lost.join('، '));
if (ghost.length) bad('ملفات في SHELL غير موجودة: ' + ghost.join('، '));
if (!lost.length && !ghost.length) ok(`${need.size} ملفا تحتاجها صفحة التلميذ، وكلها محفوظة للعمل دون إنترنت`);

// تغيّر ملف من ملفات التلميذ دون رفع رقم النسخة = التحديث لا يصل كاملا. يُقارن بما هو منشور (origin/main)
try {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'pipe' }).toString();
  const base = git('show', 'origin/main:platform/sw.js').match(/const V\s*=\s*['"]([\w-]+)['"]/)[1];
  const cur = sw.match(/const V\s*=\s*['"]([\w-]+)['"]/)[1];
  const diff = git('diff', '--name-only', 'origin/main', '--', 'platform').split('\n').map((f) => f.replace('platform/', '')).filter((f) => shell.has(f));
  if (diff.length && base === cur) bad(`تغيّرت ملفات منشورة (${diff.join('، ')}) ولم يُرفع رقم النسخة V في platform/sw.js`);
  else ok(diff.length ? `رقم النسخة رُفع: ${base} ← ${cur}` : 'لا تغيير في ملفات صفحة التلميذ');
} catch {
  ok('لا توجد نسخة منشورة للمقارنة (origin/main)، تُرك فحص رقم النسخة');
}

// 6) صفحات HTML الجذرية سليمة الهيكل (عربية، RTL، لها عنوان)
console.log('\n• هيكل صفحات HTML');
let hbad = 0;
for (const f of files.filter((f) => extname(f) === '.html' && !f.includes('/'))) {
  const h = read(f);
  if (!/<!doctype html>/i.test(h)) {
    bad(`${f}: ينقص <!DOCTYPE html>`);
    hbad++;
  }
  if (!/<html[^>]*lang=["']ar["']/.test(h) || !/dir=["']rtl["']/.test(h)) {
    bad(`${f}: ينقص lang="ar" أو dir="rtl"`);
    hbad++;
  }
  if (!/<title>[^<]+<\/title>/.test(h)) {
    bad(`${f}: ينقص <title>`);
    hbad++;
  }
}
if (!hbad) ok('كل صفحات HTML الجذرية سليمة الهيكل');

console.log('');
if (fails) {
  console.log(`\x1b[31m✗ ${fails} مشكلة — أصلحها قبل النشر.\x1b[0m\n`);
  process.exit(1);
}
console.log('\x1b[32m✓ كل الفحوص ناجحة.\x1b[0m\n');

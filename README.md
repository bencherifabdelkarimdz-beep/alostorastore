<div dir="rtl">

# متجر الأسطورة ومنصّة الأسطورة التعليمية

موقع ثابت (HTML/CSS/JavaScript) للأستاذ **بن شريف عبد الكريم**، يضمّ:

- **منصّة الأسطورة** (`platform/`): تطبيق ويب تعليمي للرياضيات (PWA يعمل دون إنترنت) مبني على Firebase (مصادقة + Firestore)، منظّم حسب التوزيع السنوي للمنهج.
- **متجر البرامج** (الصفحات الجذرية): صفحات عرض وتحميل لبرامج ويندوز (`GSM Flexy Pro`، `تيسير`، `education`، `حماية البيانات`...).

🌐 **الأسطورة تكنولوجي — الصفحة الرئيسية:** https://bencherifabdelkarimdz-beep.github.io/alostorastore/

🛍️ **المتجر الرسمي:** https://bencherifabdelkarimdz-beep.github.io/alostorastore/store.html

## البنية

| المسار | المحتوى |
|---|---|
| `platform/` | المنصّة التعليمية: `index.html`, `app.js`, `admin.js`, `core.js`, `curriculum.js`, الـ Service Worker `sw.js`، ومكتبات محليّة في `vendor/` |
| `*.html` (الجذر) | صفحات المتجر + `market.css` |
| `scripts/check.mjs` | فحص سلامة المستودع قبل النشر |
| `tests/` | اختبارات: وحدة (`*.test.mjs`) + فحص على الأجهزة (Playwright) |
| `.github/workflows/` | الفحوص التلقائية (CI) |

## التطوير

```bash
npm install        # مرّة واحدة
npm run check      # فحص السلامة (صياغة، روابط، أمان الإعدادات)
npm test           # اختبارات الوحدة
npm run lint       # جودة الكود (ESLint)
npm run verify     # check + test معًا قبل النشر
```

لتجربة المنصّة محليًّا في الوضع التجريبي (بيانات وهمية، دون أي اتصال بحسابات حقيقية):

```bash
node tests/serve.js   # ثم افتح http://localhost:8124/alostorastore/platform/
```

## النشر

الموقع يُنشر تلقائيًّا عبر **GitHub Pages** من فرع `main`. بعد الدمج، ارفع رقم نسخة الـ Service Worker في `platform/sw.js` (`const V='alo-vNN'`) ليصل التحديث لأجهزة التلاميذ.

## الأمان

مفتاح Firebase الويب (`apiKey`) **علنيّ بطبيعته** ويبقى في `platform/firebase-config.js`؛ حماية البيانات تتمّ عبر `platform/firestore.rules`. لا تُودِع أي سرّ آخر في المستودع. راجع [`SECURITY.md`](SECURITY.md).

</div>

مكتبات محفوظة كما نشرها أصحابها كي لا تعتمد المنصة على مواقع خارجية:

- firebase 10.14.1 (Apache-2.0): يشمل firebase-messaging لإشعارات الهاتف، وعُدّل عنوان استيراد `firebase-app.js` فقط ليصير محليا.
- katex 0.16.11 (MIT): بخطوط woff2 فقط.
- Cairo من @fontsource/cairo (OFL-1.1).
- خطوط `khutut` من @fontsource (OFL-1.1): Reem Kufi للعناوين، وNoto Naskh Arabic للورقة الرسمية، وPlaypen Sans Arabic للكراس.
- pdf.js 4.10.38 من pdfjs-dist (Apache-2.0)، نسخة legacy: لوحة المشرف وحدها تحمّلها، عند إرفاق ملف PDF بعلامة.
- html2canvas 1.4.1 وjspdf 2.5.1 (MIT): تُحمّلان عند طلب ملف PDF فقط.

عند ترقية أي مكتبة ارفع رقم `L` في `platform/sw.js`.

// منطق GSM Flexy Pro النقيّ — بلا متصفّح ولا تخزين، فيُختبر وحده بـ node.
// يضمّ: كشف المتعامل، بناء كود USSD، حارس التكرار، حساب الأرباح، تجميع التقارير.

// المتعاملون الافتراضيون (قابلون للتعديل من الإعدادات). القوالب حسب صيغ الشبكات الجزائرية.
export const DEFAULT_OPERATORS = {
  mobilis: { name: 'موبيليس', prefixes: ['06'], ussd: '*630*{n}*04*{a}*{pin}#', pin: '', profit: 5, color: '#1f8a4c', balUssd: '*222#' },
  djezzy: { name: 'جازي', prefixes: ['07'], ussd: '*770*{n}*{a}*{pin}#', pin: '', profit: 5, color: '#d4361e', balUssd: '*710#' },
  ooredoo: { name: 'أوريدو', prefixes: ['05'], ussd: '*580*{n}*{a}*{pin}#', pin: '', profit: 5, color: '#c8102e', balUssd: '*222#' },
};

export const OP_KEYS = Object.keys(DEFAULT_OPERATORS);

// توحيد الرقم: إزالة الفراغات والرموز، وتحويل +213 / 00213 / 213 إلى 0.
export function normalizePhone(raw) {
  let s = String(raw || '').replace(/[^\d+]/g, '');
  s = s.replace(/^\+?00?213/, '0').replace(/^\+/, '');
  if (/^213\d/.test(s)) s = '0' + s.slice(3);
  if (s.length === 9 && /^[5-7]/.test(s)) s = '0' + s; // رقم بلا صفر بادئ
  return s;
}

// كشف المتعامل من بادئة الرقم. يُرجع مفتاح المتعامل أو ''.
export function detectOperator(phone, operators = DEFAULT_OPERATORS) {
  const n = normalizePhone(phone);
  for (const [key, op] of Object.entries(operators)) {
    if ((op.prefixes || []).some((p) => n.startsWith(p))) return key;
  }
  return '';
}

export function isValidPhone(phone) {
  const n = normalizePhone(phone);
  return /^0[5-7]\d{8}$/.test(n);
}

// قالب الإرسال حسب النوع: عادي | اشتراك | دولي. يعود للعادي إن لم يُضبط الخاص.
export function templateFor(op, type = 'normal') {
  if (!op) return '';
  if (type === 'sub') return op.ussdSub || '';
  if (type === 'intl') return op.ussdIntl || '';
  return op.ussd || '';
}

// لا تُنشر رموز PIN؛ يضبط التاجر الرمز الخاص بشريحته من الإعدادات.
export function hasRequiredPin(op,type='normal'){const tpl=templateFor(op,type)||op?.ussd||'';return !tpl.includes('{pin}')||/^\d{1,12}$/.test(String(op?.pin||''));}

// بناء كود USSD من قالب المتعامل. amount بالدينار (عدد صحيح). type: normal|sub|intl.
export function buildUssd(opKey, phone, amount, operators = DEFAULT_OPERATORS, type = 'normal') {
  const op = operators[opKey];
  if (!op) throw new Error('متعامل غير معروف: ' + opKey);
  const tpl = templateFor(op, type) || op.ussd;
  if(!hasRequiredPin(op,type))throw new Error('PIN_REQUIRED');
  const n = normalizePhone(phone);
  return tpl.replace('{n}', n).replace('{a}', String(amount)).replace('{pin}', op.pin ?? '');
}

// استخراج قيمة الرصيد (بالدينار) من ردّ الشبكة. يُرجع عددًا أو null.
export function parseBalance(text) {
  if (!text) return null;
  const s = String(text).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); // أرقام عربية-هندية → لاتينية
  // رقم ملاصق لعملة/كلمة رصيد
  let m = s.match(/(\d[\d.,\s]*\d|\d)\s*(?:DA|DZD|دج|دينار|credit|crédit)/i) || s.match(/(?:solde|رصيد|رصيدك|balance)[^\d]{0,12}(\d[\d.,\s]*\d|\d)/i);
  if (!m) { const all = s.match(/\d[\d.,\s]*\d|\d/g); if (!all) return null; m = [null, all.sort((a, b) => b.replace(/\D/g, '').length - a.replace(/\D/g, '').length)[0]]; }
  const num = parseFloat(String(m[1]).replace(/\s/g, '').replace(/,/g, '.').replace(/\.(?=\d{3}\b)/g, ''));
  return Number.isFinite(num) ? num : null;
}

// رابط اتصال USSD للهاتف (الرمز # يُرمَّز إلى %23).
export function telUri(ussd) {
  return 'tel:' + ussd.replace(/#/g, '%23');
}

// حارس التكرار: هل العملية الجديدة تكرار لعملية حديثة (نفس الرقم والمبلغ ضمن نافذة زمنية)؟
export function isDuplicate(txns, phone, amount, now = Date.now(), windowMs = 45000) {
  const n = normalizePhone(phone);
  return (txns || []).some(
    (t) => normalizePhone(t.phone) === n && Number(t.amount) === Number(amount) && now - Number(t.ts) < windowMs && now - Number(t.ts) >= 0,
  );
}

// ربح عملية بحسب نسبة المتعامل (٪).
export function profitOf(amount, opKey, operators = DEFAULT_OPERATORS) {
  const pct = Number((operators[opKey] || {}).profit || 0);
  return Math.round(Number(amount) * pct) / 100;
}

// رصيد دين زبون من دفتر الديون: مجموع (دين) - مجموع (تسديد).
export function debtBalance(ledger, customerId) {
  return (ledger || [])
    .filter((e) => e.customerId === customerId)
    .reduce((s, e) => s + (e.type === 'debt' ? Number(e.amount) : -Number(e.amount)), 0);
}

// حدود يوم/أسبوع/شهر بدءًا من لحظة now.
export function rangeStart(period, now = Date.now()) {
  const d = new Date(now);
  if (period === 'day') d.setHours(0, 0, 0, 0);
  else if (period === 'week') { const wd = (d.getDay() + 1) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - wd); } // السبت بداية الأسبوع
  else if (period === 'month') { d.setHours(0, 0, 0, 0); d.setDate(1); }
  else return 0;
  return d.getTime();
}

// تجميع تقرير على العمليات ضمن مدة: الإجمالي والأرباح والعدد وتوزيع المتعاملين.
export function report(txns, period = 'day', now = Date.now()) {
  const from = rangeStart(period, now), byOp = {};
  let count=0,sales=0,profit=0;
  for(const t of txns || []) {
    if(Number(t.ts)<from || !['done','debt'].includes(t.status)) continue;
    const a=Number(t.amount||0),p=Number(t.profit||0),k=t.op||'other';
    count++;sales+=a;profit+=p;
    const b=byOp[k]||(byOp[k]={count:0,sales:0,profit:0});b.count++;b.sales+=a;b.profit+=p;
  }
  return {from,count,sales,profit,byOp};
}

// تصدير العمليات إلى CSV (مع ترويسة عربية).
export function toCsv(txns) {
  const head = ['التاريخ', 'الوقت', 'الرقم', 'المتعامل', 'المبلغ', 'الربح', 'الحالة'];
  const rows = (txns || []).map((t) => {
    const d = new Date(Number(t.ts));
    const esc = (v) => { let s=String(v??''); if(typeof v!=='number' && /^[=+\-@\t\r]/.test(s))s="'"+s; return '"' + s.replace(/"/g, '""') + '"'; };
    return [d.toLocaleDateString('en-GB'), d.toLocaleTimeString('en-GB'), normalizePhone(t.phone), (DEFAULT_OPERATORS[t.op] || {}).name || t.op, t.amount, t.profit, t.status].map(esc).join(',');
  });
  return [head.join(','), ...rows].join('\r\n');
}

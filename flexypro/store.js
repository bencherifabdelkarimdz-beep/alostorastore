// تخزين بيانات GSM Flexy Pro محليًّا في المتصفّح (localStorage) — تعمل دون إنترنت وتبقى على جهاز صاحب المحل.
import { DEFAULT_OPERATORS } from './logic.js';

const KEY = 'flexypro.v1';

const FRESH = () => ({
  settings: {
    shop: '', // اسم محل التاجر — يكتبه عند أول استخدام ويمكنه تعديله
    sendMode: 'phone', // modem | phone | wallet
    sendModeAuto: true, // يُضبط حسب الجهاز ما لم يختر المستخدم يدويًّا
    theme: 'neon',
    lang: 'ar', // لغة الواجهة: ar | fr | en
    shopPhone: '', // يظهر في الوصل (اختياري)
    receiptWidth: 58, // عرض الطابعة الحرارية: 58 أو 80 مم
    receiptAuto: false, // طباعة الوصل تلقائيًّا بعد كل عملية «تمّت»
    receiptProfit: false, // إظهار الربح في الوصل (يُنصح بإبقائه مطفأً أمام الزبون)
    lowBalance: 2000, // حدّ التنبيه على انخفاض رصيد الخط (دج)
    opPorts: {}, // منفذ/شريحة لكل متعامل: { mobilis:'COM3', ... }
    operators: structuredClone(DEFAULT_OPERATORS),
  },
  customers: [], // {id,name,phone,note}
  txns: [], // {id,ts,phone,op,amount,profit,status}
  ledger: [], // {id,ts,customerId,type:'debt'|'pay',amount,note}
  balances: {}, // رصيد كل خط: { mobilis:{amount,ts,text}, ... }
});

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return FRESH();
    const d = JSON.parse(raw);
    const base = FRESH();
    // دمج آمن يحافظ على الحقول الجديدة إن حُدّث البرنامج
    return {
      settings: {
        ...base.settings,
        ...(d.settings || {}),
        operators: { ...base.settings.operators, ...((d.settings || {}).operators || {}) },
        opPorts: { ...((d.settings || {}).opPorts || {}) },
      },
      customers: d.customers || [],
      txns: d.txns || [],
      ledger: d.ledger || [],
      balances: d.balances || {},
    };
  } catch {
    return FRESH();
  }
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function exportJson(state) {
  return JSON.stringify({ app: 'AlostoraGSMFlexyPro', v: 1, at: Date.now(), data: state }, null, 2);
}

export function importJson(text) {
  const obj = JSON.parse(text);
  const data = obj && obj.data ? obj.data : obj;
  if (!data || typeof data !== 'object') throw new Error('ملف غير صالح');
  const base = FRESH();
  return {
    settings: { ...base.settings, ...(data.settings || {}), operators: { ...base.settings.operators, ...((data.settings || {}).operators || {}) }, opPorts: { ...((data.settings || {}).opPorts || {}) } },
    customers: Array.isArray(data.customers) ? data.customers : [],
    txns: Array.isArray(data.txns) ? data.txns : [],
    ledger: Array.isArray(data.ledger) ? data.ledger : [],
    balances: data.balances && typeof data.balances === 'object' ? data.balances : {},
  };
}

export { FRESH };

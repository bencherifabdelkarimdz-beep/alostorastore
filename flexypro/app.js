// واجهة GSM Flexy Pro — تطبيق صفحة واحدة يعمل دون إنترنت.
import * as L from './logic.js';
import * as S from './store.js';
import * as B from './bridge.js';
import * as R from './receipt.js';

let state = S.load();

// ---- اكتشاف الجهاز وضبط طريقة الإرسال تلقائيًّا ----
// الهاتف → اتصال USSD عبر الشريحة · الكمبيوتر → مودم USB
const isMobileDevice = () =>
  /Android|iPhone|iPad|iPod|Mobile|Silk|KFAPWI/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches);
const autoSendMode = () => (isMobileDevice() ? 'phone' : 'modem');
if (state.settings.sendModeAuto !== false) {
  const m = autoSendMode();
  if (state.settings.sendMode !== m) { state.settings.sendMode = m; S.save(state); }
}

let bridge = { checked: false, ok: false, ports: [], ver: '' };
let sending = false;
let sendQ = []; // طابور الإرسال وقت الزحام: [{phone,op,amount,customerId,resendId}]
let balBusy = ''; // المتعامل الجاري كشف رصيده
const opPort = (op) => state.settings.opPorts[op] || state.settings.modemPort || bridge.ports[0] || 'SIM';
async function checkBridge() {
  const s = await B.bridgeStatus();
  bridge = { checked: true, ok: !!s.ok, ports: s.ports || [], ver: s.version || '' };
  if (!state.settings.modemPort && bridge.ports.length) { state.settings.modemPort = bridge.ports[0]; S.save(state); }
  if (tab === 'charge' || tab === 'settings') render();
}
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#nav');

// ---- أدوات مساعدة ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dz = (n) => Number(n || 0).toLocaleString('en-US') + ' دج';
const opName = (k) => (state.settings.operators[k] || {}).name || k;
const opColor = (k) => (state.settings.operators[k] || {}).color || '#777';
const fmtTime = (ts) => new Date(ts).toLocaleString('ar', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const commit = () => { S.save(state); render(); };

let toastT;
function toast(msg, kind = 'ok') {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.className = 'show ' + kind; t.textContent = msg;
  clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), 2600);
}

// ---- التوجيه ----
const TABS = [
  ['charge', 'شحن', '⚡'], ['log', 'السجل', '🧾'], ['customers', 'الزبائن', '👥'],
  ['debts', 'الديون', '💳'], ['reports', 'التقارير', '📊'], ['settings', 'الإعدادات', '⚙️'],
];
let tab = 'charge';
const views = { charge: vCharge, log: vLog, customers: vCustomers, debts: vDebts, reports: vReports, settings: vSettings };

function render() {
  document.documentElement.dataset.theme = state.settings.theme || 'light';
  nav.innerHTML = TABS.map(([k, n, i]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}"><span>${i}</span>${n}</button>`).join('');
  app.innerHTML = '';
  views[tab]();
}

// ===================== شحن =====================
let charge = { phone: '', amount: '', op: '', customerId: '', type: 'normal' };
const SEND_TYPES = [['normal', 'عادي'], ['sub', 'اشتراك/عرض'], ['intl', 'دولي']];
function vCharge() {
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  const valid = L.isValidPhone(charge.phone);
  const amt = Number(charge.amount) || 0;
  const type = charge.type || 'normal';
  const tplMissing = op && type !== 'normal' && !L.templateFor(state.settings.operators[op], type);
  const ussd = op && valid && amt > 0 && !tplMissing ? L.buildUssd(op, charge.phone, amt, state.settings.operators, type) : '';
  postDisplay(); // مزامنة شاشة الزبون
  const mode = state.settings.sendMode;
  if (mode === 'modem' && !bridge.checked) setTimeout(checkBridge, 0);
  const quick = [100, 200, 500, 1000, 2000];
  app.innerHTML = `
  <section class="pad">
    ${!state.settings.shop ? `<div class="setupbar">✍️ اكتب اسم محلّك (سيظهر على الوصل):
      <input id="shopQuick" placeholder="مثال: محل النور للهاتف" value=""><button class="mini save" id="shopQuickSave">حفظ</button></div>` : ''}
    ${mode === 'modem' ? balanceStrip() : ''}
    <div class="screen">
      <div class="num">${charge.phone ? esc(charge.phone) : '<span class="ph">رقم الزبون</span>'}
        ${op ? `<span class="chip" style="background:${opColor(op)}">${opName(op)}</span>` : (charge.phone && valid ? '<span class="chip warn">غير معروف</span>' : '')}</div>
      <div class="amt">${amt ? dz(amt) : '<span class="ph">المبلغ</span>'}</div>
    </div>
    <div class="tabs2 stypes">${SEND_TYPES.map(([k, n]) => `<button data-stype="${k}" class="${type === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="quick">${quick.map((q) => `<button data-amt="${q}" class="q ${amt === q ? 'on' : ''}">${q}</button>`).join('')}</div>
    <div class="keys">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-k="${d}">${d}</button>`).join('')}
      <button data-k="back">⌫</button><button data-k="0">0</button><button data-k="clear" class="clr">C</button>
    </div>
    <div class="field"><label>المبلغ (دج)</label><input id="amtIn" inputmode="numeric" value="${charge.amount}" placeholder="اكتب المبلغ"></div>
    <div class="field"><label>الزبون (اختياري)</label>
      <select id="custSel"><option value="">— بلا زبون —</option>${state.customers.map((c) => `<option value="${c.id}" ${c.id === charge.customerId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    ${tplMissing ? `<div class="ussd warnmsg">⚠ أضِف كود «${type === 'sub' ? 'الاشتراك/العرض' : 'الدولي'}» لـ${opName(op)} من الإعدادات.</div>` : ''}
    ${ussd ? `<div class="ussd"><b>كود الإرسال:</b> <code>${esc(ussd)}</code></div>` : ''}
    ${mode === 'modem' ? modemBlock(ussd) : ''}
    <div class="send">
      ${mode === 'phone' && ussd ? `<a class="btn main" href="${L.telUri(ussd)}">📞 اتصال USSD</a>` : ''}
      ${ussd ? `<button class="btn alt" data-act="copy" data-v="${esc(ussd)}">📋 نسخ الكود</button>` : ''}
      <button class="btn alt" data-act="display">🖥️ شاشة الزبون</button>
    </div>
    <div class="save">
      <button class="btn ok" data-act="rec" data-status="done" ${valid && amt ? '' : 'disabled'}>✅ تمّت</button>
      <button class="btn warnb" data-act="rec" data-status="pending" ${valid && amt ? '' : 'disabled'}>❔ غير مؤكدة</button>
      <button class="btn debtb" data-act="rec" data-status="debt" ${valid && amt && charge.customerId ? '' : 'disabled'}>💳 دين</button>
    </div>
    <p class="hint">${mode === 'modem' ? 'انسخ الكود والصقه في برنامج المودم على الكمبيوتر.' : mode === 'wallet' ? 'سجّل العملية بعد الإرسال من حساب المحفظة.' : 'اضغط «اتصال USSD» ليُرسلها هاتفك، ثم سجّل النتيجة.'}</p>
  </section>`;

  $('#amtIn').oninput = (e) => { charge.amount = e.target.value.replace(/\D/g, ''); liveScreen(); };
  $('#custSel').onchange = (e) => { charge.customerId = e.target.value; };
  const portSel = $('#portSel'); if (portSel) portSel.onchange = (e) => { state.settings.modemPort = e.target.value; S.save(state); };
  const sqBtn = $('#shopQuickSave'); if (sqBtn) sqBtn.onclick = () => { const v = $('#shopQuick').value.trim(); if (!v) return toast('اكتب اسم المحل', 'err'); state.settings.shop = v; commit(); toast('حُفظ اسم محلّك ✅'); };
  app.onclick = (e) => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.k) { keypad(b.dataset.k); liveScreen(); }
    else if (b.dataset.stype) { charge.type = b.dataset.stype; vCharge(); }
    else if (b.dataset.act === 'display') { openDisplay(); }
    else if (b.dataset.amt) { charge.amount = b.dataset.amt; liveScreen(); }
    else if (b.dataset.act === 'copy') { navigator.clipboard?.writeText(b.dataset.v); toast('نُسخ الكود'); }
    else if (b.dataset.act === 'recheck') { bridge.checked = false; toast('جارٍ التحقّق...'); checkBridge(); }
    else if (b.dataset.act === 'modemsend') sendViaModem();
    else if (b.dataset.bal) checkBalance(b.dataset.bal);
    else if (b.dataset.act === 'rec') recordCharge(b.dataset.status);
  };
}
function modemBlock(ussd) {
  let status;
  if (!bridge.checked) status = '<span class="muted">… جارٍ التحقّق من الجسر</span>';
  else if (bridge.ok) {
    const ports = [...bridge.ports, 'SIM'];
    status = `<span class="bok">✅ المودم متصل${bridge.ver ? ' (جسر v' + esc(bridge.ver) + ')' : ''}</span>
      <select id="portSel">${ports.map((p) => `<option value="${esc(p)}" ${p === state.settings.modemPort ? 'selected' : ''}>${p === 'SIM' ? 'SIM (تجربة)' : esc(p)}</option>`).join('')}</select>`;
  } else status = '<span class="bbad">⚠ الجسر غير متصل</span> <button class="mini" data-act="recheck">تحقّق</button>';
  const q = (sending ? 1 : 0) + sendQ.length;
  const qline = q ? `<div class="qline">${sending ? '⏳ يُرسل الآن…' : ''}${sendQ.length ? ` · في الطابور: <b>${sendQ.length}</b>` : ''}</div>` : '';
  return `<div class="bridge">${status}</div>${qline}
    ${bridge.ok && ussd ? `<button class="btn main" data-act="modemsend">${sending ? '➕ أضف للطابور وأرسِل' : '📶 إرسال عبر المودم'}</button>` : ''}`;
}
// إضافة عملية إلى طابور الإرسال عبر المودم (تتيح كتابة التالية دون انتظار).
function sendViaModem() {
  if (!L.isValidPhone(charge.phone)) return toast('رقم غير صحيح', 'err');
  const amt = Number(charge.amount); if (!amt) return toast('أدخل المبلغ', 'err');
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  if (!op) return toast('المتعامل غير معروف', 'err');
  const type = charge.type || 'normal';
  if (type !== 'normal' && !L.templateFor(state.settings.operators[op], type)) return toast('أضِف كود هذا النوع في الإعدادات', 'err');
  if (L.isDuplicate(state.txns, charge.phone, amt) && !sendQ.some((q) => q.phone === L.normalizePhone(charge.phone) && q.amount === amt)) {
    if (!confirm('⚠ عملية مطابقة سُجّلت قبل قليل. تأكيد الإرسال؟')) return;
  }
  sendQ.push({ phone: L.normalizePhone(charge.phone), op, amount: amt, customerId: charge.customerId || '', type });
  charge = { phone: '', amount: '', op: '', customerId: '', type: 'normal' }; // جاهز للعملية التالية فورًا
  toast(sending ? `أُضيفت للطابور (${sendQ.length})` : 'جارٍ الإرسال…');
  vCharge();
  drainQ();
}
// معالجة الطابور بالتسلسل (المودم يخدم عملية واحدة في المرة).
async function drainQ() {
  if (sending || !sendQ.length) return;
  const item = sendQ.shift();
  sending = true;
  if (tab === 'charge') vCharge();
  let r;
  try {
    const ussd = L.buildUssd(item.op, item.phone, item.amount, state.settings.operators, item.type || 'normal');
    r = await B.bridgeSend(ussd, opPort(item.op));
  } catch (e) { r = { ok: false, text: 'تعذّر الإرسال: ' + (e && e.message ? e.message : e) }; }
  const status = r.ok ? 'done' : 'pending';
  let doneId;
  if (item.resendId) {
    const t = state.txns.find((x) => x.id === item.resendId);
    if (t) { t.status = status; t.note = r.text; doneId = t.id; }
  } else {
    const t = { id: S.uid(), ts: Date.now(), phone: item.phone, op: item.op, amount: item.amount, profit: L.profitOf(item.amount, item.op, state.settings.operators), status, customerId: item.customerId || '', note: r.text, type: item.type || 'normal' };
    state.txns.unshift(t); doneId = t.id;
  }
  sending = false;
  toast(r.text, r.ok ? 'ok' : 'err');
  S.save(state);
  render();
  if (status === 'done' && state.settings.receiptAuto && doneId) printReceipt(doneId);
  if (sendQ.length) drainQ();
}
// إعادة إرسال عملية غير مؤكّدة بضغطة واحدة.
function resend(id) {
  const t = state.txns.find((x) => x.id === id); if (!t) return;
  if (state.settings.sendMode === 'modem' && bridge.ok) {
    sendQ.push({ phone: t.phone, op: t.op, amount: t.amount, customerId: t.customerId || '', type: t.type || 'normal', resendId: id });
    toast(sending ? `أُعيدت للطابور (${sendQ.length})` : 'جارٍ إعادة الإرسال…'); render(); drainQ();
  } else {
    try { window.location.href = L.telUri(L.buildUssd(t.op, t.phone, t.amount, state.settings.operators, t.type || 'normal')); } catch { toast('تعذّر', 'err'); }
  }
}
// كشف رصيد خطّ متعامل عبر الجسر، أو إدخاله يدويًّا.
async function checkBalance(op) {
  const o = state.settings.operators[op]; if (!o) return;
  if (state.settings.sendMode === 'modem' && bridge.ok && o.balUssd) {
    if (balBusy) return;
    balBusy = op; render();
    let r; try { r = await B.bridgeSend(o.balUssd, opPort(op)); } catch (e) { r = { ok: false, text: String(e && e.message || e) }; }
    balBusy = '';
    const amount = L.parseBalance(r.text);
    state.balances[op] = { amount, ts: Date.now(), text: r.text };
    S.save(state); render();
    if (amount == null) toast('تعذّر قراءة الرصيد: ' + r.text, 'err');
    else if (amount < Number(state.settings.lowBalance || 0)) toast(`⚠ رصيد ${o.name} منخفض: ${dz(amount)}`, 'err');
    else toast(`${o.name}: ${dz(amount)}`);
  } else {
    const v = prompt(`أدخل رصيد ${o.name} يدويًّا (دج):`, state.balances[op]?.amount != null ? String(state.balances[op].amount) : '');
    if (v == null) return; const amount = Number(String(v).replace(/[^\d.]/g, '')); if (!Number.isFinite(amount)) return;
    state.balances[op] = { amount, ts: Date.now(), text: 'يدوي' }; commit();
  }
}
// شريط أرصدة الخطوط أعلى شاشة الشحن.
function balanceStrip() {
  const low = Number(state.settings.lowBalance || 0);
  const chips = L.OP_KEYS.map((k) => {
    const b = state.balances[k]; const o = state.settings.operators[k];
    const has = b && b.amount != null;
    const isLow = has && b.amount < low;
    const busy = balBusy === k;
    return `<button class="balchip ${isLow ? 'low' : ''}" data-bal="${k}" style="border-color:${o.color}" title="تحقّق من رصيد ${esc(o.name)}">
      <span class="bn" style="background:${o.color}">${esc(o.name)}</span>
      <span class="bv">${busy ? '…' : has ? dz(b.amount) : 'اضغط للكشف'}</span>${isLow ? ' ⚠' : ''} 🔄</button>`;
  }).join('');
  return `<div class="balstrip">${chips}</div>`;
}
// ---- الشاشة المزدوجة (شاشة الزبون) عبر BroadcastChannel ----
const disp = 'BroadcastChannel' in window ? new BroadcastChannel('flexy-display') : null;
if (disp) disp.onmessage = (e) => { if (e.data && e.data.t === 'hello') postDisplay(); };
function dispPayload(extra = {}) {
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  const o = op ? state.settings.operators[op] : null;
  const typeLabel = { normal: '', sub: 'اشتراك', intl: 'دولي' }[charge.type || 'normal'];
  return { shop: state.settings.shop || '', phone: charge.phone || '', amount: Number(charge.amount) || 0, op: o ? o.name : '', color: o ? o.color : '#1f6f4a', typeLabel, ...extra };
}
function postDisplay() { if (disp) { try { disp.postMessage({ t: 'live', ...dispPayload() }); } catch { /* */ } } }
function displayDone(status) { if (disp) { try { disp.postMessage({ t: 'done', status, ...dispPayload() }); } catch { /* */ } } }
function openDisplay() {
  const w = window.open('customer.html', 'flexyCustomer', 'width=720,height=900');
  if (!w) return toast('اسمح بالنوافذ المنبثقة لفتح شاشة الزبون', 'err');
  setTimeout(postDisplay, 500);
  toast('فُتحت شاشة الزبون — انقلها إلى الشاشة الثانية');
}
function liveScreen() { if (tab === 'charge') { const amtIn = $('#amtIn'); const f = document.activeElement === amtIn; vCharge(); if (f) { const n = $('#amtIn'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); } } }
function keypad(k) {
  if (k === 'back') charge.phone = charge.phone.slice(0, -1);
  else if (k === 'clear') charge.phone = '';
  else if (charge.phone.length < 10) charge.phone += k;
  charge.op = '';
}
function recordCharge(status) {
  if (!L.isValidPhone(charge.phone)) return toast('رقم غير صحيح', 'err');
  const amt = Number(charge.amount);
  if (!amt) return toast('أدخل المبلغ', 'err');
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  if (!op) return toast('المتعامل غير معروف — اختر من الإعدادات', 'err');
  if (status === 'done' && L.isDuplicate(state.txns, charge.phone, amt)) {
    if (!confirm('⚠ عملية مطابقة سُجّلت قبل قليل (نفس الرقم والمبلغ). هل تؤكّد أنها عملية جديدة؟')) return;
  }
  const t = { id: S.uid(), ts: Date.now(), phone: L.normalizePhone(charge.phone), op, amount: amt, profit: L.profitOf(amt, op, state.settings.operators), status, customerId: charge.customerId || '', type: charge.type || 'normal' };
  state.txns.unshift(t);
  if (status === 'debt' && charge.customerId) state.ledger.unshift({ id: S.uid(), ts: Date.now(), customerId: charge.customerId, type: 'debt', amount: amt, note: 'شحن ' + opName(op) });
  displayDone(status); // أعلِم شاشة الزبون بالنتيجة
  charge = { phone: '', amount: '', op: '', customerId: '', type: 'normal' };
  toast(status === 'debt' ? 'سُجّلت كدين' : status === 'pending' ? 'سُجّلت كغير مؤكدة' : 'تمّت وسُجّلت');
  commit();
  if (status === 'done' && state.settings.receiptAuto) printReceipt(t.id);
}

// ===================== السجل =====================
let logFilter = 'day';
function vLog() {
  const from = L.rangeStart(logFilter === 'all' ? '' : logFilter);
  const list = state.txns.filter((t) => Number(t.ts) >= from);
  const r = L.report(state.txns, logFilter === 'all' ? '' : logFilter);
  app.innerHTML = `
  <section class="pad">
    <div class="tabs2">${[['day', 'اليوم'], ['week', 'الأسبوع'], ['month', 'الشهر'], ['all', 'الكل']].map(([k, n]) => `<button data-f="${k}" class="${k === logFilter ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="sumbar"><b>${r.count}</b> عملية · مبيعات <b>${dz(r.sales)}</b> · ربح <b class="green">${dz(r.profit)}</b></div>
    ${list.length ? list.map(rowTxn).join('') : '<p class="empty">لا عمليات في هذه المدة.</p>'}
  </section>`;
  app.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.f) { logFilter = b.dataset.f; render(); }
    else if (b.dataset.done) { const t = state.txns.find((x) => x.id === b.dataset.done); if (t) { t.status = 'done'; toast('أُكّدت'); commit(); } }
    else if (b.dataset.resend) { resend(b.dataset.resend); }
    else if (b.dataset.print) { printReceipt(b.dataset.print); }
    else if (b.dataset.del) { if (confirm('حذف هذه العملية؟')) { state.txns = state.txns.filter((x) => x.id !== b.dataset.del); commit(); } }
  };
}
function rowTxn(t) {
  const badge = { done: '<span class="b ok">تمّت</span>', pending: '<span class="b warn">غير مؤكدة</span>', debt: '<span class="b debt">دين</span>', cancelled: '<span class="b">ملغاة</span>' }[t.status] || '';
  return `<div class="row">
    <div class="rmain"><span class="dot" style="background:${opColor(t.op)}"></span>
      <div><b dir="ltr">${esc(t.phone)}</b><small>${opName(t.op)} · ${fmtTime(t.ts)}</small></div></div>
    <div class="rend"><b>${dz(t.amount)}</b>${badge}
      ${t.status === 'pending' ? `<button class="mini" data-done="${t.id}">تأكيد</button><button class="mini resend" data-resend="${t.id}">↻ إعادة</button>` : ''}
      <button class="mini" data-print="${t.id}" title="طباعة وصل">🖨️</button>
      <button class="mini del" data-del="${t.id}">حذف</button></div>
  </div>`;
}

// ===================== الزبائن =====================
function vCustomers() {
  app.innerHTML = `
  <section class="pad">
    <div class="addbox">
      <input id="cName" placeholder="اسم الزبون">
      <input id="cPhone" inputmode="numeric" placeholder="الهاتف (اختياري)">
      <button class="btn main" id="cAdd">إضافة</button>
    </div>
    ${state.customers.length ? state.customers.map((c) => {
      const bal = L.debtBalance(state.ledger, c.id);
      return `<div class="row"><div class="rmain"><div><b>${esc(c.name)}</b>${c.phone ? `<small dir="ltr">${esc(c.phone)}</small>` : ''}</div></div>
        <div class="rend">${bal > 0 ? `<span class="b debt">دين ${dz(bal)}</span>` : '<span class="b ok">خالص</span>'}
        <button class="mini del" data-del="${c.id}">حذف</button></div></div>`;
    }).join('') : '<p class="empty">لا زبائن بعد.</p>'}
  </section>`;
  $('#cAdd').onclick = () => {
    const name = $('#cName').value.trim(); if (!name) return toast('اكتب الاسم', 'err');
    state.customers.push({ id: S.uid(), name, phone: L.normalizePhone($('#cPhone').value), note: '' });
    toast('أُضيف الزبون'); commit();
  };
  app.onclick = (e) => { const b = e.target.closest('button[data-del]'); if (b && confirm('حذف الزبون؟ (تبقى عملياته في السجل)')) { state.customers = state.customers.filter((c) => c.id !== b.dataset.del); commit(); } };
}

// ===================== الديون =====================
function vDebts() {
  const debtors = state.customers.map((c) => ({ c, bal: L.debtBalance(state.ledger, c.id) })).filter((x) => x.bal !== 0);
  const total = debtors.reduce((s, x) => s + Math.max(0, x.bal), 0);
  app.innerHTML = `
  <section class="pad">
    <div class="sumbar">إجمالي الديون المستحقّة: <b class="debtc">${dz(total)}</b></div>
    ${debtors.length ? debtors.map(({ c, bal }) => `
      <div class="row"><div class="rmain"><div><b>${esc(c.name)}</b><small>${esc((state.ledger.filter((e) => e.customerId === c.id).slice(0, 1)[0] || {}).note || '')}</small></div></div>
      <div class="rend"><b class="debtc">${dz(bal)}</b>
        <button class="mini" data-pay="${c.id}">تسديد</button></div></div>`).join('') : '<p class="empty">لا ديون. 👏</p>'}
    <p class="hint">تُسجَّل الديون تلقائيًّا عند اختيار «دين» في شاشة الشحن مع تحديد زبون.</p>
  </section>`;
  app.onclick = (e) => {
    const b = e.target.closest('button[data-pay]'); if (!b) return;
    const c = state.customers.find((x) => x.id === b.dataset.pay); const bal = L.debtBalance(state.ledger, c.id);
    const v = prompt(`تسديد من دين «${c.name}» (المستحقّ ${bal} دج):`, String(bal));
    if (v == null) return; const amt = Number(String(v).replace(/\D/g, '')); if (!amt) return;
    state.ledger.unshift({ id: S.uid(), ts: Date.now(), customerId: c.id, type: 'pay', amount: amt, note: 'تسديد' });
    toast('سُجّل التسديد'); commit();
  };
}

// ===================== التقارير =====================
function vReports() {
  const cards = ['day', 'week', 'month'].map((p) => { const r = L.report(state.txns, p); const nm = { day: 'اليوم', week: 'الأسبوع', month: 'الشهر' }[p]; return { p, nm, r }; });
  const all = L.report(state.txns, '');
  app.innerHTML = `
  <section class="pad">
    ${cards.map(({ nm, r }) => `<div class="rep"><h3>${nm}</h3>
      <div class="repg"><div><b>${dz(r.sales)}</b><small>المبيعات</small></div><div><b class="green">${dz(r.profit)}</b><small>الربح</small></div><div><b>${r.count}</b><small>عملية</small></div></div>
      ${Object.keys(r.byOp).length ? `<div class="ops">${Object.entries(r.byOp).map(([k, v]) => `<span class="opill" style="border-color:${opColor(k)}">${opName(k)}: ${dz(v.sales)} (${v.count})</span>`).join('')}</div>` : ''}
    </div>`).join('')}
    <div class="rep"><h3>الإجمالي الكلّي</h3><div class="repg"><div><b>${dz(all.sales)}</b><small>المبيعات</small></div><div><b class="green">${dz(all.profit)}</b><small>الربح</small></div><div><b>${all.count}</b><small>عملية</small></div></div></div>
    <button class="btn main" id="csv">⬇ تصدير السجل (CSV)</button>
  </section>`;
  $('#csv').onclick = () => downloadFile('flexy-' + new Date().toISOString().slice(0, 10) + '.csv', '\uFEFF' + L.toCsv(state.txns), 'text/csv');
}

// ===================== الإعدادات =====================
function vSettings() {
  const st = state.settings;
  app.innerHTML = `
  <section class="pad">
    <div class="field"><label>اسم محلّك (يظهر على الوصل)</label><input id="shop" value="${esc(st.shop)}" placeholder="مثال: محل النور للهاتف"></div>
    <div class="field"><label>طريقة الإرسال</label>
      <select id="mode">
        <option value="auto" ${st.sendModeAuto !== false ? 'selected' : ''}>تلقائي (حسب الجهاز)</option>
        <option value="phone" ${st.sendModeAuto === false && st.sendMode === 'phone' ? 'selected' : ''}>الهاتف (اتصال USSD)</option>
        <option value="modem" ${st.sendModeAuto === false && st.sendMode === 'modem' ? 'selected' : ''}>مودم على الكمبيوتر</option>
        <option value="wallet" ${st.sendModeAuto === false && st.sendMode === 'wallet' ? 'selected' : ''}>حساب موزّع/محفظة (تسجيل فقط)</option>
      </select>
      <p class="hint">${st.sendModeAuto !== false ? (isMobileDevice() ? '📱 اكتُشف هاتف ← الإرسال عبر شريحة الهاتف.' : '💻 اكتُشف كمبيوتر ← الإرسال عبر مودم USB.') : 'الوضع مضبوط يدويًّا. اختر «تلقائي» ليضبطه حسب الجهاز.'}</p></div>
    <div class="field"><label>المظهر</label>
      <select id="theme"><option value="light" ${st.theme === 'light' ? 'selected' : ''}>نهاري</option><option value="dark" ${st.theme === 'dark' ? 'selected' : ''}>ليلي</option></select></div>
    <h3 class="sh">المتعاملون</h3>
    ${L.OP_KEYS.map((k) => { const o = st.operators[k]; const ports = ['', ...bridge.ports, 'SIM']; return `<div class="opcard" style="border-color:${o.color}">
      <b>${esc(o.name)}</b>
      <div class="opg">
        <label>كود USSD<input data-op="${k}" data-f="ussd" value="${esc(o.ussd)}"></label>
        <label>PIN<input data-op="${k}" data-f="pin" value="${esc(o.pin)}"></label>
        <label>الربح ٪<input data-op="${k}" data-f="profit" inputmode="decimal" value="${esc(o.profit)}"></label>
        <label>كود كشف الرصيد<input data-op="${k}" data-f="balUssd" value="${esc(o.balUssd || '')}" placeholder="*222#"></label>
        <label>كود الاشتراك/العرض<input data-op="${k}" data-f="ussdSub" value="${esc(o.ussdSub || '')}" placeholder="اختياري"></label>
        <label>كود الدولي<input data-op="${k}" data-f="ussdIntl" value="${esc(o.ussdIntl || '')}" placeholder="اختياري"></label>
        <label>الشريحة/المنفذ<select data-opport="${k}">${ports.map((p) => `<option value="${esc(p)}" ${p === (st.opPorts[k] || '') ? 'selected' : ''}>${p === '' ? 'افتراضي' : p === 'SIM' ? 'SIM (تجربة)' : esc(p)}</option>`).join('')}</select></label>
      </div></div>`; }).join('')}
    <div class="field"><label>تنبيه عند انخفاض رصيد الخط عن (دج)</label><input id="lowBal" inputmode="numeric" value="${esc(st.lowBalance)}"></div>
    <p class="hint">في كود USSD: <code>{n}</code> الرقم، <code>{a}</code> المبلغ، <code>{pin}</code> الرمز السرّي. «الشريحة/المنفذ» تتيح خطًّا (مودمًا) مستقلًّا لكل متعامل.</p>
    <h3 class="sh">الوصل (الطابعة الحرارية)</h3>
    <div class="field"><label>هاتف المحل (يظهر في الوصل — اختياري)</label><input id="shopPhone" inputmode="tel" value="${esc(st.shopPhone || '')}" placeholder="مثال: 0550 00 00 00"></div>
    <div class="field"><label>عرض الطابعة</label>
      <select id="rwidth"><option value="58" ${Number(st.receiptWidth) !== 80 ? 'selected' : ''}>58 مم (الأكثر شيوعًا)</option><option value="80" ${Number(st.receiptWidth) === 80 ? 'selected' : ''}>80 مم</option></select></div>
    <label class="chk"><input type="checkbox" id="rauto" ${st.receiptAuto ? 'checked' : ''}> اطبع الوصل تلقائيًّا بعد كل عملية «تمّت»</label>
    <label class="chk"><input type="checkbox" id="rprofit" ${st.receiptProfit ? 'checked' : ''}> أظهر الربح في الوصل <span class="muted">(يُفضَّل إطفاؤه أمام الزبون)</span></label>
    <button class="btn alt" id="rprev" style="width:100%;margin-top:8px">🖨️ معاينة/طباعة وصل تجريبي</button>
    <p class="hint">الطابعة الحرارية تُثبَّت في ويندوز كطابعة عادية، ثم اختَرها عند الطباعة. تعمل أيضًا من الهاتف عبر طابعة بلوتوث تدعم الطباعة من المتصفّح.</p>
    <h3 class="sh">التثبيت والمشاركة</h3>
    <div class="send">
      <button class="btn main" id="installApp">📲 تثبيت التطبيق</button>
      <button class="btn alt" id="shareApp">🔗 مشاركة الرابط</button>
    </div>
    <a class="btn alt" id="dlBridge" href="bridge/flexy-modem-bridge.zip" download style="width:100%;margin-top:8px">⬇ تحميل جسر المودم (للكمبيوتر)</a>
    <p class="hint">«جسر المودم» لازمٌ فقط لمن يُرسل عبر مودم USB على الكمبيوتر. لا يلزم للهاتف.</p>
    <h3 class="sh">النسخ الاحتياطي</h3>
    <div class="send">
      <button class="btn alt" id="backup">⬇ حفظ نسخة</button>
      <button class="btn alt" id="restoreBtn">⬆ استعادة نسخة</button>
      <input type="file" id="restore" accept="application/json" hidden>
    </div>
    <button class="btn danger" id="reset">🗑 مسح كل البيانات</button>
    <p class="ver">الأسطورة GSM Flexy Pro — نسخة الويب · تعمل دون إنترنت · بياناتك على جهازك وحده.</p>
  </section>`;
  $('#shop').onchange = (e) => { state.settings.shop = e.target.value; S.save(state); };
  $('#mode').onchange = (e) => {
    const v = e.target.value;
    if (v === 'auto') { state.settings.sendModeAuto = true; state.settings.sendMode = autoSendMode(); }
    else { state.settings.sendModeAuto = false; state.settings.sendMode = v; }
    commit(); toast('حُفظ');
  };
  $('#theme').onchange = (e) => { state.settings.theme = e.target.value; commit(); };
  app.querySelectorAll('input[data-op]').forEach((inp) => { inp.onchange = () => { const o = state.settings.operators[inp.dataset.op]; o[inp.dataset.f] = inp.dataset.f === 'profit' ? Number(inp.value) || 0 : inp.value; S.save(state); toast('حُفظ المتعامل'); }; });
  app.querySelectorAll('select[data-opport]').forEach((sel) => { sel.onchange = () => { state.settings.opPorts[sel.dataset.opport] = sel.value; S.save(state); toast('حُفظ المنفذ'); }; });
  $('#lowBal').onchange = (e) => { state.settings.lowBalance = Number(String(e.target.value).replace(/\D/g, '')) || 0; S.save(state); toast('حُفظ'); };
  $('#shopPhone').onchange = (e) => { state.settings.shopPhone = e.target.value; S.save(state); };
  $('#rwidth').onchange = (e) => { state.settings.receiptWidth = Number(e.target.value); S.save(state); };
  $('#rauto').onchange = (e) => { state.settings.receiptAuto = e.target.checked; S.save(state); };
  $('#rprofit').onchange = (e) => { state.settings.receiptProfit = e.target.checked; S.save(state); };
  $('#rprev').onclick = previewReceipt;
  $('#installApp').onclick = installApp;
  $('#shareApp').onclick = async () => {
    const url = location.origin + location.pathname;
    try { if (navigator.share) await navigator.share({ title: 'GSM Flexy Pro', text: 'برنامج إدارة محل الفليكسي', url }); else { await navigator.clipboard.writeText(url); toast('نُسخ الرابط'); } } catch {}
  };
  $('#backup').onclick = () => downloadFile('flexy-backup-' + new Date().toISOString().slice(0, 10) + '.json', S.exportJson(state), 'application/json');
  $('#restoreBtn').onclick = () => $('#restore').click();
  $('#restore').onchange = (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { state = S.importJson(r.result); commit(); toast('تمّت الاستعادة'); } catch { toast('ملف غير صالح', 'err'); } }; r.readAsText(f); };
  $('#reset').onclick = () => { if (confirm('مسح كل البيانات نهائيًّا؟ احفظ نسخة أولًا.')) { state = S.FRESH(); commit(); toast('مُسح كل شيء'); } };
}

// ---- طباعة وصل حراري ----
function receiptFor(t) {
  return R.receiptHtml({
    shop: state.settings.shop,
    shopPhone: state.settings.shopPhone,
    op: opName(t.op),
    phone: t.phone,
    amount: t.amount,
    status: t.status,
    date: fmtTime(t.ts),
    rno: String(t.id).slice(-6).toUpperCase(),
    profit: t.profit,
    showProfit: !!state.settings.receiptProfit,
    width: state.settings.receiptWidth || 58,
  });
}
function printHtml(html) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;right:-9999px;bottom:0;width:0;height:0;border:0';
  f.srcdoc = html;
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { /* */ } setTimeout(() => f.remove(), 1500); };
  document.body.appendChild(f);
}
function printReceipt(id) { const t = state.txns.find((x) => x.id === id); if (t) printHtml(receiptFor(t)); }
function previewReceipt() {
  printHtml(receiptFor({ id: 'SAMPLE01', ts: Date.now(), phone: '0712345678', op: 'djezzy', amount: 500, profit: 25, status: 'done' }));
}

// ---- مشترك ----
function downloadFile(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

nav.addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { tab = b.dataset.tab; render(); } });

// ---- تثبيت التطبيق (PWA) ----
let deferredInstall = null;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (installBtn) installBtn.hidden = false; });
window.addEventListener('appinstalled', () => { deferredInstall = null; if (installBtn) installBtn.hidden = true; toast('تم تثبيت التطبيق ✅'); });
export async function installApp() {
  if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; if (installBtn) installBtn.hidden = true; }
  else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) alert('للتثبيت على آيفون: افتح في Safari، اضغط زر المشاركة ⬆️ ثم «أضِف إلى الشاشة الرئيسية».');
  else toast('إن لم يظهر خيار التثبيت: افتح قائمة المتصفّح ← «تثبيت التطبيق».', 'err');
}
if (installBtn) installBtn.onclick = installApp;

// تسجيل الـ Service Worker للعمل دون إنترنت
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

render();

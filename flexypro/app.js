// واجهة GSM Flexy Pro — تطبيق صفحة واحدة يعمل دون إنترنت. متعدّد اللغات (عربي/فرنسي/إنجليزي).
import * as L from './logic.js';
import * as S from './store.js';
import * as B from './bridge.js';
import * as R from './receipt.js';
import * as I from './i18n.js';
import * as Lic from './license.js';
import * as G from './gros-core.js';
import {renderGros,label as glabel,errorLabel as gerror} from './gros-ui.js';

const t = I.t;
let state = S.load();
I.setLang(state.settings.lang || 'ar');

// ---- اكتشاف الجهاز وضبط طريقة الإرسال تلقائيًّا ----
const isMobileDevice = () =>
  /Android|iPhone|iPad|iPod|Mobile|Silk|KFAPWI/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches);
const autoSendMode = () => (isMobileDevice() ? 'phone' : 'modem');
// شاشة عريضة (كمبيوتر) ⇐ قالب سطح المكتب بثلاثة أعمدة وتبويبات علوية
const isWide = () => matchMedia('(min-width:980px)').matches;
if (state.settings.sendModeAuto !== false) {
  const m = autoSendMode();
  if (state.settings.sendMode !== m) { state.settings.sendMode = m; S.save(state); }
}

let bridge = { checked: false, ok: false, ports: [], ver: '' };
let sending = false;
let sendQ = [];
let balBusy = '';
let currentSendId = '';
let preferredSim = '';
let chargeCustomerSearch = '';
let logPage=0,logSearch='';
let debtMemo=null,debtMemoLength=-1,debtMemoMap=new Map();
function debts(){if(debtMemo!==state.ledger||debtMemoLength!==state.ledger.length){debtMemo=state.ledger;debtMemoLength=state.ledger.length;debtMemoMap=G.debtIndex(state.ledger);}return debtMemoMap;}
const customerDebt=id=>debts().get(id)||0;
const gl=k=>glabel(I.getLang(),k);
const busySim=id=>!!(balBusy||sending||sendQ.length||state.txns.some(t=>t.simId===id&&t.status==='pending'));
function mutate(fn){const old=structuredClone(state);try{fn();S.save(state);}catch(e){state=e.message==='stale'?S.load():old;debtMemo=null;throw e;}}
function saveOrWarn(){try{S.save(state);return true}catch{toast(gl('saveFail'),'err');return false}}
const opPort = (op) => state.settings.opPorts[op] || state.settings.modemPort || bridge.ports[0] || 'SIM';
async function checkBridge() {
  const s = await B.bridgeStatus();
  bridge = { checked: true, ok: !!s.ok && Number(s.version) >= 1.1, ports: s.ports || [], ver: s.version || '' };
  if (!state.settings.modemPort && bridge.ports.length) { state.settings.modemPort = bridge.ports[0]; S.save(state); }
  if (tab === 'charge' || tab === 'settings') render();
}
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#nav');

// ---- أدوات مساعدة ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dz = (n) => I.money(n);
const opName = (k) => I.opLabel(k, (state.settings.operators[k] || {}).name);
const opColor = (k) => (state.settings.operators[k] || {}).color || '#777';
const fmtTime = (ts) => new Date(ts).toLocaleString(I.localeTag(), { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const commit = () => { try{S.save(state);render();}catch(e){state=S.load();render();toast(e.message==='stale'?gerror(I.getLang(),e):gl('saveFail'),'err');} };

let toastT;
function toast(msg, kind = 'ok') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.className = 'show ' + kind; el.textContent = msg;
  clearTimeout(toastT); toastT = setTimeout(() => (el.className = ''), 2600);
}

// ---- واجهة الرأس: اللغة + الثيم + التثبيت ----
const THEMES = ['neon','cobalt','violet','gold','carbon','dark','light'];
const THEME_COLOR = {neon:'#071824',cobalt:'#101c36',violet:'#211630',gold:'#292015',carbon:'#171a20',dark:'#0f1713',light:'#e9f2f7'};
const THEME_SWATCH = {neon:'#10d9b5',cobalt:'#73a9ff',violet:'#c4a1ff',gold:'#f2be64',carbon:'#d3d8e2',dark:'#75d7a1',light:'#176681'};
const selectedTheme = () => THEMES.includes(state.settings.theme) ? state.settings.theme : 'neon';
function supportLink() { return 'https://wa.me/' + Lic.ORDER_WA + '?text=' + encodeURIComponent('مرحباً أستاذ بن شريف، أريد الاستفسار عن ALOSTORA GSM FLEXY PRO.'); }
function themeOptions() { return THEMES.map(k => `<option value="${k}" ${selectedTheme() === k ? 'selected' : ''}>${t('theme.' + k)}</option>`).join(''); }
function themeCards() { return THEMES.map(k => `<button type="button" class="theme-card ${selectedTheme() === k ? 'chosen' : ''}" data-theme-choice="${k}" aria-pressed="${selectedTheme() === k}"><span class="theme-swatch" style="--swatch:${THEME_SWATCH[k]};--sample:${THEME_COLOR[k]}"></span><span>${t('theme.' + k)}</span></button>`).join(''); }
function syncThemeFields() { const sel = $('#theme'); if (sel) sel.value = selectedTheme(); document.querySelectorAll('[data-theme-choice]').forEach(b => { const on = b.dataset.themeChoice === selectedTheme(); b.classList.toggle('chosen',on); b.setAttribute('aria-pressed', String(on)); }); }
function summaryCards() { const today = L.report(state.txns, 'day'); return `<div class="dashboardStrip"><article class="dashstat"><span class="stat-icon" aria-hidden="true">◈</span><div><small>${t('f.day')} · ${t('rep.sales')}</small><b>${dz(today.sales)}</b></div></article><article class="dashstat"><span class="stat-icon" aria-hidden="true">▤</span><div><small>${t('f.day')} · ${t('b.done')}</small><b>${today.count}</b></div></article><article class="dashstat"><span class="stat-icon" aria-hidden="true">◎</span><div><small>${t('tab.customers')}</small><b>${state.customers.length}</b></div></article></div>`; }

function applyChrome() {
  const html = document.documentElement;
  html.lang = I.getLang();
  html.dir = I.dirOf();
  html.dataset.theme = selectedTheme();
  document.body.classList.toggle('desk', isWide());
  const sub = $('#subtitle'); if (sub) sub.textContent = t('subtitle');
  const lb = $('#langBtn'); if (lb) { lb.textContent = ({ ar: 'ع', fr: 'FR', en: 'EN' })[I.getLang()]; lb.title = t('lang.toggle'); }
  const tb = $('#themeBtn'); if (tb) { tb.textContent = '◐'; tb.title = t('theme.toggle') + ' · ' + t('theme.' + selectedTheme()); tb.setAttribute('aria-label', tb.title); }
  const wa = $('#waHelp'); if (wa) { wa.href = supportLink(); wa.title = t('d.contactDev') + ' · ' + Lic.SUPPORT_PHONE; wa.setAttribute('aria-label', wa.title); }
  syncThemeFields();
  const ib = $('#installBtn'); if (ib) ib.textContent = t('install');
  const as = $('#actStatus'); if (as) { const txt = actStatusText(); as.textContent = txt; as.hidden = !txt; }
  const mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.content = THEME_COLOR[selectedTheme()];
}
// نصّ حالة التفعيل في الرأس (لعرض سطح المكتب)
function actStatusText() {
  const s = Lic.getStatus();
  if (s.state === 'active') return s.lifetime ? t('lic.activeLife') : t('lic.activeUntil', { d: Lic.fmtExp(s.exp) });
  if (s.state === 'trial') return t('lic.trialLeft', { h: Lic.trialHoursLeft() });
  if (s.state === 'expired') return t('lic.expiredTitle');
  return t('lic.lockTitle');
}
function setTheme(th) { if (!THEMES.includes(th)) return; state.settings.theme = th; S.save(state); applyChrome(); }
function cycleLang() {
  const order = ['ar', 'fr', 'en'];
  const next = order[(order.indexOf(I.getLang()) + 1) % order.length];
  I.setLang(next); state.settings.lang = next; S.save(state); render();
}

// ---- التوجيه ----
const TAB_KEYS = ['charge', 'log', 'customers', 'debts', 'reports', 'gros', 'settings'];
const TAB_ICON = { charge: '⌂', log: '▤', customers: '◎', debts: '◈', reports: '▥', gros:'▣', settings: '⚙' };
let tab = 'charge';
const views = { charge: vCharge, log: vLog, customers: vCustomers, debts: vDebts, reports: vReports, gros:vGros, settings: vSettings };

let showAct = false; // فتح شاشة التفعيل يدويًّا أثناء التجربة
function render() {
  applyChrome();
  const g = Lic.getStatus().state;
  const gated = g === 'locked' || g === 'expired';
  nav.innerHTML = TAB_KEYS.map((k) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}"><span>${TAB_ICON[k]}</span>${k==='gros'?esc(gl('title')):t('tab.' + k)}</button>`).join('');
  nav.style.display = gated ? 'none' : '';
  trialBar();
  app.innerHTML = ''; app.onclick=null; app.onsubmit=null;
  if (gated || showAct) vLock(gated ? g : 'trial');
  else if (tab === 'charge') drawCharge();
  else views[tab]();
}

// شريط التجربة أعلى الشاشة
function trialBar() {
  const s = Lic.getStatus();
  let el = document.getElementById('trialbar');
  if (s.state === 'trial' && !showAct) {
    if (!el) { el = document.createElement('div'); el.id = 'trialbar'; document.body.insertBefore(el, app); }
    el.innerHTML = `<span>${t('lic.trialLeft', { h: Lic.trialHoursLeft() })}</span><button id="trialAct">${t('lic.activateNow')}</button>`;
    const ta = document.getElementById('trialAct'); if (ta) ta.onclick = () => { showAct = true; render(); };
  } else if (el) { el.remove(); }
}

function waLink() {
  const msg = 'أريد تفعيل Alostora GSM FLEXY PRO — رمز جهازي: ' + Lic.getDeviceId();
  return 'https://wa.me/' + Lic.ORDER_WA + '?text=' + encodeURIComponent(msg);
}

// شاشة القفل/التفعيل
function vLock(mode) {
  const hard = mode === 'locked' || mode === 'expired';
  const isExp = mode === 'expired';
  app.innerHTML = `
  <section class="pad lockwrap">
    <div class="lockcard">
      <div class="locklogo">${hard ? '🔒' : '⭐'}</div>
      <h2>${isExp ? t('lic.expiredTitle') : hard ? t('lic.lockTitle') : t('lic.manage')}</h2>
      <p class="lockmsg">${t('lic.lockMsg')}</p>
      <div class="prices">
        <div class="price hot">${t('lic.price1')}</div>
        <div class="price">${t('lic.price2')}</div>
        <div class="price">${t('lic.price3')}</div>
      </div>
      <p class="pfeat">${t('lic.proFeatures')}</p>
      <div class="devbox"><span class="dlab">${t('lic.device')}</span> <code id="devId" dir="ltr">${esc(Lic.getDeviceId())}</code> <button class="mini" id="copyDev">${t('lic.copyId')}</button></div>
      <div class="field actf"><input id="actCode" placeholder="FLEXY-..." dir="ltr" autocapitalize="off" autocomplete="off" spellcheck="false"></div>
      <button class="btn ok" id="doAct">${t('lic.activate')}</button>
      ${Lic.ORDER_WA ? `<a class="btn main wa-action" href="${waLink()}" target="_blank" rel="noopener noreferrer">${t('lic.order')} · <span dir="ltr">${Lic.SUPPORT_PHONE}</span></a><a class="btn alt" href="${supportLink()}" target="_blank" rel="noopener noreferrer">${t('d.contactDev')}</a>` : ''}
      <p class="hint">${t('lic.orderNote')}</p>
      ${!hard ? `<button class="btn alt" id="backApp">←</button>` : ''}
    </div>
  </section>`;
  const cd = document.getElementById('copyDev'); if (cd) cd.onclick = () => { navigator.clipboard?.writeText(Lic.getDeviceId()); toast(t('toast.codeCopied')); };
  const ba = document.getElementById('backApp'); if (ba) ba.onclick = () => { showAct = false; render(); };
  document.getElementById('doAct').onclick = async () => {
    const code = document.getElementById('actCode').value;
    const r = await Lic.activate(code);
    if (!r.ok) return toast(t(r.reason === 'device' ? 'lic.deviceMismatch' : r.reason === 'expired' ? 'lic.codeExpired' : 'lic.badCode'), 'err');
    showAct = false;
    toast(r.payload.e ? t('lic.activated') : t('lic.activatedLife'));
    render();
  };
}

// ===================== شحن =====================
let charge = { phone: '', amount: '', op: '', customerId: '', type: 'normal', credit:false };
const SEND_TYPES = ['normal', 'sub', 'intl'];
function typeLabelOf(type) { return type === 'normal' ? '' : (type === 'sub' ? t('type.sub') : t('type.intl')); }
function vCharge() {
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  const valid = L.isValidPhone(charge.phone);
  const amt = Number(charge.amount) || 0;
  const type = charge.type || 'normal';
  const tplMissing = op && type !== 'normal' && !L.templateFor(state.settings.operators[op], type);
  const ussd = op && valid && amt > 0 && !tplMissing && L.hasRequiredPin(state.settings.operators[op],type) ? L.buildUssd(op, charge.phone, amt, state.settings.operators, type) : '';
  postDisplay();
  const mode = state.settings.sendMode;
  if (mode === 'modem' && !bridge.checked) setTimeout(checkBridge, 0);
  const quick = [100, 200, 500, 1000, 2000];
  app.innerHTML = `
  <section class="pad">
    ${!state.settings.shop ? `<div class="setupbar">${t('setup.ask')}
      <input id="shopQuick" placeholder="${esc(t('setup.ph'))}" value=""><button class="mini save" id="shopQuickSave">${t('setup.save')}</button></div>` : ''}
    ${summaryCards()}
    ${mode === 'modem' ? balanceStrip() : ''}
    <div class="screen">
      <div class="num">${charge.phone ? esc(charge.phone) : `<span class="ph">${t('charge.phonePH')}</span>`}
        ${op ? `<span class="chip" style="background:${opColor(op)}">${opName(op)}</span>` : (charge.phone && valid ? `<span class="chip warn">${t('charge.unknown')}</span>` : '')}</div>
      <div class="amt">${amt ? dz(amt) : `<span class="ph">${t('charge.amountPH')}</span>`}</div>
    </div>
    <div class="tabs2 stypes">${SEND_TYPES.map((k) => `<button data-stype="${k}" class="${type === k ? 'on' : ''}">${t('type.' + k)}</button>`).join('')}</div>
    <div class="quick">${quick.map((q) => `<button data-amt="${q}" class="q ${amt === q ? 'on' : ''}">${q}</button>`).join('')}</div>
    <div class="keys">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-k="${d}">${d}</button>`).join('')}
      <button data-k="back">⌫</button><button data-k="0">0</button><button data-k="clear" class="clr">C</button>
    </div>
    <div class="field"><label>${t('charge.amountLabel', { cur: I.currency() })}</label><input id="amtIn" inputmode="numeric" value="${charge.amount}" placeholder="${esc(t('charge.amountWrite'))}"></div>
    <div class="field"><label>${t('charge.customer')}</label><input id="customerSearchMobile" placeholder="${esc(gl('search'))}" value="${esc(chargeCustomerSearch)}">
      <select id="custSel"><option value="">${t('charge.noCustomer')}</option>${[...state.customers.filter(c=>c.id===charge.customerId),...state.customers.filter(c=>c.id!==charge.customerId&&(!chargeCustomerSearch||c.name.toLowerCase().includes(chargeCustomerSearch.toLowerCase())||String(c.phone).includes(chargeCustomerSearch))).slice(0,80)].map(c=>`<option value="${esc(c.id)}" ${c.id===charge.customerId?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
    ${tplMissing ? `<div class="ussd warnmsg">${t('charge.tplMissing', { t: typeLabelOf(type), op: opName(op) })}</div>` : ''}
      ${op&&valid&&amt>0&&!L.hasRequiredPin(state.settings.operators[op],type)?`<div class="ussd warnmsg">${esc(gl('pinRequired'))}</div>`:''}
    ${ussd ? `<div class="ussd"><b>${t('charge.sendCode')}</b> <code>${esc(ussd)}</code></div>` : ''}
    ${mode === 'modem' ? modemBlock(ussd) : ''}
    <div class="send">
      ${mode === 'phone' && ussd ? `<a class="btn main" href="${L.telUri(ussd)}">${t('charge.call')}</a>` : ''}
      ${ussd ? `<button class="btn alt" data-act="copy" data-v="${esc(ussd)}">${t('charge.copy')}</button>` : ''}
      <button class="btn alt" data-act="display">${t('charge.display')}</button>
    </div>
    <div class="save">
      <button class="btn ok" data-act="rec" data-status="done" ${valid && amt ? '' : 'disabled'}>${t('charge.done')}</button>
      <button class="btn warnb" data-act="rec" data-status="pending" ${valid && amt ? '' : 'disabled'}>${t('charge.pending')}</button>
      <button class="btn debtb" data-act="rec" data-status="debt" ${valid && amt && charge.customerId ? '' : 'disabled'}>${t('charge.debt')}</button>
    </div>
    <p class="hint">${mode === 'modem' ? t('hint.modem') : mode === 'wallet' ? t('hint.wallet') : t('hint.phone')}</p>
  </section>`;

  bindCharge();
}
// ربط حقول ومعالِجات نقر شاشة الشحن (مشتركة بين عرض الهاتف وعرض سطح المكتب)
function bindCharge() {
  const amtIn = $('#amtIn'); if (amtIn) amtIn.oninput = (e) => { charge.amount = e.target.value.replace(/\D/g, ''); liveScreen(); };
  const cs = $('#custSel'); if(cs)cs.onchange=e=>{charge.customerId=e.target.value;if(!charge.customerId)charge.credit=false;drawCharge();};
  const csm=$('#customerSearchMobile');if(csm)csm.oninput=e=>{chargeCustomerSearch=e.target.value;drawCharge();const el=$('#customerSearchMobile');el?.focus();el?.setSelectionRange(el.value.length,el.value.length);};
  const cc=$('#chargeCredit');if(cc)cc.onchange=e=>{charge.credit=!!e.target.checked;};
  const svc = $('#svcSel'); if (svc) svc.onchange = (e) => { charge.type = e.target.value; drawCharge(); };
  const portSel = $('#portSel'); if (portSel) portSel.onchange = (e) => { state.settings.modemPort = e.target.value; S.save(state); };
  const sqBtn = $('#shopQuickSave'); if (sqBtn) sqBtn.onclick = () => { const v = $('#shopQuick').value.trim(); if (!v) return toast(t('toast.shopNameAsk'), 'err'); state.settings.shop = v; commit(); toast(t('toast.shopSaved')); };
  const s=$('#managedSim'); if(s)s.onchange=e=>{preferredSim=e.target.value;drawCharge();};
  app.onclick = chargeClick;
}
function chargeClick(e) {
  const b = e.target.closest('button,a'); if (!b) return;
  if (b.dataset.k) { keypad(b.dataset.k); liveScreen(); }
  else if (b.dataset.stype) { charge.type = b.dataset.stype; drawCharge(); }
  else if (b.dataset.pop !== undefined) { charge.op = charge.op === b.dataset.pop ? '' : b.dataset.pop; drawCharge(); }
  else if (b.dataset.pickc !== undefined) { charge.customerId = charge.customerId === b.dataset.pickc ? '' : b.dataset.pickc; if(!charge.customerId)charge.credit=false;drawCharge(); }
  else if (b.dataset.act === 'display') { openDisplay(); }
  else if (b.dataset.amt) { charge.amount = b.dataset.amt; liveScreen(); }
  else if (b.dataset.act === 'copy') { navigator.clipboard?.writeText(b.dataset.v); toast(t('toast.codeCopied')); }
  else if (b.dataset.act === 'recheck') { bridge.checked = false; toast(t('toast.checking')); checkBridge(); }
  else if (b.dataset.act === 'modemsend') sendViaModem();
  else if (b.dataset.bal) checkBalance(b.dataset.bal);
  else if (b.dataset.act === 'rec') recordCharge(b.dataset.status);
}
// يرسم شاشة الشحن بالعرض المناسب للجهاز
function drawCharge() { if (isWide()) vChargeDesktop(); else vCharge(); }

// ===================== شحن — قالب سطح المكتب (٣ أعمدة) =====================
function vChargeDesktop() {
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  const valid = L.isValidPhone(charge.phone);
  const amt = Number(charge.amount) || 0;
  const type = charge.type || 'normal';
  const tplMissing = op && type !== 'normal' && !L.templateFor(state.settings.operators[op], type);
  const ussd = op && valid && amt > 0 && !tplMissing && L.hasRequiredPin(state.settings.operators[op],type) ? L.buildUssd(op, charge.phone, amt, state.settings.operators, type) : '';
  postDisplay();
  const mode = state.settings.sendMode;
  if (mode === 'modem' && !bridge.checked) setTimeout(checkBridge, 0);
  const quick = [100, 200, 500, 1000, 2000];
  const pinVal = op ? (state.settings.operators[op].pin || '') : '';
  const bal = op ? state.balances[op] : null;

  // عمود الزبائن (يسار)
  const matchedClients=state.customers.filter(c=>!chargeCustomerSearch||String(c.name).toLowerCase().includes(chargeCustomerSearch.toLowerCase())||String(c.phone).includes(chargeCustomerSearch));
  const clientRows = matchedClients.length ? matchedClients.slice(0,60).map((c) => {
    const d = customerDebt(c.id);
    return `<button class="dcrow ${c.id === charge.customerId ? 'on' : ''}" data-pickc="${c.id}">
      <span class="cn">${esc(c.name)}</span><span class="cp" dir="ltr">${esc(c.phone || '')}</span>
      <span class="cd ${d > 0 ? 'debtc' : ''}">${d > 0 ? dz(d) : '—'}</span></button>`;
  }).join('') : `<p class="empty sm">${t('cust.empty')}</p>`;

  // عمود المودم/المتعامل (يمين)
  const opTabs = L.OP_KEYS.map((k) => `<button class="doptab ${op === k ? 'on' : ''}" data-pop="${k}" style="--oc:${opColor(k)}"><span class="odot" style="background:${opColor(k)}"></span>${esc(opName(k))}</button>`).join('');

  app.innerHTML = `
  ${!state.settings.shop ? `<div class="setupbar">${t('setup.ask')}
    <input id="shopQuick" placeholder="${esc(t('setup.ph'))}" value=""><button class="mini save" id="shopQuickSave">${t('setup.save')}</button></div>` : ''}
  ${summaryCards()}
  <div class="deskwrap">
    <aside class="dpanel dclients">
      <h4>${t('d.clients')}</h4><input class="dfld" id="customerSearch" placeholder="${esc(gl('search'))}" value="${esc(chargeCustomerSearch)}"><small>${Math.min(60,matchedClients.length)} / ${matchedClients.length}</small>
      <div class="dctbl">
        <div class="dcrow dhead"><span class="cn">${t('d.name')}</span><span class="cp">${t('d.phone')}</span><span class="cd">${t('d.debt')}</span></div>
        ${clientRows}
      </div>
    </aside>

    <section class="dpanel dcenter">
      <div class="screen">
        <div class="num">${charge.phone ? esc(charge.phone) : `<span class="ph">${t('charge.phonePH')}</span>`}
          ${op ? `<span class="chip" style="background:${opColor(op)}">${opName(op)}</span>` : (charge.phone && valid ? `<span class="chip warn">${t('charge.unknown')}</span>` : '')}</div>
        <div class="amt">${amt ? dz(amt) : `<span class="ph">${t('charge.amountPH')}</span>`}</div>
      </div>
      <div class="dkeyrow">
        <div class="keys">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-k="${d}">${d}</button>`).join('')}
          <button data-k="clear" class="clr">C</button><button data-k="0">0</button><button data-k="back">⌫</button>
        </div>
        <div class="dsendcol">
          <button class="dsendbtn" data-act="rec" data-status="done" ${valid && amt ? '' : 'disabled'}>✓<span>${t('charge.done')}</span></button>
          <div class="dquick">${quick.map((q) => `<button data-amt="${q}" class="q ${amt === q ? 'on' : ''}">${q}</button>`).join('')}</div>
        </div>
      </div>
      <div class="drow2">
        <div class="field"><label>${t('d.amount')} (${I.currency()})</label><input id="amtIn" inputmode="numeric" value="${charge.amount}" placeholder="${esc(t('charge.amountWrite'))}"></div>
        <div class="field"><label>${t('d.service')}</label>
          <select id="svcSel">${SEND_TYPES.map((k) => `<option value="${k}" ${type === k ? 'selected' : ''}>${t('type.' + k)}</option>`).join('')}</select></div>
      </div>
      ${tplMissing ? `<div class="ussd warnmsg">${t('charge.tplMissing', { t: typeLabelOf(type), op: opName(op) })}</div>` : ''}
      ${op&&valid&&amt>0&&!L.hasRequiredPin(state.settings.operators[op],type)?`<div class="ussd warnmsg">${esc(gl('pinRequired'))}</div>`:''}
      ${ussd ? `<div class="ussd"><b>${t('charge.sendCode')}</b> <code>${esc(ussd)}</code></div>` : ''}
      <div class="save">
        ${mode === 'modem' && bridge.ok && ussd ? `<button class="btn main" data-act="modemsend">${sending ? t('modem.addQueue') : t('modem.send')}</button>` : ''}
        ${mode === 'phone' && ussd ? `<a class="btn main" href="${L.telUri(ussd)}">${t('charge.call')}</a>` : ''}
        <button class="btn warnb" data-act="rec" data-status="pending" ${valid && amt ? '' : 'disabled'}>${t('charge.pending')}</button>
        <button class="btn debtb" data-act="rec" data-status="debt" ${valid && amt && charge.customerId ? '' : 'disabled'}>${t('charge.debt')}</button>
        ${ussd ? `<button class="btn alt" data-act="copy" data-v="${esc(ussd)}">${t('charge.copy')}</button>` : ''}
        <button class="btn alt" data-act="display">${t('charge.display')}</button>
      </div>
    </section>

    <aside class="dpanel dmodem">
      <div class="doptabs">${opTabs}</div>
      <label class="dlab">${t('d.modem')}</label>
      ${mode === 'modem' ? modemBlock(ussd) : `<p class="hint sm">${mode === 'phone' ? t('hint.phone') : t('hint.wallet')}</p>`}
      <label class="dlab">${t('d.pin')}</label>
      <input type="password" class="dfld" id="pinView" value="${esc(pinVal)}" dir="ltr" readonly>
      <label class="dlab">${t('d.signal')}</label>
      ${balanceStrip()}
      <div class="dbalbox"><span>${t('d.newBal')}</span><b>${bal && bal.amount != null ? dz(bal.amount) : '—'}</b></div>
      <div class="save">
        ${op ? `<button class="btn main" data-bal="${op}">💳 ${t('d.balance')}</button>` : ''}
      </div>
      <label class="dlab">${t('d.alert', { cur: I.currency() })}</label>
      <input class="dfld" id="lowBalD" inputmode="numeric" value="${esc(state.settings.lowBalance)}">
    </aside>
  </div>
  <div class="dpanel dlog">
    <h4>${t('d.recent')}</h4>
    <div class="dltbl">
      <div class="dlrow dhead"><span>${t('d.time')}</span><span>${t('d.client')}</span><span dir="ltr">${t('d.phoneNum')}</span><span>${t('d.op')}</span><span>${t('d.charged')}</span><span>${t('d.status')}</span></div>
      ${state.txns.slice(0, 8).map((tx) => {
    const c = state.customers.find((x) => x.id === tx.customerId);
    const stLabel = { done: t('b.done'), pending: t('b.pending'), debt: t('b.debt'), cancelled: t('b.cancelled') }[tx.status] || '';
    return `<div class="dlrow"><span>${fmtTime(tx.ts)}</span><span>${esc(c ? c.name : '—')}</span><span dir="ltr">${esc(tx.phone)}</span><span><span class="odot" style="background:${opColor(tx.op)}"></span>${esc(opName(tx.op))}</span><span>${dz(tx.amount)}</span><span class="st-${tx.status}">${stLabel}</span></div>`;
  }).join('') || `<p class="empty sm">${t('log.empty')}</p>`}
    </div>
  </div>`;

  bindCharge();
  const cs=$('#customerSearch'); if(cs) cs.oninput=e=>{chargeCustomerSearch=e.target.value;drawCharge();const el=$('#customerSearch');el?.focus();el?.setSelectionRange(el.value.length,el.value.length);};
  const lb = $('#lowBalD'); if (lb) lb.onchange = (e) => { state.settings.lowBalance = Number(String(e.target.value).replace(/\D/g, '')) || 0; S.save(state); };
}
function creditChoice(){return charge.customerId?`<label class="gcheck"><input type="checkbox" id="chargeCredit" ${charge.credit?'checked':''}> ${esc(gl('debt'))} · ${esc(state.customers.find(c=>c.id===charge.customerId)?.name||'')}</label>`:'';}
function modemBlock(ussd) {
  let status;
  if (!bridge.checked) status = `<span class="muted">${t('modem.checking')}</span>`;
  else if (bridge.ok) {
    const ports = [...bridge.ports, 'SIM'];
    status = `<span class="bok">${t('modem.ok')}${bridge.ver ? t('modem.bridgeVer', { v: esc(bridge.ver) }) : ''}</span>
      <select id="portSel">${ports.map((p) => `<option value="${esc(p)}" ${p === state.settings.modemPort ? 'selected' : ''}>${p === 'SIM' ? t('modem.sim') : esc(p)}</option>`).join('')}</select>`;
  } else status = `<span class="bbad">${t('modem.bad')}</span> <a class="mini" href="bridge/flexy-modem-bridge.zip" download>Bridge 1.1 ↓</a> <button class="mini" data-act="recheck">${t('modem.recheck')}</button>`;
  const op=charge.op||L.detectOperator(charge.phone,state.settings.operators);
  const cards=state.gros.sims.filter(s=>s.op===op&&s.enabled);
  const managed=cards.length?'<label class="gfield">'+esc(gl('sim'))+'<select id="managedSim"><option value="">AUTO</option>'+cards.map(s=>'<option value="'+esc(s.id)+'" '+(preferredSim===s.id?'selected':'')+'>'+esc(s.label)+' · '+esc(s.port)+' · '+esc(dz(G.da(s.expected)))+'</option>').join('')+'</select></label>':'';
  const q = (sending ? 1 : 0) + sendQ.length;
  const qline = q ? `<div class="qline">${sending ? t('modem.sendingNow') : ''}${sendQ.length ? t('modem.inQueue', { n: `<b>${sendQ.length}</b>` }) : ''}</div>` : '';
  return `<div class="bridge">${status}</div>${managed}${creditChoice()}${qline}
    ${bridge.ok && ussd ? `<button class="btn main" data-act="modemsend">${sending ? t('modem.addQueue') : t('modem.send')}</button>` : ''}`;
}
function reservedCredits(excludeId='') {
  const m=new Map();for(const t of state.txns){if(t.id!==excludeId&&t.simId&&t.status==='pending')m.set(t.simId,(m.get(t.simId)||0)+G.cents(t.amount));}return m;
}
function prepareSend(phone,op,amount,customerId,type,creditSale=false,existing=null){
  if(creditSale&&!state.customers.some(c=>c.id===customerId))throw Error('customer');
  if(!bridge.ok||!L.isValidPhone(phone)||!Number.isSafeInteger(amount)||amount<=0||amount>9999999999)throw Error('no_sim');
  const wanted=state.gros.sims.some(x=>x.id===preferredSim&&x.op===op)?preferredSim:'';
  const pick=G.pickSim(state.gros,op,G.cents(amount),{preferred:wanted,ports:bridge.ports,reserved:reservedCredits(existing?.id)});
  const sim=pick.sim,port=sim?.port||opPort(op);
  if(port!=='SIM'&&!bridge.ports.includes(port))throw Error('no_sim');
  const tx=existing||{id:G.id(),ts:Date.now(),phone,op,amount,profit:G.customerProfit(state.gros,customerId,amount,state.settings.operators[op]?.profit),customerId,type,creditSale,status:'pending'};
  mutate(()=>{Object.assign(tx,{simId:sim?.id||'',port,queueState:'queued',note:'Awaiting network response'});if(!existing)state.txns.unshift(tx);G.audit(state.gros,'transfer_queued',tx.id,{port,simId:tx.simId,amount});});
  sendQ.push(tx.id);return tx;
}
function sendViaModem() {
  if(!L.isValidPhone(charge.phone)) return toast(t('err.badPhone'),'err');
  const amount=Number(charge.amount);if(!Number.isSafeInteger(amount)||amount<=0||amount>9999999999)return toast(t('err.noAmount'),'err');
  const op=charge.op||L.detectOperator(charge.phone,state.settings.operators);if(!op)return toast(t('err.noOp'),'err');
  const type=charge.type||'normal';if(!L.hasRequiredPin(state.settings.operators[op],type))return toast(gl('pinRequired'),'err');if(type!=='normal'&&!L.templateFor(state.settings.operators[op],type))return toast(t('err.addTypeCode'),'err');
  const phone=L.normalizePhone(charge.phone);
  // Unresolved duplicate is blocked regardless of age. Recent finished duplicate requires explicit consent.
  if(state.txns.some(v=>v.status==='pending'&&v.phone===phone&&Number(v.amount)===amount))return toast(gl('pending'),'err');
  if(L.isDuplicate(state.txns,phone,amount)&&!confirm(t('confirm.dupSend')))return;
  try{prepareSend(phone,op,amount,charge.customerId||'',type,!!charge.credit);}
  catch(e){return toast(gerror(I.getLang(),e),'err');}
  charge={phone:'',amount:'',op:'',customerId:'',type:'normal',credit:false};
  toast(sending?t('toast.queued',{n:sendQ.length}):t('toast.sending'));drawCharge();drainQ();
}
async function drainQ() {
  if(sending||balBusy||!sendQ.length)return;
  const txId=sendQ.shift(),item=state.txns.find(x=>x.id===txId&&x.status==='pending'&&x.queueState==='queued');
  if(!item){drainQ();return;}
  // Persist in-flight status before sending, never retry after crash/timeout automatically.
  try{mutate(()=>{item.queueState='inflight';G.audit(state.gros,'transfer_inflight',item.id,{port:item.port});});}
  catch{toast(gl('saveFail'),'err');return;}
  sending=true;currentSendId=item.id;if(tab==='charge')drawCharge();
  let r;
  try{const ussd=L.buildUssd(item.op,item.phone,item.amount,state.settings.operators,item.type||'normal');r=await B.bridgeSend(ussd,item.port);}
  catch{r={ok:false,text:'Network unavailable'};}
  let done=false;
  try{
    mutate(()=>{
      item.queueState='review';item.note=String(r.sim?'SIMULATION — no transfer made':r.text||'').slice(0,300);
      G.audit(state.gros,'transfer_reply',item.id,{simId:item.simId,received:!!r.ok,simulation:!!r.sim});
      const phrase=state.gros.sims.find(s=>s.id===item.simId)?.success||state.settings.operators[item.op]?.successPhrase||'';
      if(G.verifiedReply(r,phrase)){settleWithLedger(item,'done','Verified operator response');done=true;}
    });
  }catch{toast(gl('saveFail'),'err');}
  sending=false;currentSendId='';toast(done?t('toast.confirmed'):gl('pending'),done?'ok':'err');render();
  if(done&&state.settings.receiptAuto)printReceipt(item.id);if(sendQ.length)drainQ();
}
function settleWithLedger(tx,status,reason){
  G.settleTransfer(state.gros,tx,status,reason);
  if(status==='done'&&tx.creditSale){if(!state.customers.some(c=>c.id===tx.customerId))throw Error('customer');if(!state.ledger.some(e=>e.txId===tx.id))state.ledger.unshift({id:G.id(),txId:tx.id,ts:Date.now(),customerId:tx.customerId,type:'debt',amount:Number(tx.amount),note:'GROS Flexy '+tx.id});}
}
function settlePending(id,status){
  const tx=state.txns.find(x=>x.id===id);
  if(!tx||tx.status!=='pending'||tx.queueState==='inflight'&&sending||sendQ.includes(id)||currentSendId===id)return toast(gl('pending'),'err');
  if(status==='done'&&String(tx.note).startsWith('SIMULATION'))return toast(gl('reject'),'err');
  const ask=I.getLang()==='ar'?(status==='done'?'بعد التحقق من الشبكة: أدخل مرجع نجاح العملية الحقيقي':'بعد التأكد من عدم تنفيذ الشحن: أدخل سبب الإلغاء'):(status==='done'?'Verified successful network reference':'Reason after verifying transfer was not sent');
  const reason=prompt(ask,'');if(reason==null)return;
  try{mutate(()=>settleWithLedger(tx,status,reason));render();if(status==='done'&&state.settings.receiptAuto)printReceipt(id);}
  catch(e){toast(gerror(I.getLang(),e),'err');}
}
function resend(id) {
  // Do not repeat a possibly completed financial operation.
  const tx=state.txns.find((x)=>x.id===id);if(!tx||tx.status!=='pending')return;
  toast(I.getLang()==='ar'?'تحقق من الشبكة أولًا: أكّد العملية أو ألغها قبل إنشاء شحن جديد.':'Verify the network, then confirm or cancel before creating a new transfer.','err');
}
function strictBalance(r){if(!r?.ok||r.sim)return null;const s=String(r.text||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));const m=s.match(/(\d[\d., ]*)\s*(?:DZD|DA|دج|دينار)(?![A-Za-z])/i)||s.match(/(?:solde|رصيد|balance|crédit)[^\d]{0,12}(\d[\d., ]*)/i);return m?L.parseBalance(m[1].trim()+' DA'):null;}
async function testManagedSim(id){
  const sim=state.gros.sims.find(s=>s.id===id);if(!sim||!sim.enabled)throw Error('missing');
  if(sending||sendQ.length||balBusy)throw Error('busy');
  if(!bridge.checked)await checkBridge();if(sending||sendQ.length||balBusy)throw Error('busy');if(!bridge.ok||!bridge.ports.includes(sim.port))throw Error('no_sim');
  const code=state.settings.operators[sim.op]?.balUssd;if(!code)throw Error('sim');
  balBusy=sim.id;
  try{const r=await B.bridgeSend(code,sim.port);const amount=strictBalance(r);if(amount==null)throw Error('no_sim');mutate(()=>G.setActual(state.gros,sim.id,amount,'network'));}
  finally{balBusy='';if(sendQ.length)drainQ();}
}
function vGros(){
  renderGros({root:app,state,lang:I.getLang(),money:dz,opName,render,toast,mutate,busy:busySim,testSim:testManagedSim,download:downloadFile,charge:(id)=>{const s=state.gros.sims.find(v=>v.id===id);if(!s?.enabled)return toast(gl('reject'),'err');preferredSim=id;charge.op=s.op;tab='charge';render();}});
}
async function checkBalance(op) {
  const o = state.settings.operators[op]; if (!o) return;
  if (state.settings.sendMode === 'modem' && bridge.ok && o.balUssd) {
    if (balBusy || sending || sendQ.length) return toast(gl('pending'),'err');
    balBusy = op; render();
    let r; try { r = await B.bridgeSend(o.balUssd, opPort(op)); } catch (e) { r = { ok: false, text: String(e && e.message || e) }; }
    balBusy = '';
    const amount = strictBalance(r);
    if(amount!==null)state.balances[op] = { amount, ts: Date.now(), text: String(r.text).slice(0,300) };
    S.save(state); render();
    if (amount == null) toast(t('bal.readFail') + r.text, 'err');
    else if (amount < Number(state.settings.lowBalance || 0)) toast(t('bal.low', { op: opName(op), v: dz(amount) }), 'err');
    else toast(`${opName(op)}: ${dz(amount)}`);
  } else {
    const v = prompt(t('bal.manual', { op: opName(op), cur: I.currency() }), state.balances[op]?.amount != null ? String(state.balances[op].amount) : '');
    if (v == null) return; const amount = Number(String(v).replace(/[^\d.]/g, '')); if (!Number.isFinite(amount)) return;
    state.balances[op] = { amount, ts: Date.now(), text: 'manual' }; commit();
  }
}
function balanceStrip() {
  const low = Number(state.settings.lowBalance || 0);
  const chips = L.OP_KEYS.map((k) => {
    const b = state.balances[k]; const o = state.settings.operators[k];
    const has = b && b.amount != null;
    const isLow = has && b.amount < low;
    const busy = balBusy === k;
    return `<button class="balchip ${isLow ? 'low' : ''}" data-bal="${k}" style="border-color:${o.color}" title="${esc(t('bal.check', { op: opName(k) }))}">
      <span class="bn" style="background:${o.color}">${esc(opName(k))}</span>
      <span class="bv">${busy ? '…' : has ? dz(b.amount) : t('bal.tap')}</span>${isLow ? ' ⚠' : ''} 🔄</button>`;
  }).join('');
  return `<div class="balstrip">${chips}</div>`;
}
// ---- الشاشة المزدوجة (شاشة الزبون) ----
const disp = 'BroadcastChannel' in window ? new BroadcastChannel('flexy-display') : null;
if (disp) disp.onmessage = (e) => { if (e.data && e.data.t === 'hello') postDisplay(); };
function dispPayload(extra = {}) {
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  const o = op ? state.settings.operators[op] : null;
  return {
    shop: state.settings.shop || '', phone: charge.phone || '', amount: Number(charge.amount) || 0,
    op: op ? opName(op) : '', color: o ? o.color : '#1f6f4a', typeLabel: typeLabelOf(charge.type || 'normal'),
    lang: I.getLang(), dir: I.dirOf(), cur: I.currency(), ...extra,
  };
}
function postDisplay() { if (disp) { try { disp.postMessage({ t: 'live', ...dispPayload() }); } catch { /* */ } } }
function displayDone(status) { if (disp) { try { disp.postMessage({ t: 'done', status, ...dispPayload() }); } catch { /* */ } } }
function openDisplay() {
  const w = window.open('customer.html', 'flexyCustomer', 'width=720,height=900');
  if (!w) return toast(t('disp.popup'), 'err');
  setTimeout(postDisplay, 500);
  toast(t('disp.opened'));
}
function liveScreen() { if (tab === 'charge') { const amtIn = $('#amtIn'); const f = document.activeElement === amtIn; drawCharge(); if (f) { const n = $('#amtIn'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); } } }
function keypad(k) {
  if (k === 'back') charge.phone = charge.phone.slice(0, -1);
  else if (k === 'clear') charge.phone = '';
  else if (charge.phone.length < 10) charge.phone += k;
  charge.op = '';
}
function recordCharge(status) {
  if (!L.isValidPhone(charge.phone)) return toast(t('err.badPhone'), 'err');
  const amt = Number(charge.amount);
  if(!Number.isSafeInteger(amt)||amt<=0||amt>9999999999)return toast(t('err.noAmount'),'err');
  const op = charge.op || L.detectOperator(charge.phone, state.settings.operators);
  if (!op) return toast(t('err.noOpPick'), 'err');
  if(state.txns.some(v=>v.status==='pending'&&v.phone===L.normalizePhone(charge.phone)&&Number(v.amount)===amt))return toast(gl('pending'),'err');
  if(status==='debt'&&!state.customers.some(c=>c.id===charge.customerId))return toast(gl('selectCustomer'),'err');
  if (status === 'done' && L.isDuplicate(state.txns, charge.phone, amt)) {
    if (!confirm(t('confirm.dupRec'))) return;
  }
  const tx = { id: S.uid(), ts: Date.now(), phone: L.normalizePhone(charge.phone), op, amount: amt, profit: G.customerProfit(state.gros,charge.customerId||'',amt,state.settings.operators[op]?.profit), status, customerId: charge.customerId || '', type: charge.type || 'normal' };
  try{mutate(()=>{state.txns.unshift(tx);
  G.audit(state.gros,'transfer_manual',tx.id,{amount:amt,status});
  if(status==='debt'&&charge.customerId)state.ledger.unshift({id:S.uid(),txId:tx.id,ts:Date.now(),customerId:charge.customerId,type:'debt',amount:amt,note:'شحن '+opName(op)});});}
  catch(e){return toast(e.message==='stale'?gerror(I.getLang(),e):gl('saveFail'),'err');}
  displayDone(status);
  charge = { phone: '', amount: '', op: '', customerId: '', type: 'normal', credit:false };
  toast(status === 'debt' ? t('rec.debt') : status === 'pending' ? t('rec.pending') : t('rec.done'));
  render();
  if (status === 'done' && state.settings.receiptAuto) printReceipt(tx.id);
}

// ===================== السجل =====================
let logFilter = 'day';
function vLog() {
  const from = L.rangeStart(logFilter === 'all' ? '' : logFilter);
  const list = state.txns.filter(tx=>Number(tx.ts)>=from&&(!logSearch||[tx.phone,tx.amount,tx.status,tx.id].some(v=>String(v).toLowerCase().includes(logSearch.toLowerCase()))));
  const r=L.report(state.txns,logFilter==='all'?'':logFilter);const pg=G.page(list,logPage,50);logPage=pg.p;
  app.innerHTML=`<section class="pad"><div class="tabs2">${['day','week','month','all'].map(k=>`<button data-f="${k}" class="${k===logFilter?'on':''}">${t('f.'+k)}</button>`).join('')}</div>
  <form data-log-search class="gfilters"><input name="q" value="${esc(logSearch)}" placeholder="${esc(gl('search'))}"><button class="btn alt">${esc(gl('search'))}</button></form>
  <div class="sumbar">${t('log.sum',{n:`<b>${r.count}</b>`,s:`<b>${dz(r.sales)}</b>`,p:`<b class="green">${dz(r.profit)}</b>`})}</div>
  ${pg.items.length?pg.items.map(rowTxn).join(''):`<p class="empty">${t('log.empty')}</p>`}
  <div class="gpage"><button class="mini" data-page="-1">${esc(gl('prev'))}</button><b>${pg.p+1} / ${pg.n} · ${pg.total}</b><button class="mini" data-page="1">${esc(gl('next'))}</button></div></section>`;
  app.onsubmit=e=>{const f=e.target.closest('form[data-log-search]');if(!f)return;e.preventDefault();logSearch=String(new FormData(f).get('q')||'');logPage=0;render();};
  app.onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.f){logFilter=b.dataset.f;logPage=0;render();}
    else if(b.dataset.page){logPage+=Number(b.dataset.page);render();}
    else if(b.dataset.done)settlePending(b.dataset.done,'done');
    else if(b.dataset.cancel)settlePending(b.dataset.cancel,'cancelled');
    else if(b.dataset.print)printReceipt(b.dataset.print);
  };
}
function rowTxn(tx) {
  const badge = { done: `<span class="b ok">${t('b.done')}</span>`, pending: `<span class="b warn">${t('b.pending')}</span>`, debt: `<span class="b debt">${t('b.debt')}</span>`, cancelled: `<span class="b">${t('b.cancelled')}</span>` }[tx.status] || '';
  return `<div class="row">
    <div class="rmain"><span class="dot" style="background:${opColor(tx.op)}"></span>
      <div><b dir="ltr">${esc(tx.phone)}</b><small>${opName(tx.op)} · ${fmtTime(tx.ts)}</small></div></div>
    <div class="rend"><b>${dz(tx.amount)}</b>${badge}${tx.creditSale?`<span class="b debt">${esc(gl('debt'))}</span>`:''}
      ${tx.status==='pending'?`<small>${esc(gl('pending'))}</small><button class="mini" data-done="${esc(tx.id)}">${t('row.confirm')}</button><button class="mini del" data-cancel="${esc(tx.id)}">${t('b.cancelled')}</button>`:''}
      ${['done','debt'].includes(tx.status)?`<button class="mini" data-print="${esc(tx.id)}" title="${esc(t('row.print'))}">🖨️</button>`:''}</div>
  </div>`;
}

// ===================== الزبائن =====================
function vCustomers() {
  app.innerHTML = `
  <section class="pad">
    <div class="addbox">
      <input id="cName" placeholder="${esc(t('cust.namePH'))}">
      <input id="cPhone" inputmode="numeric" placeholder="${esc(t('cust.phonePH'))}">
      <button class="btn main" id="cAdd">${t('cust.add')}</button>
    </div>
    ${state.customers.length ? state.customers.map((c) => {
      const bal = customerDebt(c.id);
      return `<div class="row"><div class="rmain"><div><b>${esc(c.name)}</b>${c.phone ? `<small dir="ltr">${esc(c.phone)}</small>` : ''}</div></div>
        <div class="rend">${bal > 0 ? `<span class="b debt">${t('cust.debt', { v: dz(bal) })}</span>` : `<span class="b ok">${t('cust.clear')}</span>`}
        <button class="mini del" data-del="${c.id}">${t('row.del')}</button></div></div>`;
    }).join('') : `<p class="empty">${t('cust.empty')}</p>`}
  </section>`;
  $('#cAdd').onclick = () => {
    const name = $('#cName').value.trim(); if (!name) return toast(t('toast.nameAsk'), 'err');
    state.customers.push({ id: S.uid(), name, phone: L.normalizePhone($('#cPhone').value), note: '' });
    toast(t('toast.custAdded')); commit();
  };
  app.onclick = (e) => { const b = e.target.closest('button[data-del]'); if(b&&confirm(t('confirm.delCust'))){const k=b.dataset.del;if(state.txns.some(x=>x.customerId===k)||state.ledger.some(x=>x.customerId===k)||state.gros.sales.some(x=>x.customerId===k)||state.gros.services.some(x=>x.customerId===k))return toast(gl('reject'),'err');state.customers=state.customers.filter(c=>c.id!==k);commit();} };
}

// ===================== الديون =====================
function vDebts() {
  const debtors = state.customers.map((c) => ({ c, bal: customerDebt(c.id) })).filter((x) => x.bal !== 0);
  const total = debtors.reduce((s, x) => s + Math.max(0, x.bal), 0);
  app.innerHTML = `
  <section class="pad">
    <div class="sumbar">${t('debts.total')} <b class="debtc">${dz(total)}</b></div>
    ${debtors.length ? debtors.map(({ c, bal }) => `
      <div class="row"><div class="rmain"><div><b>${esc(c.name)}</b><small>${esc((state.ledger.filter((e) => e.customerId === c.id).slice(0, 1)[0] || {}).note || '')}</small></div></div>
      <div class="rend"><b class="debtc">${dz(bal)}</b>
        <button class="mini" data-pay="${c.id}">${t('debts.pay')}</button></div></div>`).join('') : `<p class="empty">${t('debts.empty')}</p>`}
    <p class="hint">${t('debts.hint')}</p>
  </section>`;
  app.onclick = (e) => {
    const b = e.target.closest('button[data-pay]'); if (!b) return;
    const c = state.customers.find((x) => x.id === b.dataset.pay); const bal = customerDebt(c.id);
    const v = prompt(t('debts.payPrompt', { c: c.name, bal, cur: I.currency() }), String(bal));
    if(v==null)return;let amt;try{amt=G.da(G.cents(v));if(amt>bal)throw Error('overpay');}catch(e){return toast(gerror(I.getLang(),e),'err');}
    state.ledger.unshift({ id: S.uid(), ts: Date.now(), customerId: c.id, type: 'pay', amount: amt, note: t('debts.pay') });
    toast(t('toast.paid')); commit();
  };
}

// ===================== التقارير =====================
function vReports() {
  const cards = ['day', 'week', 'month'].map((p) => ({ p, nm: t('f.' + p), r: L.report(state.txns, p) }));
  const all = L.report(state.txns, '');
  const grp = (r) => `<div class="repg"><div><b>${dz(r.sales)}</b><small>${t('rep.sales')}</small></div><div><b class="green">${dz(r.profit)}</b><small>${t('rep.profit')}</small></div><div><b>${r.count}</b><small>${t('rep.count')}</small></div></div>`;
  app.innerHTML = `
  <section class="pad">
    ${cards.map(({ nm, r }) => `<div class="rep"><h3>${nm}</h3>
      ${grp(r)}
      ${Object.keys(r.byOp).length ? `<div class="ops">${Object.entries(r.byOp).map(([k, v]) => `<span class="opill" style="border-color:${opColor(k)}">${opName(k)}: ${dz(v.sales)} (${v.count})</span>`).join('')}</div>` : ''}
    </div>`).join('')}
    <div class="rep"><h3>${t('rep.total')}</h3>${grp(all)}</div>
    <button class="btn main" id="csv">${t('rep.csv')}</button>
  </section>`;
  $('#csv').onclick = () => downloadFile('flexy-' + new Date().toISOString().slice(0, 10) + '.csv', '\uFEFF' + L.toCsv(state.txns), 'text/csv');
}

// ===================== الإعدادات =====================
function vSettings() {
  const st = state.settings;
  const ls = Lic.getStatus();
  const lsText = ls.state === 'active' ? (ls.lifetime ? t('lic.activeLife') : t('lic.activeUntil', { d: Lic.fmtExp(ls.exp) })) : ls.state === 'trial' ? t('lic.trialLeft', { h: Lic.trialHoursLeft() }) : ls.state === 'expired' ? t('lic.expiredTitle') : t('lic.lockTitle');
  app.innerHTML = `
  <section class="pad">
    <div class="licbox"><div><b>${t('lic.statusLabel')}</b><div class="licstate">${lsText}</div></div><button class="btn alt" id="manageLic">${t('lic.manage')}</button></div>
    <div class="field"><label>${t('set.shop')}</label><input id="shop" value="${esc(st.shop)}" placeholder="${esc(t('setup.ph'))}"></div>
    <div class="field"><label>${t('set.lang')}</label>
      <select id="lang">${I.LANGS.map(([k, n]) => `<option value="${k}" ${I.getLang() === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label>${t('set.sendMode')}</label>
      <select id="mode">
        <option value="auto" ${st.sendModeAuto !== false ? 'selected' : ''}>${t('set.auto')}</option>
        <option value="phone" ${st.sendModeAuto === false && st.sendMode === 'phone' ? 'selected' : ''}>${t('set.phone')}</option>
        <option value="modem" ${st.sendModeAuto === false && st.sendMode === 'modem' ? 'selected' : ''}>${t('set.modem')}</option>
        <option value="wallet" ${st.sendModeAuto === false && st.sendMode === 'wallet' ? 'selected' : ''}>${t('set.wallet')}</option>
      </select>
      <p class="hint">${st.sendModeAuto !== false ? (isMobileDevice() ? t('set.autoPhone') : t('set.autoPC')) : t('set.manual')}</p></div>
    <div class="field"><label>${t('set.theme')}</label>
      <select id="theme">${themeOptions()}</select><div class="theme-grid">${themeCards()}</div></div>
    <div class="support-card"><div><b>${t('d.contactDev')}</b><small dir="ltr">${Lic.SUPPORT_PHONE}</small></div><a class="btn main wa-action" href="${supportLink()}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a class="btn alt" href="${waLink()}" target="_blank" rel="noopener noreferrer">${t('lic.order')}</a></div>
    <h3 class="sh">${t('set.operators')}</h3>
    ${L.OP_KEYS.map((k) => { const o = st.operators[k]; const ports = ['', ...bridge.ports, 'SIM']; return `<div class="opcard" style="border-color:${o.color}">
      <b>${esc(opName(k))}</b>
      <div class="opg">
        <label>${t('op.ussd')}<input data-op="${k}" data-f="ussd" value="${esc(o.ussd)}"></label>
        <label>${t('op.pin')}<input type="password" data-op="${k}" data-f="pin" value="${esc(o.pin)}"></label>
        <label>${t('op.profit')}<input data-op="${k}" data-f="profit" inputmode="decimal" value="${esc(o.profit)}"></label>
        ${`<label>${esc(gl('success'))}<input data-op="${k}" data-f="successPhrase" value="${esc(o.successPhrase||'')}"></label>`}<label>${t('op.bal')}<input data-op="${k}" data-f="balUssd" value="${esc(o.balUssd || '')}" placeholder="*222#"></label>
        <label>${t('op.sub')}<input data-op="${k}" data-f="ussdSub" value="${esc(o.ussdSub || '')}" placeholder="—"></label>
        <label>${t('op.intl')}<input data-op="${k}" data-f="ussdIntl" value="${esc(o.ussdIntl || '')}" placeholder="—"></label>
        <label>${t('op.port')}<select data-opport="${k}">${ports.map((p) => `<option value="${esc(p)}" ${p === (st.opPorts[k] || '') ? 'selected' : ''}>${p === '' ? t('op.default') : p === 'SIM' ? t('modem.sim') : esc(p)}</option>`).join('')}</select></label>
      </div></div>`; }).join('')}
    <div class="field"><label>${t('set.lowBal', { cur: I.currency() })}</label><input id="lowBal" inputmode="numeric" value="${esc(st.lowBalance)}"></div>
    <p class="hint">${t('set.ussdHint', { n: '<code>{n}</code>', a: '<code>{a}</code>', pin: '<code>{pin}</code>' })}</p>
    <h3 class="sh">${t('set.receipt')}</h3>
    <div class="field"><label>${t('set.shopPhone')}</label><input id="shopPhone" inputmode="tel" value="${esc(st.shopPhone || '')}" placeholder="${esc(t('set.shopPhonePH'))}"></div>
    <div class="field"><label>${t('set.rwidth')}</label>
      <select id="rwidth"><option value="58" ${Number(st.receiptWidth) !== 80 ? 'selected' : ''}>${t('set.w58')}</option><option value="80" ${Number(st.receiptWidth) === 80 ? 'selected' : ''}>${t('set.w80')}</option></select></div>
    <label class="chk"><input type="checkbox" id="rauto" ${st.receiptAuto ? 'checked' : ''}> ${t('set.rauto')}</label>
    <label class="chk"><input type="checkbox" id="rprofit" ${st.receiptProfit ? 'checked' : ''}> ${t('set.rprofit')} <span class="muted">${t('set.rprofitNote')}</span></label>
    <button class="btn alt" id="rprev" style="width:100%;margin-top:8px">${t('set.rprev')}</button>
    <p class="hint">${t('set.printerHint')}</p>
    <h3 class="sh">${t('set.installShare')}</h3>
    <div class="send">
      <button class="btn main" id="installApp">${t('set.install')}</button>
      <button class="btn alt" id="shareApp">${t('set.share')}</button>
    </div>
    <a class="btn alt" id="dlBridge" href="bridge/flexy-modem-bridge.zip" download style="width:100%;margin-top:8px">${t('set.dlBridge')}</a>
    <p class="hint">${t('set.bridgeHint')}</p>
    <h3 class="sh">${t('set.backup')}</h3>
    <div class="send">
      <button class="btn alt" id="backup">${t('set.save')}</button>
      <button class="btn alt" id="restoreBtn">${t('set.restore')}</button>
      <input type="file" id="restore" accept="application/json" hidden>
    </div>
    <button class="btn danger" id="reset">${t('set.reset')}</button>
    <p class="ver">${t('set.ver')}</p>
  </section>`;
  const ml = document.getElementById('manageLic'); if (ml) ml.onclick = () => { showAct = true; render(); };
  $('#shop').onchange = (e) => { state.settings.shop = e.target.value; S.save(state); };
  $('#lang').onchange = (e) => { I.setLang(e.target.value); state.settings.lang = e.target.value; S.save(state); render(); };
  $('#mode').onchange = (e) => {
    const v = e.target.value;
    if (v === 'auto') { state.settings.sendModeAuto = true; state.settings.sendMode = autoSendMode(); }
    else { state.settings.sendModeAuto = false; state.settings.sendMode = v; }
    commit(); toast(t('toast.saved'));
  };
  $('#theme').onchange = (e) => { setTheme(e.target.value); };
  app.querySelectorAll('[data-theme-choice]').forEach(b => b.onclick = () => setTheme(b.dataset.themeChoice));
  app.querySelectorAll('input[data-op]').forEach((inp) => { inp.onchange = () => { const o = state.settings.operators[inp.dataset.op]; o[inp.dataset.f] = inp.dataset.f === 'profit' ? Number(inp.value) || 0 : inp.value; S.save(state); toast(t('toast.opSaved')); }; });
  app.querySelectorAll('select[data-opport]').forEach((sel) => { sel.onchange = () => { state.settings.opPorts[sel.dataset.opport] = sel.value; S.save(state); toast(t('toast.portSaved')); }; });
  $('#lowBal').onchange = (e) => { state.settings.lowBalance = Number(String(e.target.value).replace(/\D/g, '')) || 0; S.save(state); toast(t('toast.saved')); };
  $('#shopPhone').onchange = (e) => { state.settings.shopPhone = e.target.value; S.save(state); };
  $('#rwidth').onchange = (e) => { state.settings.receiptWidth = Number(e.target.value); S.save(state); };
  $('#rauto').onchange = (e) => { state.settings.receiptAuto = e.target.checked; S.save(state); };
  $('#rprofit').onchange = (e) => { state.settings.receiptProfit = e.target.checked; S.save(state); };
  $('#rprev').onclick = previewReceipt;
  $('#installApp').onclick = installApp;
  $('#shareApp').onclick = async () => {
    const url = location.origin + location.pathname;
    try { if (navigator.share) await navigator.share({ title: 'GSM Flexy Pro', text: t('subtitle'), url }); else { await navigator.clipboard.writeText(url); toast(t('toast.codeCopied')); } } catch {}
  };
  $('#backup').onclick = () => downloadFile('flexy-backup-' + new Date().toISOString().slice(0, 10) + '.json', S.exportJson(state), 'application/json');
  $('#restoreBtn').onclick = () => {if(sending||sendQ.length||balBusy)return toast(gl('pending'),'err');$('#restore').click();};
  $('#restore').onchange = (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const oldRev=state.revision; state = S.importJson(r.result);state.revision=oldRev; I.setLang(state.settings.lang || 'ar'); commit(); toast(t('toast.restored')); } catch { toast(t('toast.badFile'), 'err'); } }; r.readAsText(f); };
  $('#reset').onclick = () => { if(sending||sendQ.length||balBusy)return toast(gl('pending'),'err');if (confirm(t('confirm.reset'))) { const oldRev=state.revision; state = S.FRESH();state.revision=oldRev; I.setLang(state.settings.lang || 'ar'); commit(); toast(t('toast.wiped')); } };
}

// ---- طباعة وصل حراري ----
function receiptFor(tx) {
  return R.receiptHtml({
    shop: state.settings.shop,
    shopPhone: state.settings.shopPhone,
    op: opName(tx.op),
    phone: tx.phone,
    amount: tx.amount,
    status: tx.status,
    date: fmtTime(tx.ts),
    rno: String(tx.id).slice(-6).toUpperCase(),
    profit: tx.profit,
    showProfit: !!state.settings.receiptProfit,
    width: state.settings.receiptWidth || 58,
    lang: I.getLang(),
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
function printReceipt(id) { const tx = state.txns.find((x) => x.id === id); if (tx) printHtml(receiptFor(tx)); }
function previewReceipt() {
  printHtml(receiptFor({ id: 'SAMPLE01', ts: Date.now(), phone: '0712345678', op: 'djezzy', amount: 500, profit: 25, status: 'done' }));
}

// ---- مشترك ----
function downloadFile(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

nav.addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { tab = b.dataset.tab; render(); } });

// إعادة الرسم عند عبور حدّ العرض بين الهاتف وسطح المكتب
let _wasWide = isWide();
window.addEventListener('resize', () => { const w = isWide(); if (w !== _wasWide) { _wasWide = w; render(); } });

// ---- أزرار الرأس ----
const langBtn = document.getElementById('langBtn'); if (langBtn) langBtn.onclick = cycleLang;
const themeBtn = document.getElementById('themeBtn'); if (themeBtn) themeBtn.onclick = () => setTheme(THEMES[(THEMES.indexOf(selectedTheme()) + 1) % THEMES.length]);

// ---- تثبيت التطبيق (PWA) ----
let deferredInstall = null;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (installBtn) installBtn.hidden = false; });
window.addEventListener('appinstalled', () => { deferredInstall = null; if (installBtn) installBtn.hidden = true; toast(t('toast.installed')); });
export async function installApp() {
  if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; if (installBtn) installBtn.hidden = true; }
  else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) alert(t('install.ios'));
  else toast(t('install.menu'), 'err');
}
if (installBtn) installBtn.onclick = installApp;

// تسجيل الـ Service Worker للعمل دون إنترنت
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// الإقلاع: تحقّق من الترخيص/التجربة ثم ارسم
Lic.init().then((s) => {
  render();
  if (s && s.fresh) toast(t('lic.welcome'));
}).catch(() => { render(); });

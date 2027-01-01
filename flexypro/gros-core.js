// Original ALOSTORA wholesale accounting engine. Amounts in integer centimes.
export const CATEGORIES = ['IDOOM','4G','SAMA','ADSL','FIBRE','ARTICLE'];
export const MAX_SIMS = 100;
export const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
export const fresh = () => ({version:1,sims:[],suppliers:[],supplierLedger:[],products:[],lots:[],sales:[],audit:[],margins:{},services:[]});
export function migrate(raw) {
  const a=fresh(); if(!raw || typeof raw!=='object')return a;
  for(const k of ['sims','suppliers','supplierLedger','products','lots','sales','audit','services'])if(Array.isArray(raw[k]))a[k]=raw[k];
  if(raw.margins && typeof raw.margins==='object' && !Array.isArray(raw.margins))a.margins={...raw.margins};
  return a;
}
const must=(b,code)=>{if(!b)throw Error(code)};
export function cents(v,zero=false) {
  const s=String(v??'').trim().replace(',','.');
  must(/^\d{1,10}(?:\.\d{1,2})?$/.test(s),'money');
  const [a,b='']=s.split('.'), n=Number(a)*100+Number((b+'00').slice(0,2));
  must(Number.isSafeInteger(n)&&(zero?n>=0:n>0),'money');return n;
}
export const da=n=>Number(n||0)/100;
export function quantity(v){const n=Number(v);must(Number.isSafeInteger(n)&&n>0&&n<=100000,'quantity');return n;}
export function text(v,max=100){return String(v??'').trim().slice(0,max)}
const ref=(a,k)=>{const x=a.find(v=>v.id===k);must(x,'missing');return x;};
export function audit(g,kind,entity,detail={},ts=Date.now()){g.audit.unshift({id:id(),ts,kind,entity,detail});}
export function addSim(g,d){
  must(g.sims.length<MAX_SIMS,'limit');
  const label=text(d.label),op=text(d.op),port=text(d.port,24).toUpperCase();
  must(label&&['mobilis','djezzy','ooredoo'].includes(op)&&/^COM[1-9]\d{0,3}$/.test(port),'sim');
  must(!g.sims.some(s=>s.port===port),'port');
  const expected=cents(d.balance??0,true),low=cents(d.low??0,true);
  const x={id:id(),label,op,port,expected,actual:null,actualAt:null,low,enabled:true,success:text(d.success,100),created:Date.now()};
  g.sims.push(x);audit(g,'sim_add',x.id,{label,op,port,expected});return x;
}
export function editSim(g,k,d){
  const x=ref(g.sims,k),label=text(d.label),port=text(d.port,24).toUpperCase();
  must(label&&/^COM[1-9]\d{0,3}$/.test(port),'sim');must(!g.sims.some(s=>s.id!==k&&s.port===port),'port');
  const low=cents(d.low??0,true); const before={label:x.label,port:x.port,low:x.low,enabled:x.enabled};
  Object.assign(x,{label,port,low,enabled:!!d.enabled,success:text(d.success,100)});
  audit(g,'sim_edit',k,{before,after:{label,port,low,enabled:x.enabled}});return x;
}
export function setActual(g,k,amount,source='manual'){const x=ref(g.sims,k);const actual=cents(amount,true);x.actual=actual;x.actualAt=Date.now();audit(g,'balance_check',x.id,{actual,source:text(source)});return x;}
export function adjustSim(g,k,amount,reason){const x=ref(g.sims,k);const next=cents(amount,true),why=text(reason,200);must(why.length>=3,'reason');const before=x.expected;x.expected=next;audit(g,'balance_adjust',k,{before,after:next,reason:why});return x;}
export function pickSim(g,op,amount,{preferred='',ports=[],reserved=new Map()}={}){
  const registered=g.sims.filter(s=>s.op===op);
  if(!registered.length)return {mode:'legacy'};
  const available=registered.filter(x=>x.enabled && ports.includes(x.port) && x.expected-(reserved.get(x.id)||0)>=amount);
  if(preferred){const x=available.find(s=>s.id===preferred);must(x,'no_sim');return {mode:'managed',sim:x};}
  available.sort((a,b)=>(b.expected-(reserved.get(b.id)||0))-(a.expected-(reserved.get(a.id)||0))||a.port.localeCompare(b.port));
  must(available.length,'no_sim');return {mode:'managed',sim:available[0]};
}
export function customerProfit(g,customerId,amount,defaultPct){
  const pct=Object.prototype.hasOwnProperty.call(g.margins,customerId)?Number(g.margins[customerId]):Number(defaultPct||0);
  return Math.round(amount*pct)/100;
}
export function setMargin(g,k,v){const n=Number(v);must(String(v).trim()!==''&&Number.isFinite(n)&&n>=0&&n<=100,'margin');g.margins[k]=n;audit(g,'margin',k,{pct:n});}
export function clearMargin(g,k){delete g.margins[k];audit(g,'margin_default',k);}
export function addSupplier(g,name,phone){name=text(name);must(name,'name');const x={id:id(),name,phone:text(phone,30)};g.suppliers.push(x);audit(g,'supplier_add',x.id,{name});return x;}
export function supplierTotals(g){const m=new Map();for(const e of g.supplierLedger)m.set(e.supplierId,(m.get(e.supplierId)||0)+(e.type==='purchase'?e.amount:-e.amount));return m;}
export function supplierPayment(g,k,v,note){ref(g.suppliers,k);const amount=cents(v),balance=supplierTotals(g).get(k)||0;must(amount<=balance,'overpay');const x={id:id(),ts:Date.now(),supplierId:k,type:'pay',amount,note:text(note,160)};g.supplierLedger.unshift(x);audit(g,'supplier_pay',k,{amount,ref:x.id});return x;}
function purchase(g,k,amount,note){if(!k)return null;ref(g.suppliers,k);const x={id:id(),ts:Date.now(),supplierId:k,type:'purchase',amount,note:text(note,180)};g.supplierLedger.unshift(x);return x;}
export function receiveCredit(g,k,supplierId,credit,cost,note){const sim=ref(g.sims,k),n=cents(credit),price=cents(cost),refText=text(note,160);must(refText.length>=3,'reason');if(supplierId)ref(g.suppliers,supplierId);const before=sim.expected;sim.expected+=n;must(Number.isSafeInteger(sim.expected),'money');const p=purchase(g,supplierId,price,refText);audit(g,'credit_purchase',k,{before,after:sim.expected,cost:price,supplierId,ref:p?.id||'',note:refText});return sim;}
export function addProduct(g,d){const name=text(d.name),sku=text(d.sku,40).toUpperCase(),kind=text(d.kind);must(name&&sku&&CATEGORIES.includes(kind),'product');must(!g.products.some(p=>p.sku===sku),'sku');const min=Number(d.min??0);must(Number.isSafeInteger(min)&&min>=0&&min<=100000,'quantity');const x={id:id(),name,sku,kind,min,voucher:!!d.voucher};g.products.push(x);audit(g,'product_add',x.id,{name,sku});return x;}
export function addLot(g,d){const p=ref(g.products,d.productId),qty=quantity(d.qty),unit=cents(d.cost,true),price=qty*unit;must(Number.isSafeInteger(price),'money');if(d.supplierId)ref(g.suppliers,d.supplierId);
  const codes=String(d.codes||'').split(/[\r\n]+/).map(x=>x.trim()).filter(Boolean);must(!p.voucher||codes.length===qty,'codes');must(p.voucher||!codes.length,'codes');
  if(codes.length){const known=new Set();for(const l of g.lots)for(const c of l.codes||[])known.add(c.code);must(new Set(codes).size===codes.length&&codes.every(c=>/^[A-Za-z0-9 -]{3,80}$/.test(c)&&!known.has(c)),'codes_duplicate');}
  const x={id:id(),ts:Date.now(),productId:p.id,supplierId:d.supplierId||'',qty,remaining:qty,unit,codes:codes.map(code=>({code,saleId:null}))};
  g.lots.push(x);const q=purchase(g,d.supplierId,price,p.sku);audit(g,'lot_add',x.id,{productId:p.id,qty,cost:price,supplierId:d.supplierId||'',ref:q?.id||''});return x;}
export function stockTotals(g){const m=new Map();for(const l of g.lots){const a=m.get(l.productId)||{qty:0,value:0};a.qty+=l.remaining;a.value+=l.remaining*l.unit;m.set(l.productId,a);}return m;}
export function sell(g,d){const p=ref(g.products,d.productId),qty=quantity(d.qty),unitPrice=cents(d.price),total=qty*unitPrice;must(Number.isSafeInteger(total),'money');
  const lots=g.lots.filter(l=>l.productId===p.id&&l.remaining>0).sort((a,b)=>a.ts-b.ts);must(lots.reduce((n,l)=>n+l.remaining,0)>=qty,'insufficient_stock');
  if(p.voucher)must(lots.every(l=>l.codes.filter(c=>!c.saleId).length===l.remaining),'corrupt_stock');
  const x={id:id(),ts:Date.now(),productId:p.id,customerId:d.customerId||'',qty,unitPrice,total,cost:0,parts:[],credit:!!d.credit};let remaining=qty;
  // plan first, mutate only after complete validation
  for(const l of lots){if(!remaining)break;const n=Math.min(remaining,l.remaining),codes=p.voucher?l.codes.filter(c=>!c.saleId).slice(0,n):[];x.parts.push({lotId:l.id,qty:n,cost:n*l.unit});x.cost+=n*l.unit;remaining-=n;l.remaining-=n;for(const c of codes)c.saleId=x.id;}
  x.profit=total-x.cost;g.sales.unshift(x);audit(g,'stock_sale',x.id,{productId:p.id,qty,total,cost:x.cost,credit:x.credit});return x;}
export function soldCodes(g,saleId){return g.lots.flatMap(l=>(l.codes||[]).filter(c=>c.saleId===saleId).map(c=>c.code));}
export function addService(g,d){const kind=text(d.kind),reference=text(d.reference,80),note=text(d.note,160),total=cents(d.amount),cost=cents(d.cost,true);must(['IDOOM','4G','SAMA','ADSL','FIBRE'].includes(kind)&&reference,'service');const x={id:id(),ts:Date.now(),kind,reference,note,total,cost,profit:total-cost,customerId:d.customerId||'',credit:!!d.credit};g.services.unshift(x);audit(g,'service_record',x.id,{kind,total,cost,reference});return x;}
export function settleTransfer(g,tx,status,reason=''){
  must(tx.status==='pending'&&!tx.settled,'already_settled');must(['done','cancelled'].includes(status),'status');must(text(reason,160).length>=3,'reason');
  const sim=tx.simId?ref(g.sims,tx.simId):null;
  if(status==='done'&&sim){const amount=cents(tx.amount);const before=sim.expected;sim.expected-=amount; // may reflect an actual confirmed overdraft; never conceal it
    audit(g,'sim_transfer',sim.id,{before,after:sim.expected,amount,txId:tx.id});}
  tx.status=status;tx.settled=true;tx.settledAt=Date.now();tx.reviewReason=text(reason,160);audit(g,'transfer_'+status,tx.id,{simId:tx.simId||'',amount:tx.amount,reason:tx.reviewReason});
  return tx;
}
// The bridge returns ok when a USSD reply exists, NOT when a charge is proven.
// No auto-settlement without an operator-specific, explicit affirmative phrase.
export function verifiedReply(r,phrase){
  const s=String(r?.text||'').toLowerCase(),p=text(phrase).toLowerCase();
  return !!(r?.ok && !r.sim && p.length>=5 && s.includes(p) && !/(échec|echec|erreur|échoué|echoue|insuffisant|invalid|failed|error|not successful|non effectu|non réussi|pas réussi|annul|not completed|لم يتم|لم تنجح|فشل|خطأ|غير كاف|لا يكفي|رفض)/i.test(s));
}
export function debtIndex(ledger){const m=new Map();for(const e of ledger)m.set(e.customerId,(m.get(e.customerId)||0)+(e.type==='debt'?Number(e.amount):-Number(e.amount)));return m;}
export function customerStats(txns,g,from=0,to=Infinity){const m=new Map();const add=(k,amount,profit)=>{const a=m.get(k)||{count:0,sales:0,profit:0};a.count++;a.sales+=amount;a.profit+=profit;m.set(k,a);};for(const t of txns)if(['done','debt'].includes(t.status)&&t.ts>=from&&t.ts<=to)add(t.customerId||'',Number(t.amount||0),Number(t.profit||0));for(const t of [...g.sales,...g.services])if(t.ts>=from&&t.ts<=to)add(t.customerId||'',da(t.total),da(t.profit));return m;}
export function page(list,p=0,size=50){const n=Math.max(1,Math.ceil(list.length/size));p=Math.max(0,Math.min(n-1,Math.trunc(p)||0));return{items:list.slice(p*size,(p+1)*size),p,n,total:list.length};}
export function csv(rows){return rows.map(row=>row.map(v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}

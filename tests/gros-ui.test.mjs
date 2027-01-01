import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
class E {
  constructor(id=''){this.id=id;this.dataset={};this.style={};this.attrs={};this.hidden=false;this.textContent='';this.value='';this.handlers={};this.classes=new Set;this.classList={toggle:(c,v)=>v?this.classes.add(c):this.classes.delete(c),add:c=>this.classes.add(c),remove:c=>this.classes.delete(c)};this._html='';}
  set innerHTML(v){this._html=v;if(this.id==='app'){for(const k of dynamic.keys())elements.delete(k);dynamic.clear();for(const m of v.matchAll(/\bid="([^"]+)"/g)){const e=new E(m[1]);dynamic.set(m[1],e);elements.set(m[1],e);}themeButtons=[...v.matchAll(/data-theme-choice="([^"]+)"/g)].map(m=>{const b=new E();b.dataset.themeChoice=m[1];return b;});}else if(this.id==='trialbar'){if(v.includes('id="trialAct"'))elements.set('trialAct',new E('trialAct'));}}
  get innerHTML(){return this._html}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,v){this.handlers[k]=v}
  querySelectorAll(s){if(s==='[data-theme-choice]')return themeButtons;return []}
  remove(){elements.delete(this.id)}
  focus(){} setSelectionRange(){} click(){return this.onclick?.({target:this,preventDefault(){}})}
}
const elements=new Map(),dynamic=new Map();let themeButtons=[];
const staticIDs=['app','nav','subtitle','langBtn','themeBtn','waHelp','installBtn','actStatus'];for(const k of staticIDs)elements.set(k,new E(k));
const meta=new E('meta');const body=new E('body');body.appendChild=e=>{elements.set(e.id,e);return e;};body.insertBefore=(e)=>{elements.set(e.id,e);return e;};
const doc={documentElement:new E('html'),body,activeElement:null,getElementById:id=>elements.get(id)||null,querySelector:s=>s.startsWith('#')?elements.get(s.slice(1))||null:s.startsWith('meta[')?meta:null,querySelectorAll:s=>s==='[data-theme-choice]'?themeButtons:[],createElement:()=>new E()};
const windowEvents={};let wide=true;
const prefs=new Map();prefs.set('flexypro.v1',JSON.stringify({settings:{shop:'Test shop',lang:'ar',sendMode:'wallet',sendModeAuto:false,operators:{mobilis:{name:'Mock',prefixes:['06'],ussd:'*999*{n}*{a}#',pin:'',profit:5,color:'#228877',balUssd:'*999#'}}},customers:[{id:'c1',name:'Test',phone:'0600000001'}],txns:[{id:'x',ts:Date.now(),amount:2000,profit:100,op:'mobilis',phone:'0600000001',status:'done'},{id:'y',ts:Date.now(),amount:500,profit:20,op:'mobilis',phone:'0600000002',status:'pending'}],ledger:[],balances:{mobilis:{amount:12000}}}));
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'test',maxTouchPoints:0,clipboard:{writeText:async()=>{}}},configurable:true});
globalThis.document=doc;globalThis.window={addEventListener:(k,v)=>windowEvents[k]=v};globalThis.localStorage={getItem:k=>prefs.get(k)||null,setItem:(k,v)=>prefs.set(k,v)};globalThis.matchMedia=q=>({matches:q.includes('min-width')?wide:false});globalThis.confirm=()=>true;globalThis.location={origin:'http://localhost',pathname:'/flexypro/'};
// No backend or actual network calls: UI render and manual data simulation only.
globalThis.fetch=async()=>{throw Error('network disabled for test')};
await import('../flexypro/app.js');await new Promise(r=>setImmediate(r));
const app=elements.get('app'),nav=elements.get('nav');
assert.equal(doc.documentElement.dataset.theme,'neon');assert(app.innerHTML.includes('dashboardStrip'));assert(app.innerHTML.includes('dcenter'));assert(app.innerHTML.includes('2,000')||app.innerHTML.includes('2000')||app.innerHTML.includes('2 000'));assert(elements.get('waHelp').href.startsWith('https://wa.me/213655248301?'));
const tab=name=>nav.handlers.click({target:{closest:()=>({dataset:{tab:name}})}});
const press=dataset=>app.onclick({target:{closest:()=>({dataset})}});
for(const digit of '0600000001')press({k:digit});press({amt:'500'});assert(app.innerHTML.includes('0600000001'));assert(app.innerHTML.includes('500'));
tab('settings');assert.equal(themeButtons.length,7);const names=['neon','cobalt','violet','gold','carbon','dark','light'];for(let i=0;i<names.length;i++){themeButtons[i].click();assert.equal(doc.documentElement.dataset.theme,names[i]);assert.equal(JSON.parse(prefs.get('flexypro.v1')).settings.theme,names[i]);assert(themeButtons[i].classes.has('chosen'));assert.equal(elements.get('theme').value,names[i]);}
assert(app.innerHTML.includes('0655 24 83 01'));assert(app.innerHTML.includes('https://wa.me/213655248301?'));elements.get('manageLic').click();assert(app.innerHTML.includes('lockcard'));assert(app.innerHTML.includes(encodeURIComponent(JSON.parse(prefs.get('flexypro.lic')).deviceId)));assert(app.innerHTML.includes('https://wa.me/213655248301?'));elements.get('backApp').click();assert.equal(themeButtons.length,7);assert.equal(JSON.parse(prefs.get('flexypro.v1')).customers.length,1);
// Three languages remain available; verify each theme label and support link.
for(const lang of ['fr','en','ar']){elements.get('lang').onchange({target:{value:lang}});assert.equal(doc.documentElement.lang,lang);assert.equal(themeButtons.length,7);assert(app.innerHTML.includes('https://wa.me/213655248301?'))}
tab('charge');wide=false;windowEvents.resize();assert(app.innerHTML.includes('<section class="pad">'));assert(app.innerHTML.includes('dashboardStrip'));assert(!app.innerHTML.includes('dcenter'));
const S=await import('../flexypro/store.js');const restored=S.importJson(JSON.stringify({settings:{shop:'Restored'},customers:[],txns:[],ledger:[]}));assert.deepEqual(restored.balances,{});assert(restored.settings.operators.mobilis);
const css=readFileSync(new URL('../flexypro/style.css',import.meta.url),'utf8');for(const th of names)assert(css.includes('[data-theme='+th+']'));assert(css.includes('grid-template-areas'));assert(css.includes('@media(max-width:979px)'));
console.log('PASS: PWA 7 themes and persistence; desktop/mobile templates; keypad + amounts; selected theme; Arabic/French/English; official WhatsApp link and activation message/device code; saved customers; restored balances and operators; no network transactions.');
// Test DOM-facing actions with a mock FormData and no real network.
globalThis.FormData=class{constructor(f){this.values=f.fields}*[Symbol.iterator](){yield*Object.entries(this.values)}};
globalThis.alert=()=>{};globalThis.prompt=()=>null;
const read=()=>JSON.parse(prefs.get('flexypro.v1'));
const submit=(name,fields)=>{let f={dataset:{gform:name},fields,closest:()=>f};app.onsubmit({target:f,preventDefault(){}});};
const act=(action,key='')=>app.onclick({target:{closest:()=>({dataset:{gact:action,key}})}});
tab('gros');assert(app.innerHTML.includes('إدارة الجملة'));assert(app.innerHTML.includes('100'));
submit('sim_add',{label:'SIM A',op:'mobilis',port:'COM3',balance:'8000',low:'500',success:''});assert.equal(read().gros.sims.length,1);
submit('sim_add',{label:'SIM DUP',op:'mobilis',port:'COM3',balance:'8000',low:'500'});assert.equal(read().gros.sims.length,1);
const sim=read().gros.sims[0];submit('sim_measure',{id:sim.id,actual:'7950'});assert.equal(read().gros.sims[0].actual,795000);submit('sim_adjust',{id:sim.id,balance:'7950',reason:'actual verified'});assert.equal(read().gros.sims[0].expected,795000);
act('section','supplier');submit('supplier_add',{name:'Wholesale supplier',phone:'0600000000'});const v=read().gros.suppliers[0];assert(v);
act('section','sim');submit('credit_purchase',{id:sim.id,supplierId:v.id,creditAmount:'1000',cost:'800',note:'Invoice 001'});assert.equal(read().gros.sims[0].expected,895000);assert.equal(read().gros.supplierLedger[0].amount,80000);
act('section','stock');submit('product_add',{name:'IDOOM card',sku:'TEST123',kind:'IDOOM',min:'1',voucher:'on'});const p=read().gros.products[0];assert(p.voucher);
submit('lot_add',{productId:p.id,supplierId:v.id,qty:'2',cost:'450',codes:'CODE001\nCODE002'});assert.equal(read().gros.lots[0].remaining,2);
submit('sale',{productId:p.id,qty:'1',price:'500',customerId:'c1',credit:'on'});assert.equal(read().gros.lots[0].remaining,1);assert.equal(read().gros.sales[0].profit,5000);assert.equal(read().ledger[0].amount,500);
act('section','client');act('choose','c1');submit('margin',{id:'c1',pct:'8'});assert.equal(read().gros.margins.c1,8);
submit('client_pay',{id:'c1',amount:'200',note:'cash'});assert.equal(read().ledger[0].type,'pay');
act('section','service');submit('service',{kind:'FIBRE',reference:'EXTERNAL-01',amount:'1200',cost:'1000',customerId:'c1',credit:'on',note:'external confirmation'});assert.equal(read().gros.services[0].profit,20000);
act('section','report');assert(app.innerHTML.includes('gmetrics'));
act('section','audit');assert(app.innerHTML.includes('SIM'));
for(const lang of ['fr','en','ar']){tab('settings');elements.get('lang').onchange({target:{value:lang}});tab('gros');for(const s of ['sim','supplier','stock','client','service','report','audit']){act('section',s);assert(app.innerHTML.includes('gros'));assert(app.innerHTML.includes('gtitle'));}}
console.log('PASS: GROS UI form actions & persistence, SIM allocation and adjustment, supplier/credit purchase, FIFO voucher sale & debt, customer margin/payment, service record, reports, audit, three languages (mock DOM; no hardware).');
// Mock bridge: no real network, no physical transfer. Assert queue persists before any request.
let outbound=0,reply={ok:true,text:'Solde insuffisant',sim:false};
globalThis.fetch=async(url,opts)=>{
 if(url.endsWith('/status'))return {ok:true,json:async()=>({ports:['COM3'],version:'1.1'})};
 if(url.endsWith('/ussd')){outbound++;const tx=read().txns.find(x=>x.queueState==='inflight');assert(tx);assert.equal(JSON.parse(opts.body).port,'COM3');return {ok:true,json:async()=>reply};}
 throw Error('Unexpected URL');
};
tab('settings');elements.get('mode').onchange({target:{value:'modem'}});
tab('gros');act('section','sim');act('charge',sim.id);
await new Promise(r=>setTimeout(r,50));
press({k:'clear'});for(const d of '0612345678')press({k:d});press({amt:'500'});press({act:'modemsend'});
await new Promise(r=>setTimeout(r,30));
let tx=read().txns[0];assert.equal(outbound,1);assert.equal(tx.status,'pending');assert.equal(tx.queueState,'review');assert.equal(read().gros.sims[0].expected,895000);
for(const d of '0612345678')press({k:d});press({amt:'500'});press({act:'modemsend'});await new Promise(r=>setTimeout(r,20));assert.equal(outbound,1);
tab('log');globalThis.prompt=()=> 'verified no transfer on operator';press({cancel:tx.id});assert.equal(read().txns.find(x=>x.id===tx.id).status,'cancelled');
tab('gros');act('section','sim');submit('sim_edit',{id:sim.id,label:'SIM A',port:'COM3',low:'500',success:'Recharge réussie',enabled:'on'});act('charge',sim.id);
reply={ok:true,text:'Recharge réussie',sim:false};
press({k:'clear'});for(const d of '0612345679')press({k:d});press({amt:'500'});elements.get('custSel').onchange({target:{value:'c1'}});elements.get('chargeCredit').onchange({target:{checked:true}});press({act:'modemsend'});await new Promise(r=>setTimeout(r,50));
tx=read().txns[0];assert.equal(outbound,2);assert.equal(tx.status,'done');assert.equal(tx.creditSale,true);assert.equal(read().gros.sims[0].expected,845000);assert.equal(read().ledger[0].txId,tx.id);assert.equal(read().ledger[0].amount,500);
reply={ok:true,text:'Recharge réussie',sim:true};
press({k:'clear'});for(const d of '0612345680')press({k:d});press({amt:'500'});press({act:'modemsend'});await new Promise(r=>setTimeout(r,30));
tx=read().txns[0];assert.equal(outbound,3);assert.equal(tx.status,'pending');assert.equal(read().gros.sims[0].expected,845000);tab('log');press({done:tx.id});assert.equal(read().txns[0].status,'pending');
console.log('PASS: mocked modem queue is persisted before request; explicit COM port; unresolved duplicate blocked; denied network reply requires review; validated reply updates expected balance and credit ledger ONCE; simulation cannot be confirmed as actual transfer.');

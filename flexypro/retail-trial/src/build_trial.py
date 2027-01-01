from pathlib import Path
import re, json
src=Path(__file__).resolve().parents[2]
dst=Path(__file__).resolve().parents[1]/'ALOSTORA_GSM_FLEXY_PRO_Retail_Trial.html'
modules={}
names=['logic','gros-core','store','receipt','i18n','license','bridge','gros-ui','app']
for name in names:
    modules[name]=(src/(name+'.js')).read_text()
def change(name,a,b):
    assert a in modules[name], (name,a)
    modules[name]=modules[name].replace(a,b)
# The portable trial is isolated from the production origin, data, license, and hardware.
change('store',"'flexypro.v1'","'flexypro.retail.demo.v1'")
change('store',"sendMode: 'phone'", "sendMode: 'wallet'")
change('store',"sendModeAuto: true","sendModeAuto: false")
change('store',"shop: '',","shop: 'محل تجريبي — ALOSTORA',")
change('store',"app: 'AlostoraGSMFlexyPro'", "app: 'AlostoraGSMFlexyPro-Retail-Demo'")
change('store',"const obj = JSON.parse(text);","const obj = JSON.parse(text); if(obj.app !== 'AlostoraGSMFlexyPro-Retail-Demo') throw Error('Demo backups only');")
# Demo never needs a paid activation: merely show the real licensing workflow in the production app.
change('license',"'flexypro.lic'","'flexypro.retail.demo.lic'")
modules['bridge']="""export const BRIDGE_URL = ''; 
export async function bridgeStatus(){return {ok:false,ports:[],version:''};}
export async function bridgeSend(){return {ok:false,sim:true,text:'DEMO — no network operation'};}
"""
change('app',"const autoSendMode = () => (isMobileDevice() ? 'phone' : 'modem');","const autoSendMode = () => 'wallet'; state.settings.sendMode = 'wallet'; state.settings.sendModeAuto = false;")
change('app',"'reports', 'gros', 'settings'","'reports', 'settings'")
# Prevent mobile dialer and clipboard USSD in every mode; manual demo only.
change('app',"const mode = state.settings.sendMode;", "const mode = 'wallet';")
change('app',"const ussd = op && valid", "const ussd = false && op && valid")
change('app',"const w = window.open('customer.html', 'flexyCustomer', 'width=720,height=900');", "const w = window.open('', 'flexyRetailDemoCustomer', 'width=720,height=900'); if(w){w.document.open();w.document.write("+json.dumps((src/'customer.html').read_text().replace("flexy-display","flexy-retail-demo-display").replace("<body>","<body><div style='position:fixed;z-index:100;top:0;left:0;right:0;padding:9px;background:#91551b;color:white;text-align:center;font: bold 14px sans-serif'>DEMO — محاكاة فقط</div>"),ensure_ascii=False).replace('</','<\\/')+");w.document.close();}")
change('app',"'flexy-display'","'flexy-retail-demo-display'")
change('app',"if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});","// Offline standalone trial: no service worker.")
change('app',"$('#mode').onchange = (e) => {","$('#mode').disabled=true; $('#mode').onchange = (e) => {")
change('app',"$('#installApp').onclick = installApp;", "$('#installApp').disabled=true; $('#installApp').onclick = () => {}; $('#dlBridge').removeAttribute('href'); $('#dlBridge').textContent = 'DEMO — المودم غير متصل'; $('#dlBridge').setAttribute('aria-disabled','true'); $('#shareApp').disabled=true;")
# Avoid advising activation or requesting any PIN in demo; retain translation/theme/receipt/backup settings.
change('app',"const g = Lic.getStatus().state;", "const g = 'trial';")
change('app',"trialBar();", "/* trial display is explicit in persistent demo banner */")
change('app',"const ml = document.getElementById('manageLic'); if (ml) ml.onclick = () => { showAct = true; render(); };","const ml = document.getElementById('manageLic'); if (ml) {ml.disabled=true; ml.textContent='DEMO';} app.querySelectorAll('input[data-op],select[data-opport]').forEach(x=>x.disabled=true);")
# Mark receipts and export names so demo data cannot be confused with business records.
change('app',"shop: state.settings.shop,","shop: 'DEMO - ' + state.settings.shop,")
change('app',"'flexy-' + new Date()", "'DEMO-flexy-' + new Date()")
change('app',"'flexy-backup-' + new Date()", "'DEMO-flexy-backup-' + new Date()")
change('i18n',"'charge.done': '✅ تمّت'", "'charge.done': '✅ تسجيل تجريبي'")
change('i18n',"'charge.done': '✅ Effectuée'", "'charge.done': '✅ Simuler'")
change('i18n',"'charge.done': '✅ Done'", "'charge.done': '✅ Simulate'")
change('i18n',"'hint.wallet': 'سجّل العملية بعد الإرسال من حساب المحفظة.'","'hint.wallet': 'محاكاة فقط — لا تُرسل العملية إلى الشبكة.'")
change('i18n',"'hint.wallet': 'Enregistrez l’opération après envoi depuis le compte portefeuille.'","'hint.wallet': 'Simulation seulement : aucun envoi réel.'")
change('i18n',"'hint.wallet': 'Record the operation after sending from the wallet account.'","'hint.wallet': 'Simulation only: no funds are transferred.'")
change('i18n',"'rec.done': 'تمّت وسُجّلت'","'rec.done': 'سُجّلت محاكاة العملية'")
change('i18n',"'rec.done': 'Effectuée et enregistrée'","'rec.done': 'Simulation enregistrée'")
change('i18n',"'rec.done': 'Done and recorded'","'rec.done': 'Simulation recorded'")
# Local module bundling with independent lexical scopes and explicit exports.
parts=[]
for name in names:
    code=modules[name]
    def imp(m):
        spec=m.group(1).strip(); dep=m.group(2)
        if spec.startswith('* as '): return f"const {spec[5:]} = M[{json.dumps(dep)}];"
        assert spec.startswith('{')
        spec=re.sub(r'\s+as\s+',': ',spec)
        return f"const {spec} = M[{json.dumps(dep)}];"
    code=re.sub(r"^import\s+(.+?)\s+from\s+['\"]\./([^'\"]+)\.js['\"];\s*$",imp,code,flags=re.M)
    exports=[]
    def exp(m):
        exports.append(m.group(2)); return m.group(1)+' '+m.group(2)
    code=re.sub(r'^export\s+((?:async\s+)?function|const|let|class)\s+(\w+)',exp,code,flags=re.M)
    def named(m):
        exports.extend(x.strip() for x in m.group(1).split(',')); return ''
    code=re.sub(r'^export\s+\{([^}]+)\};',named,code,flags=re.M)
    assert not re.search(r'^\s*(?:import|export)\s',code,re.M), name
    parts.append('M['+json.dumps(name)+']=(()=>{\n'+code+'\nreturn {'+','.join(dict.fromkeys(exports))+'};\n})();')
js="'use strict'; const M = {};\n"+'\n'.join(parts)
html=(src/'index.html').read_text()
html=html.replace("flexypro.v1","flexypro.retail.demo.v1")
html=re.sub(r'<link[^>]+(?:rel="manifest"|rel="icon"|rel="apple-touch-icon")[^>]*>\s*','',html)
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+(src/'style.css').read_text()+'\n#demobanner{position:sticky;top:0;z-index:99;display:flex;align-items:center;justify-content:center;gap:10px;background:#a95d18;color:#fff;padding:9px 12px;text-align:center;font:700 13px/1.5 system-ui,sans-serif}#demobanner b{background:#fff;color:#723a0a;border-radius:4px;padding:2px 8px}.demoBadge{font-size:12px} #dlBridge[aria-disabled=true]{opacity:.6;cursor:default} </style>')
html=html.replace('<title>الأسطورة GSM Flexy Pro</title>','<title>ALOSTORA GSM FLEXY PRO — تجربة المحلات</title>')
html=html.replace('<body>','<body><div id="demobanner"><b>DEMO</b><span>نسخة التجزئة التجريبية — جميع العمليات محاكاة، لا إرسال رصيد حقيقي | بيانات مستقلة</span></div>')
html=html.replace('<script type="module" src="app.js"></script>','<script>\n'+js.replace('</script','<\\/script')+'\n</script>')
dst.write_text(html)
print(dst, dst.stat().st_size)

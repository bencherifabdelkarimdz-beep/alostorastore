// نافذة الأستاذ: يرفق نص الفرض أو الاختبار وحله المفصل وتنقيطه أسفل العلامة. تُحمَّل هذه الوحدة عند فتح النافذة فقط
// كل ملف PDF أو صورة يصير صفحات خفيفة قبل الرفع، فيفتحها هاتف التلميذ بسرعة ودون قارئ PDF
import { backend, TERMS, KINDS, esc, toast, arErr } from './core.js?v=publish14';
import { fieldName, parseBareme, clsCourse } from './marks.js';

const WIDTH = 1240, SMALL = 300e3, LIMIT = 900e3, MAXP = 20;
const blobOf = (c, t, q) => new Promise((r) => c.toBlob(r, t, q));
async function shrink(c) {
  let b = null;
  for (const q of [0.82, 0.68, 0.52, 0.38]) {
    b = await blobOf(c, 'image/webp', q);
    if (!b || b.type !== 'image/webp') b = await blobOf(c, 'image/jpeg', q); // Safari لا يكتب webp
    if (b && b.size <= SMALL) break;
  }
  if (!b || b.size > LIMIT) throw new Error('إحدى الصفحات كبيرة جدًا. صوّرها من جديد بدقة أقل.');
  return { bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return [c, x]; };
let pdfjs = null;
async function pdfPages(file, say, room) {
  if (!pdfjs) { pdfjs = await import('./vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href; }
  let d; try { d = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; } catch (e) { throw new Error(e && e.name === 'PasswordException' ? `الملف ${file.name} محمي بكلمة سر. ارفع نسخة دون كلمة سر.` : `تعذّرت قراءة الملف ${file.name}. تأكد أنه PDF سليم.`); }
  if (d.numPages > room) { d.destroy(); throw new Error(`الحد ${MAXP} صفحة لكل جزء.`); }
  const out = [];
  for (let i = 1; i <= d.numPages; i++) {
    say(`تجهيز الصفحة ${i} من ${d.numPages}`);
    const p = await d.getPage(i), v = p.getViewport({ scale: WIDTH / p.getViewport({ scale: 1 }).width }), [c, x] = canvas(v.width, v.height);
    await p.render({ canvasContext: x, viewport: v }).promise;
    out.push(await shrink(c)); p.cleanup(); c.width = 0;
  }
  d.destroy(); return out;
}
async function imagePage(file) {
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error(`تعذّرت قراءة الصورة ${file.name}. استعمل صورة JPG أو PNG.`); }
  const k = Math.min(1, WIDTH / b.width), [c, x] = canvas(b.width * k, b.height * k);
  x.drawImage(b, 0, 0, c.width, c.height); b.close(); return shrink(c);
}
export async function toPages(files, say) {
  const out = [];
  for (const f of files) {
    if (out.length >= MAXP) throw new Error(`الحد ${MAXP} صفحة لكل جزء.`);
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) out.push(...await pdfPages(f, say, MAXP - out.length)); else { say('تجهيز ' + f.name); out.push(await imagePage(f)); }
  }
  return out;
}

const partText = (p, k, u, pages, text) => { const n = (p && p[pages] || []).length; return n ? `مرفق الآن: ${n} ${n === 1 ? 'صفحة' : n === 2 ? 'صفحتان' : n < 11 ? 'صفحات' : 'صفحة'}` : p && (p[text] || p[u]) ? 'مرفق الآن من مواضيع المنصة' : ''; };
// o: { cls, classes, term, k, paper, topics, membersOf, done }
export function paperBox(o) {
  const { cls, term, k, paper: old } = o, name = fieldName(k), others = o.classes.filter((c) => c.cid !== cls.cid && c.level === cls.level);
  const topics = o.topics.filter((t) => t.level === cls.level && !t.hwOf && (t.statement || t.statementUrl));
  const d = document.createElement('dialog'); d.className = 'pickbox pbox';
  const part = (id, label, now) => `<label for="${id}">${label}</label><input type="file" id="${id}" accept="application/pdf,image/*" multiple>${now ? `<small class="help">${now}. اختر ملفًا جديدًا لتبديله.</small>` : ''}`;
  d.innerHTML = `<form><h3>${name}، ${TERMS[term]}، ${esc(cls.name)}</h3><div class="pscroll">
    <div class="qpick" role="group" aria-label="مصدر الموضوع"><button type="button" class="on" aria-pressed="true" data-src="file">ملف PDF أو صور</button><button type="button" aria-pressed="false" data-src="topic">موضوع من المنصة</button></div>
    <div data-p="file">${part('pst', 'نص الموضوع', partText(old, k, 'statementUrl', 'st', 'statement'))}${part('pso', 'الحل المفصل', partText(old, k, 'solutionUrl', 'so', 'solution'))}</div>
    <div data-p="topic" hidden><label for="ptp">الموضوع، ومعه حله المفصل</label><select id="ptp"><option value="">اختر موضوعًا</option>${topics.map((t) => `<option value="${esc(t.id)}">${esc(t.title)} (${KINDS[t.kind] || ''}${t.solution || t.solutionUrl ? '' : '، دون حل'})</option>`).join('')}</select></div>
    <label for="pbr">التنقيط، كل تمرين في سطر</label><textarea id="pbr" rows="4" maxlength="600" placeholder="التمرين الأول: 6&#10;التمرين الثاني: 6&#10;المسألة: 8">${esc((old && old.bareme) || '')}</textarea><p class="help" id="psum" role="status"></p>
    ${others.length ? `<fieldset><legend>أرفقه أيضًا لأقسام أخرى من المستوى نفسه</legend>${others.map((c) => `<label class="chk"><input type="checkbox" name="also" value="${esc(c.cid)}"><span>${esc(c.name)}</span></label>`).join('')}</fieldset>` : ''}
    <label class="chk"><input type="checkbox" id="ptell" checked><span>أرسل إشعارًا إلى تلاميذ القسم</span></label></div>
    <div class="err" role="alert" hidden></div><div class="pickgo"><button class="btn pri">أرفقه بالعلامة</button><button type="button" class="btn" data-x>إلغاء</button></div></form>`;
  document.body.append(d);
  const $ = (s) => d.querySelector(s), go = $('.pickgo .pri'); let src = 'file', busy = false;
  const sum = () => { const b = parseBareme($('#pbr').value), t = b.reduce((n, x) => n + (x[1] || 0), 0); $('#psum').textContent = b.length ? `المجموع: ${String(+t.toFixed(2)).replace('.', ',')} من 20${t === 20 ? ' ✓' : ''}` : ''; };
  $('#pbr').addEventListener('input', sum); sum();
  d.querySelectorAll('[data-src]').forEach((b) => b.addEventListener('click', () => { src = b.dataset.src; d.querySelectorAll('[data-src]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); d.querySelectorAll('[data-p]').forEach((x) => { x.hidden = x.dataset.p !== src; }); }));
  $('form').addEventListener('change', () => { $('.err').hidden = true; });
  $('[data-x]').addEventListener('click', () => d.close());
  d.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); }); d.addEventListener('close', () => d.remove());
  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const er = $('.err'), say = (t) => { go.textContent = t + '…'; }; er.hidden = true; busy = true; go.disabled = $('[data-x]').disabled = true;
    try {
      const patch = { bareme: $('#pbr').value.trim() };
      if (src === 'topic') {
        const t = topics.find((x) => x.id === $('#ptp').value); if (!t) throw new Error('اختر موضوعًا من القائمة.');
        Object.assign(patch, { st: [], so: [], statement: t.statement || '', solution: t.solution || '', statementUrl: t.statementUrl || '', solutionUrl: t.solutionUrl || '' });
      } else {
        const a = [...$('#pst').files], b = [...$('#pso').files];
        if (a.length) Object.assign(patch, { st: await toPages(a, say), statement: '', statementUrl: '' });
        if (b.length) Object.assign(patch, { so: await toPages(b, say), solution: '', solutionUrl: '' });
        if (!a.length && !b.length && !old) throw new Error('اختر ملف النص أو ملف الحل.');
      }
      const to = [cls, ...others.filter((c) => d.querySelector(`[name=also][value="${c.cid}"]`).checked)], tell = $('#ptell').checked;
      for (const c of to) {
        const prev = c === cls ? old : (await backend.listPapers(c)).find((p) => p.term === term && p.k === k);
        const has = (pg, tx, u) => (patch[pg] || (prev && prev[pg]) || []).length || (patch[tx] ?? (prev && prev[tx])) || (patch[u] ?? (prev && prev[u]));
        const what = [has('st', 'statement', 'statementUrl') ? 'نص' : '', has('so', 'solution', 'solutionUrl') ? 'حل' : ''].filter(Boolean).join(' و');
        say('جارٍ الحفظ في ' + c.name);
        const L = o.membersOf(c);
        await backend.savePaper(c, term, k, patch, prev, tell && what ? { uids: L.map((u) => u.uid), text: `📄 أرفق الأستاذ ${what} ${name} (${TERMS[term]})` } : null, L.filter((u) => !(u.courses || []).includes(clsCourse(c.cid))).map((u) => u.uid));
      }
      busy = false; d.close(); toast(to.length > 1 ? `أُرفق بعلامة ${to.length} أقسام` : 'أُرفق الموضوع أسفل العلامة', 'ok'); o.done();
    } catch (x) { er.textContent = arErr(x); er.hidden = false; busy = false; go.disabled = $('[data-x]').disabled = false; go.textContent = 'أرفقه بالعلامة'; }
  });
  d.showModal();
}

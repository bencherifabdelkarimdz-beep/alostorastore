// نافذتا «ملف حجز النقاط»: إدخال الأقسام منه، وملء ملف الفصل بالنقاط وتنزيله. الملف يُقرأ في جهاز الأستاذ، ولا يُحفظ منه رقم التعريف. تاريخ الميلاد يُحفظ في قائمة القسم التي لا يقرؤها إلا الأستاذ، لمطابقة من يسجل
import { backend, STREAMS, LEVELS, TERMS, esc, toast, arErr } from './core.js?v=publish18';
import { fieldName, markOf, testsMean } from './marks.js';
import { readBook, unpackLists, fillBook, nameKey } from './xlsx.js';

const OFF = { tq: 'التقييم المستمر', mf: 'معدل الفروض', ex: 'الاختبار' };
const find = (s, L) => L.find((c) => c.fid === s.id) || (s.group && L.find((c) => c.level === s.group.level && nameKey(c.name) === nameKey(s.group.name))) || null;
// كل سطر من الملف مع صاحبه في القائمة. الاسم المكرر يُؤخذ بترتيبه
const pair = (rows, names) => { const left = names.map((n, i) => [nameKey(n), i]); return rows.map((r) => { const k = nameKey(r.name), j = left.findIndex((x) => x[0] === k); return j < 0 ? -1 : left.splice(j, 1)[0][1]; }); };
function box(html, run) {
  const d = document.createElement('dialog'); d.className = 'pickbox pbox'; d.innerHTML = `<form>${html}<div class="err" role="alert" hidden></div><div class="pickgo"><button class="btn pri"></button><button type="button" class="btn" data-x>إلغاء</button></div></form>`;
  document.body.append(d); const go = d.querySelector('.pickgo .pri'), er = d.querySelector('.err'); let busy = false;
  d.querySelector('[data-x]').addEventListener('click', () => { if (!busy) d.close(); }); d.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); }); d.addEventListener('close', () => d.remove());
  d.querySelector('form').addEventListener('submit', async (e) => { e.preventDefault(); const t = go.textContent; busy = true; go.disabled = true; er.hidden = true; try { await run(d, go); busy = false; d.close(); } catch (x) { busy = false; er.textContent = arErr(x); er.hidden = false; go.disabled = false; go.textContent = t; } });
  d.showModal(); return { d, go };
}

export async function importBox(file, o) {
  const sheets = typeof file === 'string' ? await unpackLists(file) : (await readBook(await file.arrayBuffer())).sheets, S = sheets.filter((s) => s.rows.length);
  if (!S.length) throw new Error('الملف بلا تلاميذ.');
  const old = S.map((s) => find(s, o.classes)), sum = (s, k) => s.rows.filter((r) => r.m[k] !== undefined).length;
  const { d, go } = box(`<h3>${typeof file === 'string' ? 'قوائم أقسامك جاهزة' : 'أقسامك في الملف'}</h3><p class="help">تُؤخذ الأسماء وتواريخ الميلاد والنقاط، في قائمة لا يراها غيرك. لا يُحفظ رقم التعريف.</p><div class="pscroll">${S.map((s, i) => { const m = Object.keys(OFF).filter((k) => sum(s, k)); return `<fieldset class="qimp"><label class="chk"><input type="checkbox" data-i="${i}" checked><span>${s.rows.length} تلميذا${s.group ? `، ${LEVELS[s.group.level]}، ${STREAMS[s.group.stream]}` : ''}</span></label>
    <label for="im${i}">اسم القسم</label><input id="im${i}" maxlength="40" value="${esc(old[i] ? old[i].name : s.group ? s.group.name : s.id)}"${old[i] ? ' readonly' : ''}>
    <p class="help">${old[i] ? 'القسم موجود: تُحدَّث قائمته وتُضاف النقاط الناقصة، ولا يتغير ما وضعته في المنصة. ' : ''}${s.term && m.length ? `نقاط ${TERMS[s.term]}: ${m.map((k) => OFF[k]).join('، ')}.` : 'دون نقاط.'}</p></fieldset>`; }).join('')}</div>`, async () => {
    const on = S.map((s, i) => ({ s, old: old[i], name: d.querySelector('#im' + i).value.trim(), yes: d.querySelector(`[data-i="${i}"]`).checked })).filter((x) => x.yes);
    if (!on.length) throw new Error('أشّر قسما واحدا على الأقل.');
    if (on.some((x) => !x.name)) throw new Error('اكتب اسم كل قسم.');
    const names = [...o.classes.filter((c) => !on.some((x) => x.old === c)).map((c) => c.name), ...on.map((x) => x.name)]; if (new Set(names).size < names.length) throw new Error('اسم القسم مكرر. اكتب اسما مختلفا لكل قسم.');
    if (on.some((x) => !x.s.group && !x.old)) throw new Error('لم يُعرف مستوى أحد الأقسام من عنوان الورقة. أنشئه بيدك بالاسم نفسه ثم أعد إدخال الملف.');
    let first = '';
    for (const { s, old: c, name } of on) {
      go.textContent = 'جارٍ حفظ ' + name + '…';
      const R = (c && c.roster) || [], at = pair(s.rows, R.map((r) => r.n)), live = c ? o.rowsOf(c) : [], items = [];
      const roster = s.rows.map((r, i) => {
        const was = at[i] < 0 ? null : R[at[i]], row = was && live.find((x) => x.i === at[i]), m = s.term ? r.m : {};
        if (row && row.user) { const set = Object.fromEntries(Object.entries(m).filter(([k]) => markOf(row.user, s.term, k) === null)); if (Object.keys(set).length) items.push({ uid: row.user.uid, term: s.term, set, keys: [], text: '' }); return { ...was, d: r.d || was.d || '' }; }
        const mm = { ...(was && was.m) }; if (Object.keys(m).length) mm[s.term] = { ...m, ...mm[s.term] };
        return { n: r.name, u: '', d: r.d || (was && was.d) || '', m: mm };
      });
      // من لم يعد في الملف يبقى آخر القائمة إن كان له حساب أو نقاط
      R.forEach((r, i) => { if (!at.includes(i) && (r.u || Object.keys(r.m || {}).length)) roster.push(r); });
      const n = await backend.saveClass({ ...(c || { name, ...s.group }), name, fid: s.id, roster }, []);
      if (items.length) await backend.saveMarks(items);
      first = first || n.cid;
    }
    toast(on.length > 1 ? `أُدخلت ${on.length} أقسام بتلاميذها` : 'أُدخل القسم بتلاميذه', 'ok'); await o.done(first);
  });
  const paint = () => { const n = d.querySelectorAll('[data-i]:checked').length; go.textContent = n > 1 ? `أدخل الأقسام (${n})` : 'أدخل القسم'; }; d.addEventListener('change', paint); paint();
}

export async function exportBox(file, o) {
  const book = await readBook(await file.arrayBuffer()), edits = new Map();
  const T = book.sheets.filter((s) => s.rows.length).map((s) => {
    const c = find(s, o.classes); if (!c || !s.term) return `<fieldset class="qimp"><b>${esc(s.group ? s.group.name : s.id)}</b><p class="help">${c ? 'لم يُذكر الفصل في عنوان الورقة، فلم تُملأ.' : 'ليس في أقسامك بالمنصة، فتبقى ورقته كما هي.'}</p></fieldset>`;
    const L = o.rowsOf(c), at = pair(s.rows, L.map((r) => r.name)), E = [], keys = Object.keys(OFF).filter((k) => s.cols[k]), miss = [];
    const n = Object.fromEntries(keys.map((k) => [k, 0]));
    s.rows.forEach((r, i) => { const u = at[i] < 0 ? null : L[at[i]], no = []; for (const k of keys) { const v = !u ? null : k === 'mf' ? testsMean(u, s.term) : markOf(u, s.term, k); if (v !== null) { E.push({ r: r.r, k, v }); n[k]++; } else if (r.m[k] === undefined) no.push(OFF[k]); } if (no.length) miss.push([r.name, no]); });
    edits.set(s, E);
    return `<fieldset class="qimp"><b>${esc(c.name)}، ${TERMS[s.term]}</b><p>${keys.map((k) => `${OFF[k]} <bdi dir="ltr">${n[k]}/${s.rows.length}</bdi>`).join('، ')}</p>${miss.length ? `<details><summary>${miss.length} تنقصهم نقاط</summary><ul>${miss.map(([a, b]) => `<li>${esc(a)}: ${b.join('، ')}</li>`).join('')}</ul></details>` : '<p class="help">القائمة كاملة ✓</p>'}</fieldset>`;
  });
  const all = [...edits.values()].reduce((a, e) => a + e.length, 0);
  const { go } = box(`<h3>الملف الرسمي بنقاط المنصة</h3><p class="help">«${OFF.mf}» يُحسب من ${fieldName('f1')} و${fieldName('f2')}. الخانة التي لا نقطة لها في المنصة تبقى كما هي في الملف، ولا يتغير فيه غير النقاط.</p><div class="pscroll">${T.join('')}</div>`, async () => {
    const a = document.createElement('a'), url = URL.createObjectURL(fillBook(book, edits)); a.href = url; a.download = file.name.replace(/\.xlsx$/i, '') + ' - مملوء.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
    toast('نُزّل الملف. راجعه ثم ارفعه إلى موقع الوزارة.', 'ok');
  });
  go.textContent = 'نزّل الملف مملوءا'; go.disabled = !all;
}

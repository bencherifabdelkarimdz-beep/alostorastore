// لوحة المشرف: تسجيل غيابات الحصص، ومتابعة الإنذارات، والشطب والإعادة. الشطب لا يتم إلا بضغطة من الأستاذ
import { backend, STREAMS, LEVELS, esc, toast, arErr, fmtDate } from './core.js?v=publish19';
import { discOf, isOut, showDay, absWarn, outText, WHY, RULE, MAX_HW, MAX_ABS } from './disc.js';

const Q = { day: '', s: '', g: 'all', open: new Set() };
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const byName = (a, b) => a.name.localeCompare(b.name, 'ar');

// X: { users, pickBox, again, reload } من admin.js
export function paneDisc(pane, X) {
  const U = X.users.filter((u) => u.status === 'approved').sort(byName), out = X.users.filter(isOut).sort(byName);
  const R = U.map((u) => ({ u, D: discOf(u) })).filter((r) => r.D.hw.length || r.D.abs.length);
  const due = R.filter((r) => r.D.due), rest = R.filter((r) => !r.D.due).sort((a, b) => (b.D.hw.length + b.D.un) - (a.D.hw.length + a.D.un) || byName(a.u, b.u));
  // مجموعات الاختيار: أقسام الثانوية، ثم المستوى مع الشعبة
  const gs = new Map(); for (const u of U) { if (u.cls) gs.set('c:' + u.cls, 'قسم ' + (u.clsName || '')); gs.set('s:' + u.level + ':' + u.stream, `${LEVELS[u.level] || ''}، ${STREAMS[u.stream] || ''}`); }
  if (Q.g !== 'all' && !gs.has(Q.g)) Q.g = 'all';
  const inG = (u) => Q.g === 'all' || Q.g === 'c:' + u.cls || Q.g === 's:' + u.level + ':' + u.stream;
  Q.day = Q.day || today();
  const row = ({ u, D }) => `<details class="item hwg dsc" data-uid="${u.uid}" ${Q.open.has(u.uid) ? 'open' : ''}><summary><b>${esc(u.name)}</b><small>${LEVELS[u.level] || ''}، ${STREAMS[u.stream] || ''}${u.clsName ? '، قسم ' + esc(u.clsName) : ''}</small>
     <span class="hwc"><span class="st ${D.hw.length >= MAX_HW ? 'blocked' : D.hw.length ? 'pending' : 'approved'}">واجبات لم يسلّمها: ${D.hw.length} من ${MAX_HW}</span><span class="st ${D.un > MAX_ABS ? 'blocked' : D.un ? 'pending' : 'approved'}">غيابات غير مبررة: ${D.un}، والمسموح ${MAX_ABS}</span></span></summary>
     ${D.hw.map((x) => `<div class="hwr"><b>واجب لم يسلّمه</b>${esc(x.t)} <small class="meta">أُنذر ${fmtDate(x.at)}</small> <button class="btn sm" data-d="rm" data-k="hw.${x.id}">ألغِ الإنذار</button></div>`).join('')}
     ${D.abs.map((x) => `<div class="hwr"><b>غياب <bdi>${showDay(x.d)}</bdi></b>${x.s ? esc(x.s) + ' ' : ''}<span class="st ${x.j ? 'approved' : 'pending'}">${x.j ? 'مبرر' : 'غير مبرر'}</span> <button class="btn sm ${x.j ? '' : 'grn'}" data-d="${x.j ? 'unj' : 'just'}" data-k="${x.id}">${x.j ? 'ألغِ التبرير' : 'غيابه مبرر'}</button> <button class="btn sm" data-d="rm" data-k="abs.${x.id}">احذف الغياب</button></div>`).join('')}
     <div class="hwdo"><button class="btn sm red" data-d="out">اشطبه من المنصة</button></div></details>`;
  pane.innerHTML = `<p class="help" style="margin-top:0">${RULE} الإنذار يصل إلى التلميذ فورًا ويظهر له عند فتح المنصة، أما الشطب فلا يتم إلا بضغطة منك.</p>
   <section class="panel absf"><h3>سجّل غيابات حصة</h3>
    <div class="row2"><div><label for="ad">تاريخ الحصة</label><input type="date" id="ad" max="${today()}" value="${Q.day}"></div><div><label for="as">اسم الحصة (اختياري)</label><input id="as" maxlength="40" value="${esc(Q.s)}" placeholder="مثال: حصة المساء"></div></div>
    <label for="ag">التلاميذ</label><select id="ag"><option value="all">كل المقبولين (${U.length})</option>${[...gs].map(([k, v]) => `<option value="${k}" ${Q.g === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
    <button class="btn pri" data-d="abs">اختر الغائبين</button></section>
   ${due.length ? `<h3 class="disch red">بلغوا حد الشطب (${due.length})</h3><div class="list">${due.map(row).join('')}</div>` : ''}
   <h3 class="disch">عليهم إنذارات أو غيابات (${rest.length})</h3><div class="list">${rest.map(row).join('') || '<div class="empty">لا إنذارات. إنذار من لم يسلّم واجبًا يُرسل من تبويب «الواجبات المنزلية».</div>'}</div>
   ${out.length ? `<h3 class="disch">المشطوبون (${out.length})</h3><div class="list">${out.map((u) => `<div class="item" data-uid="${u.uid}"><div class="grow"><b>${esc(u.name)}</b><small>${WHY[u.disc.out.why] || 'قرار الأستاذ'}، ${fmtDate(u.disc.out.at)}</small></div><button class="btn sm grn" data-d="back">أعده إلى المنصة</button></div>`).join('')}</div>` : ''}`;
  pane.querySelectorAll('.dsc').forEach((d) => d.addEventListener('toggle', () => (d.open ? Q.open.add(d.dataset.uid) : Q.open.delete(d.dataset.uid))));
  const day = pane.querySelector('#ad'), ses = pane.querySelector('#as'), grp = pane.querySelector('#ag');
  day.addEventListener('change', () => { Q.day = day.value; }); ses.addEventListener('input', () => { Q.s = ses.value; }); grp.addEventListener('change', () => { Q.g = grp.value; });

  const save = (b, items, msg) => { b.disabled = true; return backend.setDisc(items).then(X.reload).then(() => { toast(msg, 'ok'); X.again(); }).catch((e) => { toast(arErr(e), 'err'); b.disabled = false; }); };
  const on = (k, fn) => pane.querySelectorAll(`[data-d=${k}]`).forEach((b) => b.addEventListener('click', () => { const h = b.closest('[data-uid]'); fn(b, h && X.users.find((u) => u.uid === h.dataset.uid)); }));
  on('abs', () => {
    const d = Q.day, s = Q.s.trim();
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today()) { day.focus(); return toast('اختر تاريخ الحصة، ولا يكون بعد اليوم', 'err'); }
    const had = (u) => Object.values((u.disc || {}).abs || {}).some((x) => x.d === d && (x.s || '') === s), P = U.filter((u) => inG(u) && !had(u)), n = U.filter((u) => inG(u) && had(u)).length;
    X.pickBox({
      title: 'الغائبون يوم ' + showDay(d) + (s ? '، ' + s : ''), search: true, none: 'لا تلاميذ هنا لتسجيل غيابهم.',
      help: 'أشّر الغائبين فقط. يُسجل الغياب غير مبرر ويصل الإنذار فورًا، ومن يأتيك بمبرر تضغط أمام غيابه «غيابه مبرر».' + (n ? ` سُجل من قبل في هذه الحصة: ${n}.` : ''),
      rows: P.map((u) => { const k = discOf(u).un; return { id: u.uid, name: u.name, sub: [STREAMS[u.stream] || '', k ? 'غياباته غير المبررة: ' + k : ''].filter(Boolean).join('، '), on: false }; }),
      label: (ids) => (ids.length ? `سجّل غياب ${ids.length} وأنذرهم` : 'لم تؤشّر أحدًا'),
      async ok(ids) {
        if (!ids.length) throw new Error('أشّر الغائبين، أو أغلق النافذة إن حضر الجميع.');
        await backend.setDisc(P.filter((u) => ids.includes(u.uid)).map((u) => ({ uid: u.uid, set: { ['disc.abs.' + rid()]: { d, s, j: false, at: Date.now() } }, text: absWarn(discOf(u).un + 1, d) })));
        return `سُجل غياب ${ids.length} من التلاميذ، ووصلهم الإنذار`;
      }
    });
  });
  const abs = (u, id) => discOf(u).abs.find((x) => x.id === id);
  on('just', (b, u) => save(b, [{ uid: u.uid, set: { [`disc.abs.${b.dataset.k}.j`]: true }, kind: 'note', text: `✅ قبل الأستاذ تبرير غيابك يوم ${showDay(abs(u, b.dataset.k).d)}، فلا يُحسب عليك.` }], 'حُسب الغياب مبررًا، ووصله إشعار'));
  on('unj', (b, u) => save(b, [{ uid: u.uid, set: { [`disc.abs.${b.dataset.k}.j`]: false }, text: absWarn(discOf(u).un + 1, abs(u, b.dataset.k).d) }], 'أُلغي التبرير، ووصله إنذار'));
  on('rm', (b, u) => { const hw = b.dataset.k.startsWith('hw.'); save(b, [{ uid: u.uid, set: { ['disc.' + b.dataset.k]: null }, kind: 'note', text: hw ? '✅ ألغى الأستاذ إنذارك عن الواجب الذي لم تسلّمه.' : '✅ حذف الأستاذ غيابًا كان مسجلًا عليك.' }], hw ? 'أُلغي الإنذار' : 'حُذف الغياب'); });
  on('out', (b, u) => {
    const D = discOf(u), why = D.due || 'own';
    if (!confirm(`شطب ${u.name} من المنصة؟\n\nالسبب: ${WHY[why] || 'قرارك، فهو لم يبلغ حد الشطب بعد'}.\nلا يفتح بعدها أي موضوع ولا ميزة، ويصله إشعار. تستطيع إعادته متى شئت.${u.cls ? `\n\nوهو في قسمك ${u.clsName || ''}: لا تظهر علاماته في كشف القسم حتى تعيده.` : ''}`)) return;
    save(b, [{ uid: u.uid, set: { status: 'blocked', 'disc.out': { at: Date.now(), why } }, text: outText(why) }], 'شُطب ' + u.name + ' من المنصة');
  });
  on('back', (b, u) => { if (confirm(`إعادة ${u.name} إلى المنصة؟ يعود كل ما كان مفتوحًا له، ويبدأ عد الواجبات والغيابات من الصفر.`)) save(b, [{ uid: u.uid, set: { status: 'approved', 'disc.out': null, 'disc.clr': Date.now() }, kind: 'note', text: '✅ أعادك الأستاذ إلى منصة الأسطورة. التزم بالواجبات والحصص.' }], 'عاد ' + u.name + ' إلى المنصة'); });
}

// لوحة المشرف: أقسام الأستاذ بالثانوية، ووضع العلامات. العلامة والإشعار يُكتبان معا في عملية واحدة
import { backend, STREAMS, LEVELS, TERMS, streamsForLevel, esc, toast, arErr } from './core.js?v=publish10';
import { termAt, TERM_KEYS } from './curriculum.js';
import { FIELDS, PAPERS, fieldName, markOf, showMark, parseMark, markText, CLS, joinReqs, joinHash } from './marks.js';

const Q = { list: null, cid: '', term: termAt(Date.now()), k: 'w1', draft: {}, form: false, papers: {} };
const key = (uid, term = Q.term, k = Q.k) => [uid, term, k].join('|');
const byName = (a, b) => a.name.localeCompare(b.name, 'ar');
window.addEventListener('beforeunload', (e) => { if (Object.keys(Q.draft).length) e.preventDefault(); });

// X: { users, reqs, reload, again, pickBox } من admin.js
export function paneQism(pane, X) {
  if (!Q.list) {
    pane.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
    backend.listClasses().then((l) => { Q.list = l; if (pane.isConnected) paneQism(pane, X); }).catch((e) => { pane.innerHTML = `<div class="empty">${esc(arErr(e))}</div>`; });
    return;
  }
  // إعادة الرسم وحدها لا تفقد ما يكتبه الأستاذ ولا مكانه
  const again2 = () => { const a = document.activeElement, i = a && pane.contains(a) && a.id, y = scrollY; paneQism(pane, X); const n = i && pane.querySelector('#' + i); if (n) n.focus({ preventScroll: true }); scrollTo(0, y); };
  const again = () => paneQism(pane, X), L = Q.list, c = L.find((x) => x.cid === Q.cid) || L[0];
  Q.cid = c ? c.cid : '';
  const members = (x) => X.users.filter((u) => u.cls === x.cid && u.status === 'approved').sort(byName);
  const M = c ? members(c) : [], reqs = joinReqs(X.reqs);
  const drafts = (x) => { const ids = new Set(members(x).map((u) => u.uid)); return Object.keys(Q.draft).filter((d) => ids.has(d.split('|')[0])); };
  const val = (u, term, k) => { const d = Q.draft[key(u.uid, term, k)]; return d === undefined ? showMark(markOf(u, term, k)) : d; };
  const chip = (on, a, v, t) => `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-q="${a}" data-v="${v}">${t}</button>`;
  pane.innerHTML = `<p class="help" style="margin-top:0">هذه الخانة لتلاميذ أقسامك بالثانوية فقط. من ليس في قسم من أقسامك لا يرى أي شيء منها، وكل تلميذ يرى علاماته وحده.</p>
   ${reqs.length ? `<div class="list qreq">${reqs.map((r) => { const k = L.find((x) => CLS + x.cid === r.type); return `<div class="item"><div class="grow"><b>${esc(r.name)}</b><small>${k ? 'يطلب الانضمام إلى قسم ' + esc(k.name) : 'يطلب الانضمام إلى قسم محذوف'} · <span dir="ltr">${esc(r.email || '')}</span></small></div>${k ? `<button class="btn sm grn" data-q="yes" data-v="${r.id}">✓ هو من قسمي</button>` : ''}<button class="btn sm red" data-q="no" data-v="${r.id}">رفض</button></div>`; }).join('')}</div>` : ''}
   <div class="qcls" role="group" aria-label="الأقسام">${L.map((x) => chip(x === c, 'cls', x.cid, `${esc(x.name)} <small>${members(x).length}</small>${drafts(x).length ? ' •' : ''}`)).join('')}<button type="button" class="add" data-q="form">+ قسم جديد</button></div>
   ${Q.form || !L.length ? `<form class="panel qform"><h3>قسم جديد</h3><label for="qn">اسم القسم كما تسميه في الثانوية</label><input id="qn" name="name" maxlength="40" required placeholder="مثال: 3 ع ت 1">
     <div class="row2"><div><label for="ql">المستوى</label><select id="ql" name="level">${['3as', '2as', '1as'].map((l) => `<option value="${l}">${LEVELS[l]}</option>`).join('')}</select></div><div><label for="qs">الشعبة</label><select id="qs" name="stream"></select></div></div><button class="btn pri">أنشئ القسم</button></form>` : ''}
   ${c ? `<div class="qhead"><h3>${esc(c.name)} <small>${LEVELS[c.level] || ''}، ${STREAMS[c.stream] || ''}</small></h3><div class="bar"><button class="btn sm grn" data-q="add">اختر تلاميذ القسم</button><button class="btn sm" data-q="link">انسخ رابط القسم</button><button class="btn sm" data-q="ren">غيّر الاسم</button><button class="btn sm red" data-q="del">احذف القسم</button></div></div>
   ${M.length ? `<div class="qpick" role="group" aria-label="الفصل">${TERM_KEYS.map((t) => chip(t === Q.term, 'term', t, TERMS[t])).join('')}</div>
   <div class="qpick" role="group" aria-label="نوع العلامة">${FIELDS.map(([k, , s]) => { const n = M.filter((u) => markOf(u, Q.term, k) !== null).length; return chip(k === Q.k, 'k', k, `${s} <small>${n}/${M.length}</small>`); }).join('')}</div>
   <form class="qmarks" novalidate><h4>${fieldName(Q.k)}، ${TERMS[Q.term]}</h4><p class="help">اكتب العلامة من 20 واضغط Enter للانتقال إلى التالي. اترك الخانة فارغة لمن لا علامة له.</p>
     ${M.map((u, i) => `<div class="qrow"><label for="q${i}">${i + 1}. ${esc(u.name)}</label><input id="q${i}" data-u="${u.uid}" inputmode="decimal" autocomplete="off" enterkeyhint="${i < M.length - 1 ? 'next' : 'done'}" dir="ltr" maxlength="5" value="${esc(val(u, Q.term, Q.k))}"><span dir="ltr">/20</span></div>`).join('')}
     <div class="qsave"><button class="btn pri" disabled></button></div></form>
   ${PAPERS.includes(Q.k) ? '<section class="qpaper" aria-live="polite"></section>' : ''}
   <details class="qall"><summary>كشف علامات القسم، ${TERMS[Q.term]}</summary><div class="qscroll"><table><thead><tr><th scope="col">التلميذ</th>${FIELDS.map((f) => `<th scope="col">${f[2]}</th>`).join('')}</tr></thead><tbody>${M.map((u) => `<tr><th scope="row">${esc(u.name)}</th>${FIELDS.map(([k]) => `<td>${showMark(markOf(u, Q.term, k)) || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`
    : `<div class="empty">لا تلاميذ في هذا القسم بعد. اضغط «اختر تلاميذ القسم» وأشّر أسماءهم، أو أرسل إليهم رابط القسم ثم أكّد طلباتهم هنا.</div>`}` : ''}`;

  const on = (q, fn) => pane.querySelectorAll(`[data-q=${q}]`).forEach((b) => b.addEventListener('click', () => fn(b.dataset.v, b)));
  const tryDo = async (b, fn) => { b.disabled = true; try { await fn(); } catch (e) { toast(arErr(e), 'err'); b.disabled = false; } };
  on('cls', (v) => { Q.cid = v; Q.form = false; again(); }); on('term', (v) => { Q.term = v; again(); }); on('k', (v) => { Q.k = v; again(); });
  on('form', () => { Q.form = !Q.form; again(); const n = pane.querySelector('#qn'); if (n) n.focus(); });
  const clash = (name, but) => L.some((x) => x !== but && x.name === name);
  const f = pane.querySelector('.qform');
  if (f) {
    const el = f.elements, fill = () => { el.stream.innerHTML = streamsForLevel(el.level.value).map((s) => `<option value="${s}">${STREAMS[s]}</option>`).join(''); };
    el.level.addEventListener('change', fill); fill();
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const name = el.namedItem('name').value.trim();
      if (!name) return; if (clash(name)) return toast('لديك قسم بهذا الاسم', 'err');
      tryDo(f.querySelector('button'), async () => { const x = await backend.saveClass({ name, level: el.level.value, stream: el.stream.value }, []); Q.list = null; Q.cid = x.cid; Q.form = false; toast('أُنشئ القسم. اختر تلاميذه الآن.', 'ok'); again(); });
    });
  }
  const join = (u, x) => backend.setClass(u, x, `أضافك الأستاذ إلى قسمه ${x.name} ✅ تجد علاماتك في «علاماتي».`);
  const closeReqs = async (uid) => { for (const r of joinReqs(X.reqs).filter((x) => x.uid === uid)) await backend.setRequestStatus(r.id, 'done'); };
  on('yes', (id, b) => tryDo(b, async () => {
    const r = reqs.find((x) => x.id === id), x = L.find((y) => CLS + y.cid === r.type), u = X.users.find((y) => y.uid === r.uid);
    if (!u) throw new Error('هذا الحساب لم يعد موجودًا');
    await join(u, x); await closeReqs(u.uid); Q.cid = x.cid; await X.reload(); toast(`أُضيف ${u.name} إلى ${x.name}`, 'ok'); X.again();
  }));
  on('no', (id, b) => tryDo(b, async () => { await backend.setRequestStatus(id, 'done'); await X.reload(); X.again(); }));
  if (!c) return;
  on('link', async () => {
    const url = new URL('./' + joinHash(c), location.href).href;
    try { await navigator.clipboard.writeText(url); toast('نُسخ الرابط. أرسله إلى تلاميذ القسم، ثم أكّد طلباتهم هنا.', 'ok'); } catch (e) { prompt('انسخ رابط القسم:', url); }
  });
  on('ren', (v, b) => { const name = (prompt('الاسم الجديد للقسم:', c.name) || '').trim().slice(0, 40); if (!name || name === c.name) return; if (clash(name, c)) return toast('لديك قسم بهذا الاسم', 'err');
    tryDo(b, async () => { await backend.saveClass({ ...c, name }, X.users.filter((u) => u.cls === c.cid).map((u) => u.uid)); Q.list = null; await X.reload(); X.again(); }); });
  on('del', (v, b) => { if (!confirm(`حذف القسم ${c.name}؟ يخرج منه ${M.length} من التلاميذ ولا يرون علاماتهم بعد ذلك. حساباتهم في المنصة تبقى كما هي.`)) return;
    tryDo(b, async () => { await backend.deleteClass(c, X.users.filter((u) => u.cls === c.cid).map((u) => u.uid)); Q.list = null; Q.cid = ''; Q.draft = {}; await X.reload(); toast('حُذف القسم'); X.again(); }); });
  on('add', () => {
    // تلاميذ المستوى نفسه: شعبة القسم أولا، ومن هو في قسم آخر يظهر اسم قسمه
    const pool = X.users.filter((u) => u.status === 'approved' && (u.level === c.level || u.cls === c.cid)), was = (u) => u.cls === c.cid;
    const grp = (u) => (u.stream === c.stream ? STREAMS[c.stream] : 'شعب أخرى من المستوى نفسه');
    const diff = (ids) => [pool.filter((u) => !was(u) && ids.includes(u.uid)), pool.filter((u) => was(u) && !ids.includes(u.uid))];
    X.pickBox({
      title: 'تلاميذ القسم ' + c.name, none: 'لا تلميذ مقبولًا في هذا المستوى بعد.', search: true,
      help: 'أشّر تلاميذك في الثانوية فقط. من تختاره تظهر له خانة «علاماتي» ويصله إشعار، ومن تزيله تختفي عنه.',
      rows: [...pool].sort((a, b) => (b.stream === c.stream) - (a.stream === c.stream) || byName(a, b)).map((u) => ({ id: u.uid, name: u.name, sub: [u.email, u.cls && !was(u) ? 'في قسم ' + (u.clsName || '') : ''].filter(Boolean).join(' · '), on: was(u), group: grp(u) })),
      label: (ids) => { const [a, b] = diff(ids); return a.length || b.length ? 'احفظ: ' + [a.length ? 'إضافة ' + a.length : '', b.length ? 'إزالة ' + b.length : ''].filter(Boolean).join('، ') : 'لا تغيير'; },
      async ok(ids) {
        const [a, b] = diff(ids);
        for (const u of a) { await join(u, c); await closeReqs(u.uid); }
        for (const u of b) await backend.setClass(u, null);
        return a.length || b.length ? 'حُفظت قائمة القسم' : 'لم يتغير شيء';
      }
    });
  });

  // نص الفرض وحله وتنقيطه، أسفل العلامات
  const pb = pane.querySelector('.qpaper');
  if (pb) {
    const L2 = Q.papers[c.cid], p = (L2 || []).find((x) => x.term === Q.term && x.k === Q.k), reload = () => { Q.papers = {}; if (pane.isConnected) again(); };
    if (!L2) backend.listPapers(c).then((l) => { Q.papers[c.cid] = l; if (pb.isConnected) again2(); }).catch((e) => { pb.textContent = arErr(e); });
    const has = p && [(p.st || []).length || p.statement || p.statementUrl ? 'النص' : '', (p.so || []).length || p.solution || p.solutionUrl ? 'الحل المفصل' : '', p.bareme ? 'التنقيط' : ''].filter(Boolean);
    pb.innerHTML = `<h4>نص ${fieldName(Q.k)} وحله المفصل وتنقيطه</h4>${!L2 ? '<p class="help">جارٍ التحميل…</p>' : `<p class="help">${p ? 'يراه تلاميذ القسم أسفل العلامة: ' + has.join('، ') + '.' : 'أرفقه ليجده كل تلميذ من القسم أسفل علامته.'}</p><div class="bar"><button class="btn sm grn" data-q="pap">${p ? 'عدّله' : 'أرفق النص والحل'}</button>${p ? '<button class="btn sm red" data-q="pdel">احذفه</button>' : ''}</div>`}`;
    on('pap', (v, b) => tryDo(b, async () => { const { paperBox } = await import('./papers.js'); b.disabled = false; paperBox({ cls: c, classes: L, term: Q.term, k: Q.k, paper: p, topics: X.topics, membersOf: members, done: reload }); }));
    on('pdel', (v, b) => { if (confirm('حذف النص والحل من عند تلاميذ القسم؟ العلامات تبقى.')) tryDo(b, async () => { await backend.deletePaper(p); reload(); }); });
  }

  const mf = pane.querySelector('.qmarks'); if (!mf) return;
  const ins = [...mf.querySelectorAll('input')], save = mf.querySelector('.qsave button');
  const paint = () => { const n = drafts(c).length; save.disabled = !n; save.textContent = n ? `احفظ (${n}) وأعلم التلاميذ` : 'لا علامات جديدة للحفظ'; };
  const check = (i) => i.setAttribute('aria-invalid', Number.isNaN(parseMark(i.value)));
  ins.forEach((i, n) => {
    check(i);
    i.addEventListener('focus', () => i.select());
    i.addEventListener('input', () => { const u = M.find((x) => x.uid === i.dataset.u), v = parseMark(i.value); if (v === markOf(u, Q.term, Q.k)) delete Q.draft[key(u.uid)]; else Q.draft[key(u.uid)] = i.value; check(i); paint(); });
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); (ins[n + 1] || save).focus(); } if (e.key === 'ArrowUp' && n) { e.preventDefault(); ins[n - 1].focus(); } });
  });
  paint();
  mf.addEventListener('submit', (e) => {
    e.preventDefault();
    const D = drafts(c).map((d) => { const [uid, term, k] = d.split('|'); return { d, uid, term, k, v: parseMark(Q.draft[d]) }; }), bad = D.find((x) => Number.isNaN(x.v));
    if (bad) { Q.term = bad.term; Q.k = bad.k; again(); const i = pane.querySelector(`input[data-u="${bad.uid}"]`); i.focus(); return toast('علامة غير صالحة. اكتب عددًا من 0 إلى 20.', 'err'); }
    const jobs = new Map();
    for (const x of D) { const id = x.uid + x.term; if (!jobs.has(id)) jobs.set(id, { uid: x.uid, term: x.term, set: {}, added: [], changed: [] }); const j = jobs.get(id), old = markOf(M.find((u) => u.uid === x.uid), x.term, x.k); j.set[x.k] = x.v; if (x.v !== null) (old === null ? j.added : j.changed).push(x.k); }
    const items = [...jobs.values()].map(({ added, changed, ...j }) => ({ ...j, keys: [...added, ...changed], text: added.length || changed.length ? markText(TERMS[j.term], added, changed) : '' }));
    tryDo(save, async () => {
      save.textContent = 'جارٍ الحفظ…';
      try { await backend.saveMarks(items); } catch (er) { paint(); throw er; }
      D.forEach((x) => delete Q.draft[x.d]);
      const n = new Set(items.filter((i) => i.text).map((i) => i.uid)).size;
      await X.reload(); toast(n ? `حُفظت العلامات، ووصل الإشعار إلى ${n} من تلاميذك` : 'حُفظ التغيير', 'ok'); X.again();
    });
  });
}

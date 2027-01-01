// لوحة المشرف: أقسام الأستاذ بالثانوية، ووضع العلامات. العلامة والإشعار يُكتبان معا في عملية واحدة
import { backend, STREAMS, LEVELS, TERMS, streamsForLevel, esc, toast, arErr } from './core.js?v=publish19';
import { termAt, TERM_KEYS } from './curriculum.js';
import { matchName } from './xlsx.js';
import { sameDevice } from './device.js';
import { FIELDS, PAPERS, fieldName, markOf, showMark, parseMark, markText, CLS, joinReqs, joinHash, showDob } from './marks.js';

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
  // صفوف القسم: القائمة الرسمية بترتيبها، ثم من انضم وليس فيها. من لم يسجل بعد تُحفظ علاماته في القائمة حتى يسجل
  const rowsOf = (x) => {
    const U = members(x), R = x.roster || [], used = new Set(), out = R.map((r, i) => { const u = r.u && U.find((y) => y.uid === r.u); if (u) used.add(u.uid); return u ? { uid: u.uid, name: r.n, i, d: r.d || '', ok: r.ok, user: u, marks: u.marks } : { uid: `${x.cid}#${i}`, name: r.n, i, d: r.d || '', user: null, marks: r.m || {} }; });
    return [...out, ...U.filter((u) => !used.has(u.uid)).map((u) => ({ uid: u.uid, name: u.name, i: -1, user: u, marks: u.marks }))];
  };
  const M = c ? rowsOf(c) : [], reqs = joinReqs(X.reqs), keep = async (x) => { const n = await backend.saveClass(x, []); Q.list = (Q.list || L).map((y) => (y.cid === n.cid ? n : y)); return n; };
  // ربط حساب باسمه في القائمة: علاماته المحفوظة فيها تنتقل إليه ويصله إشعارها
  const link = async (x, pairs) => {
    if (!pairs.length) return x;
    const roster = x.roster.map((y) => ({ ...y })), items = [];
    for (const [u, i] of pairs) {
      const m = roster[i].m || {};
      for (const t of Object.keys(m)) { const ks = Object.keys(m[t]).filter((k) => markOf(u, t, k) === null); if (ks.length) items.push({ uid: u.uid, term: t, set: Object.fromEntries(ks.map((k) => [k, m[t][k]])), keys: ks, text: markText(TERMS[t], ks, []) }); }
      roster[i] = { n: roster[i].n, d: roster[i].d || '', u: u.uid, ok: !!u.dob && u.dob === roster[i].d, m: {} };
      const from = `${x.cid}#${i}|`; for (const d of Object.keys(Q.draft)) if (d.startsWith(from)) { Q.draft[u.uid + '|' + d.slice(from.length)] = Q.draft[d]; delete Q.draft[d]; }
    }
    await backend.saveMarks(items); const n = await keep({ ...x, roster });
    for (const [u] of pairs) if (u.dob || (u.dev && !u.sdev)) await backend.settle(u);
    return n;
  };
  const free = (x) => rowsOf(x).filter((r) => r.i >= 0 && !r.user);
  // التاريخ مع الاسم مطابقة كاملة full، ويفصل بين اسمين متشابهين. واختلافه يمنع التأكيد التلقائي
  const guess = (x, u) => {
    const F = free(x), E = u.dob ? F.filter((r) => r.d === u.dob) : [], e = matchName(u.name, E.map((r) => r.name));
    if (e) return { i: E[e.i].i, sure: e.sure || E.length === 1, full: e.sure || E.length === 1 };
    const m = matchName(u.name, F.map((r) => r.name)); if (m) return { i: F[m.i].i, sure: m.sure && !(u.dob && F[m.i].d) };
    return E.length === 1 ? { i: E[0].i, sure: false } : null;
  };
  // اسم أُكّد لحساب آخر من قبل، أو يطلبه حسابان معا: أحدهما ليس صاحبه
  const taken = (x, u) => {
    const T = rowsOf(x).filter((r) => r.i >= 0 && r.user && r.user.uid !== u.uid && !(u.dob && r.d && u.dob !== r.d)), m = matchName(u.name, T.map((r) => r.name));
    return m && m.sure ? `<small class="dvs">⚠ هذا الاسم أكّدته من قبل لحساب آخر: <bdi dir="ltr">${esc(T[m.i].user.email || '')}</bdi></small>` : '';
  };
  const verdict = (u, r) => {
    const n = r && matchName(u.name, [r.name]), d = r && u.dob && r.d ? u.dob === r.d : null;
    if (n && d) return ['ok', '✓ مطابق: الاسم وتاريخ الميلاد'];
    if (d) return ['mid', 'تاريخ الميلاد مطابق، والاسم مختلف'];
    if (n && d === false) return ['bad', `الاسم مطابق، وتاريخ الميلاد مختلف: كتب <bdi dir="ltr">${showDob(u.dob)}</bdi> وفي ملفك <bdi dir="ltr">${showDob(r.d)}</bdi>`];
    if (n) return ['mid', u.dob ? 'الاسم مطابق، ولا تاريخ ميلاد في قائمتك' : 'الاسم مطابق، ولم يكتب تاريخ ميلاده'];
    return ['bad', `غير مطابق${u.dob ? `، تاريخ ميلاده <bdi dir="ltr">${showDob(u.dob)}</bdi>` : ''}`];
  };
  // المطابق تماما يُربط وحده، بشرط ألا يتنافس حسابان على اسم واحد
  const auto = (x, us) => { const P = x.roster ? us.map((u) => [u, guess(x, u)]).filter(([, g]) => g && g.sure) : []; return link(x, P.filter(([, g]) => P.filter(([, h]) => h.i === g.i).length === 1).map(([u, g]) => [u, g.i])); };
  const drafts = (x) => { const ids = new Set(rowsOf(x).map((u) => u.uid)); return Object.keys(Q.draft).filter((d) => ids.has(d.split('|')[0])); };
  const val = (u, term, k) => { const d = Q.draft[key(u.uid, term, k)]; return d === undefined ? showMark(markOf(u, term, k)) : d; };
  // «معدل الفروض» يظهر إن جاء من الملف الرسمي فقط، لأنه يُحسب من الفرضين
  const F = FIELDS.filter(([k]) => k !== 'mf' || M.some((u) => markOf(u, Q.term, 'mf') !== null)); if (!F.some(([k]) => k === Q.k)) Q.k = 'w1';
  const chip = (on, a, v, t) => `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-q="${a}" data-v="${v}">${t}</button>`;
  const asked = (r, k) => { const u = k && k.roster && X.users.find((y) => y.uid === r.uid); if (!u) return ''; const g = guess(k, u), [t, x] = verdict(u, g && { name: k.roster[g.i].n, d: k.roster[g.i].d }); return `<small class="qv ${t}">${x}</small>${taken(k, u)}${X.devLine(X.users, u)}`; };
  pane.innerHTML = `<p class="help" style="margin-top:0">هذه الخانة لتلاميذ أقسامك بالثانوية فقط. من ليس في قسم من أقسامك لا يرى أي شيء منها، وكل تلميذ يرى علاماته وحده.</p>
   ${reqs.length ? `<div class="list qreq">${reqs.map((r) => { const k = L.find((x) => CLS + x.cid === r.type); return `<div class="item"><div class="grow"><b>${esc(r.name)}</b><small>${k ? 'يطلب الانضمام إلى قسم ' + esc(k.name) : 'يطلب الانضمام إلى قسم محذوف'} · <span dir="ltr">${esc(r.email || '')}</span></small>${asked(r, k)}</div>${k ? `<button class="btn sm grn" data-q="yes" data-v="${r.id}">✓ هو من قسمي</button>` : ''}<button class="btn sm red" data-q="no" data-v="${r.id}">رفض</button></div>`; }).join('')}</div>` : ''}
   <div class="qcls" role="group" aria-label="الأقسام">${L.map((x) => chip(x === c, 'cls', x.cid, `${esc(x.name)} <small>${rowsOf(x).length}</small>${drafts(x).length ? ' •' : ''}`)).join('')}<button type="button" class="add" data-q="form">+ قسم جديد</button></div>
   <div class="bar qfile"><button type="button" class="btn sm${L.length ? '' : ' pri'}" data-q="imp">أدخل الأقسام من ملف حجز النقاط</button>${L.length ? '<button type="button" class="btn sm" data-q="exp">املأ الملف الرسمي بالنقاط</button>' : ''}<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div>
   ${Q.form || !L.length ? `<form class="panel qform"><h3>قسم جديد</h3><label for="qn">اسم القسم كما تسميه في الثانوية</label><input id="qn" name="name" maxlength="40" required placeholder="مثال: 3 ع ت 1">
     <div class="row2"><div><label for="ql">المستوى</label><select id="ql" name="level">${['3as', '2as', '1as'].map((l) => `<option value="${l}">${LEVELS[l]}</option>`).join('')}</select></div><div><label for="qs">الشعبة</label><select id="qs" name="stream"></select></div></div><button class="btn pri">أنشئ القسم</button></form>` : ''}
   ${c ? `<div class="qhead"><h3>${esc(c.name)} <small>${LEVELS[c.level] || ''}، ${STREAMS[c.stream] || ''}</small></h3><div class="bar"><button class="btn sm grn" data-q="add">اختر تلاميذ القسم</button><button class="btn sm" data-q="link">انسخ رابط القسم</button><button class="btn sm" data-q="ren">غيّر الاسم</button><button class="btn sm red" data-q="del">احذف القسم</button></div></div>
   ${c.roster || M.length ? '<section class="qlink"></section>' : ''}
   ${M.length ? `<div class="qpick" role="group" aria-label="الفصل">${TERM_KEYS.map((t) => chip(t === Q.term, 'term', t, TERMS[t])).join('')}</div>
   <div class="qpick" role="group" aria-label="نوع العلامة">${F.map(([k, , s]) => { const n = M.filter((u) => markOf(u, Q.term, k) !== null).length; return chip(k === Q.k, 'k', k, `${s} <small>${n}/${M.length}</small>`); }).join('')}</div>
   <form class="qmarks" novalidate><h4>${fieldName(Q.k)}، ${TERMS[Q.term]}</h4><p class="help">اكتب العلامة من 20 واضغط Enter للانتقال إلى التالي. اترك الخانة فارغة لمن لا علامة له.</p>
     ${M.map((u, i) => `<div class="qrow"><label for="q${i}">${i + 1}. ${esc(u.name)}${u.user ? (u.ok ? ' <small class="ok">✓ مطابق</small>' : '') : ' <small>لم يسجل</small>'}</label><input id="q${i}" data-u="${u.uid}" inputmode="decimal" autocomplete="off" enterkeyhint="${i < M.length - 1 ? 'next' : 'done'}" dir="ltr" maxlength="5" value="${esc(val(u, Q.term, Q.k))}"><span dir="ltr">/20</span></div>`).join('')}
     <div class="qsave"><button class="btn pri" disabled></button></div></form>
   ${PAPERS.includes(Q.k) ? '<section class="qpaper" aria-live="polite"></section>' : ''}
   <details class="qall"><summary>كشف علامات القسم، ${TERMS[Q.term]}</summary><div class="qscroll"><table><thead><tr><th scope="col">التلميذ</th>${F.map((f) => `<th scope="col">${f[2]}</th>`).join('')}</tr></thead><tbody>${M.map((u) => `<tr><th scope="row">${esc(u.name)}</th>${F.map(([k]) => `<td>${showMark(markOf(u, Q.term, k)) || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`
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
    if (!await X.twinAsk(u)) { b.disabled = false; return; }
    await join(u, x); await closeReqs(u.uid); Q.cid = x.cid; await X.reload(); await auto(x, [{ ...u, cls: x.cid }]); await X.reload(); toast(`أُضيف ${u.name} إلى ${x.name}`, 'ok'); X.again();
  }));
  on('no', (id, b) => tryDo(b, async () => { await backend.setRequestStatus(id, 'done'); await X.reload(); X.again(); }));
  const fi = pane.querySelector('.qfile input'); let act = '';
  const pick = (a) => () => { act = a; fi.value = ''; fi.click(); }; on('imp', pick('imp')); on('exp', pick('exp'));
  fi.addEventListener('change', async () => {
    const file = fi.files[0]; if (!file) return;
    if (act === 'exp' && Object.keys(Q.draft).length) return toast('احفظ النقاط التي كتبتها أولا', 'err');
    openFile(file);
  });
  const openFile = async (file) => { try { const { importBox, exportBox } = await import('./qfile.js'); await (act === 'exp' ? exportBox : importBox)(file, { classes: L, rowsOf, async done(cid) { Q.list = null; if (cid) Q.cid = cid; Q.form = false; await X.reload(); X.again(); } }); } catch (e) { toast(arErr(e), 'err'); } };
  const ready = X.pack(); if (ready) openFile(ready);
  if (!c) return;
  on('link', async () => {
    const url = new URL('./' + joinHash(c), location.href).href;
    try { await navigator.clipboard.writeText(url); toast('نُسخ الرابط. أرسله إلى تلاميذ القسم، ثم أكّد طلباتهم هنا.', 'ok'); } catch (e) { prompt('انسخ رابط القسم:', url); }
  });
  on('ren', (v, b) => { const name = (prompt('الاسم الجديد للقسم:', c.name) || '').trim().slice(0, 40); if (!name || name === c.name) return; if (clash(name, c)) return toast('لديك قسم بهذا الاسم', 'err');
    tryDo(b, async () => { await backend.saveClass({ ...c, name }, X.users.filter((u) => u.cls === c.cid).map((u) => u.uid)); Q.list = null; await X.reload(); X.again(); }); });
  on('del', (v, b) => { if (!confirm(`حذف القسم ${c.name}؟ يخرج منه ${members(c).length} من التلاميذ ولا يرون علاماتهم بعد ذلك${c.roster ? '، وتُحذف القائمة الرسمية ونقاط من لم يسجل' : ''}. حساباتهم في المنصة تبقى كما هي.`)) return;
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
        // من أُزيل يبقى اسمه وعلاماته في القائمة الرسمية
        let x = c; if (c.roster && b.length) x = await keep({ ...c, roster: c.roster.map((r) => { const u = r.u && b.find((y) => y.uid === r.u); return u ? { n: r.n, d: r.d || '', u: '', m: u.marks || {} } : r; }) });
        await auto(x, a);
        return a.length || b.length ? 'حُفظت قائمة القسم' : 'لم يتغير شيء';
      }
    });
  });

  // من سجل ولم يُربط باسمه، ومن في المنصة باسم من القائمة
  const lk = pane.querySelector('.qlink');
  if (lk && c.roster) {
    const rank = (g) => (g ? (g.full ? 2 : 1) : 0), dated = c.roster.some((r) => r.d), badge = (u, i) => { const [k, t] = verdict(u, i === null || i === undefined || i === '' ? null : { name: c.roster[i].n, d: c.roster[i].d }); return `<small class="qv ${k}">${t}</small>`; };
    const F2 = free(c), inn = members(c).filter((u) => !c.roster.some((r) => r.u === u.uid)).map((u) => [u, guess(c, u)]);
    const out = X.users.filter((u) => ['approved', 'pending'].includes(u.status) && !u.cls && (u.jc && L.some((x) => x.cid === u.jc) ? u.jc === c.cid : u.level === c.level && u.stream === c.stream)).map((u) => [u, guess(c, u)]).filter(([u, g]) => g || u.jc === c.cid).sort((a, b) => rank(b[1]) - rank(a[1])), P = F2.length ? [...inn, ...out] : [], sure = out.filter(([u, g]) => g && (g.full || (g.sure && !dated)) && !sameDevice(X.users, u).length && out.filter(([, h]) => h && h.i === g.i).length === 1), done = c.roster.length - F2.length;
    const twin = members(c).filter((u) => c.roster.some((r) => r.u === u.uid) && sameDevice(X.users, u).length);
    lk.innerHTML = `<p class="help">سجّل في المنصة ${done} من ${c.roster.length} في القائمة.${F2.length ? ' انسخ رابط القسم وأرسله إلى البقية. ومن لم يسجل تضع نقاطه الآن، فتصله عند تسجيله.' : ''}</p>${dated ? '' : '<p class="note">لمطابقة تاريخ الميلاد أدخل ملف حجز النقاط مرة أخرى. لا يتغير شيء من النقاط ولا من التلاميذ المؤكدين.</p>'}
     ${twin.length ? `<details class="qtwin"><summary>⚠ مؤكدون يشتركون في جهاز مع حساب آخر (${twin.length})</summary>${twin.map((u) => `<div class="qm"><div><b>${esc(u.name)}</b>${X.devLine(X.users, u)}</div></div>`).join('')}<p class="help">قد يكون هاتف العائلة أو أخوين. اسأل التلميذ قبل أن تحكم، ومن ليس صاحب الاسم أزله من «اختر تلاميذ القسم».</p></details>` : ''}
     ${P.length ? `<details class="qpanel"${inn.length ? ' open' : ''}><summary>أسماء تنتظر تأكيدك (${P.length})</summary>${sure.length > 1 ? `<button type="button" class="btn sm grn" data-q="sure">أكّد المطابقين كلهم (${sure.length})</button>` : ''}${P.map(([u, g], n) => `<div class="qm"><div><b>${esc(u.name)}</b><small>${u.cls ? 'في القسم' : u.status === 'pending' ? 'تسجيل جديد، والتأكيد يقبل حسابه أيضا' : 'مسجل في المنصة'} · <span dir="ltr">${esc(u.email || '')}</span></small>${badge(u, g && g.i)}${taken(c, u)}${g && out.some(([v, h]) => v !== u && h && h.i === g.i) ? '<small class="dvs">⚠ حساب آخر ينتظر بهذا الاسم أيضا. اسأل صاحب الاسم قبل التأكيد.</small>' : ''}${X.devLine(X.users, u)}</div><select aria-label="اسمه في القائمة" data-n="${n}"><option value="">من هو في القائمة؟</option>${F2.map((r) => `<option value="${r.i}"${g && g.i === r.i ? ' selected' : ''}>${r.i + 1}. ${esc(r.name)}</option>`).join('')}</select><button type="button" class="btn sm grn" data-q="lk" data-v="${n}">أكّد</button></div>`).join('')}</details>` : ''}`;
    const bind = async (pairs) => { let n = 0; for (const [u] of pairs) if (!u.cls) { if (u.status === 'pending') { await backend.setStatus(u.uid, 'approved'); try { await backend.startTrial(u.uid); } catch (e) { /* التجربة */ } } await join(u, c); await closeReqs(u.uid); n++; } await link(c, pairs); await X.reload(); toast(pairs.length > 1 ? `أُكّد ${pairs.length} من التلاميذ` : `رُبط ${pairs[0][0].name} باسمه في القائمة`, 'ok'); X.again(); return n; };
    lk.querySelectorAll('.qm select').forEach((s) => s.addEventListener('change', () => { s.closest('.qm').querySelector('.qv').outerHTML = badge(P[+s.dataset.n][0], s.value); }));
    on('lk', (v, b) => { const s = lk.querySelector(`select[data-n="${v}"]`); if (!s.value) return s.focus(); tryDo(b, async () => { if (await X.twinAsk(P[+v][0])) await bind([[P[+v][0], +s.value]]); else b.disabled = false; }); });
    on('sure', (v, b) => { if (confirm(`إضافة ${sure.length} من التلاميذ إلى ${c.name}؟ ${dated ? 'أسماؤهم وتواريخ ميلادهم مطابقة' : 'أسماؤهم مطابقة'} لقائمتك.`)) tryDo(b, () => bind(sure.map(([u, g]) => [u, g.i]))); });
  }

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
  const paint = () => { const n = drafts(c).length; save.disabled = !n; save.textContent = n ? `احفظ (${n})${drafts(c).some((d) => !d.includes('#')) ? ' وأعلم التلاميذ' : ''}` : 'لا علامات جديدة للحفظ'; };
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
      try {
        await backend.saveMarks(items.filter((i) => !i.uid.includes('#')));
        const mine = items.filter((i) => i.uid.includes('#')); // من لم يسجل بعد
        if (mine.length) { const roster = c.roster.map((y) => ({ ...y, m: { ...y.m } })); for (const j of mine) { const y = roster[+j.uid.split('#')[1]], t = { ...y.m[j.term] }; for (const [k, v] of Object.entries(j.set)) if (v === null) delete t[k]; else t[k] = v; y.m[j.term] = t; } await keep({ ...c, roster }); }
      } catch (er) { paint(); throw er; }
      D.forEach((x) => delete Q.draft[x.d]);
      const n = new Set(items.filter((i) => i.text && !i.uid.includes('#')).map((i) => i.uid)).size;
      await X.reload(); toast(n ? `حُفظت العلامات، ووصل الإشعار إلى ${n} من تلاميذك` : 'حُفظت النقاط', 'ok'); X.again();
    });
  });
}

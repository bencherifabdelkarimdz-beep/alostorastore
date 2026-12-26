/* منصة الأسطورة — العالم الموازي: كرة ثلاثية الأبعاد تفاعلية (Canvas 2D بلا مكتبات) */
(function () {
  'use strict';
  var KEY = 'alo-globe-v1';
  var HUBS = [
    'الدوال', 'المتتاليات', 'التكامل', 'الاحتمالات', 'الأعداد المركبة',
    'المعادلات التفاضلية', 'الأعداد الأولية', 'التشفير', 'الهندسة في الفضاء', 'الأولمبياد', 'حصريات الأسطورة'
  ];
  var GOLD = HUBS.length - 1;
  /* روابط بين المحاور مع عنوان العلاقة */
  var LINKS = [
    [0, 2, 'اشتقاق'], [1, 0, 'نهاية'], [4, 8, 'تحويل'], [6, 7, 'RSA'], [3, 2, 'كثافة'],
    [5, 0, 'حلول'], [9, 1, 'استدلال'], [7, 4, 'منحنيات'], [0, 3, 'تغيّر'], [5, 2, 'مسألة كوشي'],
    [9, 6, 'تقسيم'], [8, 4, 'مرجح'],
    [10, 0, 'تمارين'], [10, 1, 'سلاسل'], [10, 2, 'مواضيع'], [10, 9, 'نخبة'], [10, 3, 'بكالوريا']
  ];
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var S = { on: true, spin: !reduce, flow: !reduce, labels: true, meteors: !reduce, follow: true, ring: true, photo: true, speed: 1, dir: 1 };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv) for (var k in sv) if (k in S) S[k] = sv[k]; } catch (e) { }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  S.focus = -1; S.explore = false;

  /* ---------- بيانات الكرة (ثابتة بذرة عشوائية) ---------- */
  var seed = 20261223;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) * 1.2; }
  var calm = false, frozen = false;
  var small = Math.min(screen.width, screen.height) < 520 || (navigator.hardwareConcurrency || 4) <= 4;
  var PER = small ? 30 : 62, DUST = small ? 260 : 620;

  var nx = [], ny = [], nz = [], nsz = [], nmint = [], nhub = [];
  var H = HUBS.length, i, j;
  for (i = 0; i < H; i++) { // المحاور بتوزيع فيبوناتشي
    var yy = 1 - 2 * (i + .5) / H, rr = Math.sqrt(1 - yy * yy), th = i * 2.39996, rad = .78 + rnd() * .16;
    nx.push(Math.cos(th) * rr * rad); ny.push(yy * rad); nz.push(Math.sin(th) * rr * rad); nsz.push(7); nmint.push(0); nhub.push(i);
  }
  var EA = [], EB = [], EO = [], EK = [], EX = [], EY = [], EZ = []; // طرفا الحافة، المحور، النوع، نقطة التحكم
  function edge(a, b, owner, kind, bulge) {
    var mx = (nx[a] + nx[b]) / 2, my = (ny[a] + ny[b]) / 2, mz = (nz[a] + nz[b]) / 2;
    EA.push(a); EB.push(b); EO.push(owner); EK.push(kind); EX.push(mx * bulge); EY.push(my * bulge); EZ.push(mz * bulge);
  }
  for (i = 0; i < H; i++) {
    var cnt = i === GOLD ? Math.round(PER * 1.6) : Math.round(PER * (.6 + rnd() * .9)), hx = nx[i], hy = ny[i], hz = nz[i], hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
    for (j = 0; j < cnt; j++) {
      var s = .22 + rnd() * .55, dx = hx / hl + gauss() * s, dy = hy / hl + gauss() * s, dz = hz / hl + gauss() * s;
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, r = .38 + .62 * Math.pow(rnd(), .55);
      nx.push(dx / dl * r); ny.push(dy / dl * r); nz.push(dz / dl * r);
      nsz.push(rnd() < .08 ? 3.4 : (rnd() < .3 ? 2.4 : 1.6)); nmint.push(rnd() < (i === GOLD ? .45 : .06) ? 1 : 0); nhub.push(i);
      edge(i, nx.length - 1, i, 0, 1.1 + rnd() * .08);
    }
  }
  for (i = 0; i < LINKS.length; i++) edge(LINKS[i][0], LINKS[i][1], -1, 1, 1.28);
  var NS = nx.length;
  for (i = 0; i < (small ? 14 : 34); i++) { // روابط عابرة بين المحاور
    var a = H + Math.floor(rnd() * (NS - H)), b = H + Math.floor(rnd() * (NS - H));
    if (nhub[a] !== nhub[b]) edge(a, b, -1, 2, 1.18);
  }
  var NE = EA.length;
  var dx3 = new Float32Array(DUST), dy3 = new Float32Array(DUST), dz3 = new Float32Array(DUST);
  for (i = 0; i < DUST; i++) {
    var u = rnd() * 2 - 1, p = rnd() * 6.2832, q = Math.sqrt(1 - u * u), rr2 = 1 - Math.pow(rnd(), 3) * .25;
    dx3[i] = q * Math.cos(p) * rr2; dy3[i] = u * rr2; dz3[i] = q * Math.sin(p) * rr2;
  }
  var pulses = []; for (i = 0; i < (small ? 12 : 26); i++) pulses.push({ e: Math.floor(rnd() * NE), t: rnd(), v: .12 + rnd() * .22 });
  var meteors = []; for (i = 0; i < (small ? 7 : 15); i++) meteors.push({ x: rnd(), y: rnd(), l: 14 + rnd() * 26, v: .05 + rnd() * .1, a: .25 + rnd() * .45 });

  /* ---------- العناصر ---------- */
  var layer = document.createElement('div'); layer.id = 'g-layer'; layer.setAttribute('aria-hidden', 'true');
  var cv = document.createElement('canvas'); layer.appendChild(cv);
  var slog = document.createElement('div'); slog.className = 'g-slogan';
  slog.innerHTML = '<b>الأسطورة مر من هنا · أفسحوا الطريق</b><span>تحيات أبو حرب أسيد في العالم الموازي</span>';
  layer.appendChild(slog);
  var fab = document.createElement('button'); fab.id = 'g-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'التحكم بالعالم الموازي'); fab.textContent = '🌐';
  var panel = document.createElement('div'); panel.id = 'g-panel'; panel.hidden = true;
  var cta = document.createElement('button'); cta.id = 'g-cta'; cta.type = 'button'; cta.hidden = true; cta.textContent = '🔥 افتح تمارين حصريات الأسطورة';
  var img = new Image(); img.src = '../ustaz.jpg'; var imgOk = false; img.onload = function () { imgOk = true; };
  var back = document.createElement('button'); back.id = 'g-back'; back.type = 'button'; back.textContent = '✕ عودة إلى المنصة'; back.hidden = true;
  panel.innerHTML = '<h4>العالم الموازي · أنا أختار ما يدور</h4>' +
    '<div class="g-tg"></div>' +
    '<label class="g-rg">السرعة <input id="g-sp" type="range" min="0.2" max="3" step="0.1"></label>' +
    '<div class="g-row"><button type="button" data-a="dir">اتجاه الدوران ⟲</button><button type="button" data-a="stop">⏸ أوقف الكل</button></div>' +
    '<h5>ركّز على محور <small>(يدور نحوه وتتوهّج روابطه)</small></h5><div class="g-hubs"></div>' +
    '<div class="g-row"><button type="button" class="g-main" data-a="explore">🌐 وضع الاستكشاف</button><button type="button" data-a="off">إخفاء الكرة</button></div>' +
    '<p class="g-hint">في وضع الاستكشاف: اسحب لتدير الكرة، مرّر العجلة أو اقرص للتقريب، وانقر على اسم محور للتركيز عليه.</p>';
  var TG = [['spin', 'الكرة تدور'], ['flow', 'تدفّق الروابط'], ['labels', 'العناوين'], ['meteors', 'الشهب'], ['follow', 'تتبّع المؤشر'], ['ring', 'شريط الشعار'], ['photo', 'الصورة (في الاستكشاف)']];
  var tg = panel.querySelector('.g-tg'), hubBox = panel.querySelector('.g-hubs');
  TG.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.dataset.k = t[0]; b.textContent = t[1]; tg.appendChild(b); });
  HUBS.forEach(function (n, ix) { var b = document.createElement('button'); b.type = 'button'; b.dataset.h = ix; b.textContent = n; hubBox.appendChild(b); });
  var sp = panel.querySelector('#g-sp'); sp.value = S.speed;

  function sync() {
    document.body.classList.toggle('g-on', S.on);
    document.body.classList.toggle('g-explore', S.on && S.explore);
    document.body.classList.toggle('g-ring', S.on && S.ring);
    calm = S.on && document.body.classList.contains('g-in') && !S.explore;
    document.body.classList.toggle('g-lite', small || frozen);
    layer.style.display = S.on ? '' : 'none';
    back.hidden = !(S.on && S.explore);
    cta.hidden = !(S.on && S.focus === GOLD);
    tg.querySelectorAll('button').forEach(function (b) { var on = !!S[b.dataset.k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    hubBox.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.h === S.focus); });
    var off = panel.querySelector('[data-a=off]'); off.textContent = S.on ? 'إخفاء الكرة' : 'عرض الكرة';
    panel.querySelector('[data-a=dir]').textContent = 'اتجاه الدوران ' + (S.dir > 0 ? '⟲' : '⟳');
    panel.classList.toggle('g-dim', !S.on);
    if (S.on) kick();
  }
  panel.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) { S[b.dataset.k] = !S[b.dataset.k]; save(); sync(); return; }
    if (b.dataset.h) { var h = +b.dataset.h; S.focus = S.focus === h ? -1 : h; sync(); return; }
    var a = b.dataset.a;
    if (a === 'dir') { S.dir = -S.dir; save(); }
    else if (a === 'stop') { var allOff = !(S.spin || S.flow || S.meteors); if (allOff) { S.spin = S.flow = S.meteors = true; } else { S.spin = S.flow = S.meteors = false; } save(); }
    else if (a === 'explore') { S.on = true; S.explore = true; panel.hidden = true; }
    else if (a === 'off') { S.on = !S.on; if (!S.on) S.explore = false; save(); }
    sync();
  });
  sp.addEventListener('input', function () { S.speed = +sp.value; save(); });
  fab.addEventListener('click', function () { panel.hidden = !panel.hidden; });
  cta.addEventListener('click', function () {
    S.explore = false; S.focus = -1; sync(); location.hash = '#/';
    setTimeout(function () { var v = document.querySelector('#plan,.grid'); if (v && v.scrollIntoView) v.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 500);
  });
  back.addEventListener('click', function () { S.explore = false; sync(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.explore) { S.explore = false; sync(); } });
  document.body.insertBefore(layer, document.body.firstChild);
  document.body.appendChild(fab); document.body.appendChild(panel); document.body.appendChild(back); document.body.appendChild(cta);

  /* ---------- الرسم ---------- */
  var ctx = cv.getContext('2d', { alpha: true }), W = 0, Hh = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    W = window.innerWidth; Hh = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', function () { resize(); kick(); }); resize();

  var mAl = 1, ringOff = 0, ringFs = 0, ringW = {};
  var yaw = .6, pitch = .25, vy = 0, vx = 0, zoom = 1, tzoom = 1, mx = 0, my = 0, dragging = false, lowq = false;
  var px = new Float32Array(NS), py = new Float32Array(NS), pz = new Float32Array(NS), pf = new Float32Array(NS);
  var cxA = new Float32Array(NE), cyA = new Float32Array(NE), czA = new Float32Array(NE);
  var cos = Math.cos, sin = Math.sin, CAM = 3.2;
  var cY, sY, cX, sX, R, CX, CY;
  function P(x, y, z, o) { // إسقاط منظوري
    var x1 = x * cY + z * sY, z1 = -x * sY + z * cY, y2 = y * cX - z1 * sX, z2 = y * sX + z1 * cX, f = CAM / (CAM - z2);
    o.x = CX + x1 * f * R; o.y = CY - y2 * f * R; o.z = z2; o.f = f;
  }
  var T = { x: 0, y: 0, z: 0, f: 1 };
  function wrap(a) { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; }

  var last = 0, raf = 0, acc = 0, nfr = 0, tm = 0;
  function kick() { if (!raf && S.on) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0; if (!S.on) return;
    // مظهر الورق يخفي الكرة خارج وضع الاستكشاف، فلا نرسمها كي لا تستهلك البطارية والمعالج
    if (!S.explore && document.documentElement.classList.contains('waraq')) return;
    var dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t; tm += dt;
    acc += dt; if (++nfr === 90) { if (acc / 90 > .05 && !S.explore) { frozen = true; sync(); } else if (acc / 90 > .03) lowq = true; else if (acc / 90 < .02) lowq = false; acc = 0; nfr = 0; }
    update(dt); draw();
    if (calm || frozen) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
  }
  function update(dt) {
    if (S.focus >= 0 && !dragging) {
      var hx = nx[S.focus], hy = ny[S.focus], hz = nz[S.focus], ty = Math.atan2(-hx, hz), tx = Math.atan2(hy, Math.sqrt(hx * hx + hz * hz)), k = Math.min(1, dt * 3);
      yaw += wrap(ty - yaw) * k; pitch += (tx - pitch) * k; vy = vx = 0;
    } else if (!dragging) {
      yaw += vy * dt * 60; pitch += vx * dt * 60; vy *= .95; vx *= .95;
      if (S.spin) yaw += dt * .14 * S.speed * S.dir;
    }
    if (S.spin && !dragging) ringOff += dt * .1 * S.speed * S.dir;
    if (pitch > 1.25) pitch = 1.25; if (pitch < -1.25) pitch = -1.25;
    if (yaw > 6.2832 || yaw < -6.2832) yaw = wrap(yaw);
    zoom += (tzoom - zoom) * Math.min(1, dt * 6);
  }
  var hubX = new Float32Array(H), hubY = new Float32Array(H), hubZ = new Float32Array(H);
  function draw() {
    ctx.clearRect(0, 0, W, Hh);
    var par = S.follow && !S.explore ? 1 : 0, ay = yaw + par * mx * .25, ax = pitch + par * my * .15;
    cY = cos(ay); sY = sin(ay); cX = cos(ax); sX = sin(ax);
    R = Math.min(W, Hh) * (W < 700 ? .5 : .43) * zoom; CX = W * .5; CY = Hh * (S.explore ? .47 : .5);
    var i, e, a, b;
    /* حلقة الكرة */
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(CX, CY, R * 1.04, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.arc(CX, CY, R * 1.12, 0, 6.2832); ctx.stroke();
    for (i = 0; i < NS; i++) { P(nx[i], ny[i], nz[i], T); px[i] = T.x; py[i] = T.y; pz[i] = T.z; pf[i] = T.f; }
    for (i = 0; i < NE; i++) { P(EX[i], EY[i], EZ[i], T); cxA[i] = T.x; cyA[i] = T.y; czA[i] = T.z; }
    for (i = 0; i < H; i++) { hubX[i] = px[i]; hubY[i] = py[i]; hubZ[i] = pz[i]; }
    /* غبار الكرة */
    if (!lowq) {
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      for (i = 0; i < DUST; i++) { P(dx3[i], dy3[i], dz3[i], T); if (T.z > -.1) ctx.fillRect(T.x, T.y, 1.3, 1.3); }
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      for (i = 0; i < DUST; i++) { P(dx3[i], dy3[i], dz3[i], T); if (T.z <= -.1) ctx.fillRect(T.x, T.y, 1.1, 1.1); }
    }
    /* الحواف: ثلاث طبقات عمق */
    var fo = S.focus, B0 = [], B1 = [], B2 = [], FOC = [], HH = [];
    for (e = 0; e < NE; e++) {
      var z = (pz[EA[e]] + pz[EB[e]]) * .5;
      if (fo >= 0 && (EO[e] === fo || (EK[e] === 1 && (EA[e] === fo || EB[e] === fo)))) FOC.push(e);
      else if (EK[e] === 1) HH.push(e);
      else (z > .25 ? B2 : z > -.25 ? B1 : B0).push(e);
    }
    var dim = fo >= 0 ? .45 : 1;
    function stroke(list, col, w) {
      if (!list.length) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (var k = 0; k < list.length; k++) { var q = list[k]; ctx.moveTo(px[EA[q]], py[EA[q]]); ctx.quadraticCurveTo(cxA[q], cyA[q], px[EB[q]], py[EB[q]]); }
      ctx.stroke();
    }
    if (!lowq) stroke(B0, 'rgba(255,255,255,' + (.06 * dim) + ')', .7);
    stroke(B1, 'rgba(255,255,255,' + (.2 * dim) + ')', .8);
    stroke(B2, 'rgba(255,255,255,' + (.36 * dim) + ')', .9);
    stroke(HH, 'rgba(190,210,255,' + (.5 * dim + .1) + ')', 1.2);
    stroke(FOC, 'rgba(120,255,190,.85)', 1.5);
    /* نبضات تتدفق على الروابط */
    if (S.flow && !calm) {
      ctx.fillStyle = '#fff';
      for (i = 0; i < pulses.length; i++) {
        var pu = pulses[i]; pu.t += (1 / 60) * pu.v * S.speed * 1.2; if (pu.t > 1) { pu.t = 0; pu.e = i % 2 ? Math.floor(Math.random() * NE) : firstHH + Math.floor(Math.random() * LINKS.length); }
        e = pu.e; a = EA[e]; b = EB[e]; var u = pu.t, v = 1 - u;
        var bx = v * v * px[a] + 2 * u * v * cxA[e] + u * u * px[b], by = v * v * py[a] + 2 * u * v * cyA[e] + u * u * py[b];
        ctx.globalAlpha = (czA[e] > -.35 ? .95 : .25) * Math.sin(u * 3.1416); ctx.fillRect(bx - 1.3, by - 1.3, 2.6, 2.6);
      }
      ctx.globalAlpha = 1;
    }
    /* العُقد */
    var pass, col;
    for (pass = 0; pass < 3; pass++) {
      ctx.fillStyle = pass === 0 ? 'rgba(255,255,255,.18)' : pass === 1 ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.95)';
      for (i = H; i < NS; i++) {
        var zz = pz[i]; if ((zz > .25 ? 2 : zz > -.25 ? 1 : 0) !== pass || nmint[i]) continue;
        if (lowq && pass === 0) continue;
        var s2 = nsz[i] * pf[i] * (fo >= 0 && nhub[i] === fo ? 1.5 : 1); ctx.fillRect(px[i] - s2 / 2, py[i] - s2 / 2, s2, s2);
      }
    }
    ctx.lineWidth = 1;
    for (i = H; i < NS; i++) { // عُقد نعناعية بإطار
      if (!nmint[i] || pz[i] < -.3) continue; var s3 = 4 * pf[i];
      ctx.fillStyle = 'rgba(110,255,190,.55)'; ctx.strokeStyle = 'rgba(160,255,215,.8)'; ctx.fillRect(px[i] - s3 / 2, py[i] - s3 / 2, s3, s3); ctx.strokeRect(px[i] - s3, py[i] - s3, s3 * 2, s3 * 2);
    }
    /* المحاور وعناوينها */
    ctx.font = '700 ' + (W < 700 ? 12 : 14) + 'px Cairo,system-ui,sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    mAl += ((S.focus >= 0 ? 0 : 1) - mAl) * .12;
    var showPhoto = S.photo && imgOk && S.explore && mAl > .02, mr = Math.max(34, R * .23);
    if (showPhoto) { ctx.globalAlpha = mAl; medallion(mr); ctx.globalAlpha = 1; }
    for (i = 0; i < H; i++) {
      var hz2 = pz[i], al = hz2 > -.15 ? 1 : .25, s4 = 7 * pf[i], gold = i === GOLD, on = i === fo || gold;
      if (showPhoto && hz2 > -.2) { var ddx = px[i] - CX, ddy = py[i] - CY; if (ddx * ddx + ddy * ddy < mr * mr * 1.5) al *= .2; }
      if (gold) s4 *= 1.5;
      ctx.globalAlpha = al; ctx.fillStyle = on ? '#ffe08a' : '#fff'; ctx.fillRect(px[i] - s4 / 2, py[i] - s4 / 2, s4, s4);
      ctx.strokeStyle = on ? 'rgba(255,224,138,.9)' : 'rgba(255,255,255,.5)'; ctx.strokeRect(px[i] - s4, py[i] - s4, s4 * 2, s4 * 2);
      if (S.labels && !calm && hz2 > -.2) {
        ctx.fillStyle = on ? '#ffe08a' : (hz2 > .2 ? '#fff' : 'rgba(255,255,255,.55)'); ctx.fillText((gold ? '🔥 ' : '') + HUBS[i], px[i] + s4 + 7, py[i]);
      }
    }
    ctx.globalAlpha = 1;
    /* عناوين العلاقات بالنعناعي */
    if (S.labels && !calm) {
      ctx.font = '600 ' + (W < 700 ? 11 : 12.5) + 'px Cairo,system-ui,sans-serif'; ctx.textAlign = 'center';
      for (i = 0; i < LINKS.length; i++) {
        e = firstHH + i; if (czA[e] < .05) continue;
        if (showPhoto) { var qx = cxA[e] - CX, qy = cyA[e] - CY; if (qx * qx + qy * qy < mr * mr * 1.4) continue; }
        var f2 = fo < 0 || LINKS[i][0] === fo || LINKS[i][1] === fo; ctx.globalAlpha = Math.min(1, czA[e] * 2.2) * (f2 ? 1 : .35);
        ctx.fillStyle = '#7dffc4'; ctx.fillText(LINKS[i][2], cxA[e], cyA[e]);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    if (S.ring && !calm) { ctx.textBaseline = 'middle'; ring(RING1, -.56, '#ffe08a', ringOff, 'a'); ring(RING2, .66, '#9dffd0', -ringOff * .8 + 1.2, 'b'); }
    /* شهب خارج الكرة */
    if (S.meteors && !calm) {
      ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      for (i = 0; i < meteors.length; i++) {
        var m = meteors[i]; m.x -= m.v * (1 / 60) * S.speed * .6; m.y += m.v * (1 / 60) * S.speed * .6 * (Hh / W) * 1.0;
        if (m.x < -.05 || m.y > 1.05) { m.x = 1.02 + Math.random() * .1; m.y = Math.random() * .9 - .1; }
        var sxm = m.x * W, sym = m.y * Hh, dxm = sxm - CX, dym = sym - CY;
        if (dxm * dxm + dym * dym < R * R * 1.1) continue;
        ctx.strokeStyle = 'rgba(255,255,255,' + m.a + ')'; ctx.beginPath(); ctx.moveTo(sxm, sym); ctx.lineTo(sxm + m.l * .8, sym - m.l * .6); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillRect(sxm - 1, sym - 1, 2, 2);
      }
      ctx.lineCap = 'butt';
    }
  }
  function medallion(r) {
    var g = ctx.createRadialGradient(CX, CY, r * .8, CX, CY, r * 2.1);
    g.addColorStop(0, 'rgba(255,215,120,.38)'); g.addColorStop(1, 'rgba(255,215,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, CY, r * 2.1, 0, 6.2832); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, r, 0, 6.2832); ctx.clip();
    ctx.drawImage(img, CX - r, CY - r, r * 2, r * 2); ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd77a'; ctx.beginPath(); ctx.arc(CX, CY, r + 1.5, 0, 6.2832); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(CX, CY, r + 7, 0, 6.2832); ctx.stroke();
    var fs = Math.max(13, Math.round(r * .2)); ctx.font = '800 ' + fs + 'px Cairo,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,29,43,.85)'; ctx.fillStyle = '#ffe08a';
    ctx.strokeText('الأستاذ بن شريف عبد الكريم', CX, CY + r + fs * 1.5); ctx.fillText('الأستاذ بن شريف عبد الكريم', CX, CY + r + fs * 1.5);
    ctx.textAlign = 'left';
  }
  var RING1 = ['الأسطورة', 'مر', 'من', 'هنا', '·', 'أفسحوا', 'الطريق'], RING2 = ['تحيات', 'أبو', 'حرب', 'أسيد', 'في', 'العالم', 'الموازي'];
  function ring(words, phi, color, off, key) {
    var rr = 1.17, cp = cos(phi), sp = sin(phi), fs0 = Math.max(14, Math.round(R * .06)), n = words.length, k, c, wv = ringW[key + fs0];
    ctx.font = '800 ' + fs0 + 'px Cairo,system-ui,sans-serif';
    if (!wv) { wv = []; for (k = 0; k < n; k++) wv.push(ctx.measureText(words[k]).width); ringW[key + fs0] = wv; }
    var unit = R * rr * cp, gap = fs0 * .75 / unit, tot = 0; for (k = 0; k < n; k++) tot += wv[k] / unit + gap;
    var pitch = Math.max(tot + .35, 6.2832 / Math.max(1, Math.floor(6.2832 / (tot + .35)))), copies = Math.max(1, Math.round(6.2832 / pitch));
    pitch = 6.2832 / copies; var tl = .3;
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,29,43,.7)';
    for (c = 0; c < copies; c++) {
      var th = c * pitch + off, cum = 0;
      for (k = 0; k < n; k++) {
        var w = wv[k] / unit, tc = th - cum - w / 2; cum += w + gap;
        var x0 = cp * sin(tc), z0 = cp * cos(tc), y0 = sp, zc = 0;
        // ميل خفيف للحلقة حول المحور z
        var X = (x0 * cos(tl) - y0 * sin(tl)) * rr, Y = (x0 * sin(tl) + y0 * cos(tl)) * rr, Z = z0 * rr;
        P(X, Y, Z, T); if (T.z < .12) continue;
        var tx = T.x, ty = T.y, tf = T.f, tz = T.z, e = .03, ta = tc + e, tb = tc - e;
        var xa = cp * sin(ta), za = cp * cos(ta), xb = cp * sin(tb), zb = cp * cos(tb);
        P((xa * cos(tl) - y0 * sin(tl)) * rr, (xa * sin(tl) + y0 * cos(tl)) * rr, za * rr, T); var ax = T.x, ay = T.y;
        P((xb * cos(tl) - y0 * sin(tl)) * rr, (xb * sin(tl) + y0 * cos(tl)) * rr, zb * rr, T);
        var ang = Math.atan2(ay - T.y, ax - T.x), ca = cos(ang); if (ca < .4) continue;
        var sxr = Math.max(.45, Math.min(1, Math.hypot(ax - T.x, ay - T.y) / (2 * e * R * rr * cp * tf)));
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang); ctx.scale(sxr, 1); ctx.globalAlpha = Math.min(1, (tz - .12) * 3.2, (ca - .4) * 3);
        ctx.font = '800 ' + (fs0 * tf).toFixed(1) + 'px Cairo,system-ui,sans-serif';
        ctx.strokeText(words[k], 0, 0); ctx.fillStyle = color; ctx.fillText(words[k], 0, 0); ctx.restore();
      }
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
  var firstHH = 0; for (i = 0; i < NE; i++) if (EK[i] === 1) { firstHH = i; break; }

  /* ---------- المؤشر والسحب والتقريب ---------- */
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { mx = e.clientX / W - .5; my = e.clientY / Hh - .5; } }, { passive: true });
  var ptrs = {}, np = 0, lx = 0, ly = 0, pd = 0, moved = 0;
  cv.addEventListener('pointerdown', function (e) {
    if (!S.explore) return; cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = [e.clientX, e.clientY]; np++;
    if (np === 1) { dragging = true; lx = e.clientX; ly = e.clientY; moved = 0; vy = vx = 0; } else if (np === 2) { var k = Object.keys(ptrs); pd = Math.hypot(ptrs[k[0]][0] - ptrs[k[1]][0], ptrs[k[0]][1] - ptrs[k[1]][1]); }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!ptrs[e.pointerId]) return; ptrs[e.pointerId] = [e.clientX, e.clientY];
    if (np >= 2) { var k = Object.keys(ptrs), d = Math.hypot(ptrs[k[0]][0] - ptrs[k[1]][0], ptrs[k[0]][1] - ptrs[k[1]][1]); if (pd) tzoom = Math.max(.6, Math.min(2.4, tzoom * d / pd)); pd = d; return; }
    var dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * .006; pitch += dy * .006; vy = dx * .006 / Math.max(.016, .016); vy = Math.max(-.08, Math.min(.08, dx * .004)); vx = Math.max(-.05, Math.min(.05, dy * .003));
  });
  function up(e) {
    if (!ptrs[e.pointerId]) return; delete ptrs[e.pointerId]; np = Math.max(0, np - 1); if (!np) { dragging = false; pd = 0; if (moved < 6) tap(e.clientX, e.clientY); }
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', function (e) { if (!S.explore) return; e.preventDefault(); tzoom = Math.max(.6, Math.min(2.4, tzoom * (e.deltaY < 0 ? 1.1 : .91))); }, { passive: false });
  cv.addEventListener('dblclick', function () { if (S.explore) { tzoom = 1; S.focus = -1; sync(); } });
  function tap(x, y) {
    var best = -1, bd = 34 * 34;
    for (var h = 0; h < H; h++) { if (hubZ[h] < -.2) continue; var d = (hubX[h] - x) * (hubX[h] - x) + (hubY[h] - y) * (hubY[h] - y); if (d < bd) { bd = d; best = h; } }
    if (best >= 0) { S.focus = S.focus === best ? -1 : best; sync(); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

  /* وضعان: واجهة الدخول (الكرة كاملة) وداخل المنصة (هادئ ومنظّم) */
  var mt = 0, appEl = document.getElementById('app');
  function mode() {
    var inApp = !!appEl && !appEl.querySelector('.auth') && !appEl.querySelector('.splash');
    if (document.body.classList.contains('g-in') === inApp) return;
    document.body.classList.toggle('g-in', inApp); document.body.classList.toggle('g-auth', !inApp); sync();
  }
  if (appEl && window.MutationObserver) new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(mode, 40); }).observe(appEl, { childList: true });
  document.body.classList.add('g-auth'); mode();
  sync(); kick();
  window.AloGlobe = { state: S, redraw: function () { kick(); } };
})();

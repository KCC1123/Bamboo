// 此君之書：互動功能。沒有此檔時網頁仍可完整閱讀。
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- gentle fade in ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    document.documentElement.classList.add('js');
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
    }, { rootMargin: '0px 0px 15% 0px' });
    $$('.reveal').forEach(function (el) {
      if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
      ro.observe(el);
    });
  }

  /* ---------- detail locations on the main image ---------- */
  var timers = {};
  function show(fid, on) {
    $$('.region[data-for="' + fid + '"], .dot[data-for="' + fid + '"], .detail[data-fig="' + fid + '"]').forEach(function (el) { el.classList.toggle('on', on); });
  }
  function solo(fid) {
    var ex = $('#fig-' + fid) && $('#fig-' + fid).closest('.exhibit');
    if (ex) $$('.detail[data-fig]', ex).forEach(function (d) { if (d.dataset.fig !== fid) show(d.dataset.fig, false); });
    show(fid, true);
  }
  $$('.detail[data-fig]').forEach(function (d) {
    var fid = d.dataset.fig;
    if (!$('.region[data-for="' + fid + '"]')) return;
    d.addEventListener('mouseenter', function () { solo(fid); });
    d.addEventListener('mouseleave', function () { show(fid, false); });
  });
  $$('.locate').forEach(function (b) {
    b.addEventListener('click', function () {
      var fid = b.dataset.for, reg = $('.region[data-for="' + fid + '"]');
      solo(fid);
      var fig = reg.closest('.ex-figure'), r = fig.getBoundingClientRect();
      if (r.bottom < 80 || r.top > innerHeight - 80) fig.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      var sc = reg.closest('.scroller');
      if (sc) sc.scrollTo({ left: reg.offsetLeft + reg.offsetWidth / 2 - sc.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
      clearTimeout(timers[fid]); timers[fid] = setTimeout(function () { show(fid, false); }, 4000);
    });
  });
  $$('.dot').forEach(function (a) {
    a.addEventListener('mouseenter', function () { solo(a.dataset.for); });
    a.addEventListener('mouseleave', function () { show(a.dataset.for, false); });
    a.addEventListener('click', function () {
      var fid = a.dataset.for;
      clearTimeout(timers[fid]); show(fid, true);
      timers[fid] = setTimeout(function () { show(fid, false); }, 2500);
    });
  });
  // while a detail figure sits in the middle of the screen, outline where it is on the sticky image
  if ('IntersectionObserver' in window) {
    var auto = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var fid = e.target.dataset.fig;
        if (!e.target.closest('.exhibit.side') || innerWidth <= 980) return;
        if (e.isIntersecting) solo(fid); else show(fid, false);
      });
    }, { rootMargin: '-35% 0px -35% 0px' });
    $$('.detail[data-fig]').forEach(function (d) { if ($('.region[data-for="' + d.dataset.fig + '"]')) auto.observe(d); });
  }

  /* ---------- handscroll viewer: starts at the right end, read right to left ---------- */
  $$('.scroller').forEach(function (sc) {
    var toEnd = function () { sc.scrollLeft = sc.scrollWidth; };
    var img = $('img', sc);
    if (img.complete) toEnd(); else img.addEventListener('load', toEnd);
    var fig = sc.closest('.scroll-figure');
    $$('.sbtn', fig).forEach(function (b) {
      b.addEventListener('click', function () { sc.scrollBy({ left: +b.dataset.dir * sc.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' }); });
    });
    var down = null, moved = false;
    sc.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = { x: e.clientX, l: sc.scrollLeft }; moved = false; });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - down.x;
      if (Math.abs(dx) > 4) { moved = true; sc.classList.add('is-drag'); }
      sc.scrollLeft = down.l - dx;
    });
    window.addEventListener('pointerup', function () { down = null; sc.classList.remove('is-drag'); });
    sc.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  });

  /* ---------- progress bar and active nav ---------- */
  var bar = $('#progressBar');
  var links = $$('.topbar nav a');
  var targets = links.map(function (a) { return $(a.getAttribute('href')); });
  var nav = $('.topbar nav'), ticking = false, current = -1;
  function update() {
    ticking = false;
    var max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? clamp(scrollY / max, 0, 1) : 0) + ')';
    var line = innerHeight * 0.35, k = -1;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) k = i; });
    if (k !== current) {
      current = k;
      links.forEach(function (a, i) { a.classList.toggle('active', i === k); });
      var a = links[k];
      if (a) {   // keep the active tab visible on phones by scrolling only the nav bar
        var l = a.offsetLeft, r = l + a.offsetWidth;
        if (l < nav.scrollLeft || r > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = l - 16;
      }
    }
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();

  /* ---------- lightbox: zoom, drag, pinch, magnifier (adapted from the group's template) ---------- */
  var el = $('#lb'), stage = $('#lbStage'), img = $('#lbImg');
  var cap = $('#lbCap'), desc = $('#lbDesc'), lens = $('#lbLens');
  var lensBtn = $('[data-act="lens"]', el), closeBtn = $('[data-act="close"]', el);
  var S = { s: 1, tx: 0, ty: 0, bw: 0, bh: 0, open: false, last: null, lens: false, src: '' };
  var pts = new Map(), moved2 = false, downTarget = null, pinch = null, lastTap = 0;
  var LENS_F = 2.5, LENS_R = 100;
  function maxScale() { return Math.max(4, S.bw ? (img.naturalWidth / S.bw) * 2 : 4); }
  function apply() {
    var mx = Math.max(0, (S.bw * S.s - stage.clientWidth) / 2), my = Math.max(0, (S.bh * S.s - stage.clientHeight) / 2);
    S.tx = clamp(S.tx, -mx, mx); S.ty = clamp(S.ty, -my, my);
    img.style.transform = 'translate(calc(-50% + ' + S.tx.toFixed(1) + 'px), calc(-50% + ' + S.ty.toFixed(1) + 'px)) scale(' + S.s.toFixed(4) + ')';
  }
  function layout(reset) {
    var sw = stage.clientWidth, sh = stage.clientHeight, nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !sw) return;
    var p = Math.min(sw, sh) * 0.04;
    var k = Math.min((sw - 2 * p) / nw, (sh - 2 * p) / nh);
    S.bw = nw * k; S.bh = nh * k;
    img.style.width = S.bw + 'px'; img.style.height = S.bh + 'px';
    if (reset) { S.s = 1; S.tx = 0; S.ty = 0; }
    apply();
  }
  function zoomAt(f, cx, cy) {
    var s2 = clamp(S.s * f, 1, maxScale()), r = s2 / S.s;
    S.tx = cx - (cx - S.tx) * r; S.ty = cy - (cy - S.ty) * r; S.s = s2;
    apply();
  }
  function rel(e) { var b = stage.getBoundingClientRect(); return { x: e.clientX - b.left - b.width / 2, y: e.clientY - b.top - b.height / 2 }; }
  function setLens(on) {
    S.lens = on; lensBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    stage.classList.toggle('is-lens', on); lens.hidden = true;
    if (on) layout(true);
  }
  function open(btn) {
    S.last = btn; S.open = true; S.src = btn.dataset.src;
    cap.textContent = btn.dataset.cap || ''; desc.textContent = btn.dataset.desc || '';
    img.alt = ($('img', btn) || {}).alt || '';
    img.style.width = '0px';
    img.onload = function () { layout(true); };
    img.src = S.src;
    el.hidden = false; document.body.classList.add('is-locked');
    setLens(false);
    if (img.complete && img.naturalWidth) layout(true);
    closeBtn.focus();
  }
  function close() {
    if (!S.open) return;
    S.open = false; el.hidden = true; document.body.classList.remove('is-locked');
    pts.clear(); stage.classList.remove('is-drag');
    if (S.last && S.last.focus) S.last.focus({ preventScroll: true });
  }
  $$('.zoom').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); open(b); }); });
  $('.lb__tools', el).addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'close') close();
    else if (act === 'in') { if (S.lens) setLens(false); zoomAt(1.5, 0, 0); }
    else if (act === 'out') { if (S.lens) setLens(false); zoomAt(1 / 1.5, 0, 0); }
    else if (act === 'reset') { setLens(false); layout(true); }
    else if (act === 'lens') setLens(!S.lens);
  });
  stage.addEventListener('wheel', function (e) { e.preventDefault(); if (S.lens) return; var p = rel(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y); }, { passive: false });
  stage.addEventListener('pointerdown', function (e) {
    if (S.lens && e.pointerType === 'mouse') { if (e.target === stage) close(); return; }
    downTarget = e.target;
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) moved2 = false;
    if (pts.size === 2) { var a = Array.from(pts.values()); pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, s: S.s }; moved2 = true; }
    stage.classList.add('is-drag');
  });
  stage.addEventListener('pointermove', function (e) {
    var p = pts.get(e.pointerId);
    if (!p) { if (S.lens && e.pointerType === 'mouse') moveLens(e); return; }
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) { if (Math.abs(dx) + Math.abs(dy) > 2) moved2 = true; S.tx += dx; S.ty += dy; apply(); }
    else if (pts.size === 2 && pinch) {
      var a = Array.from(pts.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, b = stage.getBoundingClientRect();
      zoomAt((pinch.s * d / pinch.d) / S.s, (a[0].x + a[1].x) / 2 - b.left - b.width / 2, (a[0].y + a[1].y) / 2 - b.top - b.height / 2);
    }
  });
  function up(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size) return;
    stage.classList.remove('is-drag');
    if (moved2) return;
    if (downTarget === stage) { close(); return; }
    var now = Date.now();
    if (now - lastTap < 320) { var p = rel(e); if (S.s > 1.05) layout(true); else zoomAt(2.5, p.x, p.y); lastTap = 0; }
    else lastTap = now;
  }
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', function () { lens.hidden = true; });
  function moveLens(e) {
    var r = img.getBoundingClientRect(), b = stage.getBoundingClientRect();
    var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) { lens.hidden = true; return; }
    lens.hidden = false;
    lens.style.left = (e.clientX - b.left) + 'px'; lens.style.top = (e.clientY - b.top) + 'px';
    lens.style.backgroundImage = 'url("' + S.src + '")';
    lens.style.backgroundSize = (r.width * LENS_F) + 'px ' + (r.height * LENS_F) + 'px';
    lens.style.backgroundPosition = (-((e.clientX - r.left) * LENS_F - LENS_R)) + 'px ' + (-((e.clientY - r.top) * LENS_F - LENS_R)) + 'px';
  }
  document.addEventListener('keydown', function (e) {
    if (!S.open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === '+' || e.key === '=') zoomAt(1.4, 0, 0);
    else if (e.key === '-' || e.key === '_') zoomAt(1 / 1.4, 0, 0);
    else if (e.key === '0') layout(true);
    else if (e.key === 'ArrowLeft') { S.tx += 60; apply(); }
    else if (e.key === 'ArrowRight') { S.tx -= 60; apply(); }
    else if (e.key === 'ArrowUp') { S.ty += 60; apply(); }
    else if (e.key === 'ArrowDown') { S.ty -= 60; apply(); }
    else if (e.key === 'Tab') {
      var f = $$('.lb__tools button', el).filter(function (b) { return b.offsetParent !== null; });
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (f.indexOf(document.activeElement) === -1) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', function () { if (S.open) layout(false); });
})();

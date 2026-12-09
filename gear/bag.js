/* /gear/ hub v3 · interactive bag (vanilla, no dependencies). Sheet with focus trap, zoom lightbox, rail scroll-spy, mask reveal, sketch loops. No URL is touched. */
(function () {
  var d = document, w = window, $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)'), hasIO = 'IntersectionObserver' in w;
  var sheet = $('#sheet'), lb = $('#lb'), opener = null, lbOpener = null;
  var FOC = 'a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])';
  function trap(e, box) {
    if (e.key !== 'Tab') return;
    var f = $$(FOC, box).filter(function (x) { return x.offsetParent !== null || x === d.activeElement; });
    if (!f.length) { e.preventDefault(); return; }
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (d.activeElement === a || d.activeElement === box)) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); }
  }
  /* sheet */
  function openSheet(id, from) {
    var t = d.getElementById('t-' + id); if (!t || !sheet) return;
    opener = from; var body = $('.sheet__body', sheet); body.innerHTML = ''; body.appendChild(t.content.cloneNode(true));
    sheet.hidden = false; d.documentElement.classList.add('is-locked');
    requestAnimationFrame(function () { sheet.classList.add('is-open'); $('.sheet__panel', sheet).focus(); });
  }
  function closeSheet() {
    if (!sheet || sheet.hidden) return;
    sheet.classList.remove('is-open'); sheet.hidden = true; d.documentElement.classList.remove('is-locked');
    if (opener) opener.focus();
  }
  d.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { openSheet(o.getAttribute('data-open'), o); return; }
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    var z = e.target.closest('[data-zoom]'); if (z) { openLb(z); return; }
    if (e.target.closest('[data-lbclose]')) closeLb();
    var zb = e.target.closest('[data-z]'); if (zb) zoomBy(zb.getAttribute('data-z') > 0 ? 1.4 : 1 / 1.4);
  });
  /* lightbox: wheel, drag, pinch, keys */
  var img = lb && $('img', lb), S = 1, X = 0, Y = 0, pts = {}, p0 = 0, s0 = 1;
  function paint() { img.style.transform = 'translate(' + X + 'px,' + Y + 'px) scale(' + S + ')'; }
  function zoomBy(f) { S = Math.min(5, Math.max(1, S * f)); if (S === 1) { X = Y = 0; } paint(); }
  function openLb(btn) {
    lbOpener = btn; img.src = btn.getAttribute('data-zoom'); img.alt = btn.getAttribute('data-alt') || '';
    S = 1; X = Y = 0; paint(); lb.hidden = false; lb.focus();
  }
  function closeLb() { if (lb.hidden) return; lb.hidden = true; img.removeAttribute('src'); if (lbOpener) lbOpener.focus(); }
  if (lb) {
    lb.addEventListener('wheel', function (e) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    lb.addEventListener('dblclick', function () { S = S > 1 ? 1 : 2.5; if (S === 1) X = Y = 0; paint(); });
    lb.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY }; lb.setPointerCapture(e.pointerId); p0 = 0; s0 = S; });
    lb.addEventListener('pointermove', function (e) {
      var p = pts[e.pointerId]; if (!p) return; var ids = Object.keys(pts);
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]]; p.x = e.clientX; p.y = e.clientY;
        var dist = Math.hypot(a.x - b.x, a.y - b.y); if (!p0) p0 = dist; S = Math.min(5, Math.max(1, s0 * dist / p0)); paint();
      } else if (S > 1) { X += e.clientX - p.x; Y += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; paint(); }
    });
    var up = function (e) { delete pts[e.pointerId]; };
    lb.addEventListener('pointerup', up); lb.addEventListener('pointercancel', up);
  }
  d.addEventListener('keydown', function (e) {
    if (lb && !lb.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeLb(); } else if (e.key === '+' || e.key === '=') zoomBy(1.4); else if (e.key === '-') zoomBy(1 / 1.4);
      else if (S > 1 && e.key.indexOf('Arrow') === 0) { e.preventDefault(); var s = 40; if (e.key === 'ArrowLeft') X += s; if (e.key === 'ArrowRight') X -= s; if (e.key === 'ArrowUp') Y += s; if (e.key === 'ArrowDown') Y -= s; paint(); }
      else trap(e, lb);
      return;
    }
    if (sheet && !sheet.hidden) { if (e.key === 'Escape') closeSheet(); else trap(e, $('.sheet__panel', sheet)); }
  });
  /* rail scroll-spy + mask reveal + sketch loops */
  var links = $$('.rail a'), map = {};
  links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
  if (hasIO) {
    var cur = null;
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { var id = e.target.id; if (map[id]) { if (cur) cur.removeAttribute('aria-current'); cur = map[id]; cur.setAttribute('aria-current', 'true'); } } });
    }, { rootMargin: '-35% 0px -55% 0px' });
    $$('main section[id]').forEach(function (s) { spy.observe(s); });
    var mio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); mio.unobserve(e.target); } }); }, { threshold: 0.2 });
    $$('[data-mask]').forEach(function (m) { mio.observe(m); });
    var sio = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-view', e.isIntersecting); }); }, { threshold: 0.3 });
    $$('[data-sketch]').forEach(function (f) { sio.observe(f); });
  } else { $$('[data-mask]').forEach(function (m) { m.classList.add('is-in'); }); }
  $$('[data-sketch-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.closest('[data-sketch]'), p = f.classList.toggle('is-held'); b.setAttribute('aria-pressed', p); b.textContent = p ? 'Play' : 'Pause'; b.setAttribute('aria-label', p ? 'Play animation' : 'Pause animation');
    });
  });
  /* picks filter pills */
  var pills = $('[data-pills]'), tiles = $$('[data-ptiles] .ptile'), st = $('[data-pill-status]');
  if (pills && tiles.length) {
    pills.hidden = false;
    pills.addEventListener('click', function (e) {
      var b = e.target.closest('[data-filter]'); if (!b) return;
      var k = b.getAttribute('data-filter'), n = 0;
      $$('[data-filter]', pills).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      tiles.forEach(function (t) { var on = k === 'all' || t.getAttribute('data-cat') === k; t.hidden = !on; if (on) n++; });
      if (st) st.textContent = 'Showing ' + n + ' of ' + tiles.length + ' picks' + (k === 'all' ? '' : ': ' + b.textContent);
    });
  }
})();

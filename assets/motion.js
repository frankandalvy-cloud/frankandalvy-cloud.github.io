/* Last Light · motion.js (vanilla, no dependencies; load with defer)
   1 reveal: IntersectionObserver class toggle, once
   2 tracer: the shot starts where the H1's first row ends and lands on an art-directed spot in the photo (the dealt moment)
   3 loops: muted video plays only in view; visible pause button; never autoplays under reduced motion or Save-Data
   4 sticky bar: phones, shown once the hero has scrolled away
   Reduced motion is checked live (matchMedia change). No URL is ever touched here. */
(function () {
  var d = document, w = window, root = d.documentElement;
  root.classList.add('js');
  var mq = w.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = mq.matches;
  var hasIO = 'IntersectionObserver' in w;
  var conn = navigator.connection;
  var saveData = !!(conn && conn.saveData);

  /* 1 reveal */
  var reveals = [].slice.call(d.querySelectorAll('[data-reveal]'));
  function revealAll() { reveals.forEach(function (el) { el.classList.add('is-in'); }); }
  if (reduced || !hasIO) revealAll();
  else {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) { rio.observe(el); });
  }

  /* 2 tracer: the shot starts where the headline ends and lands on a real spot in the photo.
     Launch: just after the last letter of the H1's first row (wide, type on the photo) or on the photo's bottom edge
     above that letter (stacked: the path never crosses the seam or touches type). Landing: data-land-wide / data-land-tall
     = "x y" as fractions of the photo itself (art-directed per photo), mapped through object-fit: cover. */
  var svg = d.querySelector('[data-tracer]');
  function pair(v) { var a = (v || '').split(/\s+/).map(parseFloat); return a.length === 2 && !isNaN(a[0]) && !isNaN(a[1]) ? a : null; }
  function fitTracer() {
    if (!svg) return;
    var hero = svg.closest('.hero'), target = d.querySelector(svg.getAttribute('data-tracer'));
    var media = hero && hero.querySelector('.hero__media'), img = media && media.querySelector('img');
    if (!hero || !target || !img || !img.naturalWidth) return;
    var src = media.querySelector('source'), wide = !!(src && w.matchMedia(src.media).matches);
    var land = pair(svg.getAttribute(wide ? 'data-land-wide' : 'data-land-tall'));
    if (!land) return;
    var h = hero.getBoundingClientRect(), m = media.getBoundingClientRect();
    var W = Math.round(h.width), H = Math.round(h.height);
    var mL = m.left - h.left, mT = m.top - h.top, mW = m.width, mH = m.height, mB = mT + mH;
    // where the photo point lands on screen (object-fit: cover + the computed object-position)
    var pos = w.getComputedStyle(img).objectPosition.split(' ').map(parseFloat);
    var k = Math.max(mW / img.naturalWidth, mH / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k;
    var E = [mL + (mW - dw) * pos[0] / 100 + land[0] * dw, mT + (mH - dh) * pos[1] / 100 + land[1] * dh];
    E = [Math.min(Math.max(E[0], mL + mW * 0.08), mL + mW * 0.92), Math.min(Math.max(E[1], mT + mH * 0.15), mB - mH * 0.2)];
    // first rendered row of the H1's first line
    var first = target.querySelector('.line') || target, r = d.createRange();
    r.selectNodeContents(first);
    var row = r.getClientRects()[0] || r.getBoundingClientRect();
    var fs = parseFloat(w.getComputedStyle(target).fontSize) || 48;
    var tf = w.getComputedStyle(first).transform, ty = 0;  // the entrance may still be lifting the line: measure its resting place
    if (tf && tf !== 'none' && w.DOMMatrix) ty = new DOMMatrix(tf).m42;
    var overlay = w.getComputedStyle(media).position === 'absolute';
    var S = overlay
      ? [row.right - h.left + fs * 0.3, row.bottom - ty - h.top - fs * 0.42]   // a ball sitting on the baseline, one gap after the last letter
      : [row.right - h.left - fs * 0.25, mB - 2];                         // stacked: on the photo's bottom edge, above that letter
    S[0] = Math.min(Math.max(S[0], mL + 12), mL + mW - 12);
    var A = [S[0] + (E[0] - S[0]) * 0.72, Math.max(mT + (E[1] - mT) * 0.3, mT + mH * 0.08)];  // apex high, near the landing (down the line)
    var f = function (n) { return Math.round(n * 10) / 10; };
    var dPath = 'M' + f(S[0]) + ' ' + f(S[1]) +
      ' C' + f(S[0] + (A[0] - S[0]) * 0.1) + ' ' + f(S[1] - (S[1] - A[1]) * 0.62) + ' ' + f(A[0] - (A[0] - S[0]) * 0.36) + ' ' + f(A[1]) + ' ' + f(A[0]) + ' ' + f(A[1]) +
      ' C' + f(A[0] + (E[0] - A[0]) * 0.5) + ' ' + f(A[1]) + ' ' + f(E[0]) + ' ' + f(E[1] - (E[1] - A[1]) * 0.5) + ' ' + f(E[0]) + ' ' + f(E[1]);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    [].forEach.call(svg.querySelectorAll('path'), function (p) { p.setAttribute('d', dPath); });
    svg.classList.add('is-fit');
  }
  var raf = 0;
  function queueFit() { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitTracer); }
  if (svg) {
    fitTracer();
    w.addEventListener('resize', queueFit);
    var heroImg = d.querySelector('.hero__media img');
    if (heroImg) heroImg.addEventListener('load', queueFit);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(queueFit);
  }

  /* 3 loops */
  var loops = [].slice.call(d.querySelectorAll('[data-loop]')).map(function (fig) {
    var v = fig.querySelector('video'), b = fig.querySelector('[data-loop-toggle]');
    var label = b && b.querySelector('.loop__text');
    var st = { fig: fig, v: v, userPaused: false, inView: false };
    function show(playing) {
      fig.classList.toggle('is-paused', !playing);
      if (label) label.textContent = playing ? 'Pause' : 'Play';
      if (b) b.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    }
    st.play = function () { var p = v.play(); if (p && p.catch) p.catch(function () { show(false); }); show(true); };
    st.pause = function () { v.pause(); show(false); };
    st.sync = function () {
      if (!st.userPaused && st.inView && !reduced && !saveData) st.play(); else st.pause();
    };
    if (b) b.addEventListener('click', function () {
      if (v.paused) { st.userPaused = false; st.play(); } else { st.userPaused = true; st.pause(); }
    });
    show(false);
    return st;
  });
  if (loops.length) {
    if (hasIO) {
      var lio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          loops.forEach(function (st) { if (st.fig === e.target) { st.inView = e.isIntersecting; st.sync(); } });
        });
      }, { threshold: 0.25 });
      loops.forEach(function (st) { lio.observe(st.fig); });
    }
  }

  /* 4 sticky bar */
  var bar = d.querySelector('[data-stickybar]');
  var heroEl = d.querySelector('.hero');
  if (bar && heroEl && hasIO) {
    d.body.classList.add('has-stickybar');
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      bar.classList.toggle('is-shown', !e.isIntersecting && e.boundingClientRect.top < 0);
    }).observe(heroEl);
  }

  /* live reduced-motion changes */
  var onChange = function (e) {
    reduced = e.matches;
    if (reduced) revealAll();
    loops.forEach(function (st) { st.sync(); });
  };
  if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
})();

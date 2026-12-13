// The list is usable as plain HTML. Its labels, images and built links also drive the stage.
(() => {
  'use strict';
  const rows = [...document.querySelectorAll('.rack li')];
  if (!rows.length) return;
  const select = selector => document.querySelector(selector);
  const studio = select('.studio');
  const stage = select('.stage');
  const photo = stage.querySelector('.object');
  const zone = stage.querySelector('.turn-zone');
  const drive = stage.querySelector('.drive');
  const spin = stage.querySelector('.spin');
  const hint = stage.querySelector('.hint');
  const angle = stage.querySelector('.angle-count');
  const progress = stage.querySelector('.angle-track');
  const zoom = stage.querySelector('.zoom');
  const status = stage.querySelector('.status');
  const alternate = stage.querySelector('.bag-media-toggle');
  const ironDetail = stage.querySelector('.iron-detail');
  const video = stage.querySelector('.bag-clip');
  const rail = studio.querySelector('.rail');
  const track = rail.querySelector('.thumbs');
  const caption = studio.querySelector('.caption');
  const action = studio.querySelector('.buy');
  const disclosure = studio.querySelector('.affiliate');
  const title = studio.querySelector('.item-title');
  const make = studio.querySelector('.item-make');
  const groups = studio.querySelector('.map-groups');
  const pins = [...studio.querySelectorAll('.map-point')];
  const stepper = studio.querySelector('.item-step');
  const position = stepper.querySelector('.position');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const sources = new Map();
  let current = 0;
  let frame = 0;
  let last = 0;
  let timer;
  let player = '';
  let playback = 0;
  let contact;
  let entryX;
  let failed = false;

  const pad = number => String(number).padStart(2, '0');
  const members = group => rows.filter(row => row.dataset.group === group);
  const matchesPin = (pin, row) => pin.dataset.piece
    ? pin.dataset.piece === row.dataset.piece
    : pin.dataset.group === row.dataset.group;

  photo.addEventListener('load', () => {
    if (photo.currentSrc === photo.src) photo.hidden = false;
  });

  const usesFilmedViews = () => stage.dataset.view === 'filmed';

  function stop() {
    clearTimeout(timer);
    playback++;
    player = '';
    spin.classList.remove('playing');
    spin.setAttribute('aria-label', usesFilmedViews() ? 'Play filmed views' : 'Play turn');
  }

  function updateHint() {
    const action = usesFilmedViews() ? 'inspect' : 'turn';
    const gesture = fine.matches && !reduced.matches ? 'Hover' : 'Drag';
    hint.textContent = zone.matches(':focus-visible') ? '← → to ' + action : gesture + ' to ' + action;
  }

  function setZoom(on) {
    stage.classList.toggle('zoomed', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.querySelector('span').textContent = on ? 'Zoom out' : 'Look closer';
  }
  zoom.addEventListener('click', () => setZoom(!stage.classList.contains('zoomed')));

  // Fetch only after interaction. An unsuccessful decode never replaces a good still.
  function load(path) {
    if (!sources.has(path)) {
      const image = new Image();
      image.src = path;
      sources.set(path, image.decode().then(() => image).catch(() => null));
    }
    return sources.get(path);
  }

  function picture(index) {
    const row = rows[current];
    if (!index) return row.dataset.poster || row.querySelector('img').src;
    return 'media/studio/' + row.dataset.prefix + pad(index) + '.webp';
  }

  // Residual movement in the handheld recording, as percentages of the source canvas.
  // Correct the framing while retaining the real turn of the head and shaft.
  const spiderAlignment = [
    [0,0], [-4,-10], [0,-4], [4,2], [6,0], [8,-5], [11,-12],
    [10,-17], [5,-21], [1,-19], [0,-18], [-2,-19], [-1,-19]
  ];

  function show(index) {
    const selected = current;
    frame = Math.max(0, Math.min(index, last));
    zone.setAttribute('aria-valuenow', frame);
    zone.setAttribute('aria-valuetext', 'Angle ' + (frame + 1) + ' of ' + (last + 1));
    angle.textContent = pad(frame + 1) + ' / ' + pad(last + 1);
    progress.style.setProperty('--turn', (frame + 1) / (last + 1));
    const expected = frame;
    load(picture(expected)).then(image => {
      if (current !== selected || frame !== expected) return;
      if (!image) {
        stop();
        failed = true;
        drive.hidden = zone.hidden = true;
        photo.style.translate = 'none';
        const row = rows[selected];
        const fallbackPaths = expected ? [picture(0), row.dataset.backup] :
          [row.dataset.backup || row.querySelector('img').src];
        recoverPhoto(selected, fallbackPaths);
        return;
      }
      if (rows[selected].dataset.piece === 'putter') {
        const [x, y] = spiderAlignment[expected] || [0, 0];
        photo.style.translate = x + '% ' + y + '%';
      }
      photo.src = image.src;
    });
  }

  async function recoverPhoto(selected, paths) {
    const candidates = [...new Set(paths.filter(Boolean))];
    for (const path of candidates) {
      const image = await load(path);
      if (current !== selected) return;
      if (!image) continue;
      stage.dataset.fallback = String(path === rows[selected].dataset.backup);
      photo.src = image.src;
      status.textContent = 'Only the still photo is available.';
      return;
    }
    photo.hidden = true;
    status.textContent = 'This club image is unavailable.';
  }

  async function play(mode) {
    stop();
    if (!last || failed) return;
    const id = playback;
    const delay = usesFilmedViews() ? 390 : 115;
    player = mode;
    spin.classList.add('playing');
    spin.setAttribute('aria-label', usesFilmedViews() ? 'Pause filmed views' : 'Pause turn');
    await Promise.all(Array.from({length:last}, (_, index) => load(picture(index + 1))));
    if (id !== playback) return;
    if (frame === last) show(0);
    function step() {
      if (frame === last) return stop();
      show(frame + 1);
      timer = setTimeout(step, delay);
    }
    timer = setTimeout(step, usesFilmedViews() ? delay : 65);
  }

  spin.addEventListener('click', () => player ? stop() : play('explicit'));
  zone.addEventListener('focus', updateHint);
  zone.addEventListener('blur', updateHint);
  zone.addEventListener('keydown', event => {
    const steps = { ArrowLeft:frame-1, ArrowRight:frame+1, ArrowDown:frame-1, ArrowUp:frame+1, Home:0, End:last };
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      spin.click();
    } else if (Object.hasOwn(steps, event.key)) {
      event.preventDefault();
      stop();
      show(steps[event.key]);
    }
  });

  function canHover(event) {
    return event.pointerType === 'mouse' && fine.matches && !reduced.matches;
  }
  zone.addEventListener('pointerenter', event => {
    if (!canHover(event) || player === 'explicit') return;
    entryX = event.clientX;
    play('hover');
  });
  zone.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stop();
    zone.setPointerCapture(event.pointerId);
    contact = { id:event.pointerId, start:event.clientX, initial:frame };
  });
  zone.addEventListener('pointermove', event => {
    const rect = zone.getBoundingClientRect();
    if (contact && contact.id === event.pointerId) {
      const delta = (event.clientX - contact.start) / (rect.width * .6);
      show(Math.round(contact.initial + delta * last));
    } else if (canHover(event) && player !== 'explicit') {
      // A stationary pointer plays a short turn. Horizontal movement takes control.
      if (player === 'hover' && Math.abs(event.clientX - entryX) < 7) return;
      stop();
      show(Math.round((event.clientX - rect.left) / rect.width * last));
    }
  });
  zone.addEventListener('lostpointercapture', () => { contact = null; });
  zone.addEventListener('pointerleave', () => {
    if (player === 'hover') stop();
  });
  // The timeline is a pointer shortcut to the same keyboard-accessible angle slider.
  function seek(event) {
    const rect = progress.getBoundingClientRect();
    show(Math.round((event.clientX - rect.left) / rect.width * last));
  }
  progress.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stop();
    progress.setPointerCapture(event.pointerId);
    seek(event);
  });
  progress.addEventListener('pointermove', event => {
    if (progress.hasPointerCapture(event.pointerId)) seek(event);
  });
  reduced.addEventListener('change', () => { stop(); updateHint(); });
  fine.addEventListener('change', updateHint);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  function reveal(button) {
    const box = button.getBoundingClientRect();
    const strip = track.getBoundingClientRect();
    if (box.left < strip.left - 1) track.scrollLeft += box.left - strip.left;
    else if (box.right > strip.right + 1) track.scrollLeft += box.right - strip.right;
  }

  // A category steps through its own members. The rail still traverses the full bag.
  function stepInGroup(by) {
    const row = rows[current];
    const items = members(row.dataset.group);
    const target = (items.indexOf(row) + by + items.length) % items.length;
    choose(rows.indexOf(items[target]));
  }

  function describe(row) {
    const label = row.querySelector('.preview').textContent;
    const line = label.match(/^(TaylorMade|Titleist|Bushnell|Vokey|Scotty Cameron) (.+)$/);
    make.textContent = line ? line[1] : row.dataset.name;
    title.textContent = line ? line[2] : label;
    if (row.dataset.piece === 'headcover') {
      make.textContent = row.dataset.detail;
      title.textContent = 'Spider headcover';
    } else if (row.dataset.piece === 'pitching-wedge' || row.dataset.piece === 'alignment-stick-covers') {
      make.textContent = row.dataset.detail;
      title.textContent = row.dataset.name;
    }
    const items = members(row.dataset.group);
    position.textContent = (items.indexOf(row) + 1) + ' / ' + items.length;
    for (const group of groups.querySelectorAll('button')) {
      group.setAttribute('aria-pressed', String(group.dataset.group === row.dataset.group));
    }
    for (const pin of pins) pin.setAttribute('aria-pressed', String(matchesPin(pin, row)));
  }

  function showAlternate(isOpen) {
    const row = rows[current];
    const isIron = row.dataset.group === 'irons';
    const hasClip = !!row.dataset.clip;
    alternate.hidden = !isIron && !hasClip;
    alternate.setAttribute('aria-pressed', String(isOpen));
    alternate.textContent = isIron
      ? (isOpen ? 'Back to filmed views' : 'See the full iron set')
      : (isOpen ? 'Back to turn' : 'Watch original footage');
    ironDetail.hidden = !isOpen || !isIron;
    video.hidden = !isOpen || !hasClip;
    stage.classList.toggle('show-alternate', isOpen);
    if (isIron && isOpen && !ironDetail.firstElementChild.hasAttribute('src')) {
      ironDetail.firstElementChild.src = 'media/studio/irons-in-bag.webp';
    }
    if (isOpen) stop();
    if (hasClip && isOpen) {
      video.src = row.dataset.clip;
      video.setAttribute('aria-label', 'Original footage of ' + row.dataset.name.toLowerCase());
    } else if (video.hasAttribute('src')) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    zone.hidden = drive.hidden = !last || failed || isOpen;
    zoom.hidden = !!last || isOpen;
    setZoom(false);
  }

  alternate.addEventListener('click', () => showAlternate(alternate.getAttribute('aria-pressed') !== 'true'));

  function choose(index) {
    contact = null;
    failed = false;
    current = (index + rows.length) % rows.length;
    const row = rows[current];
    last = Number(row.dataset.count || 1) - 1;
    status.textContent = '';
    stage.dataset.piece = row.dataset.piece;
    stage.dataset.view = row.dataset.view || '';
    delete stage.dataset.fallback;
    stop();
    photo.alt = row.querySelector('.preview').textContent;
    photo.style.translate = 'none';
    const poster = new URL(picture(0), document.baseURI).href;
    // Clear the outgoing photo while the new club's poster loads.
    photo.hidden = photo.currentSrc !== poster || !photo.naturalWidth;
    if (photo.src !== poster) photo.src = poster;
    showAlternate(false);
    zone.setAttribute('aria-label', photo.alt + ' angle');
    zone.setAttribute('aria-valuemax', last);
    show(0);
    updateHint();
    describe(row);
    caption.textContent = row.querySelector('.note').textContent;
    const cta = row.querySelector('.buy')?.cloneNode(true);
    if (cta) cta.querySelector('a').dataset.gtgSlot = 'hero';
    action.replaceChildren(...(cta?.childNodes || []));
    action.hidden = disclosure.hidden = !cta;
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === current));
      button.tabIndex = i === current ? 0 : -1;
    });
    reveal(buttons[current]);
  }

  const buttons = rows.map((row, index) => {
    const label = row.querySelector('figcaption').textContent;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.piece = row.dataset.piece;
    button.setAttribute('aria-label', label + ', ' + (index + 1) + ' of ' + rows.length);
    const number = document.createElement('i');
    number.textContent = pad(index + 1);
    const name = document.createElement('span');
    name.textContent = row.dataset.name;
    const detail = document.createElement('small');
    detail.textContent = row.dataset.detail;
    name.append(detail);
    const thumb = row.querySelector('.thumb').cloneNode(true);
    button.append(number, thumb, name);
    button.addEventListener('click', () => choose(index));
    button.addEventListener('keydown', event => {
      const steps = { ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:rows.length-1 };
      if (!Object.hasOwn(steps, event.key)) return;
      event.preventDefault();
      choose(steps[event.key]);
      buttons[current].focus({ preventScroll:true });
    });
    track.append(button);

    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'preview';
    preview.setAttribute('aria-label', 'View ' + label + ' in the bag');
    preview.append(row.querySelector('.thumb'), document.createTextNode(label));
    preview.addEventListener('click', () => {
      choose(index);
      history.replaceState(history.state, '', '#' + studio.id);
      studio.scrollIntoView({block:'start'});
      studio.focus({ preventScroll:true });
    });
    row.querySelector('figure').replaceWith(preview);
    return button;
  });

  rail.querySelector('.prev').addEventListener('click', () => choose(current - 1));
  rail.querySelector('.next').addEventListener('click', () => choose(current + 1));
  const jump = studio.querySelector('.to-list');
  jump.firstChild.textContent = 'See all ' + rows.length + ' items ';
  rail.hidden = false;
  const browse = select('.bag-browse');
  const filters = [...browse.querySelectorAll('button')];
  const count = browse.querySelector('.bag-count');
  for (const filter of filters) {
    const group = filter.dataset.filter;
    const first = rows.findIndex(row => row.dataset.group === group);
    if (first < 0) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.group = group;
    button.textContent = filter.textContent;
    button.setAttribute('aria-controls', 'bag-viewer');
    button.addEventListener('click', () => choose(first));
    groups.append(button);
  }
  for (const pin of pins) {
    const first = rows.findIndex(row => matchesPin(pin, row));
    if (first < 0) continue;
    pin.addEventListener('click', () => choose(first));
    pin.hidden = false;
  }
  stepper.querySelector('.back').addEventListener('click', () => stepInGroup(-1));
  stepper.querySelector('.forward').addEventListener('click', () => stepInGroup(1));
  groups.hidden = stepper.hidden = false;
  const expand = select('.bag-expand');
  const featuredCount = 6;
  function filterBag(group, all = true) {
    let matches = 0;
    rows.forEach((row, index) => {
      row.hidden = group === 'all' ? !all && index >= featuredCount : row.dataset.group !== group;
      if (!row.hidden) matches++;
    });
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.filter === group));
    count.textContent = all ? matches + ' items' : 'Showing ' + matches + ' of ' + rows.length;
    expand.hidden = all || group !== 'all';
  }
  filters.forEach(button => button.addEventListener('click', () => filterBag(button.dataset.filter)));
  expand.textContent = 'Show all ' + rows.length + ' items';
  expand.addEventListener('click', () => {
    filterBag('all');
    rows[featuredCount]?.querySelector('.preview').focus();
  });
  for (const link of document.querySelectorAll('a[href="#gear-list"]')) {
    link.addEventListener('click', () => filterBag('all'));
  }
  filterBag('all', location.hash === '#gear-list');
  browse.hidden = false;
  choose(0);
})();

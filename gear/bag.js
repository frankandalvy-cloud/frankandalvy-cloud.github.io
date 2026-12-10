(() => {
  "use strict";

  const page = document.querySelector(".gv4");
  const main = page.querySelector("main");
  const header = page.querySelector("header");
  const hero = page.querySelector(".gv4-hero");
  const scene = page.querySelector("[data-scene]");
  const chapters = [...page.querySelectorAll("[data-chapter]")];
  const progressNav = page.querySelector(".gv4-chapter-progress");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const connection = navigator.connection;
  const allowMotion = () => !reduced.matches && !connection?.saveData;
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const mediaRoot = "/gear/media/v4/";
  const dialog = page.querySelector(".gv4-dialog");
  const dialogMedia = dialog.querySelector("[data-dialog-media]");
  const players = new Map();
  let openedFrom;
  let dialogPlayer;
  let loaded = document.readyState === "complete";

  function missingPoster(image) {
    if (image.srcset && image.currentSrc !== image.src) {
      image.removeAttribute("srcset");
    } else {
      image.hidden = true;
    }
  }
  page.addEventListener("error", (event) => {
    if (event.target instanceof HTMLImageElement) missingPoster(event.target);
  }, true);
  page.addEventListener("load", (event) => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = false;
  }, true);
  for (const image of page.querySelectorAll("img")) {
    if (image.complete && !image.naturalWidth) missingPoster(image);
  }

  function supportsHeroAlpha(video) {
    try {
      const sample = document.createElement("canvas");
      sample.width = sample.height = 2;
      const context = sample.getContext("2d", { willReadFrequently: true });
      context.drawImage(video, 0, 0, 2, 2);
      const pixels = context.getImageData(0, 0, 2, 2).data;
      return [3, 7, 11, 15].some((channel) => pixels[channel] < 255);
    } catch {
      return false;
    }
  }

  function connectPlayer(frame) {
    const template = frame.querySelector("[data-video]");
    const video = template.content.querySelector("video").cloneNode(true);
    const control = frame.querySelector("[data-play]");
    const insideHero = hero.contains(frame);
    const pick = frame.closest(".gv4-pick");
    const player = { video, control, pick, insideHero, visible: false, manual: false };
    const title = video.getAttribute("aria-label");
    const sources = [...video.querySelectorAll("source")];
    let requested = false;
    let ready = false;
    let failed = false;

    function pause() {
      video.pause();
      if (pick) {
        video.classList.remove("gv4-playing");
        if (ready) video.currentTime = 0;
      }
    }

    function play() {
      if (failed || (insideHero && !loaded) || document.hidden || (dialog.open && !dialog.contains(frame))) return;
      if (!requested) {
        requested = true;
        template.after(video);
        video.load();
      }
      video.hidden = false;
      video.play().catch(() => {
        if (!video.error) return;
        video.classList.remove("gv4-playing");
      });
    }

    function update() {
      if (!player.visible || document.hidden || dialog.open && !dialog.contains(frame)) {
        pause();
      } else if (player.manual === true || (player.manual !== "paused" && !pick && allowMotion())) {
        play();
      }
    }

    player.play = play;
    player.pause = pause;
    player.update = update;
    video.removeAttribute("autoplay");
    control.textContent = "Play";
    control.setAttribute("aria-label", `Play video: ${title}`);
    control.hidden = false;
    control.addEventListener("click", () => {
      if (video.paused) {
        player.manual = true;
        if (pick) video.loop = false;
        play();
      } else {
        player.manual = "paused";
        pause();
      }
    });
    video.addEventListener("playing", () => {
      if (insideHero && !ready && !supportsHeroAlpha(video)) {
        usePoster();
        return;
      }
      ready = true;
      video.classList.add("gv4-playing");
      control.textContent = "Pause";
      control.setAttribute("aria-label", `Pause video: ${title}`);
    });
    video.addEventListener("pause", () => {
      control.textContent = "Play";
      control.setAttribute("aria-label", `Play video: ${title}`);
    });
    video.addEventListener("ended", () => {
      if (pick) {
        pause();
        player.manual = false;
      }
    });
    function usePoster() {
      failed = true;
      pause();
      video.classList.remove("gv4-playing");
      video.hidden = true;
      control.hidden = true;
    }
    video.addEventListener("error", usePoster);
    sources.at(-1)?.addEventListener("error", usePoster);
    return player;
  }

  const videoObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const player = players.get(entry.target);
      if (!player) continue;
      player.visible = entry.isIntersecting && entry.intersectionRatio >= 0.4;
      if (!player.visible && player.manual === true) player.manual = false;
      player.update();
    }
  }, { threshold: [0, 0.4] });

  for (const frame of main.querySelectorAll("[data-loop]")) {
    const player = connectPlayer(frame);
    players.set(frame, player);
    videoObserver.observe(frame);
  }

  function afterLoad() {
    loaded = true;
    for (const player of players.values()) {
      if (player.insideHero) player.update();
    }
  }
  if (!loaded) window.addEventListener("load", afterLoad, { once: true });

  const filter = page.querySelector(".gv4-filters");
  const tiles = [...page.querySelectorAll(".gv4-pick")];
  const mediaTiles = tiles.filter((tile) => tile.querySelector("[data-loop]"));
  const pickStatus = page.querySelector("[data-pick-status]");
  const dwell = new Map();
  const touched = new WeakSet();
  filter.hidden = false;

  function stopDwell(tile) {
    clearTimeout(dwell.get(tile));
    dwell.delete(tile);
  }

  const touchObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const tile = entry.target;
      stopDwell(tile);
      if (!entry.isIntersecting || entry.intersectionRatio < 0.6 || !allowMotion() || finePointer.matches || touched.has(tile)) continue;
      dwell.set(tile, setTimeout(() => {
        dwell.delete(tile);
        if (!allowMotion() || finePointer.matches || tile.hidden || document.hidden || dialog.open) return;
        const player = players.get(tile.querySelector("[data-loop]"));
        if (player.manual === "paused") return;
        touched.add(tile);
        player.video.loop = false;
        player.play();
      }, 400));
    }
  }, { threshold: [0, 0.6] });

  for (const tile of mediaTiles) {
    const player = players.get(tile.querySelector("[data-loop]"));
    function onFinePointer() {
      if (!finePointer.matches || !allowMotion() || player.manual === "paused") return;
      player.video.loop = true;
      player.play();
    }
    function stopPreview() {
      if (finePointer.matches && !tile.matches(":hover, :has(:focus-visible)") && player.manual !== true) player.pause();
    }
    tile.addEventListener("pointerenter", onFinePointer);
    tile.addEventListener("pointerleave", stopPreview);
    tile.addEventListener("focusin", () => {
      if (tile.querySelector(":focus-visible")) onFinePointer();
    });
    tile.addEventListener("focusout", () => queueMicrotask(stopPreview));
  }

  filter.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    for (const option of filter.children) option.setAttribute("aria-pressed", String(option === button));
    let count = 0;
    for (const tile of tiles) {
      tile.hidden = button.dataset.filter !== "all" && tile.dataset.cat !== button.dataset.filter;
      if (tile.hidden) {
        stopDwell(tile);
        players.get(tile.querySelector("[data-loop]"))?.pause();
      } else {
        count++;
      }
    }
    pickStatus.textContent = `${count} picks shown.`;
  });

  for (const button of main.querySelectorAll("[data-zoom]")) {
    if (typeof dialog.showModal !== "function") break;
    button.hidden = false;
    button.addEventListener("click", () => {
      const sourceFrame = button.closest("[data-loop]");
      const wedge = button.closest("[data-chapter]").id === "wedges";
      const detail = wedge && page.querySelector("#gv4-wedges-detail");
      const frame = (detail ? detail.content.firstElementChild : sourceFrame).cloneNode(true);
      frame.querySelector("[data-zoom]")?.remove();
      frame.querySelector("video")?.remove();
      openedFrom = button;
      dialogPlayer = connectPlayer(frame);
      dialog.querySelector("h2").textContent = dialogPlayer.video.getAttribute("aria-label");
      dialogMedia.replaceChildren(frame);
      dialogPlayer.visible = true;
      dialog.showModal();
      main.inert = header.inert = true;
      document.documentElement.classList.add("gv4-modal-open");
      for (const player of players.values()) player.update();
      dialogPlayer.update();
    });
  }

  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const buttons = [...dialog.querySelectorAll("button:not([hidden])")];
    if (event.shiftKey && document.activeElement === buttons[0] || !event.shiftKey && document.activeElement === buttons.at(-1)) {
      event.preventDefault();
      (event.shiftKey ? buttons.at(-1) : buttons[0]).focus();
    }
  });
  dialog.addEventListener("close", () => {
    dialogPlayer?.pause();
    dialogPlayer = undefined;
    dialogMedia.replaceChildren();
    main.inert = header.inert = false;
    document.documentElement.classList.remove("gv4-modal-open");
    openedFrom?.focus({ preventScroll: true });
    for (const player of players.values()) player.update();
  });

  const enter = new IntersectionObserver((entries) => {
    if (!allowMotion()) return;
    for (const entry of entries) {
      const locker = entry.target.matches(".gv4-locker");
      if (entry.intersectionRatio < (locker ? 0.2 : 0.25)) continue;
      entry.target.classList.add(locker ? "gv4-locker-enter" : "gv4-chapter-enter");
      enter.unobserve(entry.target);
    }
  }, { threshold: [0.2, 0.25] });
  const fontReady = document.fonts.load('900 64px "Archivo Condensed"', "IN THE BAG.").then((faces) => {
    if (faces.length) page.querySelectorAll(".gv4-display:not(.gv4-numeral)").forEach((item) => item.classList.add("gv4-archivo"));
  }).catch(() => {});
  Promise.all([fontReady, document.fonts.ready]).then(() => {
    if (allowMotion() && scrollY < innerHeight / 4) hero.classList.add("gv4-hero-enter");
  });

  // Key out only the black stage pixels so the opaque club can cover the desktop type.
  function canvasRenderer(canvas) {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false });
    if (!gl) {
      const context = canvas.getContext("2d");
      return context && ((bitmap) => context.drawImage(bitmap, 0, 0, canvas.width, canvas.height));
    }
    function shader(type, code) {
      const compiled = gl.createShader(type);
      gl.shaderSource(compiled, code);
      gl.compileShader(compiled);
      return compiled;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `
      attribute vec2 point;
      varying vec2 uv;
      void main() {
        uv = vec2((point.x + 1.0) * .5, (1.0 - point.y) * .5);
        gl_Position = vec4(point, 0.0, 1.0);
      }`));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform sampler2D frame;
      varying vec2 uv;
      void main() {
        vec3 rgb = texture2D(frame, uv).rgb;
        float signal = max(max(rgb.r, rgb.g), rgb.b);
        gl_FragColor = vec4(rgb, smoothstep(.008, .024, signal));
      }`));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, "point");
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(point);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    return (bitmap) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  const canvas = scene?.querySelector("canvas");
  const poster = scene?.querySelector("picture");
  const sceneEnd = scene?.querySelector(".gv4-scene-end");
  const beats = [...(scene?.querySelectorAll("[data-range]") || [])].map((element) => ({
    element,
    number: element.querySelector("dd"),
    range: element.dataset.range.split(" ").map(Number),
  }));

  let drawFrame;
  let nearScene = false;
  let inScene = false;
  let sequence;
  let currentFrame = 0;
  let drawnFrame = -1;
  let tick = 0;
  let sceneUnavailable = false;
  const missingSequences = new Set();

  function resetSequence() {
    if (sequence) {
      sequence.abort.abort();
      for (const bitmap of sequence.frames.values()) bitmap.close();
      sequence = undefined;
    }
    canvas.hidden = false;
    canvas.style.visibility = "hidden";
    poster.hidden = false;
    drawnFrame = -1;
  }

  async function loadSequence() {
    if (!allowMotion() || !nearScene || sceneUnavailable || typeof createImageBitmap !== "function") return;
    drawFrame ||= canvasRenderer(canvas);
    if (!drawFrame) return;
    const mobile = innerWidth < 768 || innerWidth * devicePixelRatio < 900;
    if (sequence?.mobile === mobile) return;
    if (missingSequences.has(mobile)) {
      if (sequence) staticScene(true);
      return;
    }
    resetSequence();
    const job = { mobile, abort: new AbortController(), frames: new Map() };
    sequence = job;
    const step = mobile ? 2 : 1;
    const available = new Set((mobile ? scene.dataset.seqM : scene.dataset.seq).split(",").filter(Boolean).map(Number));
    const order = [...new Set([8, 4, 2, step].flatMap((stride) =>
      Array.from({ length: Math.ceil(90 / stride) }, (_, index) => index * stride)
    ))].filter((index) => available.has(index));
    const directory = mobile ? "seq-m" : "seq";
    let next = 0;
    async function preload(limit) {
      while (next < Math.min(limit, order.length) && !job.abort.signal.aborted) {
        const index = order[next++];
        try {
          const response = await fetch(`${mediaRoot}${directory}/d-${String(index).padStart(4, "0")}.webp`, { signal: job.abort.signal });
          if (!response.ok) continue;
          const bitmap = await createImageBitmap(await response.blob());
          if (job.abort.signal.aborted) {
            bitmap.close();
            return;
          }
          job.frames.set(index, bitmap);
          if (!page.classList.contains("gv4-scrub")) {
            page.classList.add("gv4-scrub");
            sceneEnd.inert = true;
            sizeCanvas();
          }
          if (inScene) schedule();
        } catch {
          // The closest decoded frame or the poster stays visible during delivery.
        }
      }
    }

    // Probe the first priority frames before asking for the entire sequence.
    await Promise.all(Array.from({ length: 6 }, () => preload(6)));
    if (job.abort.signal.aborted) return;
    if (!job.frames.size) {
      await preload(8);
      if (job.abort.signal.aborted) return;
      if (!job.frames.size) {
        missingSequences.add(mobile);
        staticScene(true);
        return;
      }
    }
    await Promise.all(Array.from({ length: 6 }, () => preload(order.length)));
  }

  function staticScene(preservePosition = false) {
    if (!scene) return;
    const oldHeight = scene.offsetHeight;
    const sceneTop = scene.getBoundingClientRect().top + scrollY;
    const oldScroll = scrollY;
    page.classList.remove("gv4-scrub");
    resetSequence();
    canvas.hidden = true;
    for (const { element, number } of beats) {
      element.style.removeProperty("opacity");
      element.style.removeProperty("transform");
      number.style.removeProperty("letter-spacing");
    }
    sceneEnd.inert = false;
    sceneEnd.style.opacity = "";
    if (preservePosition && oldScroll > sceneTop) {
      const adjusted = oldScroll >= sceneTop + oldHeight
        ? oldScroll - oldHeight + scene.offsetHeight
        : sceneTop + clamp((oldScroll - sceneTop) / Math.max(1, oldHeight - innerHeight)) * Math.max(0, scene.offsetHeight - innerHeight);
      scrollTo(0, adjusted);
    }
  }

  const proximity = new IntersectionObserver(([entry]) => {
    nearScene = entry.isIntersecting;
    loadSequence();
  }, { rootMargin: "150% 0px" });
  const stageObserver = new IntersectionObserver(([entry]) => {
    inScene = entry.isIntersecting;
    if (inScene) schedule();
  });

  function sizeCanvas() {
    if (!page.classList.contains("gv4-scrub")) return;
    const { width } = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 2);
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.round(pixelWidth * 5 / 4);
    if (canvas.width === pixelWidth && canvas.height === pixelHeight) return;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    drawnFrame = -1;
  }

  function updateScene(top) {
    const p = clamp(-top / Math.max(1, scene.offsetHeight - innerHeight));
    const target = p * 89;
    currentFrame += (target - currentFrame) * 0.18;
    if (Math.abs(target - currentFrame) < 0.05) currentFrame = target;

    if (sequence?.frames.size) {
      let nearest;
      let distance = Infinity;
      for (const index of sequence.frames.keys()) {
        const difference = Math.abs(index - currentFrame);
        if (difference >= distance) continue;
        distance = difference;
        nearest = index;
      }
      if (nearest !== drawnFrame) {
        drawFrame(sequence.frames.get(nearest));
        drawnFrame = nearest;
        canvas.style.visibility = "";
        poster.hidden = true;
      }
    }

    for (const { element, number, range: [start, end] } of beats) {
      const entering = clamp((p - start) / 0.06);
      const leaving = clamp((p - end + 0.05) / 0.05);
      element.style.opacity = entering * (1 - leaving);
      element.style.transform = `translateY(${48 * (1 - entering) - 32 * leaving}px)`;
      number.style.letterSpacing = `${0.04 - 0.07 * entering}em`;
    }
    scene.style.setProperty("--scene-progress", p);
    const focused = sceneEnd.contains(document.activeElement);
    sceneEnd.inert = p <= 0.9 && !focused;
    sceneEnd.style.opacity = focused ? 1 : clamp((p - 0.9) / 0.06);
    if (currentFrame !== target && sequence?.frames.size) schedule();
  }

  function updateScroll() {
    tick = 0;
    const midpoint = innerHeight * 0.5;
    const top = scene?.getBoundingClientRect().top ?? 0;
    if (allowMotion() && scrollY <= innerHeight) {
      const p = clamp(scrollY / innerHeight);
      hero.style.setProperty("--driver-shift", `${-8 * p}vh`);
      hero.style.setProperty("--type-shift", `${4 * p}vh`);
    }
    if (inScene && page.classList.contains("gv4-scrub")) updateScene(top);
    if (!progressNav) return;
    progressNav.hidden = innerWidth < 1200 || top > midpoint || chapters.at(-1).getBoundingClientRect().bottom <= midpoint;
    if (!progressNav.hidden) {
      const current = Math.max(0, chapters.findLastIndex((chapter) => chapter.getBoundingClientRect().top <= midpoint));
      for (const [index, link] of [...progressNav.children].entries()) {
        if (index === current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
  }

  function schedule() {
    if (!tick) tick = requestAnimationFrame(updateScroll);
  }

  function motionSettings() {
    const motion = allowMotion();
    page.classList.toggle("gv4-motion", motion);
    if (motion) {
      for (const item of [...chapters, page.querySelector(".gv4-locker")]) {
        if (item && !item.matches(".gv4-chapter-enter, .gv4-locker-enter")) enter.observe(item);
      }
      for (const tile of mediaTiles) touchObserver.observe(tile);
      loadSequence();
    } else {
      hero.style.removeProperty("--driver-shift");
      hero.style.removeProperty("--type-shift");
      staticScene(page.classList.contains("gv4-scrub"));
      touchObserver.disconnect();
      for (const tile of tiles) stopDwell(tile);
    }
    for (const player of [...players.values(), dialogPlayer].filter(Boolean)) {
      if (!motion && player.manual !== true) {
        player.pause();
        player.video.classList.remove("gv4-playing");
      }
      player.update();
    }
    schedule();
  }

  if (scene) {
    proximity.observe(scene);
    stageObserver.observe(scene);
  }
  canvas?.addEventListener("webglcontextlost", () => {
    sceneUnavailable = true;
    staticScene(true);
    schedule();
  });
  reduced.addEventListener("change", motionSettings);
  connection?.addEventListener("change", motionSettings);
  document.addEventListener("visibilitychange", () => {
    for (const player of [...players.values(), dialogPlayer].filter(Boolean)) player.update();
  });
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", () => {
    sizeCanvas();
    loadSequence();
    schedule();
  }, { passive: true });
  motionSettings();
})();

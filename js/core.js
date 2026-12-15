/* Shared canvas helpers for every NOMAD. scene: images, motion state, easing, shadows, blinking. */
window.NM = (() => {
  const A = window.NOMAD_ASSETS || {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = [];
  let paused = false;
  const cache = {};

  function img(name) {
    if (!cache[name]) cache[name] = new Promise((resolve, reject) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(name));
      im.src = 'assets/' + name + '.webp';
    });
    return cache[name];
  }

  const ease = x => x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2;   // in-out quart
  const smooth = x => x * x * (3 - 2 * x);
  const back = x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;      // out-back pop
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const still = () => paused || reduced.matches;

  /* Match a canvas's backing store to its CSS box. Returns CSS-pixel size and ratio. */
  function fit(canvas) {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(Math.max(devicePixelRatio || 1, 1.5), 2.5);
    canvas.width = Math.max(1, Math.round(box.width * dpr));
    canvas.height = Math.max(1, Math.round(box.height * dpr));
    return { w: box.width, h: box.height, dpr };
  }

  /* Call fn whenever el's box on the page changes size: a window resize, and also a layout shift with no resize
     event (a scrollbar appearing, web fonts arriving, GSAP fixing a pinned block's width). Listening only to the
     window's resize event left canvases drawn at their old size and stretched to the new one.
     Safe to redraw inside: every canvas has a CSS width and height, so resetting its pixel size can't resize it. */
  function sized(el, fn) {
    let w = -1, h = -1;
    const watcher = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width === w && height === h) return;
      w = width; h = height;
      fn();
    });
    watcher.observe(el);
    return watcher;
  }

  /* Soft oval contact shadow under a figure. */
  function shadow(ctx, x, y, rx, ry, k = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(26,30,27,${.3 * k})`);
    g.addColorStop(.45, `rgba(26,30,27,${.15 * k})`);
    g.addColorStop(1, 'rgba(26,30,27,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  /* 0 → 1 → 0 over 150 ms, once every ~4 s, offset per character. */
  function blinkAmount(t, seed) {
    const period = 3700 + seed * 610;
    const p = (t + seed * 977) % period;
    return p > 150 ? 0 : Math.sin(p / 150 * Math.PI);
  }

  /* Paint eyelids in the figure's own pixel space (ctx already scaled to the image). */
  function lids(ctx, name, amount) {
    const eyes = A[name] && A[name].eyes;
    if (!eyes || amount <= .02) return;
    for (const [x, y, rx, ry, skin] of eyes) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, rx + 1.8, ry + 1.8, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = skin;
      ctx.fillRect(x - rx - 3, y - ry - 3, rx * 2 + 6, (ry * 2 + 6) * amount);
      ctx.restore();
      if (amount > .6) {
        ctx.save();
        ctx.strokeStyle = 'rgba(38,28,24,.9)';
        ctx.lineWidth = Math.max(1.6, ry * .34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - rx * .95, y + ry * .1);
        ctx.quadraticCurveTo(x, y + ry * .75, x + rx * .95, y + ry * .1);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* Draw a figure standing with its feet at (x, floor), `h` CSS px tall. */
  function figure(ctx, im, name, x, floor, h, opt = {}) {
    const meta = A[name], s = h / meta.h, w = meta.w * s;
    ctx.save();
    ctx.translate(x, floor);
    if (opt.rotate) ctx.rotate(opt.rotate);
    if (opt.squash) ctx.scale(1 + opt.squash * .5, 1 - opt.squash);
    if (opt.flip) ctx.scale(-1, 1);
    ctx.translate(-w / 2, -h);
    ctx.scale(s, s);
    ctx.drawImage(im, 0, 0);
    lids(ctx, name, opt.blink || 0);
    ctx.restore();
    return { w, s };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  function heart(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-12, -3, -7, -14, 0, -7);
    ctx.bezierCurveTo(7, -14, 12, -3, 0, 6);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /* Width bubble() will draw for this text (it is centred on x), so a caller can keep it clear of a figure. */
  function bubbleWidth(ctx, text, opt = {}) {
    const size = opt.size || 15;
    ctx.save();
    ctx.font = font(opt.weight || 600, size);
    const w = ctx.measureText(text).width + size * 1.7;
    ctx.restore();
    return w;
  }

  /* Speech bubble / pill whose tail tip sits at (x, y). k = pop-in scale (0..1+). */
  function bubble(ctx, x, y, text, k = 1, opt = {}) {
    if (k <= .01) return;
    const c = colors(), size = opt.size || 15;
    const pw = bubbleWidth(ctx, text, opt), ph = size * 2.3, tail = opt.pill ? 0 : 9;
    ctx.save();
    ctx.font = font(opt.weight || 600, size);
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.translate(0, -tail);
    ctx.shadowColor = 'rgba(30,34,30,.14)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = opt.bg || c.card;
    roundRect(ctx, -pw / 2, -ph, pw, ph, ph / 2);
    ctx.fill();
    if (tail) {
      ctx.beginPath();
      ctx.moveTo(-8, -1); ctx.lineTo(0, tail); ctx.lineTo(8, -1);
      ctx.fill();
    }
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = opt.ink || c.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, -ph / 2 + 1);
    ctx.restore();
  }

  function onMotion(fn) { listeners.push(fn); }
  function setPaused(v) { paused = v; listeners.forEach(fn => fn()); }
  reduced.addEventListener('change', () => listeners.forEach(fn => fn()));

  /* Run `cb(isVisible)` as the element enters or leaves the viewport. */
  function watch(el, cb, margin = '120px') {
    const seen = new IntersectionObserver(es => cb(es[0].isIntersecting), { rootMargin: margin });
    seen.observe(el);
    return seen;
  }

  /* rAF loop that hands each frame dt (ms, clamped) and skips hidden tabs. */
  function loop(fn) {
    let last = 0;
    function tick(t) {
      requestAnimationFrame(tick);
      const dt = Math.min(t - last || 0, 80);
      last = t;
      if (!document.hidden) fn(dt, t);
    }
    requestAnimationFrame(tick);
  }

  /* CSS custom properties resolved to real colours for canvas (light-dark() isn't a canvas colour),
     refreshed when the theme changes. */
  let palette = null, probe = null;
  function colors() {
    if (!palette) {
      if (!probe) {
        probe = document.createElement('i');
        probe.hidden = true;
        document.body.append(probe);
      }
      palette = {};
      for (const k of ['bg', 'ink', 'card', 'accent', 'soft', 'mustard',
        'road-cap', 'brick-1', 'brick-2', 'brick-3', 'brick-4']) {
        probe.style.color = `var(--${k})`;
        palette[k] = getComputedStyle(probe).color;
      }
    }
    return palette;
  }
  const themeChanged = () => { palette = null; listeners.forEach(fn => fn()); };
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeChanged);

  const font = (weight, size) => `${weight} ${size}px Outfit, "NOMAD Sans", "Pretendard Variable", Pretendard, system-ui, sans-serif`;

  const PILL = '#6f5b9a';   // lavender fill that keeps white text readable in both themes

  return { A, PILL, img, ease, smooth, back, clamp, still, fit, sized, shadow, blinkAmount, lids, figure, roundRect, heart, bubble, bubbleWidth,
    onMotion, setPaused, watch, loop, font, colors, reduced, get paused() { return paused; } };
})();

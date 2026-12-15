/* "Selfie → character": a scan line sweeps down each window, turning a blurry mosaic snapshot into the clay figure. */
{
  const windows = [...document.querySelectorAll('.reveal-window canvas')];
  const replay = document.getElementById('reveal-replay');
  const RUN = 2600;
  const items = windows.map((canvas, i) => ({
    canvas, ctx: canvas.getContext('2d'), name: canvas.dataset.figure, delay: i * 380,
    im: null, small: null, W: 0, H: 0, dpr: 1, box: null,
  }));
  let clock = -1, visible = false, started = false;

  function layout(it) {
    ({ w: it.W, h: it.H, dpr: it.dpr } = NM.fit(it.canvas));
    if (!it.im) return;
    const meta = NM.A[it.name];
    const h = it.H * .9, w = meta.w * h / meta.h;
    it.box = { x: (it.W - w) / 2, y: it.H * .97 - h, w, h };
    const block = 11;
    const s = document.createElement('canvas');
    s.width = Math.max(4, Math.round(w / block));
    s.height = Math.max(4, Math.round(h / block));
    s.getContext('2d').drawImage(it.im, 0, 0, s.width, s.height);
    it.small = s;
  }

  function paint(it, k) {
    const { ctx, box, W, H } = it;
    if (!box) return;
    const c = NM.colors();
    ctx.setTransform(it.dpr, 0, 0, it.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const line = box.y - 10 + (box.h + 20) * NM.ease(NM.clamp(k));
    NM.shadow(ctx, W / 2, box.y + box.h + 2, box.w * .42, 9);
    // clay figure above the line
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, line); ctx.clip();
    ctx.drawImage(it.im, box.x, box.y, box.w, box.h);
    ctx.restore();
    // mosaic "photo" below the line
    ctx.save();
    ctx.beginPath(); ctx.rect(0, line, W, H - line); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.filter = 'grayscale(.75) contrast(1.08)';
    ctx.drawImage(it.small, box.x, box.y, box.w, box.h);
    ctx.restore();
    ctx.filter = 'none';
    ctx.imageSmoothingEnabled = true;
    if (k > 0 && k < 1) {
      const g = ctx.createLinearGradient(0, line - 26, 0, line + 4);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(255,255,255,.55)');
      ctx.fillStyle = g;
      ctx.fillRect(0, line - 26, W, 30);
      ctx.fillStyle = c.accent;
      ctx.fillRect(0, line - 1, W, 2);
    }
    NM.bubble(ctx, 52, 38, k >= .55 ? '캐릭터' : '셀카', 1, {
      pill: true, size: 13, bg: k >= .55 ? NM.PILL : 'rgba(255,255,255,.88)', ink: k >= .55 ? '#fff' : '#252726',
    });
  }

  function frame(it) {
    const k = clock < 0 ? 0 : (clock - it.delay) / RUN;
    paint(it, NM.still() ? 1 : NM.clamp(k));
  }

  function start() {
    started = true;
    clock = NM.still() ? RUN * 3 : 0;
    items.forEach(frame);
  }

  NM.loop(dt => {
    if (!visible || clock < 0 || NM.still()) return;
    if (clock > RUN + items.length * 400 + 200) return;
    clock += dt;
    items.forEach(frame);
  });
  /* Phones (CSS ≤ 700px): the row is a sideways slider. Wherever more cards wait, that edge fades; the strength
     follows the scroll (--before / --after, 0–1): each fade thins out over the last FADE px before its end and is
     gone exactly at the first card (.at-start) or the last (.at-end).
     A → arrow sits on the right fade (tap: next card) as a hint: it nudges right twice when the row first shows,
     and once the reader has swiped the row by hand it stays hidden until the page is reloaded (.swiped).
     ARROW = false: the fades alone, no arrow. */
  const ARROW = true;
  const FADE = 48;
  const row = windows[0].closest('.reveal-row'), rail = row.parentElement;
  let next = null, swiped = false;

  if (ARROW) {
    next = document.createElement('button');
    next.type = 'button';
    next.className = 'reveal-arrow next';
    next.setAttribute('aria-label', '다음 장면 보기');
    next.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
    next.addEventListener('click', () => {   // one card (its width + the gap) on; the snap settles it in place
      const card = row.firstElementChild, gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      row.scrollBy({ left: card.offsetWidth + gap, behavior: NM.reduced.matches ? 'instant' : 'smooth' });
    });
    rail.append(next);
  }

  function edge() {
    const before = row.scrollLeft, after = row.scrollWidth - row.clientWidth - before;   // px left to scroll each way
    rail.style.setProperty('--before', NM.clamp(before / FADE).toFixed(3));
    rail.style.setProperty('--after', NM.clamp(after / FADE).toFixed(3));
    const start = before <= 2, end = after <= 2;   // both true when nothing overflows (wide screens)
    rail.classList.toggle('at-start', start);
    rail.classList.toggle('at-end', end);
    if (next) next.inert = end || swiped;   // a hidden arrow leaves the tab order and screen readers
  }

  /* "by hand": the row scrolls within 600 ms of a finger, wheel, pointer or key on the row itself. The arrow is
     outside the row, so the scroll its tap starts doesn't count. */
  let handAt = -Infinity;
  const byHand = () => { handAt = performance.now(); };
  for (const type of ['touchstart', 'touchmove', 'wheel', 'pointerdown', 'keydown']) row.addEventListener(type, byHand, { passive: true });
  function onScroll() {
    if (!swiped && performance.now() - handAt < 600) { swiped = true; rail.classList.add('swiped'); }
    edge();
  }
  row.addEventListener('scroll', onScroll, { passive: true });
  NM.sized(row, edge);
  edge();

  NM.watch(row, v => {
    visible = v;
    if (v) rail.classList.add('seen');
    if (v && !started && items.every(it => it.im)) start();
  }, '-15% 0px');
  NM.onMotion(() => items.forEach(frame));
  replay.addEventListener('click', start);
  items.forEach(it => NM.sized(it.canvas, () => { layout(it); frame(it); }));

  Promise.all(items.map(it => NM.img(it.name).then(im => { it.im = im; layout(it); frame(it); }))).then(() => {
    if (visible && !started) start();
  }).catch(() => {});
}

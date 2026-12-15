/* "Follow exchange": two characters walk up, say hi, swap a profile card for hearts, and follow each other. */
{
  const canvas = document.getElementById('follow');
  const ctx = canvas.getContext('2d');
  const L = 'nomad-boy', R = 'cast-1', LOOP = 7600;
  let imL, imR, W = 0, H = 0, dpr = 1, t = 0, visible = false, ready = false;

  const seg = (a, b) => NM.clamp((t - a) / (b - a));      // 0..1 progress of [a, b] ms

  function arc(k, x0, x1, y, rise) {
    const x = x0 + (x1 - x0) * k, yy = y - Math.sin(k * Math.PI) * rise;
    return [x, yy];
  }

  function profileCard(x, y, a) {
    const c = NM.colors();
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t / 180) * .08);
    ctx.shadowColor = 'rgba(30,34,30,.18)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = c.card;
    NM.roundRect(ctx, -19, -12, 38, 24, 6); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(-9.5, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.soft;
    ctx.globalAlpha = a * .55;
    NM.roundRect(ctx, -2, -4, 15, 3, 1.5); ctx.fill();
    NM.roundRect(ctx, -2, 1.5, 10, 3, 1.5); ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!ready) return;
    const c = NM.colors();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const floor = H - 34, h = Math.min(H * .74, 420);
    const xl = W * .3, xr = W * .7;
    // walk in (0–1300), stand, fade out at the end
    const walk = NM.ease(seg(0, 1300));
    const walking = t < 1300;
    const fade = 1 - seg(6900, LOOP);
    const step = walking ? Math.abs(Math.sin(t / 130)) * 7 : 0;
    const sway = walking ? Math.sin(t / 130) * .035 : 0;
    const jump = t > 4700 && t < 5300 ? Math.sin(seg(4700, 5300) * Math.PI) * 22 : 0;
    const blink = NM.still() ? 0 : NM.blinkAmount(t + 900, 1);
    const pl = xl - (1 - walk) * W * .5, pr = xr + (1 - walk) * W * .5;
    ctx.globalAlpha = fade;
    NM.shadow(ctx, pl, floor + 2, h * .2, h * .025);
    NM.shadow(ctx, pr, floor + 2, h * .18, h * .025);
    NM.figure(ctx, imL, L, pl, floor - step - jump, h * .97, { rotate: sway, blink });
    NM.figure(ctx, imR, R, pr, floor - step - jump, h * .95, { rotate: -sway, blink: NM.still() ? 0 : NM.blinkAmount(t, 3) });

    const head = floor - h - 14;
    // on a narrow canvas the two bubbles would meet in the middle: keep each on its own side of the gap
    const hiL = '안녕! 맞팔할래?', hiR = '좋아, 반가워!', mid = (pl + pr) / 2;
    const bxL = Math.min(pl + 20, mid - 4 - NM.bubbleWidth(ctx, hiL) / 2);
    const bxR = Math.max(pr - 10, mid + 4 + NM.bubbleWidth(ctx, hiR) / 2);
    NM.bubble(ctx, bxL, head, hiL, NM.back(seg(1500, 1850)) * (1 - seg(3300, 3500)));
    NM.bubble(ctx, bxR, head + 6, hiR, NM.back(seg(2300, 2650)) * (1 - seg(3300, 3500)));

    // profile card flies left → right, hearts fly right → left
    if (t > 3300 && t < 4900) {
      const k = NM.smooth(seg(3300, 4500));
      const [cx, cy] = arc(k,pl + 40, pr - 30, floor - h * .55, h * .35);
      profileCard(cx, cy, 1 - seg(4500, 4900));
      for (let i = 0; i < 3; i++) {
        const kh = NM.smooth(seg(3450 + i * 160, 4600 + i * 160));
        if (kh <= 0 || kh >= 1) continue;
        const [hx, hy] = arc(kh,pr - 40, pl + 30, floor - h * .48 + i * 12, h * .22 + i * 18);
        NM.heart(ctx, hx, hy, 16 + i * 3, c.accent);
      }
    }
    // followed state
    const pop = NM.back(seg(4700, 5050));
    NM.bubble(ctx, pl, head - 4, '✓ 팔로잉', pop, { pill: true, bg: NM.PILL, ink: '#fff', size: 14 });
    NM.bubble(ctx, pr, head + 2, '✓ 팔로잉', NM.back(seg(4850, 5200)), { pill: true, bg: NM.PILL, ink: '#fff', size: 14 });
    // little hearts drifting up after the follow
    for (let i = 0; i < 6; i++) {
      const k = seg(5000 + i * 170, 6400 + i * 170);
      if (k <= 0 || k >= 1) continue;
      const x = W / 2 + Math.sin(i * 2.3 + k * 4) * 40 + (i - 2.5) * 18;
      ctx.globalAlpha = fade * (1 - k);
      NM.heart(ctx, x, floor - h * .5 - k * 120, 12 + (i % 3) * 4, i % 2 ? c.accent : c.mustard);
    }
    ctx.globalAlpha = 1;
  }

  function resize() { ({ w: W, h: H, dpr } = NM.fit(canvas)); draw(); }

  NM.loop(dt => {
    if (!ready || !visible || NM.still()) return;
    t = (t + dt) % LOOP;
    draw();
  });
  NM.onMotion(() => { if (NM.still()) t = 5600; draw(); });
  NM.watch(canvas, v => {
    if (v && !visible && !NM.still()) t = 0;   // start the story from the top each time it scrolls in
    visible = v;
  }, '0px');
  NM.sized(canvas, resize);
  document.fonts && document.fonts.ready.then(draw);

  Promise.all([NM.img(L), NM.img(R)]).then(([a, b]) => {
    imL = a; imR = b; ready = true;
    if (NM.still()) t = 5600;
    resize();
  }).catch(() => { canvas.hidden = true; });
}

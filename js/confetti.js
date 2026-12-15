/* Click anywhere but a control (link, button, form field): a burst of confetti (paper, dots and a few hearts) on a full-screen overlay canvas.
   The canvas ignores the pointer, so everything underneath still works; the loop only runs while pieces are alive. */
{
  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  const COLORS = ['#6f5b9a', '#b3a1e2', '#e3a92b', '#8fa37a', '#e07a4f', '#7fa6c9', '#c96f8a'];
  const GRAVITY = .0011;     // px/ms²
  const FALL_MAX = .24;      // px/ms — paper drifts down instead of dropping like a stone
  const MAX = 420;           // cap so rapid clicking stays smooth
  let parts = [], W = 0, H = 0, dpr = 1, running = false, last = 0;

  const rand = (a, b) => a + Math.random() * (b - a);

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);   // full-screen canvas: keep memory modest
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  function burst(x, y, n = 38) {
    if (!W) resize();
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + rand(-1.25, 1.25);   // mostly upward fan
      const speed = rand(.3, .95);                       // px/ms
      const roll = Math.random();
      parts.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        rot: rand(0, Math.PI * 2), vr: rand(-.012, .012),   // spin
        flip: rand(0, Math.PI * 2), vf: rand(.006, .016),    // 3D tumble
        sway: rand(0, Math.PI * 2),                          // side-to-side flutter
        w: rand(6, 11), h: rand(9, 16),
        color: COLORS[i % COLORS.length],
        shape: roll < .16 ? 'heart' : roll < .4 ? 'dot' : 'paper',
        age: 0, life: rand(1600, 2600),
      });
    }
    if (parts.length > MAX) parts.splice(0, parts.length - MAX);
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    const dt = Math.min(now - last, 40);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const drag = Math.exp(-dt * .0022);                 // air resistance, frame-rate independent
    parts = parts.filter(p => (p.age += dt) < p.life && p.y < H + 40);
    for (const p of parts) {
      p.vx *= drag;
      p.vy = Math.min(p.vy * drag + GRAVITY * dt, FALL_MAX);
      p.sway += dt * .004;
      p.x += (p.vx + Math.sin(p.sway) * .04) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.flip += p.vf * dt;
      ctx.globalAlpha = Math.min(1, (p.life - p.age) / 400);   // fade over the last 0.4 s
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape === 'heart') {
        NM.heart(ctx, 0, 0, p.h * 1.2, p.color);
      } else {
        ctx.scale(1, Math.cos(p.flip));                  // squashing on one axis looks like a flip
        ctx.fillStyle = p.color;
        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * .45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  document.addEventListener('click', e => {
    if (NM.still()) return;                                           // PAUSE or reduced motion
    if (e.target.closest('input, textarea, select, label')) return;   // not while filling the form
    if (e.target.closest('a, button, summary')) return;               // nor on links and buttons (pills, arrows, tabs, Q&A)
    if (!e.detail) return;                                            // keyboard or script clicks have no point to burst from
    burst(e.clientX, e.clientY);
  });
  addEventListener('resize', () => { if (W) resize(); });
}

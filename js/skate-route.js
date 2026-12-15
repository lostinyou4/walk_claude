/* Skate route: a slope sits at the foot of each alternating band — intro (left), feed (right), process (left),
   plans (right). Its road is a thin kerb over a row of evenly spaced slanted dashes (PERSP can put them in
   perspective; off for now) (or, with ROAD = 'brick', two
   staggered courses of small, rounded, muted bricks). The skater
   rides just outside the content column: the road streams up-slope, wind lines and dust trail behind him, and
   every few seconds he pops a small ollie. Once the current slope has scrolled out of sight he jumps on to the
   next one, turning 180° in the air and passing behind the page content, and lands with a squash and a puff of dust.
   While parked he is painted inside his slope's own canvas, so he scrolls with the page without lag; only the
   jump uses the fixed overlay. PAUSE / reduced motion: no jumps, he simply sits on the current slope.
   Phones (≤ 700px): no jumping either; every slope has its own skater. */
{
  const slopes = [...document.querySelectorAll('canvas.slope')].map(canvas => ({
    canvas, ctx: canvas.getContext('2d'), face: canvas.dataset.side === 'right' ? -1 : 1,
    W: 0, H: 0, dpr: 1, edge: 0, visible: false, landed: -1e6, ride: 0, fill: '',
  }));
  const fly = document.getElementById('skate-fly');
  if (slopes.length && fly) {
    const fctx = fly.getContext('2d');
    const NAME = 'boy-skate';

    /* ── tuning: the look-and-feel numbers ─────────────────────────────────────────────────────────────
       Slope size itself is CSS (.slope width/height, .has-slope padding-bottom); colours are CSS variables. */
    const UMIN = .18;          // closest he may ride to the wall, as a share of the slope width (0 = top corner)
    const RISE = .22;          // slope height ÷ slope width — bigger is steeper
    const CLEAR = 12;          // px kept free between his front-most point and the 1240px content column
    const REACH = [.33, .51];  // that front-most point (his forward hand) from his feet, in figure heights: [ahead, up]
    const ROAD_SPEED = .16;    // px per ms the road streams up-slope, for a 150px-tall skater (scales with his size)
    const KERB = .01;         // kerb (the line along the top of the road) thickness ÷ slope height (at least 1px)
    const BRICK_H = .032;      // brick height ÷ slope height (at least 2.8px)
    const BRICK_W = .168;      // brick length, gap included, ÷ slope height (at least 14px)
    const BRICK_GAP = .03;     // gap between bricks, between the two courses and under the kerb ÷ slope height (at least 2px)
    const ROAD = 'dash';       // 'dash': one row of evenly spaced slanted dashes under the kerb; 'brick': two courses of bricks
    const DASH = { h: .06, len: .26, gap: .13, top: .06, lean: .9, alpha: .45 };
    //            height | length | space between them | space between the kerb and them, ÷ slope height
    //            (at least 4 / 18 / 7 / 4px) | how far the top edge runs ahead of the bottom one, in dash heights
    //            (the slant) | opacity
    const PERSP = { far: 1, near: 1 };   // tried { far: .4, near: 1.3 }
    //            the dash row in perspective: its size and distance from the kerb at the top / the bottom of the slope,
    //            × DASH — small and close at the top, bigger and further off at the bottom, bunching up toward the
    //            top. { far: 1, near: 1 } = parallel to the kerb (the old look)
    const WIND = { lines: 3, back: .25, low: .26, step: .2, alpha: .12, speed: .23 };
    //            how many | starts this far behind him | lowest line / spacing, in figure heights | opacity |
    //            px per ms for a 150px-tall skater
    const DUST = .16;          // wheel-dust opacity
    const ARC = { across: .8, sag: .02, down: .78 };
    //            share of the sideways gap covered before he turns down | how much he sinks while crossing |
    //            share of the drop he falls nearly straight down onto the landing (bigger = rounder turn over it)
    const HANG = 0;            // 0 = same speed all the way; higher = quicker take-off and landing, slower mid-air (< 1)
    const JUMP_MS = [850, 1500];   // shortest / longest jump, in ms (longer for longer distances)
    const LAND_SQUASH = .08;   // how much he squashes on landing

    const solo = matchMedia('(max-width: 700px)');   // phones: a skater on every slope, no jumping

    let im = null, t = 0, now = 0, active = 0, flight = null, trail = [];
    let FW = 0, FH = 0, fdpr = 1, dirty = true, flyDirty = false;

    /* slope geometry in the slope canvas, drawn as a left-hand slope (right-hand ones are mirrored).
       He rides with his front-most point (the forward hand, tilted with the slope) CLEAR px short of the 1240px
       content column — s.edge is the distance from the screen edge to that column — and stays on the slope when
       the margin is too narrow. BH (his height) is fixed by the canvas height and UMIN, so moving him along the
       slope never changes his size. k scales the small effects with him; lift keeps the wheels on the kerb. */
    function geo(s) {
      const RH = s.W * RISE, BH = Math.max(70, s.H - RH * (1 - UMIN) - 34), ang = Math.atan2(RH, s.W);
      const reach = BH * (REACH[0] * Math.cos(ang) + REACH[1] * Math.sin(ang));
      const px = NM.clamp(s.edge - reach - CLEAR, s.W * UMIN, s.W * .6);
      return { RH, BH, k: BH / 150, lift: BH * .04, ang, px, py: s.H - RH * (1 - px / s.W) };
    }

    /* where his wheels touch slope i, in page coordinates */
    function anchor(i) {
      const s = slopes[i], g = geo(s), r = s.canvas.getBoundingClientRect();
      const x = r.left + (s.face > 0 ? g.px : s.W - g.px);
      return { x, y: r.top + scrollY + g.py, face: s.face, g };
    }

    /* the slope he should be on: the first one that hasn't scrolled away above the screen yet.
       Going back up waits until the earlier slope shows by a margin, so he doesn't flap at the edge. */
    function pick() {
      const bottoms = slopes.map(s => s.canvas.getBoundingClientRect().bottom);
      let tgt = bottoms.findIndex(b => b > 0);
      if (tgt < 0) tgt = slopes.length - 1;
      const cur = flight ? flight.to : active;
      if (tgt < cur && bottoms[tgt] < 48) tgt = cur;
      return tgt;
    }

    /* jump pose at time progress q (0..1), in page coordinates.
       Steady speed by default (HANG bends it: quick take-off and landing, slower mid-air). The path is a cubic curve from
       the higher slope to the lower one that heads mostly across first and then rounds down over the landing, so it
       bows out toward the corner between them (ARC) instead of cutting a straight diagonal; an upward jump runs
       the same curve backwards. A 180° turn mid-air, nose up on take-off. */
    function pose(f, q) {
      const B = anchor(f.to), p = q + HANG * Math.sin(2 * Math.PI * q) / (2 * Math.PI);
      const down = B.y >= f.y0;
      const hi = down ? [f.x0, f.y0] : [B.x, B.y], lo = down ? [B.x, B.y] : [f.x0, f.y0];
      const dx = lo[0] - hi[0], dy = lo[1] - hi[1];
      const bow = (innerWidth / 2 - (hi[0] + lo[0]) / 2) * .5;            // same-side jumps still swing out
      const c1 = [hi[0] + dx * ARC.across + bow, hi[1] + dy * ARC.sag];
      const c2 = [lo[0] + bow * .5, lo[1] - dy * ARC.down];
      const [p0, p1, p2, p3] = down ? [hi, c1, c2, lo] : [lo, c2, c1, hi];
      const u = 1 - p, b0 = u * u * u, b1 = 3 * u * u * p, b2 = 3 * u * p * p, b3 = p * p * p;
      const x = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
      const y = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
      const face = f.f0 + (B.face - f.f0) * NM.smooth(NM.clamp((p - .2) / .5));
      const rot = f.r0 + (B.g.ang - f.r0) * p
        - .42 * Math.sin(Math.PI * NM.clamp(p / .42))           // ollie: nose up
        + .2 * Math.sin(Math.PI * NM.clamp((p - .5) / .5));     // then dip into the landing
      return { x, y, face, rot, h: B.g.BH * (1 + .08 * Math.sin(Math.PI * p)), lift: B.g.lift };
    }

    function launch(to) {
      if (NM.still() || !im) { active = to; flight = null; trail = []; clearFly(); dirty = true; return; }
      let from;
      if (flight) from = pose(flight, NM.clamp((now - flight.t0) / flight.dur));
      else { const A = anchor(active); from = { x: A.x, y: A.y, face: A.face, rot: A.g.ang }; }
      // the old slope is off screen by now: take off from the screen edge, so the jump is seen from its start
      const B = anchor(to);
      const y0 = NM.clamp(from.y, scrollY, scrollY + innerHeight + B.g.BH);
      const dist = Math.hypot(B.x - from.x, B.y - y0);
      flight = { x0: from.x, y0, f0: from.face, r0: from.rot, to, t0: now,
        dur: NM.clamp(600 + dist * .45, JUMP_MS[0], JUMP_MS[1]) };
      trail = [];
      dirty = true;
    }

    /* the skater, feet at (x, y): face 1 looks right, -1 left, in between reads as a turn */
    function boy(ctx, x, y, face, rot, h, opt) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(face || .001, 1);
      ctx.rotate(rot);
      NM.figure(ctx, im, NAME, 0, -(opt.lift || 0), h, opt);
      ctx.restore();
    }

    function clearFly() {
      if (!flyDirty) return;
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.clearRect(0, 0, fly.width, fly.height);
      flyDirty = false;
    }

    function stepFlight() {
      const q = NM.clamp((now - flight.t0) / flight.dur);
      const P = pose(flight, q), c = NM.colors(), sy = scrollY;
      trail.push([P.x, P.y]);
      if (trail.length > 16) trail.shift();
      fctx.setTransform(fdpr, 0, 0, fdpr, 0, 0);
      fctx.clearRect(0, 0, FW, FH);
      fctx.lineCap = 'round';
      fctx.strokeStyle = c.accent;
      for (let i = 1; i < trail.length; i++) {             // faint tapered swoosh under the wheels
        const k = i / trail.length;
        fctx.globalAlpha = k * .2;
        fctx.lineWidth = 1 + k * 3;
        fctx.beginPath();
        fctx.moveTo(trail[i - 1][0], trail[i - 1][1] - sy);
        fctx.lineTo(trail[i][0], trail[i][1] - sy);
        fctx.stroke();
      }
      fctx.globalAlpha = 1;
      boy(fctx, P.x, P.y - sy, P.face, P.rot, P.h, { blink: NM.blinkAmount(t, 4), lift: P.lift });
      flyDirty = true;
      if (q >= 1) {
        active = flight.to;
        slopes[active].landed = now;
        slopes[active].ride = t;                           // his ollie timer restarts from the landing
        flight = null;
        trail = [];
        clearFly();
        dirty = true;
      }
    }

    /* the wedge takes the colour of the band below, so the slope reads as the next section rising up;
       data-fill="ground" keeps it the page ground colour instead (the last ramp, above the coloured .loop strip) */
    function fillFor(s) {
      if (s.canvas.dataset.fill === 'ground') return NM.colors().bg;
      const next = s.canvas.closest('section').nextElementSibling;
      const bg = next ? getComputedStyle(next).backgroundColor : '';
      return bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' ? bg : NM.colors().bg;
    }

    /* the road along the slope's top edge: one thin continuous kerb, then (ROAD) either a row of evenly spaced
       slanted dashes or two courses of small rounded bricks laid half a brick apart, streaming up-slope; the wedge
       colour shows through the gaps. Here x runs down the slope (the way he rides) and y into the wedge. */
    function road(ctx, g, L, c, still) {
      const cap = Math.max(1, g.RH * KERB), row = Math.max(2.8, g.RH * BRICK_H);
      const bw = Math.max(14, g.RH * BRICK_W), gap = Math.max(2, g.RH * BRICK_GAP);
      const shift = still ? 0 : t * ROAD_SPEED * g.k;
      ctx.fillStyle = c['road-cap'];
      ctx.fillRect(-10, 0, L + 20, cap);
      if (ROAD === 'dash') {
        // parallelograms leaning his way: the top edge (by the kerb) sits `lean` ahead of the bottom one.
        // They are laid out on a flat strip (s along it, w away from the kerb) and then put in perspective (PERSP):
        // the scale grows evenly down the slope, so the row's two edges are straight lines fanning out from the
        // kerb, and the spacing shrinks toward the top in step with the size (at() maps s to px down the slope)
        const h = Math.max(4, g.RH * DASH.h), len = Math.max(18, g.RH * DASH.len);
        const step = len + Math.max(7, g.RH * DASH.gap), lean = h * DASH.lean, top = Math.max(4, g.RH * DASH.top);
        const far = PERSP.far, grow = (PERSP.near - far) / L;           // scale = far + grow × (px down the slope)
        const at = grow ? s => far / grow * Math.expm1(grow * s) : s => far * s;
        const pt = (s, w) => { const x = at(s); ctx.lineTo(x, cap + w * (far + grow * x)); };
        ctx.globalAlpha = DASH.alpha;
        for (let n = Math.floor(shift / step) - 1; ; n++) {
          const s = n * step - shift;
          if (at(s) > L + 10) break;
          ctx.beginPath();
          pt(s + lean, top); pt(s + lean + len, top); pt(s + len, top + h); pt(s, top + h);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return;
      }
      const bricks = [c['brick-1'], c['brick-2'], c['brick-3'], c['brick-4']];
      for (let r = 0; r < 2; r++) {
        const y = cap + gap + r * (row + gap), sh = shift + r * bw / 2;   // second course offset by half a brick
        for (let n = Math.floor(sh / bw) - 1; ; n++) {
          const x = n * bw - sh;
          if (x > L + 10) break;
          ctx.fillStyle = bricks[(Math.imul(n + r * 131, 2654435761) >>> 0) % 4];
          NM.roundRect(ctx, x + gap / 2, y, bw - gap, row, row * .45);
          ctx.fill();
        }
      }
    }

    function drawSlope(s, i) {
      const { ctx, W, H, dpr } = s, g = geo(s), c = NM.colors(), still = NM.still();
      if (!s.fill) s.fill = fillFor(s);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (s.face < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }

      const top = H - g.RH;
      ctx.beginPath();
      ctx.moveTo(0, top); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
      ctx.fillStyle = s.fill;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.translate(0, top);
      ctx.rotate(g.ang);                                    // x now runs down the slope
      road(ctx, g, Math.hypot(W, g.RH), c, still);
      ctx.restore();

      if (!im || (!solo.matches && (flight || active !== i))) return;
      ctx.translate(g.px, g.py);
      ctx.rotate(g.ang);
      const meta = NM.A[NAME], sc = g.BH / meta.h, k = g.k;

      ctx.strokeStyle = c.soft;                             // faint wind lines streaming off behind him
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.2, 2 * k);
      const back = g.BH * WIND.back, range = g.px + g.BH * .3;
      for (let n = 0; n < WIND.lines; n++) {
        const d = still ? (n * 53) % range : (t * (WIND.speed + n * .05) * k + n * 97) % range;
        const x = -back - d, y = -g.lift - g.BH * (WIND.low + n * WIND.step), len = (40 + n * 17) * k;
        ctx.globalAlpha = WIND.alpha * Math.sin(Math.PI * d / range);   // fade in behind him, out at the wall
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len, y); ctx.stroke();
      }

      ctx.fillStyle = c.soft;
      const wx = (150 - meta.w / 2) * sc, wy = -g.lift - 2 * k;   // back wheel, where it meets the kerb
      for (let n = 0; n < 4 && !still; n++) {
        const q = (t / 650 + n / 4) % 1;
        ctx.globalAlpha = (1 - q) * DUST;
        ctx.beginPath(); ctx.arc(wx - (6 + q * 46) * k, wy - q * 12 * k, (1.5 + q * 5) * k, 0, Math.PI * 2); ctx.fill();
      }
      const land = still ? 0 : NM.clamp(1 - (now - s.landed) / 420);
      for (let n = 0; n < 6 && land; n++) {                 // landing puff, both ways along the road
        const dir = n % 2 ? 1 : -1, q = 1 - land;
        ctx.globalAlpha = land * .25;
        ctx.beginPath();
        ctx.arc(dir * (g.BH * .22 + (8 + (12 + n * 6) * q) * k), wy - q * (6 + n * 2) * k, (2 + q * 5) * k, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // an ollie every 5.6 s, the first one 2.4 s after he lands, so a landing never cuts into one half-way up
      const cyc = ((t - s.ride - 2400) % 5600 + 5600) % 5600, hop = !still && cyc < 520 ? Math.sin(Math.PI * cyc / 520) : 0;
      const bob = still ? 0 : Math.sin(t / 240) * 1.4 * k + Math.sin(t / 47) * .4;
      NM.figure(ctx, im, NAME, 0, -g.lift - bob - hop * g.BH * .1, g.BH, {
        rotate: still ? 0 : -hop * .15 + Math.sin(t / 560) * .015,
        squash: land * LAND_SQUASH,
        blink: still ? 0 : NM.blinkAmount(t, 4),
      });
    }

    function resize() {
      slopes.forEach(s => {
        ({ w: s.W, h: s.H, dpr: s.dpr } = NM.fit(s.canvas));
        s.fill = '';
        const sec = s.canvas.closest('section'), ref = sec.querySelector(':scope > :not(.slope, #skate-fly)');
        const sr = sec.getBoundingClientRect(), rr = ref ? ref.getBoundingClientRect() : sr;
        s.edge = s.face > 0 ? rr.left - sr.left : sr.right - rr.right;   // screen edge → content column
      });
      fdpr = Math.min(devicePixelRatio || 1, 2);
      FW = innerWidth; FH = innerHeight;
      fly.width = Math.round(FW * fdpr);
      fly.height = Math.round(FH * fdpr);
      dirty = true;
    }

    NM.loop((dt, time) => {
      now = time;
      if (!NM.still()) t += dt;
      if (im && !solo.matches) {
        const tgt = pick();
        if (tgt !== (flight ? flight.to : active)) launch(tgt);
        if (flight) stepFlight();
      }
      if (dirty || !NM.still()) {
        slopes.forEach((s, i) => { if (s.visible) drawSlope(s, i); });
        dirty = false;
      }
    });

    NM.onMotion(() => {
      if (NM.still() && flight) { active = flight.to; flight = null; trail = []; clearFly(); }
      slopes.forEach(s => { s.fill = ''; });               // theme may have changed
      dirty = true;
    });
    solo.addEventListener('change', () => {                 // crossing the phone width: drop any jump in progress
      flight = null; trail = []; clearFly();
      if (im) active = pick();
      dirty = true;
    });
    slopes.forEach(s => NM.watch(s.canvas, v => { s.visible = v; dirty = true; }, '80px'));
    addEventListener('resize', resize);                    // the jump overlay follows the window…
    slopes.forEach(s => NM.sized(s.canvas, resize));        // …each slope its own box (also catches the scrollbar)
    resize();
    NM.img(NAME).then(image => { im = image; active = pick(); dirty = true; }).catch(() => {});
  }
}

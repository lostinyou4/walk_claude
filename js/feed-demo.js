/* "This is your feed": three tabs, each a small looping canvas scene of the boy plus its copy. */
{
  const canvas = document.getElementById('feed-canvas');
  const ctx = canvas.getContext('2d');
  const panel = document.getElementById('feed-panel');
  const region = document.querySelector('.feed-layout');
  const tabs = [...document.querySelectorAll('.feed-tabs [role=tab]')];
  const order = ['post', 'life', 'hello'];
  const scenes = {
    post: { figure: 'boy-phone', kicker: '01 / POST', word: 'POST.',
      title: ['「오늘의 나」를,', '캐릭터가 대신 올려요.'],
      text: '셀카 대신 캐릭터 컷으로. 얼굴을 다 보여주지 않아도 나다운 순간을 피드에 남길 수 있어요.',
      label: '휴대폰으로 셀카를 찍는 클레이 캐릭터와 올라가는 하트' },
    life: { figure: 'boy-skate', kicker: '02 / DAILY LIFE', word: 'LIFE.',
      title: ['「좋아하는 것」이,', '대화의 시작이 돼요.'],
      text: '보드 타는 주말, 단골 카페, 산책 코스까지. 취향이 보이는 프로필이 새로운 친구를 데려와요.',
      label: '스케이트보드를 타고 달리는 클레이 캐릭터' },
    hello: { figure: 'boy-wave', kicker: '03 / SAY HELLO', word: 'HELLO.',
      title: ['「처음 만나서 반가워요」를,', '가장 나다운 표정으로.'],
      text: '손 흔드는 인사, 살짝 웃는 얼굴까지. DM보다 먼저, 캐릭터가 반갑게 인사해요.',
      label: '손을 흔들며 인사하는 클레이 캐릭터' },
  };
  const images = {};
  const compact = matchMedia('(max-width: 1024px)');   // tablet and phone layouts (same cut-off as hero-cast.js)
  let scene = 'post', t = 0, W = 0, H = 0, dpr = 1, visible = false, hover = false, auto = null, switching = null;
  let picked = 'post';   // the tab last chosen (scene catches up with it after the 200 ms fade)
  let pin = null;        // the GSAP ScrollTrigger while scrolling drives the tabs (see the end of this file)

  /* figure-space point → canvas point */
  const at = (f, px, py) => [f.x - f.w / 2 + px * f.s, f.floor - f.h + py * f.s];

  function place(name, hFrac) {
    const meta = NM.A[name], h = Math.min(H * hFrac, 560), s = h / meta.h;
    return { x: W * .5, floor: H - 30, h, s, w: meta.w * s };
  }

  function post(c, still) {
    const f = place('boy-phone', .86), cyc = 2600, k = t % cyc, n = Math.floor(t / cyc);
    NM.shadow(ctx, f.x, f.floor + 2, f.w * .36, 10);
    NM.figure(ctx, images['boy-phone'], 'boy-phone', f.x, f.floor, f.h, {
      squash: still ? 0 : Math.sin(t / 700) * .005, blink: still ? 0 : NM.blinkAmount(t, 2) });
    const [px, py] = at(f, 95, 70);
    if (!still && k > 250 && k < 650) {               // camera flash
      const a = 1 - (k - 250) / 400, g = ctx.createRadialGradient(px, py, 0, px, py, 90);
      g.addColorStop(0, `rgba(255,255,255,${.95 * a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 90, py - 90, 180, 180);
    }
    for (let i = 0; i < 4 && !still; i++) {           // hearts float up from the phone
      const q = NM.clamp((k - 650 - i * 180) / 1500);
      if (q <= 0 || q >= 1) continue;
      ctx.globalAlpha = 1 - q;
      NM.heart(ctx, px + Math.sin(q * 6 + i) * 14 + i * 9, py - 20 - q * 150, 14 + i * 3, i % 2 ? c.mustard : c.accent);
      ctx.globalAlpha = 1;
    }
    const likes = 128 + (still ? 0 : n + (k > 900 ? 1 : 0));
    const heartPill = '♥ ' + likes, newPill = '새 게시물';
    const pw = Math.max(NM.bubbleWidth(ctx, heartPill, { size: 15 }), NM.bubbleWidth(ctx, newPill, { size: 12 }));
    // measured from the figure, not the canvas edge. Beside the two pills (rows .43–.60 of boy-phone)
    // the body spans image-x 175 (hoodie, left) to 610 (V-sign hand, right).
    // Desktop: right of the hand. Tablet/phone (or no room on the right): left of the body.
    let chipX = at(f, 610, 0)[0] + 14 + pw / 2;
    if (compact.matches || chipX + pw / 2 > W - 8) chipX = Math.max(8 + pw / 2, at(f, 175, 0)[0] - 14 - pw / 2);
    NM.bubble(ctx, chipX, f.floor - f.h * .5, heartPill, 1, { pill: true, size: 15 });
    NM.bubble(ctx, chipX, f.floor - f.h * .5 + 46, newPill, 1, { pill: true, size: 12, bg: NM.PILL, ink: '#fff' });
  }

  function life(c, still) {
    const f = place('boy-skate', .7);
    ctx.save();
    ctx.strokeStyle = c.soft;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {                     // speed lines
      const y = f.floor - f.h * (.15 + i * .12), len = 40 + (i * 37) % 70;
      const x = W - ((t * (.5 + (i % 3) * .18) + i * 140) % (W + 200));
      ctx.globalAlpha = .28;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
    ctx.globalAlpha = .35;                            // moving ground dashes
    ctx.lineWidth = 3;
    for (let x = -((t * .6) % 60); x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, f.floor + 6); ctx.lineTo(x + 30, f.floor + 6); ctx.stroke();
    }
    ctx.restore();
    const bob = still ? 0 : Math.sin(t / 160) * 2;
    NM.shadow(ctx, f.x, f.floor + 2, f.w * .45, 9);
    const [rx, ry] = at(f, 110, 930);
    for (let i = 0; i < 5 && !still; i++) {           // dust behind the rear wheel
      const q = ((t / 700) + i / 5) % 1;
      ctx.globalAlpha = (1 - q) * .35;
      ctx.fillStyle = c.soft;
      ctx.beginPath(); ctx.arc(rx - 10 - q * 70, ry - q * 18, 3 + q * 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    NM.figure(ctx, images['boy-skate'], 'boy-skate', f.x, f.floor - bob, f.h, {
      rotate: still ? 0 : Math.sin(t / 600) * .02, blink: still ? 0 : NM.blinkAmount(t, 4) });
    const k = t % 4200;
    // tail tip 10px above the beanie, so the bob and tilt never bring the head up into it
    NM.bubble(ctx, f.x + f.w * .25, f.floor - f.h - 10, '오늘은 한강까지!', still ? 1 : NM.back(NM.clamp((k - 400) / 350)) * (k < 3600 ? 1 : 0));
  }

  function hello(c, still) {
    // speech bubble beside the head: clear of its right edge (image-x 465) by 12px plus how far
    // the sway (±.028 rad about the feet) swings the head sideways (≈ .025 × height)
    const say = '반가워요!', bw = NM.bubbleWidth(ctx, say, { size: 16 });
    let f = place('boy-wave', .88);
    let sx = Math.max(f.x + f.w * .42, at(f, 465, 0)[0] + 12 + f.h * .025 + bw / 2), sy = f.floor - f.h * .78;
    if (sx + bw / 2 > W - 8) {                        // tall, narrow canvas: no room beside the head,
      f = place('boy-wave', .76);                     // so draw the boy a little smaller and put the bubble above him,
      sx = at(f, 380, 0)[0]; sy = f.floor - f.h - 10; // tail tip 10px above the top of the beanie
    }
    NM.shadow(ctx, f.x, f.floor + 2, f.w * .38, 10);
    const sway = still ? 0 : Math.sin(t / 260) * .028;
    NM.figure(ctx, images['boy-wave'], 'boy-wave', f.x, f.floor, f.h, { rotate: sway, blink: still ? 0 : NM.blinkAmount(t, 5) });
    const [hx, hy] = at(f, 75, 110);
    ctx.save();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {                     // wave marks beside the hand
      const pulse = still ? 1 : .45 + .55 * Math.abs(Math.sin(t / 260 + i * .6));
      ctx.globalAlpha = pulse;
      ctx.beginPath(); ctx.arc(hx + 6, hy, 34 + i * 16, Math.PI * .8, Math.PI * 1.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx - 6, hy, 34 + i * 16, -Math.PI * .2, Math.PI * .2); ctx.stroke();
    }
    ctx.restore();
    NM.bubble(ctx, sx, sy, say, 1, { size: 16 });
  }

  function draw() {
    if (!images[scenes[scene].figure]) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const c = NM.colors(), still = NM.still();
    ({ post, life, hello })[scene](c, still);
  }

  function setCopy(name) {
    const s = scenes[name];
    document.getElementById('feed-kicker').textContent = s.kicker;
    const title = document.getElementById('feed-title');
    title.replaceChildren(...s.title.map(line => {
      const span = document.createElement('span');
      span.textContent = line;
      return span;
    }));
    document.getElementById('feed-text').textContent = s.text;
    document.getElementById('feed-word').textContent = s.word;
    canvas.setAttribute('aria-label', s.label);
  }

  function select(name, focus = false) {
    picked = name;
    tabs.forEach(tab => {
      const on = tab.dataset.scene === name;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
    panel.setAttribute('aria-labelledby', 'tab-' + name);
    clearTimeout(switching);
    panel.classList.add('switching');
    switching = setTimeout(() => {
      scene = name; t = 0;
      panel.dataset.state = name;
      setCopy(name);
      draw();
      panel.classList.remove('switching');
    }, NM.reduced.matches ? 0 : 200);
    schedule();
  }

  /* a tab, an arrow or a key asks for a scene. While the feed is pinned the scroll position decides the scene,
     so scroll to that scene's stretch instead: inside the pin nothing on screen moves, so jump; from outside it,
     glide in. */
  function go(name, focus = false) {
    if (!pin) return select(name, focus);
    const i = order.indexOf(name);
    scrollTo({ top: pin.start + (pin.end - pin.start) * (i + .5) / order.length, behavior: pin.isActive ? 'instant' : 'smooth' });
    if (focus) tabs[i].focus({ preventScroll: true });
  }

  function step(dir) { go(order[(order.indexOf(picked) + dir + 3) % 3]); }

  function schedule() {
    clearTimeout(auto);
    if (pin || NM.still() || document.hidden || !visible || hover || region.contains(document.activeElement)) return;
    auto = setTimeout(() => step(1), 8000);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => go(tab.dataset.scene));
    tab.addEventListener('keydown', e => {
      const map = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i + 2, ArrowUp: i + 2, Home: 0, End: 2 };
      if (!(e.key in map)) return;
      e.preventDefault();
      go(tabs[map[e.key] % 3].dataset.scene, true);
    });
  });
  document.getElementById('feed-prev').addEventListener('click', () => step(-1));
  document.getElementById('feed-next').addEventListener('click', () => step(1));
  region.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; schedule(); } });
  region.addEventListener('pointerleave', () => { hover = false; schedule(); });
  region.addEventListener('focusin', schedule);
  region.addEventListener('focusout', () => setTimeout(schedule, 0));
  document.addEventListener('visibilitychange', schedule);
  NM.onMotion(() => { draw(); schedule(); });
  NM.watch(panel, v => { visible = v; schedule(); }, '0px');

  function resize() { ({ w: W, h: H, dpr } = NM.fit(canvas)); draw(); }
  NM.sized(canvas, resize);   // its own box, not the window: a pin re-measure resizes it after the resize event
  document.fonts && document.fonts.ready.then(draw);

  NM.loop(dt => {
    if (!visible || NM.still()) return;
    t += dt;
    draw();
  });

  Promise.all(order.map(n => NM.img(scenes[n].figure).then(im => { images[scenes[n].figure] = im; })))
    .then(resize).catch(() => {});

  /* PC and tablet: once the heading, tabs and stage (.feed-pin) reach the middle of the screen they hold still
     (GSAP ScrollTrigger pin) and scrolling steps through POST → LIFE → HELLO, a third of the pinned stretch each;
     scrolling on past HELLO lets go and the page moves on. Scrolling back up runs it backwards. Only where the tabs
     and stage fit on the screen (PIN_MEDIA), and not with reduced motion. Phones, short screens, or GSAP not
     loaded: the plain slider. */
  const PIN_PER_SCENE = .7;   // scroll distance per scene, in screen heights
  const PIN_MEDIA = '(prefers-reduced-motion: no-preference) and (min-width: 901px) and (min-height: 640px),'
    + '(prefers-reduced-motion: no-preference) and (min-width: 701px) and (min-height: 760px)';
  const block = document.querySelector('.feed-pin');
  if (window.gsap && window.ScrollTrigger) {
    // ScrollTrigger moves the scroll position itself while it measures, so the page must not have CSS
    // scroll-behavior:smooth (it would turn those jumps into glides and spoil the numbers). main.js makes the
    // in-page links glide instead.
    gsap.registerPlugin(ScrollTrigger);
    let resume = null;   // how far through the pin the reader was, carried across a re-measure (window resize)
    gsap.matchMedia().add(PIN_MEDIA, () => {
      pin = ScrollTrigger.create({
        trigger: block,
        pin: true,
        anticipatePin: 1,
        // centred when heading + tabs + stage fit on the screen; on a shorter one the stage stays whole near the
        // bottom and the top of the heading runs off the top
        start: () => block.offsetHeight <= innerHeight - 40 ? 'center center' : 'bottom bottom-=20',
        end: () => '+=' + innerHeight * PIN_PER_SCENE * order.length,
        invalidateOnRefresh: true,
        onUpdate: st => {
          const name = order[Math.min(order.length - 1, Math.floor(st.progress * order.length))];
          if (name !== picked) select(name);
        },
      });
      schedule();
      return () => { pin = null; schedule(); };   // left the media query: back to the slider
    });
    // A resize moves the pinned stretch (it is measured in screen heights), so the same scroll position would land
    // on another scene or outside the pin. Note where the reader was before the re-measure and go back there after.
    ScrollTrigger.addEventListener('refreshInit', () => { resume = pin && pin.isActive ? pin.progress : null; });
    ScrollTrigger.addEventListener('refresh', () => {
      if (pin && resume !== null) scrollTo({ top: pin.start + (pin.end - pin.start) * resume, behavior: 'instant' });
      resume = null;
    });
    // Re-measure when the layout above shifts without a window resize: web fonts arriving, and the scrollbar
    // coming back as the loading screen goes (the page gets narrower and text may rewrap). The refresh waits for
    // the next frame: refreshing inside the observer would resize the page under it ("ResizeObserver loop" error).
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
    let pageW = document.documentElement.clientWidth, winW = innerWidth;
    const pageWatch = new ResizeObserver(() => {
      const w = document.documentElement.clientWidth;
      if (w === pageW) return;
      const barOnly = innerWidth === winW;   // window unchanged, page narrower or wider: a scrollbar came or went
      pageW = w; winW = innerWidth;
      if (barOnly) requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    pageWatch.observe(document.documentElement);
  }
}

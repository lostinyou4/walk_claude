/* Hero: five clay characters line up on one canvas; every 4 s the row slides and a new one steps forward. */
{
  const canvas = document.getElementById('hero-cast');
  const ctx = canvas.getContext('2d');
  const who = document.getElementById('hero-who');
  const cast = [
    { name: 'cast-1', height: .95, handle: '@mina.walks', bio: '카페 투어를 기록하는 디자이너', followers: '2.4k' },
    { name: 'cast-2', height: 1, handle: '@jun.film', bio: '필름 카메라로 동네를 찍어요', followers: '1.1k' },
    { name: 'nomad-boy', height: .97, handle: '@nomad.walker', bio: '보드 타고 출근하는 산책러', followers: '3.8k' },
    { name: 'cast-3', height: .94, handle: '@haru.beats', bio: '음악 들으며 걷는 아침 루틴', followers: '5.2k' },
    { name: 'cast-4', height: 1, handle: '@dowon.trail', bio: '주말마다 둘레길 완주 중', followers: '980' },
  ];
  const SLIDE = 1100, REST = 4000;
  let images = [], ready = false, W = 0, H = 0, dpr = 1;
  let center = 2, slide = null, rest = 0, mt = 0, visible = true;

  function resize() {
    ({ w: W, h: H, dpr } = NM.fit(canvas));
    draw(progress());
  }
  const progress = () => slide ? NM.ease(slide.t / SLIDE) * slide.dir : 0;

  function draw(p) {
    if (!ready) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    const mobile = innerWidth <= 700, tablet = !mobile && innerWidth <= 1024, half = mobile ? 1 : 2;
    const gap = W / (mobile ? 2.05 : 4.4), floor = H - 26;
    const tall = Math.min(H - 60, mobile ? 400 : 660), still = NM.still();
    const side = tablet ? .82 * .7 : .82;      // size of the characters beside the one in front (1 = same)
    const back = tablet ? tall * .05 : 0;      // how far up they stand, as if a step further back
    const row = [];
    for (let slot = -half - 1; slot <= half + 1; slot++) {
      const i = ((center + slot) % 5 + 5) % 5;
      row.push({ i, x: W / 2 + (slot - p) * gap, near: NM.smooth(Math.max(0, 1 - Math.abs(slot - p))) });
    }
    row.sort((a, b) => a.near - b.near);         // the one in front is painted last, so it is on top
    for (const { i, x, near } of row) {
      const c = cast[i];
      const h = tall * c.height * (side + (1 - side) * near);
      const w = NM.A[c.name].w * h / NM.A[c.name].h;
      if (x + w / 2 < -20 || x - w / 2 > W + 20) continue;
      const ground = floor - (1 - near) * back;
      const lift = near * (mobile ? 14 : 22) + (still ? 0 : near * Math.sin(mt / 900) * 4);
      NM.shadow(ctx, x, ground + 2, Math.max(26, w * .4), Math.max(6, h * .02), .55 + .45 * near);
      const phase = mt / (1000 + i * 150) + i * 1.7;
      NM.figure(ctx, images[i], c.name, x, ground - lift, h, {
        rotate: still ? 0 : Math.sin(phase) * .006,
        squash: still ? 0 : Math.sin(phase * .83) * .004,
        blink: still ? 0 : NM.blinkAmount(mt, i),
      });
    }
  }

  function announce() {
    const c = cast[center];
    who.querySelector('[data-k=handle]').textContent = c.handle;
    who.querySelector('[data-k=bio]').textContent = c.bio;
    who.querySelector('[data-k=followers]').textContent = c.followers;
    who.querySelector('img').src = 'assets/' + c.name + '.webp';
    who.dataset.face = c.name;
    canvas.setAttribute('aria-label', `클레이 캐릭터 ${c.handle}(${c.bio})이 가운데에 서 있는 캐릭터 행렬`);
  }

  function go(dir) {
    if (!ready) return;
    if (NM.still()) {
      center = (center + dir + 5) % 5;
      slide = null; rest = 0;
      announce(); draw(0);
    } else if (!slide) {
      slide = { dir, t: 0 };
      rest = 0;
    }
  }

  NM.loop(dt => {
    if (!ready || !visible) return;
    if (NM.still()) return;
    mt += dt;
    if (slide) {
      slide.t = Math.min(SLIDE, slide.t + dt);
      if (slide.t === SLIDE) {
        center = (center + slide.dir + 5) % 5;
        slide = null; rest = 0;
        announce();
      }
    } else if ((rest += dt) >= REST) {
      slide = { dir: 1, t: 0 };
    }
    draw(progress());
  });

  canvas.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(e.key === 'ArrowRight' ? 1 : -1);
  });
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
  document.getElementById('cast-prev').addEventListener('click', () => go(-1));
  document.getElementById('cast-next').addEventListener('click', () => go(1));
  NM.onMotion(() => draw(progress()));
  NM.watch(canvas.closest('.hero'), v => { visible = v; }, '0px');
  NM.sized(canvas, resize);

  Promise.all(cast.map(c => NM.img(c.name))).then(list => {
    images = list;
    ready = true;
    announce();
    resize();
  }).catch(() => {
    canvas.hidden = true;
    document.querySelector('.hero-fallback').hidden = false;
  });
}

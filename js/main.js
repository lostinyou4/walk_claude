/* Page glue: motion toggle, hero copy rotation, parallax, scroll reveal, head marquee, sign-up form. */
{
  const $ = s => document.querySelector(s);
  const root = document.documentElement;

  /* motion toggle — stops every canvas and CSS loop */
  const toggle = $('#motion-toggle');
  function syncMotion() {
    const off = NM.still();
    toggle.textContent = NM.paused ? 'PLAY' : 'PAUSE';
    toggle.setAttribute('aria-pressed', String(NM.paused));
    toggle.setAttribute('aria-label', NM.paused ? '캐릭터 움직임 다시 재생' : '캐릭터 움직임 멈추기');
    root.classList.toggle('motion-off', off);
  }
  toggle.addEventListener('click', () => NM.setPaused(!NM.paused));
  NM.onMotion(syncMotion);
  syncMotion();

  /* hero catch copy alternates every 4.8 s */
  const catches = [...document.querySelectorAll('.hero-catch')];
  let catchIndex = 0;
  setInterval(() => {
    if (NM.still() || document.hidden) return;
    catches[catchIndex].classList.remove('is-active');
    catchIndex = (catchIndex + 1) % catches.length;
    catches[catchIndex].classList.add('is-active');
  }, 4800);

  /* hero depth: big word and characters drift at different speeds */
  const hero = $('.hero');
  let queued = false;
  function depth() {
    queued = false;
    const y = NM.reduced.matches ? 0 : Math.min(scrollY, innerHeight);
    hero.style.setProperty('--word-shift', y * .18 + 'px');
    hero.style.setProperty('--cast-shift', y * .06 + 'px');
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(depth); } }, { passive: true });
  depth();

  /* in-page links (#feed, #join, …) glide. Smooth scrolling is switched on only for that jump: as a page-wide CSS
     default it would upset GSAP ScrollTrigger, which moves the scroll position itself while measuring the feed pin.
     The link still does its own work (hash, focus); this runs just before it. */
  let glide = 0;
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || link.getAttribute('href').length < 2 || NM.reduced.matches) return;
    root.style.scrollBehavior = 'smooth';
    clearTimeout(glide);
    glide = setTimeout(() => { root.style.scrollBehavior = ''; }, 1500);
  });

  /* footer effect: plans is pinned (CSS sticky) once its bottom meets the bottom of the screen, and the marquee +
     join slide up over it. That needs its height for `top`; FAQ items opening and closing change it too. */
  const plans = $('.plans');
  new ResizeObserver(() => plans.style.setProperty('--plans-h', plans.offsetHeight + 'px')).observe(plans);

  /* fade sections up as they arrive */
  const reveal = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); reveal.unobserve(e.target); }
  }), { threshold: .1 });
  document.querySelectorAll('.reveal').forEach(el => reveal.observe(el));

  /* marquee of faces, each cropped from its figure on a small canvas */
  const faces = ['cast-1', 'nomad-boy', 'cast-3', 'cast-2', 'cast-4'];
  const words = ['NOMAD.', 'YOUR FEED.'];
  function faceCanvas(name, im) {
    const [[x1, y1], [x2, y2]] = NM.A[name].eyes, d = Math.hypot(x2 - x1, y2 - y1);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, sw = d * 3.7, sh = d * 4.3;
    const c = document.createElement('canvas');
    c.width = 220; c.height = Math.round(220 * sh / sw);
    c.className = 'loop-face';
    c.getContext('2d').drawImage(im, mx - sw / 2, my - d * 2.35, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  Promise.all(faces.map(n => NM.img(n))).then(list => {
    const track = $('.loop-track');
    for (let copy = 0; copy < 2; copy++) {
      const group = document.createElement('div');
      group.className = 'loop-group';
      list.forEach((im, i) => {
        const item = document.createElement('div');
        item.className = 'loop-item';
        const word = document.createElement('span');
        word.className = 'loop-word';
        word.textContent = words[i % 2];
        item.append(word, faceCanvas(faces[i], im));
        group.append(item);
      });
      track.append(group);
    }
  }).catch(() => {});

  /* sign-up: fill → confirm → done (demo: nothing leaves the page) */
  const form = $('#join-form'), confirmBox = $('#join-confirm'), doneBox = $('#join-done');

  /* the page's own font only holds the characters the page uses (see css/style.css), so before anyone types, fetch
     the full Pretendard — split by Unicode range, the browser downloads just the pieces the typed text needs */
  form.addEventListener('focusin', () => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
    document.head.append(css);
  }, { once: true });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const rows = [['닉네임', data.get('nick')], ['이메일', data.get('email')],
      ['사용 방식', data.get('use') || '아직 모르겠어요'], ['한마디', data.get('note') || '—']];
    const list = confirmBox.querySelector('dl');
    list.replaceChildren(...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      return [dt, dd];
    }));
    form.hidden = true;
    confirmBox.hidden = false;
    confirmBox.querySelector('h3').focus();
  });
  $('#join-edit').addEventListener('click', () => {
    confirmBox.hidden = true;
    form.hidden = false;
    form.querySelector('input').focus();
  });
  $('#join-send').addEventListener('click', () => {
    confirmBox.hidden = true;
    doneBox.hidden = false;
    doneBox.querySelector('h3').focus();
  });
  $('#join-again').addEventListener('click', () => {
    form.reset();
    doneBox.hidden = true;
    form.hidden = false;
  });
}

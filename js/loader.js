/* Loading screen: the skater's silhouette rolls in place while every figure downloads. */
{
  const overlay = document.getElementById('loader');
  const canvas = document.getElementById('loader-walker');
  const bar = document.getElementById('loader-progress');
  const ctx = canvas.getContext('2d');
  const names = Object.keys(NM.A);
  const started = performance.now();
  const inkColor = getComputedStyle(overlay).color || '#252726';
  let loaded = 0, done = false, ink = null;

  function silhouette(im) {
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = inkColor;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function paint(now) {
    if (done) return;
    requestAnimationFrame(paint);
    if (!ink) return;
    const t = NM.reduced.matches ? 0 : now - started;
    const W = canvas.width, H = canvas.height, h = H * .78, s = h / ink.height, w = ink.width * s;
    ctx.clearRect(0, 0, W, H);
    // road: evenly spaced dashes sliding left, each a parallelogram leaning his way (top-right and bottom-left
    // corners stick out). DH height, DL length, STEP dash + space, LEAN how far the top edge sits ahead of the
    // bottom one (canvas px: half of these on screen). N dashes cycle through N × STEP, wider than the canvas.
    const DH = 8, DL = 34, STEP = 52, N = 7, LEAN = 7, y = H - 14;
    ctx.fillStyle = inkColor;
    ctx.globalAlpha = .3;
    for (let i = 0; i < N; i++) {
      const x = ((i * STEP - t * .25) % (N * STEP) + N * STEP) % (N * STEP) - STEP;
      ctx.beginPath();
      ctx.moveTo(x + LEAN, y); ctx.lineTo(x + LEAN + DL, y); ctx.lineTo(x + DL, y + DH); ctx.lineTo(x, y + DH);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const bob = Math.sin(t / 140) * 2.5;
    ctx.save();
    ctx.translate(W / 2, H - 22 + bob);
    ctx.rotate(Math.sin(t / 380) * .03);
    ctx.drawImage(ink, -w / 2, -h, w, h);
    ctx.restore();
  }

  function finish() {
    if (done) return;
    done = true;
    clearTimeout(safety);
    bar.style.transform = 'scaleX(1)';
    overlay.classList.add('is-finished');
    setTimeout(() => {
      document.documentElement.classList.remove('is-loading');
      overlay.remove();
    }, NM.reduced.matches ? 0 : 420);
  }
  const safety = setTimeout(finish, 9000);

  NM.img('boy-skate').then(im => { ink = silhouette(im); }).catch(() => {});
  requestAnimationFrame(paint);
  Promise.all(names.map(n => NM.img(n).catch(() => null).then(() => {
    loaded++;
    bar.style.transform = `scaleX(${Math.min(.96, loaded / names.length)})`;
  }))).then(() => {
    const wait = Math.max(0, 700 - (performance.now() - started));
    setTimeout(finish, wait);
  });
}

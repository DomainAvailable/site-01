// Agent badges flip on click. "Start 100 agents" fills the grid, then agents pick up work.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const b of document.querySelectorAll('[data-badge]')) {
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/Show specialties\.|Hide specialties\./, on ? 'Hide specialties.' : 'Show specialties.'));
  });
}

for (const root of document.querySelectorAll('[data-scale]')) {
  const btn = root.querySelector('[data-scale-btn]');
  const count = root.querySelector('[data-scale-count]');
  const minis = [...root.querySelectorAll('.mini')];
  let timers = [];

  const clear = () => {
    timers.forEach(clearTimeout);
    timers.forEach(clearInterval);
    timers = [];
    minis.forEach((m) => m.classList.remove('on', 'busy'));
    count.textContent = '0';
  };

  btn.addEventListener('click', () => {
    clear();
    const order = minis.map((_, i) => i).sort(() => Math.random() - 0.5);
    if (reduce) {
      minis.forEach((m) => m.classList.add('on'));
      count.textContent = String(minis.length);
      return;
    }
    order.forEach((i, k) => {
      timers.push(setTimeout(() => {
        minis[i].classList.add('on');
        count.textContent = String(k + 1);
      }, k * 22));
    });
    // Once all are running, agents flicker between idle and busy as they work tasks.
    timers.push(setTimeout(() => {
      timers.push(setInterval(() => {
        for (let n = 0; n < 6; n++) minis[Math.floor(Math.random() * minis.length)].classList.toggle('busy');
      }, 260));
    }, minis.length * 22 + 300));
  });
}

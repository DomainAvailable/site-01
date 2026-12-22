// Headlines land one on top of another, faster as they escalate.
// Starts when the pile comes into view. Reduced motion: the whole pile, at once.
import { rng } from './rng.js';

export function startHeadlines(pile, replay) {
  const cards = [...pile.querySelectorAll('.card')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timers = [];
  let played = false;

  function place() {
    const r = rng(7);
    const W = pile.clientWidth;
    const H = pile.clientHeight;
    // A grid of landing spots, visited in a scattered order, so each new card lands clear of the
    // last few and covers older ones.
    const cols = W > 900 ? 3 : 2;
    const rows = 5;
    const order = [];
    for (let k = 0; k < cols * rows; k++) order.push(k);
    for (let k = order.length - 1; k > 0; k--) {
      const j = Math.floor(r() * (k + 1));
      [order[k], order[j]] = [order[j], order[k]];
    }
    cards.forEach((c, i) => {
      const w = c.offsetWidth;
      const h = c.offsetHeight;
      const slot = order[i % order.length];
      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const jitter = () => (r() - 0.5) * 36;
      const x = Math.min(Math.max(0, W - w), Math.max(0, (col / (cols - 1)) * (W - w) + jitter()));
      const y = Math.min(Math.max(0, H - h), Math.max(0, (row / (rows - 1)) * (H - h) + jitter()));
      c.style.left = `${x.toFixed(0)}px`;
      c.style.top = `${y.toFixed(0)}px`;
      c.style.zIndex = String(i + 1);
      c.style.setProperty('--rot', `${((r() - 0.5) * 4).toFixed(2)}deg`);
    });
  }

  function clear() {
    timers.forEach(clearTimeout);
    timers = [];
    cards.forEach((c) => c.classList.remove('is-in', 'is-old'));
  }

  function play() {
    clear();
    played = true;
    if (replay) replay.hidden = true;
    let t = 300;
    cards.forEach((c, i) => {
      timers.push(
        setTimeout(() => {
          c.classList.add('is-in');
          // Keep the latest few bright.
          if (i >= 4) cards[i - 4].classList.add('is-old');
          if (i === cards.length - 1 && replay) replay.hidden = false;
        }, t),
      );
      // Starts at about 1.1 s apart and speeds up to about 0.35 s.
      t += 1100 - (750 * i) / Math.max(1, cards.length - 1);
    });
  }

  place();
  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(place, 120);
  }).observe(pile);

  if (reduce) {
    cards.forEach((c, i) => {
      c.classList.add('is-in');
      if (i < cards.length - 4) c.classList.add('is-old');
    });
    return;
  }

  replay?.addEventListener('click', play);

  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting && !played) play();
    },
    { threshold: 0.45 },
  );
  io.observe(pile);
}

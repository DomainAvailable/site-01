// The four forces: each selected force multiplies the curve. All four together reach the peak.
// Forces switch on one at a time as the section comes into view, until the visitor takes over.

const W = 640, H = 400, L = 56, R = 24, T = 28, B = 48;
const X0 = 2025, X1 = 2029.6;

export function startForces(root) {
  const peak = parseFloat(root.dataset.peak) || 29;
  const top = parseFloat(root.dataset.top) || peak * 1.08;
  const buttons = [...root.querySelectorAll('[data-force]')];
  const line = root.querySelector('[data-line]');
  const area = root.querySelector('[data-area]');
  const marker = root.querySelector('[data-peak-marker]');
  const label = root.querySelector('[data-peak-label]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const a = Math.pow(peak, 1 / buttons.length) - 1;
  const sx = (t) => L + ((t - X0) / (X1 - X0)) * (W - L - R);
  const sy = (v) => H - B - (v / (top * 1.04)) * (H - T - B);

  // Shape of the threat over time: slow growth, a sharp climb from April 2027, a peak in late 2028.
  const logistic = (t, c, k) => 1 / (1 + Math.exp(-(t - c) / k));
  const raw = (t) => 0.04 * (t - X0) + logistic(t, 2027.95, 0.28) * (1 - 0.3 * logistic(t, 2029.25, 0.18));
  const samples = Array.from({ length: 120 }, (_, i) => X0 + (i / 119) * (X1 - X0));
  const maxRaw = Math.max(...samples.map(raw));
  const shape = (t) => raw(t) / maxRaw;

  let level = 0;        // shown, animated count of active forces (fractional while tweening)
  let target = 0;
  let raf = 0;

  function curve(n) {
    return samples.map((t) => [t, Math.pow(1 + a * shape(t), n)]);
  }

  function render(n) {
    const pts = curve(n);
    const d = pts.map(([t, v], i) => `${i ? 'L' : 'M'}${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join('');
    line.setAttribute('d', d);
    area.setAttribute('d', `${d}L${sx(X1)},${sy(0)}L${sx(X0)},${sy(0)}Z`);
    let best = pts[0];
    for (const p of pts) if (p[1] > best[1]) best = p;
    marker.setAttribute('transform', `translate(${sx(best[0]).toFixed(1)},${sy(best[1]).toFixed(1)})`);
    label.textContent = `${best[1] < 10 ? best[1].toFixed(1) : Math.round(best[1])}x`;
  }

  function animate() {
    cancelAnimationFrame(raf);
    if (reduce) {
      level = target;
      render(level);
      return;
    }
    const from = level;
    const start = performance.now();
    const dur = 900;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      level = from + (target - from) * e;
      render(level);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function sync() {
    target = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true').length;
    animate();
  }

  let userTookOver = false;
  let timers = [];

  for (const b of buttons) {
    b.addEventListener('click', () => {
      userTookOver = true;
      timers.forEach(clearTimeout);
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      sync();
    });
  }

  render(0);

  const reveal = () => {
    if (userTookOver) return;
    buttons.forEach((b, i) => {
      timers.push(
        setTimeout(() => {
          if (userTookOver) return;
          b.setAttribute('aria-pressed', 'true');
          sync();
        }, reduce ? 0 : 700 + i * 1100),
      );
    });
  };

  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        reveal();
        io.disconnect();
      }
    },
    { threshold: 0.35 },
  );
  io.observe(root);
}

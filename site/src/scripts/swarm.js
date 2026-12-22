// Two swarms over one estate. Attacking agents probe systems and open weak points.
// Stabyl agents find each weak point and seal it. New flaws keep appearing, so the work never stops.

import { rng } from './rng.js';

const NORMAL = 0, EXPOSED = 1, SEALED = 2;

export function startSwarm(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = rng(11);

  let w = 0, h = 0, dpr = 1;
  let nodes = [];
  let attackers = [];
  let defenders = [];
  let pulses = [];
  let running = false;
  let raf = 0;
  let last = 0;
  let decayTimer = 0;

  const ACCENT = '2, 209, 253';
  const RISK = '201, 113, 74';

  function build() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    // Hex grid of systems.
    const size = Math.max(10, Math.min(w, h) / 22);
    const dx = size * 2.3;
    const dy = size * 2;
    nodes = [];
    for (let row = 0, y = size * 2; y < h - size * 1.5; row++, y += dy) {
      for (let x = size * 2 + (row % 2 ? dx / 2 : 0); x < w - size * 1.5; x += dx) {
        if (r() < 0.18) continue;
        const roll = r();
        nodes.push({ x, y, size, state: roll < 0.4 ? EXPOSED : NORMAL, glow: 0, claimed: null });
      }
    }

    const count = Math.max(8, Math.round(nodes.length / 6));
    const agent = (side) => ({
      x: side === 'a' ? -10 : w + 10,
      y: r() * h,
      vx: 0,
      vy: 0,
      target: null,
      wait: 0,
      speed: side === 'a' ? 70 + r() * 40 : 95 + r() * 45,
      trail: [],
    });
    attackers = Array.from({ length: count }, () => agent('a'));
    defenders = Array.from({ length: count }, () => agent('d'));
    pulses = [];
  }

  function hex(x, y, s) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = x + s * Math.cos(a);
      const py = y + s * Math.sin(a);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }

  function pickAttackTarget() {
    const open = nodes.filter((n) => n.state !== SEALED);
    return open.length ? open[Math.floor(Math.random() * open.length)] : null;
  }

  function pickDefendTarget(d) {
    let best = null;
    let bd = Infinity;
    for (const n of nodes) {
      if (n.state !== EXPOSED || (n.claimed && n.claimed !== d)) continue;
      const dist = (n.x - d.x) ** 2 + (n.y - d.y) ** 2;
      if (dist < bd) { bd = dist; best = n; }
    }
    return best;
  }

  function move(a, dt) {
    if (!a.target) return false;
    const ddx = a.target.x - a.x;
    const ddy = a.target.y - a.y;
    const dist = Math.hypot(ddx, ddy);
    if (dist < 3) return true;
    const sp = (a.speed * dt) / 1000;
    a.vx += ((ddx / dist) * sp - a.vx) * 0.12;
    a.vy += ((ddy / dist) * sp - a.vy) * 0.12;
    a.x += a.vx;
    a.y += a.vy;
    a.trail.push([a.x, a.y]);
    if (a.trail.length > 14) a.trail.shift();
    return false;
  }

  function step(dt) {
    for (const a of attackers) {
      if (a.wait > 0) { a.wait -= dt; continue; }
      if (!a.target || a.target.state === SEALED) a.target = pickAttackTarget();
      if (move(a, dt)) {
        if (a.target.state === NORMAL) {
          a.target.state = EXPOSED;
          a.target.glow = 1;
        }
        a.wait = 300 + Math.random() * 500;
        a.target = pickAttackTarget();
      }
    }

    for (const d of defenders) {
      if (d.wait > 0) { d.wait -= dt; continue; }
      if (!d.target || d.target.state !== EXPOSED) {
        if (d.target) d.target.claimed = null;
        d.target = pickDefendTarget(d);
        if (d.target) d.target.claimed = d;
        else d.target = nodes[Math.floor(Math.random() * nodes.length)];
      }
      if (move(d, dt)) {
        if (d.target.state === EXPOSED) {
          d.target.state = SEALED;
          d.target.claimed = null;
          d.target.glow = 1;
          pulses.push({ x: d.target.x, y: d.target.y, t: 0 });
          d.wait = 250;
        }
        d.target = null;
      }
    }

    // New flaws keep appearing on sealed systems.
    decayTimer -= dt;
    if (decayTimer <= 0) {
      decayTimer = 500 + Math.random() * 700;
      const sealed = nodes.filter((n) => n.state === SEALED);
      if (sealed.length > nodes.length * 0.55) sealed[Math.floor(Math.random() * sealed.length)].state = NORMAL;
    }

    for (const n of nodes) n.glow = Math.max(0, n.glow - dt / 900);
    for (const p of pulses) p.t += dt / 900;
    pulses = pulses.filter((p) => p.t < 1);
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (const n of nodes) {
      hex(n.x, n.y, n.size * 0.82);
      if (n.state === EXPOSED) {
        ctx.fillStyle = `rgba(${RISK}, ${0.18 + n.glow * 0.3})`;
        ctx.strokeStyle = `rgba(${RISK}, ${0.65 + n.glow * 0.35})`;
      } else if (n.state === SEALED) {
        ctx.fillStyle = `rgba(${ACCENT}, ${0.07 + n.glow * 0.25})`;
        ctx.strokeStyle = `rgba(${ACCENT}, ${0.55 + n.glow * 0.45})`;
      } else {
        ctx.fillStyle = 'rgba(160, 180, 205, 0.03)';
        ctx.strokeStyle = 'rgba(160, 180, 205, 0.22)';
      }
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();
      if (n.state === SEALED) {
        ctx.fillStyle = `rgba(${ACCENT}, 0.9)`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const p of pulses) {
      ctx.strokeStyle = `rgba(${ACCENT}, ${0.6 * (1 - p.t)})`;
      ctx.lineWidth = 1;
      hex(p.x, p.y, 10 + p.t * 22);
      ctx.stroke();
    }

    const drawAgents = (list, rgb, tri) => {
      for (const a of list) {
        for (let i = 1; i < a.trail.length; i++) {
          ctx.strokeStyle = `rgba(${rgb}, ${(i / a.trail.length) * 0.35})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.trail[i - 1][0], a.trail[i - 1][1]);
          ctx.lineTo(a.trail[i][0], a.trail[i][1]);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(${rgb}, 1)`;
        if (tri) {
          const ang = Math.atan2(a.vy, a.vx);
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(4.5, 0);
          ctx.lineTo(-3.5, 3);
          ctx.lineTo(-3.5, -3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(a.x, a.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(${rgb}, 0.18)`;
          ctx.beginPath();
          ctx.arc(a.x, a.y, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    drawAgents(attackers, RISK, true);
    drawAgents(defenders, ACCENT, false);
  }

  function frame(now) {
    const dt = Math.min(48, now - last);
    last = now;
    step(dt);
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  build();
  if (reduce) {
    // A still frame partway through the work: most weak points sealed, agents in place.
    for (let i = 0; i < 260; i++) step(32);
    draw();
    return;
  }
  draw();

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { build(); draw(); }, 150);
  }).observe(canvas);

  new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()), { threshold: 0.1 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : null));
}

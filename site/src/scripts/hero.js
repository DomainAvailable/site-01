// Hero scene: a city of lights on the horizon at night, a storm front building above it.
// Slow and quiet. Draws one still frame when the visitor prefers reduced motion.

import { rng } from './rng.js';

export function startHero(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let w = 0, h = 0, dpr = 1;
  let city = null;          // offscreen canvas with the skyline
  let lights = [];          // twinkling lights
  let clouds = [];
  let running = false;
  let raf = 0;
  let flash = 0;
  let nextFlash = 5000;
  let flashX = 0.7;
  let last = performance.now();

  function build() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const r = rng(7);
    const horizon = h * 0.8;

    // Skyline on an offscreen canvas.
    city = document.createElement('canvas');
    city.width = w * dpr;
    city.height = h * dpr;
    const c = city.getContext('2d');
    c.scale(dpr, dpr);

    // Ground grid, faint, in perspective.
    c.strokeStyle = 'rgba(2, 209, 253, 0.05)';
    c.lineWidth = 1;
    const vx = w * 0.5;
    for (let i = -24; i <= 24; i++) {
      c.beginPath();
      c.moveTo(vx + i * 6, horizon);
      c.lineTo(vx + i * (w / 10), h);
      c.stroke();
    }
    for (let j = 1; j < 9; j++) {
      const y = horizon + (h - horizon) * Math.pow(j / 9, 1.8);
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }

    // Buildings.
    lights = [];
    let x = -10;
    while (x < w + 10) {
      const centre = 1 - Math.abs(x / w - 0.62) * 1.3;
      const bw = 8 + r() * 26;
      const bh = (8 + r() * 40 + Math.max(0, centre) * r() * 110) * (h / 900);
      const top = horizon - bh;
      const shade = r();
      c.fillStyle = `rgb(${9 + shade * 6}, ${13 + shade * 8}, ${21 + shade * 10})`;
      c.fillRect(x, top, bw, bh + 1);

      // Windows.
      for (let wy = top + 4; wy < horizon - 3; wy += 5) {
        for (let wx = x + 3; wx < x + bw - 2; wx += 4) {
          if (r() < 0.16) {
            const warm = r() < 0.8;
            const a = 0.35 + r() * 0.55;
            const color = warm ? `rgba(255, 210, 150, ${a})` : `rgba(210, 230, 255, ${a})`;
            c.fillStyle = color;
            c.fillRect(wx, wy, 1.4, 1.4);
            if (r() < 0.06) lights.push({ x: wx, y: wy, a, warm, phase: r() * Math.PI * 2, speed: 0.4 + r() * 1.2 });
          }
        }
      }
      x += bw + r() * 4;
    }

    // A few tall landmarks with beacon lights: the hospital tower, the plant stacks.
    for (const lx of [0.3, 0.62, 0.66, 0.86]) {
      const bx = w * lx;
      const bh = (90 + r() * 70) * (h / 900);
      c.fillStyle = '#0e1622';
      c.fillRect(bx, horizon - bh, 10, bh);
      lights.push({ x: bx + 5, y: horizon - bh - 2, a: 0.9, warm: false, beacon: true, phase: r() * 6, speed: 1.4 });
    }

    // Distant lights on the plain.
    for (let i = 0; i < 260; i++) {
      const px = r() * w;
      const py = horizon + Math.pow(r(), 2.2) * (h - horizon) * 0.5;
      const a = 0.15 + r() * 0.5;
      c.fillStyle = r() < 0.08 ? `rgba(2, 209, 253, ${a})` : `rgba(255, 220, 170, ${a * 0.8})`;
      c.fillRect(px, py, 1.2, 1.2);
    }

    // City glow on the horizon.
    c.save();
    c.translate(w * 0.62, horizon);
    c.scale(1, 0.35);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.55);
    glow.addColorStop(0, 'rgba(255, 190, 120, 0.09)');
    glow.addColorStop(1, 'rgba(255, 190, 120, 0)');
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, w * 0.55, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Storm clouds.
    clouds = Array.from({ length: 9 }, (_, i) => ({
      x: r() * w,
      y: h * (0.02 + r() * 0.22),
      rx: w * (0.18 + r() * 0.25),
      ry: h * (0.08 + r() * 0.12),
      speed: 3 + r() * 6,
      shade: 0.5 + r() * 0.4,
      layer: i % 3,
    }));
  }

  function draw(t, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Lightning, rare and distant.
    if (!reduce) {
      nextFlash -= dt;
      if (nextFlash <= 0) {
        flash = 1;
        flashX = 0.35 + Math.random() * 0.6;
        nextFlash = 7000 + Math.random() * 9000;
      }
      flash = Math.max(0, flash - dt / 700);
    }
    const f = flash > 0 ? flash * (0.6 + 0.4 * Math.sin(t / 30)) : 0;

    // Clouds.
    for (const cl of clouds) {
      if (!reduce) {
        cl.x += (cl.speed * dt) / 1000;
        if (cl.x - cl.rx > w) cl.x = -cl.rx;
      }
      const g = ctx.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.rx);
      const near = Math.max(0, 1 - Math.abs(cl.x / w - flashX) * 2.5);
      const lit = f * near;
      g.addColorStop(0, `rgba(${30 + lit * 120}, ${40 + lit * 130}, ${58 + lit * 150}, ${cl.shade})`);
      g.addColorStop(0.6, `rgba(20, 28, 42, ${cl.shade * 0.45})`);
      g.addColorStop(1, 'rgba(10, 14, 22, 0)');
      ctx.save();
      ctx.translate(cl.x, cl.y);
      ctx.scale(1, cl.ry / cl.rx);
      ctx.translate(-cl.x, -cl.y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (f > 0) {
      ctx.fillStyle = `rgba(160, 190, 230, ${f * 0.05})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.drawImage(city, 0, 0, w, h);

    // Twinkling lights and beacons.
    for (const l of lights) {
      const k = reduce ? 1 : 0.55 + 0.45 * Math.sin(l.phase + (t / 1000) * l.speed);
      if (l.beacon) {
        const on = reduce || Math.sin(l.phase + t / 600) > 0.2;
        if (!on) continue;
        const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 6);
        g.addColorStop(0, 'rgba(2, 209, 253, 0.85)');
        g.addColorStop(1, 'rgba(2, 209, 253, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(l.x - 6, l.y - 6, 12, 12);
      } else {
        ctx.fillStyle = l.warm ? `rgba(255, 215, 160, ${l.a * k})` : `rgba(220, 235, 255, ${l.a * k})`;
        ctx.fillRect(l.x - 0.3, l.y - 0.3, 2, 2);
      }
    }
  }

  function frame(now) {
    const dt = Math.min(64, now - last);
    last = now;
    draw(now, dt);
    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduce) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  build();
  draw(performance.now(), 0);

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      build();
      draw(performance.now(), 0);
    }, 120);
  }).observe(canvas);

  if (!reduce) {
    new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop())).observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }
}

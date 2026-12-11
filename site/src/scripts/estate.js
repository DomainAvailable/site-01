// Drives a service page's estate graphic.
// Each tab is a stage. Stages play in turn while the graphic is on screen; choosing a tab
// stops the autoplay and shows that stage from its start. Reduced motion: each tab shows the
// end state of its stage, with no agents and no autoplay.
//
// Scripted services animate node states one at a time, with a swarm of Stabyl agents drawn on
// a canvas over the map. Node states: hidden, dim, risk (orange), bad (red), off, ok (cyan), check.

const STEP_MS = 4200;      // class-based stages: time on each
const HOLD_MS = 2200;      // scripted stages: pause after a stage finishes
const LOOP_MS = 16000;     // stages that never finish (protect): time before moving on
const ACCENT = '2, 209, 253';
const RISK = '201, 113, 74';
const HOME = { x: -30, y: 300 };
const BOUNDS = { x0: 70, x1: 930, y0: 70, y1: 560 };

// Stable per-node pseudo-random number in [0, 1).
const hash = (i, salt) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const shuffled = (list, salt) => [...list].sort((a, b) => hash(a.i, salt) - hash(b.i, salt));
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export function startEstate(root) {
  const svg = root.querySelector('svg.estate');
  const canvas = root.querySelector('[data-agents]');
  const ctx2d = canvas.getContext('2d');
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const texts = [...root.querySelectorAll('[data-text]')];
  const panel = root.querySelector('[role="tabpanel"]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scriptName = root.dataset.script;
  const scripted = Boolean(scriptName && SCRIPTS[scriptName]);

  const nodes = [...svg.querySelectorAll('.node')].map((el, i) => ({
    el,
    i,
    x: Number(el.dataset.px),
    y: Number(el.dataset.py),
    c: el.dataset.c,
    legacy: Boolean(el.dataset.legacy),
    v: el.dataset.v,
    s: '',
  }));

  // ---- Map state -------------------------------------------------------------------------
  const classes = new Set();
  const applyClasses = () =>
    svg.setAttribute('class', ['estate', scripted ? 'scripted' : '', ...classes].filter(Boolean).join(' '));
  const addClass = (...c) => { c.forEach((x) => classes.add(x)); applyClasses(); };
  const removeClass = (...c) => { c.forEach((x) => classes.delete(x)); applyClasses(); };
  const setClasses = (list) => { classes.clear(); list.forEach((x) => classes.add(`st-${x}`)); applyClasses(); };

  function set(n, s) {
    n.s = s;
    n.el.dataset.s = s;
    if (s === 'ok' || s === 'check') delete n.el.dataset.ring;
  }
  const flag = (n, name, on = true) => (on ? (n.el.dataset[name] = '1') : delete n.el.dataset[name]);

  // ---- Agents ----------------------------------------------------------------------------
  let agents = [];
  let pulses = [];
  let mode = 'wander'; // wander | work | home
  const tasks = new Map(); // node -> state wanted

  function spawn(count, scattered) {
    for (let k = 0; k < count; k++) {
      const p = scattered
        ? { x: BOUNDS.x0 + Math.random() * (BOUNDS.x1 - BOUNDS.x0), y: BOUNDS.y0 + Math.random() * (BOUNDS.y1 - BOUNDS.y0) }
        : { x: HOME.x - Math.random() * 60, y: HOME.y + (Math.random() - 0.5) * 220 };
      agents.push({ ...p, vx: 0, vy: 0, job: null, wt: null, rest: 0, trail: [], speedK: 0.85 + Math.random() * 0.3 });
    }
  }
  const ensureAgents = (scattered = false) => { if (!agents.length) spawn(14, scattered); };

  function steer(a, tx, ty, speed, dt) {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = (speed * a.speedK * dt) / 1000;
    a.vx += ((dx / d) * sp - a.vx) * 0.14;
    a.vy += ((dy / d) * sp - a.vy) * 0.14;
    a.x += a.vx;
    a.y += a.vy;
    a.trail.push([a.x, a.y]);
    if (a.trail.length > 12) a.trail.shift();
    return d;
  }

  function nearestTask(a) {
    let best = null;
    let bd = Infinity;
    for (const n of tasks.keys()) {
      const d = (n.x - a.x) ** 2 + (n.y - a.y) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  function step(dt) {
    for (const a of agents) {
      if (a.rest > 0) { a.rest -= dt; continue; }

      // Someone else already fixed it.
      if (a.job && a.job.node.s === a.job.state) a.job = null;

      if (!a.job && mode === 'work' && tasks.size) {
        const n = nearestTask(a);
        a.job = { node: n, state: tasks.get(n), speed: 170 };
        tasks.delete(n);
      }

      if (a.job) {
        const d = steer(a, a.job.node.x, a.job.node.y, a.job.speed, dt);
        if (d < 5) {
          set(a.job.node, a.job.state);
          pulses.push({ x: a.job.node.x, y: a.job.node.y, t: 0, rgb: ACCENT });
          a.job = null;
          a.rest = 320;
        }
      } else if (mode === 'home') {
        steer(a, HOME.x, a.y + (HOME.y - a.y) * 0.02, 300, dt);
      } else {
        if (!a.wt || Math.hypot(a.wt.x - a.x, a.wt.y - a.y) < 12) {
          a.wt = {
            x: Math.min(BOUNDS.x1, Math.max(BOUNDS.x0, a.x + (Math.random() - 0.5) * 320)),
            y: Math.min(BOUNDS.y1, Math.max(BOUNDS.y0, a.y + (Math.random() - 0.5) * 240)),
          };
        }
        steer(a, a.wt.x, a.wt.y, 34, dt);
      }
    }
    if (mode === 'home') agents = agents.filter((a) => a.x > HOME.x + 8);
    for (const p of pulses) p.t += dt / 900;
    pulses = pulses.filter((p) => p.t < 1);
  }

  // Canvas sized to the SVG; drawn in viewBox units (1000 × 600).
  let scale = 1;
  let dpr = 1;
  function size() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    scale = r.width / 1000;
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
  }

  function hexPath(x, y, r) {
    ctx2d.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i + Math.PI / 6;
      const px = x + r * Math.cos(ang);
      const py = y + r * Math.sin(ang);
      i ? ctx2d.lineTo(px, py) : ctx2d.moveTo(px, py);
    }
    ctx2d.closePath();
  }

  function draw() {
    ctx2d.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx2d.clearRect(0, 0, 1000, 600);
    for (const p of pulses) {
      ctx2d.strokeStyle = `rgba(${p.rgb}, ${0.7 * (1 - p.t)})`;
      ctx2d.lineWidth = 1.2;
      hexPath(p.x, p.y, 18 + p.t * 22);
      ctx2d.stroke();
    }
    for (const a of agents) {
      for (let i = 1; i < a.trail.length; i++) {
        ctx2d.strokeStyle = `rgba(${ACCENT}, ${(i / a.trail.length) * 0.4})`;
        ctx2d.lineWidth = 1.2;
        ctx2d.beginPath();
        ctx2d.moveTo(a.trail[i - 1][0], a.trail[i - 1][1]);
        ctx2d.lineTo(a.trail[i][0], a.trail[i][1]);
        ctx2d.stroke();
      }
      ctx2d.fillStyle = `rgba(${ACCENT}, 0.2)`;
      ctx2d.beginPath();
      ctx2d.arc(a.x, a.y, 7, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.fillStyle = `rgba(${ACCENT}, 1)`;
      ctx2d.beginPath();
      ctx2d.arc(a.x, a.y, 3, 0, Math.PI * 2);
      ctx2d.fill();
    }
  }

  let visible = false;
  let raf = 0;
  let last = 0;
  const waiters = [];
  function frame(now) {
    const dt = Math.min(48, now - last);
    last = now;
    step(dt);
    draw();
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].done()) { waiters[i].resolve(); waiters.splice(i, 1); }
    }
    if (visible) raf = requestAnimationFrame(frame);
  }
  const until = (done) => new Promise((resolve) => waiters.push({ done, resolve }));

  // ---- Stage helpers handed to the scripts -------------------------------------------------
  let gen = 0;
  function helpers(alive) {
    const pause = (ms) => delay(ms).then(alive);
    return {
      nodes,
      set,
      flag,
      addClass,
      removeClass,
      alive,
      pause,
      /** Shows nodes one by one in a random order, each in its starting state. */
      async populate(list, stateOf, total) {
        const order = shuffled(list, 5);
        const gap = total / order.length;
        for (const n of order) {
          set(n, stateOf(n));
          if (!(await pause(gap))) return false;
        }
        return true;
      },
      /** Applies a change node by node, at a steady pace, without agents. */
      async stagger(list, fn, gap) {
        for (const n of shuffled(list, 9)) {
          fn(n);
          if (!(await pause(gap))) return false;
        }
        return true;
      },
      /** Sends the swarm to every node in the list; each node takes the state when an agent reaches it. */
      async work(list, state) {
        if (!list.length) return alive();
        ensureAgents();
        list.forEach((n) => tasks.set(n, state));
        mode = 'work';
        await until(() => !alive() || (!tasks.size && agents.every((a) => !a.job)));
        if (!alive()) return false;
        mode = 'wander';
        return true;
      },
      wander() { ensureAgents(true); mode = 'wander'; },
      async home() {
        mode = 'home';
        await until(() => !alive() || !agents.length);
        return alive();
      },
      /** The swarm drifts; now and then a system turns orange and part of the swarm rushes to fix it. */
      async protect() {
        ensureAgents(true);
        mode = 'wander';
        while (alive()) {
          if (!(await pause(1600 + Math.random() * 2600))) return;
          const pool = nodes.filter((n) => n.s === 'ok');
          const k = Math.random() < 0.35 ? 2 : 1;
          for (let j = 0; j < k && pool.length; j++) {
            const n = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
            set(n, 'risk');
            pulses.push({ x: n.x, y: n.y, t: 0, rgb: RISK });
            // Let the flaw show for a moment before the swarm reacts.
            setTimeout(() => {
              if (!alive()) return;
              const free = agents
                .filter((a) => !a.job)
                .sort((a, b) => (a.x - n.x) ** 2 + (a.y - n.y) ** 2 - ((b.x - n.x) ** 2 + (b.y - n.y) ** 2));
              free.slice(0, 3).forEach((a) => (a.job = { node: n, state: 'ok', speed: 230 }));
            }, 700);
          }
        }
      },
    };
  }

  function reset() {
    tasks.clear();
    agents = [];
    pulses = [];
    mode = 'wander';
    classes.clear();
    applyClasses();
    if (scripted) {
      for (const n of nodes) {
        set(n, 'hidden');
        delete n.el.dataset.cov;
        delete n.el.dataset.ring;
      }
    }
  }

  const stages = scripted
    ? SCRIPTS[scriptName]({ nodes, set, flag, addClass, removeClass })
    : JSON.parse(root.dataset.states || '[]').map((cls) => ({
        finish: () => setClasses(cls),
        play: async (h) => { setClasses(cls); await h.pause(STEP_MS); },
        hold: 0,
      }));

  // ---- Tabs and autoplay -------------------------------------------------------------------
  let current = 0;
  let manual = false;
  let started = false;

  function showTab(i) {
    current = i;
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === i));
      t.tabIndex = j === i ? 0 : -1;
    });
    texts.forEach((t, j) => (t.hidden = j !== i));
    panel.setAttribute('aria-labelledby', tabs[i].id);
  }

  async function run(k, fresh) {
    const g = ++gen;
    const alive = () => g === gen;
    showTab(k);
    if (fresh) {
      reset();
      for (let i = 0; i < k; i++) stages[i].finish();
    }
    if (reduce) {
      stages[k].finish();
      draw();
      return;
    }
    const h = helpers(alive);
    const played = stages[k].play(h);
    if (manual) return;
    if (stages[k].loop) await delay(LOOP_MS);
    else {
      await played;
      await delay(stages[k].hold ?? HOLD_MS);
    }
    if (!alive() || manual) return;
    const next = (k + 1) % stages.length;
    run(next, next === 0);
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => {
      manual = true;
      started = true;
      run(i, true);
    });
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const j = (i + d + tabs.length) % tabs.length;
      tabs[j].focus();
      tabs[j].click();
    });
  });

  size();
  new ResizeObserver(() => { size(); draw(); }).observe(canvas);

  // Before it starts: the first stage's end state, so the map is never blank.
  reset();
  stages[0].finish();

  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
        if (!started) {
          started = true;
          if (reduce) run(0, true);
          else run(0, true);
        }
      }
    },
    { threshold: 0.35 },
  ).observe(root);
}

// ---- Service scripts ---------------------------------------------------------------------------
// Each returns its stages, in tab order. finish() sets the stage's end state at once;
// play(h) animates it from the previous stage's end state.

const SCRIPTS = {
  counterswarm({ nodes, set, addClass, removeClass }) {
    const start = (n) => (n.legacy || hash(n.i, 1) < 0.7 ? 'risk' : 'ok');
    const legacy = nodes.filter((n) => n.legacy);
    return [
      {
        // Collect: the estate appears, much of it behind.
        finish() { nodes.forEach((n) => set(n, start(n))); addClass('st-map', 'legacy-link'); },
        async play(h) {
          if (!(await h.pause(400))) return;
          if (!(await h.populate(nodes, start, 3600))) return;
          addClass('st-map', 'legacy-link');
          await h.pause(800);
        },
      },
      {
        // Correct: the swarm brings everything current, then legacy is walled off.
        finish() { nodes.forEach((n) => set(n, 'ok')); removeClass('legacy-link'); addClass('st-contained'); },
        async play(h) {
          if (!(await h.work(nodes.filter((n) => !n.legacy && n.s !== 'ok'), 'ok'))) return;
          h.wander();
          if (!(await h.pause(700))) return;
          addClass('st-contained');
          removeClass('legacy-link');
          if (!(await h.pause(700))) return;
          await h.stagger(legacy, (n) => set(n, 'ok'), 260);
        },
      },
      {
        // Protect: the swarm keeps watch.
        loop: true,
        finish() {},
        play: (h) => h.protect(),
      },
    ];
  },

  rescue({ nodes, set, addClass, removeClass }) {
    const start = (n) => {
      const r = hash(n.i, 2);
      if (n.c === 'identity') return r < 0.5 ? 'bad' : 'risk';
      if (r < 0.2) return 'bad';
      if (n.legacy) return 'risk';
      return r < 0.7 ? 'risk' : 'ok';
    };
    const identity = nodes.filter((n) => n.c === 'identity');
    return [
      {
        // Assess: the estate appears; infected systems in red, identity compromised.
        finish() { nodes.forEach((n) => set(n, start(n))); addClass('st-map', 'st-attack'); },
        async play(h) {
          if (!(await h.pause(400))) return;
          if (!(await h.populate(nodes, start, 3600))) return;
          addClass('st-map', 'st-attack');
          await h.pause(800);
        },
      },
      {
        // Secure: infected systems taken offline, identity recovered, the attacker's path closed.
        finish() {
          nodes.forEach((n) => n.s === 'bad' && set(n, 'off'));
          identity.forEach((n) => set(n, 'ok'));
          addClass('st-path-closed');
        },
        async play(h) {
          if (!(await h.work(nodes.filter((n) => n.s === 'bad'), 'off'))) return;
          if (!(await h.work(identity, 'ok'))) return;
          h.wander();
          addClass('st-path-closed');
          await h.pause(600);
        },
      },
      {
        // Recover: offline systems rebuilt, then everything else brought current.
        finish() { nodes.forEach((n) => set(n, 'ok')); },
        async play(h) {
          if (!(await h.work(nodes.filter((n) => n.s === 'off'), 'ok'))) return;
          if (!(await h.work(nodes.filter((n) => n.s === 'risk'), 'ok'))) return;
          h.wander();
        },
      },
      {
        // Protect: the path is gone; the swarm keeps watch.
        loop: true,
        finish() { removeClass('st-attack', 'st-path-closed'); },
        async play(h) {
          removeClass('st-attack', 'st-path-closed');
          if (!(await h.pause(900))) return;
          await h.protect();
        },
      },
    ];
  },

  fortify({ nodes, set, flag, addClass }) {
    // A few more systems start out of date than the scan alone shows.
    const extra = new Set(
      nodes
        .filter((n) => !n.v && !n.legacy && n.c !== 'identity')
        .sort((a, b) => hash(a.i, 3) - hash(b.i, 3))
        .slice(0, 4),
    );
    const planned = (n) => Boolean(n.v) || extra.has(n);
    const start = (n) => (planned(n) ? 'risk' : 'dim');
    // Coverage shows the truth about the unknown systems: most are not patched.
    const covered = (n) => (n.s !== 'dim' ? n.s : n.c === 'identity' || hash(n.i, 4) < 0.75 ? 'risk' : 'ok');
    const ringed = (n) => planned(n) && !n.legacy;
    const identity = nodes.filter((n) => n.c === 'identity');
    const legacy = nodes.filter((n) => n.legacy);
    return [
      {
        // Plan: the known backlog, grouped into waves.
        finish() {
          nodes.forEach((n) => { set(n, start(n)); flag(n, 'ring', ringed(n)); });
          addClass('st-map');
        },
        async play(h) {
          if (!(await h.populate(nodes, start, 2200))) return;
          addClass('st-map');
          if (!(await h.pause(500))) return;
          await h.stagger(nodes.filter(ringed), (n) => flag(n, 'ring'), 70);
        },
      },
      {
        // Cover: monitoring on every system, which shows most unknown systems are unpatched.
        finish() { nodes.forEach((n) => { flag(n, 'cov'); set(n, covered(n)); }); },
        async play(h) {
          await h.stagger(nodes, (n) => { flag(n, 'cov'); set(n, covered(n)); }, 75);
        },
      },
      {
        // Patch: the swarm patches everything but identity and legacy.
        finish() { nodes.forEach((n) => !n.legacy && n.c !== 'identity' && set(n, 'ok')); },
        async play(h) {
          if (!(await h.work(nodes.filter((n) => !n.legacy && n.c !== 'identity' && n.s !== 'ok'), 'ok'))) return;
          h.wander();
        },
      },
      {
        // Harden: identity.
        finish() { identity.forEach((n) => set(n, 'ok')); },
        async play(h) {
          if (!(await h.work(identity, 'ok'))) return;
          h.wander();
        },
      },
      {
        // Contain: legacy walled off.
        finish() { addClass('st-contained'); legacy.forEach((n) => set(n, 'ok')); },
        async play(h) {
          addClass('st-contained');
          if (!(await h.pause(700))) return;
          await h.stagger(legacy, (n) => set(n, 'ok'), 260);
        },
      },
      {
        // Verify: the swarm goes home and every fix is confirmed.
        finish() { nodes.forEach((n) => set(n, 'check')); },
        async play(h) {
          if (!(await h.home())) return;
          await h.stagger(nodes, (n) => set(n, 'check'), 45);
        },
      },
    ];
  },
};

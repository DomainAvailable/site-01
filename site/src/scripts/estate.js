// Steps through a service's estate graphic. Plays on its own while on screen, and stops
// for good once the visitor picks a step. Reduced motion: no autoplay.

const STEP_MS = 4200;
const LOOP_PAUSE_MS = 3000;

export function startEstate(root) {
  const svg = root.querySelector('svg.estate');
  const states = JSON.parse(root.dataset.states || '[]');
  const buttons = [...root.querySelectorAll('[data-step]')];
  const texts = [...root.querySelectorAll('[data-text]')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let current = -1;
  let timer = 0;
  let manual = false;
  let visible = false;

  root.style.setProperty('--step-ms', `${STEP_MS}ms`);

  function show(i) {
    current = i;
    svg.setAttribute('class', ['estate', ...states[i].map((s) => `st-${s}`)].join(' '));
    buttons.forEach((b, j) => {
      b.setAttribute('aria-pressed', String(j === i));
      b.classList.toggle('is-done', j < i);
      b.classList.remove('is-timing');
    });
    texts.forEach((t, j) => (t.hidden = j !== i));
  }

  function schedule() {
    clearTimeout(timer);
    if (manual || reduce || !visible) return;
    const b = buttons[current];
    if (b) {
      void b.offsetWidth; // restart the progress bar animation
      b.classList.add('is-timing');
    }
    const last = current >= states.length - 1;
    timer = window.setTimeout(() => {
      show(last ? 0 : current + 1);
      schedule();
    }, last ? STEP_MS + LOOP_PAUSE_MS : STEP_MS);
  }

  buttons.forEach((b, i) =>
    b.addEventListener('click', () => {
      manual = true;
      clearTimeout(timer);
      show(i);
    }),
  );

  show(0);

  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) schedule();
      else clearTimeout(timer);
    },
    { threshold: 0.4 },
  ).observe(root);
}

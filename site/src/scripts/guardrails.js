// Guardrails pipeline. Autoplay walks an action through each gate, writing a log line per gate,
// then the audit. Selecting a layer stops the autoplay and shows that layer.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP_MS = 3600;

for (const root of document.querySelectorAll('[data-guard]')) {
  const buttons = [...root.querySelectorAll('[data-g]')];
  const links = [...root.querySelectorAll('[data-link]')];
  const details = [...root.querySelectorAll('[data-detail]')];
  const log = root.querySelector('[data-log]');
  const audit = root.querySelector('[data-audit]');
  const lines = root.querySelector('[data-log-lines]').content.textContent.split('|');
  const gates = links.length - 1;
  let step = -1;
  let timer = null;
  let manual = false;

  function show(i) {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.g) === i)));
    details.forEach((d) => { d.hidden = Number(d.dataset.detail) !== i; });
  }

  function paint(i) {
    // Links and gates up to the current gate are passed; past the last gate the whole pipe is lit.
    links.forEach((l, k) => l.classList.toggle('passed', k <= Math.min(i, gates)));
    buttons.slice(0, gates).forEach((b, k) => b.classList.toggle('passed', k <= i));
    log.textContent = lines.slice(0, Math.min(i + 1, gates)).map((t, k) => `✓ ${String(k + 1).padStart(2, '0')}  ${t}`).join('\n');
    const audited = i >= gates + 1;
    audit.textContent = audited ? '✓ transcript matches the process' : 'Waiting for transcript';
    audit.classList.toggle('ok', audited);
  }

  function advance() {
    step = (step + 1) % (buttons.length + 1);
    if (step === buttons.length) {
      // Pause on the finished state, then reset for the next action.
      paint(-1);
      show(-1);
      details[0].hidden = false;
      return;
    }
    paint(step);
    show(step);
  }

  buttons.forEach((b) => b.addEventListener('click', () => {
    manual = true;
    clearInterval(timer);
    const i = Number(b.dataset.g);
    paint(i);
    show(i);
  }));

  if (reduce) {
    paint(buttons.length);
    show(0);
    continue;
  }

  show(0);
  const io = new IntersectionObserver((entries) => {
    const visible = entries.some((e) => e.isIntersecting);
    clearInterval(timer);
    if (visible && !manual) {
      if (step < 0) advance();
      timer = setInterval(advance, STEP_MS);
    }
  }, { threshold: 0.4 });
  io.observe(root);
}

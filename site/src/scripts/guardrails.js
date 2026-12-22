// Guardrails. Autoplay walks an action down through each gate, writing a log line per gate, then
// the audit. Selecting a card turns it over; the walk carries on around it.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP_MS = 2400;

for (const root of document.querySelectorAll('[data-guard]')) {
  const cards = [...root.querySelectorAll('[data-g]')];
  const links = [...root.querySelectorAll('[data-link]')];
  const log = root.querySelector('[data-log]');
  const audit = root.querySelector('[data-audit]');
  const lines = root.querySelector('[data-log-lines]').content.textContent.split('|');
  const gates = links.length - 1;
  let step = -1;
  let timer = null;

  for (const card of cards) {
    const [front, back] = [card.querySelector('.front'), card.querySelector('.back')];
    card.addEventListener('click', () => {
      const open = card.getAttribute('aria-expanded') !== 'true';
      card.setAttribute('aria-expanded', String(open));
      front.setAttribute('aria-hidden', String(open));
      back.setAttribute('aria-hidden', String(!open));
    });
  }

  // Shows the walk at step i: gates up to i are passed. -1 is the start, cards.length the finish.
  function paint(i) {
    links.forEach((l, k) => l.classList.toggle('passed', k <= i));
    cards.forEach((c, k) => {
      c.classList.toggle('passed', k < i);
      c.classList.toggle('active', k === i);
    });
    log.textContent = lines.slice(0, i + 1).map((t, k) => `✓ ${String(k + 1).padStart(2, '0')}  ${t}`).join('\n');
    const audited = i > gates;
    audit.textContent = audited ? '✓ transcript matches the process' : 'Waiting for transcript';
    audit.classList.toggle('ok', audited);
  }

  if (reduce) {
    paint(cards.length);
    continue;
  }

  const advance = () => {
    step = step >= cards.length ? -1 : step + 1;
    paint(step);
  };

  // The column can be taller than a phone screen, so any visible part counts.
  new IntersectionObserver((entries) => {
    clearInterval(timer);
    if (entries.at(-1).isIntersecting) {
      if (step < 0) advance();
      timer = setInterval(advance, STEP_MS);
    }
  }, { rootMargin: '-20% 0px' }).observe(root);
}

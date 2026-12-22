// Site-wide behaviour: scroll reveals, navigation menus, nav state on scroll.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Scroll reveals.
const revealables = document.querySelectorAll('[data-reveal]');
if ('IntersectionObserver' in window && !reduceMotion) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  );
  revealables.forEach((el) => io.observe(el));
} else {
  revealables.forEach((el) => el.classList.add('is-visible'));
}

// Navigation: compact on scroll.
const nav = document.querySelector('.nav');
if (nav) {
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

// Navigation menus: click to open, Escape or outside click to close, arrow keys inside.
const menus = [...document.querySelectorAll('[data-menu]')];

function closeAll(except) {
  for (const m of menus) {
    if (m === except) continue;
    m.classList.remove('is-open');
    m.querySelector('[data-menu-button]')?.setAttribute('aria-expanded', 'false');
  }
}

for (const menu of menus) {
  const button = menu.querySelector('[data-menu-button]');
  const links = () => [...menu.querySelectorAll('[data-menu-list] a')];

  button.addEventListener('click', () => {
    const open = !menu.classList.contains('is-open');
    closeAll(menu);
    menu.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  });

  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      closeAll(menu);
      menu.classList.add('is-open');
      button.setAttribute('aria-expanded', 'true');
      links()[0]?.focus();
    }
  });

  menu.addEventListener('keydown', (e) => {
    const items = links();
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      closeAll();
      button.focus();
    } else if (e.key === 'ArrowDown' && i > -1) {
      e.preventDefault();
      items[(i + 1) % items.length].focus();
    } else if (e.key === 'ArrowUp' && i > -1) {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length].focus();
    }
  });

  menu.addEventListener('focusout', (e) => {
    if (!menu.contains(e.relatedTarget)) {
      menu.classList.remove('is-open');
      button.setAttribute('aria-expanded', 'false');
    }
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-menu]')) closeAll();
});

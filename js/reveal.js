/**
 * Revelado progresivo con IntersectionObserver (se desconecta cada elemento al mostrarse).
 */
export function initReveal(selector = '.reveal') {
  const items = [...document.querySelectorAll(selector)];
  if (!items.length) return () => {};

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return () => {};
  }

  // Escalonado entre hermanos que entran juntos
  items.forEach((el) => {
    const siblings = [...el.parentElement.children].filter((c) => c.matches(selector));
    const i = siblings.indexOf(el);
    if (i > 0) el.style.setProperty('--reveal-delay', `${Math.min(i, 6) * 0.08}s`);
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });

  items.forEach((el) => io.observe(el));
  return () => io.disconnect();
}

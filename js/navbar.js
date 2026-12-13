/**
 * Navbar: menú hamburguesa accesible + estado "scrolled" sin listeners de scroll.
 */
export function initNavbar() {
  const nav = document.querySelector('[data-nav]');
  const toggle = nav?.querySelector('[data-nav-toggle]');
  const menu = nav?.querySelector('[data-nav-menu]');
  if (!nav || !toggle || !menu) return () => {};

  const ac = new AbortController();
  const { signal } = ac;
  const desktop = window.matchMedia('(min-width: 1024px)');
  const outside = [document.querySelector('main'), document.querySelector('footer'), nav.querySelector('.brand'), nav.querySelector('.nav__cta')];
  let lastFocus = null;

  // En móvil el panel cerrado no debe ser accesible por teclado
  const syncInert = () => { menu.inert = !desktop.matches && !nav.classList.contains('is-open'); };
  syncInert();

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.documentElement.style.overflow = open ? 'hidden' : '';
    outside.forEach((el) => el && (el.inert = open));
    syncInert();
    if (open) {
      lastFocus = document.activeElement;
      menu.querySelector('a')?.focus({ preventScroll: true });
    } else if (lastFocus && !desktop.matches) {
      toggle.focus({ preventScroll: true });
    }
  };

  toggle.addEventListener('click', () => { setOpen(!nav.classList.contains('is-open')); }, { signal });
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a') && nav.classList.contains('is-open')) { setOpen(false); }
  }, { signal });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); }
  }, { signal });
  desktop.addEventListener('change', () => { if (nav.classList.contains('is-open')) setOpen(false); else syncInert(); }, { signal });

  // Navbar sólida al salir de la parte superior del hero (IntersectionObserver)
  const sentinel = document.querySelector('[data-hero-sentinel]');
  let io;
  if (sentinel && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(([entry]) => {
      nav.classList.toggle('is-scrolled', !entry.isIntersecting);
    });
    io.observe(sentinel);
  }

  const spy = initSectionSpy(menu);
  return () => { ac.abort(); io?.disconnect(); spy(); };
}

/**
 * Enlace activo según la sección visible (antes no existía: "Inicio" tenía aria-current fijo en el HTML).
 * Un IntersectionObserver vigila una franja horizontal fina a ~40 % de la altura de la ventana;
 * la sección activa es la ÚLTIMA (en orden del documento) que cruza esa franja, así una sección
 * anidada (Novedades dentro de Servicios) gana a su contenedor y nunca hay dos activas.
 * Al pulsar un enlace se marca de inmediato; el desplazamiento suave lo sigue confirmando el observer.
 */
function initSectionSpy(menu) {
  const links = [...menu.querySelectorAll('.nav__link[href^="#"]')];
  const byId = new Map();
  links.forEach((a) => {
    const el = document.getElementById(a.getAttribute('href').slice(1));
    if (el) byId.set(el, a);
  });
  const sections = [...byId.keys()];
  if (!sections.length || !('IntersectionObserver' in window)) return () => {};

  const inBand = new Set();
  let current = null;
  const setActive = (a) => {
    if (a === current) return;
    current = a;
    links.forEach((l) => { if (l === a) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
  };
  let locked = false; // durante el desplazamiento suave tras un clic no se "recorren" las secciones intermedias
  const update = () => {
    if (locked) return;
    const visible = sections.filter((s) => inBand.has(s));
    // al final de la página la última sección puede no llegar a la franja: se activa si se ve su final
    if (visible.length) setActive(byId.get(visible[visible.length - 1]));
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) inBand.add(e.target); else inBand.delete(e.target); });
    update();
  }, { rootMargin: '-40% 0px -59% 0px', threshold: 0 });
  sections.forEach((s) => io.observe(s));

  // Final de la página: si el pie de página asoma por completo, activar la última sección
  const last = sections[sections.length - 1];
  const footer = document.querySelector('footer');
  let ioEnd = null;
  if (footer && last) {
    ioEnd = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setActive(byId.get(last)); else update();
    }, { threshold: 0.98 });
    ioEnd.observe(footer);
  }

  let unlockTimer = 0;
  const unlock = () => { clearTimeout(unlockTimer); locked = false; update(); };
  const onClick = (e) => {
    const a = e.target.closest('.nav__link');
    if (!a || !links.includes(a)) return;
    setActive(a);
    locked = true;
    clearTimeout(unlockTimer);
    // un único aviso al terminar el desplazamiento (no es un listener de scroll continuo)
    if ('onscrollend' in window) window.addEventListener('scrollend', unlock, { once: true });
    unlockTimer = setTimeout(unlock, 1500);
  };
  menu.addEventListener('click', onClick);
  return () => { io.disconnect(); ioEnd?.disconnect(); menu.removeEventListener('click', onClick); clearTimeout(unlockTimer); window.removeEventListener('scrollend', unlock); };
}

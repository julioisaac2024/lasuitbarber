/**
 * HeroVisual: profundidad de cámara sobre la foto del barbero.
 *  - Parallax de scroll: CSS scroll-driven animations si el navegador las soporta;
 *    si no, fallback con rAF activo solo mientras el hero está visible.
 *  - Deriva de cámara con el puntero (solo punteros finos), con interpolación suave.
 *  - Pausa animaciones decorativas cuando el hero sale de pantalla.
 */
export function initHeroMotion() {
  const hero = document.querySelector('.hero');
  const layer = document.querySelector('[data-parallax]');
  const drift = document.querySelector('[data-drift]');
  if (!hero || !layer || !drift) return () => {};

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cleanups = [];
  let heroVisible = true;

  // Pausar animaciones infinitas fuera de pantalla
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      document.documentElement.classList.toggle('is-hero-out', !heroVisible);
    });
    io.observe(hero);
    cleanups.push(() => io.disconnect());
  }

  if (reduce.matches) return () => cleanups.forEach((fn) => fn());

  // --- Parallax de scroll (fallback JS) ---
  const cssScrollTimeline = window.CSS?.supports?.('animation-timeline: scroll()');
  if (!cssScrollTimeline) {
    let ticking = false;
    const update = () => {
      ticking = false;
      if (!heroVisible) return;
      const vh = window.innerHeight;
      const p = Math.min(Math.max(window.scrollY / vh, 0), 1);
      layer.style.transform = `translate3d(0, ${(p * -7).toFixed(2)}vh, 0) scale(${1 + p * 0.05})`;
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => window.removeEventListener('scroll', onScroll));
    update();
  }

  // --- Deriva de cámara con el puntero ---
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (finePointer.matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const MAX_X = 10, MAX_Y = 7;

    const loop = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      drift.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = 0;
      }
    };
    const onMove = (e) => {
      if (!heroVisible) return;
      const r = hero.getBoundingClientRect();
      tx = -((e.clientX - r.left) / r.width - 0.5) * 2 * MAX_X;
      ty = -((e.clientY - r.top) / r.height - 0.5) * 2 * MAX_Y;
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const onLeave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); };

    hero.addEventListener('pointermove', onMove, { passive: true });
    hero.addEventListener('pointerleave', onLeave, { passive: true });
    cleanups.push(() => {
      hero.removeEventListener('pointermove', onMove);
      hero.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(raf);
    });
  }

  return () => cleanups.forEach((fn) => fn());
}

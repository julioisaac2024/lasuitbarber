/**
 * Partículas: muy pocas, lentas y solo con CSS (transform/opacity).
 * No se crean con movimiento reducido ni en modo ahorro de datos.
 */
export function initParticles() {
  const host = document.querySelector('[data-particles]');
  if (!host) return () => {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection?.saveData;
  if (reduce || saveData) return () => {};

  const count = window.matchMedia('(min-width: 1024px)').matches ? 10 : 6;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    const r = (a, b) => a + Math.random() * (b - a);
    p.style.cssText = `left:${r(4, 96).toFixed(1)}%;--s:${r(2, 4.2).toFixed(1)}px;--d:${r(11, 20).toFixed(1)}s;--delay:${r(1.5, 12).toFixed(1)}s;--dx:${r(-40, 40).toFixed(0)}px;--o:${r(0.35, 0.85).toFixed(2)}`;
    frag.append(p);
  }
  host.append(frag);
  return () => host.replaceChildren();
}

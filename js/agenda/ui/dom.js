/** Utilidades mínimas de DOM para los componentes del agendamiento. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reinicia una animación CSS de "respuesta" (clase temporal). */
export function pulse(el, cls = 'is-pop') {
  if (!el || reducedMotion()) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Lleva un elemento a la vista solo si no está ya visible (respeta la barra fija). */
export function revealIfNeeded(el, offset = 90) {
  const r = el.getBoundingClientRect();
  if (r.top >= offset && r.top < window.innerHeight * 0.4) return;
  window.scrollTo({ top: window.scrollY + r.top - offset, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

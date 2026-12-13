/**
 * UBICACIÓN — llegada cinematográfica.
 *  - Enlace de Google Maps desde SITE_CONFIG (no se inventa dirección).
 *  - .is-live UNA sola vez al entrar en pantalla (no se repite con pequeños movimientos de scroll).
 *  - .is-offscreen pausa las animaciones continuas (franjas del poste, destellos) fuera de pantalla.
 */
import { SITE_CONFIG } from './config.js';

export function initLocation() {
  const root = document.querySelector('[data-loc]');
  if (!root) return () => {};
  const maps = root.querySelector('[data-loc-maps]');
  if (maps && SITE_CONFIG.MAPS_URL) maps.href = SITE_CONFIG.MAPS_URL;

  if (!('IntersectionObserver' in window)) { root.classList.add('is-live'); return () => {}; }

  const enter = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    root.classList.add('is-live');
    enter.disconnect();
  }, { threshold: 0.22 });
  enter.observe(root.querySelector('.loc__stage') || root);

  const visible = new IntersectionObserver(([e]) => { root.classList.toggle('is-offscreen', !e.isIntersecting); });
  visible.observe(root);

  return () => { enter.disconnect(); visible.disconnect(); };
}

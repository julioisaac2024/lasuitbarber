/**
 * ServicesCatalog — sección #servicios
 * - Entrada: cada bloque [data-inview] recibe .is-in UNA sola vez (IntersectionObserver).
 * - Salida: al dejar un bloque por arriba se añade .is-past (atenuado + desplazamiento);
 *   se quita al volver. Umbrales con histéresis para evitar parpadeos. Sin listeners de scroll.
 * - Selección: botón con aria-pressed por tarjeta; muestra servicio y precio, lo guarda en
 *   sessionStorage y prepara el mensaje de WhatsApp (setBookingService). No confirma citas.
 * - Las tarjetas del hero preseleccionan su servicio.
 */
import { setBookingService } from './booking.js';
import { SITE_CONFIG } from './config.js';
import { showToast } from './toast.js';

const STORE_KEY = 'la-suite:servicio';
const ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/></svg>';
const SETTLE_MS = 1100; // duración total de la entrada del catálogo
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initServices() {
  const section = document.querySelector('[data-services]');
  if (!section) return () => {};
  const ac = new AbortController();
  const { signal } = ac;
  const timers = [];
  const grid = section.querySelector('.svc-grid');
  const buttons = [...section.querySelectorAll('[data-select-service]')];
  const status = section.querySelector('[data-svc-status]');
  const hint = status?.innerHTML || '';
  const blocks = [...section.querySelectorAll('[data-inview]')];
  const observers = [];

  /* ---------- Entrada (una vez) ---------- */
  const reveal = (el) => {
    if (el.classList.contains('is-in')) return;
    el.classList.add('is-in');
    if (el === grid) timers.push(setTimeout(() => grid.classList.add('is-settled'), SETTLE_MS));
  };

  if ('IntersectionObserver' in window) {
    const enterIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        enterIO.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    blocks.forEach((el) => enterIO.observe(el));
    observers.push(enterIO);

    /* ---------- Salida (reversible, con histéresis) ---------- */
    const exitIO = new IntersectionObserver((entries) => {
      entries.forEach(({ target, intersectionRatio, boundingClientRect, rootBounds }) => {
        if (!target.classList.contains('is-in')) return;
        const leavingTop = boundingClientRect.top < (rootBounds?.top ?? 0);
        if (leavingTop && intersectionRatio < 0.35) target.classList.add('is-past');
        else if (!leavingTop || intersectionRatio > 0.6) target.classList.remove('is-past');
      });
      section.classList.toggle('is-leaving', grid?.classList.contains('is-past') ?? false);
    }, { threshold: [0, 0.2, 0.35, 0.6, 0.8, 1] });
    blocks.forEach((el) => exitIO.observe(el));
    observers.push(exitIO);
  } else {
    blocks.forEach(reveal);
  }

  /* ---------- Selección ---------- */
  const render = (btn) => {
    buttons.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-pressed', String(on));
      b.closest('[data-svc]').classList.toggle('is-selected', on);
    });
    grid?.classList.toggle('has-selection', Boolean(btn));
    if (!status) return;
    if (!btn) { status.innerHTML = hint; return; }
    const service = escapeHtml(btn.dataset.service);
    const price = escapeHtml(btn.dataset.price);
    const duration = escapeHtml(btn.dataset.duration);
    status.innerHTML = `<span class="svc-status__check">${ICON_CHECK}</span>`
      + `<span>Elegiste <strong>${service}</strong> · ${price} · ${duration}</span>`
      + `<span class="svc-status__actions">`
      + `<a class="svc-status__book" href="#servicios" data-book data-svc-book>Pedir esta cita por WhatsApp${ICON_ARROW}</a>`
      + `<button type="button" class="svc-status__clear" data-svc-clear>Cambiar servicio</button></span>`;
  };

  const select = (btn, { persist = true, pulse = true } = {}) => {
    render(btn);
    const data = btn ? { service: btn.dataset.service, price: btn.dataset.price, duration: btn.dataset.duration } : null;
    setBookingService(data); // actualiza todos los [data-book] genéricos, incluido el enlace del estado
    if (persist) {
      try { data ? sessionStorage.setItem(STORE_KEY, data.service) : sessionStorage.removeItem(STORE_KEY); } catch { /* modo privado */ }
    }
    if (btn && pulse) {
      const card = btn.closest('[data-svc]');
      card.classList.remove('is-pulse');
      void card.offsetWidth; // reinicia el destello breve
      card.classList.add('is-pulse');
    }
    section.dispatchEvent(new CustomEvent('service:select', { bubbles: true, detail: data }));
  };

  const byName = (name) => buttons.find((b) => b.dataset.service === name);

  section.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-select-service]');
    if (btn) {
      select(btn.getAttribute('aria-pressed') === 'true' ? null : btn);
      return;
    }
    if (e.target.closest('[data-svc-clear]')) {
      const current = buttons.find((b) => b.getAttribute('aria-pressed') === 'true');
      select(null);
      (current || buttons[0])?.focus({ preventScroll: true });
      return;
    }
    // Sin número de WhatsApp configurado: aviso, sin redirecciones inventadas
    const book = e.target.closest('[data-svc-book]');
    if (book && book.hasAttribute('data-booking-pending')) {
      e.preventDefault();
      showToast(SITE_CONFIG.PENDING_MESSAGE);
    }
  }, { signal });

  // Tarjetas del hero → preseleccionan el servicio
  document.querySelectorAll('.cards .card[data-service]').forEach((card) => {
    card.addEventListener('click', () => {
      const btn = byName(card.dataset.service);
      if (btn) select(btn);
    }, { signal });
  });

  // Mantener la elección durante la visita
  try {
    const saved = sessionStorage.getItem(STORE_KEY);
    if (saved && byName(saved)) select(byName(saved), { persist: false, pulse: false });
  } catch { /* sin almacenamiento */ }

  return () => {
    ac.abort();
    observers.forEach((o) => o.disconnect());
    timers.forEach(clearTimeout);
  };
}

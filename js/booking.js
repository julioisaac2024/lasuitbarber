/**
 * BookingCTA: conecta todos los elementos [data-book] con WhatsApp.
 * - Un elemento con data-service propio envía siempre ese servicio.
 * - Los botones genéricos (sin data-service) usan el servicio elegido en la
 *   sección de servicios, si lo hay (setBookingService).
 * Sin WHATSAPP_NUMBER no se inventa ningún destino: los enlaces siguen en #servicios.
 */
import { SITE_CONFIG } from './config.js';

const sanitizeNumber = (value) => String(value || '').replace(/\D/g, '');
let selected = null;

function buildMessage({ service, price, duration } = {}) {
  if (!service) return SITE_CONFIG.BOOKING_MESSAGE;
  return SITE_CONFIG.SERVICE_MESSAGE
    .replace('{service}', service)
    .replace('{price}', price || '')
    .replace('{duration}', duration || '');
}

function apply(root = document) {
  const number = sanitizeNumber(SITE_CONFIG.WHATSAPP_NUMBER);
  root.querySelectorAll('[data-book]').forEach((el) => {
    if (!number) { el.setAttribute('data-booking-pending', ''); return; }
    const data = el.dataset.service ? el.dataset : selected;
    el.href = `https://wa.me/${number}?text=${encodeURIComponent(buildMessage(data || undefined))}`;
    el.target = '_blank';
    el.rel = 'noopener';
    el.removeAttribute('data-booking-pending');
  });
}

/** Guarda el servicio elegido para los botones de reserva genéricos (null = ninguno). */
export function setBookingService(service) {
  selected = service ? { ...service } : null;
  apply();
}

export function getBookingService() {
  return selected;
}

export function initBooking() {
  if (!sanitizeNumber(SITE_CONFIG.WHATSAPP_NUMBER)) {
    console.warn('[La Suite] WHATSAPP_NUMBER no está configurado en js/config.js: los botones de reserva llevan a #servicios.');
  }
  apply();
  return () => {};
}

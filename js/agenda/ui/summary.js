/**
 * Resúmenes de la reserva:
 *  - renderPicked: lo elegido hasta ahora (chips dentro del panel en móvil, ticket lateral en escritorio)
 *  - renderTicket: resumen completo (paso 5 y pantalla final)
 */
import { getService } from '../services.js';
import { formatDateLong, formatDateShort } from '../calendar.js';
import { formatTime, slotEnd } from '../slots.js';
import { cleanName, normalizePhone, formatPhone } from '../validation.js';
import { ICON, SERVICE_ICONS } from './icons.js';
import { esc } from './dom.js';
import { IS_DEMO } from '../data/repository.js';

export function renderPicked(el, s, { variant = 'inline' } = {}) {
  const svc = getService(s.serviceId);
  const items = [
    { step: 1, icon: ICON.tag, label: 'Servicio', value: svc ? svc.name : '', extra: svc ? `${svc.priceLabel} · ${svc.durationLabel}` : '' },
    { step: 2, icon: ICON.calendar, label: 'Fecha', value: s.date ? (variant === 'side' ? formatDateLong(s.date) : formatDateShort(s.date)) : '' },
    { step: 3, icon: ICON.clock, label: 'Hora', value: s.time ? formatTime(s.time) : '', extra: s.time && variant === 'side' ? `Bloque hasta las ${formatTime(slotEnd(s.time))}` : '' },
  ];
  const editable = s.phase !== 'done';
  el.innerHTML = (variant === 'side' ? `<p class="bk-side__title">Tu reserva</p>` : '')
    + `<ul class="bk-picked__list">${items.map((it) => `
      <li class="bk-picked__item${it.value ? ' is-set' : ''}">
        <button type="button" class="bk-picked__btn" data-go="${it.step}" ${editable && it.value ? '' : 'disabled'} aria-label="${it.label}: ${esc(it.value || 'sin elegir')}${editable && it.value ? '. Cambiar' : ''}">
          <span class="bk-picked__icon">${it.icon}</span>
          <span class="bk-picked__text"><span class="bk-picked__label">${it.label}</span><span class="bk-picked__value">${esc(it.value || 'Sin elegir')}</span>${it.extra ? `<span class="bk-picked__extra">${esc(it.extra)}</span>` : ''}</span>
        </button>
      </li>`).join('')}</ul>`
    + (variant === 'side' && svc ? `<p class="bk-side__total"><span>Total</span><strong>${esc(svc.priceLabel)}</strong></p>` : '');
  el.classList.toggle('is-empty', !svc && !s.date && !s.time);
}

export function renderTicket(el, s, { booking = null } = {}) {
  const svc = getService(s.serviceId);
  if (!svc) { el.innerHTML = ''; return; }
  const phone = normalizePhone(s.phone);
  const rows = [
    ['Servicio', svc.name],
    ['Duración', svc.durationLabel],
    ['Fecha', s.date ? formatDateLong(s.date) : '—'],
    ['Hora', s.time ? `${formatTime(s.time)} – ${formatTime(slotEnd(s.time))}` : '—'],
    ['Nombre', cleanName(s.name) || '—'],
    ['WhatsApp', phone ? `+57 ${formatPhone(phone)}` : '—'],
  ];
  el.innerHTML = `
    <div class="bk-ticket__paper">
      <div class="bk-ticket__top">
        <span class="bk-ticket__icon">${SERVICE_ICONS[svc.icon]}</span>
        <div>
          <p class="bk-ticket__brand">La Suite <span>Barber Studio</span></p>
          <p class="bk-ticket__code">${booking ? `Código <strong>${esc(booking.id)}</strong>` : 'Resumen de tu cita'}</p>
        </div>
        ${IS_DEMO ? '<span class="bk-ticket__stamp" aria-hidden="true">Demo</span>' : ''}
      </div>
      <dl class="bk-ticket__rows">${rows.map(([k, v]) => `<div class="bk-ticket__row"><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="bk-ticket__total"><span>Precio</span><strong><span class="bk-ticket__brush" aria-hidden="true"></span><span class="bk-ticket__price">${esc(svc.priceLabel)}</span></strong></div>
      <p class="bk-ticket__fine">${ICON.info}<span>${IS_DEMO ? 'Simulación: esta cita no se registrará ni se enviará a la barbería.' : 'Al confirmar, tu turno queda apartado unos minutos mientras la barbería lo confirma. Compártelo por WhatsApp para agilizarlo.'}</span></p>
    </div>`;
}

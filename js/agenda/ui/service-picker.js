/**
 * Paso 1 — selector de servicio (grupo de radios accesible con aspecto de tarjeta).
 */
import { SERVICES } from '../services.js';
import { SERVICE_ICONS, ICON } from './icons.js';
import { esc, pulse } from './dom.js';

export function mountServicePicker(el, { onSelect }) {
  el.innerHTML = SERVICES.map((s, i) => `
    <label class="bk-svc bk-svc--${i + 1}" data-id="${s.id}" style="--i:${i}">
      <input class="bk-svc__input" type="radio" name="bk-service" value="${s.id}">
      <span class="bk-svc__icon">${SERVICE_ICONS[s.icon]}</span>
      <span class="bk-svc__body">
        <span class="bk-svc__name">${esc(s.name)}</span>
        <span class="bk-svc__time">${ICON.clock}${esc(s.durationLabel)}</span>
        ${s.note ? `<span class="bk-svc__note">${esc(s.note)}</span>` : ''}
      </span>
      <span class="bk-svc__price"><span class="bk-svc__brush" aria-hidden="true"></span><span class="bk-svc__price-v">${esc(s.priceLabel)}</span></span>
      <span class="bk-svc__tick" aria-hidden="true">${ICON.check}</span>
    </label>`).join('');

  el.addEventListener('change', (e) => {
    const input = e.target.closest('.bk-svc__input');
    if (!input) return;
    pulse(input.closest('.bk-svc'));
    onSelect(input.value);
  });

  return function render({ serviceId }) {
    el.querySelectorAll('.bk-svc').forEach((card) => {
      const on = card.dataset.id === serviceId;
      card.classList.toggle('is-selected', on);
      card.querySelector('input').checked = on;
    });
    el.classList.toggle('has-selection', Boolean(serviceId));
  };
}

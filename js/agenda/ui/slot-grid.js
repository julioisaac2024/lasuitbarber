/**
 * Paso 3 — horarios del día en bloques de 1 hora.
 * Estados: disponible · seleccionado · ocupado · no disponible. La disponibilidad viene de la
 * capa de datos (hoy simulada; después, Supabase). Protegido contra respuestas fuera de orden.
 */
import { getAvailability } from '../data/repository.js';
import { formatDateLong } from '../calendar.js';
import { ICON } from './icons.js';
import { esc, pulse } from './dom.js';

const STATE_LABEL = { available: 'Disponible', booked: 'Ocupado', unavailable: 'No disponible' };

export function mountSlotGrid(el, { onSelect, onAvailability }) {
  el.innerHTML = `
    <p class="bk-slots__date" data-slots-date></p>
    <div class="bk-slots__grid" role="radiogroup" aria-label="Horarios disponibles" data-slots-grid aria-busy="false"></div>
    <p class="bk-slots__empty" data-slots-empty hidden></p>`;
  const dateEl = el.querySelector('[data-slots-date]');
  const grid = el.querySelector('[data-slots-grid]');
  const empty = el.querySelector('[data-slots-empty]');
  let token = 0;
  let current = { date: null, time: null, slots: [] };

  const skeleton = () => Array.from({ length: 10 }, (_, i) => `<span class="bk-slot is-skeleton" style="--i:${i}" aria-hidden="true"></span>`).join('');

  function paintSlots() {
    grid.innerHTML = current.slots.map((s, i) => {
      const avail = s.state === 'available';
      const sel = s.time === current.time && avail;
      const [hm, ampm] = [s.label.split(' ')[0], s.label.split(' ').slice(1).join(' ')];
      return `<label class="bk-slot is-${s.state}${sel ? ' is-selected' : ''}" style="--i:${i}">
        <input class="bk-slot__input" type="radio" name="bk-slot" value="${s.time}" ${sel ? 'checked' : ''} ${avail ? '' : 'disabled'}
          aria-label="${esc(s.label)} a ${esc(s.endLabel)}, ${STATE_LABEL[s.state]}">
        <span class="bk-slot__time">${esc(hm)}<small>${esc(ampm)}</small></span>
        <span class="bk-slot__state">${sel ? `${ICON.check}Elegida` : STATE_LABEL[s.state]}</span>
      </label>`;
    }).join('');
  }

  function showEmpty(open, slots) {
    const none = !open || !slots.some((s) => s.state === 'available');
    grid.hidden = none && !slots.length;
    empty.hidden = !none;
    if (none) empty.innerHTML = `${ICON.info}<span>${open ? 'No quedan horas disponibles este día. Prueba con otra fecha.' : 'Este día no hay atención. Prueba con otra fecha.'}</span>`;
  }

  /* Relee la disponibilidad sin parpadeo y solo repinta si algo cambió. */
  async function refresh() {
    const { date } = current;
    if (!date || grid.getAttribute('aria-busy') === 'true') return;
    const my = token;
    let result;
    try { result = await getAvailability(date); } catch { return; }
    if (my !== token || date !== current.date) return;
    const key = (list) => list.map((s) => `${s.time}:${s.state}`).join();
    if (key(result.slots) === key(current.slots)) return;
    current.slots = result.slots;
    showEmpty(result.open, result.slots);
    grid.classList.remove('is-fresh');
    paintSlots();
    onAvailability?.(result.slots);
  }

  async function load(date) {
    const my = ++token;
    current = { ...current, date, slots: [] };
    dateEl.innerHTML = date ? `${ICON.calendar}<span>${esc(formatDateLong(date))}</span>` : '';
    empty.hidden = true;
    grid.hidden = false;
    grid.setAttribute('aria-busy', 'true');
    grid.classList.remove('is-fresh');
    grid.innerHTML = skeleton();
    let result;
    try { result = await getAvailability(date); } catch (err) {
      if (my !== token) return;
      console.error('[Agenda] disponibilidad', err);
      grid.setAttribute('aria-busy', 'false');
      grid.hidden = true;
      empty.hidden = false;
      empty.innerHTML = `${ICON.alert}<span>No pudimos cargar los horarios. Revisa tu conexión. <button type="button" class="bk-link" data-slots-retry>Reintentar</button></span>`;
      return;
    }
    if (my !== token) return; // llegó una respuesta más nueva
    const { open, slots } = result;
    grid.setAttribute('aria-busy', 'false');
    current.slots = slots;
    onAvailability?.(slots);
    showEmpty(open, slots);
    grid.classList.add('is-fresh');
    paintSlots();
  }

  empty.addEventListener('click', (e) => { if (e.target.closest('[data-slots-retry]') && current.date) load(current.date); });

  grid.addEventListener('change', (e) => {
    const input = e.target.closest('.bk-slot__input');
    if (!input) return;
    current.time = input.value;
    grid.classList.remove('is-fresh');
    paintSlots();
    pulse(grid.querySelector(`.bk-slot__input[value="${input.value}"]`)?.closest('.bk-slot'));
    grid.querySelector(`.bk-slot__input[value="${input.value}"]`)?.focus({ preventScroll: true });
    onSelect(input.value);
  });

  return {
    render({ date, time }) {
      if (date !== current.date) { current.time = time; current.date = date; if (date) load(date); return; }
      if (time !== current.time) { current.time = time; paintSlots(); }
    },
    reload() { if (current.date) load(current.date); },
    refresh,
  };
}

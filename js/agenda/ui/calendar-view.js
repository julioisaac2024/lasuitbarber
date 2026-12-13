/**
 * Paso 2 — calendario personalizado (no usa el selector nativo del navegador).
 * Rejilla accesible: un solo día con tabindex=0 (selección > hoy > primer disponible) y
 * navegación con flechas, Inicio/Fin y RePág/AvPág (mes anterior/siguiente).
 */
import { buildMonth, monthInRange, bookingRange, toISO, fromISO, addDays, WEEKDAYS, formatDateLong } from '../calendar.js';
import { isDayOpen } from '../data/repository.js';
import { ICON } from './icons.js';
import { pulse } from './dom.js';

const STATE_TEXT = { past: 'ya pasó', closed: 'no disponible', 'out-of-range': 'fuera del periodo de reserva' };

export function mountCalendar(el, { onSelect }) {
  const today = new Date();
  const todayISO = toISO(today);
  const { min: minISO, max: maxISO } = bookingRange(today);
  const opts = { todayISO, minISO, maxISO, isOpen: isDayOpen };
  let view = { year: today.getFullYear(), month: today.getMonth() };
  let selected = null;
  let focusISO = null; // día que debe recibir el foco tras re-pintar (teclado)

  el.innerHTML = `
    <div class="bk-cal__head">
      <button type="button" class="bk-cal__nav" data-cal="prev" aria-label="Mes anterior">${ICON.prev}</button>
      <p class="bk-cal__month" aria-live="polite" data-cal-label></p>
      <button type="button" class="bk-cal__nav" data-cal="next" aria-label="Mes siguiente">${ICON.next}</button>
    </div>
    <div class="bk-cal__grid" role="grid" data-cal-grid>
      <div class="bk-cal__row bk-cal__row--wd" role="row">${WEEKDAYS.map((w) => `<span class="bk-cal__wd" role="columnheader" aria-label="${w.long}">${w.short}</span>`).join('')}</div>
      <div class="bk-cal__weeks" data-cal-weeks></div>
    </div>`;
  const label = el.querySelector('[data-cal-label]');
  const weeksEl = el.querySelector('[data-cal-weeks]');
  const prevBtn = el.querySelector('[data-cal="prev"]');
  const nextBtn = el.querySelector('[data-cal="next"]');

  const shift = (delta) => {
    const d = new Date(view.year, view.month + delta, 1);
    if (!monthInRange(d.getFullYear(), d.getMonth(), opts)) return false;
    view = { year: d.getFullYear(), month: d.getMonth() };
    return true;
  };

  function paint(dir = 0) {
    const m = buildMonth(view.year, view.month, opts);
    label.textContent = m.label;
    prevBtn.disabled = !monthInRange(...ym(-1), opts);
    nextBtn.disabled = !monthInRange(...ym(1), opts);
    const cells = m.weeks.flat();
    const tabTarget = [selected, todayISO].find((iso) => cells.some((c) => c.iso === iso && c.inMonth && c.state === 'available'))
      || cells.find((c) => c.inMonth && c.state === 'available')?.iso;
    weeksEl.innerHTML = m.weeks.map((week) => `<div class="bk-cal__row" role="row">${week.map((c) => {
      if (!c.inMonth) return '<span class="bk-cal__cell is-outside" role="gridcell"></span>';
      const isSel = c.iso === selected;
      const avail = c.state === 'available';
      const aria = `${formatDateLong(c.iso)}${c.isToday ? ', hoy' : ''}${avail ? '' : `, ${STATE_TEXT[c.state]}`}`;
      return `<span class="bk-cal__cell" role="gridcell"><button type="button" class="bk-cal__day is-${c.state}${c.isToday ? ' is-today' : ''}${isSel ? ' is-selected' : ''}"
        data-iso="${c.iso}" aria-label="${aria}" aria-pressed="${isSel}" ${avail ? '' : 'aria-disabled="true"'} tabindex="${c.iso === tabTarget ? 0 : -1}">
        <span class="bk-cal__num">${c.day}</span></button></span>`;
    }).join('')}</div>`).join('');
    if (dir) weeksEl.animate?.([{ opacity: 0, transform: `translateX(${dir * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    if (focusISO) { weeksEl.querySelector(`[data-iso="${focusISO}"]`)?.focus(); focusISO = null; }
  }
  const ym = (delta) => { const d = new Date(view.year, view.month + delta, 1); return [d.getFullYear(), d.getMonth()]; };

  el.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-cal]');
    if (nav) { const dir = nav.dataset.cal === 'next' ? 1 : -1; if (shift(dir)) paint(dir); return; }
    const day = e.target.closest('.bk-cal__day');
    if (!day || day.getAttribute('aria-disabled') === 'true') { if (day) pulse(day, 'is-nope'); return; }
    selected = day.dataset.iso;
    weeksEl.querySelectorAll('.bk-cal__day').forEach((b) => {
      const on = b === day;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-pressed', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    pulse(day);
    onSelect(selected);
  });

  el.addEventListener('keydown', (e) => {
    const day = e.target.closest('.bk-cal__day');
    if (!day) return;
    const iso = day.dataset.iso;
    const d = fromISO(iso);
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -((d.getDay() + 6) % 7), End: 6 - ((d.getDay() + 6) % 7) };
    let target = null;
    if (e.key in moves) target = addDays(iso, moves[e.key]);
    else if (e.key === 'PageUp' || e.key === 'PageDown') { const n = new Date(d); n.setMonth(n.getMonth() + (e.key === 'PageDown' ? 1 : -1)); target = toISO(n); }
    else return;
    e.preventDefault();
    if (target < minISO.slice(0, 8) + '01' || target > maxISO) return; // fuera del periodo visible
    const t = fromISO(target);
    const dir = Math.sign((t.getFullYear() - view.year) * 12 + t.getMonth() - view.month);
    if (dir) { view = { year: t.getFullYear(), month: t.getMonth() }; }
    focusISO = target;
    if (dir) paint(dir);
    else {
      day.tabIndex = -1;
      const next = weeksEl.querySelector(`[data-iso="${target}"]`);
      if (next) { next.tabIndex = 0; next.focus(); }
      focusISO = null;
    }
  });

  paint();

  return function render({ date }, { force = false } = {}) {
    if (date === selected) { if (force) paint(); return; }
    selected = date;
    if (date) { const d = fromISO(date); view = { year: d.getFullYear(), month: d.getMonth() }; }
    paint();
  };
}

/** ¿Sigue siendo elegible una fecha guardada? (al restaurar el borrador) */
export function isSelectableDate(iso) {
  const { min, max } = bookingRange(new Date());
  return Boolean(iso) && iso >= min && iso <= max && isDayOpen(iso);
}

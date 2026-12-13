/**
 * Lógica del calendario (pura: sin DOM). Fechas locales en formato ISO 'YYYY-MM-DD'
 * para evitar desfases de zona horaria al pasar por Date/UTC.
 */
import { AGENDA_RULES } from './config.js';

const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
export const weekday = (iso) => fromISO(iso).getDay();

/** Semana de lunes a domingo (uso habitual en Colombia/España). */
export const WEEKDAYS = Object.freeze([
  { short: 'L', long: 'lunes' }, { short: 'M', long: 'martes' }, { short: 'X', long: 'miércoles' },
  { short: 'J', long: 'jueves' }, { short: 'V', long: 'viernes' }, { short: 'S', long: 'sábado' }, { short: 'D', long: 'domingo' },
]);

const fmtMonth = new Intl.DateTimeFormat(AGENDA_RULES.LOCALE, { month: 'long', year: 'numeric' });
const fmtLong = new Intl.DateTimeFormat(AGENDA_RULES.LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = new Intl.DateTimeFormat(AGENDA_RULES.LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const monthLabel = (year, month) => fmtMonth.format(new Date(year, month, 1)).replace(' de ', ' ');
export const formatDateLong = (iso) => cap(fmtLong.format(fromISO(iso)));
/** 'Sáb 19 dic' */
export function formatDateShort(iso) {
  const p = Object.fromEntries(fmtShort.formatToParts(fromISO(iso)).map((x) => [x.type, x.value.replace(/\./g, '')]));
  return `${cap(p.weekday)} ${p.day} ${p.month}`;
}

/** Rango reservable: desde hoy hasta hoy + BOOKING_WINDOW_DAYS. */
export function bookingRange(today = new Date()) {
  const min = toISO(today);
  return { min, max: addDays(min, AGENDA_RULES.BOOKING_WINDOW_DAYS) };
}

/**
 * Cuadrícula de un mes.
 * @param {number} year
 * @param {number} month 0–11
 * @param {{ todayISO: string, minISO: string, maxISO: string, isOpen: (iso: string) => boolean }} opts
 * @returns {{ year, month, label, weeks: Array<Array<{iso, day, inMonth, isToday, state}>> }}
 *   state: 'available' | 'past' | 'closed' | 'out-of-range'
 */
export function buildMonth(year, month, { todayISO, minISO, maxISO, isOpen }) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // lunes = 0
  const start = toISO(new Date(year, month, 1 - offset));
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  const weeks = [];
  for (let i = 0; i < total; i++) {
    const iso = addDays(start, i);
    const d = fromISO(iso);
    const inMonth = d.getMonth() === month;
    let state = 'available';
    if (iso < todayISO) state = 'past';
    else if (iso < minISO || iso > maxISO) state = 'out-of-range';
    else if (!isOpen(iso)) state = 'closed';
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push({ iso, day: d.getDate(), inMonth, isToday: iso === todayISO, state });
  }
  return { year, month, label: monthLabel(year, month), weeks };
}

/** ¿Se puede navegar a ese mes? (algún día del mes dentro del rango reservable) */
export function monthInRange(year, month, { minISO, maxISO }) {
  const firstISO = toISO(new Date(year, month, 1));
  const lastISO = toISO(new Date(year, month + 1, 0));
  return lastISO >= minISO && firstISO <= maxISO;
}

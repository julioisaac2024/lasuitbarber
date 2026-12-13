/**
 * Lógica de horarios (pura: sin DOM).
 * Regla: las reservas ocupan bloques de AGENDA_RULES.SLOT_MINUTES (60 min), una por bloque.
 */
import { AGENDA_RULES } from './config.js';
import { fromISO } from './calendar.js';

/** '13:00' → '1:00 p. m.' (formato colombiano) */
export function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
/** Fin del bloque: '13:00' → '14:00' */
export function slotEnd(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + AGENDA_RULES.SLOT_MINUTES;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
export const slotStartDate = (dateISO, hhmm) => {
  const d = fromISO(dateISO);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
};

/**
 * Estado de cada bloque de un día.
 * @param {{ dateISO: string, hours: string[], booked: string[], now?: Date }} input
 * @returns {Array<{ time, label, endLabel, state: 'available'|'booked'|'unavailable' }>}
 *   booked      → ya reservado (en producción: lo dice la base de datos)
 *   unavailable → ya pasó o empieza antes del margen mínimo (MIN_LEAD_MINUTES)
 */
export function buildSlots({ dateISO, hours, booked, now = new Date() }) {
  // reservas por bloque (la base de datos devolverá una fila por reserva activa)
  const perSlot = booked.reduce((m, t) => m.set(t, (m.get(t) || 0) + 1), new Map());
  const limit = now.getTime() + AGENDA_RULES.MIN_LEAD_MINUTES * 60000;
  return hours.map((time) => {
    let state = 'available';
    if ((perSlot.get(time) || 0) >= AGENDA_RULES.MAX_BOOKINGS_PER_SLOT) state = 'booked';
    else if (slotStartDate(dateISO, time).getTime() < limit) state = 'unavailable';
    return { time, label: formatTime(time), endLabel: formatTime(slotEnd(time)), state };
  });
}

export const isSlotBookable = (slots, time) => slots.some((s) => s.time === time && s.state === 'available');

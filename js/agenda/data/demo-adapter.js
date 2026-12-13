/**
 * Adaptador de DEMOSTRACIÓN (esta fase).
 * Implementa la misma interfaz que tendrá data/supabase-adapter.js, pero con datos simulados:
 *  - horario semanal de prueba (demo-data.js),
 *  - horas "ocupadas" simuladas por fecha,
 *  - reservas de prueba guardadas solo en sessionStorage (se borran al cerrar la pestaña).
 * Simula la restricción de unicidad (fecha + hora) que en producción hará la base de datos.
 */
import { AGENDA_RULES } from '../config.js';
import { DEMO_WEEK_SCHEDULE, demoOccupiedHours } from '../demo-data.js';
import { weekday } from '../calendar.js';

const STORE_KEY = 'la-suite:agenda-demo-reservas';
const wait = (ms = AGENDA_RULES.DEMO_LATENCY_MS) => new Promise((r) => setTimeout(r, ms));

const readAll = () => { try { return JSON.parse(sessionStorage.getItem(STORE_KEY) || '[]'); } catch { return []; } };
const writeAll = (list) => { try { sessionStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch { /* modo privado */ } };
let memory = readAll(); // copia en memoria por si sessionStorage no está disponible

const ACTIVE = new Set(['pending', 'confirmed']);

/** Mismo contrato que supabase-adapter: nada que precargar. */
export const ready = Promise.resolve();

/** Horas de inicio de bloque en las que se atiende ese día ([] = no se atiende). */
export function getDaySchedule(dateISO) {
  return [...(DEMO_WEEK_SCHEDULE[weekday(dateISO)] || [])];
}

/** Horas con reserva activa ese día: ocupación simulada + reservas de prueba de esta visita. */
export async function getBookedSlots(dateISO) {
  await wait();
  const demo = demoOccupiedHours(dateISO, getDaySchedule(dateISO));
  const mine = memory.filter((b) => b.date === dateISO && ACTIVE.has(b.status)).map((b) => b.time);
  return [...demo, ...mine];
}

/**
 * Inserta una reserva. Rechaza el bloque si ya está ocupado (equivale al error de
 * violación de UNIQUE que devolverá Postgres/Supabase).
 */
export async function insertBooking(record) {
  await wait(AGENDA_RULES.DEMO_LATENCY_MS * 2);
  const taken = (await getBookedSlots(record.date)).includes(record.time);
  if (taken) return { ok: false, code: 'SLOT_TAKEN' };
  const booking = { ...record, id: `DEMO-${Math.random().toString(36).slice(2, 6).toUpperCase()}`, status: 'pending', createdAt: new Date().toISOString(), demo: true };
  memory = [...memory, booking];
  writeAll(memory);
  return { ok: true, booking };
}

export async function findBooking(id) {
  await wait();
  return memory.find((b) => b.id === id) || null;
}

/** Solo demo: borra las reservas de prueba de esta visita. */
export function clearDemoBookings() { memory = []; writeAll(memory); }

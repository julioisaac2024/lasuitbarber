/**
 * Adaptador de SUPABASE (reservas reales).
 * ------------------------------------------------------------------
 * Usa la API REST de Supabase con fetch (sin dependencias) y la clave PUBLICABLE.
 * Estructura en la base de datos (migración "agenda_inicial"):
 *   services        id, name, price, duration_min, active          (lectura pública)
 *   business_hours  weekday (0=domingo), first_slot, last_slot     (lectura pública)
 *   bookings        reservas; SIN acceso directo desde el navegador (RLS)
 *     · índice único bookings_one_per_slot (date, slot_start) where status in ('pending','confirmed')
 *   get_booked_slots(p_date) → ['10:00', …]   horas ocupadas, sin datos personales
 *   Edge Function create-booking (POST) → verifica CAPTCHA + IP y llama a create_booking_secure:
 *     { ok, booking } | { ok:false, code: SLOT_TAKEN|SLOT_PAST|LIMIT|IP_LIMIT|RATE_LIMIT|CAPTCHA|INVALID|ERROR }
 *     · valida servicio, nombre, teléfono, fecha, horario y que el bloque no haya empezado;
 *       el precio y el nombre del servicio los pone la base de datos, no el navegador.
 *     · la reserva nace "pending" y caduca si no se confirma a tiempo (private.settings).
 * Misma forma de respuesta que data/demo-adapter.js.
 */
import { SUPABASE, DEFAULT_HOURS } from '../config.js';
import { weekday, toISO } from '../calendar.js';

const REST = `${SUPABASE.URL}/rest/v1`;
const HEADERS = { apikey: SUPABASE.PUBLISHABLE_KEY, 'Content-Type': 'application/json', Accept: 'application/json' };

async function request(path, { method = 'GET', body } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SUPABASE.TIMEOUT_MS);
  try {
    const res = await fetch(`${REST}/${path}`, { method, headers: HEADERS, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  } finally { clearTimeout(timer); }
}
const rpc = (fn, args) => request(`rpc/${fn}`, { method: 'POST', body: args });

const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

/* Horario: se carga una vez (7 filas). Mientras llega se usa DEFAULT_HOURS (el mismo horario). */
let schedule = null;
const hoursBetween = (first, last) => {
  const out = [];
  for (let h = Number(first.slice(0, 2)); h <= Number(last.slice(0, 2)); h++) out.push(`${String(h).padStart(2, '0')}:00`);
  return out;
};
export const ready = request('business_hours?select=weekday,first_slot,last_slot')
  .then((rows) => {
    schedule = Object.fromEntries(rows.map((r) => [r.weekday, hoursBetween(r.first_slot, r.last_slot)]));
  })
  .catch((err) => { console.warn('[Agenda] No se pudo leer el horario; se usa el horario por defecto.', err); });

/* Bloqueos del administrador: fecha → 'all' (día cerrado) o Set de horas. */
let blocks = new Map();
export async function refreshBlocks() {
  const today = toISO(new Date());
  const rows = await rpc('get_blocks', { p_from: today, p_to: toISO(addMonths(new Date(), 3)) });
  const next = new Map();
  for (const { date, slot, busy } of rows) {
    if (busy) continue; // sigue en la lista y get_booked_slots la marca como «Ocupado»
    if (!slot) next.set(date, 'all');
    else if (next.get(date) !== 'all') next.set(date, (next.get(date) || new Set()).add(slot));
  }
  blocks = next;
}
export const blocksReady = refreshBlocks().catch((err) => console.warn('[Agenda] No se pudieron leer los bloqueos.', err));

/** Horas que se pueden ofrecer ese día ([] = sin atención). Las bloqueadas no aparecen. */
export function getDaySchedule(dateISO) {
  const hours = schedule ? schedule[weekday(dateISO)] || [] : DEFAULT_HOURS;
  const block = blocks.get(dateISO);
  if (block === 'all') return [];
  return hours.filter((h) => !block?.has(h));
}

/** Horas con reserva activa ese día (sin datos personales). */
export async function getBookedSlots(dateISO) {
  await ready;
  const rows = await rpc('get_booked_slots', { p_date: dateISO });
  return Array.isArray(rows) ? rows : [];
}

/** Crea la reserva; la base de datos decide (incluida la unicidad del bloque). */
export async function insertBooking(record) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SUPABASE.TIMEOUT_MS);
  let res;
  try {
    const http = await fetch(SUPABASE.BOOKING_FUNCTION, {
      method: 'POST',
      headers: { apikey: SUPABASE.PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceId: record.serviceId, date: record.date, time: record.time,
        name: record.customerName, phone: record.customerPhone, captchaToken: record.captchaToken || '',
        consent: record.consent,
      }),
      signal: ctrl.signal,
    });
    res = await http.json().catch(() => null);
  } finally { clearTimeout(timer); }
  if (!res?.ok) return { ok: false, code: res?.code || 'ERROR', field: res?.field };
  const b = res.booking;
  return {
    ok: true,
    booking: {
      id: b.code, serviceId: b.serviceId, serviceName: b.serviceName, price: b.price, durationMin: b.durationMin,
      date: b.date, time: b.time, customerName: b.customerName, status: b.status, demo: false,
      expiresAt: b.expiresAt, ttlMinutes: b.ttlMinutes,
    },
  };
}

/** Las reservas no se pueden leer desde el navegador (protección de datos personales). */
export async function findBooking() { return null; }

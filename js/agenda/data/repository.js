/**
 * Capa de acceso a datos del agendamiento (repositorio).
 * La interfaz SOLO habla con este módulo. Origen: AGENDA_RULES.DATA_SOURCE ('supabase' en producción);
 * con ?agenda=demo en la URL se fuerza el adaptador de demostración (pruebas sin tocar la base de datos).
 */
import { AGENDA_RULES } from '../config.js';
import { buildSlots, isSlotBookable } from '../slots.js';
import { validateBooking, cleanName, normalizePhone } from '../validation.js';
import { getService } from '../services.js';
import * as demoAdapter from './demo-adapter.js';
import * as supabaseAdapter from './supabase-adapter.js';

const ADAPTERS = { demo: demoAdapter, supabase: supabaseAdapter };
const forced = (() => { try { return new URLSearchParams(location.search).get('agenda'); } catch { return null; } })();
const adapter = ADAPTERS[forced === 'demo' ? 'demo' : AGENDA_RULES.DATA_SOURCE] || demoAdapter;
export const IS_DEMO = adapter === demoAdapter;

/** ¿Se atiende ese día? (para pintar el calendario sin pedir la ocupación de cada día) */
export const isDayOpen = (dateISO) => adapter.getDaySchedule(dateISO).length > 0;

/** Vuelve a leer los días y horas que el administrador ha bloqueado. */
export async function refreshBlocks() {
  await adapter.blocksReady;
  await adapter.refreshBlocks?.();
}

/** Horas ocupadas de una fecha. */
export const getBookedSlots = (dateISO) => adapter.getBookedSlots(dateISO);

/** Disponibilidad de una fecha: bloques con estado available | booked | unavailable. */
export async function getAvailability(dateISO, now = new Date()) {
  await adapter.ready;
  await refreshBlocks();
  const hours = adapter.getDaySchedule(dateISO);
  if (!hours.length) return { open: false, slots: [] };
  const booked = await adapter.getBookedSlots(dateISO);
  return { open: true, slots: buildSlots({ dateISO, hours, booked, now }) };
}

/**
 * Crea una reserva. Comprueba antes en el cliente que el bloque siga libre (respuesta rápida);
 * la garantía real contra duplicados y reservas simultáneas es el índice único de la base de datos.
 * @returns {Promise<{ ok: true, booking } | { ok: false, code: 'INVALID'|'SLOT_TAKEN'|'SLOT_PAST'|'LIMIT'|'ERROR', errors?, message? }>}
 */
export async function createBooking(input) {
  const check = validateBooking(input);
  if (!check.valid) return { ok: false, code: 'INVALID', errors: check.errors };
  try {
    const { slots } = await getAvailability(input.date);
    if (!isSlotBookable(slots, input.time)) return { ok: false, code: 'SLOT_TAKEN' };
    const service = getService(input.serviceId);
    const res = await adapter.insertBooking({
      serviceId: service.id, serviceName: service.name, price: service.price, durationMin: service.durationMin,
      date: input.date, time: input.time,
      customerName: cleanName(input.name), customerPhone: normalizePhone(input.phone),
      captchaToken: input.captchaToken, consent: input.consent === true,
    });
    if (!res.ok && res.code === 'INVALID' && res.field) return { ...res, errors: { [res.field]: 'Revisa este dato.' } };
    return res;
  } catch (err) {
    console.error('[Agenda]', err);
    return { ok: false, code: 'ERROR', message: 'No pudimos registrar la reserva. Inténtalo de nuevo.' };
  }
}

/** Consulta una reserva por su identificador. */
export const getBooking = (id) => adapter.findBooking(id);

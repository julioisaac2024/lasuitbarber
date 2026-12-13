/**
 * DATOS DE DEMOSTRACIÓN — solo para pruebas (?agenda=demo). La web usa Supabase.
 * La ocupación de este archivo es simulada; el horario es el mismo que el real.
 */

import { DEFAULT_HOURS } from './config.js';

/** Horas de inicio de bloque por día de la semana (0 = domingo): mismo horario real, 9:00–19:00. */
export const DEMO_WEEK_SCHEDULE = Object.freeze(Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, DEFAULT_HOURS])));

export const DEMO_NOTICE = 'Modo demostración: disponibilidad de prueba. No se guarda ninguna reserva.';

/* Ocupación simulada: determinista por fecha (misma fecha → mismas horas ocupadas en cada visita). */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Horas "ocupadas" de prueba para una fecha: entre 2 y 4 bloques. */
export function demoOccupiedHours(dateISO, hours) {
  if (!hours.length) return [];
  const rnd = mulberry32(hash(dateISO));
  const count = 2 + Math.floor(rnd() * 3);
  const pool = [...hours];
  const out = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out.sort();
}

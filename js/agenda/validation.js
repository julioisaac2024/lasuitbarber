/**
 * Validaciones del formulario y de la reserva completa (puras: sin DOM).
 * Devuelven mensajes listos para mostrar.
 */
import { getService } from './services.js';

export const MESSAGES = Object.freeze({
  service: 'Elige un servicio para continuar.',
  date: 'Elige una fecha en el calendario.',
  time: 'Elige una hora disponible.',
  nameEmpty: 'Escribe tu nombre completo.',
  nameShort: 'Escribe tu nombre y tu apellido.',
  nameChars: 'Usa solo letras en tu nombre.',
  phoneEmpty: 'Escribe tu número de WhatsApp.',
  phoneFormat: 'Escribe un celular colombiano de 10 dígitos que empiece por 3.',
  consent: 'Marca la casilla para autorizar el uso de tus datos.',
});

export const cleanName = (v) => String(v || '').replace(/\s+/g, ' ').trim();

/** Deja 10 dígitos: quita espacios, guiones y el prefijo +57 si lo escriben. */
export function normalizePhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2);
  return d;
}
/** '3001234567' → '300 123 4567' */
export const formatPhone = (d) => (d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d);

export function validateName(v) {
  const name = cleanName(v);
  if (!name) return MESSAGES.nameEmpty;
  if (!/^[\p{L}][\p{L}' .-]*$/u.test(name)) return MESSAGES.nameChars;
  const words = name.split(' ').filter((w) => /\p{L}{2,}/u.test(w));
  if (words.length < 2) return MESSAGES.nameShort;
  return '';
}

export function validatePhone(v) {
  const d = normalizePhone(v);
  if (!d) return MESSAGES.phoneEmpty;
  if (!/^3\d{9}$/.test(d)) return MESSAGES.phoneFormat;
  return '';
}

/** Validación de un paso concreto del flujo (1–4). */
export function validateStep(step, s) {
  const errors = {};
  if (step >= 1 && !getService(s.serviceId)) errors.service = MESSAGES.service;
  if (step >= 2 && !s.date) errors.date = MESSAGES.date;
  if (step >= 3 && !s.time) errors.time = MESSAGES.time;
  if (step >= 4) {
    const n = validateName(s.name); if (n) errors.name = n;
    const p = validatePhone(s.phone); if (p) errors.phone = p;
    if (!s.consent) errors.consent = MESSAGES.consent;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Validación completa antes de crear la reserva (también la usa la capa de datos). */
export const validateBooking = (s) => validateStep(4, s);

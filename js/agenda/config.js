/**
 * Reglas y conexión del sistema de agendamiento.
 * ------------------------------------------------------------------
 * Horario de reservas (pedido por el cliente): bloques de 1 hora de 9:00 a. m. a 8:00 p. m.;
 * el último bloque empieza a las 7:00 p. m. La FUENTE DE VERDAD es la tabla business_hours de
 * Supabase; DEFAULT_HOURS solo se usa para pintar el calendario antes de que llegue y en modo demo.
 */
export const DEFAULT_HOURS = Object.freeze(['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00']);

export const AGENDA_RULES = Object.freeze({
  SLOT_MINUTES: 60,          // cada reserva ocupa un bloque de 1 hora, sea cual sea el servicio
  MAX_BOOKINGS_PER_SLOT: 1,  // una reserva por bloque (garantizado por el índice único de la base de datos)
  BOOKING_WINDOW_DAYS: 45,   // PROVISIONAL: días hacia delante (la función create_booking aplica el mismo límite)
  MIN_LEAD_MINUTES: 0,       // PROVISIONAL: solo se bloquean los bloques que ya empezaron
  LOCALE: 'es-CO',
  // 'supabase' = reservas reales. 'demo' = datos simulados (también con ?agenda=demo en la URL, para pruebas).
  DATA_SOURCE: 'supabase',
  DEMO_LATENCY_MS: 260,
});

/**
 * Conexión a Supabase (proyecto "la-suite-barber").
 * La clave es la PUBLICABLE (pensada para ir en el navegador). Solo permite leer servicios y
 * horario, consultar horas ocupadas (get_booked_slots) y llamar a la Edge Function
 * "create-booking" (CAPTCHA + límites). Las reservas no se pueden leer ni modificar desde aquí (RLS).
 * Nunca poner aquí la clave secreta / service_role.
 */
export const SUPABASE = Object.freeze({
  URL: 'https://myharjntizgsjzypsgwa.supabase.co',
  PUBLISHABLE_KEY: 'sb_publishable_uaGW6Cj67UW0d1ZNoYTdyg_jWf63Pvo',
  TIMEOUT_MS: 15000,
  BOOKING_FUNCTION: 'https://myharjntizgsjzypsgwa.supabase.co/functions/v1/create-booking',
});

/**
 * CAPTCHA: Cloudflare Turnstile (gratuito). El token se verifica EN EL SERVIDOR (Edge Function).
 * ⚠️ SITE_KEY actual = clave OFICIAL DE PRUEBA de Cloudflare (siempre pasa). Para proteger de verdad:
 * crear un widget en dash.cloudflare.com → Turnstile, poner aquí su site key y guardar la secret key
 * en private.settings.captcha_secret (ver LA_SUITE_ESTADO_PROYECTO.md, sección N).
 */
export const CAPTCHA = Object.freeze({
  SITE_KEY: '1x00000000000000000000AA',
  SCRIPT: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
});

/** Mensaje que acompaña a la imagen de la reserva al compartir por WhatsApp. */
export const SHARE_MESSAGE = 'Hola, quiero confirmar mi reserva en LA SUITE BARBER STUDIO';

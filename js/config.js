/**
 * CONFIGURACIÓN DEL SITIO — rellena estos valores con los datos reales.
 * ------------------------------------------------------------------
 * WHATSAPP_NUMBER  Solo dígitos, con código de país (sin "+", espacios ni guiones).
 * NEQUI_NUMBER     Número de la cuenta Nequi tal como se mostrará para pagar.
 * NEQUI_LOGO       Ruta al logo OFICIAL de Nequi (SVG/PNG), p. ej. "assets/brands/nequi.svg".
 *                  Mientras esté vacío solo se muestra el texto "Nequi".
 * MAPS_URL         Enlace de Google Maps (u otro) de la barbería.
 *
 * Los botones sin dato configurado muestran un aviso discreto y no inventan información.
 */
export const SITE_CONFIG = Object.freeze({
  WHATSAPP_NUMBER: '573245750952',
  NEQUI_NUMBER: '3245750952', // 10 dígitos, sin el 57: es el formato que pide la app de Nequi
  // Logo facilitado por el cliente (sin redibujar; solo reescalado a 96 px desde
  // tools/nequi-logo-original.png). Si llega el SVG oficial, basta con cambiar esta ruta.
  NEQUI_LOGO: 'assets/brands/nequi.png',
  MAPS_URL: 'https://maps.app.goo.gl/cNTwZrvhzhhv5v2x9',

  BOOKING_MESSAGE: 'Hola, quiero reservar una cita en La Suite Barber Studio.',
  SERVICE_MESSAGE: 'Hola, quiero reservar una cita en La Suite Barber Studio para: {service} ({price} · {duration}).',
  PENDING_MESSAGE: 'Disponible muy pronto.',
});

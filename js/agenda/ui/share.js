/**
 * Compartir la imagen de la reserva por WhatsApp.
 *  1. Si el navegador puede compartir ARCHIVOS (Web Share API Level 2, típico en móviles):
 *     hoja nativa con la imagen + el mensaje; el cliente elige WhatsApp y el chat.
 *  2. Si no (escritorio y navegadores sin soporte): se DESCARGA la imagen y se abre WhatsApp
 *     (chat de La Suite) con el mensaje preparado; el cliente adjunta la imagen descargada.
 * Nunca se da a entender que la imagen se adjuntó sola cuando no es así.
 */
import { SITE_CONFIG } from '../../config.js';
import { formatDateLong } from '../calendar.js';
import { formatTime } from '../slots.js';

/** Mensaje de confirmación (los *asteriscos* salen en negrita en WhatsApp). */
export const bookingMessage = (b) => [
  '💈 *LA SUITE BARBER STUDIO* 💈',
  '━━━━━━━━━━━━━━━━',
  '👋 Hola, quiero *confirmar mi reserva*:',
  '',
  `👤 *Nombre:* ${b.customerName}`,
  `✂️ *Servicio:* ${b.serviceName}`,
  ...(b.price ? [`💵 *Valor:* $${Number(b.price).toLocaleString('es-CO')}`] : []),
  `📅 *Fecha:* ${formatDateLong(b.date)}`,
  `🕒 *Hora:* ${formatTime(b.time)}`,
  `🔖 *Código:* ${b.id}`,
  '━━━━━━━━━━━━━━━━',
  '🙌 *¡Muchas gracias!*',
].join('\n');

export function canShareFile(file) {
  try { return Boolean(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch { return false; }
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const whatsappUrl = (message) => `https://wa.me/${SITE_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

/**
 * @returns {Promise<'shared'|'cancelled'|'downloaded'>}
 *   shared     → la hoja nativa se completó con la imagen
 *   cancelled  → el cliente cerró la hoja nativa
 *   downloaded → se descargó la imagen y se abrió WhatsApp con el mensaje (adjuntar a mano)
 */
export async function shareBooking({ blob, fileName, message }) {
  const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], text: message });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      // otros errores (permiso, gesto): se usa la alternativa
    }
  }
  downloadBlob(blob, fileName);
  window.open(whatsappUrl(message), '_blank', 'noopener');
  return 'downloaded';
}

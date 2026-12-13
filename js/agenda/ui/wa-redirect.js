/**
 * Aviso grande "Confirma por WhatsApp": cuenta 5 segundos y abre el chat de la barbería
 * con los datos de la reserva. El cliente puede ir antes o quedarse en la página.
 */
import { whatsappUrl } from './share.js';
import { formatDateLong } from '../calendar.js';
import { formatTime } from '../slots.js';
import { SHARE_MESSAGE } from '../config.js';

const SECONDS = 5;

export function createWaRedirect({ signal } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'wa-go';
  dialog.setAttribute('aria-labelledby', 'wa-go-title');
  dialog.innerHTML = `
    <div class="wa-go__box">
      <h2 class="wa-go__title" id="wa-go-title">Confirmar por WhatsApp</h2>
      <p class="wa-go__text">Para confirmar tu cita, envía el mensaje en el chat que se va a abrir.</p>
      <p class="wa-go__count" aria-hidden="true"><span data-wa-count></span></p>
      <p class="wa-go__hint">Te llevamos en <span data-wa-secs></span> segundos…</p>
      <a class="wa-go__btn" data-wa-now href="#">Ir a WhatsApp ahora</a>
      <button class="wa-go__stay" type="button" data-wa-stay>Quedarme aquí</button>
    </div>`;
  document.body.appendChild(dialog);

  const count = dialog.querySelector('[data-wa-count]');
  const secs = dialog.querySelector('[data-wa-secs]');
  const link = dialog.querySelector('[data-wa-now]');
  let timer = 0;

  const stop = () => { clearInterval(timer); timer = 0; };
  const close = () => { stop(); if (dialog.open) dialog.close(); };

  dialog.querySelector('[data-wa-stay]').addEventListener('click', close);
  dialog.addEventListener('close', stop); // también con la tecla Escape
  link.addEventListener('click', () => setTimeout(close, 0));
  signal?.addEventListener('abort', () => { close(); dialog.remove(); });

  return {
    close,
    open(b) {
      const url = whatsappUrl([
        SHARE_MESSAGE,
        `Nombre: ${b.customerName}`,
        `Servicio: ${b.serviceName}`,
        `Fecha: ${formatDateLong(b.date)}`,
        `Hora: ${formatTime(b.time)}`,
        `Código: ${b.id}`,
      ].join('\n'));
      link.href = url;
      let left = SECONDS;
      const paint = () => { count.textContent = left; secs.textContent = left; };
      stop();
      paint();
      dialog.showModal();
      link.focus();
      timer = setInterval(() => {
        left -= 1;
        paint();
        if (left > 0) return;
        close();
        // misma pestaña: una ventana nueva abierta sin un toque la bloquea el navegador
        window.location.assign(url);
      }, 1000);
    },
  };
}

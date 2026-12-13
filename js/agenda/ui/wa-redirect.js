/**
 * Aviso grande "Confirmar por WhatsApp" al terminar una reserva.
 * - Celular (puede compartir archivos): un toque envía el ticket + el mensaje. El navegador exige
 *   ese toque y el cliente elige el chat; un enlace wa.me no puede llevar imágenes.
 * - Computador: descarga el ticket y a los 5 segundos abre el chat de la barbería con el mensaje.
 */
import { whatsappUrl, canShareFile, shareBooking, downloadBlob } from './share.js';

const SECONDS = 5;
const canShareImages = () => canShareFile(new File([new Blob(['x'])], 'ticket.png', { type: 'image/png' }));

export function createWaRedirect({ signal } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'wa-go';
  dialog.setAttribute('aria-labelledby', 'wa-go-title');
  dialog.innerHTML = `
    <div class="wa-go__box">
      <h2 class="wa-go__title" id="wa-go-title">Confirmar por WhatsApp</h2>
      <p class="wa-go__text" data-wa-text></p>
      <img class="wa-go__ticket" data-wa-img alt="Ticket de tu reserva" hidden>
      <p class="wa-go__count" data-wa-count aria-hidden="true" hidden></p>
      <p class="wa-go__hint" data-wa-hint></p>
      <button class="wa-go__btn" type="button" data-wa-share hidden disabled>Enviar mi ticket</button>
      <a class="wa-go__btn" data-wa-now href="#"></a>
      <button class="wa-go__stay" type="button" data-wa-stay>Quedarme aquí</button>
    </div>`;
  document.body.appendChild(dialog);
  const $ = (s) => dialog.querySelector(s);
  const [text, img, count, hint, shareBtn, link] = ['[data-wa-text]', '[data-wa-img]', '[data-wa-count]', '[data-wa-hint]', '[data-wa-share]', '[data-wa-now]'].map($);
  let timer = 0;
  let ticket = null;
  let message = '';
  let phone = false;

  const stop = () => { clearInterval(timer); timer = 0; };
  const close = () => { stop(); if (dialog.open) dialog.close(); };

  $('[data-wa-stay]').addEventListener('click', close);
  dialog.addEventListener('close', stop); // también con la tecla Escape
  link.addEventListener('click', () => setTimeout(close, 0));
  shareBtn.addEventListener('click', async () => {
    if (!ticket) return;
    const how = await shareBooking({ ...ticket, message });
    if (how !== 'cancelled') close();
  });
  signal?.addEventListener('abort', () => { close(); dialog.remove(); });

  function countdown(url) {
    let left = SECONDS;
    const paint = () => {
      count.textContent = left;
      hint.textContent = `Te llevamos en ${left} segundos.${ticket ? ' Adjunta en el chat el ticket que se descargó.' : ''}`;
    };
    stop();
    count.hidden = false;
    paint();
    timer = setInterval(() => {
      left -= 1;
      if (left > 0) { paint(); return; }
      close();
      // misma pestaña: una ventana nueva abierta sin un toque la bloquea el navegador
      window.location.assign(url);
    }, 1000);
  }

  return {
    close,
    open(msg) {
      message = msg;
      ticket = null;
      phone = canShareImages();
      link.href = whatsappUrl(message);
      img.hidden = true;
      count.hidden = true;
      shareBtn.hidden = !phone;
      shareBtn.disabled = true;
      link.textContent = phone ? 'Solo mensaje al chat de la barbería' : 'Ir a WhatsApp ahora';
      link.classList.toggle('is-secondary', phone);
      text.textContent = phone
        ? 'Para confirmar tu cita, envía tu ticket: toca el botón verde, elige WhatsApp y el chat de la barbería.'
        : 'Para confirmar tu cita, envía el mensaje en el chat que se va a abrir.';
      hint.textContent = phone ? 'WhatsApp de la barbería: 324 575 0952' : 'Preparando tu ticket…';
      dialog.showModal();
      (phone ? $('[data-wa-stay]') : link).focus();
    },
    /** Llega cuando la imagen del ticket está lista (o null si no se pudo crear). */
    setTicket(t) {
      if (!dialog.open) return;
      ticket = t;
      if (t) {
        if (img.src) URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(t.blob);
        img.hidden = false;
        shareBtn.disabled = false;
      } else shareBtn.hidden = true;
      if (phone) return;
      if (t) downloadBlob(t.blob, t.fileName);
      countdown(link.href);
    },
  };
}

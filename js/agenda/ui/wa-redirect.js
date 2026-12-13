/**
 * Aviso grande "Confirmar por WhatsApp" al terminar una reserva.
 * Lo principal es ir directo al chat de la barbería (al tocar, o solo a los 5 segundos).
 * La imagen del ticket es opcional y va debajo: tocarla detiene la cuenta.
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
      <p class="wa-go__text">Para confirmar tu cita, envía el mensaje en el chat que se va a abrir.</p>
      <p class="wa-go__count" data-wa-count aria-hidden="true"></p>
      <p class="wa-go__hint" data-wa-hint></p>
      <a class="wa-go__btn" data-wa-now href="#">Ir a WhatsApp ahora</a>
      <button class="wa-go__btn is-secondary" type="button" data-wa-image disabled></button>
      <button class="wa-go__stay" type="button" data-wa-stay>Quedarme aquí</button>
    </div>`;
  document.body.appendChild(dialog);
  const $ = (s) => dialog.querySelector(s);
  const [count, hint, link, imageBtn] = ['[data-wa-count]', '[data-wa-hint]', '[data-wa-now]', '[data-wa-image]'].map($);
  let timer = 0;
  let ticket = null;
  let message = '';
  let phone = false;

  const stop = () => { clearInterval(timer); timer = 0; };
  const close = () => { stop(); if (dialog.open) dialog.close(); };

  $('[data-wa-stay]').addEventListener('click', close);
  dialog.addEventListener('close', stop); // también con la tecla Escape
  link.addEventListener('click', (e) => {
    e.preventDefault();
    close();
    window.location.assign(link.href);
  });
  imageBtn.addEventListener('click', async () => {
    if (!ticket) return;
    stop();
    count.hidden = true;
    if (!phone) {
      downloadBlob(ticket.blob, ticket.fileName);
      hint.textContent = 'Imagen descargada. Adjúntala en el chat.';
      return;
    }
    hint.textContent = 'Elige WhatsApp y el chat de la barbería.';
    const how = await shareBooking({ ...ticket, message });
    if (how !== 'cancelled') close();
  });
  signal?.addEventListener('abort', () => { close(); dialog.remove(); });

  return {
    close,
    open(msg) {
      message = msg;
      ticket = null;
      phone = canShareImages();
      link.href = whatsappUrl(message);
      imageBtn.hidden = false;
      imageBtn.disabled = true;
      imageBtn.textContent = phone ? 'Enviar con mi imagen (opcional)' : 'Descargar mi imagen (opcional)';
      let left = SECONDS;
      const paint = () => { count.textContent = left; hint.textContent = `Te llevamos en ${left} segundos…`; };
      stop();
      count.hidden = false;
      paint();
      dialog.showModal();
      link.focus();
      timer = setInterval(() => {
        left -= 1;
        if (left > 0) { paint(); return; }
        close();
        // misma pestaña: una ventana nueva abierta sin un toque la bloquea el navegador
        window.location.assign(link.href);
      }, 1000);
    },
    /** Llega cuando la imagen del ticket está lista (o null si no se pudo crear). */
    setTicket(t) {
      if (!dialog.open) return;
      ticket = t;
      if (t) imageBtn.disabled = false;
      else imageBtn.hidden = true;
    },
  };
}

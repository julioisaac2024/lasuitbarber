/**
 * AGENDA — controlador del sistema de reservas (sección #agenda).
 * Conecta: estado (store.js) · componentes (ui/*) · reglas y validación · capa de datos (data/repository.js).
 * Reservas reales en Supabase (data/supabase-adapter.js); con ?agenda=demo, datos simulados.
 * Al terminar: imagen de la reserva (ui/booking-card.js) y envío por WhatsApp (ui/share.js).
 */
import { createStore } from './store.js';
import { validateStep } from './validation.js';
import { getServiceByName } from './services.js';
import { createBooking, refreshBlocks, IS_DEMO } from './data/repository.js';
import { mountProgress } from './ui/progress.js';
import { mountServicePicker } from './ui/service-picker.js';
import { mountCalendar, isSelectableDate } from './ui/calendar-view.js';
import { mountSlotGrid } from './ui/slot-grid.js';
import { mountClientForm } from './ui/client-form.js';
import { renderPicked, renderTicket } from './ui/summary.js';
import { ICON } from './ui/icons.js';
import { reducedMotion, revealIfNeeded, pulse } from './ui/dom.js';
import { renderBookingCard, cardFileName } from './ui/booking-card.js';
import { shareBooking, downloadBlob, whatsappUrl, bookingMessage } from './ui/share.js';
import { SHARE_MESSAGE } from './config.js';
import { createCaptcha } from './ui/captcha.js';
import { createWaRedirect } from './ui/wa-redirect.js';

const NEXT_LABEL = { 1: 'Elegir fecha', 2: 'Elegir hora', 3: 'Tus datos', 4: 'Revisar', 5: IS_DEMO ? 'Confirmar (demo)' : 'Confirmar' };
const CATALOG_KEY = 'la-suite:servicio'; // selección hecha en el catálogo (#servicios)

export function initAgenda() {
  const root = document.querySelector('[data-agenda]');
  if (!root) return () => {};
  const ac = new AbortController();
  const { signal } = ac;
  const $ = (sel) => root.querySelector(sel);
  const store = createStore();

  // Borrador de la visita: descartar fecha/hora que ya no sean elegibles
  if (!isSelectableDate(store.get().date)) store.set({ date: null, time: null });
  if (!store.get().serviceId) {
    try { const fromCatalog = getServiceByName(sessionStorage.getItem(CATALOG_KEY)); if (fromCatalog) store.set({ serviceId: fromCatalog.id }); } catch { /* modo privado */ }
  }
  root.classList.toggle('is-demo', IS_DEMO);

  // días bloqueados por la barbería: se vuelven a leer y se repinta el calendario
  const syncBlocks = () => refreshBlocks()
    .then(() => {
      const { date, phase } = store.get();
      if (date && phase === 'editing' && !isSelectableDate(date)) store.set({ date: null, time: null });
      renderCalendar(store.get(), { force: true });
    })
    .catch((err) => console.warn('[Agenda] bloqueos', err));

  /* ---------- Componentes ---------- */
  const msg = $('[data-bk-msg]');
  const say = (text, tone = 'warn') => {
    msg.innerHTML = text ? `${tone === 'warn' ? ICON.alert : ICON.info}<span>${text}</span>` : '';
    msg.dataset.tone = tone;
    msg.hidden = !text;
    if (text) pulse(msg, 'is-shake');
  };

  const renderProgress = mountProgress($('[data-bk-progress]'), { onGo: (n) => goTo(n) });
  const renderServices = mountServicePicker($('[data-bk-services]'), {
    onSelect: (serviceId) => { store.set({ serviceId }); say(''); },
  });
  const renderCalendar = mountCalendar($('[data-bk-calendar]'), {
    onSelect: (date) => { store.set((s) => ({ date, time: s.date === date ? s.time : null })); say(''); },
  });
  const slots = mountSlotGrid($('[data-bk-slots]'), {
    onSelect: (time) => { store.set({ time }); say(''); },
    onAvailability: (list) => {
      // si la hora elegida dejó de estar libre, se descarta
      const { time } = store.get();
      if (time && !list.some((s) => s.time === time && s.state === 'available')) {
        const { step, phase } = store.get();
        if (phase !== 'editing') return;
        store.set({ time: null });
        if (step > 3) { store.set({ step: 3 }); showStep(3, -1); }
        say('La hora que habías elegido ya no está disponible. Elige otra.');
      }
    },
  });
  const captchaBox = $('[data-bk-captcha]');
  const captcha = createCaptcha(captchaBox, { onChange: (t) => { if (t && /anti-spam/.test($('[data-bk-msg]')?.textContent || '')) say(''); } });
  const form = mountClientForm($('[data-bk-form]'), { onChange: (data) => store.set(data) });
  syncBlocks();
  const waRedirect = createWaRedirect({ signal });

  // mientras el cliente elige, se vuelve a leer la disponibilidad (bloqueos y reservas nuevas)
  const live = () => {
    const { step, phase } = store.get();
    if (document.hidden || phase !== 'editing') return;
    if (step === 2) syncBlocks();
    else if (step > 2) slots.refresh();
  };
  const liveTimer = setInterval(live, 8000);
  signal.addEventListener('abort', () => clearInterval(liveTimer));
  document.addEventListener('visibilitychange', live, { signal });

  const actions = $('[data-bk-actions]');
  const backBtn = $('[data-bk-back]');
  const nextBtn = $('[data-bk-next]');
  const nextLabel = nextBtn.querySelector('[data-bk-next-label]');
  const steps = [...root.querySelectorAll('[data-step]')];
  const panel = $('[data-bk-panel]');

  /* ---------- Pintado ---------- */
  store.subscribe((s, prev) => {
    renderProgress(s);
    renderServices(s);
    renderCalendar(s);
    if (s.step === 3 || prev.date !== s.date) slots.render(s);
    root.querySelectorAll('[data-bk-picked]').forEach((el) => renderPicked(el, s, { variant: el.dataset.bkPicked }));
    if (s.step === 5 && s.phase !== 'done') renderTicket($('[data-bk-review]'), s);
    const done = s.phase === 'done';
    actions.hidden = done;
    backBtn.hidden = s.step === 1;
    nextLabel.textContent = NEXT_LABEL[s.step] || '';
    nextBtn.classList.toggle('is-final', s.step === 5);
    nextBtn.classList.toggle('is-ready', validateStep(Math.min(s.step, 4), s).valid);
    nextBtn.setAttribute('aria-busy', String(s.phase === 'submitting'));
    nextBtn.disabled = s.phase === 'submitting';
    root.dataset.bkStep = done ? 'done' : String(s.step);
  });

  /* ---------- Navegación entre pasos ---------- */
  let currentEl = steps.find((el) => el.dataset.step === '1');
  function showStep(key, dir) {
    const next = steps.find((el) => el.dataset.step === String(key));
    if (!next || next === currentEl) return;
    const prev = currentEl;
    currentEl = next;
    let entered = false;
    const enter = () => {
      // una sola vez, y solo si nadie pidió otro paso mientras tanto
      if (entered || currentEl !== next) return;
      entered = true;
      out?.cancel();
      steps.forEach((el) => { el.hidden = el !== next; });
      if (!reducedMotion()) next.animate([{ opacity: 0, transform: `translate3d(${dir * 28}px,0,0)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      next.querySelector('[data-step-title]')?.focus({ preventScroll: true });
      revealIfNeeded(panel);
    };
    let out = null;
    if (reducedMotion() || !prev || prev.hidden) { enter(); return; }
    out = prev.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(${dir * -22}px,0,0)` }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
    out.onfinish = enter;
    setTimeout(enter, 200); // por si el navegador no llega a pintar la animación (pestaña en segundo plano)
  }

  function goTo(n) {
    const s = store.get();
    if (s.phase !== 'editing' || n === s.step || n < 1 || n > 5) return;
    if (n > s.step) {
      // no se puede saltar un paso incompleto
      for (let k = s.step; k < n; k++) {
        const check = validateStep(k, s);
        if (!check.valid) {
          if (k !== s.step) { store.set({ step: k }); showStep(k, -1); }
          if (k === 4 && !form.validateAll()) { say('Revisa tus datos para continuar.'); return; }
          say(Object.values(check.errors)[0]);
          return;
        }
      }
    }
    say('');
    const dir = n > s.step ? 1 : -1;
    store.set({ step: n });
    showStep(n, dir);
    if (n === 2) syncBlocks();
    if (n === 3) slots.refresh();
    if (n === 5 && !IS_DEMO) captcha.mount();
  }

  async function submit() {
    const s = store.get();
    if (!validateStep(4, s).valid) { goTo(4); return; }
    if (!IS_DEMO && !captcha.getToken()) {
      captcha.mount();
      say('Completa la verificación anti-spam para confirmar tu reserva.');
      pulse(captchaBox);
      return;
    }
    store.set({ phase: 'submitting' });
    say('');
    nextLabel.textContent = 'Confirmando…';
    const res = await createBooking({ ...s, captchaToken: IS_DEMO ? '' : captcha.getToken() });
    if (!IS_DEMO) captcha.reset(); // cada token sirve una sola vez
    if (res.ok) {
      store.set({ phase: 'done', result: res.booking });
      const b = res.booking;
      $('[data-bk-success-name]').textContent = (b.customerName || s.name).trim().split(' ')[0];
      $('[data-bk-success-code]').textContent = b.id;
      if (b.ttlMinutes) $('[data-bk-ttl]').textContent = b.ttlMinutes === 60 ? '1 hora' : `${b.ttlMinutes} minutos`;
      showStep('done', 1);
      root.classList.add('is-celebrating');
      card.message = bookingMessage(b);
      waLink.href = whatsappUrl(card.message);
      if (!IS_DEMO) waRedirect.open(card.message);
      prepareCard(b);
      return;
    }
    store.set({ phase: 'editing' });
    if (res.code === 'SLOT_TAKEN') {
      store.set({ time: null, step: 3 });
      showStep(3, -1);
      slots.reload();
      say('Esa hora acaba de ocuparse. Elige otra hora, por favor.');
    } else if (res.code === 'SLOT_PAST') {
      store.set({ time: null, step: 3 });
      showStep(3, -1);
      slots.reload();
      say('Esa hora ya empezó. Elige otra hora, por favor.');
    } else if (res.code === 'BLOCKED') {
      store.set({ time: null, step: 3 });
      showStep(3, -1);
      slots.reload();
      syncBlocks();
      say('La barbería ya no atiende en ese horario. Elige otra hora o fecha.');
    } else if (res.code === 'LIMIT') {
      say('Este número ya tiene el máximo de reservas activas. Si necesitas otra, escríbenos por WhatsApp.');
    } else if (res.code === 'IP_LIMIT') {
      say('Desde esta conexión ya hay varias reservas activas. Si necesitas otra, escríbenos por WhatsApp.');
    } else if (res.code === 'RATE_LIMIT') {
      say('Hiciste demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo, o escríbenos por WhatsApp.');
    } else if (res.code === 'CAPTCHA') {
      say('No pudimos comprobar la verificación anti-spam. Complétala de nuevo y confirma.');
    } else if (res.code === 'INVALID') {
      goTo(4);
      say('Revisa tus datos para continuar.');
    } else say(res.message || 'No pudimos registrar la reserva. Revisa tu conexión e inténtalo de nuevo.');
  }

  /* ---------- Imagen de la reserva + WhatsApp ---------- */
  const card = { blob: null, fileName: '', token: 0, message: SHARE_MESSAGE };
  const cardImg = $('[data-bk-card-img]');
  const cardFrame = $('[data-bk-card-frame]');
  const cardLoading = $('[data-bk-card-loading]');
  const shareBtn = $('[data-bk-share]');
  const downloadBtn = $('[data-bk-download]');
  const shareHint = $('[data-bk-share-hint]');
  const waLink = $('[data-bk-wa-link]');
  waLink.href = whatsappUrl(SHARE_MESSAGE);
  const hint = (text) => { shareHint.textContent = text; shareHint.hidden = !text; };

  async function prepareCard(b) {
    const my = ++card.token;
    card.blob = null;
    shareBtn.disabled = downloadBtn.disabled = true;
    cardImg.hidden = true; cardLoading.hidden = false; cardLoading.textContent = 'Creando tu imagen…';
    cardFrame.setAttribute('aria-busy', 'true');
    hint('');
    try {
      const { blob } = await renderBookingCard({ name: b.customerName, serviceName: b.serviceName, date: b.date, time: b.time });
      if (my !== card.token) return;
      card.blob = blob;
      card.fileName = cardFileName(b.date, b.time);
      if (cardImg.src) URL.revokeObjectURL(cardImg.src);
      cardImg.src = URL.createObjectURL(blob);
      cardImg.alt = 'Imagen de la reserva de ' + b.customerName + ': ' + b.serviceName;
      cardImg.hidden = false; cardLoading.hidden = true;
      shareBtn.disabled = downloadBtn.disabled = false;
      waRedirect.setTicket({ blob, fileName: card.fileName });
    } catch (err) {
      console.error('[Agenda] imagen', err);
      cardLoading.textContent = 'No pudimos crear la imagen. Puedes confirmar igualmente por WhatsApp.';
      waRedirect.setTicket(null);
    } finally { cardFrame.setAttribute('aria-busy', 'false'); }
  }

  shareBtn.addEventListener('click', async () => {
    if (!card.blob) return;
    const how = await shareBooking({ blob: card.blob, fileName: card.fileName, message: card.message });
    if (how === 'downloaded') hint('Descargamos la imagen de tu reserva y abrimos WhatsApp con el mensaje listo. Adjunta la imagen descargada antes de enviarlo.');
    else if (how === 'shared') hint('¡Listo! Elegiste dónde compartir tu reserva.');
    else hint('');
  }, { signal });
  downloadBtn.addEventListener('click', () => {
    if (!card.blob) return;
    downloadBlob(card.blob, card.fileName);
    hint('Imagen descargada. Puedes adjuntarla en WhatsApp con el botón «Confirmar por WhatsApp».');
  }, { signal });

  nextBtn.addEventListener('click', () => {
    const s = store.get();
    if (s.step === 4) { if (!form.validateAll()) { say('Revisa tus datos para continuar.'); return; } goTo(5); return; }
    if (s.step === 5) { submit(); return; }
    goTo(s.step + 1);
  }, { signal });
  backBtn.addEventListener('click', () => goTo(store.get().step - 1), { signal });
  root.addEventListener('click', (e) => {
    const go = e.target.closest('[data-bk-picked] [data-go], [data-bk-edit]');
    if (go) goTo(Number(go.dataset.go || go.dataset.bkEdit));
    if (e.target.closest('[data-bk-restart]')) {
      root.classList.remove('is-celebrating');
      card.token++; card.blob = null; hint('');
      form.reset();
      store.reset();
      currentEl = steps.find((el) => el.dataset.step === 'done');
      showStep(1, -1);
    }
  }, { signal });
  // Enter en el formulario = continuar
  $('[data-bk-form]').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nextBtn.click(); } }, { signal });

  // Si eligen un servicio en el catálogo, se preselecciona aquí (sin avanzar de paso)
  document.addEventListener('service:select', (e) => {
    const svc = e.detail && getServiceByName(e.detail.service);
    if (svc && store.get().phase === 'editing') store.set({ serviceId: svc.id });
  }, { signal });

  /* ---------- Entrada del encabezado (una vez) ---------- */
  const head = $('[data-agenda-head]');
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    }), { threshold: 0.15 });
    [head, $('[data-bk]')].forEach((el) => el && io.observe(el));
  } else { head?.classList.add('is-in'); $('[data-bk]')?.classList.add('is-in'); }

  // primer pintado
  steps.forEach((el) => { el.hidden = el.dataset.step !== '1'; });
  store.set({});

  return () => { ac.abort(); io?.disconnect(); };
}


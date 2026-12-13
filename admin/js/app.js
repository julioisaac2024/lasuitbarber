/**
 * Panel administrativo de LA SUITE BARBER STUDIO.
 * Este archivo SOLO dibuja. Quién puede ver o cambiar qué lo decide Supabase:
 *   · is_admin()          → ¿la cuenta está en public.admins?
 *   · bookings / booking_events → RLS: solo administradores pueden leer
 *   · admin_set_status()  → comprueba admin + transición válida + guarda historial
 *   · admin_stats()       → comprueba admin
 */
import { signIn, signOut, currentUser, rpc, select, AuthError, ApiError, LoginError } from './api.js';
import { TZ, todayISO, addDays, fmtTime, fmtDay, esc } from './util.js';
import { createAvailability } from './availability.js';
import { createIncome } from './income.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = $('.adm');

const fmtDate = (iso) => {
  const t = todayISO();
  if (iso === t) return 'Hoy';
  if (iso === addDays(t, 1)) return 'Mañana';
  if (iso === addDays(t, -1)) return 'Ayer';
  return fmtDay(iso);
};
const fmtStamp = (ts) => new Intl.DateTimeFormat('es-CO', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(ts));
const money = (n) => `$${Number(n).toLocaleString('es-CO')}`;
const phoneFmt = (p) => p.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
const startOf = (b) => new Date(`${b.date}T${b.slot_start.slice(0, 5)}:00-05:00`); // Colombia: UTC-5 sin horario de verano

const STATUS = {
  pending: 'Pendiente', confirmed: 'Confirmada', cancelled: 'Cancelada',
  completed: 'Atendida', no_show: 'No asistió', expired: 'Vencida',
};
const ACTION_TEXT = {
  created: 'Reserva creada desde la web', confirm: 'Confirmada', cancel: 'Cancelada',
  complete: 'Marcada como atendida', no_show: 'Marcada como no asistió', expire: 'Venció sin confirmarse',
};
const ERR = {
  EXPIRED: 'Esta reserva ya venció: el horario se liberó.',
  NOT_STARTED: 'Solo se puede marcar cuando la cita ya empezó.',
  TRANSITION: 'La reserva cambió de estado. Actualizamos la lista.',
  NOT_FOUND: 'No encontramos esa reserva.',
};
const ICONS = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  ghost: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 1.7 3.6 4 4.5l1.2-1.2 1.8.9c-.3 1-1.1 1.6-2 1.5-3-.4-5.6-3-6-6-.1-.9.5-1.7 1.5-2l.9 1.8z"/></svg>',
};

/* ---------- Pantallas ---------- */
function show(view) {
  root.dataset.view = view;
  $$('[data-screen]').forEach((el) => { el.hidden = el.dataset.screen !== view; });
}

function toast(text, tone = 'ok') {
  const el = document.createElement('div');
  el.className = `adm-toast${tone === 'error' ? ' adm-toast--error' : ''}`;
  el.textContent = text;
  $('[data-toasts]').appendChild(el);
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 320); }, Math.max(3200, text.length * 70));
}

/* ---------- Arranque: ¿hay sesión? ¿es admin? ---------- */
async function boot() {
  show('loading');
  if (!currentUser()) { show('login'); return; }
  try {
    const ok = await rpc('is_admin');
    if (ok === true) { openApp(); return; }
    $('[data-denied-email]').textContent = currentUser()?.email || '';
    show('denied');
  } catch (err) {
    if (err instanceof AuthError || err?.status === 401) { show('login'); return; }
    show('login');
    loginError('No pudimos comprobar tu sesión. Revisa tu conexión.');
  }
}

/* ---------- Inicio de sesión ---------- */
const loginForm = $('[data-login]');
const loginBtn = $('[data-login-btn]');
function loginError(text) {
  const el = $('[data-login-error]');
  el.textContent = text;
  el.hidden = !text;
}
let lockTimer = 0;
function lockLogin(seconds) {
  let left = Math.max(1, Number(seconds) || 300);
  clearInterval(lockTimer);
  loginBtn.disabled = true;
  const paint = () => loginError(`Demasiados intentos. Vuelve a probar en ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}.`);
  paint();
  lockTimer = setInterval(() => {
    left -= 1;
    if (left > 0) { paint(); return; }
    clearInterval(lockTimer);
    lockTimer = 0;
    loginBtn.disabled = false;
    loginError('');
  }, 1000);
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = loginForm.email.value.trim();
  const password = loginForm.password.value;
  if (!email || !password) { loginError('Escribe tu correo y tu contraseña.'); return; }
  loginError('');
  loginBtn.disabled = true;
  unlockSound();
  try {
    await signIn(email, password);
    loginForm.password.value = '';
    await boot();
  } catch (err) {
    loginForm.password.value = '';
    if (err instanceof LoginError && err.code === 'LOCKED') { lockLogin(err.info.retryAfter); return; }
    if (err instanceof LoginError && err.code === 'BAD') {
      const { left } = err.info;
      loginError(left > 0 ? `Correo o contraseña incorrectos. Te ${left === 1 ? 'queda 1 intento' : `quedan ${left} intentos`}.` : 'Correo o contraseña incorrectos. Sin más intentos por 5 minutos.');
    } else loginError('No pudimos comprobar tus datos. Revisa tu conexión.');
  } finally {
    if (!lockTimer) loginBtn.disabled = false;
  }
});
$('[data-toggle-pw]').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  const on = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Ocultar contraseña' : 'Mostrar contraseña');
  loginForm.password.type = on ? 'text' : 'password';
});
$$('[data-logout]').forEach((b) => b.addEventListener('click', async () => {
  stopTimers();
  await signOut();
  state.bookings = [];
  $('[data-list]').innerHTML = '';
  show('login');
}));

/* ---------- Sonido al entrar una reserva nueva ---------- */
const soundBtn = $('[data-sound]');
let audio = null;
let soundOn = true;
let watchTimer = 0;
let lastCreated = null; // fecha de la última reserva conocida

// El navegador solo deja sonar después de un toque del usuario
function unlockSound() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* sin audio */ }
}
function chime() {
  if (!soundOn || !audio) return;
  const t = audio.currentTime;
  [880, 1175, 1568, 880, 1175, 1568].forEach((freq, i) => {
    const at = t + i * 0.16 + (i > 2 ? 0.25 : 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.45);
  });
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([200, 100, 200]);
}
async function watchNew() {
  try {
    const rows = await select('bookings?select=customer_name,status,created_at&order=created_at.desc&limit=10');
    const since = lastCreated;
    lastCreated = rows[0]?.created_at || since || '';
    if (since === null) return; // primera lectura: solo se toma nota
    const fresh = rows.filter((r) => r.status === 'pending' && r.created_at > since);
    if (!fresh.length) return;
    chime();
    toast(fresh.length === 1 ? `🔔 Reserva nueva de ${fresh[0].customer_name}` : `🔔 ${fresh.length} reservas nuevas`);
    document.title = '🔔 ¡Reserva nueva!';
    reload();
  } catch { /* se reintenta en la siguiente vuelta */ }
}
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  soundBtn.setAttribute('aria-label', soundOn ? 'Silenciar avisos' : 'Activar sonido de avisos');
  unlockSound();
  chime(); // al activarlo suena para comprobar el volumen
});
document.addEventListener('pointerdown', () => {
  if (audio?.state === 'suspended') audio.resume();
  if (document.title.startsWith('🔔')) document.title = 'Panel de administración';
});

/* ---------- Avisar al cliente que su cita quedó confirmada ---------- */
function notifyUrl(b) {
  const text = [
    '💈 *LA SUITE BARBER STUDIO* 💈',
    `Hola *${b.customer_name}* 👋`,
    '✅ Tu cita quedó *confirmada*.',
    '',
    `✂️ *Servicio:* ${b.service_name}`,
    `📅 *Fecha:* ${fmtDay(b.date)}`,
    `🕒 *Hora:* ${fmtTime(b.slot_start.slice(0, 5))}`,
    '',
    '¡Te esperamos! 🙌',
  ].join('\n');
  return `https://wa.me/57${b.customer_phone}?text=${encodeURIComponent(text)}`;
}
function offerNotify(b) {
  const box = document.createElement('div');
  box.className = 'adm-toast adm-notify';
  box.innerHTML = `<span>Reserva confirmada.</span><a class="adm-btn adm-btn--primary" href="${esc(notifyUrl(b))}" target="_blank" rel="noopener">${ICONS.wa}Avisar a ${esc(b.customer_name.split(' ')[0])}</a><button type="button" class="adm-btn adm-btn--ghost adm-btn--sm">Ahora no</button>`;
  box.addEventListener('click', (e) => { if (e.target.closest('a, button')) setTimeout(() => box.remove(), 100); });
  $('[data-toasts]').replaceChildren(box);
}

/* ---------- Secciones ---------- */
function setView(view) {
  state.view = view;
  $$('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === view)));
  $$('[data-view-panel]').forEach((p) => { p.hidden = p.dataset.viewPanel !== view; });
  if (view === 'availability') { availability.reset(); availability.load(); }
}
function reload() {
  if (state.view === 'availability') return availability.load();
  return state.view === 'income' ? income.load() : refresh();
}

function handleError(err, message = 'No pudimos actualizar. Revisa tu conexión.') {
  if (err instanceof AuthError || err?.status === 401) { stopTimers(); show('login'); loginError('Tu sesión terminó. Vuelve a entrar.'); return; }
  if (err?.status === 403 || err?.code === '42501') { stopTimers(); boot(); return; }
  toast(message, 'error');
}

/* ---------- Panel ---------- */
const state = { view: 'bookings', filter: 'today', search: '', bookings: [], stats: null, open: new Set(), loading: false, signature: '' };
let refreshTimer = 0;
let tickTimer = 0;
let searchTimer = 0;
let loadSeq = 0;

function stopTimers() { clearInterval(refreshTimer); clearInterval(tickTimer); clearInterval(watchTimer); }

function openApp() {
  show('app');
  $('[data-user-email]').textContent = currentUser()?.email || '';
  $('[data-today-label]').textContent = new Intl.DateTimeFormat('es-CO', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  setView('bookings');
  refresh(true);
  stopTimers();
  // actualización en vivo: solo se vuelve a dibujar si algo cambió
  refreshTimer = setInterval(() => { if (!document.hidden) reload(); }, 8000);
  tickTimer = setInterval(tickCountdowns, 1000);
  lastCreated = null;
  watchNew();
  watchTimer = setInterval(watchNew, 10000); // también con la pestaña en segundo plano
}

function query() {
  const t = todayISO();
  const cols = 'select=id,code,service_name,price,date,slot_start,customer_name,customer_phone,status,expires_at,cancel_reason,created_at';
  const parts = [cols];
  let order = 'order=date.asc,slot_start.asc';
  switch (state.filter) {
    case 'today': parts.push(`date=eq.${t}`); break;
    case 'tomorrow': parts.push(`date=eq.${addDays(t, 1)}`); break;
    case 'upcoming': parts.push(`date=gte.${t}`, `date=lte.${addDays(t, 7)}`, 'status=in.(pending,confirmed)'); break;
    case 'pending': parts.push('status=eq.pending'); break;
    case 'confirmed': parts.push(`date=gte.${t}`, 'status=eq.confirmed'); break;
    case 'cancelled': parts.push('status=eq.cancelled'); order = 'order=date.desc,slot_start.desc'; break;
    default: order = 'order=date.desc,slot_start.desc';
  }
  const q = state.search.trim();
  if (q) {
    const digits = q.replace(/\D/g, '').replace(/^57(?=\d{10}$)/, '');
    const text = q.replace(/[^\p{L}\s'.-]/gu, '').trim();
    const ors = [];
    if (text) ors.push(`customer_name.ilike.*${text}*`);
    if (digits) ors.push(`customer_phone.like.*${digits}*`);
    if (ors.length) parts.push(`or=(${ors.join(',')})`);
  }
  parts.push(order, 'limit=200');
  return `bookings?${parts.map((p) => p.replace(/ /g, '%20')).join('&')}`;
}

async function refresh(first = false) {
  const seq = ++loadSeq;
  const btn = $('[data-refresh]');
  btn.classList.add('is-spinning');
  if (first) state.signature = '';
  if (first) $('[data-list]').innerHTML = '<div class="adm-skel"></div><div class="adm-skel"></div><div class="adm-skel"></div>';
  try {
    const [stats, bookings] = await Promise.all([rpc('admin_stats'), select(query())]);
    if (seq !== loadSeq) return; // llegó una respuesta más nueva
    renderStats(stats);
    state.bookings = bookings;
    const signature = JSON.stringify([state.filter, state.search, todayISO(), bookings.map((b) => [b, actionsFor(b).length])]);
    if (signature !== state.signature) { state.signature = signature; renderList(); }
  } catch (err) {
    handleError(err);
  } finally {
    if (seq === loadSeq) btn.classList.remove('is-spinning');
  }
}

function renderStats(s) {
  const prev = state.stats;
  state.stats = s;
  for (const key of ['today', 'pending', 'confirmed', 'freeToday']) {
    const card = $(`[data-stat="${key}"]`);
    const el = $('[data-num]', card);
    const to = Number(s[key] || 0);
    const from = prev ? Number(prev[key] || 0) : 0;
    if (prev && from !== to) { card.classList.remove('is-bump'); void card.offsetWidth; card.classList.add('is-bump'); }
    countUp(el, from, to);
  }
  const free = $('[data-stat="freeToday"] .adm-stat__label');
  free.textContent = s.slotsToday ? `Libres hoy (de ${s.slotsToday})` : 'Libres hoy';
  const n = Number(s.pending || 0);
  const todo = $('[data-todo]');
  todo.hidden = !n || state.filter === 'pending';
  todo.textContent = `Tienes ${n} ${n === 1 ? 'reserva' : 'reservas'} por confirmar — toca para verlas`;
}

function countUp(el, from, to) {
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
  const t0 = performance.now();
  const dur = 600;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function actionsFor(b) {
  const started = startOf(b) <= new Date();
  const a = [];
  if (b.status === 'pending') a.push(['confirm', 'Confirmar', ICONS.check, 'bk__act--confirm']);
  if (['confirmed', 'no_show'].includes(b.status) && started) a.push(['complete', 'Atendida', ICONS.star, 'bk__act--complete']);
  if (['confirmed', 'completed'].includes(b.status) && started) a.push(['no_show', 'No asistió', ICONS.ghost, 'bk__act--noshow']);
  if (['pending', 'confirmed'].includes(b.status)) a.push(['cancel', 'Cancelar', ICONS.x, 'bk__act--cancel']);
  if (['cancelled', 'expired'].includes(b.status)) a.push(['delete', 'Eliminar', ICONS.x, 'bk__act--cancel']);
  return a;
}

function countdown(b) {
  if (b.status !== 'pending' || !b.expires_at) return '';
  const ms = new Date(b.expires_at) - Date.now();
  if (ms <= 0) return 'Venciendo…';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `Vence en ${m}:${String(s).padStart(2, '0')}`;
}

function card(b, i) {
  const time = b.slot_start.slice(0, 5);
  const end = `${String(Number(time.slice(0, 2)) + 1).padStart(2, '0')}:00`;
  const wa = `https://wa.me/57${b.customer_phone}`;
  const timer = countdown(b);
  return `
    <article class="bk" data-id="${b.id}" data-status="${b.status}" style="--i:${Math.min(i, 12)}">
      <div class="bk__head">
        <div class="bk__when">
          <span class="bk__time">${fmtTime(time)}</span>
          <span class="bk__date">${esc(fmtDate(b.date))} · hasta ${fmtTime(end)}</span>
        </div>
        <span class="bk__badge bk__badge--${b.status}">${STATUS[b.status] || esc(b.status)}</span>
      </div>
      <p class="bk__name">${esc(b.customer_name)}</p>
      <p class="bk__meta"><span><b>${esc(b.service_name)}</b></span><span>${money(b.price)}</span><span>${esc(b.code)}</span></p>
      <div class="bk__phone">
        <a href="tel:+57${b.customer_phone}">${ICONS.phone}${phoneFmt(b.customer_phone)}</a>
        <a href="${wa}" target="_blank" rel="noopener">${ICONS.wa}WhatsApp</a>
        ${timer ? `<span class="bk__timer" data-timer="${esc(b.expires_at)}">${timer}</span>` : ''}
      </div>
      ${b.status === 'cancelled' && b.cancel_reason ? `<p class="bk__note">Motivo: ${esc(b.cancel_reason)}</p>` : ''}
      <div class="bk__actions">
        ${b.status === 'confirmed' && startOf(b) > new Date() ? `<a class="bk__act bk__act--notify" href="${esc(notifyUrl(b))}" target="_blank" rel="noopener">${ICONS.wa}Avisar al cliente</a>` : ''}
        ${actionsFor(b).map(([act, label, icon, cls]) => `<button class="bk__act ${cls}" type="button" data-act="${act}">${icon}${label}</button>`).join('')}
        <button class="bk__act bk__act--history" type="button" data-history aria-expanded="${state.open.has(b.id)}">Historial</button>
      </div>
      <ol class="bk__history" data-history-list ${state.open.has(b.id) ? '' : 'hidden'}></ol>
    </article>`;
}

const FILTER_EMPTY = {
  today: 'No hay citas para hoy.', tomorrow: 'No hay citas para mañana.', upcoming: 'No hay citas en los próximos 7 días.',
  pending: 'No hay reservas pendientes.', confirmed: 'No hay reservas confirmadas próximas.', cancelled: 'No hay reservas canceladas.', all: 'Todavía no hay reservas.',
};

function renderList() {
  const list = $('[data-list]');
  const n = state.bookings.length;
  $('[data-count]').textContent = n ? `${n} ${n === 1 ? 'reserva' : 'reservas'}${state.search ? ` que coinciden con «${state.search}»` : ''}` : '';
  if (!n) {
    list.innerHTML = `<div class="adm-empty"><strong>Sin resultados</strong>${state.search ? 'Ninguna reserva coincide con la búsqueda en este filtro.' : FILTER_EMPTY[state.filter]}</div>`;
    return;
  }
  let day = '';
  list.innerHTML = state.bookings.map((b, i) => {
    if (b.date === day) return card(b, i);
    day = b.date;
    const total = state.bookings.filter((x) => x.date === day).length;
    return `<h2 class="adm-group">${esc(fmtDate(day))}<span>${total}</span></h2>${card(b, i)}`;
  }).join('');
  state.open.forEach((id) => { const el = $(`.bk[data-id="${id}"]`); if (el) loadHistory(el, id); });
}

function tickCountdowns() {
  let expired = false;
  $$('[data-timer]').forEach((el) => {
    const ms = new Date(el.dataset.timer) - Date.now();
    if (ms <= 0) { el.textContent = 'Venciendo…'; expired = true; return; }
    const m = Math.floor(ms / 60000);
    el.textContent = `Vence en ${m}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
    el.classList.toggle('is-urgent', ms < 600000);
  });
  if (expired && !state.loading) { state.loading = true; setTimeout(() => { state.loading = false; refresh(); }, 1500); }
}

async function loadHistory(cardEl, id) {
  const ol = $('[data-history-list]', cardEl);
  ol.innerHTML = '<li>Cargando…</li>';
  try {
    const rows = await select(`booking_events?booking_id=eq.${id}&order=created_at.asc&select=action,to_status,actor_email,note,created_at`);
    ol.innerHTML = rows.map((r) => `<li><span><b>${ACTION_TEXT[r.action] || esc(r.action)}</b> · ${fmtStamp(r.created_at)}${r.actor_email ? ` · por ${esc(r.actor_email)}` : r.action === 'created' || r.action === 'expire' ? ' · sistema' : ''}${r.note && r.action !== 'created' && r.action !== 'expire' ? `<br>${esc(r.note)}` : ''}</span></li>`).join('') || '<li>Sin registros.</li>';
  } catch {
    ol.innerHTML = '<li>No pudimos cargar el historial.</li>';
  }
}

/* ---------- Acciones ---------- */
const dialog = $('[data-cancel-dialog]');
function askCancel(b, remove = false) {
  return new Promise((resolve) => {
    $('#cancel-title').textContent = remove ? '¿Eliminar esta reserva?' : '¿Cancelar esta reserva?';
    $('.adm-dialog__note').textContent = remove ? 'Se borra para siempre, junto con su historial. No se puede deshacer.' : 'El horario quedará libre para otra persona. La reserva queda en el historial como cancelada.';
    $('[data-cancel-reason]').closest('.adm-field').hidden = remove;
    $('[data-cancel-yes]').textContent = remove ? 'Sí, eliminar' : 'Sí, cancelar';
    $('[data-cancel-summary]').textContent = `${b.customer_name} · ${b.service_name} · ${fmtDate(b.date)} ${fmtTime(b.slot_start.slice(0, 5))}`;
    const reason = $('[data-cancel-reason]');
    reason.value = '';
    dialog.returnValue = '';
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes' ? { reason: reason.value } : null), { once: true });
    dialog.showModal();
    $('[data-cancel-yes]').focus();
  });
}

const DONE_TEXT = { confirm: 'Reserva confirmada.', cancel: 'Reserva cancelada: el horario quedó libre.', complete: 'Marcada como atendida.', no_show: 'Marcada como no asistió.', delete: 'Reserva eliminada.' };

$('[data-list]').addEventListener('click', async (e) => {
  const cardEl = e.target.closest('.bk');
  if (!cardEl) return;
  const id = cardEl.dataset.id;
  const b = state.bookings.find((x) => x.id === id);
  if (!b) return;

  if (e.target.closest('[data-history]')) {
    const btn = e.target.closest('[data-history]');
    const ol = $('[data-history-list]', cardEl);
    const open = ol.hidden;
    ol.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) { state.open.add(id); loadHistory(cardEl, id); } else state.open.delete(id);
    return;
  }

  const actBtn = e.target.closest('[data-act]');
  if (!actBtn) return;
  const action = actBtn.dataset.act;
  let note = null;
  if (action === 'cancel') {
    const answer = await askCancel(b);
    if (!answer) return;
    note = answer.reason;
  }
  if (action === 'delete' && !(await askCancel(b, true))) return;
  $$('[data-act]', cardEl).forEach((x) => { x.disabled = true; });
  try {
    const res = action === 'delete'
      ? await rpc('admin_delete_booking', { p_booking: id })
      : await rpc('admin_set_status', { p_booking: id, p_action: action, p_note: note });
    if (res?.ok) {
      if (action === 'confirm') offerNotify(b); else toast(DONE_TEXT[action]);
      cardEl.classList.add('is-leaving');
    }
    else toast(ERR[res?.code] || 'No se pudo cambiar el estado.', 'error');
  } catch (err) {
    if (err instanceof AuthError || err?.status === 401) { show('login'); return; }
    toast(err?.code === '42501' ? 'Tu cuenta no tiene permiso para esta acción.' : 'No se pudo cambiar el estado. Revisa tu conexión.', 'error');
  }
  state.signature = '';
  refresh();
});

/* ---------- Filtros y búsqueda ---------- */
function setFilter(filter) {
  if (filter === state.filter) return;
  state.filter = filter;
  $$('[data-filter]').forEach((c) => {
    c.setAttribute('aria-selected', String(c.dataset.filter === filter));
    if (c.dataset.filter === filter) c.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  });
  $('[data-todo]').hidden = true;
  refresh(true);
}
$('[data-filters]').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-filter]');
  if (chip) setFilter(chip.dataset.filter);
});
$('[data-todo]').addEventListener('click', () => setFilter('pending'));
$$('[data-go]').forEach((t) => t.addEventListener('click', () => {
  if (t.dataset.go === 'free') { setView('availability'); reload(); return; }
  setFilter(t.dataset.go);
}));
$('[data-search]').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.search = e.target.value.trim().slice(0, 40); refresh(); }, 300);
});
$('[data-refresh]').addEventListener('click', () => reload());
$$('[data-tab]').forEach((t) => t.addEventListener('click', () => { setView(t.dataset.tab); reload(); }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && root.dataset.view === 'app') reload(); });
const availability = createAvailability($('[data-view-panel="availability"]'), { toast, onError: handleError });
const income = createIncome($('[data-view-panel="income"]'), { onError: handleError });

// Volver con «atrás» no debe restaurar el panel abierto
window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload(); });

boot();

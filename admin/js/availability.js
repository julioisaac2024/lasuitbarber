/**
 * Vista "Disponibilidad": calendario del mes, horas del día, rangos (vacaciones) y lista de bloqueos.
 * Todo se guarda con admin_set_availability(); la base de datos comprueba que sea administrador.
 */
import { rpc, select } from './api.js';
import { todayISO, addDays, fmtTime, fmtDay, esc } from './util.js';

export function createAvailability(el, { toast, onError }) {
  const $ = (s) => el.querySelector(s);
  const state = { mode: 'busy', month: todayISO().slice(0, 7), day: todayISO(), blocks: [], bookings: [], hours: null, signature: '', busy: false };
  let seq = 0;

  const monthStart = () => `${state.month}-01`;
  const monthEnd = () => { const [y, m] = state.month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
  const weekdayOf = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
  const hoursOf = (iso) => {
    const h = state.hours?.find((x) => x.weekday === weekdayOf(iso));
    if (!h) return [];
    const out = [];
    for (let n = Number(h.first_slot.slice(0, 2)); n <= Number(h.last_slot.slice(0, 2)); n++) out.push(`${String(n).padStart(2, '0')}:00`);
    return out;
  };
  const dayBlocks = (iso) => {
    const rows = state.blocks.filter((b) => b.date === iso);
    return { full: rows.some((b) => !b.slot), slots: new Set(rows.filter((b) => b.slot).map((b) => b.slot.slice(0, 5))), busy: new Set(rows.filter((b) => b.busy).map((b) => b.slot.slice(0, 5))), reason: rows.find((b) => b.reason)?.reason || '' };
  };
  const isPast = (iso, hour) => new Date(`${iso}T${hour}:00-05:00`) <= new Date();
  const activeBookings = (iso) => state.bookings.filter((b) => b.date === iso
    && (b.status !== 'pending' || !b.expires_at || new Date(b.expires_at) > Date.now()));

  async function load() {
    const my = ++seq;
    try {
      const [hours, blocks, bookings] = await Promise.all([
        state.hours || select('business_hours?select=weekday,first_slot,last_slot'),
        select(`blocks?select=date,slot,reason,busy&date=gte.${todayISO()}&order=date.asc,slot.asc&limit=1000`),
        select(`bookings?select=date,slot_start,customer_name,status,expires_at&date=gte.${monthStart()}&date=lte.${monthEnd()}&status=in.(pending,confirmed,completed,no_show)&limit=1000`),
      ]);
      if (my !== seq) return;
      state.hours = hours;
      // al abrir, si hoy ya no quedan horas, se muestra mañana
      if (!state.opened) {
        state.opened = true;
        const next = addDays(state.day, 1);
        if (hoursOf(state.day).every((h) => isPast(state.day, h)) && next.slice(0, 7) === state.month) state.day = next;
      }
      const signature = JSON.stringify([state.month, state.day, todayISO(), blocks, bookings, new Date().getHours()]);
      if (signature === state.signature) return;
      Object.assign(state, { blocks, bookings, signature });
      paint();
    } catch (err) { onError(err); }
  }

  function paintCalendar() {
    const today = todayISO();
    $('[data-av-month]').textContent = fmtDay(monthStart(), { month: 'long', year: 'numeric' });
    $('[data-av-prev]').disabled = state.month <= today.slice(0, 7);
    const lead = (weekdayOf(monthStart()) + 6) % 7; // semana empieza en lunes
    let html = '<span></span>'.repeat(lead);
    for (let iso = monthStart(); iso <= monthEnd(); iso = addDays(iso, 1)) {
      const { full, slots } = dayBlocks(iso);
      const n = activeBookings(iso).length;
      const past = iso < today;
      const cls = [past && 'is-past', full && 'is-closed', !full && slots.size && 'is-partial', iso === today && 'is-today', iso === state.day && 'is-selected'].filter(Boolean).join(' ');
      const label = `${fmtDay(iso, { weekday: 'long', day: 'numeric', month: 'long' })}${full ? ', día bloqueado' : slots.size ? `, ${slots.size} horas bloqueadas` : ''}${n ? `, ${n} reservas` : ''}`;
      html += `<button type="button" class="av-day ${cls}" data-day="${iso}" aria-label="${label}" aria-pressed="${iso === state.day}" ${past ? 'disabled' : ''}>
        <span>${Number(iso.slice(8))}</span>${n && !past ? `<b>${n}</b>` : ''}</button>`;
    }
    $('[data-av-grid]').innerHTML = html;
  }

  function paintDay() {
    const iso = state.day;
    const { full, slots, busy, reason } = dayBlocks(iso);
    const taken = new Map(activeBookings(iso).map((b) => [b.slot_start.slice(0, 5), b]));
    const hours = hoursOf(iso);
    $('[data-av-title]').textContent = fmtDay(iso, { weekday: 'long', day: 'numeric', month: 'long' });
    const free = full ? 0 : hours.filter((h) => !slots.has(h) && !taken.has(h) && !isPast(iso, h)).length;
    $('[data-av-summary]').textContent = full
      ? `Día bloqueado${reason ? ` · ${reason}` : ''}. Los clientes no pueden reservar.`
      : `${free} libres · ${taken.size} reservadas · ${slots.size} bloqueadas`;
    const dayBtn = $('[data-av-day-toggle]');
    dayBtn.textContent = full ? 'Habilitar todo el día' : 'Bloquear día completo';
    dayBtn.className = `adm-btn adm-btn--block ${full ? 'adm-btn--primary' : 'adm-btn--danger'}`;
    dayBtn.dataset.blocked = String(!full);
    $('[data-av-enable-all]').hidden = full || !slots.size;
    $('[data-av-hours]').innerHTML = hours.map((h) => {
      const blocked = full || slots.has(h);
      const b = taken.get(h);
      const occupied = !full && busy.has(h);
      const cls = occupied ? 'is-booked' : blocked ? 'is-blocked' : b ? 'is-booked' : 'is-free';
      const text = occupied ? (b ? 'Ocupado · con reserva' : 'Ocupado') : blocked ? (b ? 'No disponible · con reserva' : 'No disponible') : b ? `${b.status === 'pending' ? 'Pendiente' : 'Reservada'} · ${esc(b.customer_name)}` : 'Libre';
      if (isPast(iso, h)) {
        return `<button type="button" class="av-hour is-past" disabled><span class="av-hour__time">${fmtTime(h)}</span><span class="av-hour__state">${b ? esc(b.customer_name) : 'Ya pasó'}</span></button>`;
      }
      const hint = blocked ? 'Tocar para habilitar' : state.mode === 'busy' ? 'Tocar para marcar ocupado' : 'Tocar para desactivar';
      return `<button type="button" class="av-hour ${cls}" data-hour="${h}" data-blocked="${!blocked}" title="${hint}">
        <span class="av-hour__time">${fmtTime(h)}</span><span class="av-hour__state">${text}</span></button>`;
    }).join('') || '<p class="av-empty">Ese día no hay horario de atención.</p>';
  }

  /* Bloqueos próximos: días completos consecutivos con el mismo motivo se agrupan. */
  function paintList() {
    const groups = [];
    const byDate = new Map();
    for (const b of state.blocks) {
      if (!byDate.has(b.date)) byDate.set(b.date, []);
      byDate.get(b.date).push(b);
    }
    for (const [date, rows] of byDate) {
      const full = rows.some((r) => !r.slot);
      const reason = rows.find((r) => r.reason)?.reason || '';
      const prev = groups.at(-1);
      if (full && prev?.full && prev.reason === reason && addDays(prev.to, 1) === date) prev.to = date;
      else groups.push({ from: date, to: date, full, reason, hours: rows.filter((r) => r.slot).map((r) => r.slot.slice(0, 5)) });
    }
    $('[data-av-list]').innerHTML = groups.map((g) => `
      <li class="av-item ${g.full ? 'is-full' : ''}">
        <div><strong>${g.from === g.to ? fmtDay(g.from) : `${fmtDay(g.from)} – ${fmtDay(g.to)}`}</strong>
          <span>${g.full ? 'Día completo' : g.hours.map(fmtTime).join(', ')}${g.reason ? ` · ${esc(g.reason)}` : ''}</span></div>
        <button type="button" class="adm-btn adm-btn--ghost adm-btn--sm" data-unblock-from="${g.from}" data-unblock-to="${g.to}">Habilitar</button>
      </li>`).join('') || '<li class="av-empty">No hay días ni horas bloqueadas.</li>';
  }

  function paint() { paintCalendar(); paintDay(); paintList(); }

  async function save(from, to, hours, blocked, reason = null, busy = false) {
    if (state.busy) return false;
    state.busy = true;
    el.classList.add('is-saving');
    let ok = false;
    try {
      const res = await rpc('admin_set_availability', { p_from: from, p_to: to, p_slots: hours, p_blocked: blocked, p_reason: reason, p_busy: busy });
      ok = Boolean(res?.ok);
      if (!ok) toast('Revisa las fechas: deben ser de hoy en adelante y máximo un año seguido.', 'error');
      else if (res.conflicts) toast(`Bloqueado. Ojo: hay ${res.conflicts} reserva(s) en ese horario que siguen activas. Cancélalas en «Reservas» si no vas a atender.`, 'error');
      else toast(blocked ? (busy ? 'Marcado: el cliente lo ve como «Ocupado».' : 'Bloqueado: ya no aparece para los clientes.') : 'Habilitado: los clientes ya pueden reservar.');
    } catch (err) { onError(err, 'No se pudo guardar. Revisa tu conexión.'); }
    state.busy = false;
    el.classList.remove('is-saving');
    state.signature = '';
    await load();
    return ok;
  }

  const reason = () => $('[data-av-reason]').value.trim() || null;
  const moveMonth = (delta) => {
    const [y, m] = state.month.split('-').map(Number);
    state.month = new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
    state.day = state.month === todayISO().slice(0, 7) ? todayISO() : `${state.month}-01`;
    load();
  };

  el.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.day) { state.day = t.dataset.day; state.signature = ''; paint(); if (innerWidth < 900) $('[data-av-panel]').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    else if (t.dataset.mode) {
      state.mode = t.dataset.mode;
      el.querySelectorAll('[data-mode]').forEach((m) => m.setAttribute('aria-pressed', String(m === t)));
      paintDay();
    } else if (t.dataset.hour) save(state.day, state.day, [t.dataset.hour], t.dataset.blocked === 'true', reason(), state.mode === 'busy');
    else if (t.matches('[data-av-day-toggle]')) save(state.day, state.day, null, t.dataset.blocked === 'true', reason());
    else if (t.matches('[data-av-enable-all]')) save(state.day, state.day, null, false);
    else if (t.matches('[data-av-prev]')) moveMonth(-1);
    else if (t.matches('[data-av-next]')) moveMonth(1);
    else if (t.dataset.unblockFrom) save(t.dataset.unblockFrom, t.dataset.unblockTo, null, false);
  });

  const range = $('[data-av-range]');
  range.from.min = range.to.min = todayISO();
  range.from.addEventListener('change', () => { range.to.min = range.from.value; if (!range.to.value || range.to.value < range.from.value) range.to.value = range.from.value; });
  range.addEventListener('submit', async (e) => {
    e.preventDefault();
    const blocked = e.submitter?.value !== 'enable';
    const from = range.from.value;
    const to = range.to.value || from;
    if (!from) { toast('Elige la fecha inicial.', 'error'); return; }
    if (await save(from, to, null, blocked, range.reason.value.trim() || null)) range.reset();
  });

  return { load, reset() { state.signature = ''; } };
}

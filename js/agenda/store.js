/**
 * Estado de la reserva (en memoria, con suscriptores).
 * Solo la selección (servicio, fecha, hora) se recuerda durante la visita (sessionStorage);
 * los datos personales nunca se guardan en el navegador.
 */
const DRAFT_KEY = 'la-suite:agenda-borrador';

export const INITIAL_STATE = Object.freeze({
  step: 1,            // 1 servicio · 2 fecha · 3 hora · 4 datos · 5 confirmación
  maxStep: 1,         // paso más avanzado alcanzado (para el indicador de progreso)
  serviceId: null,
  date: null,         // 'YYYY-MM-DD'
  time: null,         // 'HH:MM'
  name: '',
  phone: '',
  consent: false,     // autorización de tratamiento de datos (Ley 1581)
  phase: 'editing',   // 'editing' | 'submitting' | 'done'
  result: null,       // reserva simulada creada
  error: '',
});

export function createStore(initial = INITIAL_STATE) {
  let state = { ...initial, ...readDraft() };
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      const prev = state;
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      state.maxStep = Math.max(state.maxStep, state.step);
      writeDraft(state);
      subs.forEach((fn) => fn(state, prev));
    },
    reset(keep = {}) { this.set({ ...INITIAL_STATE, ...keep }); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

function readDraft() {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    return d ? { serviceId: d.serviceId ?? null, date: d.date ?? null, time: d.time ?? null } : {};
  } catch { return {}; }
}
function writeDraft(s) {
  try {
    if (s.phase === 'done') sessionStorage.removeItem(DRAFT_KEY);
    else sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ serviceId: s.serviceId, date: s.date, time: s.time }));
  } catch { /* modo privado */ }
}

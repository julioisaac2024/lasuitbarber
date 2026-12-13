/** Vista «Ingresos»: los totales los calcula admin_income() en la base de datos. */
import { rpc } from './api.js';
import { esc } from './util.js';

const money = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
const citas = (n) => `${n} ${Number(n) === 1 ? 'cita' : 'citas'}`;

export function createIncome(el, { onError }) {
  let seq = 0;
  const box = (label, v, main = false) => `
    <article class="in-box${main ? ' in-box--main' : ''}"><span class="in-box__label">${label}</span>
      <strong class="in-box__num">${money(v.total)}</strong><span class="in-box__count">${citas(v.count)}</span></article>`;

  async function load() {
    const my = ++seq;
    try {
      const d = await rpc('admin_income');
      if (my !== seq) return;
      el.innerHTML = `
        <div class="in-grid">${box('Hoy', d.today, true)}${box('Esta semana', d.week)}${box('Este mes', d.month)}${box('Por venir (confirmadas)', d.upcoming)}</div>
        <section class="av-card"><h2 class="av-title">Este mes por servicio</h2>
          <ul class="in-list">${d.services.map((s) => `<li><span>${esc(s.name)} <small>× ${s.count}</small></span><strong>${money(s.total)}</strong></li>`).join('') || '<li class="av-empty">Todavía no hay citas cumplidas este mes.</li>'}</ul>
        </section>
        <p class="in-note">Cuenta las citas confirmadas o atendidas cuya hora ya pasó. Si alguien no fue, márcalo como «No asistió» para que no sume.</p>`;
    } catch (err) { onError(err); }
  }
  return { load };
}

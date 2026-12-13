/**
 * Indicador de progreso: 5 pasos. Los pasos ya alcanzados son botones para volver.
 */
import { ICON } from './icons.js';

export const STEPS = Object.freeze([
  { n: 1, label: 'Servicio' },
  { n: 2, label: 'Fecha' },
  { n: 3, label: 'Hora' },
  { n: 4, label: 'Tus datos' },
  { n: 5, label: 'Confirmar' },
]);

export function mountProgress(el, { onGo }) {
  el.innerHTML = STEPS.map(({ n, label }) => `
    <li class="bk-progress__item" data-n="${n}">
      <button type="button" class="bk-progress__btn" data-go="${n}">
        <span class="bk-progress__dot"><span class="bk-progress__num">${n}</span>${ICON.check}</span>
        <span class="bk-progress__label">${label}</span>
      </button>
    </li>`).join('') + '<li class="bk-progress__track" aria-hidden="true"><span class="bk-progress__fill"></span></li>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b && b.getAttribute('aria-disabled') !== 'true') onGo(Number(b.dataset.go));
  });

  return function render({ step, maxStep, phase }) {
    const done = phase === 'done';
    el.style.setProperty('--progress', String(done ? 1 : (step - 1) / (STEPS.length - 1)));
    el.classList.toggle('is-done', done);
    el.querySelectorAll('.bk-progress__item').forEach((li) => {
      const n = Number(li.dataset.n);
      const btn = li.querySelector('button');
      const state = done || n < step ? 'complete' : n === step ? 'current' : n <= maxStep ? 'reached' : 'upcoming';
      li.dataset.state = state;
      const enabled = !done && n !== step && n <= maxStep;
      btn.setAttribute('aria-disabled', String(!enabled));
      btn.tabIndex = enabled ? 0 : -1;
      if (n === step && !done) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
      btn.setAttribute('aria-label', `Paso ${n}: ${STEPS[n - 1].label}${state === 'complete' ? ' (completado)' : ''}`);
    });
  };
}

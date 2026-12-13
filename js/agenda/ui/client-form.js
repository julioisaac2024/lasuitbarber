/**
 * Paso 4 — datos del cliente. Validación al salir del campo, en vivo tras el primer error
 * y completa al pulsar Continuar. Mensajes enlazados con aria-describedby.
 */
import { validateName, validatePhone, normalizePhone, formatPhone, MESSAGES } from '../validation.js';

export function mountClientForm(form, { onChange }) {
  const fields = {
    name: { input: form.querySelector('[name="name"]'), validate: validateName },
    phone: { input: form.querySelector('[name="phone"]'), validate: validatePhone },
  };
  const touched = new Set();
  const consent = form.querySelector('[name="consent"]');
  const consentError = form.querySelector('#bk-consent-err');
  const checkConsent = () => {
    const msg = consent.checked ? '' : MESSAGES.consent;
    consentError.textContent = msg;
    consentError.hidden = !msg;
    consent.setAttribute('aria-invalid', String(Boolean(msg)));
    return msg;
  };
  consent.addEventListener('change', () => {
    checkConsent();
    onChange({ consent: consent.checked });
  });

  const showError = (key, msg) => {
    const { input } = fields[key];
    const wrap = input.closest('.bk-field');
    const out = wrap.querySelector('.bk-field__error');
    out.textContent = msg;
    out.hidden = !msg;
    input.setAttribute('aria-invalid', String(Boolean(msg)));
    wrap.classList.toggle('has-error', Boolean(msg));
    wrap.classList.toggle('is-valid', !msg && Boolean(input.value.trim()));
  };
  const check = (key) => { const msg = fields[key].validate(fields[key].input.value); showError(key, msg); return msg; };

  form.addEventListener('input', (e) => {
    const key = e.target.name;
    if (!fields[key]) return;
    if (key === 'phone') {
      // solo dígitos, espacios, + y guiones mientras escribe
      const clean = e.target.value.replace(/[^\d+\s-]/g, '');
      if (clean !== e.target.value) e.target.value = clean;
    }
    if (touched.has(key)) check(key);
    else fields[key].input.closest('.bk-field').classList.toggle('is-valid', !fields[key].validate(e.target.value));
    onChange({ name: fields.name.input.value, phone: fields.phone.input.value });
  });
  form.addEventListener('focusout', (e) => {
    const key = e.target.name;
    if (!fields[key] || !e.target.value.trim()) return;
    touched.add(key);
    check(key);
    if (key === 'phone' && !fields.phone.validate(e.target.value)) e.target.value = formatPhone(normalizePhone(e.target.value));
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  return {
    /** Valida todo; devuelve true si es correcto y pone el foco en el primer error. */
    validateAll() {
      const errors = Object.keys(fields).filter((k) => { touched.add(k); return check(k); });
      const consentMsg = checkConsent();
      if (errors.length) fields[errors[0]].input.focus();
      else if (consentMsg) consent.focus();
      return errors.length === 0 && !consentMsg;
    },
    reset() {
      form.reset();
      touched.clear();
      consentError.hidden = true;
      consent.removeAttribute('aria-invalid');
      Object.keys(fields).forEach((k) => { showError(k, ''); fields[k].input.closest('.bk-field').classList.remove('is-valid'); });
    },
  };
}

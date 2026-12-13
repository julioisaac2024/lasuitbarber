/**
 * CAPTCHA (Cloudflare Turnstile) del paso 5.
 * - El script de Cloudflare se carga solo cuando el cliente llega a "Revisa y confirma".
 * - El navegador solo obtiene un token; la VERIFICACIÓN la hace la Edge Function en el servidor.
 * - Cada token sirve una sola vez: tras un intento fallido se reinicia el widget.
 */
import { CAPTCHA } from '../config.js';

let scriptPromise = null;
function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CAPTCHA.SCRIPT;
      s.async = true;
      s.defer = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile no disponible')));
      s.onerror = () => { scriptPromise = null; reject(new Error('No se pudo cargar la verificación')); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export function createCaptcha(container, { onChange } = {}) {
  let widgetId = null;
  let token = '';
  let mounting = null;
  const set = (t) => { token = t || ''; onChange?.(token); };

  async function mount() {
    if (widgetId !== null) return;
    if (mounting) return mounting;
    container.classList.add('is-loading');
    mounting = loadScript()
      .then((ts) => {
        widgetId = ts.render(container, {
          sitekey: CAPTCHA.SITE_KEY,
          theme: 'dark',
          language: 'es',
          appearance: 'always',
          callback: set,
          'expired-callback': () => set(''),
          'error-callback': () => set(''),
          'timeout-callback': () => set(''),
        });
      })
      .catch((err) => {
        console.warn('[Agenda]', err);
        container.dataset.error = 'No se pudo cargar la verificación anti-spam. Revisa tu conexión y recarga la página.';
      })
      .finally(() => { container.classList.remove('is-loading'); mounting = null; });
    return mounting;
  }

  function reset() {
    set('');
    if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId);
  }

  return { mount, reset, getToken: () => token };
}

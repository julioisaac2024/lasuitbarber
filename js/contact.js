/**
 * Contacto: WhatsApp, Nequi (hoja con número + copiar) y Ubicación.
 * Todo sale de js/config.js; si un dato falta, se avisa sin inventar nada.
 */
import { SITE_CONFIG } from './config.js';
import { showToast } from './toast.js';

const digits = (v) => String(v || '').replace(/\D/g, '');

export function initContact() {
  const ac = new AbortController();
  const { signal } = ac;
  const wa = document.querySelector('[data-contact="whatsapp"]');
  const nequi = document.querySelector('[data-contact="nequi"]');
  const maps = document.querySelector('[data-contact="maps"]');
  const sheet = document.querySelector('[data-sheet]');

  // WhatsApp
  const waNumber = digits(SITE_CONFIG.WHATSAPP_NUMBER);
  if (wa) {
    if (waNumber) {
      wa.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(SITE_CONFIG.BOOKING_MESSAGE)}`;
      wa.target = '_blank';
      wa.rel = 'noopener';
    } else {
      wa.addEventListener('click', (e) => { e.preventDefault(); showToast(SITE_CONFIG.PENDING_MESSAGE); }, { signal });
    }
  }

  // Ubicación
  if (maps) {
    if (SITE_CONFIG.MAPS_URL) {
      maps.href = SITE_CONFIG.MAPS_URL;
      maps.target = '_blank';
      maps.rel = 'noopener';
    } else {
      maps.addEventListener('click', (e) => { e.preventDefault(); showToast(SITE_CONFIG.PENDING_MESSAGE); }, { signal });
    }
  }

  // Logo oficial de Nequi (espacio reservado)
  const slot = document.querySelector('[data-brand-slot="nequi"]');
  if (slot && SITE_CONFIG.NEQUI_LOGO) {
    const img = new Image(28, 28);
    img.src = SITE_CONFIG.NEQUI_LOGO;
    img.alt = '';
    img.decoding = 'async';
    slot.append(img);
    slot.hidden = false;
  }

  // Nequi: hoja con número y botón copiar
  let lastFocus = null;
  const closeSheet = () => {
    if (!sheet || sheet.hidden) return;
    sheet.hidden = true;
    document.documentElement.style.overflow = '';
    lastFocus?.focus({ preventScroll: true });
  };
  if (nequi) {
    nequi.addEventListener('click', (e) => {
      e.preventDefault();
      const number = SITE_CONFIG.NEQUI_NUMBER;
      if (!number || !sheet) { showToast(SITE_CONFIG.PENDING_MESSAGE); return; }
      lastFocus = nequi;
      sheet.querySelector('[data-nequi-number]').textContent = number;
      sheet.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      sheet.querySelector('[data-copy]')?.focus({ preventScroll: true });
    }, { signal });
  }
  if (sheet) {
    sheet.addEventListener('click', async (e) => {
      if (e.target.closest('[data-sheet-close]')) closeSheet();
      if (e.target.closest('[data-copy]')) {
        try {
          await navigator.clipboard.writeText(digits(SITE_CONFIG.NEQUI_NUMBER));
          showToast('Número copiado');
        } catch {
          showToast(SITE_CONFIG.NEQUI_NUMBER);
        }
      }
    }, { signal });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); }, { signal });
  }

  return () => ac.abort();
}

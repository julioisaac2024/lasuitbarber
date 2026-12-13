import { initNavbar } from './navbar.js';
import { initBooking } from './booking.js';
import { initContact } from './contact.js';
import { initReveal } from './reveal.js';
import { initHeroMotion } from './parallax.js';
import { initParticles } from './particles.js';
import { initServices } from './services.js';
import { initAgenda } from './agenda/agenda.js';
import { initLocation } from './location.js';

const teardown = [initNavbar(), initBooking(), initContact(), initReveal(), initHeroMotion(), initParticles(), initServices(), initAgenda(), initLocation()];

const year = document.querySelector('[data-year]');
if (year) year.textContent = String(new Date().getFullYear());

// Limpieza de listeners y observadores al abandonar la página
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) teardown.forEach((fn) => typeof fn === 'function' && fn());
});

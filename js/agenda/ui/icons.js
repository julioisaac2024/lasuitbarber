/**
 * Iconos SVG del agendamiento (trazo, color con currentColor). Los de servicios son los mismos
 * del catálogo aprobado para mantener la coherencia visual.
 */
export const SERVICE_ICONS = {
  scissors: '<svg class="bk-ico icon-scissors" viewBox="0 0 32 32" aria-hidden="true"><g class="blade blade--a"><circle cx="9" cy="24" r="3.6"/><path d="M11.6 21.4L26 5.5"/></g><g class="blade blade--b"><circle cx="23" cy="24" r="3.6"/><path d="M20.4 21.4L6 5.5"/></g></svg>',
  brow: '<svg class="bk-ico icon-brow" viewBox="0 0 32 32" aria-hidden="true"><path class="brow" d="M3.5 17.5C9 9.5 20 8 29 12.5" stroke-width="3.2"/><path d="M6.5 21C12 15.5 20 15 26.5 17" stroke-width="2"/></svg>',
  mask: '<svg class="bk-ico icon-mask" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 14.5c0-6.5 4-10.5 9-10.5s9 4 9 10.5c0 7.5-4 13.5-9 13.5S7 22 7 14.5z"/><path d="M7.4 11c2.5-3.5 5.5-4.6 8.6-4.6s6.1 1.1 8.6 4.6"/><g class="glasses"><rect x="8.6" y="12.6" width="6" height="4.2" rx="1.6"/><rect x="17.4" y="12.6" width="6" height="4.2" rx="1.6"/><path d="M14.6 14.4h2.8"/></g><path d="M11.5 21.6c1.5-1.4 3-1.4 4.5-.4 1.5-1 3-1 4.5.4"/></svg>',
  beard: '<svg class="bk-ico icon-beard" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 14c0-6.5 3.6-10 8-10s8 3.5 8 10"/><path d="M8.6 9.5c2.4-2.2 4.8-3 7.4-3s5 .8 7.4 3"/><path class="beard" d="M8 14.5c0 8 3.5 14 8 14s8-6 8-14c-1.2 2.4-2.6 3.8-4 4.2-1.3-1.1-2.6-1.5-4-1.5s-2.7.4-4 1.5c-1.4-.4-2.8-1.8-4-4.2z"/><path d="M11.8 13h2.4M17.8 13h2.4"/></svg>',
};

const i = (d, vb = '0 0 24 24') => `<svg class="bk-i" viewBox="${vb}" aria-hidden="true">${d}</svg>`;
export const ICON = {
  check: i('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  arrow: i('<path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/>'),
  back: i('<path d="M19 12H6M11 6.5L5.5 12l5.5 5.5"/>'),
  prev: i('<path d="M14.5 6l-6 6 6 6"/>'),
  next: i('<path d="M9.5 6l6 6-6 6"/>'),
  clock: i('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  calendar: i('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  user: i('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-4 4-6 7.5-6s6.3 2 7.5 6"/>'),
  phone: i('<path d="M12 3.2c-4.9 0-8.8 3.9-8.8 8.7 0 1.7.5 3.3 1.4 4.6L3.4 21l4.6-1.2c1.2.7 2.6 1 4 1 4.9 0 8.8-3.9 8.8-8.7S16.9 3.2 12 3.2z"/>'),
  tag: i('<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.4"/>'),
  alert: i('<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.3v.2"/>'),
  info: i('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.7v.2"/>'),
  edit: i('<path d="M4 20l4.2-1 10.3-10.3-3.2-3.2L5 15.8z"/><path d="M13.6 7.2l3.2 3.2"/>'),
};

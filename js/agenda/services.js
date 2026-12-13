/**
 * Catálogo de servicios para el agendamiento.
 * Datos EXACTOS del catálogo aprobado (sección #servicios). `name` coincide con data-service del
 * catálogo para poder preseleccionar el servicio elegido allí. No añadir servicios ni precios.
 */
export const SERVICES = Object.freeze([
  { id: 'solo-corte', name: 'Solo corte', price: 17000, priceLabel: '$17.000', durationMin: 30, durationLabel: '30 minutos', note: 'Adultos y niños.', icon: 'scissors' },
  { id: 'corte-cejas', name: 'Corte y cejas', price: 19000, priceLabel: '$19.000', durationMin: 40, durationLabel: '40 minutos', note: '', icon: 'brow' },
  { id: 'corte-mascarilla', name: 'Corte + mascarilla', price: 20000, priceLabel: '$20.000', durationMin: 45, durationLabel: '45 minutos', note: 'Mascarilla de carbón activo o Golden.', icon: 'mask' },
  { id: 'corte-barba', name: 'Corte y barba', price: 22000, priceLabel: '$22.000', durationMin: 60, durationLabel: '1 hora', note: '', icon: 'beard' },
].map(Object.freeze));

export const getService = (id) => SERVICES.find((s) => s.id === id) || null;
export const getServiceByName = (name) => SERVICES.find((s) => s.name === name) || null;

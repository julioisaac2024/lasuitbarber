/**
 * Imagen de la reserva para compartir por WhatsApp (canvas, 1080 × 1350, vertical 4:5).
 * Contiene SOLO: NOMBRE, SERVICIO, FECHA y HORA, generada con los datos de la reserva.
 * Identidad: fondo negro con textura, amarillo protagonista, texto blanco, logo original de
 * La Suite (se toma el SVG del propio encabezado de la página, sin redibujarlo), Bangers + Oswald.
 */
import { formatDateLong } from '../calendar.js';
import { formatTime } from '../slots.js';

export const CARD_W = 1080;
export const CARD_H = 1350;
const Y = '#FFC917';
const Y_DEEP = '#F0AE00';
const WHITE = '#F6F4EF';
const INK = '#0b0b0b';
const DISPLAY = '"Bangers", "Bangers Fallback", Impact, sans-serif';
const COND = '"Oswald", "Oswald Fallback", "Arial Narrow", sans-serif';

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`No se pudo cargar ${src.slice(0, 60)}`));
  img.src = src;
});
const svgUrl = (markup) => URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));

/** Logo original: clon del SVG del encabezado, sin animaciones ni el texto (se dibuja aparte con Oswald). */
async function logoImage() {
  const src = document.querySelector('.brand-logo');
  if (!src) return null;
  const svg = src.cloneNode(true);
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', '1400');
  svg.setAttribute('height', '504');
  svg.querySelector('.logo-sub')?.remove();
  svg.querySelector('.logo-shine')?.remove();
  svg.querySelector('title')?.remove();
  const url = svgUrl(new XMLSerializer().serializeToString(svg));
  try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
}
/** Pincelada de la identidad (assets/svg/brush-N.svg) teñida de un color. */
async function brushImage(n, color) {
  const text = await (await fetch(`assets/svg/brush-${n}.svg`)).text();
  const url = svgUrl(text.replace(/fill="#000"/g, `fill="${color}"`));
  try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
}

/** Ajusta un texto a un ancho: reduce el tamaño y, si hace falta, lo parte en 2 líneas. Nunca lo corta. */
function fitText(ctx, text, { maxWidth, size, minSize, font, weight = '', maxLines = 2 }) {
  const setFont = (s) => { ctx.font = `${weight} ${s}px ${font}`.trim(); };
  for (let s = size; s >= minSize; s -= 2) {
    setFont(s);
    if (ctx.measureText(text).width <= maxWidth) return { size: s, lines: [text] };
  }
  // dos líneas con el tamaño mínimo que quepa
  const words = text.split(' ');
  for (let s = size; s >= Math.round(minSize * 0.8); s -= 2) {
    setFont(s);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth || !line) line = test;
      else { lines.push(line); line = w; }
    }
    lines.push(line);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { size: s, lines };
  }
  // palabra larguísima sin espacios: escalar hasta que quepa en una línea
  let s = Math.round(minSize * 0.8);
  setFont(s);
  while (s > 20 && ctx.measureText(text).width > maxWidth) { s -= 2; setFont(s); }
  return { size: s, lines: [text] };
}

function tracking(ctx, text, x, y, spacing, align = 'left') {
  const chars = [...text];
  const width = chars.reduce((w, c) => w + ctx.measureText(c).width, 0) + spacing * (chars.length - 1);
  let cx = align === 'center' ? x - width / 2 : x;
  ctx.textAlign = 'left';
  chars.forEach((c) => { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + spacing; });
}

/* Detalles de barbería dibujados con trazos (tijeras y navaja), en amarillo. */
function scissors(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 32, s / 32);
  ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(9, 24, 3.6, 0, Math.PI * 2); ctx.moveTo(11.6, 21.4); ctx.lineTo(26, 5.5);
  ctx.moveTo(26.6, 24); ctx.arc(23, 24, 3.6, 0, Math.PI * 2); ctx.moveTo(20.4, 21.4); ctx.lineTo(6, 5.5); ctx.stroke();
  ctx.restore();
}
function comb(ctx, x, y, w, color) {
  const h = w * 0.34;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.18);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(0, 0, w, h * 0.38, 5); ctx.stroke();        // lomo
  const teeth = 13, step = (w - 8) / teeth;
  for (let i = 0; i <= teeth; i++) {
    const tx = 4 + i * step, long = i < teeth * 0.55;
    ctx.fillRect(tx - 1.5, h * 0.38, 3, long ? h * 0.62 : h * 0.46);        // púas (finas y gruesas)
  }
  ctx.restore();
}
/** Franja diagonal tipo poste de barbería (amarillo / negro, de la identidad). */
function poleStripe(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = INK; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = Y;
  for (let i = -h; i < w + h; i += 36) {
    ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 18, y + h); ctx.lineTo(x + i + 18 + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/**
 * Dibuja la tarjeta y devuelve { blob, canvas }.
 * @param {{ name: string, serviceName: string, date: string, time: string }} data  (date ISO, time 'HH:MM')
 */
export async function renderBookingCard({ name, serviceName, date, time }) {
  await Promise.all([
    document.fonts.load(`80px ${DISPLAY}`), document.fonts.load(`600 40px ${COND}`), document.fonts.load(`700 40px ${COND}`),
  ]).catch(() => {});
  const [logo, brushY, brushY2, texture] = await Promise.all([
    logoImage().catch(() => null),
    brushImage(2, Y).catch(() => null),
    brushImage(3, Y).catch(() => null),
    loadImage('assets/img/bg-grunge.webp').catch(() => null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W; canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');

  /* Fondo: negro + textura urbana suave + luz amarilla + viñeta */
  ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, CARD_W, CARD_H);
  if (texture) {
    ctx.globalAlpha = 0.55;
    for (let ty = 0; ty < CARD_H; ty += texture.height) for (let tx = 0; tx < CARD_W; tx += texture.width) ctx.drawImage(texture, tx, ty);
    ctx.globalAlpha = 1;
  }
  let g = ctx.createRadialGradient(CARD_W * 0.5, 210, 40, CARD_W * 0.5, 210, 720);
  g.addColorStop(0, 'rgba(255,201,23,0.20)'); g.addColorStop(1, 'rgba(255,201,23,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CARD_W, CARD_H);
  g = ctx.createRadialGradient(CARD_W / 2, CARD_H / 2, CARD_H * 0.35, CARD_W / 2, CARD_H / 2, CARD_H * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CARD_W, CARD_H);

  /* Pinceladas de esquina */
  if (brushY2) {
    ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(-60, 120); ctx.rotate(-0.5); ctx.drawImage(brushY2, -40, -40, 420, 70); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.85; ctx.translate(CARD_W + 40, CARD_H - 210); ctx.rotate(-0.5); ctx.drawImage(brushY2, -400, -30, 440, 70); ctx.restore();
  }

  /* Marco amarillo con esquinas recortadas */
  const m = 44, cut = 38;
  ctx.save();
  ctx.strokeStyle = Y; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(m + cut, m); ctx.lineTo(CARD_W - m, m); ctx.lineTo(CARD_W - m, CARD_H - m - cut);
  ctx.lineTo(CARD_W - m - cut, CARD_H - m); ctx.lineTo(m, CARD_H - m); ctx.lineTo(m, m + cut); ctx.closePath();
  ctx.stroke();
  ctx.restore();

  /* Logo original */
  const logoW = 640, logoH = logoW * (252 / 700);
  const logoX = (CARD_W - logoW) / 2, logoY = 92;
  if (logo) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.drawImage(logo, logoX, logoY, logoW, logoH); ctx.restore();
  }
  ctx.fillStyle = '#E6E6E6';
  ctx.font = `600 ${Math.round(30 * logoW / 700)}px ${COND}`;
  ctx.textBaseline = 'alphabetic';
  tracking(ctx, 'BARBER STUDIO', CARD_W / 2, logoY + 244 * (logoW / 700), 12, 'center');

  /* Título sobre pincelada amarilla */
  const titleY = 470;
  if (brushY) { ctx.save(); ctx.translate(CARD_W / 2, titleY); ctx.rotate(-0.035); ctx.drawImage(brushY, -330, -70, 660, 128); ctx.restore(); }
  ctx.save();
  ctx.translate(CARD_W / 2, titleY); ctx.rotate(-0.035);
  ctx.fillStyle = INK; ctx.font = `96px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TU RESERVA', 0, 6);
  ctx.restore();
  scissors(ctx, 112, titleY - 40, 74, Y);
  comb(ctx, CARD_W - 196, titleY - 22, 92, Y);

  /* Los cuatro datos */
  const rows = [
    ['NOMBRE', String(name || '').trim()],
    ['SERVICIO', String(serviceName || '').trim()],
    ['FECHA', formatDateLong(date)],
    ['HORA', formatTime(time)],
  ];
  const left = 132, right = CARD_W - 112, maxW = right - left;
  const fits = rows.map(([, value], i) => fitText(ctx, value.toUpperCase(), { maxWidth: maxW, size: i === 3 ? 104 : 82, minSize: 48, font: DISPLAY }));
  const blockH = fits.map((f) => 42 + f.lines.length * f.size * 0.98);
  const top = 584, bottom = CARD_H - m - 64;
  const rowGap = Math.min(76, Math.max(22, (bottom - top - blockH.reduce((a, b) => a + b, 0)) / (rows.length - 1)));
  let y = top + Math.max(0, (bottom - top - blockH.reduce((a, b) => a + b, 0) - rowGap * (rows.length - 1)) / 2);
  rows.forEach(([label], i) => {
    ctx.fillStyle = Y; ctx.font = `600 30px ${COND}`; ctx.textBaseline = 'top';
    tracking(ctx, label, left, y, 9);
    const fit = fits[i];
    ctx.fillStyle = WHITE; ctx.font = `${fit.size}px ${DISPLAY}`; ctx.textBaseline = 'top';
    ctx.shadowColor = '#000'; ctx.shadowOffsetY = 4; ctx.shadowBlur = 0;
    let ly = y + 42;
    fit.lines.forEach((l) => { ctx.fillText(l, left, ly); ly += fit.size * 0.98; });
    ctx.shadowColor = 'transparent'; ctx.shadowOffsetY = 0;
    // barra amarilla lateral
    ctx.fillStyle = i === 3 ? Y : Y_DEEP;
    ctx.fillRect(left - 34, y + 4, 8, ly - y - 10);
    y = ly + rowGap;
    if (i < rows.length - 1) {
      ctx.strokeStyle = 'rgba(246,244,239,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([10, 9]);
      ctx.beginPath(); ctx.moveTo(left, y - rowGap / 2); ctx.lineTo(right, y - rowGap / 2); ctx.stroke(); ctx.setLineDash([]);
    }
  });

  /* Franja inferior tipo poste (amarillo/negro) */
  poleStripe(ctx, m + 2, CARD_H - m - 30, CARD_W - 2 * m - cut - 4, 28);

  const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.92));
  return { blob, canvas };
}

/** Nombre de archivo legible: reserva-la-suite-2026-12-19-1900.jpg */
export const cardFileName = (date, time) => `reserva-la-suite-${date}-${time.replace(':', '')}.jpg`;

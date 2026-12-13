/**
 * Genera las texturas y máscaras gráficas del estilo urbano (procedurales, sin recursos externos):
 *  - assets/img/bg-grunge.webp   fondo negro tipo papel/hormigón con arañazos
 *  - assets/img/paper.webp       textura de papel blanco para tarjetas y tiras
 *  - assets/svg/brush-*.svg      pinceladas (se usan como mask-image; el color lo pone el CSS)
 *  - assets/svg/torn-*.svg       bordes de papel rasgado (mask-image)
 *
 * Uso: node tools/generate-textures.mjs   (semilla fija: el resultado es reproducible)
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

let seed = 20260112;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + rand() * (b - a);

await mkdir('assets/img', { recursive: true });
await mkdir('assets/svg', { recursive: true });

/* ---------- Ruido de valor multi-octava ---------- */
function valueNoise(W, H, cell) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  const g = Float32Array.from({ length: gw * gh }, rand);
  const out = new Float32Array(W * H);
  const s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < H; y++) {
    const gy = y / cell, y0 = gy | 0, ty = s(gy - y0);
    for (let x = 0; x < W; x++) {
      const gx = x / cell, x0 = gx | 0, tx = s(gx - x0);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      out[y * W + x] = (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
    }
  }
  return out;
}

/* ---------- Fondo grunge ---------- */
{
  const W = 1200, H = 1200;
  const n1 = valueNoise(W, H, 220), n2 = valueNoise(W, H, 60), n3 = valueNoise(W, H, 12);
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const grain = (rand() - 0.5) * 10;
    let v = 9 + n1[i] * 10 + n2[i] * 7 + n3[i] * 5 + grain;
    if (n2[i] > 0.78) v += (n2[i] - 0.78) * 40;      // manchas más claras
    v = Math.max(3, Math.min(48, v));
    px[i * 3] = v; px[i * 3 + 1] = v * 0.98; px[i * 3 + 2] = v * 0.95;
  }
  // arañazos finos
  for (let k = 0; k < 140; k++) {
    let x = rr(0, W), y = rr(0, H);
    const ang = rr(-0.6, 0.6) + (rand() > 0.5 ? 0 : Math.PI / 2), len = rr(20, 160), b = rr(10, 32);
    for (let t = 0; t < len; t++) {
      x += Math.cos(ang) + rr(-0.3, 0.3); y += Math.sin(ang) + rr(-0.3, 0.3);
      const i = ((y | 0) * W + (x | 0)) * 3;
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      px[i] = Math.min(255, px[i] + b); px[i + 1] = Math.min(255, px[i + 1] + b); px[i + 2] = Math.min(255, px[i + 2] + b * 0.95);
    }
  }
  await sharp(px, { raw: { width: W, height: H, channels: 3 } }).blur(0.4).webp({ quality: 62, effort: 6 }).toFile('assets/img/bg-grunge.webp');
}

/* ---------- Papel blanco ---------- */
{
  const W = 512, H = 512;
  const n1 = valueNoise(W, H, 90), n2 = valueNoise(W, H, 8);
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    let v = 236 + n1[i] * 14 + n2[i] * 8 + (rand() - 0.5) * 14;
    if (rand() < 0.0015) v -= rr(40, 90);           // motas
    v = Math.max(150, Math.min(255, v));
    px[i * 3] = v; px[i * 3 + 1] = v; px[i * 3 + 2] = v * 0.985;
  }
  await sharp(px, { raw: { width: W, height: H, channels: 3 } }).blur(0.5).webp({ quality: 70, effort: 6 }).toFile('assets/img/paper.webp');
}

/* ---------- Utilidades SVG ---------- */
const f = (n) => Math.round(n * 10) / 10;
function jagged(x0, y0, x1, y1, step, amp) {
  // borde rasgado entre dos puntos (sin incluir el inicial)
  const pts = [];
  const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  for (let d = step; d < len; d += rr(step * 0.4, step * 1.4)) {
    const t = d / len, o = rr(-amp, amp);
    pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]);
  }
  pts.push([x1, y1]);
  return pts;
}
const toPath = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${body}</svg>\n`;

/* ---------- Pinceladas ---------- */
function brush(w, h, { ragged = 26, holes = 10, tails = 9 } = {}) {
  const top = h * 0.16, bot = h * 0.84;
  const pts = [];
  // borde superior ondulado
  for (let x = ragged; x <= w - ragged; x += rr(14, 34)) pts.push([x, top + Math.sin(x / w * 5) * h * 0.04 + rr(-h * 0.05, h * 0.05)]);
  // extremo derecho: cerdas
  for (let i = 0; i < tails; i++) {
    const y = top + (bot - top) * (i + 0.5) / tails;
    pts.push([w - rr(0, ragged * 1.6), y - h * 0.03], [w - rr(ragged * 0.6, ragged * 2.4), y + h * 0.03]);
  }
  for (let x = w - ragged; x >= ragged; x -= rr(14, 34)) pts.push([x, bot + Math.sin(x / w * 4 + 1) * h * 0.04 + rr(-h * 0.05, h * 0.05)]);
  for (let i = tails - 1; i >= 0; i--) {
    const y = top + (bot - top) * (i + 0.5) / tails;
    pts.push([rr(0, ragged * 1.4), y + h * 0.03], [rr(ragged * 0.8, ragged * 2.6), y - h * 0.03]);
  }
  let d = toPath(pts);
  // vetas secas (huecos finos) para textura de pincel
  for (let i = 0; i < holes; i++) {
    const y = rr(top + h * 0.06, bot - h * 0.06), x0 = rr(w * 0.05, w * 0.7), len = rr(w * 0.08, w * 0.3), th = rr(0.6, 2.2);
    d += `M${f(x0)} ${f(y)}Q${f(x0 + len / 2)} ${f(y - th)} ${f(x0 + len)} ${f(y + rr(-1, 1))}Q${f(x0 + len / 2)} ${f(y + th)} ${f(x0)} ${f(y)}Z`;
  }
  return svg(w, h, `<path fill="#000" fill-rule="evenodd" d="${d}"/>`);
}
await writeFile('assets/svg/brush-1.svg', brush(1000, 220, { holes: 14 }));
await writeFile('assets/svg/brush-2.svg', brush(1000, 160, { ragged: 20, holes: 8, tails: 7 }));
await writeFile('assets/svg/brush-3.svg', brush(600, 200, { ragged: 34, holes: 6, tails: 8 }));

/* Trazo fino (subrayado) */
{
  const w = 600, h = 40, pts = [];
  for (let x = 0; x <= w; x += 20) pts.push([x, h * 0.55 - (x / w) * h * 0.25 - Math.sin(x / w * Math.PI) * 4 - 2.4 * (x / w)]);
  for (let x = w; x >= 0; x -= 20) pts.push([x, h * 0.55 - (x / w) * h * 0.25 - Math.sin(x / w * Math.PI) * 4 + 1 + 5 * Math.sin(x / w * Math.PI)]);
  await writeFile('assets/svg/swoosh.svg', svg(w, h, `<path fill="#000" d="${toPath(pts)}"/>`));
}

/* ---------- Papel rasgado ---------- */
function torn(w, h, { amp = 7, step = 10, sides = 'all' } = {}) {
  const pts = [[0, amp]];
  const T = sides === 'all' || sides.includes('t'), B = sides === 'all' || sides.includes('b');
  const L = sides === 'all' || sides.includes('l'), R = sides === 'all' || sides.includes('r');
  pts.push(...(T ? jagged(0, amp, w, amp, step, amp) : [[w, 0]]));
  pts.push(...(R ? jagged(w, amp, w - amp * 0.6, h - amp, step * 1.6, amp * 0.5) : [[w, h]]));
  pts.push(...(B ? jagged(w - amp * 0.6, h - amp, 0, h - amp, step, amp) : [[0, h]]));
  pts.push(...(L ? jagged(0, h - amp, 0, amp, step * 1.6, amp * 0.5) : [[0, 0]]));
  return svg(w, h, `<path fill="#000" d="${toPath(pts)}"/>`);
}
await writeFile('assets/svg/torn-card.svg', torn(300, 420, { amp: 9, step: 9 }));
await writeFile('assets/svg/torn-strip.svg', torn(900, 220, { amp: 12, step: 14 }));
await writeFile('assets/svg/torn-edge.svg', torn(1200, 60, { amp: 10, step: 12, sides: 't' }));

console.log('Texturas generadas');

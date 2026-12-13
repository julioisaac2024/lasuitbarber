/**
 * Convierte assets/img/bg-grunge.webp en una textura repetible sin costuras.
 *
 * En pantallas de PC la textura (repetida en mosaico) dejaba ver una rejilla de líneas en las
 * uniones. Técnica clásica de "offset + fundido": se mezcla la imagen con una copia desplazada
 * medio tamaño; en los bordes manda la copia desplazada (cuyos bordes son el centro de la original,
 * por tanto continuos) y en el centro la original. La mezcla conserva la varianza para que la zona
 * fundida no quede más lisa que el resto.
 *
 * Uso: node tools/make-seamless.mjs   (idempotente: parte siempre de tools/bg-grunge-source.webp)
 */
import fs from 'node:fs';
import sharp from 'sharp';

const OUT = 'assets/img/bg-grunge.webp';
const SRC = 'tools/bg-grunge-source.webp';
if (!fs.existsSync(SRC)) fs.copyFileSync(OUT, SRC); // primera vez: guarda el original

const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, C = 3;
const mean = [0, 0, 0];
for (let i = 0; i < W * H; i++) for (let c = 0; c < C; c++) mean[c] += data[i * C + c];
for (let c = 0; c < C; c++) mean[c] /= W * H;

const M = Math.round(W * 0.3); // ancho del fundido
const ramp = (d) => { const t = Math.min(1, d / M); return t * t * (3 - 2 * t); };
const out = Buffer.alloc(W * H * C);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const w = ramp(Math.min(x, W - 1 - x)) * ramp(Math.min(y, H - 1 - y));
  const sx = (x + W / 2) % W, sy = (y + H / 2) % H;
  const norm = Math.sqrt(w * w + (1 - w) * (1 - w));
  for (let c = 0; c < C; c++) {
    const a = data[(y * W + x) * C + c] - mean[c], b = data[(sy * W + sx) * C + c] - mean[c];
    out[(y * W + x) * C + c] = Math.max(0, Math.min(255, Math.round(mean[c] + (w * a + (1 - w) * b) / norm)));
  }
}
await sharp(out, { raw: { width: W, height: H, channels: C } }).webp({ quality: 62, effort: 6 }).toFile(OUT);
console.log(`bg-grunge ${W}×${H} sin costuras (fundido ${M}px)`);

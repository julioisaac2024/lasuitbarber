/**
 * Extrae la fotografía del barbero de la referencia urbana como PNG/WebP/AVIF con transparencia.
 *
 * En la referencia el barbero ya está recortado con un contorno amarillo. Se usa ese contorno
 * como barrera: todo lo alcanzable desde el exterior sin cruzar amarillo es fondo; del resto
 * se conserva la región conectada que contiene la cara. Después se erosiona el borde para
 * quitar el contorno original (el brillo amarillo se añade en CSS) y se suaviza el alfa.
 *
 * Uso: node tools/extract-barber.mjs
 * Cuando exista la foto original en alta resolución, sustitúyela en assets/img/barbero-*.
 */
import sharp from 'sharp';

const SRC = 'tools/reference-urban.webp';
const REGION = { left: 560, top: 214, width: 362, height: 384 }; // zona del barbero en la referencia
const FACE = { x: 735 - 560, y: 330 - 214 };                   // punto dentro de la cara
const SCALE = 2;                                               // reescalado final (Lanczos)

const { data, info } = await sharp(SRC).extract(REGION).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;

const isYellow = new Uint8Array(N);
for (let p = 0; p < N; p++) {
  const r = data[p * 3], g = data[p * 3 + 1], b = data[p * 3 + 2];
  // amarillo saturado (contorno, pinceladas) — la piel no cumple (B alto / G bajo)
  if (r > 150 && g > 120 && b < 95 && r - b > 95 && g - b > 70 && Math.abs(r - g) < 90) isYellow[p] = 1;
}

// Engrosar la barrera para cerrar huecos del contorno
const barrier = new Uint8Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!isYellow[y * W + x]) continue;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < W && ny < H) barrier[ny * W + nx] = 1;
  }
}

// El contorno inferior izquierdo de la camisa está discontinuo en la referencia: se cierra con una línea
function drawLine(x0, y0, x1, y1, r) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const cx = Math.round(x0 + (x1 - x0) * i / steps), cy = Math.round(y0 + (y1 - y0) * i / steps);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) barrier[ny * W + nx] = 1;
    }
  }
}
drawLine(138, 222, 42, 328, 2);
drawLine(42, 328, 0, 374, 2);
drawLine(W - 1, 240, W - 1, H - 1, 1); // el hombro toca el borde derecho

function flood(seeds, allowed) {
  const out = new Uint8Array(N);
  const stack = [];
  for (const p of seeds) if (allowed(p) && !out[p]) { out[p] = 1; stack.push(p); }
  while (stack.length) {
    const p = stack.pop();
    const x = p % W, y = (p / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx;
      if (!out[q] && allowed(q)) { out[q] = 1; stack.push(q); }
    }
  }
  return out;
}

// Exterior: desde los bordes superior e izquierdo (el borde inferior/derecho cortan la camisa)
const seeds = [];
for (let x = 0; x < W; x++) seeds.push(x);
for (let y = 0; y < 300; y++) seeds.push(y * W); // por debajo, el borde toca la camisa
const outside = flood(seeds, (p) => !barrier[p]);

if (process.env.DEBUG_MASK) await sharp(Buffer.from(outside.map((v, i) => (v ? 255 : barrier[i] ? 110 : 0))), { raw: { width: W, height: H, channels: 1 } }).png().toFile(process.env.DEBUG_MASK);

// Persona: región conectada a la cara que no es exterior ni barrera
const person = flood([FACE.y * W + FACE.x], (p) => !outside[p] && !barrier[p]);

// Quitar restos de la pincelada amarilla/naranja abajo a la izquierda
for (let y = 270; y < H; y++) for (let x = 0; x < 122; x++) {
  const p = y * W + x, r = data[p * 3], g = data[p * 3 + 1], b = data[p * 3 + 2];
  if (r > 90 && r - b > 55 && g > 50) person[p] = 0;
}

// Erosión de 1 px para eliminar el fleco amarillo
const alpha = new Uint8Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const p = y * W + x;
  if (!person[p]) continue;
  let keep = true;
  for (let dy = -1; dy <= 1 && keep; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    if (!person[ny * W + nx]) { keep = false; break; }
  }
  alpha[p] = keep ? 255 : 0;
}

const rgba = Buffer.alloc(N * 4);
for (let p = 0; p < N; p++) {
  rgba[p * 4] = data[p * 3]; rgba[p * 4 + 1] = data[p * 3 + 1]; rgba[p * 4 + 2] = data[p * 3 + 2];
  rgba[p * 4 + 3] = alpha[p];
}

// Suavizar sólo el canal alfa (antialias del recorte)
const softAlpha = await sharp(Buffer.from(alpha), { raw: { width: W, height: H, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
for (let p = 0; p < N; p++) rgba[p * 4 + 3] = Math.min(alpha[p] ? 255 : 0, softAlpha[p] * 1.15) | 0;

const base = sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
  .resize({ width: W * SCALE, kernel: 'lanczos3' })
  .sharpen({ sigma: 0.8, m1: 0.5, m2: 1.2 });

const master = await base.png().toBuffer();
await sharp(master).toFile('tools/barbero-master.png');
for (const w of [360, 540, 724]) {
  const img = sharp(master).resize({ width: w, kernel: 'lanczos3' });
  await img.clone().avif({ quality: 60, effort: 6 }).toFile(`assets/img/barbero-${w}.avif`);
  await img.clone().webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(`assets/img/barbero-${w}.webp`);
}
const meta = await sharp(master).metadata();
console.log(`barbero ${meta.width}x${meta.height}; persona ${person.reduce((a, b) => a + b, 0)} px`);

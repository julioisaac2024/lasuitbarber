/**
 * Integra la FOTOGRAFÍA ORIGINAL del barbero (tools/barbero-original.png) en el HERO.
 *
 * Solo procesado fotográfico clásico: no hay IA generativa ni retoque de rasgos.
 *  1. Detecta el marco oscuro de la captura y trabaja dentro de la foto.
 *  2. Modela el fondo de estudio (degradado azul→magenta→naranja) con un polinomio 2D por canal,
 *     ajustado de forma iterativa sobre los píxeles que pertenecen al fondo.
 *  3. Alfa = cuánto se aparta cada píxel de ese fondo (rampa suave → bordes del pelo naturales),
 *     restringido a la región conectada con la persona y sin agujeros.
 *  4. Descontaminación del borde: F = (I − (1−α)·B) / α elimina el halo violeta del fondo.
 *  5. Etalonaje: neutraliza el reflejo azul/magenta del estudio en piel y ropa, temperatura algo
 *     más cálida, curva de contraste con negros profundos y luces contenidas.
 *  6. Luz ambiental amarilla muy sutil en el borde de la silueta (luz envolvente) + sombra de
 *     contacto interior para dar volumen. El contorno luminoso externo lo sigue poniendo el CSS.
 *  7. Encuadre equivalente al recorte anterior (misma posición de cabeza; lienzo 724×768).
 *
 * Uso: node tools/process-barber.mjs        (DEBUG=1 guarda máscaras en tools/debug-*.png)
 */
import sharp from 'sharp';

const SRC = 'tools/barbero-original.png';
const OUT_W = 724, OUT_H = 768;
// Encuadre en coordenadas de la foto original (puede salirse: se rellena con transparencia)
const CROP = { left: 100, top: -4, width: 348, height: 369 };

const { data: src, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = info.width, SH = info.height;

// ---------- 1. marco ----------
const isFrame = (x, y) => {
  const p = (y * SW + x) * 3, r = src[p], g = src[p + 1], b = src[p + 2];
  return Math.max(r, g, b) < 36 && Math.max(r, g, b) - Math.min(r, g, b) < 4;
};
const rowFrame = (y) => { let n = 0; for (let x = 0; x < SW; x++) n += isFrame(x, y); return n / SW > 0.9; };
const colFrame = (x) => { let n = 0; for (let y = 0; y < SH; y++) n += isFrame(x, y); return n / SH > 0.9; };
let top = 0; while (rowFrame(top)) top++;
let bottom = SH - 1; while (rowFrame(bottom)) bottom--;
let left = 0; while (colFrame(left)) left++;
let right = SW - 1; while (colFrame(right)) right--;
// margen de seguridad (el marco tiene antialias)
top += 2; left += 2; right -= 2; bottom -= 2;
const W = right - left + 1, H = bottom - top + 1, N = W * H;
const I = new Float32Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const s = ((y + top) * SW + x + left) * 3, d = (y * W + x) * 3;
  I[d] = src[s]; I[d + 1] = src[s + 1]; I[d + 2] = src[s + 2];
}
console.log(`foto dentro del marco: x ${left}–${right}, y ${top}–${bottom} (${W}×${H})`);

// ---------- 2. modelo de fondo ----------
const DEG = 4;
const terms = [];
for (let i = 0; i <= DEG; i++) for (let j = 0; j <= DEG - i; j++) terms.push([i, j]);
const T = terms.length;
const basis = (x, y, out) => {
  const u = x / W * 2 - 1, v = y / H * 2 - 1;
  for (let k = 0; k < T; k++) out[k] = u ** terms[k][0] * v ** terms[k][1];
};
function solve(A, b) { // eliminación gaussiana con pivote
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let m = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
    [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c]; if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
  return x;
}
function fit(mask) {
  const coef = [];
  const phi = new Float64Array(T);
  for (let ch = 0; ch < 3; ch++) {
    const A = Array.from({ length: T }, () => new Array(T).fill(0)), b = new Array(T).fill(0);
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const p = y * W + x; if (!mask[p]) continue;
      basis(x, y, phi);
      for (let i = 0; i < T; i++) { b[i] += phi[i] * I[p * 3 + ch]; for (let j = 0; j < T; j++) A[i][j] += phi[i] * phi[j]; }
    }
    for (let i = 0; i < T; i++) A[i][i] += 1e-3;
    coef.push(solve(A, b));
  }
  const B = new Float32Array(N * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    basis(x, y, phi);
    for (let ch = 0; ch < 3; ch++) { let s = 0; for (let k = 0; k < T; k++) s += coef[ch][k] * phi[k]; B[(y * W + x) * 3 + ch] = s; }
  }
  return B;
}
const dist = (B) => {
  const D = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    const dr = I[p * 3] - B[p * 3], dg = I[p * 3 + 1] - B[p * 3 + 1], db = I[p * 3 + 2] - B[p * 3 + 2];
    D[p] = Math.sqrt(dr * dr + dg * dg + db * db);
  }
  return D;
};

// semilla: franjas laterales (la persona no las toca) y una franja superior fina
let bgMask = new Uint8Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 70 || x > W - 70 || y < 5) bgMask[y * W + x] = 1;
let B, D;
for (let it = 0; it < 4; it++) {
  B = fit(bgMask); D = dist(B);
  bgMask = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (D[p] < 22) bgMask[p] = 1;
}

// ---------- 3. alfa ----------
const T0 = 16, T1 = 58;            // rampa: < T0 fondo puro, > T1 persona opaca
const core = new Uint8Array(N);    // persona segura
for (let p = 0; p < N; p++) core[p] = D[p] > T1 * 0.75 ? 1 : 0;

function flood(seeds, allowed) {
  const out = new Uint8Array(N), st = [];
  for (const p of seeds) if (allowed(p) && !out[p]) { out[p] = 1; st.push(p); }
  while (st.length) {
    const p = st.pop(), x = p % W, y = (p / W) | 0;
    if (x > 0 && !out[p - 1] && allowed(p - 1)) { out[p - 1] = 1; st.push(p - 1); }
    if (x < W - 1 && !out[p + 1] && allowed(p + 1)) { out[p + 1] = 1; st.push(p + 1); }
    if (y > 0 && !out[p - W] && allowed(p - W)) { out[p - W] = 1; st.push(p - W); }
    if (y < H - 1 && !out[p + W] && allowed(p + W)) { out[p + W] = 1; st.push(p + W); }
  }
  return out;
}
// la persona: región segura conectada con un punto del pecho
const person = flood([Math.round(H * 0.7) * W + Math.round(W * 0.5)], (p) => core[p]);
// exterior: todo lo que se alcanza desde el borde (sin el borde inferior, que corta la camisa) sin pisar la persona
const seeds = [];
for (let x = 0; x < W; x++) seeds.push(x);
for (let y = 0; y < H; y++) seeds.push(y * W, y * W + W - 1);
const outside = flood(seeds, (p) => !person[p]);
// alfa suave sólo en una banda de 4 px alrededor del borde; dentro, opaco (rellena agujeros)
const nearPerson = new Uint8Array(N);
{
  const R = 4;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!person[y * W + x]) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && dx * dx + dy * dy <= R * R) nearPerson[ny * W + nx] = 1;
    }
  }
}
const A = new Float32Array(N);
for (let p = 0; p < N; p++) {
  if (!outside[p]) { A[p] = 1; continue; }
  if (!nearPerson[p]) { A[p] = 0; continue; }
  A[p] = Math.min(1, Math.max(0, (D[p] - T0) / (T1 - T0)));
}
// suavizado leve del alfa (antialias), sin ensanchar
{
  const tmp = Float32Array.from(A);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    if (A[p] === 0 || A[p] === 1 && tmp[p - 1] === 1 && tmp[p + 1] === 1 && tmp[p - W] === 1 && tmp[p + W] === 1) continue;
    A[p] = Math.min(A[p], (tmp[p] * 4 + tmp[p - 1] + tmp[p + 1] + tmp[p - W] + tmp[p + W]) / 8);
  }
}

// ---------- 4. descontaminación ----------
const F = new Float32Array(N * 3);
for (let p = 0; p < N; p++) {
  const a = A[p];
  for (let ch = 0; ch < 3; ch++) {
    const i = I[p * 3 + ch];
    F[p * 3 + ch] = a > 0.02 && a < 0.98 ? Math.min(255, Math.max(0, (i - (1 - a) * B[p * 3 + ch]) / a)) : i;
  }
}
// en el borde, además, se quita la dominante violeta residual mirando 3 px hacia dentro
const edgeDist = new Float32Array(N).fill(99); // distancia aproximada al exterior (chamfer)
for (let p = 0; p < N; p++) if (A[p] < 0.5) edgeDist[p] = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const p = y * W + x; let d = edgeDist[p];
  if (x > 0) d = Math.min(d, edgeDist[p - 1] + 1); if (y > 0) d = Math.min(d, edgeDist[p - W] + 1);
  if (x > 0 && y > 0) d = Math.min(d, edgeDist[p - W - 1] + 1.414); if (x < W - 1 && y > 0) d = Math.min(d, edgeDist[p - W + 1] + 1.414);
  edgeDist[p] = d;
}
for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
  const p = y * W + x; let d = edgeDist[p];
  if (x < W - 1) d = Math.min(d, edgeDist[p + 1] + 1); if (y < H - 1) d = Math.min(d, edgeDist[p + W] + 1);
  if (x < W - 1 && y < H - 1) d = Math.min(d, edgeDist[p + W + 1] + 1.414); if (x > 0 && y < H - 1) d = Math.min(d, edgeDist[p + W - 1] + 1.414);
  edgeDist[p] = d;
}

// borde: el color se toma del interior inmediato (sin fondo mezclado). Sobre fondos oscuros
// (camisa ↔ azul marino) la fórmula anterior es inestable y deja un halo gris.
{
  const known = new Uint8Array(N);
  for (let p = 0; p < N; p++) known[p] = A[p] >= 0.98 && edgeDist[p] >= 2 ? 1 : 0;
  for (let it = 0; it < 8; it++) {
    const add = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const p = y * W + x; if (known[p] || A[p] <= 0) continue;
      let n = 0, r = 0, g = 0, b = 0;
      for (const q of [p - 1, p + 1, p - W, p + W, p - W - 1, p - W + 1, p + W - 1, p + W + 1]) if (known[q]) { n++; r += F[q * 3]; g += F[q * 3 + 1]; b += F[q * 3 + 2]; }
      if (n) add.push([p, r / n, g / n, b / n]);
    }
    for (const [p, r, g, b] of add) {
      // mezcla: conserva algo del detalle propio (pelo) pero sin el tinte del fondo
      const k = A[p] < 0.7 ? 1 : 0.75; // con alfa bajo, la estimación propia es inestable
      F[p * 3] = r * k + Math.min(F[p * 3], r + 10) * (1 - k);
      F[p * 3 + 1] = g * k + Math.min(F[p * 3 + 1], g + 10) * (1 - k);
      F[p * 3 + 2] = b * k + Math.min(F[p * 3 + 2], b + 10) * (1 - k);
      known[p] = 1;
    }
  }
}
// motas de compresión JPEG en el borde (luz de recorte azul sobre la camisa): se limita cada
// píxel del borde a la mediana local del interior + margen, y se neutraliza su color
{
  const lumF = (p) => 0.299 * F[p * 3] + 0.587 * F[p * 3 + 1] + 0.114 * F[p * 3 + 2];
  const fix = [];
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
    const p = y * W + x; if (A[p] <= 0 || edgeDist[p] > 6) continue;
    const vals = [];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const q = p + dy * W + dx; if (A[q] >= 0.98) vals.push(lumF(q));
    }
    if (vals.length < 8) continue;
    vals.sort((a, b) => a - b);
    const med = vals[vals.length >> 1], l = lumF(p);
    if (l > med + 14) fix.push([p, (med + 14) / l, l]);
  }
  for (const [p, f, l] of fix) {
    for (let ch = 0; ch < 3; ch++) F[p * 3 + ch] = (F[p * 3 + ch] * f) * 0.5 + l * f * 0.5;
  }
}
// alfa algo más ceñido (sin fleco exterior)
for (let p = 0; p < N; p++) if (A[p] > 0 && A[p] < 1) A[p] = A[p] ** 1.6;

// ---------- 5. etalonaje ----------
const rgb2hsl = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const hsl2rgb = (h, s, l) => {
  if (!s) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const t = (t) => { t = (t + 360) % 360 / 360; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 0.5) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
  return [t(h + 120), t(h), t(h - 120)];
};
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
// curva de contraste suave: negros profundos (punto negro 0.035), luces contenidas (hombro a 0.94)
const curve = (v) => {
  v = Math.max(0, (v - 0.035) / (0.96 - 0.035));
  const s = v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v);      // S
  return Math.min(0.94, (v * 0.55 + s * 0.45)) ;
};
const G = new Float32Array(N * 3);
for (let p = 0; p < N; p++) {
  let r = F[p * 3] / 255, g = F[p * 3 + 1] / 255, b = F[p * 3 + 2] / 255;
  let [h, s, l] = rgb2hsl(r, g, b);
  // reflejo del estudio: tonos azul/violeta/magenta (195°–345°) → casi neutros
  const spill = smooth(160, 190, h) * (1 - smooth(325, 350, h));
  // cerca de la silueta, la luz de recorte azul/magenta del estudio se apaga (pasaría a gris);
  // el borde luminoso lo aporta la luz ámbar del paso 6 y el contorno del CSS.
  const rim = spill * Math.exp(-edgeDist[p] / 7);
  s *= 1 - 0.82 * spill - 0.18 * rim;
  l *= 1 - 0.5 * rim * smooth(0.08, 0.25, l);
  // piel: algo menos saturada y un punto más cálida (corrige el rosa del flash magenta)
  const skin = h < 50 || h > 345 ? 1 : 0;
  if (skin) { s *= 0.86; if (h > 345) h = h - 360; h = h + (22 - h) * 0.25; }
  [r, g, b] = hsl2rgb((h + 360) % 360, s, l);
  // temperatura: ligeramente cálida
  r *= 1.03; b *= 0.95;
  // contraste
  r = curve(r); g = curve(g); b = curve(b);
  // tinte de sombras neutro-cálido muy leve (negros “de cine”, sin azul)
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sh = 1 - smooth(0.0, 0.35, lum);
  r += 0.006 * sh; g += 0.004 * sh; b -= 0.004 * sh;
  G[p * 3] = r; G[p * 3 + 1] = g; G[p * 3 + 2] = b;
}

// ---------- 6. luz ambiental amarilla + sombra de volumen ----------
const YEL = [1.0, 0.788, 0.09]; // #FFC917
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const p = y * W + x; if (A[p] <= 0) continue;
  const e = edgeDist[p];
  const lum = 0.2126 * G[p * 3] + 0.7152 * G[p * 3 + 1] + 0.0722 * G[p * 3 + 2];
  // luz envolvente: 0–5 px del borde, más fuerte arriba (cabeza/hombros), muy sutil
  const wrap = Math.exp(-e / 2.2) * 0.16 * (0.55 + 0.45 * (1 - y / H));
  // sombra interior suave para separar volumen (más abajo, el cuerpo cae a negro con el CSS)
  const shade = 1 - 0.18 * smooth(0.55, 1.0, y / H);
  for (let ch = 0; ch < 3; ch++) {
    let v = G[p * 3 + ch] * shade;
    v = v + (YEL[ch] * (0.35 + lum) - v) * wrap * (ch === 2 ? 0.4 : 1); // “screen” suave hacia amarillo
    G[p * 3 + ch] = Math.min(1, Math.max(0, v));
  }
}

// ---------- 7. salida ----------
const rgba = Buffer.alloc(N * 4);
for (let p = 0; p < N; p++) {
  rgba[p * 4] = Math.round(G[p * 3] * 255); rgba[p * 4 + 1] = Math.round(G[p * 3 + 1] * 255);
  rgba[p * 4 + 2] = Math.round(G[p * 3 + 2] * 255); rgba[p * 4 + 3] = Math.round(A[p] * 255);
}
if (process.env.DEBUG) {
  await sharp(Buffer.from(D.map((v) => Math.min(255, v * 3))), { raw: { width: W, height: H, channels: 1 } }).png().toFile('tools/debug-dist.png');
  await sharp(Buffer.from(A.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } }).png().toFile('tools/debug-alpha.png');
}

// encuadre: CROP está en coordenadas de la foto original → pasar a coordenadas internas
const cx = CROP.left - left, cy = CROP.top - top;
// (sharp aplica extract antes que extend dentro de una misma cadena → dos pasos)
const padded = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
  .extend({ top: 40, bottom: 40, left: 40, right: 40, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png().toBuffer();
const cut = await sharp(padded)
  .extract({ left: cx + 40, top: cy + 40, width: CROP.width, height: CROP.height })
  .png().toBuffer();
const master = await sharp(cut)
  .resize({ width: OUT_W, height: OUT_H, fit: 'fill', kernel: 'lanczos3' })
  .sharpen({ sigma: 0.7, m1: 0.4, m2: 1.0 })
  .png().toBuffer();
await sharp(master).toFile('tools/barbero-master.png');
for (const w of [360, 540, 724]) {
  const img = sharp(master).resize({ width: w, kernel: 'lanczos3' });
  await img.clone().avif({ quality: 62, effort: 6 }).toFile(`assets/img/barbero-${w}.avif`);
  await img.clone().webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(`assets/img/barbero-${w}.webp`);
}
console.log(`master ${OUT_W}×${OUT_H} desde recorte ${CROP.width}×${CROP.height} (×${(OUT_W / CROP.width).toFixed(2)})`);

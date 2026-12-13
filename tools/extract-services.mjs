/**
 * Recorta las fotografías de cada servicio de la referencia proporcionada
 * (tools/reference-services.webp), tapa el icono de reloj impreso en la esquina
 * y exporta AVIF/WebP a 2 tamaños. Uso: node tools/extract-services.mjs
 */
import sharp from 'sharp';

const SRC = 'tools/reference-services.webp';
const W = 214, H = 268;
const CROPS = [
  ['corte', 28, 582],
  ['cejas', 486, 582],
  ['mascarilla', 28, 892],
  ['barba', 486, 892],
];
// Parche oscuro difuminado sobre el reloj de la esquina inferior derecha
const patch = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><filter id="b"><feGaussianBlur stdDeviation="7"/></filter></defs>
  <ellipse cx="${W - 12}" cy="${H - 30}" rx="44" ry="40" fill="#120f0c" filter="url(#b)"/>
  <ellipse cx="${W - 12}" cy="${H - 30}" rx="30" ry="28" fill="#120f0c" filter="url(#b)"/>
</svg>`);

for (const [name, left, top] of CROPS) {
  const base = await sharp(SRC).extract({ left, top, width: W, height: H })
    .composite([{ input: patch }]).png().toBuffer();
  for (const scale of [1.5, 2]) {
    const w = Math.round(W * scale);
    const img = sharp(base).resize(w, null, { kernel: 'lanczos3' }).sharpen({ sigma: 0.7 });
    await img.clone().avif({ quality: 52, effort: 6 }).toFile(`assets/img/svc-${name}-${w}.avif`);
    await img.clone().webp({ quality: 78 }).toFile(`assets/img/svc-${name}-${w}.webp`);
  }
  console.log('ok', name);
}

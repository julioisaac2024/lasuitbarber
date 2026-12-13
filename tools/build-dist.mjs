// Prepara la carpeta dist/ que se publica en Cloudflare Pages.
// Solo copia lo que la web necesita: la documentación interna, las herramientas,
// las imágenes de referencia y las migraciones NO se publican.
//   Comando de compilación en Cloudflare Pages: node tools/build-dist.mjs
//   Carpeta de salida:                          dist
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';

const OUT = 'dist';
const INCLUDE = ['index.html', 'privacidad.html', 'css', 'js', 'assets', 'admin', '_headers'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const item of INCLUDE) {
  if (!existsSync(item)) throw new Error(`Falta ${item}`);
  cpSync(item, `${OUT}/${item}`, { recursive: true });
}
console.log(`dist/ listo: ${INCLUDE.join(', ')}`);

// Prepara la carpeta dist/ que se publica en Cloudflare Pages.
// Solo copia lo que la web necesita: la documentación interna, las herramientas,
// las imágenes de referencia y las migraciones NO se publican.
//   Comando de compilación en Cloudflare Pages: node tools/build-dist.mjs
//   Carpeta de salida:                          dist
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';

const OUT = 'dist';
const INCLUDE = ['index.html', 'privacidad.html', 'css', 'js', 'assets', 'admin', '_headers'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const item of INCLUDE) {
  if (!existsSync(item)) throw new Error(`Falta ${item}`);
  cpSync(item, `${OUT}/${item}`, { recursive: true });
}
// Solo en la copia publicada (los archivos originales no se tocan):
// 1) CSS sin comentarios, sangrías ni líneas vacías. No cambia ninguna regla.
for (const file of ['css/styles.css', 'admin/admin.css']) {
  const css = readFileSync(`${OUT}/${file}`, 'utf8');
  writeFileSync(`${OUT}/${file}`, css.replace(/\/\*[\s\S]*?\*\//g, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join('\n'));
}
// 2) El navegador pide todos los módulos a la vez en lugar de descubrirlos uno tras otro.
const modules = new Set();
const walk = (file) => {
  if (modules.has(file)) return;
  modules.add(file);
  for (const [, spec] of readFileSync(`${OUT}/${file}`, 'utf8').matchAll(/^import\s[^'"]*['"](\.[^'"]+)['"]/gm)) {
    walk(posix.join(posix.dirname(file), spec));
  }
};
walk('js/main.js');
const preload = [...modules].map((m) => `  <link rel="modulepreload" href="${m}">`).join('\n');
const page = readFileSync(`${OUT}/index.html`, 'utf8');
writeFileSync(`${OUT}/index.html`, page.replace('</head>', () => `${preload}\n</head>`));
console.log(`dist/ listo: ${INCLUDE.join(', ')} (${modules.size} módulos precargados)`);

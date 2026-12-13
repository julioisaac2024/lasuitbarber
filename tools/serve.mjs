// Servidor estático mínimo (sin dependencias) con compresión y caché, para desarrollo y pruebas.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import zlib from 'node:zlib';

const ROOT = resolve(process.argv[2] || '.');
const PORT = Number(process.env.PORT) || 4321;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.avif': 'image/avif', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json',
};
// En desarrollo sin caché; con PROD=1 caché larga para assets (como en producción).
const PROD = process.env.PROD === '1';
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.svg', '.json']);

http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT) || /[\\/](tools|node_modules)[\\/]/.test(file.slice(ROOT.length))) throw new Error('forbidden');
    await stat(file);
    const ext = extname(file);
    let body = await readFile(file);
    const headers = {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Cache-Control': !PROD ? 'no-store' : ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    };
    if (COMPRESSIBLE.has(ext) && /\bbr\b/.test(req.headers['accept-encoding'] || '')) {
      body = zlib.brotliCompressSync(body); headers['Content-Encoding'] = 'br'; headers.Vary = 'Accept-Encoding';
    } else if (COMPRESSIBLE.has(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) {
      body = zlib.gzipSync(body); headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding';
    }
    res.writeHead(200, headers).end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
}).listen(PORT, () => console.log(`La Suite → http://localhost:${PORT}`));

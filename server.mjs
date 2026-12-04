// The development server: src/ as static files, for this machine only (it listens on 127.0.0.1).
import http from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('./src/', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
// Only this origin may frame the pages or read the files: the game frames its own manual, nothing else needs to.
const headers = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "frame-ancestors 'self'", 'X-Frame-Options': 'SAMEORIGIN', 'Cross-Origin-Resource-Policy': 'same-origin',
};
// A page on another site can reach 127.0.0.1 under a name of its own (DNS rebinding); its requests carry that name.
const LOCAL_HOST = /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/;
const deny = res => { res.writeHead(403); res.end(); };
const server = http.createServer(async (req, res) => {
  try {
    if (!LOCAL_HOST.test(req.headers.host || '')) return deny(res);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    const relative = path.relative(root, target);
    // ":" would name an NTFS alternate data stream (index.html::$DATA)
    if (relative.startsWith('..') || path.isAbsolute(relative) || pathname.includes(':')) return deny(res);
    // the file itself must be inside src/, not only its name: a link (symlink, junction) in src/ can point anywhere
    const real = await realpath(target);
    if (!real.startsWith(root + path.sep)) return deny(res);
    const data = await readFile(real);
    res.writeHead(200, { ...headers, 'Content-Type': types[path.extname(real).toLowerCase()] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404); res.end('Not found'); }
});
const port = Number(process.env.PORT || 4173);
server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${server.address().port}`));

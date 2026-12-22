// Local preview of the built site:  npm run serve  ->  http://localhost:4321
// Serves dist/ (run `npm run build` first) with compression, like the real host.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url)), PORT = +process.env.PORT || 4321, zip = promisify(gzip);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
createServer(async (req, res) => {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; } if (path.endsWith('/')) path += 'index.html';
  let status = 200, body, file = join(DIST, normalize(path));
  if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
  try { body = await readFile(file); } catch { status = 404; file = join(DIST, '404.html'); body = await readFile(file).catch(() => 'Not found: run npm run build first'); }
  const ext = extname(file), head = { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex, nofollow' };
  if (ext === '.mp4') { // Safari only plays video from a server that answers range requests
    head['Accept-Ranges'] = 'bytes';
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const n = body.length, from = m[1] ? +m[1] : Math.max(0, n - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
      if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${n}` }).end(); return; }
      status = 206; head['Content-Range'] = `bytes ${from}-${to}/${n}`; body = body.subarray(from, to + 1);
    }
    head['Content-Length'] = body.length;
  }
  if (/html|css|js/.test(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) { body = await zip(body); head['Content-Encoding'] = 'gzip'; }
  res.writeHead(status, head).end(req.method === 'HEAD' ? undefined : body);
}).listen(PORT, '127.0.0.1', () => console.log(`Merchantora preview: http://localhost:${PORT}`));

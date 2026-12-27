// One local origin for the four Pages repos, laid out as samarthrana.github.io serves them.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HUB = resolve(fileURLToPath(new URL('..', import.meta.url)));

const SIBLINGS = ['idh-prd', 'parivartan-dashboard-', 'health-app-flows'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/** Disk path for a raw (still percent-encoded) URL path, or null if it is not allowed. */
export function fileFor(urlPath) {
  let path;
  try {
    path = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  } catch {
    return null;
  }
  // Refuse traversal, backslashes, drive letters and dot folders (.git).
  const parts = path.split('/').filter(Boolean);
  if (/[\\:\0]/.test(path) || parts.some((part) => part.startsWith('.'))) return null;
  const root = SIBLINGS.includes(parts[0]) ? join(HUB, '..', parts.shift()) : HUB;
  return join(root, ...parts, path.endsWith('/') ? 'index.html' : '');
}

function handle(req, res) {
  let file = fileFor(req.url);
  const stat = file && statSync(file, { throwIfNoEntry: false });
  if (stat?.isDirectory()) {
    // As GitHub Pages does, so relative links inside the folder resolve.
    const [path, query] = req.url.split('?');
    res.writeHead(301, { location: `/${path.replace(/^\/+/, '')}/${query ? `?${query}` : ''}` }).end();
    return;
  }
  if (!stat?.isFile()) file = null;
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'content-length': stat.size,
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(res);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const flag = process.argv.indexOf('--port');
  const port = flag > -1 ? Number(process.argv[flag + 1]) : 4321;
  createServer(handle).listen(port, '127.0.0.1', () => console.log(`Serving http://localhost:${port}`));
}

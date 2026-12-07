import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol.ts';
import { renderHtml } from '../shared/seo.ts';
import { RoomManager } from './rooms.ts';

const PORT = Number(process.env.PORT) || 3001;
/** Optional fixed public address, e.g. https://tilerush.example.com. Otherwise taken from each request. */
const SITE_URL = process.env.SITE_URL?.replace(/\/+$/, '');
const DIST = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const STARTED = new Date().toISOString().slice(0, 10);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
};

/** The public origin, as the visitor sees it (Render sits behind a proxy that sets x-forwarded-*). */
function siteUrlOf(req: IncomingMessage): string {
  if (SITE_URL) return SITE_URL;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(',')[0].trim();
  const proto = first(req.headers['x-forwarded-proto']) || 'http';
  const host = first(req.headers['x-forwarded-host']) || req.headers.host || `localhost:${PORT}`;
  // Only a plain host[:port] may end up in the page.
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `${proto === 'https' ? 'https' : 'http'}://${host}` : `http://localhost:${PORT}`;
}

let indexTemplate: string | null = null;
const loadIndex = async () => (indexTemplate ??= await readFile(join(DIST, 'index.html'), 'utf8'));

function send(res: ServerResponse, status: number, type: string, body: string | Buffer, cache: string) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  res.end(body);
}

// Serves the built client (after `npm run build`). In dev, Vite serves the client instead.
const http = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://local');
  const path = decodeURIComponent(url.pathname);
  const site = siteUrlOf(req);

  // Cheap liveness probe: used by Render's health check and the keep-awake cron job (cron-job.org).
  if (path === '/healthz') {
    const body = JSON.stringify({ ok: true, uptime: Math.round(process.uptime()) });
    send(res, 200, 'application/json; charset=utf-8', body, 'no-store');
    return;
  }
  if (path === '/robots.txt') {
    send(res, 200, MIME['.txt'], `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`, 'public, max-age=86400');
    return;
  }
  if (path === '/sitemap.xml') {
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url><loc>${site}/</loc><lastmod>${STARTED}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n` +
      `</urlset>\n`;
    send(res, 200, MIME['.xml'], xml, 'public, max-age=86400');
    return;
  }

  try {
    const file = normalize(join(DIST, path));
    if (file !== DIST && !file.startsWith(DIST + sep)) {
      res.writeHead(403).end();
      return;
    }
    const info = await stat(file).catch(() => null);
    if (info?.isFile() && !file.endsWith('index.html')) {
      // Hashed build files never change; other public files (icons, preview image) may.
      const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=86400';
      send(res, 200, MIME[extname(file)] ?? 'application/octet-stream', await readFile(file), cache);
      return;
    }
    // Any other path is the app. Fill in the real address, and the invite title for ?room= links.
    const html = renderHtml(await loadIndex(), { siteUrl: site, room: url.searchParams.get('room') });
    send(res, 200, MIME['.html'], html, 'no-cache');
  } catch {
    send(
      res,
      404,
      MIME['.txt'],
      'Chưa có bản build của client. Chạy "npm run build", hoặc dùng "npm run dev" rồi mở http://localhost:5173',
      'no-store',
    );
  }
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(http);
const rooms = new RoomManager(io);
io.on('connection', (socket) => rooms.attach(socket));

http.listen(PORT, () => {
  console.log(`Tile Rush server: http://localhost:${PORT}`);
});

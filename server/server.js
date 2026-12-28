import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream';
import { Storage } from './storage.js';
import { GameStore } from './game-store.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 2027);
const MOUNTS = [
  ['/shared/', path.join(root, 'shared')],
  ['/media/', process.env.MEDIA_DIR ?? path.join(root, 'media')],
  ['/lyder/', process.env.SOUND_DIR ?? path.join(root, 'lyder')],
  ['/', path.join(root, 'web')],
];
const PAGES = { '/': '/index.html', '/vert': '/vert.html' };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.aac': 'audio/aac',
};
const SOUND = /\.(mp3|m4a|wav|ogg|aac)$/i;

const game = new GameStore(new Storage(process.env.DATA_DIR ?? path.join(root, 'data')));
const listeners = new Set();

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function broadcast(view) {
  const frame = `data: ${JSON.stringify(view)}\n\n`;
  for (const res of listeners) res.write(frame);
}

async function readJson(req) {
  // Nettlesere må spørre om lov før de sender JSON på tvers av nettsteder, og det får de ikke.
  if (!req.headers['content-type']?.startsWith('application/json')) throw Object.assign(new Error('Forventet JSON'), { status: 415 });
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 64_000) throw Object.assign(new Error('For stort'), { status: 413 });
  }
  return JSON.parse(body);
}

async function api(req, res, url) {
  if (req.method === 'GET' && url === '/api/health') return send(res, 200, { ok: true });
  if (req.method === 'GET' && url === '/api/state') return send(res, 200, game.view());
  if (req.method === 'GET' && url === '/api/sounds') {
    const dir = MOUNTS[2][1];
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => SOUND.test(f)) : [];
    return send(res, 200, Object.fromEntries(files.map((f) => [path.parse(f).name.toLowerCase(), `/lyder/${encodeURIComponent(f)}`])));
  }
  if (req.method === 'GET' && url === '/api/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(`retry: 1000\ndata: ${JSON.stringify(game.view())}\n\n`);
    listeners.add(res);
    res.on('close', () => listeners.delete(res));
    return;
  }
  if (req.method === 'POST' && url === '/api/action') {
    try {
      const { id, action } = await readJson(req);
      const before = game.doc.rev;
      const view = game.apply(id, action);
      if (view.rev !== before) broadcast(view);
      return send(res, 200, view);
    } catch (error) {
      const status = error.status ?? 400;
      if (status >= 500) console.error(error);
      return send(res, status, { error: error.message });
    }
  }
  send(res, 404, { error: 'Finnes ikke' });
}

function serveFile(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Ikke lov' });
  const pathname = PAGES[url] ?? url;
  const [prefix, dir] = MOUNTS.find(([p]) => pathname.startsWith(p));
  const file = path.join(dir, pathname.slice(prefix.length));
  if (!file.startsWith(dir + path.sep)) return send(res, 404, { error: 'Finnes ikke' });
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) return send(res, 404, { error: 'Finnes ikke' });
    const etag = `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
    const headers = {
      'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-cache', etag, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff',
    };
    if (headers['content-type'].startsWith('text/html')) {
      headers['content-security-policy'] = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'";
    }
    // Safari spiller bare av video fra servere som kan sende deler av filen.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    let start = 0;
    let end = stat.size - 1;
    let status = 200;
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
      if (start > end) {
        res.writeHead(416, { 'content-range': `bytes */${stat.size}` });
        return res.end();
      }
      status = 206;
      headers['content-range'] = `bytes ${start}-${end}/${stat.size}`;
    } else if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }
    headers['content-length'] = Math.max(0, end - start + 1);
    res.writeHead(status, headers);
    if (req.method === 'HEAD' || stat.size === 0) return res.end();
    pipeline(fs.createReadStream(file, { start, end }), res, () => {});
  });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send(res, 400, { error: 'Ugyldig adresse' });
  }
  if (url.startsWith('/api/')) return api(req, res, url).catch((error) => { console.error(error); res.destroy(); });
  serveFile(req, res, url);
});

setInterval(() => { for (const res of listeners) res.write(': hei\n\n'); }, 15_000).unref();
server.listen(PORT, () => console.log(`Nyttårsleker kjører på http://localhost:${PORT} (versjon ${game.doc.rev} av spillet lastet)`));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    for (const res of listeners) res.end();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}

'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const { Hub, AVATARS } = require('./lib/hub');

const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};
const SEC = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'",
};

function baseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')).split(',')[0];
  return `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}

function createServer({ hub = new Hub(), port = 0 } = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/healthz') { res.writeHead(200, SEC); return res.end('ok'); }
      if (url.pathname === '/api/meta') {
        res.writeHead(200, { ...SEC, 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify({ games: hub.gameMeta(), avatars: AVATARS }));
      }
      const q = url.pathname.match(/^\/qr\/([A-Z]{4})\.svg$/);
      if (q) {
        const svg = await QRCode.toString(`${baseUrl(req)}/#/join/${q[1]}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0a0a3a', light: '#ffffff' } });
        res.writeHead(200, { ...SEC, 'Content-Type': MIME['.svg'], 'Cache-Control': 'public, max-age=3600' });
        return res.end(svg);
      }
      if (url.pathname === '/api/join-url') {
        res.writeHead(200, { ...SEC, 'Content-Type': MIME['.json'] });
        return res.end(JSON.stringify({ url: baseUrl(req) }));
      }
      // fichiers statiques
      let p = decodeURIComponent(url.pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.normalize(path.join(PUBLIC, p));
      if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403, SEC); return res.end('Forbidden'); }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404, { ...SEC, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
        const ext = path.extname(file);
        res.writeHead(200, { ...SEC, 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.png' ? 'public, max-age=86400' : 'no-cache' });
        res.end(data);
      });
    } catch (e) { res.writeHead(400, SEC); res.end('Bad request'); }
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  wss.on('connection', (ws, req) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '?').split(',')[0].trim();
    const conn = { ip, binding: null, send: o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); } };
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', raw => {
      let msg; try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
      try { hub.handle(conn, msg); } catch (e) { console.error('handle', e); }
    });
    ws.on('close', () => hub.disconnect(conn));
    ws.on('error', () => {});
  });

  const timers = [
    setInterval(() => { try { hub.tick(); } catch (e) { console.error('tick', e); } }, 250),
    setInterval(() => hub.sweep(), 60_000),
    setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 15_000),
  ];
  server.on('close', () => timers.forEach(clearInterval));
  return new Promise(resolve => server.listen(port, () => resolve({ server, hub, port: server.address().port })));
}

module.exports = { createServer };
if (require.main === module) {
  createServer({ port: Number(process.env.PORT) || 3000 }).then(({ port }) => console.log(`KOMBO prêt : http://localhost:${port}`));
}

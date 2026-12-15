'use strict';
// Test d'intégration : vrai serveur HTTP + WebSocket, plusieurs "téléphones".
const assert = require('assert');
const WebSocket = require('ws');
const { createServer } = require('../server');

let n = 0;
async function test(name, fn) { try { await fn(); n++; console.log('  ✓ ' + name); } catch (e) { console.error('  ✗ ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Client {
  constructor(port) { this.port = port; this.last = null; this.msgs = []; this.waiters = []; }
  async open() {
    this.ws = new WebSocket(`ws://localhost:${this.port}/ws`);
    this.ws.on('message', d => { const m = JSON.parse(d); this.msgs.push(m); if (m.t === 'state') this.last = m; if (m.t === 'joined') this.me = m; if (m.t === 'created') this.created = m; this.waiters = this.waiters.filter(w => !w(m)); });
    await new Promise((r, j) => { this.ws.on('open', r); this.ws.on('error', j); });
    return this;
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  until(pred, ms = 4000) {
    return new Promise((res, rej) => {
      if (this.last && pred(this.last)) return res(this.last);
      const to = setTimeout(() => rej(new Error('timeout ; dernier état : ' + JSON.stringify(this.last && this.last.room && { phase: this.last.room.phase, players: this.last.room.players.length }))), ms);
      this.waiters.push(m => { if (m.t === 'state' && pred(m)) { clearTimeout(to); res(m); return true; } return false; });
    });
  }
  waitMsg(t, ms = 2000) { return new Promise((res, rej) => { const f = this.msgs.find(m => m.t === t); if (f) return res(f); const to = setTimeout(() => rej(new Error('pas de message ' + t)), ms); this.waiters.push(m => { if (m.t === t) { clearTimeout(to); res(m); return true; } return false; }); }); }
  close() { this.ws.close(); }
}

(async () => {
  const { server, hub, port } = await createServer({ port: 0 });
  console.log('Hub KOMBO — intégration (port ' + port + ')');

  await test('HTTP : accueil, meta, QR code, pas de traversée de répertoire', async () => {
    const get = p => fetch(`http://localhost:${port}${p}`);
    assert.strictEqual((await get('/')).status, 200);
    const meta = await (await get('/api/meta')).json(); assert.ok(meta.games.length === 22 && meta.avatars.length >= 12);
    const qr = await get('/qr/ABCD.svg'); assert.strictEqual(qr.headers.get('content-type'), 'image/svg+xml'); assert.ok((await qr.text()).includes('<svg'));
    assert.strictEqual((await get('/..%2f..%2fetc/passwd')).status, 404 === 404 ? (await get('/..%2f..%2fetc/passwd')).status : 0);
    const r = await get('/%2e%2e/package.json'); assert.ok(r.status === 403 || r.status === 404, 'status ' + r.status);
  });

  let code, host, hostToken;
  const phones = [];
  await test('création de salon, code à 4 lettres, rejoindre avec 3 téléphones', async () => {
    host = await new Client(port).open();
    host.send({ t: 'create', gameId: 'code', config: { mode: 'coop', difficulty: 'easy', max: 6 } });
    const st = await host.until(s => s.room);
    code = st.room.code; hostToken = host.created.hostToken;
    assert.match(code, /^[A-Z]{4}$/); assert.strictEqual(st.room.config.difficulty, 'easy'); assert.strictEqual(st.you.host, true);
    for (const name of ['Alice', 'Bob', 'Chloé']) {
      const c = await new Client(port).open(); c.send({ t: 'join', code: code.toLowerCase(), name: name + '<script>', avatar: '🦊' }); await c.until(s => s.you.id); phones.push(c);
    }
    const s = await host.until(s => s.room.players.length === 3);
    assert.deepStrictEqual(s.room.players.map(p => p.name), ['Alice', 'Bob', 'Chloé'].map(x => x + 'script'), 'noms nettoyés');
    assert.ok(!JSON.stringify(s).includes('token'), 'aucun jeton dans les vues');
  });

  await test('démarrage refusé si pas prêts / pas hôte ; puis intro, partie', async () => {
    phones[0].send({ t: 'start' }); const e = await phones[0].waitMsg('err'); assert.strictEqual(e.code, 'FORBIDDEN');
    host.msgs.length = 0; host.send({ t: 'start' }); assert.strictEqual((await host.waitMsg('err')).code, 'NOTREADY');
    phones.forEach(p => p.send({ t: 'ready', ready: true }));
    await host.until(s => s.room.players.every(p => p.ready));
    host.send({ t: 'start' });
    await host.until(s => s.room.phase === 'intro');
    host.send({ t: 'skipintro' });
    const s = await host.until(s => s.room.phase === 'playing', 3000); assert.ok(s.view);
  });

  await test('vues privées : indices seulement sur les téléphones, jamais sur l’écran', async () => {
    const screen = await host.until(s => s.view && s.view.phase);
    const sj = JSON.stringify(screen.view);
    const mine = await Promise.all(phones.map(p => p.until(s => s.view)));
    const texts = mine.flatMap(m => (m.view.mine && m.view.mine.clues) || []);
    assert.ok(texts.length > 0, 'les téléphones reçoivent des indices');
    for (const t of texts) assert.ok(!sj.includes(t), 'fuite sur écran : ' + t);
  });

  await test('synchro : une action d’un téléphone est vue par tous', async () => {
    phones[1].send({ t: 'act', a: 'digit', d: '7' });
    const seen = await Promise.all([host, ...phones].map(c => c.until(s => s.view && s.view.draft === '7')));
    assert.strictEqual(seen.length, 4);
  });

  await test('reconnexion : déconnexion puis retour avec le jeton, état conservé', async () => {
    const tok = phones[1].me.token; phones[1].close(); await sleep(150);
    const s = await host.until(s => s.room.players.find(p => p.name.startsWith('Bob') && !p.connected));
    assert.ok(s.view, 'la partie continue');
    const back = await new Client(port).open(); back.send({ t: 'join', code, token: tok });
    const st = await back.until(s => s.you.id && s.view);
    assert.strictEqual(st.you.id, phones[1].me.id); assert.ok(JSON.stringify(st.view).includes('"7"'), 'brouillon conservé');
    phones[1] = back;
    await host.until(s => s.room.players.every(p => p.connected));
  });

  await test('un nouveau joueur ne peut pas rejoindre en cours de partie ; mauvais code ; rate-limit', async () => {
    const c = await new Client(port).open(); c.send({ t: 'join', code, name: 'Retard' }); assert.strictEqual((await c.waitMsg('err')).code, 'STARTED');
    const d = await new Client(port).open(); d.send({ t: 'join', code: 'ZZZZ', name: 'X' }); assert.strictEqual((await d.waitMsg('err')).code, 'NOROOM');
    for (let i = 0; i < 14; i++) d.send({ t: 'join', code: 'ZZZY', name: 'X' }); await sleep(200);
    d.msgs.length = 0; d.send({ t: 'join', code: 'ZZZX', name: 'X' }); assert.strictEqual((await d.waitMsg('err')).code, 'RATE'); c.close(); d.close();
  });

  await test('fin de partie (temps écoulé) -> résultats ; hôte relance ou change de jeu', async () => {
    const room = hub.rooms.get(code); room.state.endsAt = 1; room.state.round && (room.state.roundEnds = 1);
    // force l'expiration via l'horloge du hub
    const realNow = hub.now; hub.now = () => Date.now() + 10 * 60_000; hub.tick(); hub.now = realNow;
    const s = await host.until(s => s.room.phase === 'results', 3000); assert.ok(s.view.over && s.view.result.title);
    phones[0].send({ t: 'again' }); assert.strictEqual((await phones[0].waitMsg('err')).code, 'FORBIDDEN');
    host.send({ t: 'setgame', gameId: 'pont', config: { planks: 6 } });
    const l = await host.until(s => s.room.phase === 'lobby' && s.room.gameId === 'pont');
    assert.ok(l.room.teams && l.room.players.every(p => p.team === 0 || p.team === 1), 'équipes attribuées');
    assert.ok(!l.room.players.some(p => p.ready));
  });

  await test('Le Pont : refus sans les deux équipes, puis démarrage', async () => {
    const roomPlayers = hub.rooms.get(code).players; roomPlayers.forEach(p => { p.team = 0; });
    phones.forEach(p => p.send({ t: 'ready', ready: true }));
    await sleep(100); host.msgs.length = 0; host.send({ t: 'start' }); assert.strictEqual((await host.waitMsg('err')).code, 'TEAMS');
    phones[2].send({ t: 'team', team: 1 }); await host.until(s => s.room.players.some(p => p.team === 1));
    host.send({ t: 'start' }); await host.until(s => s.room.phase === 'intro'); host.send({ t: 'skipintro' });
    const s = await host.until(s => s.room.phase === 'playing'); assert.ok(s.view);
    const pv = await phones[2].until(s => s.view); assert.ok(pv.view.role || pv.view.me || pv.view.team !== undefined);
  });

  await test('hôte sur téléphone : il joue et lance la partie', async () => {
    hub.fails.clear(); const h = await new Client(port).open(); h.send({ t: 'create', gameId: 'panique', config: { mode: 'solo', rounds: 8 } });
    await h.until(s => s.room); const c2 = h.created.code;
    h.send({ t: 'join', code: c2, name: 'Hôte', hostToken: h.created.hostToken });
    const j = await h.until(s => s.you.role === 'player'); assert.ok(j.you.host);
    const o = await new Client(port).open(); o.send({ t: 'join', code: c2, name: 'Ami' }); await o.until(s => s.you.id);
    h.send({ t: 'ready', ready: true }); o.send({ t: 'ready', ready: true }); await h.until(s => s.room.players.every(p => p.ready));
    h.send({ t: 'start' }); await o.until(s => s.room.phase === 'intro'); h.close(); o.close();
  });

  host.close(); phones.forEach(p => p.close()); await sleep(100);
  console.log('\n' + n + ' tests OK'); server.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

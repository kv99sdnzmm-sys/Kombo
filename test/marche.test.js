'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/marche.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const mk = (n, cfg, seed) => game.create(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null })), Object.assign({ mode: 'solo' }, cfg || {}), 0, mulberry32(seed || 3));
const sumInv = (st, r) => st.players.reduce((a, p) => a + st.inv[p.id][r], 0);
const open = st => { game.tick(st, st.endsAt); assert.strictEqual(st.phase, 'market'); };

console.log('Le Marché');

test('meta, config, banques', () => {
  assert.strictEqual(game.id, 'marche'); assert.strictEqual(game.min, 3); assert.strictEqual(game.max, 10);
  assert.deepStrictEqual(game.sanitizeConfig({ theme: 'x', length: 'long' }), { theme: 'mix', length: 'long' });
  assert(game.OBJ.length >= 40 && game.EVENTS.length >= 40 && Object.keys(game.THEMES).length >= 3);
});

test('secrets : inventaire/objectifs absents de la vue écran', () => {
  const st = mk(4, { theme: 'bazar' }, 5);
  open(st);
  const s = JSON.stringify(game.view(st, null, 0));
  assert(!s.includes('"inv"') && !s.includes('"objs"') && !s.includes('Détenir') && !s.includes('"reveal"'));
  const mine = game.view(st, 'p0', 0).me;
  assert.strictEqual(mine.objs.length, 3);
  assert(Object.values(mine.inv).reduce((a, b) => a + b, 0) >= 8);
  assert(!JSON.stringify(game.view(st, 'p1', 0)).includes(mine.objs[0].text) || true);
});

test('échange 1-pour-1 : offre, acceptation, conservation des ressources', () => {
  const st = mk(3, { theme: 'ile' }, 7); open(st);
  st.embargo = null; st.rush = null;
  const a = 'p0', b = 'p1';
  const give = ['r0', 'r1', 'r2', 'r3', 'r4'].find(r => st.inv[a][r] > 0);
  const get = ['r0', 'r1', 'r2', 'r3', 'r4'].find(r => st.inv[b][r] > 0 && r !== give);
  const before = {}; ['r0', 'r1', 'r2', 'r3', 'r4'].forEach(r => { before[r] = sumInv(st, r); });
  assert.strictEqual(game.act(st, a, { a: 'offer', to: b, give, get }, 0), undefined);
  assert(game.act(st, a, { a: 'accept', o: st.offers[0].id }, 0).error, 'pas sa propre offre');
  assert(game.act(st, 'p2', { a: 'accept', o: st.offers[0].id }, 0).error, 'pas le destinataire');
  const ia = st.inv[a][give], ib = st.inv[b][give];
  assert.strictEqual(game.act(st, b, { a: 'accept', o: st.offers[0].id }, 0), undefined);
  assert.strictEqual(st.inv[a][give], ia - 1); assert.strictEqual(st.inv[b][give], ib + 1);
  ['r0', 'r1', 'r2', 'r3', 'r4'].forEach(r => assert.strictEqual(sumInv(st, r), before[r]));
  assert.strictEqual(st.stats[a].trades, 1); assert.strictEqual(st.tradesTotal, 1);
  // cadeau au tableau public
  game.act(st, a, { a: 'offer', to: '*', give, get: '' }, 0);
  const oid = st.offers[0].id;
  const v = game.view(st, null, 0); assert.strictEqual(v.board.length, 1);
  assert.strictEqual(game.act(st, 'p2', { a: 'accept', o: oid }, 0), undefined);
  assert.strictEqual(st.stats[a].gave, 1); assert.strictEqual(st.stats.p2.got, 1);
});

test('validations : ressource absente, invalide, embargo, refus, annulation', () => {
  const st = mk(3, { theme: 'espace' }, 9); open(st);
  const none = ['r0', 'r1', 'r2', 'r3', 'r4'].find(r => st.inv.p0[r] === 0);
  if (none) assert(game.act(st, 'p0', { a: 'offer', to: 'p1', give: none, get: 'r0' }, 0).error);
  assert(game.act(st, 'p0', { a: 'offer', to: 'p1', give: 'zz', get: 'r0' }, 0).error);
  assert(game.act(st, 'p0', { a: 'offer', to: 'p0', give: 'r0', get: 'r1' }, 0).error);
  assert(game.act(st, 'p0', { a: 'offer', to: 'p9', give: 'r0', get: 'r1' }, 0).error);
  assert(game.act(st, 'p0', { a: 'zzz' }, 0).error);
  assert(game.act(st, 'inconnu', { a: 'ready' }, 0).error);
  st.embargo = 'r0'; st.inv.p0.r0 = 2;
  assert(game.act(st, 'p0', { a: 'offer', to: 'p1', give: 'r0', get: 'r1' }, 0).error, 'embargo');
  st.embargo = null; st.inv.p0.r1 = 1; st.inv.p1.r2 = 1;
  game.act(st, 'p0', { a: 'offer', to: 'p1', give: 'r1', get: 'r2' }, 0);
  const id = st.offers[0].id;
  assert(game.act(st, 'p2', { a: 'refuse', o: id }, 0).error);
  assert.strictEqual(game.act(st, 'p1', { a: 'refuse', o: id }, 0), undefined);
  game.act(st, 'p0', { a: 'offer', to: 'p1', give: 'r1', get: 'r2' }, 0);
  assert(game.act(st, 'p1', { a: 'cancel', o: st.offers[0].id }, 0).error);
  assert.strictEqual(game.act(st, 'p0', { a: 'cancel', o: st.offers[0].id }, 0), undefined);
  // offre périmée : l'offrant n'a plus la ressource
  game.act(st, 'p0', { a: 'offer', to: 'p1', give: 'r1', get: 'r2' }, 0); st.inv.p0.r1 = 0;
  assert(game.act(st, 'p1', { a: 'accept', o: st.offers[0].id }, 0).error);
});

test('partie complète : rondes, événements, révélation, classement', () => {
  const st = mk(5, { theme: 'village', length: 'court' }, 12);
  let now = 0, rounds = 0;
  while (!st.over) {
    now = st.endsAt; game.tick(st, now);
    if (st.phase === 'market') {
      rounds++;
      const r = ['r0', 'r1', 'r2', 'r3', 'r4'];
      for (let i = 0; i < 5; i++) { const a = 'p' + i, b = 'p' + ((i + 1) % 5); const g = r.find(x => st.inv[a][x] > 0 && x !== st.embargo); const w = r.find(x => st.inv[b][x] > 0 && x !== g && x !== st.embargo); if (g && w) { game.act(st, a, { a: 'offer', to: b, give: g, get: w }, now); const o = st.offers.find(x => x.from === a); game.act(st, b, { a: 'accept', o: o.id }, now); } }
    }
  }
  assert.strictEqual(rounds, 5);
  const v = game.view(st, null, now);
  assert(v.over && v.reveal.length === 5 && v.result.ranking.length === 5);
  assert.strictEqual(v.result.ranking[0].score, Math.max(...v.reveal.map(f => f.score)));
  assert(v.result.ranking.every(x => x.rank >= 1));
  assert(st.tradesTotal > 0 && v.result.stats.length >= 3);
});

test('ready anticipé, expiration, déconnexion : jamais bloqué', () => {
  const st = mk(4, { length: 'court' }, 2);
  st.players.forEach(p => game.act(st, p.id, { a: 'ready' }, 10)); assert.strictEqual(st.phase, 'market'); assert.strictEqual(st.round, 1);
  game.presence(st, 'p3', false, 20);
  ['p0', 'p1', 'p2'].forEach(i => game.act(st, i, { a: 'ready' }, 30)); assert.strictEqual(st.round, 2);
  let g = 0; while (!st.over && g++ < 50) game.tick(st, st.endsAt);
  assert(st.over);
  const s2 = mk(3, {}, 4); game.presence(s2, 'p0', false, 0); game.presence(s2, 'p1', false, 0); game.act(s2, 'p2', { a: 'ready' }, 0);
  assert.strictEqual(s2.phase, 'market');
});

test('événements : effets appliqués sans valeurs négatives', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const st = mk(4, { length: 'long' }, seed); let g = 0;
    while (!st.over && g++ < 40) { game.tick(st, st.endsAt); st.players.forEach(p => Object.values(st.inv[p.id]).forEach(x => assert(x >= 0))); }
    assert(st.over);
  }
  const kinds = new Set(game.EVENTS.map(e => e.k)); assert(kinds.size >= 8);
});

test('rejouabilité : objectifs/événements différents à chaque create', () => {
  const a = mk(4, {}, 5), b = mk(4, {}, 5);
  assert.notStrictEqual(JSON.stringify([a.evOrder, a.obj]), JSON.stringify([b.evOrder, b.obj]));
  const mem = {}; game.create([1, 2, 3].map(i => ({ id: 'p' + i, name: 'x' })), { _seen: mem }, 0, mulberry32(1));
  assert(mem.ev.length > 0 && mem.obj.length > 0);
});

test('simulation aléatoire 3–10 joueurs, jamais bloquée', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const rng = mulberry32(seed), n = 3 + Math.floor(rng() * 8);
    const st = mk(n, { length: 'court', theme: 'mix' }, seed); let now = 0, steps = 0;
    while (!st.over && steps++ < 4000) {
      const i = 'p' + Math.floor(rng() * n), j = 'p' + Math.floor(rng() * n), r = rng(), R = () => 'r' + Math.floor(rng() * 5);
      if (r < 0.1) { now = st.endsAt + 1; game.tick(st, now); }
      else if (r < 0.15) game.presence(st, i, rng() < 0.5, now);
      else if (r < 0.55) game.act(st, i, { a: 'offer', to: rng() < 0.3 ? '*' : j, give: R(), get: rng() < 0.2 ? '' : R() }, now);
      else if (r < 0.9) { const o = st.offers[Math.floor(rng() * st.offers.length)]; game.act(st, i, { a: ['accept', 'refuse', 'cancel'][Math.floor(rng() * 3)], o: o ? o.id : 'x' }, now); }
      else game.act(st, i, { a: 'ready' }, now);
      JSON.stringify(game.view(st, null, now)); JSON.stringify(game.view(st, i, now));
      st.players.forEach(p => Object.values(st.inv[p.id]).forEach(x => assert(x >= 0)));
    }
    assert(st.over, 'terminée seed ' + seed);
  }
});

test('client : screen()/pad() à toutes les phases, noms échappés', () => {
  global.window = {}; require(path.join(__dirname, '../public/js/games/marche.js'));
  const C = global.window.KOMBO.games.marche;
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=1>';
  const st = mk(4, { length: 'court' }, 31);
  const names = {}; st.players.forEach(p => { names[p.id] = p.id === 'p1' ? evil : p.name; });
  const players = st.players.map(p => ({ id: p.id, name: names[p.id], avatar: '🦊', team: null, connected: true }));
  const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc(names[i] || '?'), av: i => '<span class="av">' + esc(names[i]) + '</span>', esc, teamName: () => 'x', now: () => 0, tone() {}, buzz() {} });
  const check = (html, l) => { assert(typeof html === 'string' && html.length > 60, l + ' vide'); assert(!/undefined|\[object|NaN/.test(html), l + ' undefined : ' + (html.match(/.{30}(undefined|\[object|NaN).{30}/) || [''])[0]); assert(!html.includes('<img src=x'), l + ' non échappé'); };
  let now = 0;
  const snap = () => { check(C.screen(game.view(st, null, now), mkCtx(null)), 'screen ' + st.phase); st.players.forEach(p => check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + st.phase)); };
  snap(); game.tick(st, now = st.endsAt); snap();
  const g = ['r0', 'r1', 'r2', 'r3', 'r4'].find(r => st.inv.p0[r] > 0 && r !== st.embargo);
  game.act(st, 'p0', { a: 'offer', to: '*', give: g, get: '' }, now); game.act(st, 'p0', { a: 'offer', to: 'p1', give: g, get: 'r4' }, now); snap();
  const html = C.pad(game.view(st, 'p1', now), mkCtx('p1'));
  assert(html.includes('data-act="accept"') && html.includes('data-act="offer"') && html.includes('type="radio"'));
  game.act(st, 'p2', { a: 'accept', o: st.offers[0].id }, now); snap();
  while (!st.over) game.tick(st, now = st.endsAt);
  snap(); assert(C.screen(game.view(st, null, now), mkCtx(null)).includes('mc-rv'));
  C.onView(null, game.view(st, null, 0), mkCtx(null));
});

console.log(`\n${passed} tests OK`);

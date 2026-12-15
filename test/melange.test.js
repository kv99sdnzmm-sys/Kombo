'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/melange.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const mk = (n, cfg, seed) => game.create(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null })), Object.assign({ mode: 'solo' }, cfg || {}), 0, mulberry32(seed || 3));
// avance jusqu'à la phase voulue
function toPlay(st, now) { game.tick(st, st.endsAt); return st.endsAt; }
// joue de façon optimale tous les groupes
function solve(st, now) {
  for (const g of st.groups) {
    const t = st.type;
    if (t === 'synchro') g.members.forEach(i => game.act(st, i, { a: 'pick', i: 0 }, now));
    else if (t === 'motlibre') g.members.forEach(i => game.act(st, i, { a: 'text', t: 'Pomme' }, now));
    else if (t === 'miroir') g.members.forEach(i => { game.act(st, i, { a: 'pick', k: 'me', i: 1 }, now); game.act(st, i, { a: 'pick', k: 'guess', i: 1 }, now); });
    else if (t === 'indice') {
      const d = g.describer; game.act(st, d, { a: 'text', t: 'zzclue' }, now);
      g.members.filter(i => i !== d).forEach(i => game.act(st, i, { a: 'pick', i: g.opts.indexOf(g.word) }, now));
    } else if (t === 'phrase') g.members.filter(i => i !== g.describer).forEach(i => game.act(st, i, { a: 'pick', i: g.opts.indexOf(g.word) }, now));
  }
}
const secretOf = st => st.groups.map(g => g.word).filter(Boolean);

console.log('Le Mélange');

test('meta, config, banques', () => {
  assert.strictEqual(game.id, 'melange'); assert.strictEqual(game.min, 4); assert.strictEqual(game.max, 10);
  assert.deepStrictEqual(game.sanitizeConfig({ pack: 'zz', length: 'long' }), { pack: 'mix', length: 'long' });
  const B = game.BANKS;
  assert(B.motlibre.length >= 40 && B.indice.length >= 40 && B.phrase.length >= 40 && B.miroir.length >= 40);
  assert(B.synchro.length >= 20 && B.synchro.reduce((n, c) => n + c.pool.length, 0) >= 200);
  assert(Object.keys(game.PACKS).length >= 3);
});

test('partie complète pour chaque pack, tous les types, score cumulé', () => {
  for (const pack of Object.keys(game.PACKS)) {
    const st = mk(6, { pack, length: 'court' }, 11);
    let now = 0; const seen = new Set();
    while (!st.over) {
      seen.add(st.type);
      assert.strictEqual(st.phase, 'intro');
      const sv = JSON.stringify(game.view(st, null, now));
      secretOf(st).forEach(w => assert(!sv.includes('"' + w + '"'), 'secret en fuite (intro)'));
      now = st.endsAt; game.tick(st, now); assert.strictEqual(st.phase, 'play');
      if (st.type === 'tap') { st.groups.forEach(g => { now = Math.max(now, g.goAt); }); game.tick(st, now + 1); }
      if (st.type === 'tap') st.groups.forEach(g => g.members.forEach((i, k) => game.act(st, i, { a: 'tap' }, now + 50 + k * 100)));
      else solve(st, now);
      const sv2 = JSON.stringify(game.view(st, null, now));
      if (st.phase === 'play') secretOf(st).forEach(w => assert(!sv2.includes(w), 'secret en fuite (play) : ' + w));
      assert.strictEqual(st.phase, 'reveal', pack + ' ' + st.type);
      assert(st.groups.every(g => g.ok), 'tous réussis ' + st.type);
      now = st.endsAt; game.tick(st, now);
    }
    assert(st.over); assert(Object.values(st.score).every(s => s > 0));
    const v = game.view(st, null, now);
    assert(v.result.ranking.length === 6 && v.result.stats.length >= 3);
    assert(seen.size >= Math.min(game.PACKS[pack].length, 3));
  }
});

test('duos variés, trio si impair', () => {
  const st = mk(5, { length: 'long' }, 4);
  assert(st.groups.some(g => g.members.length === 3));
  const st4 = mk(4, { length: 'court' }, 9); const pairs = new Set();
  for (let r = 0; r < 3; r++) { st4.groups.forEach(g => pairs.add(g.members.slice().sort().join())); game.tick(st4, st4.endsAt); game.tick(st4, st4.endsAt + 100000); game.tick(st4, st4.endsAt + 100000); }
  assert(pairs.size >= 3, 'trois tirages différents à 4 joueurs');
});

test('échecs : mauvais choix, indice interdit, faux départ, temps écoulé', () => {
  const st = mk(4, { pack: 'indices', length: 'court' }, 21);
  const find = t => { let n = 0; while (!(st.type === t && st.phase === 'intro') && n++ < 200) game.tick(st, st.endsAt); };
  find('indice');
  assert.strictEqual(st.type, 'indice');
  game.tick(st, st.endsAt); const g = st.groups[0], d = g.describer, o = g.members.find(i => i !== d);
  assert(game.act(st, o, { a: 'text', t: 'x' }, 0).error, 'seul le descripteur écrit');
  assert(game.act(st, d, { a: 'text', t: g.word }, 0).error, 'indice = mot interdit');
  assert(game.act(st, d, { a: 'text', t: '' }, 0).error);
  assert(game.act(st, o, { a: 'pick', i: 0 }, 0).error, 'devine avant indice');
  assert(game.act(st, d, { a: 'pick', i: 0 }, 0).error);
  assert(game.act(st, o, { a: 'pick', i: 99 }, 0).error);
  const before = Object.values(st.score).reduce((a, b) => a + b, 0);
  let t = st.endsAt; game.tick(st, t); game.tick(st, t + 99999); // 2 phases d'expiration
  assert.strictEqual(st.phase, 'reveal'); assert(st.groups.every(x => !x.ok));
  assert.strictEqual(Object.values(st.score).reduce((a, b) => a + b, 0), before);

  const s2 = mk(4, { pack: 'rapide', length: 'court' }, 5);
  let n = 0; while (!(s2.type === 'tap' && s2.phase === 'intro') && n++ < 200) game.tick(s2, s2.endsAt);
  game.tick(s2, s2.endsAt);
  const tg = s2.groups[0];
  assert(!game.act(s2, tg.members[0], { a: 'tap' }, tg.goAt - 500), 'faux départ accepté (marqué)');
  assert(tg.early[tg.members[0]]);
  assert(game.act(s2, tg.members[0], { a: 'tap' }, tg.goAt + 10).error, 'double tap refusé');
  s2.groups.slice(1).forEach(g => g.members.forEach(i => game.act(s2, i, { a: 'tap' }, g.goAt + 10)));
  game.act(s2, tg.members[1], { a: 'tap' }, tg.goAt + 10);
  assert.strictEqual(s2.phase, 'reveal'); assert(!tg.ok && tg.pts[tg.members[1]] === 0);
});

test('déconnexion : jamais bloqué, partenaire consolé', () => {
  const st = mk(4, { pack: 'complicite', length: 'court' }, 8);
  game.tick(st, st.endsAt); // play
  const g = st.groups[0];
  game.presence(st, g.members[0], false, st.endsAt - 1);
  game.act(st, g.members[1], { a: st.type === 'motlibre' ? 'text' : 'pick', t: 'a', i: 0, k: 'me' }, 0);
  st.groups.slice(1).forEach(x => x.members.forEach(i => game.act(st, i, { a: st.type === 'motlibre' ? 'text' : 'pick', t: 'a', i: 0 }, 0)));
  let guard = 0; while (!st.over && guard++ < 100) game.tick(st, st.endsAt + 1);
  assert(st.over || guard < 100);
  const s2 = mk(4, { length: 'court' }, 8);
  game.presence(s2, 'p0', false, 0); game.presence(s2, 'p1', false, 0); game.presence(s2, 'p2', false, 0);
  guard = 0; while (!s2.over && guard++ < 200) game.tick(s2, s2.endsAt + 1);
  assert(s2.over, 'fin si moins de 2 joueurs');
});

test('rejouabilité : contenu et ordre changent à chaque create', () => {
  const a = mk(4, { pack: 'complicite', length: 'long' }, 5), b = mk(4, { pack: 'complicite', length: 'long' }, 5);
  assert.notStrictEqual(JSON.stringify(a.decks), JSON.stringify(b.decks));
  const mem = {}; game.create([1, 2, 3, 4].map(i => ({ id: 'p' + i, name: 'x' })), { _seen: mem }, 0, mulberry32(1));
  assert(Object.keys(mem).some(k => k.startsWith('mel-')));
});

test('simulation aléatoire 4–10 joueurs, jamais bloquée', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const rng = mulberry32(seed), n = 4 + Math.floor(rng() * 7);
    const st = mk(n, { pack: Object.keys(game.PACKS)[seed % 4], length: 'court' }, seed);
    let now = 0, steps = 0;
    while (!st.over && steps++ < 3000) {
      const i = 'p' + Math.floor(rng() * n), r = rng();
      if (r < 0.25) { now = st.endsAt + 1; game.tick(st, now); }
      else if (r < 0.3) game.presence(st, i, rng() < 0.6, now);
      else game.act(st, i, [{ a: 'pick', i: Math.floor(rng() * 7), k: rng() < .5 ? 'me' : 'guess' }, { a: 'text', t: 'mot' + Math.floor(rng() * 3) }, { a: 'tap' }, { a: 'x' }][Math.floor(rng() * 4)], now);
      JSON.stringify(game.view(st, null, now)); JSON.stringify(game.view(st, i, now));
    }
    assert(st.over, 'terminée seed ' + seed);
  }
});

test('client : screen()/pad() sur toutes les phases et types', () => {
  global.window = {}; require(path.join(__dirname, '../public/js/games/melange.js'));
  const C = global.window.KOMBO.games.melange;
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=1>';
  const st = mk(5, { length: 'long' }, 13);
  const names = {}; st.players.forEach(p => { names[p.id] = p.id === 'p1' ? evil : p.name; });
  const players = st.players.map(p => ({ id: p.id, name: names[p.id], avatar: '🦊', team: null, connected: true }));
  const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc(names[i] || '?'), av: i => '<span class="av">' + esc(names[i]) + '</span>', esc, teamName: () => 'x', now: () => 0, tone() {}, buzz() {} });
  const check = (html, l) => { assert(typeof html === 'string' && html.length > 60, l + ' vide'); assert(!/undefined|\[object|NaN/.test(html), l + ' undefined : ' + (html.match(/.{30}(undefined|\[object|NaN).{30}/) || [''])[0]); assert(!html.includes('<img src=x'), l + ' non échappé'); };
  const types = new Set(); let now = 0;
  const snap = () => { const v = game.view(st, null, now); check(C.screen(v, mkCtx(null)), 'screen ' + st.type + st.phase); st.players.forEach(p => check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + st.type + st.phase)); };
  while (!st.over) {
    types.add(st.type); snap();
    game.tick(st, now = st.endsAt); snap();
    if (st.type === 'tap') { st.groups.forEach(g => { now = Math.max(now, g.goAt + 1); }); game.tick(st, now); snap(); st.groups.forEach(g => g.members.forEach((i, k) => game.act(st, i, { a: 'tap' }, now + k * 80))); }
    else { solve(st, now); snap(); if (st.phase === 'play') { game.tick(st, now = st.endsAt); game.tick(st, now = st.endsAt); } }
    snap();
    game.tick(st, now = st.endsAt);
  }
  assert(types.size >= 5, 'types vus : ' + [...types]);
  snap();
  C.onView(null, game.view(st, null, 0), mkCtx(null));
});

console.log(`\n${passed} tests OK`);

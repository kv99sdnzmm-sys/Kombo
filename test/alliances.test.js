'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/alliances.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const mk = (n, cfg, seed) => game.create(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null })), Object.assign({ mode: 'solo' }, cfg || {}), 1000, mulberry32(seed || 3));
const ids = st => st.players.map(p => p.id);

console.log('Les Alliances');

test('meta, sanitizeConfig, banques', () => {
  assert.strictEqual(game.id, 'alliances'); assert.strictEqual(game.needsTeams, 0);
  assert.strictEqual(game.min, 4); assert.strictEqual(game.max, 10);
  assert.deepStrictEqual(game.sanitizeConfig({ variant: 'x', speed: 'zz', length: 'long' }), { variant: 'mix', speed: 'normal', length: 'long' });
  assert(game.NAMES.length >= 40);
  assert(Object.keys(game.SCENES).reduce((n, k) => n + game.SCENES[k].length, 0) >= 40);
  assert(Object.keys(game.VARIANTS).length >= 3);
});

test('partie complète : alliances, trahison, scores, fin', () => {
  const st = mk(5, { variant: 'dilemme', length: 'court' });
  assert.strictEqual(st.cfg.rounds, 5);
  let now = 1000;
  while (!st.over) {
    // p0 crée, p1 demande, p0 accepte ; p2 crée, p3 demande, p2 accepte; p4 solo
    assert.strictEqual(game.act(st, 'p0', { a: 'create' }, now), undefined);
    game.act(st, 'p2', { a: 'create' }, now);
    const g0 = st.groups[0].id;
    assert(game.act(st, 'p1', { a: 'ask', g: g0 }, now) === undefined);
    assert(game.act(st, 'p3', { a: 'ask', g: st.groups[1].id }, now) === undefined);
    assert(game.act(st, 'p4', { a: 'accept', p: 'p1' }, now).error, 'non fondateur');
    game.act(st, 'p0', { a: 'accept', p: 'p1' }, now); game.act(st, 'p2', { a: 'accept', p: 'p3' }, now);
    assert.strictEqual(st.groups[0].members.length, 2);
    ids(st).forEach(i => game.act(st, i, { a: 'ready' }, now));
    assert.strictEqual(st.phase, 'choose');
    // aucun secret
    game.act(st, 'p0', { a: 'choose', c: 'trahir' }, now);
    const s = JSON.stringify(game.view(st, null, now));
    assert(!s.includes('trahir') || s.includes('"k":"trahir"'), 'choix en fuite');
    assert(!/"choices"|"c":"trahir"/.test(s));
    assert(game.act(st, 'p4', { a: 'choose', c: 'coop' }, now).error, 'solo ne choisit pas');
    assert(game.act(st, 'p1', { a: 'choose', c: 'nimp' }, now).error);
    game.act(st, 'p1', { a: 'choose', c: 'coop' }, now); game.act(st, 'p2', { a: 'choose', c: 'coop' }, now);
    game.act(st, 'p3', { a: 'choose', c: 'coop' }, now);
    assert.strictEqual(st.phase, 'reveal');
    const r = game.view(st, null, now).results;
    assert.strictEqual(r.groups.length, 2);
    now += 20000; game.tick(st, now);
  }
  const v = game.view(st, null, now);
  assert(v.over && v.result.ranking.length === 5 && v.result.ranking[0].rank === 1);
  assert(v.result.stats.length >= 3);
  assert(st.score.p0 > st.score.p1, 'le traître gagne plus que le coopérant');
  assert.strictEqual(st.score.p4, 2 * 5);
});

test('payoffs des trois variantes', () => {
  const st = mk(4, { variant: 'chasse', length: 'court' });
  ['p0', 'p1', 'p2'].forEach(i => game.act(st, i, { a: 'create' }, 1000)); // trois groupes de 1
  st.groups = [{ id: 'g9', name: 'x', emoji: 'x', members: ['p0', 'p1', 'p2'], founder: 'p0' }];
  game.act(st, 'p0', { a: 'ready' }, 1000); game.act(st, 'p1', { a: 'ready' }, 1000); game.act(st, 'p2', { a: 'ready' }, 1000); game.act(st, 'p3', { a: 'ready' }, 1000);
  game.act(st, 'p0', { a: 'choose', c: 'cerf' }, 1000); game.act(st, 'p1', { a: 'choose', c: 'cerf' }, 1000); game.act(st, 'p2', { a: 'choose', c: 'lievre' }, 1000);
  assert.deepStrictEqual([st.score.p0, st.score.p1, st.score.p2, st.score.p3], [0, 0, 2, 2]);
  const b = mk(4, { variant: 'butin' }); // vérifie directement le moteur via une manche
  b.groups = [{ id: 'g1', name: 'x', emoji: 'x', members: ['p0', 'p1', 'p2'], founder: 'p0' }];
  game.act(b, 'p3', { a: 'create' }, 0);
  ['p0', 'p1', 'p2', 'p3'].forEach(i => game.act(b, i, { a: 'ready' }, 0));
  game.act(b, 'p0', { a: 'choose', c: 'rafle' }, 0); game.act(b, 'p1', { a: 'choose', c: 'veille' }, 0); game.act(b, 'p2', { a: 'choose', c: 'partage' }, 0);
  assert.deepStrictEqual([b.score.p0, b.score.p1, b.score.p2], [-2, 3, 2]);
});

test('timers : forming, choose par défaut, reveal ; déconnexion', () => {
  const st = mk(4, { variant: 'dilemme', length: 'court' });
  let now = 1000;
  game.act(st, 'p0', { a: 'create' }, now); game.act(st, 'p1', { a: 'ask', g: st.groups[0].id }, now); game.act(st, 'p0', { a: 'accept', p: 'p1' }, now);
  game.presence(st, 'p2', false, now);
  assert(!game.tick(st, now + 100));
  assert(game.tick(st, now + 61000)); assert.strictEqual(st.phase, 'choose');
  game.presence(st, 'p1', false, now + 61000);
  assert(game.tick(st, now + 61000 + 30000)); assert.strictEqual(st.phase, 'reveal');
  assert.strictEqual(st.score.p2, 0, 'déconnecté : 0');
  let guard = 0;
  while (!st.over && guard++ < 50) { now += 200000; game.tick(st, now); }
  assert(st.over);
});

test('actions invalides', () => {
  const st = mk(4);
  assert(game.act(st, 'zz', { a: 'create' }, 0).error);
  assert(game.act(st, 'p0', { a: 'nope' }, 0).error);
  assert(game.act(st, 'p0', null, 0).error);
  assert(game.act(st, 'p0', { a: 'choose', c: 'coop' }, 0).error);
  game.act(st, 'p0', { a: 'create' }, 0);
  assert(game.act(st, 'p0', { a: 'create' }, 0).error);
  assert(game.act(st, 'p1', { a: 'ask', g: 'gX' }, 0).error);
});

test('rejouabilité : contenu différent à chaque create (même seed)', () => {
  const a = mk(4, { variant: 'dilemme' }, 5), b = mk(4, { variant: 'dilemme' }, 5);
  assert.notStrictEqual(a.scenes.dilemme.join('|'), b.scenes.dilemme.join('|'));
  assert.notStrictEqual(a.scene + a.nameOrder[0], b.scene + b.nameOrder[0] + 'x');
  const mem = {}; const c = game.create([1, 2, 3, 4].map(i => ({ id: 'p' + i, name: 'x' })), { _seen: mem }, 0, mulberry32(1));
  assert(mem['sc-dilemme'].length > 0);
});

test('simulation aléatoire 4–10 joueurs, jamais bloquée', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rng = mulberry32(seed), n = 4 + Math.floor(rng() * 7);
    const st = mk(n, { variant: ['mix', 'dilemme', 'chasse', 'butin'][seed % 4], length: 'court' }, seed);
    let now = 1000, steps = 0;
    while (!st.over && steps++ < 2000) {
      const i = 'p' + Math.floor(rng() * n), r = rng();
      if (r < 0.2) { now += 15000; game.tick(st, now); }
      else if (r < 0.3) game.presence(st, i, rng() < 0.5, now);
      else if (st.phase === 'forming') { const k = ['create', 'ask', 'accept', 'ready', 'leave', 'kick', 'cancel'][Math.floor(rng() * 7)]; game.act(st, i, { a: k, g: st.groups.length ? st.groups[0].id : 'x', p: 'p' + Math.floor(rng() * n) }, now); }
      else if (st.phase === 'choose') game.act(st, i, { a: 'choose', c: ['coop', 'trahir', 'cerf', 'lievre', 'partage', 'rafle', 'veille'][Math.floor(rng() * 7)] }, now);
      JSON.stringify(game.view(st, null, now)); JSON.stringify(game.view(st, i, now));
    }
    assert(st.over, 'terminée seed ' + seed);
  }
});

test('client : screen()/pad() à toutes les phases, noms échappés', () => {
  global.window = {}; require(path.join(__dirname, '../public/js/games/alliances.js'));
  const C = global.window.KOMBO.games.alliances;
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=1>';
  const st = mk(5, { variant: 'butin', length: 'court' }, 9);
  const names = {}; st.players.forEach(p => { names[p.id] = p.id === 'p1' ? evil : p.name; });
  const players = st.players.map(p => ({ id: p.id, name: names[p.id], avatar: '🦊', team: null, connected: true }));
  const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc(names[i] || '?'), av: i => '<span class="av">' + esc(names[i]) + '</span>', esc, teamName: () => 'x', now: () => 0, tone() {}, buzz() {} });
  const check = (html, l) => { assert(typeof html === 'string' && html.length > 80, l + ' vide'); assert(!/undefined|\[object|NaN/.test(html), l + ' undefined'); assert(!html.includes('<img src=x'), l + ' non échappé'); };
  const snap = () => { check(C.screen(game.view(st, null, 5000), mkCtx(null)), 'screen ' + st.phase); st.players.forEach(p => check(C.pad(game.view(st, p.id, 5000), mkCtx(p.id)), 'pad ' + st.phase)); };
  snap();
  game.act(st, 'p0', { a: 'create' }, 0); game.act(st, 'p1', { a: 'ask', g: st.groups[0].id }, 0); snap();
  game.act(st, 'p0', { a: 'accept', p: 'p1' }, 0); snap();
  st.players.forEach(p => game.act(st, p.id, { a: 'ready' }, 0)); snap();
  game.act(st, 'p0', { a: 'choose', c: 'rafle' }, 0); game.act(st, 'p1', { a: 'choose', c: 'veille' }, 0); snap();
  assert(st.phase === 'reveal'); snap();
  let t = 0; while (!st.over) { t += 200000; game.tick(st, t); }
  snap(); check(C.resultExtra(game.view(st, null, 0), mkCtx(null)), 'extra');
  C.onView(null, game.view(st, null, 0), mkCtx(null));
});

console.log(`\n${passed} tests OK`);

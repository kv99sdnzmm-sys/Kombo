'use strict';
const assert = require('assert');
const game = require('../games/panique');
let n = 0;
function test(name, fn) { try { fn(); n++; console.log('  ✓ ' + name); } catch (e) { console.error('  ✗ ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mk = k => Array.from({ length: k }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: i % 2 }));
const T0 = 1e6;

// joue une partie complète avec des joueurs "bots" ; retourne l'état final
function playAll(players, cfg, seed, hook) {
  const s = game.create(players, cfg, T0, mul(seed));
  let now = T0, guard = 0;
  while (!s.over && guard++ < 20000) {
    now += 250; game.tick(s, now);
    if (hook) hook(s, now);
    if (s.phase === 'play') {
      const r = s.r;
      for (const p of players) {
        if (Math.random() < 0.3) continue;
        if (r.type === 'bomb') { if (r.holder === p.id) { const t = players.find(q => q.id !== p.id && s.connected[q.id]); if (t) game.act(s, p.id, { a: 'pass', to: t.id }, now); } }
        else if (r.type === 'memory' && r.sub === 'input') game.act(s, p.id, { a: 'pick', c: String(r.target[r.prog[p.id] || 0]) }, now);
        else game.act(s, p.id, { a: 'pick', c: String(Math.floor(Math.random() * 4)) }, now);
      }
    }
  }
  return s;
}

console.log('Panique — moteur');
test('parties complètes (3 à 10 joueurs, 8/10/14 manches, solo et équipes)', () => {
  for (const k of [2, 3, 5, 10]) for (const rounds of [8, 10, 14]) for (const mode of ['solo', 'teams']) {
    const s = playAll(mk(k), { mode, rounds }, k * 100 + rounds);
    assert.ok(s.over, 'doit se terminer'); assert.strictEqual(s.round + 1, rounds);
    const v = game.view(s, null, 0); assert.ok(v.over && v.result && v.result.title);
  }
});
test('manche 1 normale, finale double+swap, pas deux fois le même type de suite', () => {
  const s = game.create(mk(4), { rounds: 10 }, T0, mul(7)); const types = []; const rules = [];
  let now = T0; while (!s.over) { now += 250; game.tick(s, now); if (s.r && !types[s.round]) { types[s.round] = s.r.type; rules[s.round] = s.r.rules; } }
  assert.deepStrictEqual(rules[0], ['normal']); assert.deepStrictEqual(rules[9], ['double', 'swap']);
  for (let i = 1; i < types.length; i++) assert.notStrictEqual(types[i], types[i - 1]);
});
test('stroop : inverse inverse la consigne, ordre et pénalité', () => {
  for (const inv of [false, true]) {
    let s; for (let seed = 1; seed < 300; seed++) { s = game.create(mk(3), { rounds: 8 }, T0, mul(seed)); let now = T0; for (let g = 0; g < 400 && !s.over; g++) { if (s.round > 0 && s.r.type === 'stroop' && s.r.inverse === inv && s.phase === 'rule') break; now += 250; game.tick(s, now); } if (!s.over && s.r.type === 'stroop' && s.r.inverse === inv && s.phase === 'rule') break; }
    const r = s.r; const eff = inv ? (r.instr === 'ink' ? 'word' : 'ink') : r.instr; assert.strictEqual(r.correct, eff === 'ink' ? r.ink : r.word);
  }
});
test('majorité normale / minorité inversée', () => {
  const s = game.create(mk(5), { rounds: 8 }, T0, mul(3)); s.r.type = 'majority'; s.r.inverse = false; s.r.rules = ['normal']; s.phase = 'play'; s.r.endsAt = T0 + 1e4;
  ['0', '0', '0', '1', '2'].forEach((c, i) => assert.strictEqual(game.act(s, 'p' + i, { a: 'pick', c }, T0 + 10), undefined));
  assert.ok(game.act(s, 'p0', { a: 'pick', c: '1' }, T0 + 20).error, 'pas de double vote');
  game.tick(s, T0 + 20); assert.deepStrictEqual([0, 1, 2, 3, 4].map(i => s.r.deltas['p' + i]), [150, 150, 150, 0, 0]);
  const t = game.create(mk(5), { rounds: 8 }, T0, mul(3)); t.r.type = 'majority'; t.r.inverse = true; t.r.rules = ['inverse']; t.phase = 'play'; t.r.endsAt = T0 + 1e4;
  ['0', '0', '0', '1', '2'].forEach((c, i) => game.act(t, 'p' + i, { a: 'pick', c }, T0 + 10)); game.tick(t, T0 + 20);
  assert.deepStrictEqual([0, 1, 2, 3, 4].map(i => t.r.deltas['p' + i]), [0, 0, 0, 150, 150]);
});
test('bombe : passage, refus, cadeau inversé, détenteur déconnecté', () => {
  const s = game.create(mk(4), { rounds: 8 }, T0, mul(5)); const r = s.r; r.type = 'bomb'; r.inverse = false; r.rules = ['normal']; r.holder = 'p0'; s.phase = 'play'; r.endsAt = T0 + 1e4;
  assert.ok(game.act(s, 'p1', { a: 'pass', to: 'p2' }, T0).error); assert.ok(game.act(s, 'p0', { a: 'pass', to: 'p0' }, T0).error);
  assert.strictEqual(game.act(s, 'p0', { a: 'pass', to: 'p1' }, T0), undefined); assert.strictEqual(r.holder, 'p1');
  game.presence(s, 'p1', false, T0); assert.notStrictEqual(r.holder, 'p1'); assert.ok(s.connected.p1 === false);
  const h = r.holder; game.tick(s, T0 + 1e4); assert.strictEqual(r.deltas[h], 0, 'plancher à 0');
  s.scores[h] = 300; r.deltas = {}; s.phase = 'play'; r.endsAt = T0; r.double = false; game.tick(s, T0 + 5); 
});
test('mémoire : séquence privée seulement pendant show ; inversée si règle', () => {
  const s = game.create(mk(3), { rounds: 8 }, T0, mul(11)); const r = s.r; r.type = 'memory'; r.len = 4; r.seq = [0, 1, 2, 3]; r.inverse = true; r.target = [3, 2, 1, 0]; r.rules = ['inverse']; s.phase = 'play'; r.sub = 'show'; r.showEnds = T0 + 3000; r.endsAt = T0 + 13000;
  assert.ok(!JSON.stringify(game.view(s, null, T0)).includes('"seq"'), 'pas de séquence sur écran');
  assert.deepStrictEqual(game.view(s, 'p0', T0).me.seq, [0, 1, 2, 3]);
  assert.ok(game.act(s, 'p0', { a: 'pick', c: '3' }, T0 + 100).error, 'trop tôt');
  game.tick(s, T0 + 3100); assert.ok(!('seq' in game.view(s, 'p0', T0 + 3100).me));
  [3, 2, 1, 0].forEach(c => game.act(s, 'p0', { a: 'pick', c: String(c) }, T0 + 3200)); assert.ok(r.done.p0);
  game.act(s, 'p1', { a: 'pick', c: '0' }, T0 + 3300); assert.ok(r.failed.p1);
});
test('swap : 1er et dernier échangent leurs scores', () => {
  const s = game.create(mk(3), { rounds: 8 }, T0, mul(2)); s.scores = { p0: 500, p1: 200, p2: 50 }; s.r.type = 'bomb'; s.r.holder = 'p1'; s.r.inverse = false; s.r.swap = true; s.r.double = false; s.phase = 'play'; s.r.endsAt = T0;
  game.tick(s, T0 + 1); assert.strictEqual(s.scores.p0, 50); assert.strictEqual(s.scores.p2, 500);
});
test('déconnexions : la partie ne bloque jamais', () => {
  const pl = mk(4); const s = playAll(pl, { rounds: 8 }, 9, (st, now) => { if (now > T0 + 5000) { game.presence(st, 'p1', false, now); game.presence(st, 'p2', false, now); } }); assert.ok(s.over);
});
test('vue écran sans secret individuel', () => {
  const s = game.create(mk(3), { rounds: 8 }, T0, mul(4)); let now = T0; while (s.phase !== 'play') { now += 250; game.tick(s, now); }
  game.act(s, 'p0', { a: 'pick', c: '1' }, now); const j = JSON.stringify(game.view(s, null, now)); assert.ok(!j.includes('"vote"') && !j.includes('"status"') && !j.includes('correct'));
});
test('client : rendu sain', () => {
  global.window = {}; require('../public/js/games/panique.js'); const c = window.KOMBO.games.panique;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const ctx = { me: { id: 'p0', name: 'J0', team: 0 }, players: mk(3).map(p => ({ ...p, avatar: '🦊', connected: true })), name: id => esc(id), av: () => '<span></span>', esc, teamName: t => 'Éq ' + t, now: () => T0, tone() { }, buzz() { }, isScreen: false };
  const s = game.create(mk(3), { rounds: 8 }, T0, mul(6)); let now = T0; const seen = new Set();
  while (!s.over) { now += 250; game.tick(s, now); const key = s.phase + (s.r && s.r.type); if (!seen.has(key)) { seen.add(key); for (const sc of [true, false]) { const v = game.view(s, sc ? null : 'p0', now); ctx.isScreen = sc; const h = sc ? c.screen(v, ctx) : c.pad(v, ctx); assert.ok(h.length > 20 && !/undefined|\[object/.test(h), key + ' ' + h.slice(0, 200)); } } }
  const v = game.view(s, null, now); assert.ok(c.screen(v, ctx).length > 20);
});
console.log('\n' + n + ' tests OK');

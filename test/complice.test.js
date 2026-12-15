'use strict';
const assert = require('assert');
const game = require('../games/complice.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function test(name, fn) { try { fn(); console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = [{ id: 'a', name: 'Alice', team: null }, { id: 'b', name: 'Bob', team: null }];
const mk = (cfg, seed) => game.create(P, Object.assign({ mode: 'coop' }, cfg || {}), 1000, mulberry32(seed || 3));
const toPlay = (st, now) => { game.tick(st, now + 5000); assert.strictEqual(st.phase, 'play'); return now + 5000; };
const goal = r => (r.type === 'mots' ? r.target : r.tIdx);
function solveRound(st, now, hints) {
  const r = st.r;
  for (let k = 0; k < (hints === undefined ? 1 : hints); k++) { const o = r.opts.find(x => !r.sent.some(s => s.id === x.id)); assert.strictEqual(game.act(st, r.guide, { a: 'hint', h: o.id }, now), undefined); }
  if (r.type === 'dessin') { for (const i of r.cellsOn) game.act(st, r.partner, { a: 'sel', i }, now); game.act(st, r.partner, { a: 'confirm' }, now); }
  else { game.act(st, r.partner, { a: 'sel', i: goal(r) }, now); game.act(st, r.partner, { a: 'confirm' }, now); }
  assert.strictEqual(st.phase, 'result'); assert.strictEqual(st.r.ok, true);
}
function playAll(st, now) {
  let g = 0;
  while (!st.over && g++ < 50) { now = toPlay(st, now); now += 6000; solveRound(st, now); now += 10000; game.tick(st, now); }
  return now;
}

console.log('Le Complice');

test('meta, sanitizeConfig, banques', () => {
  assert.strictEqual(game.id, 'complice'); assert.strictEqual(game.min, 2); assert.strictEqual(game.max, 2); assert.deepStrictEqual(game.modes, ['coop']);
  const c = game.sanitizeConfig({ variant: 'zz', duree: 'q', hints: 'w' });
  assert.deepStrictEqual([c.variant, c.duree, c.hints], ['mix', 'normale', 'normal']);
  assert.strictEqual(game.sanitizeConfig({ hints: 'serre', variant: 'dessin' }).hints, 'serre');
  const B = game.content;
  assert(B.WORDS.length >= 40 && B.DRAW.length >= 40);
  const seen = new Set();
  for (const d of B.DRAW) { assert(d.rows.length === 5 && d.rows.every(r => /^[#.]{5}$/.test(r)), d.name); const k = d.rows.join(); assert(!seen.has(k), 'doublon ' + d.name); seen.add(k); assert(d.rows.join('').includes('#')); }
  for (const w of B.WORDS) { assert(w.tags.length >= 1 && w.tags.every(t => B.TAGS[t])); }
});

for (const variant of ['mots', 'grille', 'dessin', 'mix']) {
  test('partie complète gagnée (' + variant + ')', () => {
    const st = mk({ variant, duree: 'courte' }, 30 + variant.length);
    assert.strictEqual(st.plan.length, 4);
    playAll(st, 1000);
    assert(st.over && st.win === true);
    const v = game.view(st, null, 9e5);
    assert.strictEqual(v.over, true); assert.strictEqual(v.result.win, true); assert.strictEqual(st.done, 4); assert(v.history.length === 4);
  });
}

test('les rôles alternent à chaque manche, durée longue = 9 manches', () => {
  const st = mk({ duree: 'longue' }, 2); assert.strictEqual(st.plan.length, 9);
  const gs = []; let now = 1000;
  while (!st.over) { gs.push(st.r.guide); now = toPlay(st, now); solveRound(st, now); now += 10000; game.tick(st, now); }
  for (let i = 1; i < gs.length; i++) assert.notStrictEqual(gs[i], gs[i - 1]);
  assert.strictEqual(new Set(st.plan).size, 3);
});

test('mots : guide sans accès aux boutons du partenaire, 2 mauvais essais = échec', () => {
  const st = mk({ variant: 'mots', duree: 'courte' }, 4); let now = toPlay(st, 1000);
  const r = st.r, wrong = [0, 1, 2].find(i => i !== r.target);
  assert(game.act(st, r.guide, { a: 'sel', i: 0 }, now).error);
  assert(game.act(st, r.partner, { a: 'hint', h: r.opts[0].id }, now).error);
  assert(game.act(st, r.partner, { a: 'confirm' }, now).error);
  game.act(st, r.partner, { a: 'sel', i: wrong }, now); game.act(st, r.partner, { a: 'confirm' }, now);
  assert.strictEqual(r.wrong, 1); assert.strictEqual(st.phase, 'play'); assert(game.act(st, r.partner, { a: 'sel', i: wrong }, now).error);
  const w2 = [3, 4, 5].find(i => i !== r.target);
  game.act(st, r.partner, { a: 'sel', i: w2 }, now); game.act(st, r.partner, { a: 'confirm' }, now);
  assert.strictEqual(st.phase, 'result'); assert.strictEqual(r.ok, false);
});

test('budget d\'indices : limité, pas de doublon, id inconnu refusé', () => {
  const st = mk({ variant: 'grille', hints: 'serre' }, 6); const now = toPlay(st, 1000), r = st.r;
  assert.strictEqual(r.hmax, 2);
  assert(game.act(st, r.guide, { a: 'hint', h: 'nope' }, now).error);
  assert.strictEqual(game.act(st, r.guide, { a: 'hint', h: r.opts[0].id }, now), undefined);
  assert(game.act(st, r.guide, { a: 'hint', h: r.opts[0].id }, now).error);
  game.act(st, r.guide, { a: 'hint', h: r.opts[1].id }, now);
  assert(game.act(st, r.guide, { a: 'hint', h: r.opts[2].id }, now).error);
  assert.strictEqual(game.view(st, null, now).hintsLeft, 0);
});

test('grille : les indices proposés sont tous vrais et le repère bloque la sélection', () => {
  for (let s = 1; s < 25; s++) {
    const st = mk({ variant: 'grille' }, s); const r = st.r;
    assert(r.opts.length >= 8);
    assert(!r.L.some(l => l.r * 5 + l.c === r.tIdx));
    const T = { r: Math.floor(r.tIdx / 5), c: r.tIdx % 5 };
    for (const o of r.opts) {
      const m = /^(Sur la même ligne|Dans la même colonne|Juste à côté|Loin|Plus haut|Plus bas|À gauche|À droite)/.exec(o.text);
      if (!m) continue;
      const l = r.L.find(x => o.text.includes(x.e)); assert(l);
      const d = Math.max(Math.abs(T.r - l.r), Math.abs(T.c - l.c));
      const ok = { 'Sur la même ligne': T.r === l.r, 'Dans la même colonne': T.c === l.c, 'Juste à côté': d === 1, 'Loin': d >= 3, 'Plus haut': T.r < l.r, 'Plus bas': T.r > l.r, 'À gauche': T.c < l.c, 'À droite': T.c > l.c }[m[1]];
      assert(ok, 'indice faux : ' + o.text);
    }
  }
  const st = mk({ variant: 'grille' }, 3); const now = toPlay(st, 1000);
  assert(game.act(st, st.r.partner, { a: 'sel', i: st.r.L[0].r * 5 + st.r.L[0].c }, now).error);
});

test('dessin : indices exacts, tolérance 2 cases, expiration = validation automatique', () => {
  const st = mk({ variant: 'dessin', duree: 'courte' }, 8); let now = toPlay(st, 1000), r = st.r;
  for (const o of r.opts) if (o.id === 'tot') assert(o.text.startsWith(r.cellsOn.length + ' '));
  for (const i of r.cellsOn.slice(0, -2)) game.act(st, r.partner, { a: 'sel', i }, now);
  game.act(st, r.partner, { a: 'confirm' }, now);
  assert.strictEqual(r.mism, 2); assert.strictEqual(r.ok, true);
  now += 10000; game.tick(st, now); now = toPlay(st, now); r = st.r;
  now += 200000; game.tick(st, now);
  assert.strictEqual(st.phase, 'result'); assert.strictEqual(r.ok, false); assert.strictEqual(r.mism, r.cellsOn.length);
});

test('défaite : toutes les manches expirent', () => {
  const st = mk({ duree: 'courte' }, 5); let now = 1000, g = 0;
  while (!st.over && g++ < 60) { now += 200000; game.tick(st, now); }
  assert(st.over && st.win === false && st.done === 0);
  const v = game.view(st, null, now); assert.strictEqual(v.result.win, false); assert(v.result.stats.length >= 3);
});

test('déconnexion du guide : le partenaire peut jouer, la partie ne bloque pas', () => {
  const st = mk({ variant: 'mots', duree: 'courte' }, 9); let now = toPlay(st, 1000);
  game.presence(st, st.r.guide, false, now);
  game.act(st, st.r.partner, { a: 'sel', i: st.r.target }, now); game.act(st, st.r.partner, { a: 'confirm' }, now);
  assert.strictEqual(st.r.ok, true);
  let g = 0; while (!st.over && g++ < 60) { now += 200000; game.tick(st, now); }
  assert(st.over);
});

test('actions invalides', () => {
  const st = mk({}, 4);
  assert(game.act(st, 'a', { a: 'hint', h: 'x' }, 1000).error, 'pas pendant l\'intro');
  const now = toPlay(st, 1000);
  assert(game.act(st, 'zzz', { a: 'sel', i: 0 }, now).error); assert(game.act(st, st.r.partner, null, now).error);
  assert(game.act(st, st.r.partner, { a: 'sel', i: 999 }, now).error); assert(game.act(st, st.r.partner, { a: 'zzz' }, now).error);
  assert(game.act(st, st.r.guide, { a: 'confirm' }, now).error);
});

test('secrets : la cible n\'apparaît jamais sur la vue écran ni chez le partenaire', () => {
  const kinds = new Set();
  for (let s = 1; s < 60; s++) {
    const st = mk({ duree: 'longue' }, s);
    for (let k = 0; k < 3 && !st.over; k++) {
      const now = toPlay(st, 1000 + k * 1e6), r = st.r; kinds.add(r.type);
      for (const id of [null, r.partner]) {
        const v = game.view(st, id, now), js = JSON.stringify(v);
        assert(!('secret' in v) && !('opts' in v), 'secret/opts exposés');
        assert(!js.includes('"cells"') && !js.includes('"target"'), 'cible exposée ' + r.type);
      }
      assert(game.view(st, r.guide, now).secret);
      if (r.type === 'mots') assert.strictEqual(game.view(st, r.guide, now).secret.word, r.board[r.target]);
      solveRound(st, now + 10, 0); game.tick(st, now + 1e5 + 1);
    }
  }
  assert.strictEqual(kinds.size, 3);
});

test('rejouabilité : seeds différents => contenus différents ; _seen évite les répétitions', () => {
  const sig = st => st.r.type + (st.r.word || st.r.name || st.r.tIdx) + st.plan.join();
  assert.notStrictEqual(sig(mk({ variant: 'mots' }, 1)), sig(mk({ variant: 'mots' }, 2)));
  const g1 = game.create(P, { variant: 'mots', duree: 'longue' }, 0, mulberry32(1));
  const words1 = new Set(); let now = 0;
  while (!g1.over) { words1.add(g1.r.word); now += 200000; game.tick(g1, now); now += 200000; game.tick(g1, now); now += 10000; game.tick(g1, now); }
  assert.strictEqual(words1.size, 9);
  const g2 = game.create(P, { variant: 'mots', duree: 'longue', _seen: g1.seen }, 0, mulberry32(1));
  assert(!words1.has(g2.r.word), 'mot déjà joué');
  const d1 = game.create(P, { variant: 'dessin', duree: 'longue' }, 0, mulberry32(1)), d2 = game.create(P, { variant: 'dessin', duree: 'longue', _seen: d1.seen }, 0, mulberry32(1));
  assert.notStrictEqual(d1.r.name, d2.r.name);
});

test('client chargeable en Node : toutes phases/rôles, sans undefined', () => {
  global.window = {};
  require('../public/js/games/complice.js');
  const m = window.KOMBO.games.complice;
  assert(Array.isArray(m.howto) && m.howto.length >= 3 && m.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ctx = (id, isScreen) => ({ me: id ? { id, name: id } : null, isScreen, players: P, name: i => esc(i === 'a' ? '<b>Al</b>' : 'Bob'), av: i => '<i class="av">' + i + '</i>', esc, teamName: () => 'x', now: () => 0, tone() {}, buzz() {} });
  const chk = h => { assert(typeof h === 'string' && h.length > 40); assert(!h.includes('undefined') && !h.includes('[object') && !h.includes('NaN'), h.slice(0, 500)); assert(!h.includes('<b>Al</b>')); };
  const all = (st, now) => { for (const id of [null, 'a', 'b']) { const v = game.view(st, id, now); chk(id ? m.pad(v, ctx(id)) : m.screen(v, ctx(null, true))); } };
  for (const variant of ['mots', 'grille', 'dessin']) {
    const st = mk({ variant, duree: 'courte' }, 17); let now = 1000;
    while (!st.over) {
      all(st, now); now = toPlay(st, now); all(st, now);
      const r = st.r; game.act(st, r.guide, { a: 'hint', h: r.opts[0].id }, now);
      game.act(st, r.partner, { a: 'sel', i: 1 }, now); all(st, now);
      game.act(st, r.partner, { a: 'confirm' }, now); all(st, now);
      now += 100000; game.tick(st, now); all(st, now); now += 10000; game.tick(st, now);
    }
    all(st, now); chk(m.resultExtra(game.view(st, null, now), ctx(null, true)));
  }
});

console.log('Tous les tests Complice passent.');

'use strict';
const assert = require('assert');
const game = require('../games/synchro.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function test(name, fn) { try { fn(); console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = [{ id: 'a', name: 'Alice', team: null }, { id: 'b', name: 'Bob', team: null }];
const mk = (cfg, seed) => game.create(P, Object.assign({ mode: 'coop' }, cfg || {}), 1000, mulberry32(seed || 3));
const total = st => st.rounds.length;

console.log('Synchro');

test('meta & sanitizeConfig', () => {
  assert.strictEqual(game.id, 'synchro'); assert.strictEqual(game.min, 2); assert.strictEqual(game.max, 2);
  assert.deepStrictEqual(game.modes, ['coop']);
  const c = game.sanitizeConfig({ variant: 'xx', duree: 'zz' });
  assert.strictEqual(c.variant, 'mix'); assert.strictEqual(c.duree, 'normale');
  assert.strictEqual(game.sanitizeConfig({ variant: 'couleurs', duree: 'longue' }).variant, 'couleurs');
  assert.strictEqual(game.sanitizeConfig(null).duree, 'normale');
  assert(game.sanitizeConfig({ _seen: { mots: [1, 'x', 9999, 2] } })._seen.mots.length === 2);
});

test('banques de contenu : 40+ éléments, 6 options', () => {
  const c = game.content;
  assert(c.MOTS.length >= 40 && c.PENSEES.length >= 40 && c.COULEURS_Q.length >= 40 && c.CHIFFRES.length >= 40);
  for (const x of c.MOTS.concat(c.PENSEES)) assert.strictEqual(x.split('|')[1].split(',').length, 6, x);
});

for (const variant of ['mots', 'couleurs', 'chiffres', 'pensees', 'mix']) {
  test('partie complète parfaite (' + variant + ') : victoire, durée 7 manches', () => {
    const st = mk({ variant, duree: 'courte' }, 11);
    assert.strictEqual(total(st), 7);
    let now = 1000, guard = 0;
    while (!st.over && guard++ < 100) {
      const vs = game.view(st, null, now);
      assert.strictEqual(vs.phase, 'choose');
      assert(vs.opts.length >= 4);
      const va = game.view(st, 'a', now), vb = game.view(st, 'b', now);
      assert.strictEqual(va.opts.length, vb.opts.length);
      const target = st.cur.opts.length - 1;
      now += 3000;
      assert.strictEqual(game.act(st, 'a', { a: 'pick', o: target }, now), undefined);
      assert.strictEqual(st.phase, 'choose');
      now += 1000;
      assert.strictEqual(game.act(st, 'b', { a: 'pick', o: String(target) }, now), undefined);
      assert.strictEqual(st.phase, 'reveal');
      assert.strictEqual(game.view(st, null, now).reveal.match, true);
      now += 20000; game.tick(st, now);
    }
    assert(st.over && st.win === true);
    const v = game.view(st, null, now);
    assert.strictEqual(v.over, true); assert.strictEqual(v.result.win, true);
    assert.strictEqual(st.matches, 7); assert(v.result.stats.length >= 3); assert(v.history.length === 7);
    assert(st.score > 700);
  });
}

test('défaite : aucun accord', () => {
  const st = mk({ duree: 'courte' }, 5); let now = 1000;
  while (!st.over) {
    game.act(st, 'a', { a: 'pick', o: 0 }, now); game.act(st, 'b', { a: 'pick', o: 1 }, now);
    assert.strictEqual(st.last.match, false);
    now += 30000; game.tick(st, now);
  }
  assert.strictEqual(st.win, false); assert.strictEqual(st.bond, 0);
  assert.strictEqual(game.view(st, null, now).result.win, false);
});

test('expiration du temps : manche ratée, la partie avance seule', () => {
  const st = mk({ duree: 'courte' }, 8); let now = 1000, n = 0;
  game.act(st, 'a', { a: 'pick', o: 0 }, now);
  while (!st.over && n++ < 100) { now += 25000; game.tick(st, now); }
  assert(st.over); assert.strictEqual(st.matches, 0);
  assert.strictEqual(st.history[0].c[1], null);
});

test('déconnexion : la manche se résout quand le joueur connecté a choisi', () => {
  const st = mk({}, 9); let now = 1000;
  game.presence(st, 'b', false, now);
  assert.strictEqual(st.phase, 'choose');
  game.act(st, 'a', { a: 'pick', o: 2 }, now);
  assert.strictEqual(st.phase, 'reveal'); assert.strictEqual(st.last.match, false);
  now += 20000; game.tick(st, now); assert.strictEqual(st.phase, 'choose');
  game.presence(st, 'b', true, now);
  assert.strictEqual(game.view(st, null, now).locked[1].connected, true);
});

test('actions invalides', () => {
  const st = mk({}, 4); const now = 1000;
  assert(game.act(st, 'zzz', { a: 'pick', o: 0 }, now).error);
  assert(game.act(st, 'a', { a: 'pick', o: 99 }, now).error);
  assert(game.act(st, 'a', { a: 'pick', o: 'x' }, now).error);
  assert(game.act(st, 'a', { a: 'nope' }, now).error);
  assert(game.act(st, 'a', null, now).error);
  game.act(st, 'a', { a: 'pick', o: 0 }, now); game.act(st, 'b', { a: 'pick', o: 0 }, now);
  assert(game.act(st, 'a', { a: 'pick', o: 1 }, now).error, 'pas de choix pendant la révélation');
});

test('changement de choix possible avant la révélation', () => {
  const st = mk({}, 4); game.act(st, 'a', { a: 'pick', o: 0 }, 1000); game.act(st, 'a', { a: 'pick', o: 3 }, 1100);
  assert.strictEqual(game.view(st, 'a', 1200).mine, 3);
});

test('secrets : la vue écran et la vue du partenaire ne montrent pas les choix avant révélation', () => {
  const st = mk({ variant: 'mots' }, 12); const now = 1000;
  game.act(st, 'a', { a: 'pick', o: 4 }, now);
  const vs = game.view(st, null, now), vb = game.view(st, 'b', now), va = game.view(st, 'a', now);
  for (const v of [vs, vb]) {
    const s = JSON.stringify(v);
    assert(!('mine' in v) || v.mine === null); assert(!('reveal' in v));
    assert(!s.includes('"picks"') && !s.includes('"lockAt"') && !s.includes('"history"'));
  }
  assert.strictEqual(va.mine, 4);
  assert.strictEqual(vs.locked[0].done, true); // seule l'info « a choisi » est publique
  assert(!('mine' in vs));
});

test('rejouabilité : seeds différents => contenus différents ; _seen évite les répétitions', () => {
  const a = mk({ variant: 'mots' }, 1).rounds.map(r => r.prompt).join('|');
  const b = mk({ variant: 'mots' }, 2).rounds.map(r => r.prompt).join('|');
  assert.notStrictEqual(a, b);
  const seen = game.sanitizeConfig({})._seen;
  const g1 = game.create(P, { variant: 'mots', duree: 'longue', _seen: seen }, 0, mulberry32(1));
  const used = new Set(g1.rounds.map(r => r.prompt));
  assert.strictEqual(used.size, 14);
  const g2 = game.create(P, { variant: 'mots', duree: 'longue', _seen: g1.seen }, 0, mulberry32(1));
  for (const r of g2.rounds) assert(!used.has(r.prompt), 'répétition malgré _seen : ' + r.prompt);
  // banque épuisée => remise à zéro sans planter
  let sn = g2.seen; for (let i = 0; i < 4; i++) sn = game.create(P, { variant: 'mots', duree: 'longue', _seen: sn }, 0, mulberry32(i)).seen;
});

test('ordre des options différent selon le joueur (pas de biais de position)', () => {
  let diff = 0;
  for (let s = 1; s < 10; s++) { const st = mk({}, s); if (st.cur.order.a.join() !== st.cur.order.b.join()) diff++; }
  assert(diff > 5);
});

test('client chargeable en Node, rendu sans undefined, noms échappés', () => {
  global.window = {};
  require('../public/js/games/synchro.js');
  const m = window.KOMBO.games.synchro;
  assert(Array.isArray(m.howto) && m.howto.length >= 3 && m.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ctx = (id, isScreen) => ({ me: id ? { id, name: id } : null, isScreen, players: P, name: i => esc(i === 'a' ? '<b>Al</b>' : 'Bob'), av: i => '<i class="av">' + i + '</i>', esc, teamName: () => 'x', now: () => 0, tone() {}, buzz() {} });
  const st = mk({ variant: 'mix', duree: 'courte' }, 21); let now = 1000;
  const chk = h => { assert(typeof h === 'string' && h.length > 50); assert(!h.includes('undefined') && !h.includes('[object') && !h.includes('NaN'), h.slice(0, 400)); assert(!h.includes('<b>Al</b>')); };
  while (!st.over) {
    chk(m.screen(game.view(st, null, now), ctx(null, true)));
    chk(m.pad(game.view(st, 'a', now), ctx('a')));
    game.act(st, 'a', { a: 'pick', o: 1 }, now);
    chk(m.pad(game.view(st, 'b', now), ctx('b')));
    game.act(st, 'b', { a: 'pick', o: st.cur.opts.length - 1 }, now);
    chk(m.screen(game.view(st, null, now), ctx(null, true))); chk(m.pad(game.view(st, 'a', now), ctx('a')));
    now += 30000; game.tick(st, now);
  }
  const v = game.view(st, null, now);
  chk(m.screen(v, ctx(null, true))); chk(m.pad(game.view(st, 'a', now), ctx('a'))); chk(m.resultExtra(v, ctx(null, true)));
});

console.log('Tous les tests Synchro passent.');

'use strict';
const assert = require('assert');
const game = require('../games/scenario.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null }));
const mk = (n, cfg, seed) => game.create(P(n), Object.assign({ mode: 'solo' }, cfg), 1000, mulberry32(seed || 3));

console.log('Le Scénario');

test('banques : 40+ propositions par genre, 40+ rebondissements', () => {
  const c = game.content;
  assert(c.TWISTS.length >= 40);
  for (const g of Object.keys(c.PROPS)) { const n = c.PROPS[g].ouv.length + c.PROPS[g].mid.length + c.PROPS[g].fin.length; assert(n >= 24, g); }
  assert(Object.values(c.PREMISES).flat().length >= 24);
});

test('sanitizeConfig & durées', () => {
  const s = game.sanitizeConfig({ genre: 'xx', duree: 'zz', chaos: 'q' });
  assert.strictEqual(s.genre, 'mix'); assert.strictEqual(s.duree, 'normale'); assert.strictEqual(s.chaos, 'normal');
  assert.strictEqual(mk(3, { duree: 'courte' }).acts, 2);
  assert.strictEqual(mk(3, { duree: 'longue' }).acts, 4);
});

test('filtre du texte libre', () => {
  assert(game.cleanFree('quel connard').error);
  assert(game.cleanFree('c0nn4rd').error);
  assert(game.cleanFree('merrrde alors').error);
  assert(game.cleanFree('va sur http://x.com').error);
  assert(game.cleanFree('ab').error);
  assert(game.cleanFree(42).error);
  assert.strictEqual(game.cleanFree('le concombre contourne').text, 'Le concombre contourne.');
  const t = game.cleanFree('<script>alert(1)</script> ' + 'x'.repeat(100)).text;
  assert(!/[<>]/.test(t) && t.length <= 62);
});

function playAct(st, now, free) {
  // écrit 4 phrases
  for (let k = 0; k < 4; k++) {
    assert.strictEqual(st.phase, 'write');
    const w = st.writer;
    assert.strictEqual(game.act(st, w, free && k % 2 ? { a: 'free', t: 'Une phrase libre ' + k } : { a: 'prop', i: 0 }, now), undefined);
  }
}

test('partie complète : écriture, rebondissements, votes, lecture, résultat', () => {
  const st = mk(4, { duree: 'normale', chaos: 'fou' });
  let now = 1000;
  const writers = [];
  for (let act = 0; act < 3; act++) {
    for (let k = 0; k < 4; k++) {
      assert.strictEqual(st.phase, 'write');
      writers.push(st.writer);
      const other = st.players.find(p => p.id !== st.writer).id;
      assert(game.act(st, other, { a: 'prop', i: 0 }, now).error, 'pas ton tour');
      assert(game.act(st, st.writer, { a: 'prop', i: 9 }, now).error);
      assert(game.act(st, st.writer, { a: 'free', t: 'grosse merde' }, now).error);
      const vNull = JSON.stringify(game.view(st, null, now));
      assert(!vNull.includes(st.props[0]) || st.story.some(s => s.text === st.props[0]), 'propositions non exposées');
      assert(!game.view(st, other, now).me.props, 'props privées');
      assert(game.view(st, st.writer, now).me.props.length === 4);
      game.act(st, st.writer, k === 1 ? { a: 'free', t: 'Le <b>chat</b> sourit' } : { a: 'prop', i: k }, now);
      now += 5000;
    }
    assert.strictEqual(st.phase, 'vote');
    // auteurs masqués pendant le vote
    const vv = game.view(st, null, now);
    assert(vv.story.filter(s => s.k === 's' && s.act === act).every(s => s.by === undefined));
    for (const p of st.players) {
      const mine = game.view(st, p.id, now).me.own;
      const target = st.voteOpts.find(id => !mine.includes(id));
      if (mine.length) assert(game.act(st, p.id, { a: 'vote', s: mine[0] }, now).error, 'pas pour soi');
      assert.strictEqual(game.act(st, p.id, { a: 'vote', s: target }, now), undefined);
    }
    assert.strictEqual(st.phase, 'voted');
    assert(game.view(st, null, now).voteResult);
    now += 8000; assert(game.tick(st, now));
  }
  assert.strictEqual(st.phase, 'read');
  assert(st.twists >= 3, 'rebondissements injectés');
  assert(new Set(writers).size === 4, 'tout le monde écrit');
  const mid = game.view(st, null, now); assert(!mid.over);
  now += 100000; assert(game.tick(st, now));
  const v = game.view(st, null, now);
  assert(v.over && v.result.ranking.length === 4 && v.story.length >= 15 && v.best);
  assert(v.story.some(s => s.text === 'Le chat sourit.'), 'texte libre nettoyé');
  assert(game.act(st, 'p0', { a: 'prop', i: 0 }, now).error);
});

test('temps écoulé : phrase automatique, pas de blocage ; déconnexion du rédacteur', () => {
  const st = mk(3, { duree: 'courte', chaos: 'calme' });
  let now = 1000, guard = 0;
  const w0 = st.writer;
  game.presence(st, w0, false, now);
  assert(st.endsAt <= now + 3000);
  game.presence(st, 'p0', false, now); game.presence(st, 'p1', false, now); game.presence(st, 'p2', false, now);
  while (!st.over && guard++ < 500) { now += 45000; game.tick(st, now); }
  assert(st.over && st.autos > 0);
  assert(game.view(st, null, now).result.stats.length === 4);
});

test('vote : un seul votant restant + déconnexion résout', () => {
  const st = mk(3, { duree: 'courte' });
  let now = 1000;
  playAct(st, now, true);
  assert.strictEqual(st.phase, 'vote');
  game.presence(st, 'p2', false, now);
  const t0 = st.voteOpts.find(id => st.story.find(x => x.id === id).by !== 'p0');
  game.act(st, 'p0', { a: 'vote', s: t0 }, now);
  assert.strictEqual(st.phase, 'vote');
  const t1 = st.voteOpts.find(id => st.story.find(x => x.id === id).by !== 'p1');
  game.act(st, 'p1', { a: 'vote', s: t1 }, now);
  assert.strictEqual(st.phase, 'voted');
});

test('rejouabilité : _seen évite les répétitions, contenus différents', () => {
  const seen = { props: [], tw: [], prem: [] };
  const prem = [];
  for (let i = 0; i < 4; i++) { const st = game.create(P(3), { duree: 'courte', _seen: seen }, 0, mulberry32(50 + i)); prem.push(st.story[0].text); }
  assert.strictEqual(new Set(prem).size, 4, 'ouvertures distinctes');
  assert(seen.props.length >= 4 * 4 && seen.prem.length === 4);
  const a = game.create(P(3), {}, 0, mulberry32(1)), b = game.create(P(3), {}, 0, mulberry32(2));
  assert.notStrictEqual(a.story[0].text + a.props.join(), b.story[0].text + b.props.join());
});

test('client : chargeable, rendu sain, nom échappé', () => {
  global.window = {};
  require('../public/js/games/scenario.js');
  const C = global.window.KOMBO.games.scenario;
  assert(C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = mk(3, { chaos: 'fou' }, 8);
  st.byId.p1.name = evil; st.players[1].name = evil;
  const players = st.players.map(p => ({ id: p.id, name: p.name, avatar: 'x', connected: true }));
  const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc((players.find(p => p.id === i) || {}).name), av: () => '<span class="av">x</span>', esc, teamName: () => '', now: () => 0, tone() {}, buzz() {} });
  const check = (h, l) => { assert(typeof h === 'string' && h.length > 80, l); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]); assert(!h.includes('<img src=x'), l + ' non échappé'); };
  const snap = now => { const vs = game.view(st, null, now); check(C.screen(vs, mkCtx(null)), 'screen ' + vs.phase); for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + vs.phase); C.onView(null, vs, mkCtx(null)); };
  let now = 1000;
  snap(now);
  let guard = 0;
  while (!st.over && guard++ < 200) {
    if (st.phase === 'write') { game.act(st, st.writer, { a: 'free', t: evil + ' ok' }, now); }
    else if (st.phase === 'vote') { for (const p of st.players) { const t = st.voteOpts.find(id => !game.view(st, p.id, now).me.own.includes(id)); game.act(st, p.id, { a: 'vote', s: t }, now); } }
    snap(now);
    now += 100000; game.tick(st, now); snap(now);
  }
  const ex = C.resultExtra(game.view(st, null, now), mkCtx(null)); check(ex, 'resultExtra');
  const h = C.pad(game.view(st, st.writer, 1000), mkCtx(st.writer));
  assert(h.length > 0);
});

console.log(`\n${passed} tests OK`);

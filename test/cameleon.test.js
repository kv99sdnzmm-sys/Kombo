'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/cameleon.js');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function test(name, fn) {
  try { fn(); console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); }
}
const mk = (n, cfg, seed) => game.create(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i })), Object.assign({ mode: 'solo' }, cfg || {}), 1000, mulberry32(seed || 5));

// force une règle sur la question courante (état prêt à répondre)
function setup(n, rule, seed) {
  const st = mk(n, { pack: 'culture' }, seed);
  game.tick(st, st.endsAt);               // fin de la présentation de règle
  assert.strictEqual(st.phase, 'ask');
  st.rule = rule;
  return st;
}
const good = st => st.deck[st.qi].ans;
const bad = st => (good(st) + 1) % 4;

console.log('Le Caméléon');

test('meta, sanitizeConfig, longueurs', () => {
  assert.strictEqual(game.id, 'cameleon'); assert.strictEqual(game.min, 3); assert.strictEqual(game.max, 10);
  assert.strictEqual(game.sanitizeConfig({ length: 'long' }).questions, 28);
  assert.strictEqual(game.sanitizeConfig({ length: 'short' }).questions, 12);
  const c = game.sanitizeConfig({ pack: 'zzz', chaos: 'wild', length: 'x' });
  assert.strictEqual(c.pack, 'mix'); assert.strictEqual(c.chaos, 'wild'); assert.strictEqual(c.questions, 18);
});

test('banques : 40+ questions culture, 40+ devinettes, 6 règles spéciales', () => {
  assert(game.CULTURE.length >= 40 && game.DEVIN.length >= 40);
  for (const r of game.CULTURE.concat(game.DEVIN)) { assert(r.length >= 5 && new Set(r.slice(1, 5)).size === 4, r[0]); }
  assert.strictEqual(Object.keys(game.RULES).length, 7);
});

test('partie complète, toutes les règles apparaissent, aucun secret en vue', () => {
  for (const pack of ['mix', 'culture', 'devinette', 'reflexe']) {
    const st = mk(4, { pack, length: 'long', chaos: 'wild' }, 21);
    let now = 1000, guard = 0; const rulesSeen = new Set();
    while (!st.over && guard++ < 2000) {
      if (st.phase === 'ask') {
        const s = JSON.stringify(game.view(st, null, now)); assert(!s.includes('"ans"'), 'ans fuit');
        for (const id of st.ids) assert(!JSON.stringify(game.view(st, id, now)).includes('"ans"'));
        rulesSeen.add(st.rule);
        st.ids.forEach((id, k) => game.act(st, id, { a: 'pick', i: k % 2 ? good(st) : bad(st) }, now += 300));
      } else now = Math.max(now, st.endsAt) + 1, game.tick(st, now);
    }
    assert(st.over, pack);
    assert(rulesSeen.size >= 5, pack + ' règles vues : ' + rulesSeen.size);
    const v = game.view(st, null, now);
    assert(v.over && v.result.ranking.length === 4 && v.result.stats.length && v.result.ranking[0].rank === 1);
    assert(game.isOver(st)); assert(game.act(st, 'p0', { a: 'pick', i: 0 }, now).error);
  }
});

test('règle normale : bonne réponse = 100 + bonus rapidité', () => {
  const st = setup(3, 'normal', 2);
  game.act(st, 'p0', { a: 'pick', i: good(st) }, st.startedAt);
  game.act(st, 'p1', { a: 'pick', i: bad(st) }, st.startedAt);
  game.tick(st, st.endsAt);
  assert.strictEqual(st.reveal.deltas.p0, 150); assert.strictEqual(st.reveal.deltas.p1, 0); assert.strictEqual(st.reveal.deltas.p2, 0);
  assert(game.act(st, 'p0', { a: 'pick', i: 0 }, 0).error, 'plus de réponse hors question');
});

test('règle miroir : la case opposée est la bonne', () => {
  const st = setup(3, 'miroir', 3);
  const g = good(st);
  game.act(st, 'p0', { a: 'pick', i: g }, st.startedAt + st.dur - 1);       // réponse "normale" = fausse
  game.act(st, 'p1', { a: 'pick', i: 3 - g }, st.startedAt + st.dur - 1);   // opposée = juste
  game.tick(st, st.endsAt);
  assert.strictEqual(st.reveal.deltas.p0, 0); assert.strictEqual(st.reveal.deltas.p1, 100);
  assert.strictEqual(st.reveal.target, 3 - g);
});

test('règle lent : le plus lent juste gagne le plus', () => {
  const st = setup(3, 'lent', 4);
  game.act(st, 'p0', { a: 'pick', i: good(st) }, st.startedAt + 1000);
  game.act(st, 'p1', { a: 'pick', i: good(st) }, st.startedAt + 5000);
  game.act(st, 'p2', { a: 'pick', i: bad(st) }, st.startedAt + 8000);
  assert.strictEqual(st.phase, 'reveal');
  assert(st.reveal.deltas.p1 > st.reveal.deltas.p0 && st.reveal.deltas.p2 === 0);
});

test('règle double / risque / premier / rafle', () => {
  let st = setup(3, 'double', 5);
  game.act(st, 'p0', { a: 'pick', i: good(st) }, st.startedAt + st.dur - 1);
  game.tick(st, st.endsAt); assert.strictEqual(st.reveal.deltas.p0, 200);

  st = setup(3, 'risque', 6); st.scores.p1 = 100;
  game.act(st, 'p0', { a: 'pick', i: good(st) }, st.startedAt + st.dur - 1);
  game.act(st, 'p1', { a: 'pick', i: bad(st) }, st.startedAt + st.dur - 1);
  game.tick(st, st.endsAt); assert.strictEqual(st.reveal.deltas.p0, 150); assert.strictEqual(st.reveal.deltas.p1, -75);
  const st0 = setup(3, 'risque', 6);
  game.act(st0, 'p2', { a: 'pick', i: bad(st0) }, st0.startedAt); game.tick(st0, st0.endsAt);
  assert.strictEqual(st0.scores.p2, 0, 'score jamais négatif');

  st = setup(3, 'premier', 7); st.scores.p0 = 200;
  game.act(st, 'p0', { a: 'pick', i: good(st) }, st.startedAt);               // premier : pénalisé
  game.act(st, 'p1', { a: 'pick', i: good(st) }, st.startedAt + st.dur - 1);
  game.tick(st, st.endsAt);
  assert.strictEqual(st.reveal.deltas.p0, -50); assert.strictEqual(st.reveal.deltas.p1, 100); assert.strictEqual(st.scores.p0, 150);

  st = setup(3, 'rafle', 8);
  game.act(st, 'p0', { a: 'pick', i: bad(st) }, st.startedAt + 100);
  game.act(st, 'p1', { a: 'pick', i: good(st) }, st.startedAt + 200);
  assert.strictEqual(st.phase, 'reveal', 'la manche s\'arrête au premier bon');
  assert.strictEqual(st.reveal.deltas.p1, 250); assert.strictEqual(st.reveal.deltas.p0, 0);
});

test('actions invalides', () => {
  const st = setup(3, 'normal', 9);
  assert(game.act(st, 'zz', { a: 'pick', i: 1 }, 0).error);
  assert(game.act(st, 'p0', { a: 'x' }, 0).error);
  assert(game.act(st, 'p0', { a: 'pick', i: 7 }, 0).error);
  assert(game.act(st, 'p0', { a: 'pick', i: 'a' }, 0).error);
  assert.strictEqual(game.act(st, 'p0', { a: 'pick', i: 1 }, st.startedAt), undefined);
  assert(game.act(st, 'p0', { a: 'pick', i: 2 }, st.startedAt).error, 'réponse unique');
});

test('déconnexion : question résolue sans le joueur absent, partie jamais bloquée', () => {
  const st = setup(3, 'normal', 10);
  game.presence(st, 'p2', false, st.startedAt);
  game.act(st, 'p0', { a: 'pick', i: good(st) }, st.startedAt + 100);
  assert.strictEqual(st.phase, 'ask');
  game.act(st, 'p1', { a: 'pick', i: good(st) }, st.startedAt + 200);
  assert.strictEqual(st.phase, 'reveal');
  // personne ne joue : tout avance aux timers
  let t = st.endsAt, guard = 0;
  while (!st.over && guard++ < 500) { t += 30000; game.tick(st, t); }
  assert(st.over);
  game.presence(st, 'p2', true, t);
});

test('rejouabilité : decks différents, _seen évite les répétitions', () => {
  const seen = [], firsts = new Set();
  const ids = new Set();
  for (let g = 0; g < 3; g++) {
    const st = game.create([0, 1, 2].map(i => ({ id: 'p' + i, name: 'J' + i })), { mode: 'solo', pack: 'culture', length: 'short', _seen: seen }, 0, mulberry32(50 + g));
    firsts.add(st.deck[0].text);
    for (const q of st.deck) { if (!q.id) continue; assert(!ids.has(q.id), 'question déjà jouée ' + q.id); ids.add(q.id); }
  }
  assert(firsts.size >= 2);
  assert(seen.length === 36, 'mémoire alimentée ' + seen.length);
  const a = mk(3, {}, 1), b = mk(3, {}, 2);
  assert.notStrictEqual(JSON.stringify(a.deck.map(q => q.text)), JSON.stringify(b.deck.map(q => q.text)));
});

test('client chargeable, HTML sain, noms échappés', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/cameleon.js'));
  const C = global.window.KOMBO.games.cameleon;
  assert(C.howto.length >= 3 && C.howto.every(h => h.icon && h.title && h.text));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = game.create([0, 1, 2].map(i => ({ id: 'p' + i, name: i === 0 ? evil : 'J' + i })), { mode: 'solo', length: 'short' }, 1000, mulberry32(8));
  const players = st.players.map(p => ({ id: p.id, name: p.name, avatar: '🦊', connected: true }));
  const mkCtx = id => ({ me: null, players, isScreen: !id, esc, name: i => esc((players.find(p => p.id === i) || {}).name || '?'), av: i => '<span class="av">' + esc(i) + '</span>', teamName: () => '', now: () => 0, tone() {}, buzz() {} });
  const chk = (h, l) => { assert(h.length > 80, l); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{15}(undefined|\[object|NaN).{15}/) || [''])[0]); assert(!h.includes('<img src=x'), l); };
  let now = 1000, guard = 0, seenPh = new Set();
  while (!st.over && guard++ < 500) {
    seenPh.add(st.phase + st.rule);
    chk(C.screen(game.view(st, null, now), mkCtx(null)), 'screen ' + st.phase);
    for (const p of st.players) chk(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + st.phase);
    if (st.phase === 'ask') { game.act(st, 'p1', { a: 'pick', i: 0 }, now); chk(C.pad(game.view(st, 'p1', now), mkCtx('p1')), 'pad envoyé'); }
    now = st.endsAt + 1; game.tick(st, now);
  }
  chk(C.screen(game.view(st, null, now), mkCtx(null)), 'screen over');
  chk(C.pad(game.view(st, 'p0', now), mkCtx('p0')), 'pad over');
});

console.log('Tous les tests passent.');

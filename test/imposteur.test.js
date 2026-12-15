'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/imposteur.js');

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
const mk = (n, cfg, seed) => game.create(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i })), Object.assign({ mode: 'secret' }, cfg || {}), 1000, mulberry32(seed || 3));
const imps = st => st.ids.filter(id => st.roles[id] === 'imp');
const civs = st => st.ids.filter(id => st.roles[id] === 'civ');

function leak(st, now, words) {
  const s = JSON.stringify(game.view(st, null, now));
  for (const w of words) assert(!s.includes(w), 'fuite sur écran : ' + w);
  assert(!s.includes('"roles"') && !s.includes('"imps"'), 'fuite rôles');
}

// joue la partie jusqu'à la fin ; script = comportement des votes
function playAll(st, vote, now) {
  let guard = 0;
  while (!st.over && guard++ < 500) {
    const words = [st.word.civ].concat(st.word.imp ? [st.word.imp] : []);
    if (st.phase !== 'round') leak(st, now, words);
    switch (st.phase) {
      case 'reveal': for (const id of st.ids) game.act(st, id, { a: 'seen' }, now); break;
      case 'clues': game.act(st, st.order[st.turn % st.order.length], { a: 'done' }, now); break;
      case 'debate': for (const id of st.ids) game.act(st, id, { a: 'ready' }, now); break;
      case 'vote': for (const id of st.ids) game.act(st, id, { a: 'vote', p: vote(st, id) }, now); break;
      case 'guess': game.act(st, st.guess.by, { a: 'guess', i: st.choices.indexOf(st.word.civ) }, now); break;
      case 'round': for (const id of st.ids) game.act(st, id, { a: 'ready' }, now); break;
    }
  }
  assert(st.over, 'partie non terminée');
}

console.log("L'Imposteur");

test('meta, sanitizeConfig, longueurs', () => {
  assert.strictEqual(game.id, 'imposteur'); assert.deepStrictEqual(game.modes, ['secret']);
  assert.strictEqual(game.min, 4); assert.strictEqual(game.max, 10);
  const c = game.sanitizeConfig({ theme: 'bidon', length: 'long', impostors: 2, variant: 'blank' });
  assert.strictEqual(c.theme, 'mix'); assert.strictEqual(c.rounds, 5); assert.strictEqual(c.variant, 'blank'); assert.strictEqual(c.impostors, 2);
  assert.strictEqual(game.sanitizeConfig({ length: 'short' }).rounds, 2);
  assert.strictEqual(game.sanitizeConfig(null).length, 'normal');
});

test('banques : 6 thèmes, 40+ paires, mots distincts', () => {
  let total = 0;
  for (const t of Object.values(game.THEMES)) {
    total += t.pairs.length;
    for (const p of t.pairs) { const [a, b] = p.split('|'); assert(a && b && a !== b, p); }
  }
  assert(total >= 100, 'total ' + total);
  assert(Object.keys(game.THEMES).length >= 6);
});

test('partie complète : innocents trouvent toujours l\'imposteur', () => {
  const st = mk(6, { length: 'short' });
  assert.strictEqual(imps(st).length, 1);
  // mots : l'imposteur a un mot proche différent, personne d'autre
  const v0 = game.view(st, imps(st)[0], 1000), v1 = game.view(st, civs(st)[0], 1000);
  assert.notStrictEqual(v0.word, v1.word); assert.strictEqual(v1.word, st.word.civ);
  assert(!('blank' in v1) && !('blank' in v0), 'rien ne trahit le rôle dans la variante proche');
  playAll(st, (s, id) => { const i = s.roles[id] === 'imp' ? civs(s)[0] : imps(s)[0]; return i; }, 2000);
  const v = game.view(st, null, 3000);
  assert(v.over && v.result.ranking.length === 6 && v.result.stats.length && v.result.ranking[0].rank === 1);
  assert(game.isOver(st));
  assert(game.act(st, 'p0', { a: 'ready' }, 3000).error);
});

test('égalité : personne éliminé, imposteurs marquent', () => {
  const st = mk(5, { length: 'short' }, 9);
  for (const id of st.ids) game.act(st, id, { a: 'seen' }, 1100);
  for (let i = 0; i < 5; i++) game.act(st, st.order[st.turn], { a: 'done' }, 1200);
  assert.strictEqual(st.phase, 'debate');
  game.tick(st, 1000 + 999999);
  assert.strictEqual(st.phase, 'vote');
  const [a, b, c, d, e] = st.ids;
  game.act(st, a, { a: 'vote', p: b }, 5); game.act(st, b, { a: 'vote', p: a }, 5);
  game.act(st, c, { a: 'vote', p: a }, 5); game.act(st, d, { a: 'vote', p: b }, 5);
  assert(game.act(st, e, { a: 'vote', p: e }, 5).error, 'pas de vote pour soi');
  assert(game.act(st, e, { a: 'vote', p: 'zzz' }, 5).error);
  game.act(st, e, { a: 'vote', p: c }, 5);
  assert.strictEqual(st.phase, 'round');
  assert.strictEqual(st.last.tie, true); assert.strictEqual(st.last.eliminated, null); assert(!st.last.caught);
  for (const id of imps(st)) assert(st.last.deltas[id] >= 200);
});

test('imposteur démasqué : tentative de devinette', () => {
  const st = mk(5, { length: 'short' }, 4);
  const imp = imps(st)[0];
  playAll(st, (s, id) => id === imp ? civs(s)[0] : imp, 1500);
  assert(st.stats.caught >= 1);
  const st2 = mk(5, { length: 'short' }, 4);
  for (const id of st2.ids) game.act(st2, id, { a: 'seen' }, 1100);
  game.tick(st2, 2e6); game.tick(st2, 4e6);
  assert(['clues', 'debate', 'vote'].includes(st2.phase));
});

test('guess : réservé à l\'imposteur démasqué, vue des choix privée', () => {
  const st = mk(5, { length: 'short' }, 11);
  const imp = imps(st)[0];
  let now = 1000;
  for (const id of st.ids) game.act(st, id, { a: 'seen' }, now);
  while (st.phase === 'clues') game.act(st, st.order[st.turn % st.order.length], { a: 'done' }, now);
  for (const id of st.ids) game.act(st, id, { a: 'ready' }, now);
  assert.strictEqual(st.phase, 'vote');
  for (const id of st.ids) if (id !== imp) game.act(st, id, { a: 'vote', p: imp }, now);
  game.act(st, imp, { a: 'vote', p: civs(st)[0] }, now);
  assert.strictEqual(st.phase, 'guess');
  const sv = JSON.stringify(game.view(st, null, now));
  assert(!sv.includes(st.word.civ), 'mot vrai absent de l\'écran pendant guess');
  assert(game.view(st, imp, now).choices.includes(st.word.civ));
  assert.strictEqual(game.view(st, civs(st)[0], now).choices, undefined);
  assert(game.act(st, civs(st)[0], { a: 'guess', i: 0 }, now).error);
  assert(game.act(st, imp, { a: 'guess', i: 9 }, now).error);
  game.act(st, imp, { a: 'guess', i: st.choices.indexOf(st.word.civ) }, now);
  assert.strictEqual(st.phase, 'round'); assert(st.last.guess.ok); assert.strictEqual(st.last.deltas[imp], 150);
});

test('variante blanche + 2 imposteurs (8 joueurs)', () => {
  const st = mk(8, { variant: 'blank', impostors: 'auto', length: 'short' }, 5);
  assert.strictEqual(imps(st).length, 2);
  const v = game.view(st, imps(st)[0], 1000);
  assert.strictEqual(v.word, null); assert.strictEqual(v.blank, true);
  assert(game.view(st, null, 1000).word === undefined);
  playAll(st, (s, id) => id === 'p0' ? 'p1' : 'p0', 1500);
});

test('déconnexions : absents ignorés, timers par défaut, jamais bloqué', () => {
  const st = mk(5, { length: 'short' }, 8);
  game.presence(st, 'p0', false, 1100); game.presence(st, 'p1', false, 1100);
  for (const id of ['p2', 'p3', 'p4']) game.act(st, id, { a: 'seen' }, 1200);
  assert.strictEqual(st.phase, 'clues');
  // les orateurs absents sont sautés
  let now = 1300, guard = 0;
  while (st.phase === 'clues' && guard++ < 20) { now += 100; const sp = st.order[st.turn % 5]; if (st.connected[sp]) game.act(st, sp, { a: 'done' }, now); else game.tick(st, now); }
  assert.strictEqual(st.phase, 'debate');
  for (const id of ['p2', 'p3', 'p4']) game.act(st, id, { a: 'ready' }, now);
  assert.strictEqual(st.phase, 'vote');
  game.tick(st, now + 31000);       // personne ne vote : égalité par défaut
  assert.strictEqual(st.phase, 'round');
  assert.strictEqual(st.last.eliminated, null);
  // tout le monde déconnecté : la partie se termine quand même par les timers
  for (const id of st.ids) game.presence(st, id, false, now);
  let t = now; guard = 0;
  while (!st.over && guard++ < 400) { t += 20000; game.tick(st, t); }
  assert(st.over);
  game.presence(st, 'p0', true, t);
});

test('rejouabilité : mots différents d\'une partie à l\'autre, _seen respecté', () => {
  const seen = [];
  const words = new Set();
  for (let g = 0; g < 6; g++) {
    const st = game.create([0, 1, 2, 3, 4].map(i => ({ id: 'p' + i, name: 'J' + i })), { mode: 'secret', theme: 'food', length: 'long', _seen: seen }, 0, mulberry32(100 + g));
    words.add(st.word.civ);
  }
  assert(words.size >= 4, 'variété des mots');
  assert(seen.length >= 6);
  // dans une même partie, jamais deux fois la même paire
  const st = mk(5, { length: 'long', theme: 'jobs' }, 2);
  const pairs = new Set([st.word.civ + st.word.pairWord]);
  for (let r = 1; r < 5; r++) { st.phase = 'round'; st.endsAt = 0; game.tick(st, 1); pairs.add(st.word.civ + st.word.pairWord); }
  assert.strictEqual(pairs.size, 5);
  // imposteurs redistribués : tout le monde l'est avant de l'être deux fois
  const st3 = mk(5, { length: 'long' }, 6); const who = [imps(st3)[0]];
  for (let r = 1; r < 5; r++) { st3.phase = 'round'; st3.endsAt = 0; game.tick(st3, 1); who.push(imps(st3)[0]); }
  assert.strictEqual(new Set(who).size, 5);
});

test('client chargeable, HTML sain, noms échappés', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/imposteur.js'));
  const C = global.window.KOMBO.games.imposteur;
  assert(C.howto.length >= 3 && C.howto.every(h => h.icon && h.title && h.text));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = game.create([0, 1, 2, 3, 4].map(i => ({ id: 'p' + i, name: i === 0 ? evil : 'J' + i })), { mode: 'secret', length: 'short' }, 1000, mulberry32(5));
  const players = st.players.map(p => ({ id: p.id, name: p.name, avatar: '🦊', connected: true }));
  const mkCtx = id => ({ me: null, players, isScreen: !id, esc, name: i => esc((players.find(p => p.id === i) || {}).name || '?'), av: (i) => '<span class="av">' + esc(i) + '</span>', teamName: () => '', now: () => 0, tone() {}, buzz() {} });
  const chk = (h, l) => { assert(h.length > 80, l); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{15}(undefined|\[object|NaN).{15}/) || [''])[0]); assert(!h.includes('<img src=x'), l + ' non échappé'); };
  const snap = now => { chk(C.screen(game.view(st, null, now), mkCtx(null)), 'screen ' + st.phase); for (const p of st.players) chk(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + st.phase + p.id); };
  snap(1000);
  for (const id of st.ids) game.act(st, id, { a: 'seen' }, 1100); snap(1100);
  while (st.phase === 'clues') { snap(1200); game.act(st, st.order[st.turn % 5], { a: 'done' }, 1200); }
  snap(1300);
  for (const id of st.ids) game.act(st, id, { a: 'ready' }, 1300); snap(1300);
  const imp = imps(st)[0];
  for (const id of st.ids) if (id !== imp) game.act(st, id, { a: 'vote', p: imp }, 1400);
  game.act(st, imp, { a: 'vote', p: 'p1' === imp ? 'p2' : 'p1' }, 1400); snap(1400);
  game.act(st, imp, { a: 'guess', i: 0 }, 1500); snap(1500);
  playAll(st, (s, id) => id === 'p0' ? 'p1' : 'p0', 1600); snap(1700);
});

console.log('Tous les tests passent.');

'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/tueur.js');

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
const mk = (n, cfg, seed) => game.create(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i })), Object.assign({ mode: 'secret' }, cfg || {}), 0, mulberry32(seed || 4));
const R = (st, role, aliveOnly) => st.ids.filter(id => st.roles[id] === role && (!aliveOnly || st.alive[id]));
const alive = st => st.ids.filter(id => st.alive[id]);
const T = { now: 0 };
const go = (st, to) => { T.now = Math.max(T.now, to); game.tick(st, T.now); };
const toEnd = st => go(st, st.endsAt);

function startNight(st) { T.now = 0; for (const id of st.ids) game.act(st, id, { a: 'seen' }, T.now); assert.strictEqual(st.phase, 'night'); }
function passDay(st, voteFn) {   // dawn -> discuss -> vote -> verdict -> night (ou over)
  toEnd(st);                                       // fin de l'aube
  if (st.over) return;
  assert.strictEqual(st.phase, 'discuss');
  for (const id of alive(st)) game.act(st, id, { a: 'ready' }, T.now);
  assert.strictEqual(st.phase, 'vote');
  for (const id of alive(st)) { const t = voteFn(st, id); if (t) game.act(st, id, { a: 'vote', p: t }, T.now); }
  if (st.phase === 'vote') toEnd(st);
  if (st.phase === 'vote') toEnd(st);               // second tour éventuel
  assert.strictEqual(st.phase, 'verdict');
  toEnd(st);
}
function killNight(st, target) {
  for (const k of R(st, 'killer', true)) game.act(st, k, { a: 'kill', p: target }, T.now);
  go(st, st.endsAt);
}

const SECRET_WORDS = ['killer', 'detective', 'doctor', 'villager', '"roles":{', '"mates"', '"spec"', '"intel"'];
function leakCheck(st, label) {
  const s = JSON.stringify(game.view(st, null, T.now));
  for (const w of SECRET_WORDS) assert(!s.includes(w), label + ' fuite écran : ' + w);
  assert(!s.includes('"myPick"') && !s.includes('"picks"'));
}

console.log('Qui est le tueur ?');

test('meta, sanitizeConfig, durées', () => {
  assert.strictEqual(game.id, 'tueur'); assert.deepStrictEqual(game.modes, ['secret']);
  assert.strictEqual(game.min, 5); assert.strictEqual(game.max, 12);
  const c = game.sanitizeConfig({ setting: 'zzz', length: 'long', killers: 3, detective: false, revealRole: false });
  assert.strictEqual(c.setting, 'manoir'); assert.strictEqual(c.discussSec, 150); assert.strictEqual(c.killers, 3);
  assert.strictEqual(c.detective, false); assert.strictEqual(c.doctor, true); assert.strictEqual(c.revealRole, false);
  assert.strictEqual(game.sanitizeConfig({ length: 'short' }).discussSec, 60);
  assert.strictEqual(Object.keys(game.SETTINGS).length, 3);
});

test('répartition des rôles selon le nombre de joueurs et options', () => {
  for (let n = 5; n <= 12; n++) {
    const st = mk(n, {}, n);
    const k = R(st, 'killer').length;
    assert(k >= 1 && k < n / 2 && k === (n <= 7 ? 1 : n <= 10 ? 2 : 3), 'n=' + n + ' k=' + k);
    assert.strictEqual(R(st, 'detective').length, 1); assert.strictEqual(R(st, 'doctor').length, 1);
    assert.strictEqual(R(st, 'villager').length, n - k - 2);
  }
  let st = mk(6, { detective: false, doctor: false, killers: 2 });
  assert.strictEqual(R(st, 'killer').length, 1, 'borné à (n-1)/3');
  assert.strictEqual(R(st, 'villager').length, 5);
  st = mk(9, { killers: 3 }); assert.strictEqual(R(st, 'killer').length, 2, 'max (9-1)/3 = 2');
});

test('vues privées : le rôle n\'apparaît que sur la vue du joueur, jamais sur l\'écran', () => {
  const st = mk(7, { revealRole: false }, 3);
  leakCheck(st, 'roles');
  const k = R(st, 'killer')[0], d = R(st, 'detective')[0];
  assert.strictEqual(game.view(st, k, 0).role, 'killer'); assert.strictEqual(game.view(st, d, 0).role, 'detective');
  startNight(st);
  leakCheck(st, 'night');
  const sv = game.view(st, null, T.now);
  assert.strictEqual(sv.endsAt, undefined, 'pas de timer de nuit sur l\'écran');
  assert.strictEqual(sv.phase, 'night');
  // un villageois ne voit rien des actions
  const vil = R(st, 'villager')[0];
  game.act(st, k, { a: 'kill', p: vil }, 1);
  const vv = JSON.stringify(game.view(st, vil, 1));
  assert(!vv.includes('picks') && !vv.includes('mates'));
  assert.strictEqual(game.view(st, vil, 1).spec, undefined);
  // les actions de nuit des autres rôles sont refusées
  assert(game.act(st, vil, { a: 'kill', p: k }, 1).error);
  assert(game.act(st, d, { a: 'protect', p: d }, 1).error);
  assert(game.act(st, k, { a: 'kill', p: k }, 1).error);
});

test('partie : le village gagne en éliminant le tueur, fin propre', () => {
  const st = mk(6, {}, 8);
  const killer = R(st, 'killer')[0];
  startNight(st); leakCheck(st, 'n1');
  const doc = R(st, 'doctor')[0], det = R(st, 'detective')[0];
  const victim = R(st, 'villager')[0];
  game.act(st, killer, { a: 'kill', p: victim }, T.now);
  game.act(st, doc, { a: 'protect', p: det }, T.now);
  game.act(st, det, { a: 'inspect', p: killer }, T.now);
  assert.strictEqual(st.phase, 'night', 'durée minimale de nuit respectée');
  go(st, 16000);
  assert.strictEqual(st.phase, 'dawn'); assert(!st.alive[victim]);
  const dv = game.view(st, null, T.now);
  assert.strictEqual(dv.dawn.victim, victim);
  assert.strictEqual(game.view(st, det, T.now).intel[0].killer, true);
  assert.strictEqual(game.view(st, victim, T.now).spec.roles[killer], 'killer', 'le mort voit tout');
  assert(game.act(st, victim, { a: 'ready' }, T.now).error, 'un mort n\'agit plus');
  passDay(st, (s, id) => (id === killer ? R(s, 'villager', true)[0] : killer));
  assert(st.over && st.winner === 'village');
  const v = game.view(st, null, T.now);
  assert(v.result.win === true && v.result.ranking.length === 6 && v.result.stats.length && v.roles);
  assert(game.isOver(st)); assert(game.act(st, 'p0', { a: 'ready' }, T.now).error);
});

test('partie : les tueurs gagnent à parité', () => {
  const st = mk(5, { detective: false, doctor: false }, 12);
  startNight(st);
  const k = R(st, 'killer')[0];
  let guard = 0;
  while (!st.over && guard++ < 20) {
    if (st.phase === 'night') killNight(st, R(st, 'villager', true)[0]);
    else passDay(st, () => null);
  }
  assert(st.over && st.winner === 'killers');
  assert(game.view(st, null, T.now).result.win === false);
  assert(alive(st).includes(k));
});

test('médecin : sauvetage, pas deux fois de suite la même cible, tirage tueurs à égalité', () => {
  const st = mk(8, { killers: 2 }, 5);
  startNight(st);
  const [k1, k2] = R(st, 'killer'), doc = R(st, 'doctor')[0];
  const [a, b] = R(st, 'villager');
  game.act(st, k1, { a: 'kill', p: a }, T.now); game.act(st, k2, { a: 'kill', p: b }, T.now);
  game.act(st, doc, { a: 'protect', p: a }, T.now); game.act(st, doc, { a: 'protect', p: a }, T.now);
  go(st, st.endsAt);
  // égalité 1-1 : l'un des deux, au hasard, est ciblé ; s'il s'agit de a il est sauvé
  const dead = st.dead.map(d => d.id);
  assert(dead.length + (st.dawn.saved ? 1 : 0) === 1, 'une seule cible tranchée');
  assert(dead.every(d => d === b) && (st.dawn.saved ? !dead.length : true));
  if (st.dawn.saved) assert.strictEqual(game.view(st, doc, T.now).saved, true);
  toEnd(st);
  for (const id of alive(st)) game.act(st, id, { a: 'ready' }, T.now);
  for (const id of alive(st)) game.act(st, id, { a: 'vote', p: 'skip' }, T.now);
  assert.strictEqual(st.phase, 'verdict'); toEnd(st);
  if (!st.over) { assert.strictEqual(st.phase, 'night'); assert(game.act(st, doc, { a: 'protect', p: a }, T.now).error, 'même cible interdite'); }
});

test('égalités de vote : second tour, puis personne ; skip', () => {
  const st = mk(7, {}, 6);
  startNight(st); killNight(st, R(st, 'villager')[0]);
  toEnd(st); // dawn -> discuss
  for (const id of alive(st)) game.act(st, id, { a: 'ready' }, T.now);
  const [a, b, c, d, e, f] = alive(st);
  assert.strictEqual(alive(st).length, 6);
  // 3 voix pour a, 3 pour b
  game.act(st, a, { a: 'vote', p: b }, T.now); game.act(st, b, { a: 'vote', p: a }, T.now); game.act(st, c, { a: 'vote', p: a }, T.now);
  game.act(st, d, { a: 'vote', p: b }, T.now); game.act(st, e, { a: 'vote', p: a }, T.now);
  assert(game.act(st, f, { a: 'vote', p: f }, T.now).error);
  game.act(st, f, { a: 'vote', p: b }, T.now);
  assert.strictEqual(st.phase, 'vote'); assert(st.runoff); assert.deepStrictEqual(st.cands.slice().sort(), [a, b].sort());
  const rv = game.view(st, null, T.now); assert(rv.runoff && rv.cands.length === 2);
  assert(game.act(st, c, { a: 'vote', p: d }, T.now).error, 'second tour : seulement les ex æquo');
  // second tour : toujours égal => personne
  game.act(st, a, { a: 'vote', p: b }, T.now); game.act(st, b, { a: 'vote', p: a }, T.now);
  game.act(st, c, { a: 'vote', p: a }, T.now); game.act(st, d, { a: 'vote', p: b }, T.now);
  game.act(st, e, { a: 'vote', p: a }, T.now); game.act(st, f, { a: 'vote', p: b }, T.now);
  assert.strictEqual(st.phase, 'verdict'); assert.strictEqual(st.verdict.eliminated, null); assert(st.verdict.tie);
  assert(alive(st).length === 6);
  toEnd(st); assert.strictEqual(st.phase, 'night');
});

test('second tour tranché et vote « ne pas éliminer »', () => {
  const st = mk(7, {}, 7);
  startNight(st); killNight(st, R(st, 'villager')[0]); toEnd(st);
  for (const id of alive(st)) game.act(st, id, { a: 'ready' }, T.now);
  const [a, b, c, d, e, f] = alive(st);
  [[a, b], [b, a], [c, a], [d, b], [e, 'skip'], [f, 'skip']].forEach(([x, y]) => game.act(st, x, { a: 'vote', p: y }, T.now));
  assert(st.runoff, 'a:2 b:2 skip:2 => second tour');
  assert(st.cands.includes('skip'));
  [[a, b], [b, a], [c, a], [d, a], [e, a], [f, 'skip']].forEach(([x, y]) => game.act(st, x, { a: 'vote', p: y }, T.now));
  assert.strictEqual(st.phase, 'verdict'); assert.strictEqual(st.verdict.eliminated, a);
  assert(!st.alive[a]); assert(st.verdict.first && st.verdict.first.counts.skip === 2);
  // nouveau tour : skip majoritaire
  toEnd(st); killNight(st, alive(st).filter(id => st.roles[id] !== 'killer')[0]); toEnd(st);
  if (st.over) return;
  for (const id of alive(st)) game.act(st, id, { a: 'ready' }, T.now);
  for (const id of alive(st)) game.act(st, id, { a: 'vote', p: 'skip' }, T.now);
  assert.strictEqual(st.verdict.eliminated, null); assert(st.verdict.skip);
});

test('actions par défaut : nuit sans action, vote sans vote, tout par timers', () => {
  const st = mk(6, {}, 9);
  go(st, 30000);                                    // rôles : timer
  assert.strictEqual(st.phase, 'night');
  go(st, st.endsAt);                                // personne n'agit : victime tirée au sort
  assert.strictEqual(st.phase, 'dawn'); assert(st.dawn.victim || st.dawn.saved);
  assert(R(st, 'killer', true).length === 1 && st.dead.length <= 1);
  toEnd(st); toEnd(st); // discuss -> vote
  assert.strictEqual(st.phase, 'vote');
  toEnd(st); assert.strictEqual(st.phase, 'verdict'); assert.strictEqual(st.verdict.eliminated, null);
});

test('déconnexions : absents ignorés, jamais bloqué, même hors-ligne total', () => {
  const st = mk(6, {}, 10); T.now = 0;
  const k = R(st, 'killer')[0];
  game.presence(st, k, false, 0);
  for (const id of st.ids) if (id !== k) game.act(st, id, { a: 'seen' }, 1);
  assert.strictEqual(st.phase, 'night', 'on n\'attend pas le joueur absent');
  go(st, 16000); // plus aucun acteur connecté ? les autres rôles n'ont rien joué mais la nuit se termine à 15 s min si tous « done »
  go(st, st.endsAt);
  assert.strictEqual(st.phase, 'dawn');
  toEnd(st);
  const connected = alive(st).filter(id => id !== k);
  for (const id of connected) game.act(st, id, { a: 'ready' }, T.now);
  assert.strictEqual(st.phase, 'vote');
  for (const id of connected) game.act(st, id, { a: 'vote', p: k }, T.now);
  assert.strictEqual(st.phase, 'verdict', 'vote clos sans le joueur absent');
  assert.strictEqual(st.verdict.eliminated, k);
  // tous absents : timers seuls, fin garantie
  for (const id of st.ids) game.presence(st, id, false, T.now);
  let guard = 0;
  while (!st.over && guard++ < 300) toEnd(st);
  assert(st.over, 'la partie se termine');
  game.presence(st, st.ids[0], true, T.now);
});

test('rejouabilité : rôles redistribués, _seen évite la même distribution', () => {
  const seen = [], dists = new Set();
  for (let g = 0; g < 8; g++) {
    const st = game.create(Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, name: 'J' + i })), { mode: 'secret', _seen: seen }, 0, mulberry32(7)); // même graine !
    dists.add(st.ids.map(id => st.roles[id]).join(','));
  }
  assert.strictEqual(dists.size, 8, 'même rng mais distributions toutes différentes grâce à _seen');
  const a = mk(8, {}, 1), b = mk(8, {}, 2);
  assert.notStrictEqual(a.ids.map(i => a.roles[i]).join(), b.ids.map(i => b.roles[i]).join());
});

test('client chargeable, HTML sain, noms échappés, écran sans rôle', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/tueur.js'));
  const C = global.window.KOMBO.games.tueur;
  assert(C.howto.length >= 3 && C.howto.every(h => h.icon && h.title && h.text));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = game.create(Array.from({ length: 7 }, (_, i) => ({ id: 'p' + i, name: i === 0 ? evil : 'J' + i })), { mode: 'secret', revealRole: false, length: 'short' }, 0, mulberry32(11));
  const players = st.players.map(p => ({ id: p.id, name: p.name, avatar: '🦊', connected: true }));
  const mkCtx = id => ({ me: null, players, isScreen: !id, esc, name: i => esc((players.find(p => p.id === i) || {}).name || '?'), av: i => '<span class="av">' + esc(i) + '</span>', teamName: () => '', now: () => 0, tone() {}, buzz() {} });
  const chk = (h, l) => { assert(h.length > 60, l); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{15}(undefined|\[object|NaN).{15}/) || [''])[0]); assert(!h.includes('<img src=x'), l); };
  const snap = l => {
    const sh = C.screen(game.view(st, null, T.now), mkCtx(null)); chk(sh, 'screen ' + l);
    if (!st.over && st.dead.length === 0) for (const w of ['Tueur', 'Détective', 'Médecin', 'Villageois']) assert(!sh.includes(w) || st.phase === 'roles' && false, 'rôle sur écran ' + l + ' ' + w);
    for (const p of st.players) chk(C.pad(game.view(st, p.id, T.now), mkCtx(p.id)), 'pad ' + l + p.id);
  };
  snap('roles');
  T.now = 0; for (const id of st.ids) game.act(st, id, { a: 'seen' }, 0);
  snap('night');
  const k = R(st, 'killer')[0], vic = R(st, 'villager')[0];
  game.act(st, k, { a: 'kill', p: vic }, 0); snap('night2');
  go(st, st.endsAt); snap('dawn'); toEnd(st); snap('discuss');
  for (const id of alive(st)) game.act(st, id, { a: 'ready' }, T.now); snap('vote');
  const al = alive(st); game.act(st, al[0], { a: 'vote', p: al[1] }, T.now); game.act(st, al[1], { a: 'vote', p: al[0] }, T.now); snap('vote2');
  for (const id of al.slice(2)) game.act(st, id, { a: 'vote', p: al[0] }, T.now);
  snap('verdict');
  let g = 0; while (!st.over && g++ < 200) toEnd(st);
  snap('over');
  chk(C.resultExtra(game.view(st, null, T.now), mkCtx(null)), 'resultExtra');
});

console.log('Tous les tests passent.');

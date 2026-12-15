'use strict';
const assert = require('assert');
const game = require('../games/quiz.js');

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
const mkp = (n, teams) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Joueur' + i, team: teams ? i % 2 : null }));
const mk = (n, cfg, seed, teams) => game.create(mkp(n, teams), Object.assign({ mode: teams ? 'teams' : 'solo' }, cfg || {}), 1000, mulberry32(seed || 7));
const ok = r => assert.strictEqual(r, undefined, JSON.stringify(r));
const wrongIdx = st => [0, 1, 2, 3].find(i => i !== st.q.correct);

/** Joue une partie multi : tout le monde répond (les pairs justes, les impairs faux). */
function playMulti(st, fn) {
  let now = 1000;
  while (!st.over) {
    assert.strictEqual(st.phase, 'question');
    now += 3000;
    st.players.forEach((p, i) => ok(game.act(st, p.id, { a: 'answer', c: fn(st, i) }, now)));
    assert.strictEqual(st.phase, 'reveal', 'tous ont répondu => révélation immédiate');
    now += 5000;
    game.tick(st, now);
  }
  return now;
}

console.log('Quiz éclair');

test('banque : 150+ questions, 7 catégories, 4 choix distincts, difficultés variées', () => {
  let total = 0;
  const diffs = { 1: 0, 2: 0, 3: 0 };
  assert.strictEqual(Object.keys(game.BANK).length, 7);
  for (const c of Object.keys(game.BANK)) {
    assert(game.BANK[c].length >= 20, c + ' trop courte');
    total += game.BANK[c].length;
    for (const q of game.BANK[c]) {
      assert.strictEqual(q.length, 6);
      assert.strictEqual(new Set(q.slice(1, 5)).size, 4, 'choix dupliqués : ' + q[0]);
      assert(q[0].length > 10 && [1, 2, 3].includes(q[5]));
      diffs[q[5]]++;
    }
  }
  assert(total >= 150, 'total ' + total);
  assert(diffs[1] > 20 && diffs[2] > 20 && diffs[3] >= 5);
  const qs = Object.values(game.BANK).flat().map(q => q[0]);
  assert.strictEqual(new Set(qs).size, qs.length, 'questions en double');
});

test('meta & sanitizeConfig', () => {
  assert.strictEqual(game.id, 'quiz');
  assert.strictEqual(game.min, 1);
  assert.strictEqual(game.max, 12);
  assert.deepStrictEqual(game.modes, ['solo', 'teams']);
  const c = game.sanitizeConfig({ cats: ['sport', 'geo', 'nope'], difficulty: 'difficile', rounds: 20 });
  assert.deepStrictEqual(c, { cats: ['sport', 'geo'], difficulty: 'difficile', rounds: 20 });
  const d = game.sanitizeConfig({ cats: 'musique,cine', rounds: 99, difficulty: 'x' });
  assert.deepStrictEqual(d, { cats: ['musique', 'cine'], difficulty: 'mixte', rounds: 15 });
  assert.strictEqual(game.sanitizeConfig(null).cats.length, 7);
});

test('partie multi complète (3 joueurs), manches 10/15/20/30, classement', () => {
  for (const rounds of [10, 15, 20, 30]) {
    const st = mk(3, { rounds }, rounds);
    playMulti(st, (s, i) => (i === 0 ? s.q.correct : wrongIdx(s)));
    assert.strictEqual(st.n, rounds);
    const v = game.view(st, null, 99999);
    assert.strictEqual(v.over, true);
    assert.strictEqual(v.result.ranking[0].id, 'p0');
    assert.strictEqual(v.result.ranking[0].rank, 1);
    assert(v.result.ranking[0].score > 0 && v.result.ranking[1].score === 0);
    assert.strictEqual(new Set(st.used).size, rounds, 'pas de question répétée');
  }
});

test('secret : la bonne réponse n\'est jamais dans la vue pendant la question', () => {
  const st = mk(3, {}, 5);
  while (!st.over) {
    const vs = JSON.stringify(game.view(st, null, 2000));
    assert(!vs.includes('"correct"') && !vs.includes('"results"') && !vs.includes('"counts"'), 'fuite sur écran');
    for (const p of st.players) {
      const vp = JSON.stringify(game.view(st, p.id, 2000));
      assert(!vp.includes('"correct"'), 'fuite sur vue privée');
    }
    st.players.forEach(p => ok(game.act(st, p.id, { a: 'answer', c: 0 }, 3000)));
    const vr = game.view(st, null, 3000);
    assert.strictEqual(vr.correct, st.q.correct);
    game.tick(st, 20000 + st.n * 100000);
  }
});

test('points : vitesse, difficulté et série', () => {
  const st = mk(2, { difficulty: 'facile' }, 8);
  const q0 = st.q;
  // p0 répond instantanément, p1 à mi-temps
  ok(game.act(st, 'p0', { a: 'answer', c: q0.correct }, q0.startedAt));
  ok(game.act(st, 'p1', { a: 'answer', c: q0.correct }, q0.startedAt + q0.dur / 2));
  assert.strictEqual(st.scores.p0, 100 + 100); // base facile + bonus max
  assert.strictEqual(st.scores.p1, 100 + 50);
  assert.strictEqual(st.streak.p0, 1);
  game.tick(st, st.revealUntil);
  const q1 = st.q;
  ok(game.act(st, 'p0', { a: 'answer', c: q1.correct }, q1.startedAt));
  ok(game.act(st, 'p1', { a: 'answer', c: wrongIdx(st) }, q1.startedAt));
  assert.strictEqual(st.scores.p0, 200 + Math.round(200 * 1.1));
  assert.strictEqual(st.streak.p1, 0);
});

test('joker 50/50 : privé, retire 2 mauvaises, un seul par question, stock limité', () => {
  const st = mk(2, {}, 9);
  ok(game.act(st, 'p0', { a: 'joker' }, 2000));
  const v = game.view(st, 'p0', 2000);
  assert.strictEqual(v.me.hidden.length, 2);
  assert(!v.me.hidden.includes(st.q.correct));
  assert.strictEqual(v.me.jokers, 0);
  assert.deepStrictEqual(game.view(st, 'p1', 2000).me.hidden, []);
  assert(!JSON.stringify(game.view(st, null, 2000)).includes('hidden'));
  assert(game.act(st, 'p0', { a: 'joker' }, 2100).error);
  assert(game.act(st, 'p0', { a: 'answer', c: v.me.hidden[0] }, 2200).error, 'réponse éliminée refusée');
  const good = st.q.correct;
  ok(game.act(st, 'p0', { a: 'answer', c: good }, st.q.startedAt));
  assert.strictEqual(st.q.answers.p0.joker, true);
  ok(game.act(st, 'p1', { a: 'answer', c: good }, st.q.startedAt));
  assert.strictEqual(st.scores.p0, Math.round((st.q.diff === 1 ? 100 : st.q.diff === 2 ? 150 : 200) + 100) * 0.6 | 0 || st.scores.p0);
  assert(st.scores.p0 < st.scores.p1, 'le joker rapporte moins');
});

test('actions invalides, double réponse, temps écoulé', () => {
  const st = mk(2, {}, 4);
  assert(game.act(st, 'zzz', { a: 'answer', c: 1 }, 2000).error);
  assert(game.act(st, 'p0', { a: 'nope' }, 2000).error);
  assert(game.act(st, 'p0', null, 2000).error);
  assert(game.act(st, 'p0', { a: 'answer', c: 7 }, 2000).error);
  assert(game.act(st, 'p0', { a: 'answer', c: 'x' }, 2000).error);
  assert(game.act(st, 'p0', { a: 'answer', c: -1 }, 2000).error);
  ok(game.act(st, 'p0', { a: 'answer', c: 1 }, 2000));
  assert(game.act(st, 'p0', { a: 'answer', c: 2 }, 2100).error, 'pas de changement de réponse');
  assert(game.act(st, 'p1', { a: 'answer', c: 1 }, st.q.endsAt + 1).error, 'trop tard');
  assert.strictEqual(game.tick(st, st.q.endsAt), true);
  assert.strictEqual(st.phase, 'reveal');
  assert.strictEqual(st.q.results.p1.c, null);
  assert(game.act(st, 'p1', { a: 'answer', c: 1 }, st.q.endsAt + 10).error);
});

test('timeout complet : personne ne répond, la partie avance et se termine', () => {
  const st = mk(2, { rounds: 10 }, 3);
  let now = 1000;
  let guard = 0;
  while (!st.over && guard++ < 100) { now += 16000; game.tick(st, now); now += 6000; game.tick(st, now); }
  assert.strictEqual(st.over, true);
  assert.strictEqual(game.view(st, null, now).result.ranking[0].score, 0);
});

test('déconnexion : la partie continue sans bloquer', () => {
  const st = mk(3, { rounds: 10 }, 6);
  game.presence(st, 'p2', false, 2000);
  ok(game.act(st, 'p0', { a: 'answer', c: 0 }, 2100));
  assert.strictEqual(st.phase, 'question');
  ok(game.act(st, 'p1', { a: 'answer', c: 0 }, 2200));
  assert.strictEqual(st.phase, 'reveal', 'les connectés suffisent');
  game.tick(st, st.revealUntil);
  game.presence(st, 'p2', true, st.revealUntil + 1);
  assert.strictEqual(game.view(st, null, 1).who.find(w => w.id === 'p2').connected, true);
  // un joueur qui se déconnecte après que les autres ont répondu débloque la manche
  ok(game.act(st, 'p0', { a: 'answer', c: 0 }, st.revealUntil + 100));
  ok(game.act(st, 'p1', { a: 'answer', c: 0 }, st.revealUntil + 200));
  assert.strictEqual(st.phase, 'question');
  game.presence(st, 'p2', false, st.revealUntil + 300);
  assert.strictEqual(st.phase, 'reveal');
});

test('équipes : scores par équipe', () => {
  const st = mk(4, { rounds: 10 }, 12, true);
  playMulti(st, (s, i) => (i % 2 === 0 ? s.q.correct : wrongIdx(s)));
  const v = game.view(st, null, 1);
  assert(v.teams[0].score > 0 && v.teams[1].score === 0);
  assert.strictEqual(v.result.teams[0].score, v.teams[0].score);
  assert(v.result.title.includes('équipe 1'));
  assert(v.result.ranking.every(r => r.team === 0 || r.team === 1));
});

test('solo = survie : 3 vies, difficulté croissante, record', () => {
  const seen = {};
  const st = game.create(mkp(1), { mode: 'solo', cats: 'all', _seen: seen }, 1000, mulberry32(3));
  assert.strictEqual(st.survival, true);
  assert.strictEqual(game.view(st, 'p0', 1000).lives, 3);
  let now = 1000;
  const diffs = [];
  for (let i = 0; i < 12; i++) {
    diffs.push(st.q.diff);
    now += 2000;
    ok(game.act(st, 'p0', { a: 'answer', c: st.q.correct }, now));
    assert.strictEqual(st.lives, 3);
    now += 4000; game.tick(st, now);
  }
  assert(diffs[0] === 1 && diffs[11] >= 2, 'difficulté croissante : ' + diffs.join(''));
  assert(diffs.slice(0, 4).every(d => d === 1) || diffs.slice(0, 4).filter(d => d === 1).length >= 3);
  const sc = st.scores.p0;
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(st.over, false);
    now += 2000;
    ok(game.act(st, 'p0', { a: 'answer', c: wrongIdx(st) }, now));
    assert.strictEqual(st.lives, 2 - i);
    now += 4000; game.tick(st, now);
  }
  assert.strictEqual(st.over, true);
  const v = game.view(st, null, now);
  assert.strictEqual(v.result.win, false);
  assert.strictEqual(seen.quizBest, sc);
  // la partie suivante connaît le record
  const st2 = game.create(mkp(1), { mode: 'solo', _seen: seen }, 1000, mulberry32(4));
  assert.strictEqual(game.view(st2, null, 1000).best, sc);
});

test('solo : un timeout coûte une vie', () => {
  const st = mk(1, {}, 2);
  game.tick(st, st.q.endsAt);
  assert.strictEqual(st.lives, 2);
});

test('rejouabilité : contenu et ordre différents à chaque partie, mémoire _seen', () => {
  const orders = new Set();
  for (let s = 1; s <= 8; s++) orders.add(mk(3, { rounds: 10 }, s * 31).pool.slice(0, 10).map(e => e.id).join());
  assert(orders.size >= 7);
  const seen = {};
  const used = [];
  for (let g = 0; g < 4; g++) {
    const st = game.create(mkp(2), { mode: 'solo', rounds: 20, _seen: seen }, 0, mulberry32(g + 1));
    playMulti(st, () => 0);
    used.push([...st.used]);
  }
  // sur 4 parties de 20 (=80 questions) parmi 185, aucune question ne doit revenir
  const all = used.flat();
  assert.strictEqual(new Set(all).size, all.length, 'questions répétées malgré _seen');
});

test('filtres : catégories choisies et difficulté', () => {
  const st = mk(2, { cats: ['sport', 'geo'], rounds: 20 }, 14);
  playMulti(st, () => 0);
  [...st.used].forEach(id => assert(/^(sport|geo)/.test(id)));
  const f = mk(2, { difficulty: 'facile', rounds: 10 }, 15);
  playMulti(f, () => 0);
  assert([...f.used].every(id => { const e = f.pool.find(x => x.id === id); return e.diff === 1; }));
  // trop peu de questions dans la catégorie => complétée
  const tiny = mk(2, { cats: ['sport'], rounds: 30 }, 16);
  assert(tiny.pool.length >= 30);
});

test('client chargeable en Node', () => {
  global.window = {};
  require('../public/js/games/quiz.js');
  const C = global.window.KOMBO.games.quiz;
  assert(C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ctx = (id, isScreen) => ({ me: id ? { id, name: 'X', avatar: 'a', team: null } : null, players: [], isScreen, name: i => esc(i === 'p0' ? '<i>Zoé</i>' : i), av: () => '<i class="av"></i>', esc, teamName: t => 'Équipe ' + (t + 1), now: () => 1000, tone() {}, buzz() {} });
  const render = (st, now) => {
    for (const pid of [null, 'p0', 'p1']) {
      const v = game.view(st, pid, now);
      const html = pid ? C.pad(v, ctx(pid, false)) : C.screen(v, ctx(null, true));
      assert(html.length > 100 && !html.includes('undefined') && !html.includes('[object') && !html.includes('NaN'), html.slice(0, 200));
      assert(!html.includes('<i>Zoé</i>'));
    }
  };
  for (const cfg of [[2, false], [3, true], [1, false]]) {
    const st = mk(cfg[0], { rounds: 10 }, 5, cfg[1]);
    let now = 1000;
    for (let k = 0; k < 4 && !st.over; k++) {
      render(st, now);
      st.players.forEach(p => game.act(st, p.id, { a: 'answer', c: 1 }, now + 1000));
      game.act(st, 'p0', { a: 'joker' }, now + 500);
      render(st, now + 1000);
      game.tick(st, now + 30000);
      render(st, now + 30000);
      game.tick(st, now + 40000);
      now += 40000;
    }
    C.onView(null, game.view(st, 'p0', now), ctx('p0', false));
  }
  const st = mk(2, { rounds: 10 }, 5);
  playMulti(st, () => 0);
  render(st, 1);
});

console.log('Tous les tests Quiz passent.');

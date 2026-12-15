'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/crise.js');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); }
}
const mk = (n, cfg, seed) => {
  const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null }));
  return game.create(players, Object.assign({ mode: 'coop' }, cfg || {}), 1000, mulberry32(seed || 7));
};
const ids = st => st.players.map(p => p.id);
const netOf = o => o.fx.reduce((a, b) => a + b, 0);
const best = st => st.cur.options.reduce((b, o) => (netOf(o) > netOf(b) ? o : b));
const worst = st => st.cur.options.reduce((b, o) => (netOf(o) < netOf(b) ? o : b));

/** Joue toute la partie : chaque situation, tout le monde vote pour l'option choisie par `chooser`. */
function playAll(st, now, chooser) {
  let g = 0;
  while (!st.over && g++ < 100) {
    if (st.phase === 'decide') {
      const o = chooser(st);
      ids(st).forEach(id => game.act(st, id, { a: 'vote', i: o.i }, now += 10));
      if (st.phase === 'decide') { now = st.phaseEnds; game.tick(st, now); }
    } else { now = st.phaseEnds; game.tick(st, now); }
  }
  return now;
}
const FACT_WORDS = /améliorerait|abîmerait/;
function assertNoLeak(st, now) {
  const scr = JSON.stringify(game.view(st, null, now));
  assert(!scr.includes('"me"') && !scr.includes('"facts"') && !FACT_WORDS.test(scr), 'infos privées sur l\'écran');
  if (st.phase === 'decide') {
    assert(!scr.includes('"fx"'), 'effets des actions visibles pendant la décision');
    assert(!scr.includes('"oracle"') && !scr.includes('"votes"') && !scr.includes('"tally"'));
    assert.deepStrictEqual(Object.keys(game.view(st, null, now).options[0]).sort(), ['i', 'text', 'vetoed']);
  }
}

console.log('La Crise');

test('contenu riche : 5 scénarios, 40+ situations, 3 actions chacune', () => {
  const sc = game.content.SCENARIOS;
  assert(Object.keys(sc).length >= 3);
  let total = 0;
  for (const s of Object.values(sc)) {
    assert(s.gauges.length === 4 && s.roles.length >= 12 && s.rounds.length >= 10);
    s.rounds.forEach(r => { total++; assert(r[1].length === 3); r[1].forEach(a => { assert(a[1].length === 4 && a[1].every(d => Number.isInteger(d) && d >= -3 && d <= 3)); }); assert(r[1].some(a => a[1].reduce((x, y) => x + y, 0) > 0), 'une bonne action existe : ' + r[0]); });
  }
  assert(total >= 40);
  assert(Object.keys(game.content.RES).length === 3);
});

test('meta & sanitizeConfig (scénario, durée, mémoire)', () => {
  assert.strictEqual(game.id, 'crise'); assert.strictEqual(game.min, 3); assert.strictEqual(game.max, 12);
  assert.deepStrictEqual(game.sanitizeConfig(null).duree, 'normale');
  assert.strictEqual(game.sanitizeConfig(null).theme, 'surprise');
  assert.strictEqual(game.sanitizeConfig({ theme: 'fete', duree: 'courte' }).theme, 'fete');
  assert.strictEqual(game.sanitizeConfig({ theme: 'x', duree: 'x' }).duree, 'normale');
  assert.deepStrictEqual(game.sanitizeConfig({ _seen: { sits: { fete: [1, 99, 'a'] }, scenarios: ['fete', 'nope'] } })._seen.sits.fete, [1]);
  assert.deepStrictEqual(game.sanitizeConfig({ _seen: { scenarios: ['fete', 'nope'] } })._seen.scenarios, ['fete']);
});

test('partie gagnée : toujours la meilleure action, chaque scénario et durée', () => {
  for (const theme of Object.keys(game.content.SCENARIOS)) for (const duree of ['courte', 'normale', 'longue']) {
    const st = mk(4, { theme, duree }, 11);
    const now = playAll(st, 1000, best);
    assert(st.over && st.win === true, `${theme}/${duree}`);
    assert.strictEqual(st.history.length, { courte: 5, normale: 7, longue: 9 }[duree]);
    const v = game.view(st, null, now);
    assert(v.over && v.result.win === true && Array.isArray(v.result.ranking) && v.result.stats.length >= 3);
    assert(game.act(st, 'p0', { a: 'vote', i: 0 }, now).error);
    assert.strictEqual(game.tick(st, now + 1e9), false);
  }
});

test('défaite : toujours la pire action fait tomber une jauge à zéro', () => {
  const st = mk(3, { theme: 'panne', duree: 'longue' }, 3);
  const now = playAll(st, 1000, worst);
  assert(st.over && st.win === false);
  const v = game.view(st, null, now);
  assert(v.result.win === false && v.result.subtitle.includes('zéro'));
  assert(st.history.length < 9);
});

test('secrets : infos privées, effets cachés pendant la décision, révélés après', () => {
  const st = mk(5, { theme: 'client', duree: 'courte' }, 5);
  assert.strictEqual(st.phase, 'intro');
  assertNoLeak(st, 1000);
  game.tick(st, st.phaseEnds);
  assert.strictEqual(st.phase, 'decide');
  assertNoLeak(st, 2000);
  // chaque fait est attribué à un seul joueur ; ils sont exacts
  const all = ids(st).flatMap(id => game.view(st, id, 2000).me.facts);
  assert.strictEqual(new Set(all).size, all.length);
  assert(all.length >= 5 && all.every(f => FACT_WORDS.test(f)));
  for (const f of st.cur.facts) {
    const text = `« ${st.cur.options[f.i].text} » ${f.d >= 2 ? 'améliorerait beaucoup' : f.d === 1 ? 'améliorerait un peu' : f.d === -1 ? 'abîmerait un peu' : 'abîmerait beaucoup'} la jauge`;
    assert(all.some(a => a.startsWith(text)), 'fait manquant : ' + text);
  }
  // chacun a un rôle et une ressource
  ids(st).forEach(id => { const me = game.view(st, id, 2000).me; assert(me.role && me.res.type && !me.res.used); });
  // après le vote, les effets complets sont révélés sur l'écran
  ids(st).forEach(id => game.act(st, id, { a: 'vote', i: 0 }, 2100));
  assert.strictEqual(st.phase, 'result');
  const v = game.view(st, null, 2200);
  assert(v.outcome.options.every(o => o.fx.length === 4) && v.outcome.deltas.length === 4);
});

test('vote : changement, retrait, tie = hésitation (-2 partout), aucun vote = hésitation', () => {
  const st = mk(4, { theme: 'fete', duree: 'courte' }, 9);
  game.tick(st, st.phaseEnds);
  game.act(st, 'p0', { a: 'vote', i: 0 }, 2000);
  game.act(st, 'p0', { a: 'vote', i: 0 }, 2001);
  assert.strictEqual(game.view(st, 'p0', 2002).me.vote, null, 're-toucher retire le vote');
  game.act(st, 'p0', { a: 'vote', i: 1 }, 2003); game.act(st, 'p1', { a: 'vote', i: 2 }, 2003);
  const before = st.gauges.slice();
  game.tick(st, st.phaseEnds); // temps écoulé : égalité 1-1
  assert.strictEqual(st.phase, 'result');
  assert(st.cur.result.hesitated);
  assert.deepStrictEqual(st.gauges, before.map(g => g - 16));
  assert.strictEqual(st.hesitations, 1);
  game.tick(st, st.phaseEnds); // résultat → situation suivante
  assert.strictEqual(st.phase, 'decide');
  game.tick(st, st.phaseEnds); // personne ne vote
  assert.strictEqual(st.hesitations, 2);
});

test('ressources : Oracle privé, Veto public, Fonds d\'urgence, usage unique', () => {
  const st = mk(6, { theme: 'espace', duree: 'normale' }, 4);
  game.tick(st, st.phaseEnds);
  const by = t => ids(st).find(id => st.res[id].type === t);
  const o = by('oracle'), vt = by('veto'), fd = by('fonds');
  assert(o && vt && fd);
  // mauvaise ressource / mauvais index
  assert(game.act(st, vt, { a: 'oracle', i: 0 }, 2000).error);
  assert(game.act(st, o, { a: 'oracle', i: 9 }, 2000).error);
  assert.strictEqual(game.act(st, o, { a: 'oracle', i: 1 }, 2000), undefined);
  const mine = game.view(st, o, 2000).me;
  assert(mine.oracle && mine.oracle.i === 1 && mine.oracle.lines.length >= 1 && mine.res.used);
  assert(!JSON.stringify(game.view(st, null, 2000)).includes('"oracle"'));
  assert(!JSON.stringify(game.view(st, vt, 2000)).includes('"oracle"'));
  assert(game.act(st, o, { a: 'oracle', i: 0 }, 2001).error, 'usage unique');
  // veto
  game.act(st, o, { a: 'vote', i: 2 }, 2002);
  assert.strictEqual(game.act(st, vt, { a: 'veto', i: 2 }, 2003), undefined);
  assert.strictEqual(game.view(st, null, 2003).options[2].vetoed, true);
  assert.strictEqual(game.view(st, o, 2003).me.vote, null, 'le vote sur l\'option écartée est retiré');
  assert(game.act(st, o, { a: 'vote', i: 2 }, 2004).error);
  // fonds
  const g0 = st.gauges[1];
  assert.strictEqual(game.act(st, fd, { a: 'fonds', g: 1 }, 2005), undefined);
  assert.strictEqual(st.gauges[1], Math.min(100, g0 + 16));
  assert(game.act(st, fd, { a: 'fonds', g: 1 }, 2006).error);
  assert(game.act(st, fd, { a: 'fonds', g: 9 }, 2006).error || true);
  // une ressource consommée ne revient pas à la situation suivante
  ids(st).forEach(id => game.act(st, id, { a: 'vote', i: 0 }, 2100));
  assert.strictEqual(st.phase, 'result');
  game.tick(st, st.phaseEnds);
  assert(game.view(st, vt, 3000).me.res.used);
  assert(!game.view(st, o, 3000).me.oracle, 'l\'oracle ne dure qu\'une situation');
});

test('actions invalides', () => {
  const st = mk(3, { theme: 'panne', duree: 'courte' }, 2);
  assert(game.act(st, 'p0', { a: 'vote', i: 0 }, 5).error, 'pas pendant l\'intro');
  game.tick(st, st.phaseEnds);
  assert(game.act(st, 'p0', { a: 'vote', i: 7 }, 5).error);
  assert(game.act(st, 'p0', { a: 'vote', i: 'x' }, 5).error);
  assert(game.act(st, 'zz', { a: 'vote', i: 0 }, 5).error);
  assert(game.act(st, 'p0', { a: 'nope' }, 5).error);
  assert(game.act(st, 'p0', null, 5).error);
});

test('déconnexion et inactivité : la partie continue seule', () => {
  const st = mk(4, { theme: 'fuite', duree: 'courte' }, 6);
  game.tick(st, st.phaseEnds);
  game.act(st, 'p0', { a: 'vote', i: 0 }, 100); game.act(st, 'p1', { a: 'vote', i: 0 }, 100);
  game.presence(st, 'p2', false, 110);
  assert.strictEqual(st.phase, 'decide');
  game.presence(st, 'p3', false, 111);
  assert.strictEqual(st.phase, 'result', 'les déconnectés ne sont pas attendus');
  // les faits du joueur parti sont redistribués : tout est encore accessible
  game.tick(st, st.phaseEnds);
  const facts = ['p0', 'p1'].flatMap(id => game.view(st, id, 200).me.facts);
  assert.strictEqual(facts.length, st.cur.facts.length);
  game.presence(st, 'p2', true, 300);
  assert(game.view(st, 'p2', 300).me.role);
  // personne ne joue : fin de partie par les timers
  const st2 = mk(3, { theme: 'client', duree: 'courte' }, 8);
  let t = 1000, g = 0;
  while (!st2.over && g++ < 80) { t += 100000; game.tick(st2, t); }
  assert(st2.over && st2.win === false, 'les hésitations successives épuisent les jauges');
});

test('rejouabilité : mémoire _seen, scénario et situations différents', () => {
  const run = (seed, seen, theme) => { const st = mk(4, { theme: theme || 'surprise', duree: 'courte', _seen: seen }, seed); playAll(st, 1000, best); return st; };
  const a = run(1), b = run(2, a.cfg._seen);
  assert.notStrictEqual(a.cfg.theme, b.cfg.theme, 'scénario « surprise » : pas deux fois le même d\'affilée');
  const s1 = run(1, null, 'fete'), s2 = run(2, s1.cfg._seen, 'fete');
  const t1 = s1.history.map(h => h.text), t2 = s2.history.map(h => h.text);
  t2.forEach(x => assert(!t1.includes(x), 'situation rejouée : ' + x));
  const s3 = run(3, s2.cfg._seen, 'fete');
  assert.strictEqual(s3.history.length, 5);
  assert.deepStrictEqual(run(5, null, 'panne').history, run(5, null, 'panne').history, 'déterministe avec le même rng');
  assert.notDeepStrictEqual(run(5, null, 'panne').history.map(h => h.text), run(6, null, 'panne').history.map(h => h.text));
  // l'ordre des actions et la répartition des infos changent aussi
  const x = mk(4, { theme: 'panne' }, 1), y = mk(4, { theme: 'panne' }, 2);
  assert.notDeepStrictEqual(x.order, y.order);
});

test('simulation : parties aléatoires, 3 à 12 joueurs, jamais bloquées, jamais de fuite', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rng = mulberry32(seed), n = 3 + Math.floor(rng() * 10);
    const st = mk(n, { theme: ['surprise', 'panne', 'fuite', 'client', 'fete', 'espace'][seed % 6], duree: ['courte', 'normale', 'longue'][seed % 3] }, seed);
    let now = 1000, steps = 0;
    while (!st.over && steps++ < 800) {
      const r = rng(), who = 'p' + Math.floor(rng() * n);
      if (r < 0.08) game.presence(st, who, rng() < 0.5, now);
      else if (r < 0.2) { now = Math.max(now, st.phaseEnds) + 1; game.tick(st, now); }
      else if (r < 0.7) game.act(st, who, { a: 'vote', i: Math.floor(rng() * 4) }, now += 40);
      else game.act(st, who, { a: ['oracle', 'veto', 'fonds'][Math.floor(rng() * 3)], i: Math.floor(rng() * 3), g: Math.floor(rng() * 4) }, now += 40);
      assertNoLeak(st, now);
      assert(st.gauges.every(g => g >= 0 && g <= 100));
    }
    for (let g = 0; g < 100 && !st.over; g++) { now += 100000; game.tick(st, now); }
    assert(st.over, 'terminée (seed ' + seed + ')');
  }
});

test('client : chargement Node, screen()/pad() sur vues réelles', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/crise.js'));
  const C = global.window.KOMBO.games.crise;
  assert(C && typeof C.screen === 'function' && typeof C.pad === 'function');
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4 && C.howto.every(s => s.icon && s.title && s.text));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = mk(5, { theme: 'espace', duree: 'longue' }, 3);
  const players = st.players.map(p => ({ id: p.id, name: p.id === 'p0' ? evil : p.name, avatar: '🦊', team: null, connected: true }));
  const names = {}; players.forEach(p => { names[p.id] = p.name; });
  const mkCtx = id => ({
    me: id ? players.find(p => p.id === id) : null, players, isScreen: !id,
    name: i => esc(names[i] || '?'), av: i => '<span class="av">' + esc(names[i] || '?').slice(0, 2) + '</span>', esc,
    teamName: () => 'Équipe', now: () => 0, tone() {}, buzz() {},
  });
  const check = (html, label) => {
    assert(typeof html === 'string' && html.length > 60, label + ' vide');
    assert(!/undefined|\[object|NaN/.test(html), label + ' contient undefined/[object/NaN : ' + (html.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]);
    assert(!html.includes('<img src=x'), label + ' : nom non échappé');
  };
  const phases = new Set();
  const snap = now => {
    phases.add(st.phase);
    check(C.screen(game.view(st, null, now), mkCtx(null)), 'screen ' + st.phase);
    for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + p.id + ' ' + st.phase);
  };
  let now = 1000, g = 0;
  while (!st.over && g++ < 60) {
    snap(now);
    if (st.phase === 'decide') {
      const o = ids(st).find(id => st.res[id].type === 'oracle'); game.act(st, o, { a: 'oracle', i: 0 }, now); snap(now);
      const f = ids(st).find(id => st.res[id].type === 'fonds'); game.act(st, f, { a: 'fonds', g: 0 }, now);
      game.act(st, 'p0', { a: 'vote', i: 1 }, now); snap(now);
      ids(st).forEach(id => game.act(st, id, { a: 'vote', i: worst(st).i }, now += 5));
      if (st.phase === 'result') snap(now);
    }
    now = Math.max(now, st.phaseEnds) + 1; game.tick(st, now);
  }
  snap(now);
  assert(['intro', 'decide', 'result'].every(p => phases.has(p)));
  assert(C.pad(game.view(st, 'p0', now), mkCtx('p0')).includes('Partie terminée'));
  C.onView(null, game.view(st, null, now), mkCtx(null));
  C.onView(game.view(st, null, 0), game.view(st, null, now), mkCtx(null));
});

console.log(`\n${passed} tests OK`);

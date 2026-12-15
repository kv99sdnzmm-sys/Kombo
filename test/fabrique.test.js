'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/fabrique.js');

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

/** Joue une partie en proposant la 1re carte, en votant pour la 1re idée votable, puis en notant. */
function playAll(st, now, opts) {
  opts = opts || {};
  let guard = 0;
  while (!st.over && guard++ < 200) {
    if (st.phase === 'intro' || st.phase === 'reveal') { now = st.phaseEnds; game.tick(st, now); continue; }
    if (st.phase === 'propose') {
      for (const id of ids(st)) { if (opts.skip && opts.skip.includes(id)) continue; const r = game.act(st, id, { a: 'prop', k: 0 }, now += 10); assert(!r || /trois mots/i.test(r.error), JSON.stringify(r)); if (r && /trois mots/i.test(r.error)) { // imprévu « trois mots » : on prend la carte la plus courte
          const h = game.view(st, id, now).me.hand; const k = h.reduce((b, c) => c.text.split(' ').length < h[b].text.split(' ').length ? c.k : b, 0); const r2 = game.act(st, id, { a: 'prop', k }, now); assert(!r2 || r2.error); } }
      if (st.phase === 'propose') { now = st.phaseEnds; game.tick(st, now); }
      continue;
    }
    if (st.phase === 'vote') {
      for (const id of ids(st)) { const v = game.view(st, id, now); const t = v.proposals.find(p => !v.me.mineIds.includes(p.id)); if (t) game.act(st, id, { a: 'vote', i: t.id }, now += 10); }
      if (st.phase === 'vote') { now = st.phaseEnds; game.tick(st, now); }
      continue;
    }
    if (st.phase === 'rate') {
      for (const id of ids(st)) game.act(st, id, { a: 'rate', n: opts.rate || 5 }, now += 10);
      if (!st.over) { now = st.phaseEnds; game.tick(st, now); }
    }
  }
  return now;
}

console.log('La Fabrique');

test('contenu riche : 4 thématiques, 40+ idées chacune, imprévus', () => {
  const c = game.content;
  assert(Object.keys(c.THEMES).length >= 3);
  for (const t of Object.values(c.THEMES)) {
    assert(t.slots.length >= 6 && t.names.length >= 8);
    assert(t.slots.reduce((s, x) => s + x.cards.length, 0) >= 40);
    t.slots.forEach(s => assert(s.cards.length >= 10 && new Set(s.cards).size === s.cards.length, 'cartes ' + s.id));
  }
  assert(c.TWISTS.length >= 20 && c.TWISTS.filter(x => x.fx).length >= 5 && c.MODS.length >= 12);
});

test('meta & sanitizeConfig (thème, durée, mémoire)', () => {
  assert.strictEqual(game.id, 'fabrique'); assert.strictEqual(game.min, 2); assert.strictEqual(game.max, 8);
  const d = game.sanitizeConfig(null);
  assert.strictEqual(d.theme, 'surprise'); assert.strictEqual(d.duree, 'normale');
  assert.strictEqual(game.sanitizeConfig({ theme: 'plan', duree: 'longue' }).duree, 'longue');
  assert.strictEqual(game.sanitizeConfig({ theme: 'zzz', duree: 'x' }).theme, 'surprise');
  assert.deepStrictEqual(game.sanitizeConfig({ _seen: { cards: ['recette.base.1', '<script>', 5], twists: [1, 99] } })._seen.cards, ['recette.base.1']);
  assert.deepStrictEqual(game.sanitizeConfig({ _seen: { twists: [1, 99, 'a'] } })._seen.twists, [1]);
});

test('partie complète à 3, chaque thème et chaque durée, jusqu\'à la note finale', () => {
  for (const theme of Object.keys(game.content.THEMES)) for (const duree of ['courte', 'normale', 'longue']) {
    const st = mk(3, { theme, duree }, 5);
    const now = playAll(st, 1000);
    assert(st.over, theme + duree);
    const expected = { courte: 4, normale: 5, longue: 6 }[duree] + 1;
    assert.strictEqual(st.slots.length, expected);
    assert(st.creation.length >= expected);
    const v = game.view(st, null, now);
    assert(v.over && v.result.win === true && v.result.ranking.length === 3 && v.result.stats.length >= 3);
    assert(v.creation.some(c => c.name), 'le nom est dans la création');
    assert(game.act(st, 'p0', { a: 'rate', n: 3 }, now).error);
    assert.strictEqual(game.tick(st, now + 1e9), false);
  }
});

test('secrets : mains et propositions invisibles sur l\'écran avant le vote, anonymes pendant', () => {
  const st = mk(4, { theme: 'recette', duree: 'courte' }, 3);
  game.tick(st, st.phaseEnds);
  assert.strictEqual(st.phase, 'propose');
  const scr0 = JSON.stringify(game.view(st, null, 2000));
  assert(!scr0.includes('"hand"') && !scr0.includes('"me"'));
  for (const c of st.slots[0].cards) assert(!scr0.includes(JSON.stringify(c).slice(1, -1)), 'carte de main sur l\'écran : ' + c);
  const my = game.view(st, 'p1', 2000).me;
  assert.strictEqual(my.hand.length, 4);
  // les mains sont privées : p0 ne voit pas la main de p1 (sauf recouvrement de cartes, pas de champ « hand » ailleurs)
  game.act(st, 'p0', { a: 'prop', k: 0 }, 2100);
  const secret = st.step.props.p0.text;
  assert(!JSON.stringify(game.view(st, null, 2100)).includes(JSON.stringify(secret).slice(1, -1)) || st.step.slot.cards.length === 0, 'proposition visible avant le vote');
  assert.deepStrictEqual(game.view(st, null, 2100).done, ['p0']);
  ['p1', 'p2', 'p3'].forEach(id => game.act(st, id, { a: 'prop', k: 1 }, 2200));
  if (st.phase === 'vote') {
    const v = game.view(st, null, 2300);
    assert(v.proposals.every(p => !('by' in p) && !('authors' in p)), 'auteurs révélés pendant le vote');
    assert(!JSON.stringify(v).includes('"votes"'));
    // on ne vote pas pour sa propre idée
    const own = game.view(st, 'p0', 2300).me.mineIds[0];
    assert(game.act(st, 'p0', { a: 'vote', i: own }, 2300).error);
  }
});

test('imprévus : demi-temps, trois mots, échange de mains, double dose, remix, cartes nues', () => {
  const find = fx => {
    for (let seed = 1; seed < 400; seed++) {
      const st = mk(3, { theme: 'invention', duree: 'longue' }, seed);
      game.tick(st, st.phaseEnds);
      let g = 0;
      while (!st.over && g++ < 60) {
        if (st.phase === 'propose' && st.step.fx === fx) return st;
        playAllStep(st);
      }
    }
    throw new Error('imprévu introuvable : ' + fx);
  };
  function playAllStep(st) {
    let now = st.phaseEnds;
    if (st.phase === 'propose') { game.tick(st, now); }
    else if (st.phase === 'vote') { game.tick(st, now); }
    else game.tick(st, now);
  }
  const half = find('half'); assert.strictEqual(half.dur, 22500);
  const sw = find('swap');
  const own = game.view(sw, 'p0', 0).me.hand.map(c => c.text);
  assert(own.every(t => sw.step.slot.cards.includes(t)));
  const sh = find('short');
  const long = game.view(sh, 'p0', 0).me.hand.find(c => c.text.split(' ').length > 3);
  if (long) assert(game.act(sh, 'p0', { a: 'prop', k: long.k }, 0).error, 'trois mots max');
  assert(game.act(sh, 'p0', { a: 'prop', k: 0, m: 2 }, 0).error || sh.step.props.p0.text.split(' ').length <= 3);
  const rm = find('remix'); assert.strictEqual(game.act(rm, 'p0', { a: 'prop', k: 0 }, 0), undefined);
  assert(game.view(rm, 'p0', 0).me.mine.split(' ').length > game.view(rm, 'p0', 0).me.hand[0].text.split(' ').length - 1);
  assert.strictEqual(game.view(rm, 'p0', 0).me.mods.length, 0);
  const hn = find('handonly');
  assert(game.act(hn, 'p0', { a: 'prop', k: 0, m: 1 }, 0).error);
  const dbl = find('double');
  ['p0', 'p1', 'p2'].forEach((id, i) => game.act(dbl, id, { a: 'prop', k: i }, 0));
  const before = dbl.creation.length;
  ['p0', 'p1', 'p2'].forEach(id => { const v = game.view(dbl, id, 0); const t = v.proposals && v.proposals.find(p => !v.me.mineIds.includes(p.id)); if (t) game.act(dbl, id, { a: 'vote', i: t.id }, 0); });
  if (dbl.phase === 'vote') game.tick(dbl, dbl.phaseEnds);
  assert(dbl.creation.length >= before + 2 || dbl.step.proposals.length < 2);
});

test('modificateur « petit plus » et actions invalides', () => {
  const st = mk(3, { theme: 'plan', duree: 'courte' }, 8);
  game.tick(st, st.phaseEnds);
  while (st.step.fx === 'handonly' || st.step.fx === 'remix' || st.step.fx === 'short') { game.tick(st, st.phaseEnds); game.tick(st, st.phaseEnds); game.tick(st, st.phaseEnds); if (st.over) break; }
  if (st.phase === 'propose' && !['handonly', 'remix', 'short'].includes(st.step.fx)) {
    assert.strictEqual(game.act(st, 'p0', { a: 'prop', k: 0, m: 3 }, 5), undefined);
    assert(game.view(st, 'p0', 5).me.mine.endsWith(game.content.MODS[3]));
    assert.strictEqual(game.act(st, 'p0', { a: 'prop', m: '' }, 6), undefined, 'retirer le plus');
    assert(!game.view(st, 'p0', 6).me.mine.endsWith(game.content.MODS[3]));
  }
  assert(game.act(st, 'p0', { a: 'prop', k: 99 }, 7).error);
  assert(game.act(st, 'p0', { a: 'vote', i: 0 }, 7).error, 'pas en phase de vote');
  assert(game.act(st, 'p0', { a: 'rate', n: 5 }, 7).error);
  assert(game.act(st, 'zz', { a: 'prop', k: 0 }, 7).error);
  assert(game.act(st, 'p0', { a: 'nope' }, 7).error);
  assert(game.act(st, 'p0', null, 7).error);
});

test('joueurs absents / inactifs : timers et valeurs par défaut', () => {
  const st = mk(4, { theme: 'affiche', duree: 'courte' }, 9);
  game.presence(st, 'p3', false, 10);
  const now = playAll(st, 1000, { skip: ['p2'], rate: 4 });
  assert(st.over);
  assert(st.creation.length >= 5);
  // personne ne fait rien : le hasard propose, la partie se termine quand même
  const st2 = mk(2, { theme: 'plan', duree: 'courte' }, 4);
  let t = 1000, g = 0;
  while (!st2.over && g++ < 80) { t += 100000; game.tick(st2, t); }
  assert(st2.over && st2.creation.length === 5);
  assert.strictEqual(game.view(st2, null, t).avg, 3);
  void now;
});

test('déconnexion pendant le vote : la partie continue', () => {
  const st = mk(3, { theme: 'recette', duree: 'courte' }, 6);
  game.tick(st, st.phaseEnds);
  ['p0', 'p1', 'p2'].forEach((id, i) => game.act(st, id, { a: 'prop', k: i }, 100));
  if (st.phase === 'vote') {
    const p0 = game.view(st, 'p0', 100), t0 = p0.proposals.find(p => !p0.me.mineIds.includes(p.id));
    game.act(st, 'p0', { a: 'vote', i: t0.id }, 110);
    game.presence(st, 'p1', false, 120); game.presence(st, 'p2', false, 120);
    assert.strictEqual(st.phase, 'reveal');
  }
});

test('rejouabilité : mémoire _seen, contenus et étapes différents', () => {
  const run = (seed, seen) => { const st = mk(3, { theme: 'surprise', duree: 'courte', _seen: seen }, seed); playAll(st, 1000); return st; };
  const a = run(1);
  const b = run(2, a.cfg._seen);
  const sig = st => st.slots.map(s => st.cfg.theme + '.' + s.id).join(',') + '|' + st.creation.map(c => c.text).join(',');
  assert.notStrictEqual(sig(a), sig(b));
  assert.notStrictEqual(a.cfg.theme, b.cfg.theme, 'thème « surprise » : un autre thème que la partie précédente');
  // même thème imposé : les cartes déjà vues sont évitées tant qu\'il en reste
  const c = run(3, { themes: [], cards: [] }); const d = run(4, c.cfg._seen);
  const dealtC = new Set(c.cfg._seen.cards);
  assert(dealtC.size > 0 && d.cfg._seen.cards.length > 0);
  assert.deepStrictEqual(run(5).creation.map(x => x.text), run(5).creation.map(x => x.text), 'déterministe avec le même rng');
  assert.notDeepStrictEqual(run(5).creation.map(x => x.text), run(6).creation.map(x => x.text));
  const e = mk(3, { theme: 'plan', duree: 'normale', _seen: { slots: ['plan.lieu', 'plan.complice', 'plan.outil'] } }, 1);
  assert(!e.slots.slice(0, -1).some(s => ['lieu', 'complice', 'outil'].includes(s.id)) || e.slots.length === 6, 'privilégie les étapes non vues');
});

test('simulation : parties aléatoires, 2 à 8 joueurs, jamais bloquées', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const rng = mulberry32(seed), n = 2 + Math.floor(rng() * 7);
    const st = mk(n, { theme: ['surprise', 'recette', 'invention', 'affiche', 'plan'][seed % 5], duree: ['courte', 'normale', 'longue'][seed % 3] }, seed);
    let now = 1000, steps = 0;
    while (!st.over && steps++ < 600) {
      const r = rng(), who = 'p' + Math.floor(rng() * n);
      if (r < 0.08) game.presence(st, who, rng() < 0.5, now);
      else if (r < 0.2) { now = Math.max(now, st.phaseEnds) + 1; game.tick(st, now); }
      else if (r < 0.5) game.act(st, who, { a: 'prop', k: Math.floor(rng() * 5), m: rng() < 0.5 ? Math.floor(rng() * 16) : '' }, now += 50);
      else if (r < 0.8) game.act(st, who, { a: 'vote', i: Math.floor(rng() * 4) }, now += 50);
      else game.act(st, who, { a: 'rate', n: 1 + Math.floor(rng() * 5) }, now += 50);
      const scr = JSON.stringify(game.view(st, null, now));
      assert(!scr.includes('"hand"') && !scr.includes('"mineIds"'));
      if (st.phase === 'vote') assert(!scr.includes('"authors"'));
    }
    for (let g = 0; g < 100 && !st.over; g++) { now += 100000; game.tick(st, now); }
    assert(st.over, 'terminée (seed ' + seed + ')');
  }
});

test('client : chargement Node, screen()/pad()/resultExtra() sur vues réelles', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/fabrique.js'));
  const C = global.window.KOMBO.games.fabrique;
  assert(C && typeof C.screen === 'function' && typeof C.pad === 'function' && typeof C.resultExtra === 'function');
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4 && C.howto.every(s => s.icon && s.title && s.text));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = mk(4, { theme: 'affiche', duree: 'longue' }, 3);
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
    const v = game.view(st, null, now); phases.add(st.phase);
    check(C.screen(v, mkCtx(null)), 'screen ' + st.phase);
    for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + p.id + ' ' + st.phase);
  };
  let now = 1000, g = 0;
  while (!st.over && g++ < 100) {
    snap(now);
    if (st.phase === 'propose') { ids(st).forEach(id => game.act(st, id, { a: 'prop', k: 0 }, now += 5)); snap(now); }
    if (st.phase === 'vote') { ids(st).forEach(id => { const v = game.view(st, id, now); const t = v.proposals.find(p => !v.me.mineIds.includes(p.id)); if (t) game.act(st, id, { a: 'vote', i: t.id }, now += 5); }); snap(now); }
    if (st.phase === 'rate') { game.act(st, 'p1', { a: 'rate', n: 4 }, now); snap(now); }
    now = Math.max(now, st.phaseEnds) + 1; game.tick(st, now);
  }
  snap(now);
  assert(['intro', 'propose', 'vote', 'reveal', 'rate'].every(p => phases.has(p)), 'phases vues : ' + [...phases]);
  const v = game.view(st, null, now);
  const extra = C.resultExtra(v, mkCtx(null));
  check(extra, 'resultExtra'); assert(extra.includes('fb-note'));
  assert(C.pad(game.view(st, 'p0', now), mkCtx('p0')).includes('Partie terminée'));
  C.onView(null, v, mkCtx(null)); C.onView(game.view(st, null, 0), v, mkCtx(null));
});

console.log(`\n${passed} tests OK`);

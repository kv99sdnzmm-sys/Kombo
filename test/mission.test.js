'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/mission.js');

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

/** Joue la mission courante correctement en respectant les contraintes (le serveur est la seule source de vérité). */
function solve(st, now) {
  const m = st.m, d = m.data;
  let t = now;
  const A = (id, act, at) => (st.phase !== 'play' ? undefined : game.act(st, id, act, at));
  const bump = () => (t += 7000); // dépasse le délai du Prudent
  if (m.type === 'code') {
    const actor = ids(st).find(id => !m.roles[id].mech || m.roles[id].mech === 'lent' || m.roles[id].mech === 'flash' || m.roles[id].mech === 'bras');
    const bras = ids(st).find(id => m.roles[id].mech === 'bras');
    for (const dg of d.digits) { const who = bras || actor; assert.strictEqual(A( who, { a: 'digit', d: String(dg) }, bump()), undefined); }
  } else if (m.type === 'phrase') {
    for (let k = 0; k < d.chunks.length; k++) {
      const j = d.perm.indexOf(k);
      const who = st.order.filter(id => st.connected[id] !== false)[j % st.order.filter(id => st.connected[id] !== false).length];
      assert.strictEqual(A( who, { a: 'frag', i: j }, bump()), undefined);
    }
  } else if (m.type === 'order') {
    d.nums.forEach(v => {
      const j = d.items.indexOf(v);
      const h = st.order.filter(id => st.connected[id] !== false);
      assert.strictEqual(A( h[j % h.length], { a: 'num', v }, bump()), undefined);
    });
  } else if (m.type === 'quiz') {
    const el = ids(st).filter(id => !game.act.length && false);
    for (const id of ids(st)) {
      const r = A( id, { a: 'pick', i: d.answer }, bump());
      if (st.phase !== 'play') break;
      void r; void el;
    }
  } else {
    for (let r = 0; r < d.need; r++) ids(st).forEach(id => A( id, { a: 'tap' }, t += 50));
  }
  return t;
}
let T0 = 10000000;
function goTo(st, type) {
  let g = 0;
  while (st.m.type !== type && !st.over && g++ < 30) { for (let k = 0; k < 3; k++) { T0 += 1000000; game.tick(st, T0); } }
  assert.strictEqual(st.m.type, type);
}
function readyAll(st, now) { ids(st).forEach(id => game.act(st, id, { a: 'ready' }, now)); }

const SECRET_WORDS = st => {
  const m = st.m, d = m.data, out = [];
  if (m.type === 'phrase') d.chunks.forEach(c => out.push(c));
  if (m.type === 'quiz') { out.push(d.q.slice(0, 0)); d.hints.forEach(h => out.push('"' + d.choices[h] + '" n')); }
  return out.filter(Boolean);
};
function assertNoLeak(st, now) {
  const scr = JSON.stringify(game.view(st, null, now));
  assert(!scr.includes('"me"') && !scr.includes('"secret"'), 'vue écran : champ privé');
  assert(!scr.includes('"digits"') && !scr.includes('"hints"') && !scr.includes('"answer"'), 'vue écran : clés secrètes');
  if (st.phase === 'brief' || st.phase === 'play') {
    assert(!scr.includes('"reveal"') && !scr.includes('"verbal"') && !scr.includes('"mech"'), 'vue écran : rôles révélés trop tôt');
    for (const v of VERBAL_TEXTS) assert(!scr.includes(v), 'vue écran : contrainte ' + v);
  }
  if (st.phase === 'play' && st.m.type === 'code') {
    const d = st.m.data;
    // seuls les chiffres déjà saisis sont publics
    assert.deepStrictEqual(game.view(st, null, now).pub.entered, d.entered);
  }
  if (st.phase === 'play' && st.m.type === 'phrase') {
    const rest = st.m.data.chunks.slice(st.m.data.placed);
    const vv = game.view(st, null, now);
    for (const c of rest) assert(!vv.pub.placed.includes(c) || st.m.data.chunks.indexOf(c) < st.m.data.placed, 'vue écran : morceau non posé « ' + c + ' »');
    assert.strictEqual(vv.pub.placed.length, st.m.data.placed);
    assert(!JSON.stringify(vv.pub).includes('perm'));
  }
  if (st.phase === 'play' && st.m.type === 'quiz') {
    const d = st.m.data;
    assert(!scr.includes("n'est PAS"), 'indice sur l\'écran');
    assert.strictEqual(game.view(st, null, now).pub.struck.length, d.struck.length);
  }
  if (st.phase === 'play' && st.m.type === 'order') {
    const rest = st.m.data.nums.filter(n => !st.m.data.played.includes(n));
    const pub = game.view(st, null, now).pub;
    assert.strictEqual(pub.played.length + rest.length, pub.total);
    assert(!JSON.stringify(pub).includes('items'));
  }
}
const VERBAL_TEXTS = game.content.VERBAL.map(v => v.text).concat(Object.values(game.content.MECH).map(v => v.text));

console.log('La Mission');

test('contenu riche : banques de 40+ éléments', () => {
  const c = game.content;
  assert(c.PHRASES.length >= 40 && c.QUIZ.length >= 40 && c.VERBAL.length >= 12);
  assert(Object.values(c.STORIES).reduce((s, a) => s + a.length, 0) >= 40);
  c.PHRASES.forEach(p => assert(p[1].split(' ').length >= 8, 'phrase trop courte : ' + p[1]));
  c.QUIZ.forEach(q => assert(q.length === 5 && new Set(q.slice(1)).size === 4, 'quiz : ' + q[0]));
  assert(Object.keys(c.THEMES).length >= 3);
});

test('meta & sanitizeConfig (durées, thèmes, niveaux, mémoire)', () => {
  assert.strictEqual(game.id, 'mission');
  assert.strictEqual(game.min, 2); assert.strictEqual(game.max, 8);
  const d = game.sanitizeConfig(null);
  assert.strictEqual(d.missions, 7); assert.strictEqual(d.duree, 'normale'); assert.strictEqual(d.theme, 'mix'); assert.strictEqual(d.level, 'normal');
  assert.strictEqual(game.sanitizeConfig({ duree: 'courte' }).missions, 5);
  assert.strictEqual(game.sanitizeConfig({ duree: 'longue' }).missions, 9);
  assert.strictEqual(game.sanitizeConfig({ missions: 9 }).duree, 'longue');
  assert.strictEqual(game.sanitizeConfig({ theme: 'x', level: 'y', duree: 'z' }).theme, 'mix');
  assert.deepStrictEqual(game.sanitizeConfig({ _seen: { phrase: [1, 'a', -3, 999999] } })._seen.phrase, [1]);
});

test('2 joueurs : partie complète gagnée, tous types de missions', () => {
  const st = mk(2, { duree: 'courte', theme: 'mix', level: 'cool' }, 11);
  let now = 1000; const types = new Set();
  while (!st.over) {
    assert.strictEqual(st.phase, 'brief');
    assertNoLeak(st, now);
    readyAll(st, now);
    assert.strictEqual(st.phase, 'play');
    types.add(st.m.type);
    for (let i = 0; i < 2; i++) assertNoLeak(st, now);
    now = solve(st, now) + 100;
    assert.strictEqual(st.phase, 'done', 'mission ' + st.m.type + ' résolue');
    assertNoLeak(st, now);
    assert(game.view(st, null, now).outcome.reveal.length === 2);
    now += 8000; game.tick(st, now);
  }
  assert.strictEqual(st.win, true);
  assert.strictEqual(st.results.length, 5);
  const v = game.view(st, null, now);
  assert(v.over && v.result.win === true && Array.isArray(v.result.ranking) && v.result.stats.length >= 3);
  assert(types.size >= 3);
  assert(game.act(st, 'p0', { a: 'ready' }, now).error);
  assert.strictEqual(game.tick(st, now + 99999), false);
});

test('chaque thème et chaque niveau, 2 à 8 joueurs, parties jouables', () => {
  let seed = 100;
  for (const theme of Object.keys(game.content.THEMES)) for (const level of ['cool', 'normal', 'expert']) for (const n of [2, 3, 5, 8]) {
    const st = mk(n, { duree: 'courte', theme, level }, seed++);
    let now = 1000, guard = 0;
    while (!st.over && guard++ < 40) {
      readyAll(st, now);
      // fantôme/bras/prudent n'empêchent jamais de gagner : au moins un joueur est éligible
      const t = solve(st, now);
      assert.strictEqual(st.phase, 'done', `${theme}/${level}/${n} type ${st.m.type}`);
      now = t + 8000; game.tick(st, now);
    }
    assert(st.over && st.win, `${theme}/${level}/${n}`);
  }
});

test('contraintes : Bras, Fantôme, Prudent, Mémoire flash appliqués par le serveur', () => {
  const st = mk(4, { theme: 'chiffres', level: 'normal' }, 5);
  goTo(st, 'code');
  readyAll(st, 1000);
  const m = st.m;
  const [a, b, c, d] = ids(st);
  m.roles[a].mech = 'bras'; m.roles[b].mech = 'fantome'; m.roles[c].mech = 'lent'; m.roles[d].mech = 'flash';
  assert(game.act(st, b, { a: 'digit', d: '1' }, 2000).error, 'fantôme bloqué');
  assert(game.act(st, c, { a: 'digit', d: '1' }, 2000).error, 'non-bras bloqué');
  assert.strictEqual(game.act(st, a, { a: 'digit', d: '1' }, 2000), undefined);
  assert.strictEqual(game.view(st, b, 2000).me.can, false);
  // flash : secret masqué puis visible 3 s
  const hasSecret = game.view(st, d, 2000).me.hidden === true;
  assert(hasSecret, 'secret masqué');
  assert(!JSON.stringify(game.view(st, d, 2000)).includes('"secret"'));
  assert(game.act(st, a, { a: 'peek' }, 2000).error, 'peek réservé à flash');
  game.act(st, d, { a: 'peek' }, 3000);
  assert(game.view(st, d, 3500).me.secret, 'secret visible');
  assert.strictEqual(game.tick(st, 6100), true, 'le tick signale la fin du flash');
  assert(game.view(st, d, 6200).me.hidden);
  // le Bras se déconnecte : la contrainte tombe
  game.presence(st, a, false, 7000);
  assert.strictEqual(game.act(st, d, { a: 'digit', d: '2' }, 7000), undefined);
  // prudent : cooldown
  m.roles[c].mech = 'lent';
  assert.strictEqual(game.act(st, c, { a: 'digit', d: '3' }, 20000), undefined);
  assert(game.act(st, c, { a: 'digit', d: '4' }, 21000).error, 'cooldown');
});

test('code erroné : pénalité de temps, saisie remise à zéro', () => {
  const st = mk(3, { theme: 'chiffres', level: 'cool' }, 9);
  goTo(st, 'code');
  readyAll(st, 1000);
  const m = st.m; ids(st).forEach(id => { m.roles[id].mech = null; });
  const before = m.endsAt;
  const wrong = m.data.digits.map(x => (x + 1) % 10);
  wrong.forEach(dg => game.act(st, 'p0', { a: 'digit', d: String(dg) }, 1500));
  assert.strictEqual(m.errors, 1);
  assert(m.endsAt < before);
  assert.deepStrictEqual(m.data.entered, []);
  assert.strictEqual(game.view(st, null, 1500).event.type, 'bad');
  assert(game.act(st, 'p0', { a: 'digit', d: 'x' }, 1600).error);
  assert(game.act(st, 'p0', { a: 'zzz' }, 1600).error);
  assert(game.act(st, 'nobody', { a: 'ready' }, 1600).error);
});

test('phrase / ordre : mauvais ordre pénalisé, mauvais propriétaire refusé', () => {
  const st = mk(3, { theme: 'mots', level: 'cool' }, 21);
  goTo(st, 'phrase');
  assert.strictEqual(st.m.type, 'phrase');
  readyAll(st, 1000);
  const m = st.m, d = m.data;
  ids(st).forEach(id => { m.roles[id].mech = null; });
  const owner = j => st.order.filter(id => st.connected[id] !== false)[j % 3];
  const jWrong = d.perm.indexOf(1);
  assert.strictEqual(game.act(st, owner(jWrong), { a: 'frag', i: jWrong }, 1500), undefined);
  assert.strictEqual(m.errors, 1);
  const other = ids(st).find(id => id !== owner(jWrong));
  assert(game.act(st, other, { a: 'frag', i: jWrong }, 1600).error, 'pas son morceau');
  // la vue privée contient exactement les morceaux du joueur
  const pv = game.view(st, owner(0), 1600).me.secret;
  assert(pv.frags.length >= 1 && pv.frags.every(f => typeof f.t === 'string'));
});

test('quiz : consensus, mauvaise réponse barrée, indices privés cohérents', () => {
  const st = mk(3, { theme: 'mots', level: 'cool' }, 4);
  goTo(st, 'quiz');
  readyAll(st, 1000);
  const m = st.m, d = m.data;
  ids(st).forEach(id => { m.roles[id].mech = null; });
  // les indices privés ne désignent jamais la bonne réponse
  ids(st).forEach(id => {
    const s = game.view(st, id, 1000).me.secret;
    if (s && s.hints) s.hints.forEach(h => assert(!h.t.includes('« ' + d.choices[d.answer] + ' »'), 'indice faux'));
  });
  const wrong = [0, 1, 2, 3].find(k => k !== d.answer);
  game.act(st, 'p0', { a: 'pick', i: wrong }, 1100); game.act(st, 'p1', { a: 'pick', i: wrong }, 1100);
  assert.strictEqual(m.errors, 0, 'pas de consensus tant que p2 n\'a pas voté');
  game.act(st, 'p2', { a: 'pick', i: wrong }, 1100);
  assert.strictEqual(m.errors, 1); assert(d.struck.includes(wrong));
  assert(game.act(st, 'p0', { a: 'pick', i: wrong }, 1200).error);
  ids(st).forEach(id => game.act(st, id, { a: 'pick', i: d.answer }, 1300));
  assert.strictEqual(st.phase, 'done'); assert(m.ok);
});

test('synchro : fenêtre manquée = pénalité, déconnecté ignoré', () => {
  const st = mk(3, { theme: 'chiffres', level: 'cool' }, 33);
  goTo(st, 'sync');
  assert.strictEqual(st.m.type, 'sync');
  readyAll(st, 1000);
  game.act(st, 'p0', { a: 'tap' }, 2000);
  assert.strictEqual(game.tick(st, 2000 + 5000), true);
  assert.strictEqual(st.m.errors, 1);
  game.presence(st, 'p2', false, 8000);
  game.act(st, 'p0', { a: 'tap' }, 9000); game.act(st, 'p1', { a: 'tap' }, 9100);
  assert.strictEqual(st.m.data.rounds, 1, 'p2 déconnecté n\'est pas attendu');
});

test('temps écoulé / vies épuisées : défaite sans blocage ; joueur inactif', () => {
  const st = mk(2, { duree: 'longue', level: 'expert' }, 2); // 2 vies
  let now = 1000, guard = 0;
  while (!st.over && guard++ < 30) {
    // personne ne fait rien (même pas « prêt ») : tout part tout seul
    now += 16000; game.tick(st, now);               // fin du briefing
    assert(st.phase === 'play');
    now += 200000; assert.strictEqual(game.tick(st, now), true); // temps écoulé
    now += 8000; game.tick(st, now);
  }
  assert(st.over && st.win === false);
  assert.strictEqual(st.results.length, 2);
  const v = game.view(st, null, now);
  assert(v.result.win === false && v.result.title);
});

test('déconnexion en plein briefing / jeu : la partie continue', () => {
  const st = mk(3, { level: 'cool' }, 77);
  game.act(st, 'p0', { a: 'ready' }, 1100); game.act(st, 'p1', { a: 'ready' }, 1100);
  assert.strictEqual(st.phase, 'brief');
  game.presence(st, 'p2', false, 1200);
  assert.strictEqual(st.phase, 'play', 'le départ ne dépend pas du joueur parti');
  game.presence(st, 'p2', true, 1300);
  assert(game.view(st, 'p2', 1300).me.verbal);
});

test('rejouabilité : mémoire _seen et contenus différents d\'une partie à l\'autre', () => {
  const run = (seed, seen) => {
    const st = mk(3, { duree: 'longue', theme: 'mots', level: 'cool', _seen: seen }, seed);
    const sig = [];
    let now = 1000, g = 0;
    while (!st.over && g++ < 20) { readyAll(st, now); sig.push(st.m.type + ':' + (st.m.data.text || st.m.data.q || st.m.data.digits.join(''))); now = solve(st, now) + 8000; game.tick(st, now); }
    return { sig, seen: st.cfg._seen };
  };
  const a = run(1), b = run(2, a.seen);
  assert.notDeepStrictEqual(a.sig, b.sig);
  const tx = s => s.split(':').slice(1).join(':');
  const A = new Set(a.sig.filter(s => !s.startsWith('code') && !s.startsWith('sync')).map(tx));
  b.sig.filter(s => s.startsWith('phrase') || s.startsWith('quiz')).forEach(s => assert(!A.has(tx(s)), 'contenu rejoué : ' + s));
  // même graine sans mémoire => mêmes contenus (déterminisme), graine différente => autre ordre
  assert.deepStrictEqual(run(5).sig, run(5).sig);
  assert.notDeepStrictEqual(run(5).sig, run(6).sig);
});

test('simulation : parties aléatoires, jamais bloquées, jamais de fuite', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const rng = mulberry32(seed);
    const n = 2 + Math.floor(rng() * 7);
    const st = mk(n, { duree: 'courte', theme: ['mix', 'mots', 'chiffres', 'chaos'][seed % 4], level: ['cool', 'normal', 'expert'][seed % 3] }, seed);
    let now = 1000, steps = 0;
    while (!st.over && steps++ < 400) {
      const r = rng();
      const who = 'p' + Math.floor(rng() * n);
      if (r < 0.1) { game.presence(st, who, rng() < 0.5, now); }
      else if (r < 0.2) { now += 20000; game.tick(st, now); }
      else if (r < 0.5) game.act(st, who, { a: ['ready', 'digit', 'frag', 'num', 'pick', 'tap', 'peek', 'del'][Math.floor(rng() * 8)], d: String(Math.floor(rng() * 10)), i: Math.floor(rng() * 4), v: Math.floor(rng() * 99) }, now += 300);
      else { if (st.phase === 'brief') readyAll(st, now += 100); else if (st.phase === 'play' && rng() < 0.5) now = solve(st, now) + 50; else { now += 70000; game.tick(st, now); } }
      assertNoLeak(st, now);
    }
    if (!st.over) { for (let g = 0; g < 80 && !st.over; g++) { now += 200000; game.tick(st, now); } }
    assert(st.over, 'terminée (seed ' + seed + ')');
  }
});

test('client : chargement Node, screen()/pad() sur vues réelles, échappement', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/mission.js'));
  const C = global.window.KOMBO.games.mission;
  assert(C && typeof C.screen === 'function' && typeof C.pad === 'function');
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4 && C.howto.every(s => s.icon && s.title && s.text));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = mk(4, { duree: 'courte', theme: 'chaos', level: 'expert' }, 3);
  const players = st.players.map(p => ({ id: p.id, name: p.id === 'p0' ? evil : p.name, avatar: '🦊', team: null, connected: true }));
  const names = {}; players.forEach(p => { names[p.id] = p.name; });
  const mkCtx = id => ({
    me: id ? players.find(p => p.id === id) : null, players, isScreen: !id,
    name: i => esc(names[i] || '?'), av: (i) => '<span class="av">' + esc(names[i] || '?').slice(0, 2) + '</span>', esc,
    teamName: () => 'Équipe', now: () => 0, tone() {}, buzz() {},
  });
  const check = (html, label) => {
    assert(typeof html === 'string' && html.length > 60, label + ' vide');
    assert(!/undefined|\[object|NaN/.test(html), label + ' contient undefined/[object/NaN : ' + (html.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]);
    assert(!html.includes('<img src=x'), label + ' : nom non échappé');
  };
  const snap = now => {
    check(C.screen(game.view(st, null, now), mkCtx(null)), 'screen ' + st.phase + '/' + (st.m && st.m.type));
    for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + p.id + ' ' + st.phase + '/' + (st.m && st.m.type));
  };
  let now = 1000;
  const seen = new Set();
  let g = 0;
  while (!st.over && g++ < 12) {
    snap(now); readyAll(st, now); seen.add(st.m.type); snap(now);
    // une erreur volontaire puis la solution
    game.act(st, 'p1', { a: 'digit', d: '1' }, now); snap(now);
    ids(st).forEach(id => game.act(st, id, { a: 'peek' }, now));
    snap(now);
    now = solve(st, now) + 100; snap(now);
    now += 8000; game.tick(st, now);
  }
  snap(now);
  assert(seen.size >= 3, 'types vus : ' + [...seen]);
  const html = C.pad(game.view(st, 'p0', now), mkCtx('p0'));
  assert(html.includes('Partie terminée'));
  C.onView(null, game.view(st, null, now), mkCtx(null));
  C.onView(game.view(st, null, 0), game.view(st, null, now), mkCtx(null));
});

console.log(`\n${passed} tests OK`);

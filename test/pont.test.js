'use strict';
const assert = require('assert');
const path = require('path');
const game = require('../games/pont.js');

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
const mk = (n0, n1, cfg, seed) => {
  const players = [];
  for (let i = 0; i < n0; i++) players.push({ id: 'a' + i, name: 'A' + i, team: 0 });
  for (let i = 0; i < n1; i++) players.push({ id: 'b' + i, name: 'B' + i, team: 1 });
  return game.create(players, Object.assign({ mode: 'teams' }, cfg || {}), 1000, mulberry32(seed || 7));
};
const builders = st => st.players.filter(p => p.team === st.builderTeam).map(p => p.id);
const guides = st => st.players.filter(p => p.team === st.guideTeam).map(p => p.id);
const WORDS = ['rouge', 'bleu', 'vert', 'jaune', 'cercle', 'triangle', 'carre', 'etoile', '"keys"', '"lock"', '"answer"', '"attrs"'];
function assertNoLeak(st, now) {
  const s = JSON.stringify(game.view(st, null, now));
  for (const w of WORDS) assert(!s.includes(w), 'fuite sur la vue écran : ' + w);
  for (const p of st.players) {
    const v = JSON.stringify(game.view(st, p.id, now));
    assert(!v.includes('"lock"') && !v.includes('"answer"'), 'fuite lock/answer sur vue privée');
  }
}
function wrongKey(st) { return st.keys.find(k => k.id !== st.answer && !st.struck.includes(k.id)).id; }

console.log('Le Pont');

test('meta & sanitizeConfig', () => {
  assert.strictEqual(game.id, 'pont');
  assert.strictEqual(game.needsTeams, 2);
  assert.deepStrictEqual(game.sanitizeConfig({ planks: 10 }), { planks: 10 });
  assert.deepStrictEqual(game.sanitizeConfig({ planks: 7 }), { planks: 8 });
  assert.deepStrictEqual(game.sanitizeConfig(null), { planks: 8 });
  assert.deepStrictEqual(game.sanitizeConfig({ planks: '6' }), { planks: 6 });
});

test('1v1 : partie complète gagnée, rôles alternés, aucune fuite', () => {
  const st = mk(1, 1, { planks: 6 });
  let now = 1000, lastGuide = null;
  while (!st.over) {
    assert.notStrictEqual(st.guideTeam, lastGuide, 'les rôles doivent alterner');
    lastGuide = st.guideTeam;
    assertNoLeak(st, now);
    // le guide solo voit les 3 attributs
    const g = game.view(st, guides(st)[0], now);
    assert.strictEqual(g.role, 'guide');
    assert.strictEqual(g.attrs.length, 3);
    assert.deepStrictEqual(g.attrs.map(a => a.v), [st.lock.c, st.lock.s, st.lock.n]);
    const b = game.view(st, builders(st)[0], now);
    assert.strictEqual(b.role, 'builder');
    assert(b.keys.length >= 4 && b.keys.length <= 6);
    // le guide ne peut pas agir
    assert(game.act(st, guides(st)[0], { a: 'pick', k: st.answer }, now).error);
    now += 5000;
    assert.strictEqual(game.act(st, builders(st)[0], { a: 'pick', k: st.answer }, now), undefined);
  }
  assert.strictEqual(st.win, true);
  assert.strictEqual(st.placed, 6);
  assert.strictEqual(st.lives, 3);
  assert(st.score >= 6 * 100 + 3 * 200);
  const v = game.view(st, null, now);
  assert(v.over && v.result.win === true && Array.isArray(v.result.ranking) && v.result.stats.length);
  assert(game.isOver(st));
  assert(game.act(st, 'a0', { a: 'pick', k: 'k0' }, now).error);
  assert.strictEqual(game.tick(st, now + 99999), false);
});

test('2v3 : répartition des attributs, consensus, mauvaise clé', () => {
  const st = mk(2, 3, { planks: 8 }, 21);
  const now = 2000;
  // guide = équipe 0 (2 joueurs) : chaque attribut a exactement un détenteur
  const seen = [];
  for (const id of guides(st)) for (const a of game.view(st, id, now).attrs) seen.push(a.k);
  assert.deepStrictEqual(seen.slice().sort(), ['c', 'n', 's']);
  // constructeurs = équipe 1 (3 joueurs)
  const bs = builders(st);
  assert.strictEqual(bs.length, 3);
  // pas de consensus tant que tout le monde n'a pas choisi
  game.act(st, bs[0], { a: 'pick', k: st.answer }, now);
  game.act(st, bs[1], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.placed, 0);
  assert.strictEqual(game.view(st, null, now).builders.picked, 2);
  assert.strictEqual(game.view(st, bs[2], now).team, 1, 'le joueur reconnecté retrouve sa vue');
  // désélection par re-toucher
  game.act(st, bs[1], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(game.view(st, null, now).builders.picked, 1);
  // désaccord : pas de résolution
  game.act(st, bs[1], { a: 'pick', k: wrongKey(st) }, now);
  game.act(st, bs[2], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.placed, 0);
  assert.strictEqual(st.lives, 3);
  // la vue du constructeur montre les sélections de ses coéquipiers
  assert.strictEqual(Object.keys(game.view(st, bs[0], now).picks).length, 3);
  // tout le monde choisit la MÊME mauvaise clé : −1 solidité, clé barrée, sélections effacées
  const bad = wrongKey(st);
  for (const id of bs) if (st.picks[id] !== bad) game.act(st, id, { a: 'pick', k: bad }, now);
  assert.strictEqual(st.lives, 2);
  assert(st.struck.includes(bad));
  assert.deepStrictEqual(st.picks, {});
  assert(game.act(st, bs[0], { a: 'pick', k: bad }, now).error);
  assert.strictEqual(st.placed, 0, 'la même planche continue');
  assert.strictEqual(game.view(st, null, now).event.type, 'crack');
  // bonne clé unanime : planche posée, rôles inversés
  const gBefore = st.guideTeam;
  for (const id of bs) game.act(st, id, { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.placed, 1);
  assert.notStrictEqual(st.guideTeam, gBefore);
  assert.deepStrictEqual(game.view(st, null, now).built, [1]);
  assertNoLeak(st, now);
});

test('actions invalides', () => {
  const st = mk(2, 2, {}, 3);
  const b = builders(st)[0];
  assert(game.act(st, b, { a: 'nope' }, 1).error);
  assert(game.act(st, b, { a: 'pick', k: 'zzz' }, 1).error);
  assert(game.act(st, b, { a: 'pick' }, 1).error);
  assert(game.act(st, 'inconnu', { a: 'pick', k: 'k0' }, 1).error);
  assert(game.act(st, b, null, 1).error);
  assert.strictEqual(st.lives, 3);
});

test('difficulté : 4→6 clés, leurres à un seul attribut dès la 3ᵉ planche', () => {
  const st = mk(1, 1, { planks: 10 }, 99);
  let now = 0;
  const near = k => ['c', 's', 'n'].filter(a => k[a] !== st.lock[a]).length === 1;
  while (!st.over) {
    const exp = Math.min(6, 4 + Math.floor(st.placed / 3));
    assert.strictEqual(st.keys.length, exp, 'nb de clés planche ' + st.placed);
    assert.strictEqual(new Set(st.keys.map(k => k.c + k.s + k.n)).size, st.keys.length, 'clés distinctes');
    assert.strictEqual(st.keys.filter(k => k.c === st.lock.c && k.s === st.lock.s && k.n === st.lock.n).length, 1, 'une seule bonne clé');
    if (st.placed >= 2) assert(st.keys.filter(k => near(k)).length >= 2, 'leurres proches');
    game.act(st, builders(st)[0], { a: 'pick', k: st.answer }, now += 1000);
  }
  assert.strictEqual(st.win, true);
});

test('chrono : 45 s, réduit de 3 s toutes les 3 planches, min 30 s', () => {
  const st = mk(1, 1, { planks: 10 }, 5);
  assert.strictEqual(st.dur, 45000);
  let now = 1000;
  for (let i = 0; i < 3; i++) game.act(st, builders(st)[0], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.dur, 42000);
  for (let i = 0; i < 3; i++) game.act(st, builders(st)[0], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.dur, 39000);
});

test('temps écoulé : −1 solidité, nouveau verrou, rôles inversés ; 3 fois = défaite', () => {
  const st = mk(2, 2, { planks: 6 }, 11);
  let now = 1000;
  assert.strictEqual(game.tick(st, now + 10), false);
  const g0 = st.guideTeam, lock0 = st.lock;
  now = st.endsAt + 1;
  assert.strictEqual(game.tick(st, now), true);
  assert.strictEqual(st.lives, 2);
  assert.strictEqual(st.placed, 0);
  assert.notStrictEqual(st.guideTeam, g0);
  assert.notDeepStrictEqual(st.lock, lock0);
  assert.strictEqual(st.endsAt, now + st.dur);
  assert.strictEqual(game.view(st, null, now).event.type, 'timeout');
  now = st.endsAt + 1; game.tick(st, now);
  assert.strictEqual(st.lives, 1);
  now = st.endsAt + 1; game.tick(st, now);
  assert.strictEqual(st.lives, 0);
  assert.strictEqual(st.over, true);
  assert.strictEqual(st.win, false);
  const v = game.view(st, null, now);
  assert(v.over && v.result.win === false && /effondr/.test(v.result.title));
});

test('défaite par 3 mauvaises clés', () => {
  const st = mk(1, 1, { planks: 6 }, 13);
  const b = builders(st)[0];
  for (let i = 0; i < 3; i++) game.act(st, b, { a: 'pick', k: wrongKey(st) }, 5000);
  assert.strictEqual(st.over, true);
  assert.strictEqual(st.win, false);
  assert.strictEqual(st.lives, 0);
  assert.strictEqual(st.wrong, 3);
});

test('déconnexion d\'un constructeur : le consensus ne l\'attend pas', () => {
  const st = mk(2, 3, { planks: 8 }, 31);
  const bs = builders(st), now = 3000;
  game.act(st, bs[0], { a: 'pick', k: st.answer }, now);
  game.act(st, bs[1], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.placed, 0);
  game.presence(st, bs[2], false, now);   // le 3ᵉ se déconnecte : les 2 autres sont d'accord
  assert.strictEqual(st.placed, 1);
  assert.strictEqual(st.over, false);
});

test('déconnexion : un constructeur déconnecté + les autres jouent normalement', () => {
  const st = mk(2, 3, { planks: 8 }, 41);
  const bs = builders(st), now = 3000;
  game.presence(st, bs[2], false, now);
  const v = game.view(st, null, now);
  assert.strictEqual(v.builders.total, 2);
  game.act(st, bs[0], { a: 'pick', k: st.answer }, now);
  game.act(st, bs[1], { a: 'pick', k: st.answer }, now);
  assert.strictEqual(st.placed, 1);
  // reconnexion : il rejoint la partie sans casser l'état
  game.presence(st, bs[2], true, now + 10);
  assert.strictEqual(st.connected[bs[2]], true);
  assert.strictEqual(game.view(st, bs[2], now).team, 1, 'le joueur reconnecté retrouve sa vue');
});

test('tout le groupe constructeur déconnecté : la partie ne bloque pas (timeout)', () => {
  const st = mk(1, 2, { planks: 6 }, 51);
  const bs = builders(st);
  bs.forEach(id => game.presence(st, id, false, 2000));
  assert.strictEqual(st.over, false);
  assert.strictEqual(game.view(st, null, 2000).builders.total, 0);
  const now = st.endsAt + 1;
  assert.strictEqual(game.tick(st, now), true);
  assert.strictEqual(st.lives, 2);
  assert(!builders(st).includes(bs[0]), 'les rôles ont été inversés après le temps écoulé');
});

test('déconnexion d\'un guide : ses attributs sont redistribués', () => {
  const st = mk(2, 2, { planks: 6 }, 61);
  const gs = guides(st);
  game.presence(st, gs[0], false, 1);
  const v = game.view(st, gs[1], 1);
  assert.strictEqual(v.attrs.length, 3, "le guide restant voit tout le verrou");
  assert.deepStrictEqual(v.attrs.map(a => a.v), [st.lock.c, st.lock.s, st.lock.n]);
});

test('équipes déséquilibrées / vides : rééquilibrage à la création', () => {
  const st = game.create([{ id: 'x', name: 'X', team: 0 }, { id: 'y', name: 'Y', team: 0 }], { mode: 'teams' }, 0, mulberry32(1));
  assert(st.players.some(p => p.team === 1) && st.players.some(p => p.team === 0));
  const st2 = game.create([{ id: 'x', name: 'X' }, { id: 'y', name: 'Y' }, { id: 'z', name: 'Z' }], {}, 0, mulberry32(1));
  assert(st2.players.every(p => p.team === 0 || p.team === 1));
});

test('simulation : 12 joueurs, parties aléatoires, jamais bloquée', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = mulberry32(seed);
    const st = mk(1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6), { planks: [6, 8, 10][seed % 3] }, seed);
    let now = 1000, steps = 0;
    while (!st.over && steps++ < 500) {
      const r = rng();
      if (r < 0.15) { now = st.endsAt + 1; game.tick(st, now); }
      else {
        const bs = builders(st);
        const key = r < 0.35 ? wrongKey(st) : st.answer;
        bs.forEach(id => game.act(st, id, { a: 'pick', k: key }, now += 100));
      }
      assertNoLeak(st, now);
    }
    assert(st.over, 'partie terminée (seed ' + seed + ')');
  }
});

test('client : screen()/pad() sur des vues réelles', () => {
  global.window = {};
  require(path.join(__dirname, '../public/js/games/pont.js'));
  const C = global.window.KOMBO.games.pont;
  assert(C && typeof C.screen === 'function' && typeof C.pad === 'function');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const st = mk(2, 3, { planks: 8 }, 77);
  const evil = '<img src=x onerror=alert(1)>';
  const players = st.players.map(p => ({ id: p.id, name: p.id === 'b0' ? evil : p.name, avatar: '🦊', team: p.team, connected: true }));
  const names = {}; players.forEach(p => { names[p.id] = p.name; });
  const mkCtx = id => ({
    me: id ? players.find(p => p.id === id) : null, players, isScreen: !id,
    name: i => esc(names[i] || '?'), av: (i, s) => '<span class="av">' + esc(names[i] || '?').slice(0, 2) + '</span>',
    esc, teamName: t => (t === 0 ? 'Rive Bleue' : 'Rive Rose'), now: () => 0, tone() {}, buzz() {},
  });
  const check = (html, label) => {
    assert(typeof html === 'string' && html.length > 100, label + ' vide');
    assert(!/undefined|\[object|NaN/.test(html), label + ' contient undefined/[object/NaN : ' + (html.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]);
    assert(!html.includes('<img src=x'), label + ' : nom non échappé');
  };
  const steps = [];
  const snap = () => {
    const now = 5000;
    check(C.screen(game.view(st, null, now), mkCtx(null)), 'screen');
    for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + p.id);
  };
  snap();
  game.act(st, builders(st)[0], { a: 'pick', k: st.answer }, 5000); snap();
  for (const id of builders(st)) game.act(st, id, { a: 'pick', k: wrongKey(st) }, 5000); snap();
  while (!st.over) builders(st).forEach(id => game.act(st, id, { a: 'pick', k: st.answer }, 5000));
  snap();
  // vue de victoire complète : jonction
  assert(C.screen(game.view(st, null, 5000), mkCtx(null)).includes('pt-join'));
  const html = C.pad(game.view(st, 'a0', 5000), mkCtx('a0'));
  assert(html.includes('Partie terminée'));
  // clés + attributs rendus selon le rôle
  const st2 = mk(1, 1, { planks: 6 }, 5);
  const gp = C.pad(game.view(st2, guides(st2)[0], 0), mkCtx(guides(st2)[0]));
  assert(gp.includes('pt-acard') && gp.includes('sans montrer ton écran'));
  const bp = C.pad(game.view(st2, builders(st2)[0], 0), mkCtx(builders(st2)[0]));
  assert(bp.includes('data-act="pick"') && (bp.match(/data-k="/g) || []).length === st2.keys.length);
  // onView ne plante pas
  C.onView(null, game.view(st2, null, 0), mkCtx(null));
  C.onView(game.view(st2, null, 0), game.view(st, null, 0), mkCtx(null));
});

console.log(`\n${passed} tests OK`);

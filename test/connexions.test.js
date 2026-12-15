'use strict';
const assert = require('assert');
const game = require('../games/connexions.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null }));
const mk = (n, cfg, seed) => game.create(P(n), Object.assign({ mode: 'solo' }, cfg), 1000, mulberry32(seed || 3));
const ids = st => st.players.map(p => p.id);

console.log('Connexions');

test('banque : 40+ catégories, 8 mots, aucun mot en double', () => {
  assert(game.CATS.length >= 40);
  const seen = new Set();
  for (const c of game.CATS) { assert.strictEqual(c.w.length, 8); for (const w of c.w) { const k = w.toLowerCase(); assert(!seen.has(k), 'doublon ' + w); seen.add(k); } }
});

test('sanitizeConfig', () => {
  assert.deepStrictEqual(game.sanitizeConfig({ variant: 'x', theme: 'y', duree: 'z' }), { _seen: { cats: [] }, variant: 'mix', theme: 'tout', duree: 'normale' });
  const s = game.sanitizeConfig({ variant: 'groupes', theme: 'vie', duree: 'longue', _seen: { cats: [1, 999, 'a'] } });
  assert.strictEqual(s.duree, 'longue'); assert.deepStrictEqual(s._seen.cats, [1]);
});

test('durées courte/normale/longue', () => {
  assert.strictEqual(mk(3, { duree: 'courte' }).rounds, 6);
  assert.strictEqual(mk(3, { duree: 'normale' }).rounds, 9);
  assert.strictEqual(mk(3, { duree: 'longue' }).rounds, 13);
});

function playLien(st, now, good) {
  const r = st.r;
  for (const id of ids(st)) assert.strictEqual(game.act(st, id, { a: 'pick', i: good ? r.answer : (r.answer + 1) % r.options.length }, now), undefined);
}

test('lien : partie complète, secret absent de la vue écran, stages progressifs', () => {
  const st = mk(3, { variant: 'lien', duree: 'courte' });
  let now = 1000;
  const first = game.view(st, null, now);
  assert.strictEqual(first.words.length, 4);
  assert(!JSON.stringify(first).includes('"answer"'));
  assert.strictEqual(first.hint, null);
  now += 13000; assert(game.tick(st, now)); assert.strictEqual(game.view(st, null, now).words.length, 5);
  now += 12000; assert(game.tick(st, now)); const v3 = game.view(st, null, now);
  assert.strictEqual(v3.words.length, 6); assert(v3.hint && v3.hint.includes('lettres'));
  let n = 0;
  while (!st.over) {
    if (st.phase === 'question') { playLien(st, now, n % 2 === 0); assert.strictEqual(st.phase, 'reveal'); const v = game.view(st, null, now); assert(v.reveal && v.gains); n++; }
    now += 8000; game.tick(st, now);
    assert(n < 20);
  }
  const v = game.view(st, null, now);
  assert(v.over && v.result.ranking.length === 3 && v.result.ranking[0].rank === 1);
  assert(game.act(st, 'p0', { a: 'pick', i: 0 }, now).error);
});

test('lien : points décroissants avec les indices, bonus au plus rapide', () => {
  const st = mk(3, { variant: 'lien' });
  const r = st.r;
  game.act(st, 'p0', { a: 'pick', i: r.answer }, 1500);
  game.act(st, 'p1', { a: 'pick', i: r.answer }, 14000);
  game.act(st, 'p2', { a: 'pick', i: (r.answer + 1) % 4 }, 15000);
  assert.strictEqual(st.phase, 'reveal');
  assert.strictEqual(r.gains.p0, 350); assert.strictEqual(r.gains.p1, 200); assert.strictEqual(r.gains.p2, 0);
  assert(game.act(st, 'p0', { a: 'pick', i: 0 }, 16000).error);
});

test('intrus : mot barré, actions invalides, timeout', () => {
  const st = mk(3, { variant: 'intrus' });
  const r = st.r;
  assert(game.act(st, 'p0', { a: 'pick', i: 9 }, 1500).error);
  assert(game.act(st, 'zzz', { a: 'pick', i: 0 }, 1500).error);
  assert(game.act(st, 'p0', { a: 'tog', i: 0 }, 1500).error);
  assert(game.act(st, 'p0', { a: 'nope' }, 1500).error);
  assert.deepStrictEqual(game.view(st, null, 1500).crossed, []);
  game.tick(st, 1000 + 25000);
  const v = game.view(st, null, 26000); assert.deepStrictEqual(v.crossed, [r.cross]); assert(v.hint);
  assert(r.cross !== r.answer);
  assert(game.act(st, 'p0', { a: 'pick', i: r.cross }, 26000).error);
  game.act(st, 'p0', { a: 'pick', i: r.answer }, 26000);
  assert.strictEqual(st.phase, 'question');
  game.tick(st, 1000 + 31000);
  assert.strictEqual(st.phase, 'reveal');
  assert.strictEqual(r.gains.p0, 150); assert.strictEqual(r.gains.p1, 0);
});

test('groupes : sélection, presque, blocage, deux groupes, secrets', () => {
  const st = mk(3, { variant: 'groupes' });
  const r = st.r;
  const s = JSON.stringify(game.view(st, null, 1000));
  assert(!s.includes(r.cats[0].t) && !s.includes('"g"') && !s.includes('"found"'));
  const g0 = r.g.map((g, i) => (g === 0 ? i : -1)).filter(i => i >= 0);
  const g1 = r.g.map((g, i) => (g === 1 ? i : -1)).filter(i => i >= 0);
  // 3/4 -> presque
  [g0[0], g0[1], g0[2], g1[0]].forEach(i => game.act(st, 'p0', { a: 'tog', i }, 2000));
  assert.deepStrictEqual(game.view(st, 'p0', 2000).me.sel.length, 4);
  assert(game.act(st, 'p0', { a: 'tog', i: g1[1] }, 2000).error);
  const e = game.act(st, 'p0', { a: 'submit' }, 2000);
  assert(e.error.includes('Presque'));
  assert(game.act(st, 'p0', { a: 'tog', i: 0 }, 2500).error, 'blocage 2 s');
  g0.forEach(i => game.act(st, 'p0', { a: 'tog', i }, 4000));
  assert.strictEqual(game.act(st, 'p0', { a: 'submit' }, 4000), undefined);
  const mine = game.view(st, 'p0', 4000).me;
  assert.strictEqual(mine.found.length, 1); assert.strictEqual(mine.found[0].title, r.cats[0].t);
  assert(!JSON.stringify(game.view(st, null, 4000)).includes(r.cats[0].t));
  assert(!JSON.stringify(game.view(st, 'p1', 4000)).includes(r.cats[0].t));
  assert(game.act(st, 'p0', { a: 'tog', i: g0[0] }, 4000).error);
  g1.forEach(i => game.act(st, 'p0', { a: 'tog', i }, 5000)); game.act(st, 'p0', { a: 'submit' }, 5000);
  assert.strictEqual(game.view(st, null, 5000).prog.p0, 2);
  // p1 et p2 : p2 se déconnecte, p1 finit -> manche résolue
  game.presence(st, 'p2', false, 6000);
  [g0, g1].forEach(g => { g.forEach(i => game.act(st, 'p1', { a: 'tog', i }, 6000)); game.act(st, 'p1', { a: 'submit' }, 6000); });
  assert.strictEqual(st.phase, 'reveal');
  const v = game.view(st, null, 6000);
  assert(v.reveal.groups.length === 2 && v.gains.p0 > 0 && v.gains.p2 === 0);
});

test('vote : décision de groupe, égalité = échec, déconnexion', () => {
  const st = mk(4, { variant: 'vote' });
  const r = st.r; const bad = (r.answer + 1) % 4;
  assert(!JSON.stringify(game.view(st, null, 1000)).includes('"answer"'));
  game.act(st, 'p0', { a: 'pick', i: r.answer }, 2000);
  game.act(st, 'p0', { a: 'pick', i: bad }, 2100); // changement autorisé
  game.act(st, 'p0', { a: 'pick', i: r.answer }, 2200);
  game.act(st, 'p1', { a: 'pick', i: r.answer }, 2300);
  game.act(st, 'p2', { a: 'pick', i: bad }, 2300);
  game.presence(st, 'p3', false, 2400);
  assert.strictEqual(st.phase, 'reveal', 'tous les connectés ont voté');
  assert(st.r.groupOk, '2 voix contre 1 : majorité');
  const t = mk(4, { variant: 'vote' }); const rr = t.r;
  game.act(t, 'p0', { a: 'pick', i: rr.answer }, 2000); game.act(t, 'p1', { a: 'pick', i: rr.answer }, 2000);
  game.act(t, 'p2', { a: 'pick', i: (rr.answer + 1) % 4 }, 2000); game.act(t, 'p3', { a: 'pick', i: (rr.answer + 1) % 4 }, 2000);
  assert(!rr.groupOk, 'égalité = échec');
});

test('vote : majorité correcte rapporte à tous', () => {
  const st = mk(3, { variant: 'vote' });
  const r = st.r; const bad = (r.answer + 1) % 4;
  game.act(st, 'p0', { a: 'pick', i: r.answer }, 2000);
  game.act(st, 'p1', { a: 'pick', i: r.answer }, 2000);
  game.act(st, 'p2', { a: 'pick', i: bad }, 2000);
  assert.strictEqual(st.phase, 'reveal'); assert(r.groupOk);
  assert.strictEqual(r.gains.p0, 350); assert.strictEqual(r.gains.p2, 300);
});

test('mix : toutes les variantes, partie sans réponse = timers seuls, déconnectés', () => {
  const st = mk(3, { variant: 'mix', duree: 'longue' }, 11);
  assert(new Set(st.plan).size === 4);
  let now = 1000, guard = 0;
  ids(st).forEach(id => game.presence(st, id, false, now));
  while (!st.over && guard++ < 500) { now += 5000; game.tick(st, now); }
  assert(st.over); assert(game.view(st, null, now).result.ranking.length === 3);
});

test('rejouabilité : mémoire _seen, contenu différent à chaque create', () => {
  const seen = { cats: [] };
  const used = [];
  for (let i = 0; i < 3; i++) {
    const st = game.create(P(3), { variant: 'lien', duree: 'courte', _seen: seen }, 0, mulberry32(100 + i));
    const titles = []; let now = 0;
    while (!st.over) { titles.push(st.r.cat.t); now += 100000; game.tick(st, now); now += 100000; game.tick(st, now); }
    used.push(titles);
  }
  const flat = [].concat(...used);
  assert.strictEqual(new Set(flat).size, flat.length, 'aucune catégorie rejouée tant que la banque n\'est pas épuisée');
  assert.notDeepStrictEqual(used[0], used[1]);
  const a = game.create(P(3), { variant: 'lien' }, 0, mulberry32(1)).r.words.join();
  const b = game.create(P(3), { variant: 'lien' }, 0, mulberry32(2)).r.words.join();
  assert.notStrictEqual(a, b);
});

test('client : chargeable, rendu sans undefined, noms échappés', () => {
  global.window = {};
  require('../public/js/games/connexions.js');
  const C = global.window.KOMBO.games.connexions;
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  for (const variant of ['lien', 'intrus', 'groupes', 'vote']) {
    const st = mk(3, { variant }, 5);
    st.byId.p1.name = evil;
    const players = st.players.map(p => ({ id: p.id, name: p.id === 'p1' ? evil : p.name, avatar: 'x', connected: true }));
    const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc((players.find(p => p.id === i) || {}).name), av: () => '<span class="av">x</span>', esc, teamName: () => '', now: () => 0, tone() {}, buzz() {} });
    const check = (h, l) => { assert(typeof h === 'string' && h.length > 80, l); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]); assert(!h.includes('<img src=x'), l + ' non échappé'); };
    const snap = now => { check(C.screen(game.view(st, null, now), mkCtx(null)), variant + ' screen'); for (const id of ids(st)) check(C.pad(game.view(st, id, now), mkCtx(id)), variant + ' pad'); };
    snap(1000);
    game.tick(st, 40000); snap(40000);
    if (variant === 'groupes') { const r = st.r; const g0 = r.g.map((g, i) => (g === 0 ? i : -1)).filter(i => i >= 0); g0.forEach(i => game.act(st, 'p0', { a: 'tog', i }, 41000)); snap(41000); game.act(st, 'p0', { a: 'submit' }, 41000); snap(41000); }
    else ids(st).forEach(id => game.act(st, id, { a: 'pick', i: 0 }, 41000));
    game.tick(st, 120000); snap(120000);
    let t = 120000; while (!st.over) { t += 100000; game.tick(st, t); }
    snap(t);
    C.onView(null, game.view(st, null, t), mkCtx(null));
  }
});

console.log(`\n${passed} tests OK`);

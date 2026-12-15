'use strict';
const assert = require('assert');
const game = require('../games/projet.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null }));
const mk = (n, cfg, seed) => game.create(P(n), Object.assign({ mode: 'solo' }, cfg), 1000, mulberry32(seed || 3));
const ids = st => st.players.map(p => p.id);

console.log('Projet impossible');

test('banques : 40+ briefs, 12 cartes par rubrique, 12 étiquettes couvertes, 4 formulations', () => {
  const c = game.content;
  assert(c.BRIEFS.length >= 40);
  const cnt = {};
  for (const [key, s] of Object.entries(c.SLOTS)) { assert.strictEqual(s.cards.length, 12, key); s.cards.forEach(x => { assert(x.f >= 1 && x.f <= 9); x.tags.forEach(t => { assert(c.TAGS.includes(t)); cnt[t] = (cnt[t] || 0) + 1; }); }); }
  c.TAGS.forEach(t => { assert(cnt[t] >= 4, t); assert.strictEqual(c.CONSTRAINT_TEXT[t].length, 4); });
});

test('sanitizeConfig & durées', () => {
  const s = game.sanitizeConfig({ theme: 'x', duree: 'y', contraintes: 5 });
  assert.strictEqual(s.theme, 'mix'); assert.strictEqual(s.duree, 'normale'); assert.strictEqual(s.contraintes, 1);
  assert.strictEqual(game.sanitizeConfig({ contraintes: '2' }).contraintes, 2);
  assert.strictEqual(mk(3, { duree: 'courte' }).slots.length, 4);
  assert.strictEqual(mk(3, { duree: 'longue' }).slots.length, 8);
  const st = mk(4, { duree: 'normale' }); assert.strictEqual(st.slots[5], 'nom'); assert.strictEqual(new Set(st.slots).size, 6);
  assert.strictEqual(mk(3, { theme: 'fantasy' }).brief.th, 'fantasy');
  assert.strictEqual(mk(3, { contraintes: 2 }).cons.p0.length, 2);
});

test('texte libre : filtre, nettoyage, étiquettes', () => {
  assert(game.cleanFree('quel connard').error); assert(game.cleanFree('http://x.fr').error); assert(game.cleanFree('ab').error);
  assert(!/[<>]/.test(game.cleanFree('<b>Un gâteau</b> volant').text));
  assert(game.freeMeta('Un gâteau volant géant').tags.sort().join() === 'comestible,geant,volant');
  assert(game.cleanFree('x'.repeat(80) + ' ok').text.length <= 50);
});

function playSlot(st, now, voteFor) {
  assert.strictEqual(st.phase, 'propose');
  ids(st).forEach((id, i) => assert.strictEqual(game.act(st, id, i % 2 ? { a: 'card', i: 0 } : { a: 'free', t: 'Idée libre ' + id }, now), undefined));
  assert.strictEqual(st.phase, 'vote');
  for (const id of ids(st)) {
    const own = st.props.find(q => q.by === id).id;
    assert(game.act(st, id, { a: 'vote', q: own }, now).error, 'pas pour soi');
    const t = voteFor ? st.props.find(q => q.by === voteFor && q.by !== id) || st.props.find(q => q.by !== id) : st.props.find(q => q.by !== id);
    assert.strictEqual(game.act(st, id, { a: 'vote', q: t.id }, now), undefined);
  }
  assert.strictEqual(st.phase, 'chosen');
}

test('partie complète : brief, contraintes privées, rubriques, vote, présentation, résultat', () => {
  const st = mk(4, { duree: 'normale' });
  let now = 1000;
  // brief : contraintes jamais sur l'écran commun
  const secrets = [].concat(...ids(st).map(id => st.cons[id].map(c => c.t)));
  const vb = JSON.stringify(game.view(st, null, now));
  secrets.forEach(s => assert(!vb.includes(s), 'contrainte exposée'));
  assert.strictEqual(game.view(st, 'p1', now).me.cons[0].text, st.cons.p1[0].t);
  assert(!game.view(st, 'p1', now).me.cons.some(c => c.text === st.cons.p0[0].t) || st.cons.p0[0].t === st.cons.p1[0].t);
  assert(game.act(st, 'p0', { a: 'card', i: 0 }, now).error, 'pas de proposition pendant le brief');
  now += 10000; assert(game.tick(st, now));
  for (let s = 0; s < 6; s++) {
    const vp = JSON.stringify(game.view(st, null, now));
    secrets.forEach(x => assert(!vp.includes(x)));
    assert(!game.view(st, null, now).me);
    assert(game.act(st, 'p0', { a: 'card', i: 9 }, now).error);
    assert(game.act(st, 'p0', { a: 'free', t: 'sale pute' }, now).error);
    const hand = game.view(st, 'p0', now).me.cards; assert.strictEqual(hand.length, 5);
    assert(!JSON.stringify(game.view(st, 'p1', now)).includes('"cards":' + JSON.stringify(hand)) || JSON.stringify(st.hands.p1) === JSON.stringify(st.hands.p0));
    playSlot(st, now, 'p0');
    const ch = game.view(st, null, now).chosen; assert(ch && ch.props.length === 4);
    now += 7000; game.tick(st, now);
  }
  assert.strictEqual(st.phase, 'present');
  const before = JSON.stringify(game.view(st, null, now).project);
  assert(before.includes('feas'));
  assert(st.elements.length === 6);
  now += 200000; assert(game.tick(st, now));
  const v = game.view(st, null, now);
  assert(v.over && v.result.ranking.length === 4 && v.project.report.length === 4);
  assert(v.project.feas >= 1 && v.project.feas <= 99);
  assert.strictEqual(v.project.name, st.elements[5].text);
  assert(game.act(st, 'p0', { a: 'vote', q: 'q1' }, now).error);
});

test('faisabilité et contraintes : calcul vérifié', () => {
  const st = mk(3, { duree: 'courte' }, 9);
  let now = 1000;
  now += 10000; game.tick(st, now);
  // force contraintes connues
  st.cons.p0 = [{ tag: 'comestible', t: 'x' }]; st.cons.p1 = [{ tag: 'geant', t: 'y' }]; st.cons.p2 = [{ tag: 'aucun', t: 'z' }];
  for (let s = 0; s < 4; s++) { playSlot(st, now); now += 7000; game.tick(st, now); }
  st.elements.forEach(e => { e.f = 5; e.tags = []; });
  st.elements[0].tags = ['comestible'];
  // recalcule à la main via startPresent (déjà passé) : on recrée un état de présentation
  const st2 = mk(3, { duree: 'courte' }, 9);
  st2.cons.p0 = [{ tag: 'comestible', t: 'x' }]; st2.cons.p1 = [{ tag: 'geant', t: 'y' }]; st2.cons.p2 = [{ tag: 'secret', t: 'z' }];
  now = 11000; game.tick(st2, now);
  for (let s = 0; s < 4; s++) { playSlot(st2, now); st2.elements[s] = null; st2.elements.pop(); st2.elements.push({ slot: st2.slots[s], text: 'e' + s, f: 5, tags: s === 0 ? ['comestible'] : [], by: 'p0' }); now += 7000; game.tick(st2, now); }
  assert.strictEqual(st2.phase, 'present');
  const pr = st2.project;
  assert.strictEqual(pr.report.filter(r => r.ok).length, 1);
  assert.strictEqual(pr.feas, 45 + 6 - 10);
  assert.strictEqual(st2.score.p0 >= 200, true);
});

test('timers : propositions vides = élément tiré au sort ; une seule idée ; déconnexion', () => {
  const st = mk(3, { duree: 'courte' }, 4);
  let now = 1000; now += 10000; game.tick(st, now);
  now += 40000; game.tick(st, now);   // personne n'a proposé
  assert.strictEqual(st.phase, 'chosen'); assert.strictEqual(st.autos, 1); assert(st.elements[0].by === null);
  now += 7000; game.tick(st, now);
  game.act(st, 'p0', { a: 'free', t: 'Seule idée du jour' }, now);
  now += 40000; game.tick(st, now);
  assert.strictEqual(st.phase, 'chosen'); assert.strictEqual(st.elements[1].text, 'Seule idée du jour');
  now += 7000; game.tick(st, now);
  game.presence(st, 'p2', false, now);
  game.act(st, 'p0', { a: 'card', i: 0 }, now); game.act(st, 'p1', { a: 'card', i: 1 }, now);
  assert.strictEqual(st.phase, 'vote', 'les connectés ont proposé');
  game.presence(st, 'p1', false, now);
  game.act(st, 'p0', { a: 'vote', q: st.props.find(q => q.by === 'p1').id }, now);
  assert.strictEqual(st.phase, 'chosen');
  // partie entière sans aucun joueur
  ids(st).forEach(id => game.presence(st, id, false, now));
  let g = 0; while (!st.over && g++ < 300) { now += 50000; game.tick(st, now); }
  assert(st.over);
});

test('rejouabilité : _seen, briefs et contraintes différents à chaque partie', () => {
  const seen = { briefs: [], cons: [] };
  const briefs = [];
  for (let i = 0; i < 5; i++) briefs.push(game.create(P(3), { theme: 'bureau', _seen: seen }, 0, mulberry32(30 + i)).brief.t);
  assert.strictEqual(new Set(briefs).size, 5);
  assert(seen.briefs.length === 5);
  const a = game.create(P(3), {}, 0, mulberry32(1)), b = game.create(P(3), {}, 0, mulberry32(2));
  assert.notStrictEqual(a.brief.t + a.slots.join(), b.brief.t + b.slots.join());
});

test('client : chargeable, rendu sain, noms échappés', () => {
  global.window = {};
  require('../public/js/games/projet.js');
  const C = global.window.KOMBO.games.projet;
  assert(C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = mk(4, { duree: 'courte', contraintes: 2 }, 8);
  st.players[1].name = evil;
  const players = st.players.map(p => ({ id: p.id, name: p.name, avatar: 'x', connected: true }));
  const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc((players.find(p => p.id === i) || {}).name), av: () => '<span class="av">x</span>', esc, teamName: () => '', now: () => 0, tone() {}, buzz() {} });
  const check = (h, l) => { assert(typeof h === 'string' && h.length > 80, l); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]); assert(!h.includes('<img src=x'), l + ' non échappé'); };
  const snap = now => { const vs = game.view(st, null, now); check(C.screen(vs, mkCtx(null)), 'screen ' + vs.phase); for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + vs.phase); C.onView(null, vs, mkCtx(null)); C.onView(vs, vs, mkCtx('p0')); };
  let now = 1000; snap(now);
  let g = 0;
  while (!st.over && g++ < 100) {
    if (st.phase === 'propose') { game.act(st, 'p0', { a: 'free', t: evil + ' idée' }, now); snap(now); ids(st).forEach((id, i) => game.act(st, id, { a: 'card', i }, now)); }
    if (st.phase === 'vote') { snap(now); ids(st).forEach(id => game.act(st, id, { a: 'vote', q: st.props.find(q => q.by !== id).id }, now)); }
    snap(now); now += 100000; game.tick(st, now); snap(now);
  }
  assert(st.over);
});

console.log(`\n${passed} tests OK`);

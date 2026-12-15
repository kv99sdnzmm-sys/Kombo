'use strict';
const assert = require('assert');
const game = require('../games/negociation.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, team: null }));
const mk = (n, cfg, seed) => game.create(P(n), Object.assign({ mode: 'solo' }, cfg), 1000, mulberry32(seed || 3));
const ids = st => st.players.map(p => p.id);

console.log('La Négociation');

test('banques : 4 thèmes de 6 postes, 32 événements valides', () => {
  const { THEMES, EVENTS } = game.content;
  assert.strictEqual(Object.keys(THEMES).length, 4);
  let n = 0;
  for (const th of Object.keys(THEMES)) {
    assert.strictEqual(THEMES[th].groups.length, 6);
    const keys = THEMES[th].groups.map(x => x.k);
    EVENTS[th].forEach(e => { n++; Object.keys(e.need || {}).concat(Object.keys(e.cap || {})).forEach(k => assert(keys.includes(k), th + ' ' + k)); });
  }
  assert(n >= 32);
});

test('sanitizeConfig & durées & thèmes', () => {
  const s = game.sanitizeConfig({ theme: 'zz', duree: 'q' });
  assert.strictEqual(s.theme, 'mix'); assert.strictEqual(s.duree, 'normale');
  assert.strictEqual(mk(3, { duree: 'courte' }).rounds, 3);
  assert.strictEqual(mk(3, { duree: 'longue' }).rounds, 6);
  assert.strictEqual(mk(3, { theme: 'festival' }).cur.th, 'festival');
  assert(new Set(mk(3, { theme: 'mix', duree: 'normale' }, 5).themePlan).size === 4);
});

test('objectifs privés : absents de la vue écran, présents en privé, satisfiables seuls', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const st = mk(5, {}, seed);
    const vs = JSON.stringify(game.view(st, null, 1000));
    assert(!vs.includes('"goals"') && !vs.includes('pour moi') && !vs.includes('Mes objectifs'));
    for (const id of ids(st)) {
      const me = game.view(st, id, 1000).me;
      assert(me.goals.length >= 2 && me.max >= 80);
      me.goals.forEach(g => assert(!vs.includes(g.text)));
    }
    // le budget par défaut respecte l'événement
    const b = st.cur.b; st.cur.def.forEach((x, i) => assert(x >= b.min[i] && x <= b.max[i]));
    assert.strictEqual(st.cur.def.reduce((s, x) => s + x, 0), 100);
  }
});

function moveFrom(st, pid, now) {
  const c = st.cur; let i = -1, j = -1;
  for (let k = 0; k < c.def.length; k++) { if (i < 0 && c.draft[pid][k] - 5 >= c.b.min[k]) i = k; }
  for (let k = c.def.length - 1; k >= 0; k--) { if (k !== i && c.draft[pid][k] + 5 <= c.b.max[k]) { j = k; break; } }
  assert.strictEqual(game.act(st, pid, { a: 'adj', g: i, d: -5 }, now), undefined);
  assert.strictEqual(game.act(st, pid, { a: 'adj', g: j, d: 5 }, now), undefined);
}

test('proposer : réglages, validation, limites imposées', () => {
  const st = mk(3, {}); let now = 1000;
  now += 10000; game.tick(st, now);
  assert.strictEqual(st.phase, 'propose');
  assert(game.act(st, 'p0', { a: 'adj', g: 99, d: 5 }, now).error);
  assert(game.act(st, 'p0', { a: 'adj', g: 0, d: 7 }, now).error);
  assert(game.act(st, 'p0', { a: 'adj', g: 0, d: 5 }, now).error, 'rien à répartir');
  const lim = st.cur.b.min.findIndex(x => x > 0);
  if (lim >= 0) { st.cur.draft.p0[lim] = st.cur.b.min[lim]; assert(game.act(st, 'p0', { a: 'adj', g: lim, d: -5 }, now).error, 'minimum imposé'); }
  assert(game.act(st, 'p0', { a: 'vote', p: 'x' }, now).error);
  const st2 = mk(3, {}, 12); game.tick(st2, 11000);
  st2.cur.draft.p0 = st2.cur.def.slice(); const k0 = st2.cur.draft.p0.findIndex((x, i) => x - 5 >= st2.cur.b.min[i]);
  game.act(st2, 'p0', { a: 'adj', g: k0, d: -5 }, 11000);
  assert(game.act(st2, 'p0', { a: 'send' }, 11000).error, 'total != 100');
  moveFrom(st2, 'p1', 11000); assert.strictEqual(game.act(st2, 'p1', { a: 'send' }, 11000), undefined);
  assert.strictEqual(game.view(st2, null, 11000).props.length, 1);
});

function playRound(st, now, mode) {
  // tout le monde propose une variante, puis vote
  now += 10000; game.tick(st, now);
  assert.strictEqual(st.phase, 'propose');
  for (const id of ids(st)) { moveFrom(st, id, now); assert.strictEqual(game.act(st, id, { a: 'send' }, now), undefined); }
  ids(st).forEach(id => game.act(st, id, { a: 'ready' }, now));
  assert.strictEqual(st.phase, 'vote');
  const target = st.cur.props[0].id;
  assert(game.act(st, 'p0', { a: 'vote', p: 'zzz' }, now).error);
  ids(st).forEach(id => game.act(st, id, { a: 'vote', p: mode === 'split' ? (id === 'p0' ? 'x' : st.cur.props[ids(st).indexOf(id) % st.cur.props.length].id) : target }, now));
  return now;
}

test('partie complète à majorité : adoption, points, résultat final avec objectifs révélés', () => {
  const st = mk(4, { duree: 'courte' }); let now = 1000;
  for (let r = 0; r < 3; r++) {
    now = playRound(st, now, 'all');
    assert.strictEqual(st.phase, 'result');
    const v = game.view(st, null, now);
    assert(v.adopted.unanimous && !v.adopted.noDeal && v.moods);
    assert(!JSON.stringify(v).includes('"goals"'));
    const g = game.view(st, 'p1', now).me.gain;
    assert.strictEqual(g, game.evalGoals(st.cur.goals.p1, v.adopted.alloc) + 20);
    now += 12000; game.tick(st, now);
  }
  assert(st.over);
  const v = game.view(st, null, now);
  assert.strictEqual(v.reveal.length, 3); assert(v.reveal[0].players[0].goals.length >= 2);
  assert(v.result.ranking.length === 4 && v.result.stats.length === 4);
  assert(game.act(st, 'p0', { a: 'vote', p: 'x' }, now).error);
});

test('sans majorité : compromis (3 tentatives) puis budget par défaut, points divisés', () => {
  const st = mk(4, { duree: 'courte' }, 7); let now = 1000;
  now += 10000; game.tick(st, now);
  for (let att = 0; att < 3; att++) {
    assert.strictEqual(st.phase, 'propose');
    if (att === 0) { for (const id of ids(st)) { moveFrom(st, id, now); game.act(st, id, { a: 'send' }, now); } }
    ids(st).forEach(id => game.act(st, id, { a: 'ready' }, now));
    assert.strictEqual(st.phase, 'vote');
    const vv = game.view(st, null, now); assert.strictEqual(vv.need, 3);
    ids(st).forEach((id, i) => game.act(st, id, { a: 'vote', p: i < 2 ? st.cur.props[i].id : i === 2 ? st.cur.props[2].id : 'x' }, now));
    if (att < 2) { assert.strictEqual(st.phase, 'propose'); assert(game.view(st, null, now).notice); assert.strictEqual(game.view(st, null, now).attempt, att + 2); }
  }
  assert.strictEqual(st.phase, 'result');
  const a = game.view(st, null, now).adopted; assert(a.noDeal);
  assert.deepStrictEqual(a.alloc, st.cur.def);
  const exp = Math.round(game.evalGoals(st.cur.goals.p0, st.cur.def) / 2);
  assert.strictEqual(game.view(st, 'p0', now).me.gain, exp);
  assert.strictEqual(st.noDeals, 1);
});

test('timers & déconnexions : aucune proposition = comité ; partie sans joueurs finit', () => {
  const st = mk(3, { duree: 'courte' }, 2); let now = 1000;
  now += 10000; game.tick(st, now);
  now += 90000; game.tick(st, now);
  assert.strictEqual(st.phase, 'vote'); assert.strictEqual(st.cur.props.length, 1); assert.strictEqual(st.cur.props[0].by, null);
  game.presence(st, 'p2', false, now);
  game.act(st, 'p0', { a: 'vote', p: st.cur.props[0].id }, now);
  assert.strictEqual(st.phase, 'vote');
  game.act(st, 'p1', { a: 'vote', p: st.cur.props[0].id }, now);
  assert.strictEqual(st.phase, 'result', 'majorité parmi les connectés');
  ids(st).forEach(id => game.presence(st, id, false, now));
  let g = 0; while (!st.over && g++ < 400) { now += 100000; game.tick(st, now); }
  assert(st.over);
});

test('rejouabilité : événements via _seen, contenu différent à chaque partie', () => {
  const seen = { events: [] }; const evs = [];
  for (let i = 0; i < 4; i++) evs.push(game.create(P(3), { theme: 'ville', _seen: seen }, 0, mulberry32(10 + i)).cur.ev.t);
  assert.strictEqual(new Set(evs).size, 4);
  const a = game.create(P(4), {}, 0, mulberry32(1)), b = game.create(P(4), {}, 0, mulberry32(2));
  assert.notStrictEqual(JSON.stringify([a.themePlan, a.cur.def, a.cur.goals]), JSON.stringify([b.themePlan, b.cur.def, b.cur.goals]));
});

test('client : chargeable, rendu sain, noms échappés', () => {
  global.window = {};
  require('../public/js/games/negociation.js');
  const C = global.window.KOMBO.games.negociation;
  assert(C.howto.length >= 3 && C.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const evil = '<img src=x onerror=alert(1)>';
  const st = mk(4, { duree: 'courte' }, 8);
  st.players[1].name = evil;
  const players = st.players.map(p => ({ id: p.id, name: p.name, avatar: 'x', connected: true }));
  const mkCtx = id => ({ me: id ? players.find(p => p.id === id) : null, players, isScreen: !id, name: i => esc((players.find(p => p.id === i) || {}).name), av: () => '<span class="av">x</span>', esc, teamName: () => '', now: () => 0, tone() {}, buzz() {} });
  const check = (h, l) => { assert(typeof h === 'string' && h.length > 80, l + ' vide'); assert(!/undefined|\[object|NaN/.test(h), l + ' : ' + (h.match(/.{20}(undefined|\[object|NaN).{20}/) || [''])[0]); assert(!h.includes('<img src=x'), l + ' non échappé'); };
  const snap = now => { const vs = game.view(st, null, now); check(C.screen(vs, mkCtx(null)), 'screen ' + vs.phase); for (const p of st.players) check(C.pad(game.view(st, p.id, now), mkCtx(p.id)), 'pad ' + vs.phase); C.onView(null, vs, mkCtx(null)); C.onView(vs, vs, mkCtx('p0')); };
  let now = 1000; snap(now);
  for (let r = 0; r < 3; r++) {
    snap(now); now += 10000; game.tick(st, now); snap(now);
    moveFrom(st, 'p0', now); game.act(st, 'p0', { a: 'send' }, now); snap(now);
    ids(st).forEach(id => game.act(st, id, { a: 'ready' }, now)); snap(now);
    ids(st).forEach(id => game.act(st, id, { a: 'vote', p: st.cur.props[0].id }, now)); snap(now);
    now += 12000; game.tick(st, now);
  }
  snap(now); assert(st.over);
  const ex = C.resultExtra(game.view(st, null, now), mkCtx(null)); check(ex, 'resultExtra');
});

console.log(`\n${passed} tests OK`);

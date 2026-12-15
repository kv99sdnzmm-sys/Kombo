'use strict';
const assert = require('assert'); const g = require('../games/defis');
global.window = {}; require('../public/js/games/defis.js'); const C = window.KOMBO.games.defis;
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ps = ['a', 'b', 'c', 'd'].map(i => ({ id: i, name: i === 'a' ? '<b>x' : i, team: null }));
const ctx = { me: ps[0], players: ps, isScreen: true, name: id => String(id).replace(/</g, '&lt;'), av: () => '<i></i>', esc: s => String(s).replace(/</g, '&lt;'), teamName: t => 'T' + t, now: () => 0, tone() { }, buzz() { } };
function play(cfg, seen) {
  let t = 1000; const st = g.create(ps, Object.assign({ _seen: seen }, cfg), t, rng); let guard = 0;
  while (!g.isOver(st) && guard++ < 500) {
    const cur = st.cur;
    if (st.phase === 'pick') g.act(st, cur, { a: 'pick', k: guard % 2 ? 'q' : 'd' }, t);
    else if (st.phase === 'play') g.act(st, cur, { a: 'done' }, t);
    else if (st.phase === 'vote') ps.forEach(p => g.act(st, p.id, { a: 'vote', v: guard % 3 ? 'ok' : 'no' }, t));
    else t += 5000, g.tick(st, t);
    for (const p of [null, ...ps.map(p => p.id)]) { const v = g.view(st, p, t); const h = C.screen(v, ctx) + (p ? C.pad(v, ctx) : ''); assert(!/undefined|\[object/.test(h)); }
  }
  assert(g.isOver(st)); return st;
}
const s1 = play({ level: 'amis', duree: 'courte' }, {}); assert.strictEqual(g.view(s1, null, 0).result.ranking.length, 4);
assert(!JSON.stringify(g.view(s1, null, 0)).includes('"mine"'));
// rejouabilité : avec mémoire, la partie suivante ne rejoue pas les mêmes cartes en premier
const seen = {}; const a = play({ level: 'famille', duree: 'normale' }, seen).log; const n1 = seen.cards.length; play({ level: 'famille', duree: 'normale' }, seen); assert(seen.cards.length > n1);
// vote refusé / passer / timeouts / déconnexion
let st = g.create(ps, { level: 'soiree' }, 0, rng); const c = st.cur; assert(g.act(st, 'zz', { a: 'pick', k: 'q' }, 0) === undefined);
assert(g.act(st, ps.find(p => p.id !== c).id, { a: 'pick', k: 'q' }, 0).error);
g.tick(st, 99999); assert.strictEqual(st.phase, 'play'); g.tick(st, 99999 + 60000); assert.strictEqual(st.phase, 'vote'); g.tick(st, 99999 + 90000); assert.strictEqual(st.phase, 'verdict');
st = g.create(ps, {}, 0, rng); g.presence(st, st.cur, false, 5); g.tick(st, 6); assert.strictEqual(st.phase, 'verdict');
console.log('defis: OK');

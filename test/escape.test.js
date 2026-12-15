'use strict';
const assert = require('assert');
const game = require('../games/escape.js');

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
const mkp = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Joueur' + i, team: null }));
const mk = (n, cfg, seed) => game.create(mkp(n), Object.assign({ mode: n === 1 ? 'solo' : 'coop' }, cfg || {}), 1000, mulberry32(seed || 7));
const ok = (r) => assert.strictEqual(r, undefined, JSON.stringify(r));

/** Résout la salle courante avec la vraie solution (lue dans l'état serveur). */
function solveRoom(st, pid, now) {
  const r = st.rooms[st.idx];
  if (r.kind === 'digits') r.sol.split('').forEach(d => ok(game.act(st, pid, { a: 'digit', d }, now)));
  else if (r.kind === 'word') r.sol.split('').forEach(l => ok(game.act(st, pid, { a: 'letter', l }, now)));
  else if (r.kind === 'seq') r.sol.forEach(s => ok(game.act(st, pid, { a: 'seq', s }, now)));
  else if (r.kind === 'dial') r.sol.forEach((target, w) => { while (st.entry.pos[w] !== target) ok(game.act(st, pid, { a: 'dial', w: String(w), dir: '1' }, now)); });
  else r.sol.forEach(n => ok(game.act(st, pid, { a: 'tog', n: String(n) }, now)));
  return game.act(st, pid, { a: 'submit' }, now);
}
function wrongRoom(st, pid, now) {
  const r = st.rooms[st.idx];
  if (r.kind === 'digits') { const bad = r.sol.split('').map((c, i) => (i ? c : String((+c + 1) % 10))).join(''); bad.split('').forEach(d => ok(game.act(st, pid, { a: 'digit', d }, now))); }
  else if (r.kind === 'word') { const bad = r.sol.split('').map((c, i) => (i ? c : c === 'Z' ? 'A' : String.fromCharCode(c.charCodeAt(0) + 1))).join(''); bad.split('').forEach(l => ok(game.act(st, pid, { a: 'letter', l }, now))); }
  else if (r.kind === 'seq') r.sol.slice().reverse().forEach(s => ok(game.act(st, pid, { a: 'seq', s }, now)));
  else if (r.kind === 'dial') ok(game.act(st, pid, { a: 'dial', w: '0', dir: '1' }, now));
  else { const wrong = []; for (let n = 1; n <= r.slots && wrong.length < r.sol.length; n++) if (!r.sol.includes(n)) wrong.push(n); wrong.forEach(n => ok(game.act(st, pid, { a: 'tog', n: String(n) }, now))); }
  return game.act(st, pid, { a: 'submit' }, now);
}
function playAll(st, pids, startNow) {
  let now = startNow;
  while (!st.over) {
    now += 20000;
    assert.strictEqual(st.phase, 'play');
    ok(solveRoom(st, pids[st.idx % pids.length], now));
    if (st.over) break;
    assert.strictEqual(st.phase, 'transition');
    now += 5000;
    assert.strictEqual(game.tick(st, now), true);
  }
  return now;
}
function leakCheck(st, now) {
  const scr = JSON.stringify(game.view(st, null, now));
  const r = st.rooms[st.idx];
  assert(!scr.includes('"sol"'), 'sol sur la vue écran');
  assert(!scr.includes('"items"') && !scr.includes('"hintTexts"'), 'indices privés sur la vue écran');
  for (const it of r.items) assert(!scr.includes(it.x), 'indice privé sur la vue écran');
  for (const h of r.hints) assert(!scr.includes(h), 'indice-aide sur la vue écran');
  if (r.kind === 'word') assert(!scr.includes(r.sol), 'mot secret sur la vue écran');
  for (const p of st.players) {
    const v = JSON.stringify(game.view(st, p.id, now));
    assert(!v.includes('"sol"'), 'sol sur vue privée');
    if (r.kind === 'word') assert(!v.includes('"' + r.sol + '"'), 'mot secret en clair');
  }
}

console.log('Escape game');

test('meta & sanitizeConfig', () => {
  assert.strictEqual(game.id, 'escape');
  assert.strictEqual(game.min, 1);
  assert.deepStrictEqual(game.modes, ['coop', 'solo']);
  assert.deepStrictEqual(game.sanitizeConfig({ scenario: 'labo', duration: 30, hints: 5 }), { scenario: 'labo', duration: 30, hints: 5 });
  assert.deepStrictEqual(game.sanitizeConfig({ scenario: 'x', duration: 7, hints: 9 }), { scenario: 'hasard', duration: 20, hints: 3 });
  assert.deepStrictEqual(game.sanitizeConfig(null), { scenario: 'hasard', duration: 20, hints: 3 });
  assert.strictEqual(game.sanitizeConfig({ scenario: 'solo' }).scenario, 'hasard');
  assert(Object.keys(game.SCENARIOS).filter(k => k !== 'solo').length >= 3);
});

for (const sc of ['manoir', 'labo', 'navette']) {
  test(`partie complète gagnée : ${sc} (3 joueurs), 4-6 salles, aucune fuite`, () => {
    const st = mk(3, { scenario: sc }, 11);
    assert.strictEqual(st.sid, sc);
    assert(st.rooms.length >= 4 && st.rooms.length <= 6);
    assert(new Set(st.rooms.map(r => r.kind)).size >= 4);
    let now = 1000;
    while (!st.over) {
      leakCheck(st, now);
      const all = st.players.map(p => game.view(st, p.id, now));
      all.forEach(v => assert(v.items.length >= 1));
      const sets = all.map(v => v.items.map(i => i.t + i.x).join('|'));
      assert(new Set(sets).size > 1, 'les joueurs doivent voir des indices différents');
      const r = st.rooms[st.idx];
      const shown = all.flatMap(v => v.items.map(i => i.x));
      r.items.forEach(it => assert(shown.includes(it.x), 'indice perdu'));
      now += 25000;
      ok(solveRoom(st, 'p' + (st.idx % 3), now));
      if (st.over) break;
      assert.strictEqual(st.phase, 'transition');
      assert(game.act(st, 'p0', { a: 'digit', d: '1' }, now).error, "pas d'action pendant la transition");
      now += 5000;
      game.tick(st, now);
    }
    assert.strictEqual(st.win, true);
    const v = game.view(st, null, now);
    assert.strictEqual(v.over, true);
    assert.strictEqual(v.result.win, true);
    assert(Array.isArray(v.result.ranking) && v.result.stats.length >= 4);
  });
}

test('solo : scénario dédié, tous les indices visibles, partie gagnée', () => {
  const st = mk(1, {}, 5);
  assert.strictEqual(st.sid, 'solo');
  assert.strictEqual(st.solo, true);
  assert.strictEqual(st.rooms.length, 4);
  let now = 1000;
  while (!st.over) {
    const v = game.view(st, 'p0', now);
    assert.strictEqual(v.solo, true);
    st.rooms[st.idx].items.forEach(it => assert(v.items.some(i => i.x === it.x), 'tous les indices visibles en solo'));
    leakCheck(st, now);
    now += 20000;
    ok(solveRoom(st, 'p0', now));
    if (st.over) break;
    now += 5000; game.tick(st, now);
  }
  assert.strictEqual(game.view(st, null, now).result.win, true);
  assert.strictEqual(game.view(st, null, now).result.title, 'Casse réussi !');
  assert.strictEqual(st.dur, 15 * 60000);
});

test('mauvaise réponse : -10 s, saisie réinitialisée, anti-spam', () => {
  const st = mk(2, { scenario: 'manoir' }, 3);
  const end0 = st.endsAt;
  assert.strictEqual(wrongRoom(st, 'p0', 5000), undefined);
  assert.strictEqual(st.errors, 1);
  assert.strictEqual(st.endsAt, end0 - 10000);
  assert.strictEqual(st.idx, 0);
  assert.strictEqual(game.view(st, 'p0', 5000).event.type, 'bad');
  assert(game.act(st, 'p0', { a: 'submit' }, 5100).error);
});

test('indices : coûtent 1 min, limités par partie et par salle', () => {
  const st = mk(2, { scenario: 'labo', hints: 3 }, 4);
  const end0 = st.endsAt;
  ok(game.act(st, 'p1', { a: 'hint' }, 2000));
  assert.strictEqual(st.endsAt, end0 - 60000);
  assert.strictEqual(game.view(st, 'p0', 2000).hintTexts.length, 1);
  assert(!JSON.stringify(game.view(st, null, 2000)).includes(st.rooms[0].hints[0]));
  ok(game.act(st, 'p0', { a: 'hint' }, 2100));
  assert(game.act(st, 'p0', { a: 'hint' }, 2200).error, 'max 2 par salle');
  const none = mk(2, { hints: 0 }, 4);
  assert(game.act(none, 'p0', { a: 'hint' }, 2000).error);
});

test('actions invalides', () => {
  const st = mk(2, { scenario: 'navette' }, 9);
  assert(game.act(st, 'zzz', { a: 'digit', d: '1' }, 2000).error);
  assert(game.act(st, 'p0', { a: 'nimporte' }, 2000).error);
  assert(game.act(st, 'p0', null, 2000).error);
  assert(game.act(st, 'p0', { a: 'submit' }, 2000).error, 'rien à valider');
  const k = st.rooms[0].kind;
  if (k !== 'digits') assert(game.act(st, 'p0', { a: 'digit', d: '1' }, 2000).error);
  if (k === 'digits') { assert(game.act(st, 'p0', { a: 'digit', d: 'x' }, 2000).error); assert(game.act(st, 'p0', { a: 'digit', d: '12' }, 2000).error); }
  if (k !== 'combine') assert(game.act(st, 'p0', { a: 'tog', n: '1' }, 2000).error);
  assert(game.act(st, 'p0', { a: 'letter', l: '1' }, 2000).error);
});

test('temps écoulé : défaite', () => {
  const st = mk(3, { duration: 12 }, 2);
  assert.strictEqual(game.tick(st, 1000 + 11 * 60000), false);
  assert.strictEqual(game.tick(st, 1000 + 12 * 60000 + 1), true);
  assert.strictEqual(st.over, true);
  const v = game.view(st, null, 1000 + 13 * 60000);
  assert.strictEqual(v.result.win, false);
  assert(game.act(st, 'p0', { a: 'hint' }, 1000 + 13 * 60000).error);
  assert.strictEqual(game.tick(st, 1000 + 14 * 60000), false);
});

test('erreurs en rafale : le chrono mène à la défaite', () => {
  const st = mk(2, { scenario: 'manoir', duration: 12 }, 6);
  let now = 1000;
  while (!st.over && now < 1000 + 12 * 60000) {
    now += 2000;
    wrongRoom(st, 'p0', now);
    game.tick(st, now);
  }
  assert.strictEqual(st.over, true);
  assert.strictEqual(st.win, false);
});

test('déconnexion : les indices sont redistribués, la partie continue', () => {
  const st = mk(3, { scenario: 'labo' }, 21);
  game.presence(st, 'p1', false, 3000);
  game.presence(st, 'p2', false, 3000);
  const v = game.view(st, 'p0', 3000);
  st.rooms[0].items.forEach(it => assert(v.items.some(i => i.x === it.x), 'p0 doit récupérer tous les indices'));
  playAll(st, ['p0'], 3000);
  assert.strictEqual(st.win, true);
  const st2 = mk(3, {}, 22);
  game.presence(st2, 'p1', false, 2000);
  game.presence(st2, 'p1', true, 2500);
  assert.strictEqual(game.view(st2, null, 3000).players.find(p => p.id === 'p1').connected, true);
});

test('transition : le chrono est en pause', () => {
  const st = mk(2, { scenario: 'navette' }, 8);
  ok(solveRoom(st, 'p0', 10000));
  const endBefore = st.endsAt;
  assert.strictEqual(game.tick(st, 12000), false);
  game.tick(st, 20000);
  assert.strictEqual(st.endsAt, endBefore + 10000);
  assert.strictEqual(st.phase, 'play');
  assert.strictEqual(st.idx, 1);
});

test('rejouabilité : solutions et contenu différents à chaque create()', () => {
  const sigs = new Set();
  for (let s = 1; s <= 12; s++) sigs.add(mk(3, { scenario: 'manoir' }, s * 101).rooms.map(r => r.kind + JSON.stringify(r.sol)).join('/'));
  assert(sigs.size >= 11, 'au plus une collision sur 12 parties : ' + sigs.size);
  const scs = new Set();
  for (let s = 1; s <= 20; s++) scs.add(mk(3, { scenario: 'hasard' }, s * 7).sid);
  assert.strictEqual(scs.size, 3, 'le mode hasard doit couvrir les 3 scénarios');
});

test("config._seen : pas de scénario répété tant qu'il en reste", () => {
  const seen = {};
  const sc = [];
  for (let s = 1; s <= 3; s++) sc.push(game.create(mkp(3), { mode: 'coop', scenario: 'hasard', _seen: seen }, 0, mulberry32(s)).sid);
  assert.strictEqual(new Set(sc).size, 3, 'trois parties => trois scénarios distincts');
  assert(Array.isArray(seen.escape) && seen.escape.length > 3);
  assert.strictEqual(game.sanitizeConfig({ _seen: seen })._seen, seen);
});

test('énigmes générées : formats valides sur 40 graines', () => {
  for (let s = 1; s <= 40; s++) {
    for (const sc of ['manoir', 'labo', 'navette']) {
      const st = mk(3, { scenario: sc }, s);
      for (const r of st.rooms) {
        assert(r.items.length >= 1 && r.hints.length === 2);
        if (r.kind === 'digits') assert(/^[0-9]{3,4}$/.test(r.sol));
        if (r.kind === 'word') assert(/^[A-Z]{5,8}$/.test(r.sol));
        if (r.kind === 'seq') { assert(r.sol.length >= 4 && new Set(r.sol).size === r.sol.length); assert(r.items.length >= 3 && r.items.length <= 5); }
        if (r.kind === 'dial') assert(r.sol.every((x, i) => x >= 0 && x < r.wheels[i].length) && r.sol.some(x => x !== 0));
        if (r.kind === 'combine') assert(r.sol.length >= 2 && r.items.length === r.slots);
      }
    }
  }
});

test('client chargeable en Node, échappement et pas de "undefined"', () => {
  global.window = {};
  require('../public/js/games/escape.js');
  const C = global.window.KOMBO.games.escape;
  assert(Array.isArray(C.howto) && C.howto.length >= 3 && C.howto.length <= 4);
  C.howto.forEach(h => assert(h.icon && h.title && h.text));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ctx = (id, screen) => ({ me: { id, name: 'X', avatar: 'a', team: null }, players: [], isScreen: screen, name: i => esc(i === 'p0' ? '<b>Zoé</b>' : i), av: () => '<i class="av"></i>', esc, teamName: () => '', now: () => 5000, tone() {}, buzz() {} });
  for (const sc of ['manoir', 'labo', 'navette']) {
    for (let seed = 1; seed <= 6; seed++) {
      const st = mk(3, { scenario: sc }, seed);
      let now = 1000;
      for (let k = 0; k < st.rooms.length; k++) {
        for (const pid of [null, 'p0', 'p1']) {
          const v = game.view(st, pid, now);
          const html = pid ? C.pad(v, ctx(pid, false)) : C.screen(v, ctx(null, true));
          assert(typeof html === 'string' && html.length > 200);
          assert(!html.includes('undefined') && !html.includes('[object') && !html.includes('NaN'), 'rendu invalide : ' + html.slice(0, 300));
          assert(!html.includes('<b>Zoé</b>'));
          if (!pid) assert(!html.includes(st.rooms[st.idx].items[0].x));
        }
        now += 10000;
        ok(solveRoom(st, 'p0', now));
        if (st.over) break;
        assert(C.screen(game.view(st, null, now), ctx(null, true)).includes('Salle résolue'));
        assert(C.pad(game.view(st, 'p1', now), ctx('p1', false)).includes('Salle résolue'));
        now += 5000; game.tick(st, now);
      }
      const vo = game.view(st, null, now);
      assert(vo.over);
      assert(C.screen(vo, ctx(null, true)).length > 50 && C.pad(game.view(st, 'p0', now), ctx('p0', false)).length > 50);
      C.onView(null, vo, ctx('p0', false));
    }
  }
  const so = mk(1, {}, 3);
  const html = C.pad(game.view(so, 'p0', 1000), ctx('p0', false));
  assert(html.includes('Tous les indices') && !html.includes('undefined'));
});

console.log('Tous les tests Escape passent.');

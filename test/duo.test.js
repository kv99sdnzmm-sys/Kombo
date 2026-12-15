'use strict';
const assert = require('assert');
const game = require('../games/duo.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function test(name, fn) { try { fn(); console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n' + (e.stack || e)); process.exit(1); } }
const P = [{ id: 'a', name: 'Alice', team: null }, { id: 'b', name: 'Bob', team: null }];
const mk = (cfg, seed) => game.create(P, Object.assign({ mode: 'coop' }, cfg || {}), 1000, mulberry32(seed || 3));

function startPlay(st, now) { game.act(st, 'a', { a: 'ready' }, now); game.act(st, 'b', { a: 'ready' }, now); assert.strictEqual(st.phase, 'play'); }
/** résout la mission en cours (dans le rôle des joueurs) */
function solve(st, now) {
  const m = st.m;
  if (m.engine === 'sequence') for (const s of m.seq) assert.strictEqual(game.act(st, m.mai, { a: 'sym', s }, now), undefined);
  else if (m.engine === 'grille') { for (const i of m.cells) game.act(st, m.mai, { a: 'cell', i }, now); game.act(st, m.mai, { a: 'submit' }, now); }
  else if (m.engine === 'devine') game.act(st, m.mai, { a: 'guess', w: m.opts.indexOf(m.word) }, now);
  else {
    for (;;) {
      const all = [];
      for (const id of Object.keys(m.hands)) for (const n of m.hands[id]) all.push([n, id]);
      if (!all.length) break;
      all.sort((x, y) => x[0] - y[0]);
      assert.strictEqual(game.act(st, all[0][1], { a: 'play', n: all[0][0] }, now), undefined);
    }
  }
}
function playAll(st, now) {
  let guard = 0;
  while (!st.over && guard++ < 200) {
    startPlay(st, now); now += 8000;
    solve(st, now);
    assert.strictEqual(st.phase, 'result'); assert.strictEqual(st.m.ok, true);
    now += 10000; game.tick(st, now);
  }
  return now;
}

console.log('Duo impossible');

test('meta, sanitizeConfig, banques', () => {
  assert.strictEqual(game.id, 'duo'); assert.strictEqual(game.min, 2); assert.strictEqual(game.max, 2); assert.deepStrictEqual(game.modes, ['coop']);
  assert.strictEqual(game.sanitizeConfig({ pack: 'zz', duree: 'x' }).pack, 'mix');
  assert.strictEqual(game.sanitizeConfig({ pack: 'ecran', duree: 'longue' }).duree, 'longue');
  const c = game.content;
  assert(Object.values(c.FLAVORS).flat().length >= 40 && c.FORBIDDEN.length >= 40 && c.RULES.length >= 14);
  assert(c.WORD_CATS.length * 8 >= 40);
});

for (const pack of ['mix', 'silence', 'interdits', 'ecran', 'folie']) {
  test('partie complète gagnée (pack ' + pack + ')', () => {
    const st = mk({ pack, duree: 'courte' }, 20 + pack.length);
    const engines = new Set();
    let now = 1000, guard = 0;
    assert.strictEqual(game.view(st, null, now).phase, 'brief');
    while (!st.over && guard++ < 50) {
      engines.add(st.m.engine);
      if (pack === 'ecran') assert(st.m.blind && ['sequence', 'grille'].includes(st.m.engine));
      if (st.m.engine === 'ordre') assert(st.m.rule.sym);
      startPlay(st, now); now += 8000; solve(st, now); assert.strictEqual(st.m.ok, true);
      now += 10000; game.tick(st, now);
    }
    assert(st.over && st.win === true);
    const v = game.view(st, null, now);
    assert.strictEqual(v.result.win, true); assert.strictEqual(v.over, true);
    assert.strictEqual(st.done, 5); assert(st.score > 500);
  });
}

test('tous les moteurs sont joués en pack mix (longue)', () => {
  const st = mk({ duree: 'longue' }, 5); const seen = new Set(st.plan);
  assert.strictEqual(seen.size, 4); assert.strictEqual(st.plan.length, 10);
  for (let i = 1; i < st.plan.length; i++) assert.notStrictEqual(st.plan[i], st.plan[i - 1]);
  playAll(st, 1000); assert(st.win);
});

test('défaite : trois missions qui expirent => fin de partie, vies à 0', () => {
  const st = mk({ duree: 'longue' }, 7); let now = 1000;
  for (let i = 0; i < 3; i++) {
    now += 20000; game.tick(st, now); // fin du briefing automatique
    assert.strictEqual(st.phase, 'play');
    now += 200000; game.tick(st, now);
    assert.strictEqual(st.phase, 'result'); assert.strictEqual(st.m.ok, false);
    now += 10000; game.tick(st, now);
  }
  assert(st.over); assert.strictEqual(st.win, false); assert.strictEqual(st.lives, 0);
  assert.strictEqual(game.view(st, null, now).result.win, false);
});

test('trop d\'erreurs : séquence fausse 3 fois => mission ratée', () => {
  let st = null;
  for (let s = 1; s < 40 && !st; s++) { const c = mk({}, s); if (c.m.engine === 'sequence') st = c; }
  assert(st, 'une séquence doit exister');
  startPlay(st, 1000);
  const wrong = (st.m.seq[0] + 1) % 6;
  assert(game.act(st, st.m.voy, { a: 'sym', s: 0 }, 1100).error, 'le Voyant ne peut pas jouer');
  game.act(st, st.m.mai, { a: 'sym', s: wrong }, 1200);
  assert.strictEqual(st.m.errors, 1); assert(st.m.endsAt < 1000 + st.m.dur, 'pénalité de temps');
  game.act(st, st.m.mai, { a: 'sym', s: wrong }, 1300); game.act(st, st.m.mai, { a: 'sym', s: wrong }, 1400);
  assert.strictEqual(st.phase, 'result'); assert.strictEqual(st.m.ok, false); assert.strictEqual(st.lives, 2);
});

test('faute signalée : pénalité de temps + délai de recharge', () => {
  const st = mk({}, 3); startPlay(st, 1000);
  const end0 = st.m.endsAt;
  assert.strictEqual(game.act(st, 'a', { a: 'fault' }, 2000), undefined);
  assert(st.m.endsAt < end0); assert.strictEqual(st.m.faults, 1);
  assert(game.act(st, 'b', { a: 'fault' }, 2500).error);
  assert.strictEqual(game.act(st, 'b', { a: 'fault' }, 9000), undefined); assert.strictEqual(st.faults, 2);
});

test('grille / devine / ordre : mauvaises réponses', () => {
  const seenE = {};
  for (let s = 1; s < 80 && Object.keys(seenE).length < 3; s++) {
    for (const e of ['grille', 'devine', 'ordre']) {
      if (seenE[e]) continue;
      const st = mk({}, s);
      if (st.m.engine !== e) continue;
      seenE[e] = 1; startPlay(st, 1000);
      const m = st.m;
      if (e === 'grille') {
        game.act(st, m.mai, { a: 'cell', i: m.cells[0] }, 1100); game.act(st, m.mai, { a: 'submit' }, 1200);
        assert.strictEqual(m.errors, 1); assert.strictEqual(game.view(st, m.mai, 1300).me.right, 1);
        assert(game.act(st, m.mai, { a: 'cell', i: 99 }, 1300).error);
      } else if (e === 'devine') {
        const w = m.opts.findIndex(x => x !== m.word);
        game.act(st, m.mai, { a: 'guess', w }, 1100); assert.strictEqual(m.errors, 1);
        assert(game.act(st, m.mai, { a: 'guess', w }, 1200).error); assert(game.act(st, m.voy, { a: 'guess', w: 0 }, 1200).error);
      } else {
        const hb = m.hands.b[0];
        assert(game.act(st, 'a', { a: 'play', n: hb }, 1100).error, 'carte de l\'autre');
        const all = [].concat(m.hands.a, m.hands.b).sort((x, y) => x - y);
        const hi = all[all.length - 1], owner = m.hands.a.includes(hi) ? 'a' : 'b';
        game.act(st, owner, { a: 'play', n: hi }, 1200);
        assert.strictEqual(m.errors, 1); assert(m.lost.length === all.length - 1); assert.strictEqual(st.m.ok, true);
      }
    }
  }
  assert.strictEqual(Object.keys(seenE).length, 3);
});

test('déconnexion : le briefing n\'attend pas un joueur absent, la mission expire sans bloquer', () => {
  const st = mk({}, 9); let now = 1000;
  game.presence(st, 'b', false, now);
  game.act(st, 'a', { a: 'ready' }, now);
  assert.strictEqual(st.phase, 'play');
  now += 200000; game.tick(st, now); assert.strictEqual(st.phase, 'result');
  now += 10000; game.tick(st, now); assert.strictEqual(st.phase, 'brief');
  game.presence(st, 'b', true, now); assert.strictEqual(game.view(st, null, now).players[1].connected, true);
});

test('actions invalides', () => {
  const st = mk({}, 4);
  assert(game.act(st, 'zzz', { a: 'ready' }, 1000).error);
  assert(game.act(st, 'a', { a: 'sym', s: 0 }, 1000).error, 'pas en phase de jeu');
  assert(game.act(st, 'a', null, 1000).error);
  startPlay(st, 1000);
  assert(game.act(st, 'a', { a: 'ready' }, 1100).error);
  assert(game.act(st, st.m.mai, { a: 'bidon' }, 1100).error);
});

test('secrets : jamais dans la vue écran ; le Mains ne voit pas le secret ; aveugle = pas de retour', () => {
  const found = {};
  for (let s = 1; s < 120; s++) {
    for (const pack of ['mix', 'ecran']) {
      const st = mk({ pack }, s); const m0 = st.m;
      const key = m0.engine + (m0.blind ? 'B' : '');
      if (found[key]) continue; found[key] = 1;
      startPlay(st, 1000);
      const m = st.m, now = 1500;
      const vs = JSON.stringify(game.view(st, null, now));
      for (const w of ["\"secret\"", "\"hand\"", "\"seq\":[", "\"cells\"", "\"sel\":["]) assert(!vs.includes(w), "fuite écran " + key + " " + w + " " + vs);
      if (m.engine === 'devine') { assert(!vs.includes(m.word)); assert(!JSON.stringify(game.view(st, m.mai, now)).includes('"secret"')); assert(JSON.stringify(game.view(st, m.voy, now)).includes(m.word)); }
      if (m.engine === 'sequence' || m.engine === 'grille') {
        assert(game.view(st, m.voy, now).me.secret); assert(!game.view(st, m.mai, now).me.secret);
        if (m.blind) { const mv = game.view(st, m.mai, now).me; assert(mv.blind && !('prog' in mv) && !('right' in mv)); }
      }
      if (m.engine === 'ordre') { const va = game.view(st, 'a', now).me; assert.deepStrictEqual(va.hand, m.hands.a); assert(!JSON.stringify(game.view(st, 'b', now)).includes('"hand":[' + m.hands.a.join(',') + ']')); }
      // brief : pas de secret non plus
    }
  }
  assert(Object.keys(found).length >= 5, JSON.stringify(found));
  const st = mk({}, 2); const vs = JSON.stringify(game.view(st, null, 1000));
  assert(!vs.includes('"secret"') && !vs.includes(st.m.word || '§§'));
});

test('rejouabilité : seeds différents => missions/règles différentes ; _seen évite les répétitions', () => {
  const sig = st => st.history.concat([]).length + st.m.title + st.m.rule.id + st.plan.join();
  assert.notStrictEqual(sig(mk({}, 1)), sig(mk({}, 2)));
  const seen = game.sanitizeConfig({})._seen;
  const g1 = game.create(P, { duree: 'longue', _seen: seen }, 0, mulberry32(1));
  const titles1 = []; { let now = 0; for (let i = 0; i < 10; i++) { titles1.push(g1.m.title); now += 20000; game.tick(g1, now); now += 200000; game.tick(g1, now); now += 10000; game.tick(g1, now); if (g1.over) break; } }
  const g2 = game.create(P, { duree: 'longue', _seen: g1.seen }, 0, mulberry32(1));
  assert(!titles1.includes(g2.m.title), 'même titre au 1er tirage malgré _seen');
  assert(g1.seen.rules.length > 0);
});

test('client chargeable en Node : toutes les phases, sans undefined, noms échappés', () => {
  global.window = {};
  require('../public/js/games/duo.js');
  const m = window.KOMBO.games.duo;
  assert(Array.isArray(m.howto) && m.howto.length >= 3 && m.howto.length <= 4);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ctx = (id, isScreen) => ({ me: id ? { id, name: id } : null, isScreen, players: P, name: i => esc(i === 'a' ? '<b>Al</b>' : 'Bob'), av: i => '<i class="av">' + i + '</i>', esc, teamName: () => 'x', now: () => 0, tone() {}, buzz() {} });
  const chk = h => { assert(typeof h === 'string' && h.length > 50); assert(!h.includes('undefined') && !h.includes('[object') && !h.includes('NaN'), h.slice(0, 500)); assert(!h.includes('<b>Al</b>')); };
  const engines = new Set(), blinds = new Set();
  for (let s = 1; s < 60; s++) {
    const st = mk({ pack: s % 3 === 0 ? 'ecran' : 'mix', duree: 'longue' }, s);
    for (let k = 0; k < 4; k++) {
      engines.add(st.m.engine); if (st.m.blind) blinds.add(st.m.engine);
      let now = 1000;
      for (const id of [null, 'a', 'b']) { const v = game.view(st, id, now); chk(id ? m.pad(v, ctx(id)) : m.screen(v, ctx(null, true))); }
      startPlay(st, now);
      for (const id of [null, 'a', 'b']) { const v = game.view(st, id, now + 500); chk(id ? m.pad(v, ctx(id)) : m.screen(v, ctx(null, true))); }
      game.act(st, 'a', { a: 'fault' }, now + 600);
      solve(st, now + 1000);
      for (const id of [null, 'a', 'b']) { const v = game.view(st, id, now + 1500); chk(id ? m.pad(v, ctx(id)) : m.screen(v, ctx(null, true))); }
      game.tick(st, now + 100000); if (st.over) break;
    }
    if (st.over) { const v = game.view(st, null, 5); chk(m.screen(v, ctx(null, true))); chk(m.pad(game.view(st, 'a', 5), ctx('a'))); chk(m.resultExtra(v, ctx(null, true))); }
  }
  assert.strictEqual(engines.size, 4); assert(blinds.size >= 1);
});

console.log('Tous les tests Duo passent.');

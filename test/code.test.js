'use strict';
const assert = require('assert');
const game = require('../games/code');
const { generateRound, LENGTHS, DURATION } = game._internals;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + (e && e.stack || e)); process.exit(1); }
}
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const mkPlayers = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), name: 'Joueur ' + (i + 1), team: null }));
const T0 = 1_000_000;
const typeCode = (s, pid, code, now) => {
  for (const d of code) assert.strictEqual(game.act(s, pid, { a: 'digit', d }, now), undefined);
};

console.log('Le Code secret — moteur');

test('unicité du code + vérité des indices (n = 3, 4, 5)', () => {
  const rng = mulberry32(42);
  for (const [n, runs] of [[3, 25], [4, 25], [5, 12]]) {
    const total = Math.pow(10, n);
    for (let r = 0; r < runs; r++) {
      const players = 2 + (r % 7);
      const g = generateRound(n, players, rng);
      const code = g.code.split('').map(Number);
      assert.strictEqual(code.length, n);
      assert.ok(g.clues.length >= players * 2, `au moins 2 indices par joueur (${g.clues.length} pour ${players})`);
      g.clues.forEach(c => assert.ok(c.test(code), 'indice faux : ' + c.text));
      const texts = g.clues.map(c => c.text);
      assert.strictEqual(new Set(texts).size, texts.length, 'indices en double');
      let matches = 0;
      const d = new Array(n);
      for (let x = 0; x < total; x++) {
        let v = x;
        for (let k = n - 1; k >= 0; k--) { d[k] = v % 10; v = (v - d[k]) / 10; }
        if (g.clues.every(c => c.test(d))) { matches++; assert.deepStrictEqual(d, code); }
      }
      assert.strictEqual(matches, 1, `n=${n} : ${matches} codes compatibles`);
    }
  }
});

test('génération rapide (n = 5)', () => {
  const rng = mulberry32(7);
  let max = 0;
  for (let i = 0; i < 15; i++) { const t = Date.now(); generateRound(5, 8, rng); max = Math.max(max, Date.now() - t); }
  console.log('    (max ' + max + ' ms)');
  assert.ok(max < 500, 'trop lent : ' + max + ' ms');
});

test('pas d\'indice direct dans la grande majorité des cas', () => {
  const rng = mulberry32(99);
  let direct = 0, tot = 0;
  for (let i = 0; i < 40; i++) {
    const g = generateRound(4, 4, rng);
    g.clues.forEach(c => { tot++; if (/^Le chiffre n°\d est \d$/.test(c.text)) direct++; });
  }
  assert.ok(direct / tot < 0.08, `trop d'indices directs : ${direct}/${tot}`);
});

test('sanitizeConfig', () => {
  assert.deepStrictEqual(game.sanitizeConfig({ difficulty: 'hard', x: 1 }), { difficulty: 'hard' });
  assert.deepStrictEqual(game.sanitizeConfig({ difficulty: 'nope' }), { difficulty: 'normal' });
  assert.deepStrictEqual(game.sanitizeConfig(null), { difficulty: 'normal' });
  assert.deepStrictEqual(game.sanitizeConfig({ difficulty: { a: 1 } }), { difficulty: 'normal' });
});

test('victoire : 3 manches, indices renouvelés, score', () => {
  const s = game.create(mkPlayers(3), { difficulty: 'easy' }, T0, mulberry32(1));
  let now = T0, prevClues = null;
  for (let r = 0; r < 3; r++) {
    assert.strictEqual(s.phase, 'playing');
    assert.strictEqual(s.code.length, LENGTHS.easy[r]);
    const cl = JSON.stringify(s.clues);
    assert.notStrictEqual(cl, prevClues, 'indices identiques entre manches');
    prevClues = cl;
    now += 20000;
    typeCode(s, 'p2', s.code, now);
    assert.strictEqual(game.view(s, null, now).draft, s.code);
    assert.strictEqual(game.act(s, 'p1', { a: 'submit' }, now), undefined);
    if (r < 2) {
      assert.strictEqual(s.phase, 'solved');
      const v = game.view(s, null, now);
      assert.strictEqual(v.phase, 'solved');
      assert.ok(v.bonus > 0);
      assert.ok(game.act(s, 'p1', { a: 'digit', d: '1' }, now + 100).error, 'saisie pendant la pause');
      assert.strictEqual(game.tick(s, now + 1000), false);
      assert.strictEqual(game.tick(s, now + 3300), true);
      now += 3300;
    }
  }
  assert.strictEqual(s.phase, 'over');
  const v = game.view(s, null, now);
  assert.strictEqual(v.over, true);
  assert.strictEqual(v.result.win, true);
  assert.ok(v.result.stats.length >= 3);
  assert.ok(s.score >= 300);
  assert.ok(game.isOver(s));
  assert.ok(game.act(s, 'p1', { a: 'digit', d: '1' }, now).error);
});

test('défaite : 3 erreurs = plus de vies, feedback de placement', () => {
  const s = game.create(mkPlayers(2), { difficulty: 'normal' }, T0, mulberry32(5));
  const n = s.code.length;
  const wrong = s.code.split('').map((d, i) => i === 0 ? String((+d + 1) % 10) : d).join('');
  for (let k = 1; k <= 3; k++) {
    typeCode(s, 'p1', wrong, T0 + k * 1000);
    game.act(s, 'p2', { a: 'submit' }, T0 + k * 1000);
    assert.strictEqual(s.lives, 3 - k);
  }
  assert.strictEqual(s.phase, 'over');
  const v = game.view(s, null, T0 + 4000);
  assert.strictEqual(v.result.win, false);
  assert.strictEqual(v.reveal, s.code);
  assert.strictEqual(v.attempts.length, 3);
  assert.strictEqual(v.attempts[0].exact, n - 1);
});

test('essai raté : vie perdue, brouillon vidé, historique visible, lastEvent', () => {
  const s = game.create(mkPlayers(2), { difficulty: 'easy' }, T0, mulberry32(11));
  const wrong = s.code.split('').map(d => String((+d + 5) % 10)).join('');
  typeCode(s, 'p1', wrong, T0 + 10);
  game.act(s, 'p1', { a: 'submit' }, T0 + 20);
  const v = game.view(s, null, T0 + 30);
  assert.strictEqual(v.lives, 2);
  assert.strictEqual(v.draft, '');
  assert.strictEqual(v.lastEvent, 'wrong');
  assert.strictEqual(v.attempts[0].guess, wrong);
  assert.strictEqual(v.attempts[0].exact, 0);
  game.act(s, 'p2', { a: 'digit', d: '4' }, T0 + 40);
  assert.strictEqual(game.view(s, null, T0 + 50).lastEvent, null);
});

test('expiration du temps = défaite', () => {
  const s = game.create(mkPlayers(2), { difficulty: 'hard' }, T0, mulberry32(3));
  assert.strictEqual(s.endsAt, T0 + DURATION.hard * 1000);
  assert.strictEqual(game.tick(s, T0 + 1000), false);
  assert.strictEqual(game.tick(s, T0 + DURATION.hard * 1000), true);
  const v = game.view(s, null, T0 + 999999);
  assert.strictEqual(v.over, true);
  assert.strictEqual(v.result.win, false);
  assert.strictEqual(v.reason, 'time');
  assert.strictEqual(v.reveal, s.code);
  assert.strictEqual(game.tick(s, T0 + 999999), false);
});

test('actions invalides', () => {
  const s = game.create(mkPlayers(2), { difficulty: 'normal' }, T0, mulberry32(8));
  const n = s.code.length;
  assert.ok(game.act(s, 'zz', { a: 'digit', d: '1' }, T0).error, 'joueur inconnu');
  assert.ok(game.act(s, 'p1', { a: 'digit', d: 'x' }, T0).error);
  assert.ok(game.act(s, 'p1', { a: 'digit', d: '12' }, T0).error);
  assert.ok(game.act(s, 'p1', { a: 'digit' }, T0).error);
  assert.ok(game.act(s, 'p1', { a: 'digit', d: { x: 1 } }, T0).error);
  assert.ok(game.act(s, 'p1', { a: 'submit' }, T0).error, 'code incomplet');
  assert.ok(game.act(s, 'p1', { a: 'nope' }, T0).error);
  assert.ok(game.act(s, 'p1', null, T0).error);
  for (let i = 0; i < n; i++) assert.strictEqual(game.act(s, 'p1', { a: 'digit', d: '1' }, T0), undefined);
  assert.ok(game.act(s, 'p1', { a: 'digit', d: '1' }, T0).error, 'code déjà complet');
  game.act(s, 'p2', { a: 'del' }, T0);
  assert.strictEqual(s.draft.length, n - 1);
  game.act(s, 'p2', { a: 'clear' }, T0);
  assert.strictEqual(s.draft, '');
  assert.ok(game.act(s, 'p1', { a: 'digit', d: '1' }, s.endsAt + 1).error, 'après expiration');
  assert.strictEqual(s.lives, 3, 'les actions invalides ne coûtent pas de vie');
});

test('aucun secret sur l\'écran commun ; chaque joueur ne voit que ses indices', () => {
  const rng = mulberry32(2024);
  for (let r = 0; r < 15; r++) {
    const s = game.create(mkPlayers(2 + r % 6), { difficulty: ['easy', 'normal', 'hard'][r % 3] }, T0, rng);
    const screen = JSON.stringify(game.view(s, null, T0));
    const all = [].concat(...Object.values(s.clues));
    all.forEach(t => assert.ok(!screen.includes(t), 'indice dans la vue écran'));
    assert.ok(!screen.includes('"' + s.code + '"'), 'code dans la vue écran');
    assert.ok(!('mine' in game.view(s, null, T0)), 'mine sur l\'écran');
    assert.ok(!('reveal' in game.view(s, null, T0)), 'reveal pendant la partie');
    s.pids.forEach(pid => {
      const v = game.view(s, pid, T0);
      assert.deepStrictEqual(v.mine.clues, s.clues[pid]);
      assert.ok(v.mine.clues.length >= 2);
      assert.deepStrictEqual(v.mine.borrowed, []);
      const j = JSON.stringify(v);
      s.pids.filter(q => q !== pid).forEach(q => s.clues[q].forEach(t => assert.ok(!j.includes(t), 'indice d\'un autre joueur')));
      assert.ok(!j.includes('"' + s.code + '"'), 'code dans la vue joueur');
    });
    // les compteurs sont fournis, sans texte
    assert.strictEqual(game.view(s, null, T0).clueCounts[s.pids[0]], s.clues[s.pids[0]].length);
  }
});

test('déconnexion : la partie continue, les indices passent à un joueur connecté, retour OK', () => {
  const s = game.create(mkPlayers(3), { difficulty: 'easy' }, T0, mulberry32(77));
  const p2clues = s.clues.p2.slice();
  game.presence(s, 'p2', false, T0 + 10);
  const heirId = game._internals.heir(s, 'p2');
  assert.ok(heirId === 'p3');
  const vh = game.view(s, heirId, T0 + 20);
  assert.deepStrictEqual(vh.mine.borrowed.map(b => b.text), p2clues);
  assert.deepStrictEqual(game.view(s, 'p1', T0 + 20).mine.borrowed, []);
  // l'écran ne voit toujours aucun texte
  const screen = JSON.stringify(game.view(s, null, T0 + 20));
  p2clues.forEach(t => assert.ok(!screen.includes(t)));
  // on peut jouer sans p2
  typeCode(s, 'p1', s.code, T0 + 30);
  game.act(s, 'p3', { a: 'submit' }, T0 + 40);
  assert.strictEqual(s.phase, 'solved');
  game.tick(s, T0 + 40 + 3300);
  // reconnexion : p2 revoit ses indices (nouvelle manche), plus de prêt
  game.presence(s, 'p2', true, T0 + 5000);
  const v2 = game.view(s, 'p2', T0 + 5000);
  assert.ok(v2.mine.clues.length >= 2);
  assert.deepStrictEqual(game.view(s, heirId, T0 + 5000).mine.borrowed, []);
  // tout le monde hors ligne : le temps finit la partie, pas de blocage
  s.pids.forEach(p => game.presence(s, p, false, T0 + 6000));
  assert.strictEqual(game.tick(s, s.endsAt + 1), true);
  assert.strictEqual(s.phase, 'over');
});

test('toutes les difficultés produisent des longueurs conformes', () => {
  for (const d of ['easy', 'normal', 'hard']) {
    const s = game.create(mkPlayers(4), { difficulty: d }, T0, mulberry32(13));
    let now = T0;
    LENGTHS[d].forEach((len, i) => {
      assert.strictEqual(s.code.length, len);
      assert.strictEqual(game.view(s, null, now).digits, len);
      typeCode(s, 'p1', s.code, now + 1);
      game.act(s, 'p1', { a: 'submit' }, now + 2);
      now += 4000; game.tick(s, now);
    });
    assert.strictEqual(s.phase, 'over');
    assert.strictEqual(s.win, true);
  }
});

/* ---------- client ---------- */
console.log('Le Code secret — rendu client');

test('le client se charge et produit du HTML sain', () => {
  global.window = {};
  require('../public/js/games/code.js');
  const client = global.window.KOMBO.games.code;
  assert.ok(client && typeof client.screen === 'function' && typeof client.pad === 'function');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const names = { p1: '<img src=x onerror=alert(1)>', p2: 'Zoé & Léo', p3: '"Max"' };
  const players = [
    { id: 'p1', name: names.p1, avatar: '🦊', team: null, connected: true, host: true },
    { id: 'p2', name: names.p2, avatar: '🐼', team: null, connected: false },
    { id: 'p3', name: names.p3, avatar: '🐸', team: null, connected: true }
  ];
  const mk = pid => ({
    me: pid ? players.find(p => p.id === pid) : null, players, isScreen: !pid,
    name: id => esc(names[id]), av: (id, size) => `<span class="av" style="--s:${size || 40}px">${esc(players.find(p => p.id === id).avatar)}</span>`,
    esc, teamName: t => 'Équipe ' + (t + 1), now: () => T0, tone() {}, buzz() {}
  });
  const check = (html, label) => {
    assert.ok(typeof html === 'string' && html.length > 50, label + ' vide');
    assert.ok(!/undefined|\[object|NaN/.test(html), label + ' contient undefined/[object/NaN : ' + (html.match(/.{0,30}(undefined|\[object|NaN).{0,30}/) || [''])[0]);
    assert.ok(!html.includes('<img src=x'), label + ' : nom non échappé');
  };
  const s = game.create(players.map(p => ({ id: p.id, name: p.name, team: null })), { difficulty: 'normal' }, T0, mulberry32(21));
  const views = [];
  const snap = (label, now) => {
    check(client.screen(game.view(s, null, now), mk(null)), 'screen ' + label);
    s.pids.forEach(pid => {
      const v = game.view(s, pid, now);
      check(client.pad(v, mk(pid)), 'pad ' + label);
    });
    views.push(game.view(s, null, now));
  };
  snap('début', T0);
  // brouillon partiel + erreur
  typeCode(s, 'p1', s.code.slice(0, 2), T0 + 10); snap('brouillon', T0 + 10);
  game.act(s, 'p1', { a: 'clear' }, T0 + 11);
  const wrong = s.code.split('').map(d => String((+d + 1) % 10)).join('');
  typeCode(s, 'p1', wrong, T0 + 12); snap('complet', T0 + 12);
  game.act(s, 'p1', { a: 'submit' }, T0 + 13); snap('erreur', T0 + 13);
  // hors ligne : indices empruntés
  game.presence(s, 'p2', false, T0 + 14); snap('hors ligne', T0 + 14);
  // réussite
  typeCode(s, 'p3', s.code, T0 + 15); game.act(s, 'p3', { a: 'submit' }, T0 + 16); snap('réussite', T0 + 16);
  assert.ok(client.pad(game.view(s, 'p1', T0 + 16), mk('p1')).includes('CODE DÉCHIFFRÉ'));
  // fin (défaite par le temps)
  game.tick(s, T0 + 4000); snap('manche 2', T0 + 4000);
  game.tick(s, s.endsAt + 1); snap('fin', s.endsAt + 1);
  const over = game.view(s, null, s.endsAt + 1);
  const extra = client.resultExtra(over, mk(null));
  check(extra, 'resultExtra');
  assert.ok(extra.includes('g-code') && extra.includes(s.code[0]));
  assert.strictEqual(client.resultExtra({ over: true }, mk(null)), '');
  // onView ne plante jamais
  for (let i = 0; i < views.length; i++) client.onView(i ? views[i - 1] : null, views[i], mk(null));
  client.onView(views[0], views[views.length - 1], mk('p1'));
  // chaque bouton de manette porte data-act
  const padHtml = client.pad(game.view(game.create(players.map(p => ({ id: p.id, name: p.name })), {}, T0, mulberry32(1)), 'p1', T0), mk('p1'));
  ['digit', 'del', 'submit', 'clear'].forEach(a => assert.ok(padHtml.includes(`data-act="${a}"`), 'bouton ' + a));
  for (let d = 0; d <= 9; d++) assert.ok(padHtml.includes(`data-act="digit" data-d="${d}"`));
  assert.ok(!/<script|onclick=|onerror=/i.test(padHtml));
});

console.log(`\n${passed} tests OK`);

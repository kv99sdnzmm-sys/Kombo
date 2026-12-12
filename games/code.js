'use strict';
/*
 * LE CODE SECRET — jeu coopératif de réflexion (KOMBO)
 * Le serveur tire un code, génère des indices logiques vrais qui l'identifient de façon UNIQUE,
 * puis les répartit entre les joueurs (chacun ne voit que les siens). Ils doivent se les lire à voix haute.
 */

const LENGTHS = { easy: [3, 3, 4], normal: [3, 4, 4], hard: [4, 5, 5] };
const DURATION = { easy: 180, normal: 150, hard: 120 }; // secondes par manche
const LABELS = { easy: 'Facile', normal: 'Normal', hard: 'Difficile' };
const MAX_LIVES = 3;
const SOLVED_MS = 3200;
const PRIMES = new Set([2, 3, 5, 7]);

/* ---------- utilitaires ---------- */
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

const flatCache = {};
function flatCodes(n) {
  if (flatCache[n]) return flatCache[n];
  const total = Math.pow(10, n);
  const flat = new Uint8Array(total * n);
  for (let x = 0; x < total; x++) {
    let v = x;
    for (let k = n - 1; k >= 0; k--) { flat[x * n + k] = v % 10; v = (v - (v % 10)) / 10; }
  }
  return (flatCache[n] = flat);
}

/* ---------- indices ---------- */
// Tous les indices VRAIS pour le code c (hors indices « directs »).
function trueClues(c, n) {
  const out = [];
  const add = (fam, text, test) => out.push({ fam, text, test });
  const P = i => 'n°' + (i + 1);
  const plural = (k, w) => k + ' ' + w + (k > 1 ? 's' : '');
  const isPrime = v => PRIMES.has(v);

  for (let i = 0; i < n; i++) {
    const v = c[i];
    const even = v % 2 === 0;
    add('par', `Le chiffre ${P(i)} est ${even ? 'pair' : 'impair'}`, d => (d[i] % 2 === 0) === even);
    for (let k = 0; k < v; k++) add('thr', `Le chiffre ${P(i)} est supérieur à ${k}`, d => d[i] > k);
    for (let k = v + 1; k <= 9; k++) add('thr', `Le chiffre ${P(i)} est inférieur à ${k}`, d => d[i] < k);
    [[1, 1], [0, 2], [2, 0], [1, 2], [2, 1], [2, 2], [0, 3], [3, 0]].forEach(([r1, r2]) => {
      const a = Math.max(0, v - r1), b = Math.min(9, v + r2);
      if (b - a >= 1 && b - a <= 5) add('rng', `Le chiffre ${P(i)} est compris entre ${a} et ${b} (inclus)`, d => d[i] >= a && d[i] <= b);
    });
    const pr = isPrime(v);
    add('div', `Le chiffre ${P(i)} ${pr ? 'est' : "n'est pas"} un nombre premier (2, 3, 5 ou 7)`, d => isPrime(d[i]) === pr);
    const m3 = v % 3 === 0;
    add('div', `Le chiffre ${P(i)} ${m3 ? 'est' : "n'est pas"} un multiple de 3 (0 compris)`, d => (d[i] % 3 === 0) === m3);

    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const w = c[j];
      if (v > w) add('cmp', `Le chiffre ${P(i)} est plus grand que le chiffre ${P(j)}`, d => d[i] > d[j]);
      if (w > 0 && v === 2 * w) add('dbl', `Le chiffre ${P(i)} est le double du chiffre ${P(j)}`, d => d[j] > 0 && d[i] === 2 * d[j]);
      const dif = v - w;
      if (dif >= 1 && dif <= 3) add('plus', `Le chiffre ${P(i)} est égal au chiffre ${P(j)} plus ${dif}`, d => d[i] - d[j] === dif);
      if (j > i) {
        const S = v + w;
        add('sum', `La somme des chiffres ${P(i)} et ${P(j)} fait ${S}`, d => d[i] + d[j] === S);
        if (v === w) {
          add('eqp', `Les chiffres ${P(i)} et ${P(j)} sont identiques`, d => d[i] === d[j]);
        } else {
          const g = Math.abs(v - w);
          add('gap', `L'écart entre les chiffres ${P(i)} et ${P(j)} est de ${g}`, d => Math.abs(d[i] - d[j]) === g);
          add('eqp', `Les chiffres ${P(i)} et ${P(j)} sont différents`, d => d[i] !== d[j]);
        }
      }
    }
    // plus grand / plus petit strict du code
    if (c.every((x, k) => k === i || v > x)) add('ext', `Le chiffre ${P(i)} est strictement le plus grand du code`, d => d.every((x, k) => k === i || d[i] > x));
    if (c.every((x, k) => k === i || v < x)) add('ext', `Le chiffre ${P(i)} est strictement le plus petit du code`, d => d.every((x, k) => k === i || d[i] < x));
  }

  // indices globaux
  const nEven = c.filter(x => x % 2 === 0).length;
  add('glob', `Le code contient exactement ${plural(nEven, 'chiffre')} ${nEven > 1 ? 'pairs' : 'pair'} (0 compris)`, d => d.filter(x => x % 2 === 0).length === nEven);
  const nBig = c.filter(x => x > 4).length;
  add('glob', `Le code contient exactement ${plural(nBig, 'chiffre')} supérieur${nBig > 1 ? 's' : ''} à 4`, d => d.filter(x => x > 4).length === nBig);
  const total = c.reduce((a, b) => a + b, 0);
  add('glob', `La somme de tous les chiffres fait ${total}`, d => d.reduce((a, b) => a + b, 0) === total);
  const sEven = total % 2 === 0;
  add('glob', `La somme de tous les chiffres est ${sEven ? 'paire' : 'impaire'}`, d => (d.reduce((a, b) => a + b, 0) % 2 === 0) === sEven);
  const distinct = new Set(c).size === n;
  add('glob', distinct ? 'Tous les chiffres du code sont différents' : 'Le code contient au moins deux chiffres identiques',
    d => (new Set(d).size === n) === distinct);
  new Set(c).forEach(v => add('has', `Le code contient au moins un ${v}`, d => d.includes(v)));
  for (let v = 0; v <= 9; v++) if (!c.includes(v)) add('has', `Le code ne contient aucun ${v}`, d => !d.includes(v));
  return out;
}

// Dernier recours : indice direct sur un chiffre.
function directClue(c, i) {
  const v = c[i];
  return { fam: 'eq', text: `Le chiffre n°${i + 1} est ${v}`, test: d => d[i] === v };
}

/**
 * Génère une manche : code + indices (avec leur fonction test) dont la conjonction identifie
 * le code de façon unique. nPlayers sert à garantir ≥ 2 indices par joueur.
 */
function generateRound(n, nPlayers, rng) {
  const code = Array.from({ length: n }, () => Math.floor(rng() * 10));
  const pool = (() => { const seenT = new Set(); return shuffle(trueClues(code, n), rng).filter(c => !seenT.has(c.text) && seenT.add(c.text)); })();
  const flat = flatCodes(n);
  const total = Math.pow(10, n);
  const scratch = new Array(n);
  const passes = (cl, idx) => {
    const o = idx * n;
    for (let k = 0; k < n; k++) scratch[k] = flat[o + k];
    return cl.test(scratch);
  };
  const filterRem = (cl, rem) => {
    const out = [];
    for (let q = 0; q < rem.length; q++) if (passes(cl, rem[q])) out.push(rem[q]);
    return Int32Array.from(out);
  };

  let rem = new Int32Array(total);
  for (let x = 0; x < total; x++) rem[x] = x;

  const chosen = [], used = new Set(), fam = {};
  let guard = 0;
  while (rem.length > 1 && guard++ < 60) {
    // échantillon pour estimer la sélectivité
    let sample = rem;
    if (rem.length > 3000) {
      sample = new Int32Array(3000);
      for (let s = 0; s < 3000; s++) sample[s] = rem[Math.floor(rng() * rem.length)];
    }
    const score = list => {
      const res = [];
      for (const cl of list) {
        let p = 0;
        for (let q = 0; q < sample.length; q++) if (passes(cl, sample[q])) p++;
        const f = p / sample.length;
        if (f < 1) res.push({ cl, f });
      }
      return res;
    };
    let cands = pool.filter(cl => !used.has(cl.text) && (fam[cl.fam] || 0) < 2).slice(0, 36);
    let good = score(cands);
    if (!good.length) good = score(pool.filter(cl => !used.has(cl.text)).slice(0, 120));
    let pick = null;
    if (good.length) {
      good.sort((a, b) => a.f - b.f);
      const top = good.slice(0, 3);
      pick = top[Math.floor(Math.pow(rng(), 2) * top.length)].cl;
    } else {
      // plus aucun indice abstrait utile : indice direct sur une position encore ambiguë
      const cand = [];
      for (let i = 0; i < n; i++) {
        const seen = new Set();
        for (let q = 0; q < rem.length && seen.size < 2; q++) seen.add(flat[rem[q] * n + i]);
        if (seen.size > 1) cand.push(i);
      }
      if (!cand.length) break;
      pick = directClue(code, cand[Math.floor(rng() * cand.length)]);
      if (used.has(pick.text)) break;
    }
    used.add(pick.text);
    fam[pick.fam] = (fam[pick.fam] || 0) + 1;
    const next = filterRem(pick, rem);
    chosen.push(pick);
    rem = next;
  }

  // indices supplémentaires (vrais, non directs) pour que chacun en ait au moins 2
  const need = Math.max(0, nPlayers * 2 - chosen.length);
  const extras = pool.filter(cl => !used.has(cl.text)).slice(0, need);
  return { code: code.join(''), clues: shuffle(chosen.concat(extras), rng) };
}

function deal(clues, pids, rng) {
  const order = shuffle(pids.slice(), rng);
  const map = {};
  pids.forEach(p => { map[p] = []; });
  clues.forEach((cl, i) => map[order[i % order.length]].push(cl.text));
  return map;
}

/* ---------- état ---------- */
function startRound(s, now) {
  const n = s.lengths[s.round];
  const g = generateRound(n, s.pids.length, s.rng);
  s.code = g.code;
  s.clues = deal(g.clues, s.pids, s.rng);
  s.clueCount = {};
  s.pids.forEach(p => { s.clueCount[p] = s.clues[p].length; });
  s.draft = '';
  s.attempts = [];
  s.phase = 'playing';
  s.endsAt = now + s.dur * 1000;
  s.lastEvent = null;
}

function finish(s, win, reason) {
  s.phase = 'over';
  s.win = win;
  s.reason = reason;
}

// Héritier des indices d'un joueur hors ligne : prochain joueur connecté (ordre cyclique).
function heir(s, pid) {
  const len = s.pids.length, idx = s.pids.indexOf(pid);
  for (let k = 1; k < len; k++) {
    const q = s.pids[(idx + k) % len];
    if (s.connected[q]) return q;
  }
  return null;
}

function buildResult(s) {
  const total = s.lengths.length;
  const stats = [
    { label: 'Manches réussies', value: s.solved + '/' + total },
    { label: 'Essais ratés', value: s.totalWrong },
    { label: 'Score', value: s.score },
    { label: 'Difficulté', value: LABELS[s.difficulty] }
  ];
  if (s.win) return { win: true, title: 'Coffre ouvert !', subtitle: `Les ${total} codes sont déchiffrés — ${s.score} points.`, ranking: [], stats };
  if (s.reason === 'time') return { win: false, title: 'Temps écoulé', subtitle: 'Le coffre est resté verrouillé…', ranking: [], stats };
  return { win: false, title: 'Coffre verrouillé', subtitle: "Plus aucune vie : l'alarme s'est déclenchée.", ranking: [], stats };
}

module.exports = {
  id: 'code',
  min: 2,
  max: 8,
  modes: ['coop'],
  needsTeams: 0,
  defaultConfig: { difficulty: 'normal' },

  sanitizeConfig(cfg) {
    const d = cfg && typeof cfg.difficulty === 'string' ? cfg.difficulty : 'normal';
    return { difficulty: LENGTHS[d] ? d : 'normal' };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const difficulty = LENGTHS[config && config.difficulty] ? config.difficulty : 'normal';
    const s = {
      rng, difficulty,
      lengths: LENGTHS[difficulty], dur: DURATION[difficulty],
      pids: players.map(p => p.id),
      names: {},
      connected: {},
      round: 0, lives: MAX_LIVES, score: 0, solved: 0, totalWrong: 0,
      lastCode: null, lastBonus: 0, solvedUntil: 0, win: null, reason: null
    };
    players.forEach(p => { s.names[p.id] = p.name; s.connected[p.id] = true; });
    startRound(s, now);
    return s;
  },

  act(s, pid, action, now) {
    if (!s.pids.includes(pid)) return { error: 'Joueur inconnu' };
    if (s.phase === 'over') return { error: 'Partie terminée' };
    if (s.phase !== 'playing') return { error: 'Patientez un instant…' };
    if (now >= s.endsAt) return { error: 'Temps écoulé' };
    const n = s.lengths[s.round];
    switch (action && action.a) {
      case 'digit': {
        const d = String(action.d);
        if (!/^[0-9]$/.test(d)) return { error: 'Chiffre invalide' };
        if (s.draft.length >= n) return { error: 'Le code est déjà complet' };
        s.draft += d;
        s.lastEvent = null;
        return;
      }
      case 'del':
        s.draft = s.draft.slice(0, -1);
        s.lastEvent = null;
        return;
      case 'clear':
        s.draft = '';
        s.lastEvent = null;
        return;
      case 'submit': {
        if (s.draft.length !== n) return { error: `Il faut ${n} chiffres` };
        if (s.draft === s.code) {
          const left = Math.max(0, s.endsAt - now);
          const bonus = Math.round(100 * left / (s.dur * 1000));
          s.score += 100 + bonus;
          s.solved++;
          s.lastCode = s.code;
          s.lastBonus = bonus;
          s.lastEvent = 'right';
          if (s.round >= s.lengths.length - 1) finish(s, true, 'win');
          else { s.phase = 'solved'; s.solvedUntil = now + SOLVED_MS; }
        } else {
          let exact = 0;
          for (let i = 0; i < n; i++) if (s.draft[i] === s.code[i]) exact++;
          s.attempts.push({ guess: s.draft, exact });
          s.totalWrong++;
          s.lives--;
          s.draft = '';
          s.lastEvent = 'wrong';
          if (s.lives <= 0) finish(s, false, 'lives');
        }
        return;
      }
      default:
        return { error: 'Action inconnue' };
    }
  },

  tick(s, now) {
    if (s.phase === 'playing' && now >= s.endsAt) { finish(s, false, 'time'); return true; }
    if (s.phase === 'solved' && now >= s.solvedUntil) {
      s.round++;
      startRound(s, now);
      return true;
    }
    return false;
  },

  presence(s, pid, connected) {
    if (pid in s.connected) s.connected[pid] = !!connected;
  },

  isOver(s) { return s.phase === 'over'; },

  view(s, pid, now) {
    const over = s.phase === 'over';
    const v = {
      phase: s.phase,
      over,
      key: over ? 'over' : `${s.phase}-${s.round}`,
      round: s.round + 1,
      rounds: s.lengths.length,
      digits: s.lengths[s.round],
      draft: s.draft,
      attempts: s.attempts.map(a => ({ guess: a.guess, exact: a.exact })),
      lives: s.lives,
      maxLives: MAX_LIVES,
      endsAt: s.endsAt,
      dur: s.dur * 1000,
      score: s.score,
      order: s.pids.slice(),
      clueCounts: Object.assign({}, s.clueCount),
      lastEvent: s.lastEvent
    };
    if (s.phase === 'solved') { v.lastCode = s.lastCode; v.bonus = s.lastBonus; v.nextAt = s.solvedUntil; }
    if (over) { v.reveal = s.code; v.reason = s.reason; v.result = buildResult(s); }
    if (pid && s.pids.includes(pid) && !over) {
      const borrowed = [];
      s.pids.forEach(q => {
        if (q !== pid && !s.connected[q] && heir(s, q) === pid) s.clues[q].forEach(text => borrowed.push({ from: q, text }));
      });
      v.mine = { clues: s.clues[pid].slice(), borrowed };
    }
    return v;
  },

  // exposé pour les tests
  _internals: { generateRound, trueClues, LENGTHS, DURATION, heir }
};

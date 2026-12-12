'use strict';
/* PANIQUE — jeu d'arcade de groupe où les règles changent pendant la partie.
 * Moteur autoritaire : voir CONTRACT.md.
 *
 * Actions acceptées (objets plats) :
 *   {a:'pick', c:'0'..'3'}   stroop (couleur), majority (symbole), memory (tap de la séquence)
 *   {a:'pass', to:'<id>'}    bomb : passer la bombe à un joueur connecté
 */

const TYPES = ['stroop', 'majority', 'bomb', 'memory'];
const RULE_POOL = ['double', 'inverse', 'speed', 'swap'];
const T_RULE = 3000;
const T_REVEAL = 3000;
const T_REVEAL_SWAP = 4200; // le temps de voir l'échange de scores
const T = { stroop: 12000, majority: 10000, bomb: 15000, memShow: 3000, memInput: 10000 };
const ORDER_PTS = [100, 70, 50];
const LATE_PTS = 30;
const WRONG_PTS = -50;
const MAJ_PTS = 150;
const BOMB_PTS = 150;
const ROUND_CHOICES = [8, 10, 14];
const NB_SETS = 4; // jeux de 4 symboles côté client (majority)

const pickOne = (rng, a) => a[Math.floor(rng() * a.length) % a.length];
function shuffle(rng, a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const defaultConfig = { rounds: 10 };
function sanitizeConfig(cfg) {
  const n = Number(cfg && cfg.rounds);
  return { rounds: ROUND_CHOICES.includes(n) ? n : defaultConfig.rounds };
}

const connectedIds = s => s.players.filter(p => s.connected[p.id]).map(p => p.id);
const hasPlayer = (s, id) => s.players.some(p => p.id === id);

function create(players, config, now, rng) {
  rng = typeof rng === 'function' ? rng : Math.random;
  const cfg = Object.assign({}, defaultConfig, sanitizeConfig(config));
  const s = {
    rng, cfg,
    teamsMode: !!(config && config.mode === 'teams'),
    players: players.map(p => ({ id: p.id, name: p.name, team: p.team === 0 || p.team === 1 ? p.team : null })),
    connected: {}, scores: {},
    total: cfg.rounds, round: -1,
    phase: 'rule', phaseEnds: 0, r: null,
    prev: { type: null, rules: [] },
    over: false,
    stats: { swaps: 0, best: null },
  };
  for (const p of s.players) { s.connected[p.id] = true; s.scores[p.id] = 0; }
  startRound(s, now);
  return s;
}

/* ---------- Construction d'une manche ---------- */
function startRound(s, now) {
  const rng = s.rng;
  if (s.r) s.prev = { type: s.r.type, rules: s.r.rules.slice() };
  s.round++;
  const i = s.round, last = i === s.total - 1;
  let rules;
  if (i === 0) rules = ['normal'];
  else if (last) rules = ['double', 'swap'];
  else {
    const n = i >= Math.ceil(s.total / 2) && rng() < 0.55 ? 2 : 1;
    let pool = RULE_POOL.filter(r => !s.prev.rules.includes(r));
    if (pool.length < n) pool = RULE_POOL.slice();
    rules = shuffle(rng, pool).slice(0, n);
  }
  const type = pickOne(rng, TYPES.filter(t => t !== s.prev.type));
  const r = {
    i, type, rules, finale: last,
    inverse: rules.includes('inverse'), double: rules.includes('double'),
    speed: rules.includes('speed'), swap: rules.includes('swap'),
    endsAt: 0, deltas: {}, order: [], answers: {}, votes: {}, done: {}, failed: {}, prog: {},
    passes: 0, holder: null, prevHolder: null, swapInfo: null, detail: null,
  };
  if (type === 'stroop') {
    r.word = Math.floor(rng() * 4);
    r.ink = (r.word + 1 + Math.floor(rng() * 3)) % 4; // toujours différent du mot
    r.instr = rng() < 0.5 ? 'ink' : 'word';
    const effective = r.inverse ? (r.instr === 'ink' ? 'word' : 'ink') : r.instr;
    r.correct = effective === 'ink' ? r.ink : r.word;
  } else if (type === 'majority') {
    r.set = Math.floor(rng() * NB_SETS);
  } else if (type === 'bomb') {
    const c = connectedIds(s);
    r.holder = pickOne(rng, c.length ? c : s.players.map(p => p.id));
  } else if (type === 'memory') {
    r.len = i < s.total * 0.4 ? 4 : i < s.total * 0.75 ? 5 : 6;
    r.seq = [];
    for (let k = 0; k < r.len; k++) r.seq.push(Math.floor(rng() * 4));
    r.target = r.inverse ? r.seq.slice().reverse() : r.seq.slice();
    r.sub = 'show';
  }
  s.r = r;
  s.phase = 'rule';
  s.phaseEnds = now + T_RULE;
}

function startPlay(s, at) {
  const r = s.r, k = r.speed ? 0.6 : 1;
  s.phase = 'play';
  r.startedAt = at;
  if (r.type === 'stroop') r.endsAt = at + T.stroop * k;
  else if (r.type === 'majority') r.endsAt = at + T.majority * k;
  else if (r.type === 'bomb') {
    r.endsAt = at + T.bomb * k;
    if (!s.connected[r.holder]) {
      const c = connectedIds(s);
      if (c.length) r.holder = pickOne(s.rng, c);
    }
  } else if (r.type === 'memory') {
    r.showEnds = at + T.memShow;
    r.endsAt = r.showEnds + T.memInput * k;
    r.sub = 'show';
  }
}

function allDone(s) {
  const r = s.r, c = connectedIds(s);
  if (!c.length) return false;
  if (r.type === 'stroop') return c.every(id => r.answers[id]);
  if (r.type === 'majority') return c.every(id => id in r.votes);
  if (r.type === 'memory') return r.sub === 'input' && c.every(id => r.done[id] || r.failed[id]);
  return false; // bomb : va toujours au bout du temps
}

/* ---------- Fin de manche : calcul des points ---------- */
function ranking(s) {
  const arr = s.players.map((p, idx) => ({ id: p.id, score: s.scores[p.id], team: p.team, idx }));
  arr.sort((a, b) => b.score - a.score || a.idx - b.idx);
  let rank = 0, prevScore = null;
  arr.forEach((e, k) => { if (e.score !== prevScore) { rank = k + 1; prevScore = e.score; } e.rank = rank; });
  return arr.map(e => ({ id: e.id, score: e.score, rank: e.rank, team: e.team }));
}

function orderPoints(k) { return k < ORDER_PTS.length ? ORDER_PTS[k] : LATE_PTS; }

function endPlay(s, t) {
  const r = s.r, mult = r.double ? 2 : 1;
  const raw = {};
  for (const p of s.players) raw[p.id] = 0;

  if (r.type === 'stroop') {
    r.order.forEach((id, k) => { raw[id] += orderPoints(k); });
    for (const id in r.answers) if (!r.answers[id].ok) raw[id] += WRONG_PTS;
    r.detail = { correct: r.correct };
  } else if (r.type === 'memory') {
    r.order.forEach((id, k) => { raw[id] += orderPoints(k); });
    r.detail = { seq: r.seq.slice(), target: r.target.slice() };
  } else if (r.type === 'majority') {
    const counts = [0, 0, 0, 0];
    for (const id in r.votes) counts[r.votes[id]]++;
    const nonzero = [0, 1, 2, 3].filter(c => counts[c] > 0);
    let winners = [];
    if (nonzero.length === 1) winners = nonzero;
    else if (nonzero.length > 1) {
      const vals = nonzero.map(c => counts[c]);
      const goal = r.inverse ? Math.min(...vals) : Math.max(...vals);
      winners = nonzero.filter(c => counts[c] === goal);
    }
    for (const id in r.votes) if (winners.includes(r.votes[id])) raw[id] += MAJ_PTS;
    r.detail = { counts, winners, set: r.set };
  } else if (r.type === 'bomb') {
    if (r.holder != null) raw[r.holder] += r.inverse ? BOMB_PTS : -BOMB_PTS;
    r.detail = { holder: r.holder, gift: r.inverse, passes: r.passes };
  }

  // Application (plancher à 0) et deltas réels
  for (const p of s.players) {
    const before = s.scores[p.id];
    const after = Math.max(0, before + raw[p.id] * mult);
    s.scores[p.id] = after;
    r.deltas[p.id] = after - before;
    if (r.deltas[p.id] > 0 && (!s.stats.best || r.deltas[p.id] > s.stats.best.delta)) {
      s.stats.best = { id: p.id, delta: r.deltas[p.id], round: r.i + 1 };
    }
  }

  // Règle ÉCHANGE : le 1er et le dernier du classement échangent leurs scores totaux
  if (r.swap && s.players.length >= 2) {
    const rk = ranking(s), hi = rk[0], lo = rk[rk.length - 1];
    if (hi.id !== lo.id && hi.score !== lo.score) {
      r.swapInfo = { hi: hi.id, lo: lo.id, hiScore: hi.score, loScore: lo.score };
      s.scores[hi.id] = lo.score;
      s.scores[lo.id] = hi.score;
      s.stats.swaps++;
    }
  }

  s.phase = 'reveal';
  s.phaseEnds = t + (r.swapInfo ? T_REVEAL_SWAP : T_REVEAL);
}

function finish(s) {
  s.over = true;
  s.phase = 'over';
}

/* ---------- Boucle de temps ---------- */
function tick(s, now) {
  if (s.over) return false;
  let changed = false, guard = 0;
  while (guard++ < 40 && !s.over) {
    const r = s.r;
    if (s.phase === 'rule') {
      if (now >= s.phaseEnds) { startPlay(s, s.phaseEnds); changed = true; continue; }
      break;
    }
    if (s.phase === 'play') {
      if (r.type === 'memory' && r.sub === 'show' && now >= r.showEnds) { r.sub = 'input'; changed = true; }
      if (now >= r.endsAt) { endPlay(s, r.endsAt); changed = true; continue; }
      if (allDone(s)) { endPlay(s, now); changed = true; continue; }
      break;
    }
    if (s.phase === 'reveal') {
      if (now >= s.phaseEnds) {
        const at = s.phaseEnds;
        if (s.round >= s.total - 1) finish(s); else startRound(s, at);
        changed = true; continue;
      }
      break;
    }
    break;
  }
  return changed;
}

/* ---------- Actions ---------- */
const err = m => ({ error: m });
function parseColor(v) {
  const n = typeof v === 'string' && /^[0-3]$/.test(v) ? Number(v) : typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 3 ? v : null;
  return n;
}

function act(s, pid, action, now) {
  if (s.over) return err('La partie est terminée.');
  if (!hasPlayer(s, pid)) return err('Joueur inconnu.');
  if (!action || typeof action !== 'object') return err('Action invalide.');
  if (s.phase !== 'play') return err('Pas maintenant.');
  const r = s.r;
  if (now >= r.endsAt) return err('Temps écoulé.');
  if (r.type === 'memory' && r.sub === 'show' && now >= r.showEnds) r.sub = 'input';

  if (action.a === 'pick') {
    const c = parseColor(action.c);
    if (c === null) return err('Choix invalide.');
    if (r.type === 'stroop') {
      if (r.answers[pid]) return err('Tu as déjà répondu.');
      const ok = c === r.correct;
      r.answers[pid] = { ok };
      if (ok) r.order.push(pid);
      return;
    }
    if (r.type === 'majority') {
      if (pid in r.votes) return err('Vote déjà enregistré.');
      r.votes[pid] = c;
      return;
    }
    if (r.type === 'memory') {
      if (r.sub !== 'input') return err('Mémorise encore la séquence !');
      if (r.done[pid] || r.failed[pid]) return err('Tu as déjà fini.');
      const k = r.prog[pid] || 0;
      if (c === r.target[k]) {
        r.prog[pid] = k + 1;
        if (r.prog[pid] >= r.len) { r.done[pid] = true; r.order.push(pid); }
      } else r.failed[pid] = true;
      return;
    }
    return err('Pas maintenant.');
  }

  if (action.a === 'pass') {
    if (r.type !== 'bomb') return err('Pas de bombe en jeu.');
    if (r.holder !== pid) return err("Tu n'as pas la bombe.");
    const to = typeof action.to === 'string' ? action.to : '';
    if (to === pid || !hasPlayer(s, to)) return err('Cible invalide.');
    if (!s.connected[to]) return err('Ce joueur est hors ligne.');
    const alt = connectedIds(s).filter(id => id !== pid && id !== r.prevHolder);
    if (to === r.prevHolder && alt.length > 0) return err('Pas à celui qui vient de te la passer !');
    r.prevHolder = pid;
    r.holder = to;
    r.passes++;
    return;
  }
  return err('Action inconnue.');
}

function presence(s, pid, connected, now) {
  if (!hasPlayer(s, pid)) return;
  s.connected[pid] = !!connected;
  const r = s.r;
  if (!connected && s.phase === 'play' && r && r.type === 'bomb' && r.holder === pid) {
    const c = connectedIds(s).filter(id => id !== pid);
    if (c.length) { r.holder = pickOne(s.rng, c); r.prevHolder = pid; }
  }
}

/* ---------- Vues ---------- */
function bombTargets(s, pid) {
  const r = s.r;
  const c = connectedIds(s).filter(id => id !== pid);
  const alt = c.filter(id => id !== r.prevHolder);
  return alt.length ? alt : c;
}

function view(s, pid, now) {
  const r = s.r;
  const v = {
    phase: s.phase, over: s.over, rounds: s.total, round: r ? r.i + 1 : 0,
    teamsMode: s.teamsMode, board: ranking(s),
  };
  if (s.teamsMode) {
    const t = [0, 0];
    for (const p of s.players) if (p.team === 0 || p.team === 1) t[p.team] += s.scores[p.id];
    v.teams = [{ team: 0, score: t[0] }, { team: 1, score: t[1] }];
  }
  const mine = pid != null && hasPlayer(s, pid);
  if (mine) v.me = { id: pid, score: s.scores[pid] };

  if (s.over) {
    v.key = 'over';
    v.result = buildResult(s);
    return v;
  }

  v.finale = r.finale;
  v.type = r.type;
  v.rules = r.rules.slice();

  if (s.phase === 'rule') {
    v.key = r.i + '-rule';
    v.endsAt = s.phaseEnds;
    return v;
  }

  if (s.phase === 'play') {
    const play = { endsAt: r.endsAt, expected: connectedIds(s).length };
    if (r.type === 'stroop') {
      play.word = r.word; play.ink = r.ink; play.instr = r.instr;
      play.answered = Object.keys(r.answers).length;
    } else if (r.type === 'majority') {
      play.set = r.set;
      play.answered = Object.keys(r.votes).length;
    } else if (r.type === 'bomb') {
      play.holder = r.holder;
      play.passes = r.passes;
      play.answered = r.passes;
    } else if (r.type === 'memory') {
      play.len = r.len; play.sub = r.sub; play.showEnds = r.showEnds;
      play.answered = Object.keys(r.done).length + Object.keys(r.failed).length;
    }
    v.play = play;
    v.key = r.i + '-play' + (r.type === 'memory' ? '-' + r.sub : '');
    if (mine) {
      const me = v.me;
      if (r.type === 'stroop') me.status = r.answers[pid] ? (r.answers[pid].ok ? 'ok' : 'bad') : null;
      else if (r.type === 'majority') me.vote = pid in r.votes ? r.votes[pid] : null;
      else if (r.type === 'bomb') {
        me.has = r.holder === pid;
        if (me.has) me.targets = bombTargets(s, pid);
      } else if (r.type === 'memory') {
        me.prog = r.prog[pid] || 0;
        me.status = r.done[pid] ? 'ok' : r.failed[pid] ? 'bad' : null;
        if (r.sub === 'show') me.seq = r.seq.slice(); // PRIVÉ : jamais sur la vue écran
      }
    }
    return v;
  }

  // reveal
  v.key = r.i + '-reveal';
  v.endsAt = s.phaseEnds;
  v.reveal = {
    type: r.type, deltas: r.deltas, order: r.order.slice(), detail: r.detail, swap: r.swapInfo,
  };
  if (r.type === 'stroop') v.reveal.words = { word: r.word, ink: r.ink, instr: r.instr };
  if (mine) v.me.delta = r.deltas[pid] || 0;
  return v;
}

function buildResult(s) {
  const rk = ranking(s);
  const nameOf = id => (s.players.find(p => p.id === id) || {}).name || '?';
  const result = { win: null, ranking: rk, stats: [] };
  if (s.teamsMode) {
    const t = [0, 0];
    for (const p of s.players) if (p.team === 0 || p.team === 1) t[p.team] += s.scores[p.id];
    result.teams = [{ team: 0, score: t[0] }, { team: 1, score: t[1] }];
    if (t[0] === t[1]) { result.title = 'Égalité parfaite !'; result.subtitle = 'Les deux équipes terminent à ' + t[0] + ' points.'; }
    else {
      const w = t[0] > t[1] ? 0 : 1;
      result.title = 'Victoire de l’équipe ' + (w + 1) + ' !';
      result.subtitle = t[w] + ' points contre ' + t[1 - w] + '.';
    }
  } else if (rk.length) {
    const top = rk.filter(e => e.rank === 1);
    if (top.length === 1) { result.title = nameOf(top[0].id) + ' remporte la partie !'; result.subtitle = top[0].score + ' points.'; }
    else { result.title = 'Égalité en tête !'; result.subtitle = top.map(e => nameOf(e.id)).join(' · ') + ' — ' + top[0].score + ' points.'; }
  } else { result.title = 'Partie terminée'; result.subtitle = ''; }
  result.stats.push({ label: 'Manches jouées', value: String(s.total) });
  result.stats.push({ label: 'Échanges de scores', value: String(s.stats.swaps) });
  if (s.stats.best) result.stats.push({ label: 'Plus gros coup', value: nameOf(s.stats.best.id) + ' (+' + s.stats.best.delta + ', manche ' + s.stats.best.round + ')' });
  return result;
}

module.exports = {
  id: 'panique', min: 2, max: 10,
  modes: ['solo', 'teams'], needsTeams: 0,
  defaultConfig, sanitizeConfig,
  create, act, tick, view, presence,
  isOver: s => !!s.over,
};

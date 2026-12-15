'use strict';
/**
 * LA NÉGOCIATION — répartir un budget entre 6 postes, chacun défendant un intérêt privé.
 *
 * Chaque manche : un contexte (ville, expédition, festival, colonie) + un événement public qui impose une règle
 * (ex. « Santé ≥ 20 % »). Chaque joueur reçoit en secret 3 objectifs (« Écoles ≥ 35 % », « Culture ≤ 10 % »…) qui
 * rapportent des points s'ils sont atteints par la répartition ADOPTÉE. On discute à l'oral, on propose des répartitions
 * (pas de 5 %), puis on vote : il faut la MAJORITÉ stricte des joueurs connectés. Sinon : nouvelle tentative de
 * compromis (3 max), puis budget par défaut avec points divisés par deux.
 *
 * Actions : {a:'adj', g, d:+5|-5} · {a:'send'} · {a:'adopt', p} · {a:'ready'} · {a:'vote', p:<id|'x'>}
 * Config : theme (mix|ville|expedition|festival|colonie) · duree (courte 3 | normale 4 | longue 6 manches)
 */

const L = s => s.split('|').map(x => x.trim());
const g = (k, icon, label) => ({ k, icon, label });
const THEMES = {
  ville: { name: 'Budget de la ville', icon: '🏙️', intro: 'La mairie doit répartir le budget annuel.', groups: [g('ecoles', '🏫', 'Écoles'), g('sante', '🏥', 'Santé'), g('transports', '🚌', 'Transports'), g('culture', '🎭', 'Culture'), g('securite', '🚓', 'Sécurité'), g('nature', '🌳', 'Espaces verts')] },
  expedition: { name: 'Expédition polaire', icon: '🧊', intro: "L'expédition doit répartir ses ressources avant la tempête.", groups: [g('vivres', '🥫', 'Vivres'), g('energie', '⛽', 'Énergie'), g('medicaments', '💊', 'Médicaments'), g('equipement', '🧗', 'Équipement'), g('moral', '🎲', 'Moral'), g('radio', '📡', 'Communication')] },
  festival: { name: 'Grand festival', icon: '🎪', intro: "L'équipe du festival répartit son budget avant l'ouverture des portes.", groups: [g('scene', '🎤', 'Scène'), g('securite', '🛡️', 'Sécurité'), g('restauration', '🍔', 'Restauration'), g('ecologie', '♻️', 'Écologie'), g('deco', '✨', 'Décors'), g('artistes', '⭐', "Têtes d'affiche")] },
  colonie: { name: 'Colonie spatiale', icon: '🚀', intro: 'La colonie répartit ses ressources vitales pour le prochain cycle.', groups: [g('air', '💨', 'Air'), g('eau', '💧', 'Eau'), g('cultures', '🌱', 'Cultures'), g('defense', '🛰️', 'Défense'), g('labo', '🔬', 'Recherche'), g('loisirs', '🎮', 'Loisirs')] },
};
const THEME_KEYS = Object.keys(THEMES);
/** Événements : need = minimum imposé, cap = plafond imposé (en %). */
const EVENTS = {
  ville: [
    { t: 'Épidémie de grippe : la Santé doit recevoir au moins 20 %.', need: { sante: 20 } },
    { t: 'Grève des bus : les Transports doivent recevoir au moins 20 %.', need: { transports: 20 } },
    { t: "La région plafonne la Culture à 15 %.", cap: { culture: 15 } },
    { t: 'Rentrée record : les Écoles doivent recevoir au moins 25 %.', need: { ecoles: 25 } },
    { t: 'Canicule : les Espaces verts doivent recevoir au moins 15 %.', need: { nature: 15 } },
    { t: 'Le préfet impose au moins 15 % pour la Sécurité.', need: { securite: 15 } },
    { t: 'La cour des comptes plafonne la Sécurité à 15 %.', cap: { securite: 15 } },
    { t: 'Festival des 1000 ans : la Culture doit recevoir au moins 15 %.', need: { culture: 15 } },
  ],
  expedition: [
    { t: 'Tempête de neige : les Vivres doivent recevoir au moins 25 %.', need: { vivres: 25 } },
    { t: "Un équipier est blessé : les Médicaments doivent recevoir au moins 20 %.", need: { medicaments: 20 } },
    { t: 'Panne du groupe électrogène : l\'Énergie doit recevoir au moins 20 %.', need: { energie: 20 } },
    { t: "Le sponsor plafonne l'Équipement à 15 %.", cap: { equipement: 15 } },
    { t: 'Le moral baisse : il faut au moins 15 % pour le Moral.', need: { moral: 15 } },
    { t: 'Le satellite est en panne : la Communication ne peut pas dépasser 10 %.', cap: { radio: 10 } },
    { t: 'Zone de crevasses : l\'Équipement doit recevoir au moins 20 %.', need: { equipement: 20 } },
    { t: "Appel de détresse à envoyer : la Communication doit recevoir au moins 15 %.", need: { radio: 15 } },
  ],
  festival: [
    { t: "Une star annule : les Têtes d'affiche sont plafonnées à 20 %.", cap: { artistes: 20 } },
    { t: 'Orage annoncé : la Sécurité doit recevoir au moins 20 %.', need: { securite: 20 } },
    { t: 'Label « festival vert » : l\'Écologie doit recevoir au moins 15 %.', need: { ecologie: 15 } },
    { t: 'Ruée sur les stands : la Restauration doit recevoir au moins 20 %.', need: { restauration: 20 } },
    { t: 'La mairie plafonne les Décors à 15 %.', cap: { deco: 15 } },
    { t: 'Nouvelle scène géante : la Scène doit recevoir au moins 25 %.', need: { scene: 25 } },
    { t: 'Le sponsor exige des Têtes d\'affiche à au moins 20 %.', need: { artistes: 20 } },
    { t: 'Inspection des normes : la Sécurité ne peut pas dépasser 20 %.', cap: { securite: 20 } },
  ],
  colonie: [
    { t: "Fuite dans le sas : l'Air doit recevoir au moins 20 %.", need: { air: 20 } },
    { t: 'Comète de glace en approche : l\'Eau doit recevoir au moins 20 %.', need: { eau: 20 } },
    { t: 'Mauvaise récolte : les Cultures doivent recevoir au moins 25 %.', need: { cultures: 25 } },
    { t: 'Signal inconnu : la Défense doit recevoir au moins 15 %.', need: { defense: 15 } },
    { t: 'Traité de paix galactique : la Défense est plafonnée à 10 %.', cap: { defense: 10 } },
    { t: 'La Terre finance la Recherche : au moins 15 % pour la Recherche.', need: { labo: 15 } },
    { t: 'Moral en berne : les Loisirs doivent recevoir au moins 15 %.', need: { loisirs: 15 } },
    { t: "Pénurie d'énergie : les Loisirs sont plafonnés à 10 %.", cap: { loisirs: 10 } },
  ],
};
const FLAT_EVENTS = [];
for (const th of THEME_KEYS) EVENTS[th].forEach((e, i) => FLAT_EVENTS.push({ th, i, e }));

const ROUNDS = { courte: 3, normale: 4, longue: 6 };
const STEP = 5, TOTAL = 100, MAX_ATTEMPTS = 3;
const INTRO_MS = 9000, PROPOSE_MS = [80000, 40000, 30000], VOTE_MS = 25000, RESULT_MS = 11000;

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function draw(pool, seenArr, n, rng) {
  const s = new Set(seenArr);
  let fresh = pool.filter(i => !s.has(i));
  if (fresh.length < n) { for (const i of pool) { const at = seenArr.indexOf(i); if (at >= 0) seenArr.splice(at, 1); } fresh = pool.slice(); }
  const out = shuffle(fresh, rng).slice(0, n);
  out.forEach(i => seenArr.push(i));
  if (seenArr.length > 200) seenArr.splice(0, seenArr.length - 200);
  return out;
}
const connectedIds = st => st.players.filter(p => st.connected[p.id] !== false).map(p => p.id);
const keyIdx = (th, k) => THEMES[th].groups.findIndex(x => x.k === k);

/** Limites par groupe imposées par l'événement : {min[], max[]} */
function bounds(th, ev) {
  const n = THEMES[th].groups.length;
  const min = new Array(n).fill(0), max = new Array(n).fill(TOTAL);
  for (const k of Object.keys(ev.need || {})) min[keyIdx(th, k)] = ev.need[k];
  for (const k of Object.keys(ev.cap || {})) max[keyIdx(th, k)] = ev.cap[k];
  return { min, max };
}
function validAlloc(alloc, b, exact) {
  if (!Array.isArray(alloc) || alloc.length !== b.min.length) return false;
  let sum = 0;
  for (let i = 0; i < alloc.length; i++) {
    const x = alloc[i];
    if (!Number.isInteger(x) || x % STEP !== 0 || x < b.min[i] || x > b.max[i]) return false;
    sum += x;
  }
  return exact ? sum === TOTAL : sum <= TOTAL;
}
function defaultAlloc(n, b, rng) {
  const a = new Array(n).fill(15);
  shuffle(a.map((x, i) => i), rng).slice(0, 2).forEach(i => { a[i] += 5; });
  a[Math.floor(rng() * n)] += 0;
  let sum = a.reduce((s, x) => s + x, 0);
  // respecte plafonds puis minimums, en redistribuant par pas de 5
  for (let guard = 0; guard < 400; guard++) {
    let moved = false;
    for (let i = 0; i < n; i++) if (a[i] > b.max[i]) { a[i] -= STEP; sum -= STEP; moved = true; }
    for (let i = 0; i < n; i++) if (a[i] < b.min[i]) { a[i] += STEP; sum += STEP; moved = true; }
    while (sum > TOTAL) { const j = a.map((x, i) => (x - STEP >= b.min[i] ? i : -1)).filter(i => i >= 0).sort((p, q) => a[q] - a[p])[0]; a[j] -= STEP; sum -= STEP; moved = true; }
    while (sum < TOTAL) { const j = a.map((x, i) => (x + STEP <= b.max[i] ? i : -1)).filter(i => i >= 0).sort((p, q) => a[p] - a[q])[0]; a[j] += STEP; sum += STEP; moved = true; }
    if (!moved) break;
  }
  return a;
}

function makeGoals(st, th, b) {
  const n = THEMES[th].groups.length;
  const np = st.players.length;
  const bases = np <= 4 ? [35, 40] : np <= 6 ? [30, 35] : [25, 30];
  const order = shuffle(THEMES[th].groups.map((x, i) => i), st._rng);
  const goals = {};
  const primaries = st.players.map((p, i) => order[i % n]);
  const prim = {};
  st.players.forEach((p, i) => { prim[p.id] = primaries[i]; });
  for (const p of st.players) {
    const g1 = prim[p.id];
    let t1 = bases[Math.floor(st._rng() * bases.length)];
    t1 = Math.min(t1, b.max[g1]);
    const others = shuffle(order.filter(x => x !== g1), st._rng);
    const g2 = others[0];
    let t2 = Math.min(15, b.max[g2]);
    const vetoPool = others.slice(1).filter(x => primaries.includes(x));
    const g3 = (vetoPool.length ? vetoPool : others.slice(1))[0];
    const list = [{ g: g1, op: '>=', v: t1, pts: 60 }];
    if (t2 >= 10) list.push({ g: g2, op: '>=', v: t2, pts: 30 });
    if (g3 !== undefined && b.min[g3] <= 10) list.push({ g: g3, op: '<=', v: 10, pts: 20 });
    goals[p.id] = list;
  }
  return goals;
}
const evalGoals = (goals, alloc) => goals.reduce((s, x) => s + ((x.op === '>=' ? alloc[x.g] >= x.v : alloc[x.g] <= x.v) ? x.pts : 0), 0);
const maxPts = goals => goals.reduce((s, x) => s + x.pts, 0);

function startRound(st, now) {
  st.round += 1;
  const th = st.themePlan[st.round];
  const ei = draw(FLAT_EVENTS.map((x, i) => i).filter(i => FLAT_EVENTS[i].th === th), st.seen.events, 1, st._rng)[0];
  const ev = FLAT_EVENTS[ei].e;
  const b = bounds(th, ev);
  st.cur = {
    th, ev, b, attempt: 0, props: [], votes: {}, ready: {}, draft: {}, qn: 0,
    def: defaultAlloc(THEMES[th].groups.length, b, st._rng),
    goals: null, adopted: null, noticeNoMajority: false,
  };
  st.cur.goals = makeGoals(st, th, b);
  for (const p of st.players) st.cur.draft[p.id] = st.cur.def.slice();
  st.phase = 'intro';
  st.dur = INTRO_MS;
  st.endsAt = now + INTRO_MS;
}

function startPropose(st, now) {
  const c = st.cur;
  st.phase = 'propose';
  c.votes = {};
  c.ready = {};
  st.dur = PROPOSE_MS[Math.min(c.attempt, PROPOSE_MS.length - 1)];
  st.endsAt = now + st.dur;
}

function startVote(st, now) {
  const c = st.cur;
  if (!c.props.length) c.props.push({ id: 'q' + (c.qn++), by: null, alloc: c.def.slice() });
  st.phase = 'vote';
  c.votes = {};
  c.props = shuffle(c.props, st._rng);
  st.dur = VOTE_MS;
  st.endsAt = now + VOTE_MS;
}

function resolveVote(st, now) {
  const c = st.cur;
  const on = connectedIds(st);
  const need = Math.floor(on.length / 2) + 1;
  const counts = {};
  for (const q of c.props) counts[q.id] = 0;
  counts.x = 0;
  for (const pid of on) if (c.votes[pid] !== undefined) counts[c.votes[pid]] = (counts[c.votes[pid]] || 0) + 1;
  c.lastCounts = counts;
  const winner = c.props.filter(q => counts[q.id] >= need).sort((a, b2) => counts[b2.id] - counts[a.id])[0];
  if (winner) {
    c.adopted = { alloc: winner.alloc.slice(), by: winner.by, votes: counts[winner.id], need, unanimous: counts[winner.id] === on.length && on.length > 1, noDeal: false };
    return endRound(st, now);
  }
  c.attempt += 1;
  if (c.attempt >= MAX_ATTEMPTS) {
    c.adopted = { alloc: c.def.slice(), by: null, votes: 0, need, unanimous: false, noDeal: true };
    return endRound(st, now);
  }
  c.noticeNoMajority = true;
  st.failedVotes += 1;
  startPropose(st, now);
}

function endRound(st, now) {
  const c = st.cur;
  const a = c.adopted;
  c.gains = {};
  c.moods = {};
  for (const p of st.players) {
    const goals = c.goals[p.id];
    let pts = evalGoals(goals, a.alloc);
    if (a.noDeal) pts = Math.round(pts / 2);
    else if (a.unanimous) pts += 20;
    c.gains[p.id] = pts;
    st.score[p.id] = (st.score[p.id] || 0) + pts;
    const r = pts / (maxPts(goals) + (a.unanimous ? 20 : 0));
    c.moods[p.id] = r >= 0.8 ? '😄' : r >= 0.5 ? '🙂' : r >= 0.25 ? '😐' : '😠';
  }
  if (a.noDeal) st.noDeals += 1;
  if (a.unanimous) st.unanimous += 1;
  st.history.push({ th: c.th, ev: c.ev.t, alloc: a.alloc.slice(), noDeal: a.noDeal, by: a.by, goals: Object.fromEntries(st.players.map(p => [p.id, c.goals[p.id].map(x => Object.assign({}, x))])), gains: Object.assign({}, c.gains) });
  st.phase = 'result';
  st.dur = RESULT_MS;
  st.endsAt = now + RESULT_MS;
}

function maybeAdvance(st, now) {
  const on = connectedIds(st);
  if (!on.length) return;
  const c = st.cur;
  if (st.phase === 'propose' && on.every(id => c.ready[id]) ) startVote(st, now);
  else if (st.phase === 'vote' && on.every(id => c.votes[id] !== undefined)) resolveVote(st, now);
}

function ranking(st) {
  const arr = st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, team: null }));
  arr.sort((a, b2) => b2.score - a.score);
  let rank = 0, prev = null;
  arr.forEach((x, i) => { if (x.score !== prev) { rank = i + 1; prev = x.score; } x.rank = rank; });
  return arr;
}
const goalText = (th, x) => `${THEMES[th].groups[x.g].icon} ${THEMES[th].groups[x.g].label} ${x.op === '>=' ? '≥' : '≤'} ${x.v} %`;

module.exports = {
  id: 'negociation',
  min: 3,
  max: 10,
  modes: ['solo'],
  needsTeams: 0,
  defaultConfig: { theme: 'mix', duree: 'normale' },
  content: { THEMES, EVENTS },
  evalGoals,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    return {
      theme: cfg.theme === 'mix' || THEMES[cfg.theme] ? cfg.theme : 'mix',
      duree: ROUNDS[cfg.duree] ? cfg.duree : 'normale',
      _seen: { events: (Array.isArray(sn.events) ? sn.events : []).filter(i => Number.isInteger(i) && i >= 0 && i < FLAT_EVENTS.length) },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config || {}), { mode: 'solo' });
    const seen = config && config._seen && typeof config._seen === 'object' ? config._seen : cfg._seen;
    if (!Array.isArray(seen.events)) seen.events = [];
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    const R = ROUNDS[cfg.duree];
    let themePlan = [];
    if (cfg.theme === 'mix') while (themePlan.length < R) themePlan = themePlan.concat(shuffle(THEME_KEYS, rng));
    else themePlan = new Array(R).fill(cfg.theme);
    themePlan = themePlan.slice(0, R);
    const st = {
      cfg, seen, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      score: Object.fromEntries(list.map(p => [p.id, 0])),
      themePlan, rounds: R, round: -1, cur: null, history: [], phase: 'intro', over: false,
      failedVotes: 0, noDeals: 0, unanimous: 0, _rng: rng,
    };
    startRound(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action !== 'object') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    const c = st.cur;
    const a = action.a;
    if (a === 'adj' || a === 'send' || a === 'adopt' || a === 'ready') {
      if (st.phase !== 'propose') return { error: "Ce n'est pas le moment de proposer." };
      if (a === 'adj') {
        const gi = Number(action.g), d = Number(action.d);
        const n = c.b.min.length;
        if (!Number.isInteger(gi) || gi < 0 || gi >= n || (d !== STEP && d !== -STEP)) return { error: 'Réglage invalide.' };
        const dr = c.draft[pid];
        const next = dr[gi] + d;
        if (next < c.b.min[gi]) return { error: `Minimum imposé : ${c.b.min[gi]} %.` };
        if (next > c.b.max[gi]) return { error: `Plafond imposé : ${c.b.max[gi]} %.` };
        if (next < 0) return { error: 'Déjà à 0 %.' };
        if (d > 0 && dr.reduce((s, x) => s + x, 0) >= TOTAL) return { error: 'Rien à répartir : retire d\'abord ailleurs.' };
        dr[gi] = next;
        c.ready[pid] = false;
        return undefined;
      }
      if (a === 'adopt') {
        const q = c.props.find(x => x.id === String(action.p));
        if (!q) return { error: 'Proposition inconnue.' };
        c.draft[pid] = q.alloc.slice();
        return undefined;
      }
      if (a === 'send') {
        const dr = c.draft[pid];
        if (!validAlloc(dr, c.b, true)) return { error: 'Le total doit faire exactement 100 %.' };
        const old = c.props.findIndex(x => x.by === pid);
        const q = { id: 'q' + (c.qn++), by: pid, alloc: dr.slice() };
        if (old >= 0) c.props[old] = q; else c.props.push(q);
        return undefined;
      }
      c.ready[pid] = !c.ready[pid];
      maybeAdvance(st, now);
      return undefined;
    }
    if (a === 'vote') {
      if (st.phase !== 'vote') return { error: "Ce n'est pas le moment de voter." };
      const id = String(action.p == null ? '' : action.p);
      if (id !== 'x' && !c.props.some(q => q.id === id)) return { error: 'Proposition inconnue.' };
      c.votes[pid] = id;
      maybeAdvance(st, now);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'intro') startPropose(st, now);
    else if (st.phase === 'propose') startVote(st, now);
    else if (st.phase === 'vote') resolveVote(st, now);
    else if (st.phase === 'result') {
      if (st.round + 1 >= st.rounds) { st.over = true; st.phase = 'over'; }
      else startRound(st, now);
    }
    return true;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    maybeAdvance(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const c = st.cur;
    const th = THEMES[c.th];
    const final = st.over;
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.round}-${st.phase}-${c.attempt}`,
      round: st.round + 1, rounds: st.rounds,
      theme: { k: c.th, name: th.name, icon: th.icon, intro: th.intro },
      groups: th.groups.map((x, i) => ({ k: x.k, icon: x.icon, label: x.label, min: c.b.min[i], max: c.b.max[i] })),
      event: c.ev.t,
      attempt: c.attempt + 1, maxAttempts: MAX_ATTEMPTS,
      notice: st.phase === 'propose' && c.noticeNoMajority ? 'Pas de majorité : cherchez un compromis !' : null,
      endsAt: final ? 0 : st.endsAt, dur: st.dur,
      scores: st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, on: st.connected[p.id] !== false })),
      props: (st.phase === 'propose' || st.phase === 'vote' ? c.props : []).map(q => ({ id: q.id, by: q.by, alloc: q.alloc.slice() })),
      ready: st.phase === 'propose' ? st.players.filter(p => c.ready[p.id]).map(p => p.id) : [],
      need: Math.floor(connectedIds(st).length / 2) + 1,
    };
    if (st.phase === 'vote') v.voted = st.players.filter(p => c.votes[p.id] !== undefined).map(p => p.id);
    if (st.phase === 'result' || final) {
      v.adopted = { alloc: c.adopted.alloc.slice(), by: c.adopted.by, votes: c.adopted.votes, need: c.adopted.need, unanimous: c.adopted.unanimous, noDeal: c.adopted.noDeal };
      v.moods = Object.assign({}, c.moods);
      v.counts = c.lastCounts ? Object.assign({}, c.lastCounts) : null;
    }
    if (pid != null && st.byId[pid]) {
      const goals = c.goals[pid];
      v.me = {
        id: pid,
        goals: goals.map(x => ({ g: x.g, op: x.op, v: x.v, pts: x.pts, text: goalText(c.th, x) })),
        max: maxPts(goals),
        draft: c.draft[pid].slice(),
        pool: TOTAL - c.draft[pid].reduce((s, x) => s + x, 0),
        ready: !!c.ready[pid],
        vote: c.votes[pid] !== undefined ? c.votes[pid] : null,
      };
      if (st.phase === 'propose' || st.phase === 'vote') v.me.fit = Object.fromEntries(c.props.map(q => [q.id, evalGoals(goals, q.alloc)]));
      v.me.fit = v.me.fit || {};
      v.me.defFit = evalGoals(goals, c.def);
      if (st.phase === 'result' || final) v.me.gain = c.gains[pid];
    }
    if (final) {
      v.reveal = st.history.map((h, i) => ({
        round: i + 1, theme: THEMES[h.th].name, icon: THEMES[h.th].icon, event: h.ev, noDeal: h.noDeal, by: h.by, alloc: h.alloc.slice(),
        labels: THEMES[h.th].groups.map(x => x.icon + ' ' + x.label),
        players: st.players.map(p => ({ id: p.id, gain: h.gains[p.id], goals: h.goals[p.id].map(x => ({ text: goalText(h.th, x), pts: x.pts, ok: (x.op === '>=' ? h.alloc[x.g] >= x.v : h.alloc[x.g] <= x.v) })) })),
      }));
      const rk = ranking(st);
      const winners = rk.filter(x => x.rank === 1).map(x => st.byId[x.id].name);
      v.result = {
        win: null,
        title: winners.length > 1 ? 'Égalité autour de la table !' : `${winners[0]} est le meilleur négociateur !`,
        subtitle: `${st.rounds} manches, ${st.noDeals} sans accord, ${st.unanimous} à l'unanimité.`,
        ranking: rk,
        stats: [
          { label: 'Manches', value: st.rounds },
          { label: 'Accords unanimes', value: st.unanimous },
          { label: 'Votes sans majorité', value: st.failedVotes },
          { label: 'Manches sans accord', value: st.noDeals },
        ],
      };
    }
    return v;
  },
};

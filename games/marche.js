'use strict';
/**
 * LE MARCHÉ — négociation, échanges 1-pour-1 et objectifs secrets.
 * Chaque joueur a un inventaire privé et 3 objectifs secrets. Pendant N rondes (événement de marché à chaque ronde),
 * on négocie à l'oral et on propose des échanges depuis le téléphone ; un échange n'a lieu que si les DEUX joueurs
 * valident. Score final = unités détenues + points d'objectifs + bonus.
 * Actions : offer{to,give,get} | accept{o} | refuse{o} | cancel{o} | ready
 */

const THEMES = {
  bazar: { id: 'bazar', name: 'Le Grand Bazar', icon: '🕌', res: [['Épices', '🌶️'], ['Soie', '🧵'], ['Thé', '🍵'], ['Or', '🪙'], ['Parfum', '🧴']] },
  ile: { id: 'ile', name: 'L\'Île aux Trésors', icon: '🏝️', res: [['Rhum', '🥃'], ['Bois', '🪵'], ['Perles', '🦪'], ['Cartes', '🗺️'], ['Poudre', '💣']] },
  espace: { id: 'espace', name: 'Station Orbitale', icon: '🛰️', res: [['Eau', '💧'], ['Oxygène', '🫧'], ['Métal', '🔩'], ['Énergie', '⚡'], ['Cristaux', '💎']] },
  village: { id: 'village', name: 'La Foire du Village', icon: '🎪', res: [['Blé', '🌾'], ['Lait', '🥛'], ['Miel', '🍯'], ['Bois', '🪵'], ['Laine', '🧶']] },
};
const TKEYS = Object.keys(THEMES);
const RES = ['r0', 'r1', 'r2', 'r3', 'r4'];

const EVENT_KINDS = [
  { k: 'allGain', title: 'Récolte miraculeuse', txt: 'Chacun reçoit 1 × {r}.' },
  { k: 'allLose', title: 'Mauvaise passe', txt: 'Chacun perd 1 × {r} (s\'il en a).' },
  { k: 'poor', title: 'Coup de pouce', txt: 'Les joueurs les moins fournis reçoivent 2 × {r}.' },
  { k: 'rich', title: 'Impôt sur la fortune', txt: 'Le plus gros détenteur de {r} en perd 2.' },
  { k: 'hot', title: '{r} à l\'honneur', txt: 'Chaque unité de {r} vaudra DOUBLE au score final !' },
  { k: 'lottery', title: 'Tirage au sort', txt: 'Un joueur tiré au hasard reçoit 3 × {r}.' },
  { k: 'embargo', title: 'Embargo', txt: 'Plus aucun échange de {r} pendant cette ronde.' },
  { k: 'rot', title: 'Péremption', txt: 'Ceux qui ont 3 {r} ou plus en perdent 1.' },
  { k: 'rush', title: 'Heure de pointe', txt: 'Chaque échange impliquant {r} rapporte +1 point aux deux joueurs.' },
];
const EVENTS = []; EVENT_KINDS.forEach(e => RES.forEach(r => EVENTS.push({ k: e.k, title: e.title, txt: e.txt, r })));

const OBJ = []; // catalogue de modèles d'objectifs
RES.forEach(r => { [3, 4, 5, 6].forEach(n => OBJ.push({ k: 'hold', r, n, pts: 4 + n * 2 - 2 })); OBJ.push({ k: 'purge', r, pts: 6 }); OBJ.push({ k: 'most', r, pts: 12 }); OBJ.push({ k: 'duo', r, r2: RES[(RES.indexOf(r) + 1) % 5], pts: 8 }); });
OBJ.push({ k: 'set', pts: 10 });
[3, 4, 5].forEach(n => OBJ.push({ k: 'trades', n, pts: 2 + n })); [2, 3, 4].forEach(n => OBJ.push({ k: 'partners', n, pts: 2 + n * 2 }));
[1, 2].forEach(n => { OBJ.push({ k: 'giver', n, pts: 2 + n * 3 }); OBJ.push({ k: 'receiver', n, pts: 1 + n * 3 }); });
OBJ.forEach((o, i) => { o.id = 'o' + i; });

const LENGTH = { court: { rounds: 5, secs: 55 }, normal: { rounds: 7, secs: 75 }, long: { rounds: 9, secs: 95 } };

/* ----- mémoire anti-répétition ----- */
const MEM = {};
function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function order(n, key, rng, seen, use) {
  const mem = seen && typeof seen === 'object' ? seen : MEM;
  let used = new Set(Array.isArray(mem[key]) ? mem[key] : []);
  let fresh = []; for (let i = 0; i < n; i++) if (!used.has(i)) fresh.push(i);
  if (fresh.length < use) { used = new Set(); fresh = [...Array(n).keys()]; mem[key] = []; }
  const rest = [...Array(n).keys()].filter(i => used.has(i));
  const out = shuffle(fresh, rng).concat(shuffle(rest, rng));
  mem[key] = (mem[key] || []).concat(out.slice(0, use));
  return out;
}

const rn = (st, r) => { const x = st.theme.res[RES.indexOf(r)]; return x[1] + ' ' + x[0]; };
const total = inv => RES.reduce((a, r) => a + inv[r], 0);
const online = (st, id) => st.connected[id] !== false;

function objText(st, o) {
  const N = r => rn(st, r);
  switch (o.k) {
    case 'hold': return `Détenir au moins ${o.n} × ${N(o.r)}`;
    case 'purge': return `Ne plus avoir aucun ${N(o.r)}`;
    case 'most': return `Avoir le plus de ${N(o.r)} (seul en tête)`;
    case 'duo': return `Avoir au moins 2 × ${N(o.r)} ET 2 × ${N(o.r2)}`;
    case 'set': return 'Avoir au moins 1 unité de chaque ressource';
    case 'big': return `Finir avec au moins ${o.n} unités au total`;
    case 'trades': return `Conclure au moins ${o.n} échanges`;
    case 'partners': return `Faire affaire avec ${o.n} joueurs différents`;
    case 'giver': return `Offrir ${o.n} cadeau${o.n > 1 ? 'x' : ''} (échange sans contrepartie)`;
    default: return `Recevoir ${o.n} cadeau${o.n > 1 ? 'x' : ''}`;
  }
}
function objDone(st, pid, o) {
  const inv = st.inv[pid], s = st.stats[pid];
  switch (o.k) {
    case 'hold': return inv[o.r] >= o.n;
    case 'purge': return inv[o.r] === 0;
    case 'most': return st.players.every(p => p.id === pid || st.inv[p.id][o.r] < inv[o.r]) && inv[o.r] > 0;
    case 'duo': return inv[o.r] >= 2 && inv[o.r2] >= 2;
    case 'set': return RES.every(r => inv[r] >= 1);
    case 'big': return total(inv) >= o.n;
    case 'trades': return s.trades >= o.n;
    case 'partners': return s.partners.length >= Math.min(o.n, st.players.length - 1);
    case 'giver': return s.gave >= o.n;
    default: return s.got >= o.n;
  }
}
function dealObjectives(st, pid, deck) {
  const out = [], kinds = new Set();
  let guard = 0;
  while (out.length < 3 && guard++ < 400) {
    const o = OBJ[deck.order[deck.pos++ % deck.order.length]];
    if (kinds.has(o.k) || out.some(x => x.id === o.id)) continue;
    if (objDone(st, pid, o)) continue;
    if (o.k === 'partners' && o.n > st.players.length - 1) continue;
    kinds.add(o.k); out.push(o);
  }
  return out;
}

function startRound(st, now) {
  st.round++;
  st.phase = 'market';
  st.dur = st.cfg.secs * 1000; st.endsAt = now + st.dur;
  st.offers = []; st.ready = {}; st.embargo = null; st.rush = null;
  const e = EVENTS[st.evOrder[(st.round - 1) % st.evOrder.length]];
  const ev = { k: e.k, title: e.title, txt: e.txt, r: e.r, who: null };
  const pl = st.players.map(p => p.id);
  const lose = (id, r, n) => { st.inv[id][r] = Math.max(0, st.inv[id][r] - n); };
  if (e.k === 'allGain') pl.forEach(id => { st.inv[id][e.r] += 1; });
  else if (e.k === 'allLose') pl.forEach(id => lose(id, e.r, 1));
  else if (e.k === 'poor') { const m = Math.min(...pl.map(id => total(st.inv[id]))); pl.filter(id => total(st.inv[id]) === m).forEach(id => { st.inv[id][e.r] += 2; }); }
  else if (e.k === 'rich') { const m = Math.max(...pl.map(id => st.inv[id][e.r])); if (m > 0) pl.filter(id => st.inv[id][e.r] === m).forEach(id => lose(id, e.r, 2)); }
  else if (e.k === 'hot') st.hot[e.r] = true;
  else if (e.k === 'lottery') { const c = pl.filter(id => online(st, id)); const w = (c.length ? c : pl)[Math.floor(st.rng() * (c.length || pl.length))]; st.inv[w][e.r] += 3; ev.who = w; }
  else if (e.k === 'embargo') st.embargo = e.r;
  else if (e.k === 'rot') pl.forEach(id => { if (st.inv[id][e.r] >= 3) lose(id, e.r, 1); });
  else if (e.k === 'rush') st.rush = e.r;
  st.event = ev;
}
function endRound(st, now) {
  st.offers = [];
  if (st.round >= st.cfg.rounds) { st.over = true; st.phase = 'over'; computeFinal(st); return; }
  startRound(st, now);
}
function computeFinal(st) {
  st.final = st.players.map(p => {
    const inv = st.inv[p.id];
    const units = RES.reduce((a, r) => a + inv[r] * (st.hot[r] ? 2 : 1), 0);
    const objs = st.obj[p.id].map(o => ({ text: objText(st, o), pts: o.pts, ok: objDone(st, p.id, o) }));
    const objPts = objs.reduce((a, o) => a + (o.ok ? o.pts : 0), 0);
    return { id: p.id, units, objs, objPts, bonus: st.bonus[p.id], inv: Object.assign({}, inv), score: units + objPts + st.bonus[p.id] };
  });
}

function execTrade(st, o, buyer, now) {
  const a = o.from, b = buyer;
  st.inv[a][o.give] -= 1; st.inv[b][o.give] += 1;
  if (o.get) { st.inv[b][o.get] -= 1; st.inv[a][o.get] += 1; }
  for (const [x, y] of [[a, b], [b, a]]) {
    const s = st.stats[x]; s.trades++; if (!s.partners.includes(y)) s.partners.push(y);
  }
  if (!o.get) { st.stats[a].gave++; st.stats[b].got++; }
  if (st.rush && (o.give === st.rush || o.get === st.rush)) { st.bonus[a]++; st.bonus[b]++; }
  st.tradesTotal++; st.feed.push({ a, b, gift: !o.get, n: st.tradesTotal }); if (st.feed.length > 6) st.feed.shift();
}

module.exports = {
  id: 'marche', min: 3, max: 10, modes: ['solo'], needsTeams: 0,
  defaultConfig: { theme: 'mix', length: 'normal' },
  THEMES, OBJ, EVENTS,
  sanitizeConfig(cfg) {
    cfg = cfg || {};
    return { theme: cfg.theme === 'mix' || THEMES[cfg.theme] ? cfg.theme : 'mix', length: LENGTH[cfg.length] ? cfg.length : 'normal' };
  },
  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign(this.sanitizeConfig(config), { mode: 'solo' });
    Object.assign(cfg, LENGTH[cfg.length]);
    const seen = config && config._seen;
    const tid = cfg.theme === 'mix' ? TKEYS[Math.floor(rng() * TKEYS.length)] : cfg.theme;
    const theme = THEMES[tid];
    const ids = players.map(p => p.id);
    const inv = {};
    // inventaire de départ : 10 unités tirées au sort, réparties de façon inégale
    for (const id of ids) {
      inv[id] = { r0: 0, r1: 0, r2: 0, r3: 0, r4: 0 };
      const w = RES.map(() => 0.3 + rng() * rng() * 2);
      const sw = w.reduce((a, b) => a + b, 0);
      for (let u = 0; u < 10; u++) { let x = rng() * sw, i = 0; while (i < 4 && x > w[i]) { x -= w[i]; i++; } inv[id][RES[i]]++; }
    }
    const st = {
      cfg, theme, rng, players: players.map(p => ({ id: p.id, name: p.name })),
      connected: Object.fromEntries(ids.map(i => [i, true])), byId: Object.fromEntries(ids.map(i => [i, true])),
      inv, obj: {}, bonus: Object.fromEntries(ids.map(i => [i, 0])),
      stats: Object.fromEntries(ids.map(i => [i, { trades: 0, partners: [], gave: 0, got: 0 }])),
      offers: [], oseq: 0, feed: [], tradesTotal: 0, hot: {}, ready: {}, round: 0, over: false, phase: 'brief', embargo: null, rush: null, event: null,
      evOrder: order(EVENTS.length, 'ev', rng, seen, cfg.rounds),
    };
    const deck = { order: order(OBJ.length, 'obj', rng, seen, Math.min(OBJ.length, ids.length * 3 + 6)), pos: 0 };
    for (const id of ids) st.obj[id] = dealObjectives(st, id, deck);
    st.dur = 25000; st.endsAt = now + st.dur;
    return st;
  },
  act(st, pid, a, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!a || typeof a.a !== 'string') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    if (a.a === 'ready') {
      st.ready[pid] = !st.ready[pid];
      if (st.players.filter(p => online(st, p.id)).every(p => st.ready[p.id])) { if (st.phase === 'brief') startRound(st, now); else endRound(st, now); }
      return undefined;
    }
    if (st.phase !== 'market') return { error: 'Le marché n\'est pas encore ouvert.' };
    if (a.a === 'offer') {
      const give = String(a.give), get = a.get == null || a.get === '' ? '' : String(a.get), to = String(a.to);
      if (!RES.includes(give) || (get && !RES.includes(get))) return { error: 'Ressource inconnue.' };
      if (to !== '*' && (!st.byId[to] || to === pid)) return { error: 'Destinataire invalide.' };
      if (get === give) return { error: 'Échange de la même ressource : inutile !' };
      if (st.inv[pid][give] < 1) return { error: 'Tu n\'as plus de cette ressource.' };
      if (st.embargo && (give === st.embargo || get === st.embargo)) return { error: 'Cette ressource est sous embargo cette ronde.' };
      st.offers = st.offers.filter(o => !(o.from === pid && o.to === to && o.give === give && o.get === get));
      if (st.offers.filter(o => o.from === pid).length >= 5) return { error: 'Trop d\'offres ouvertes : annule-en une.' };
      st.offers.push({ id: 'f' + (++st.oseq), from: pid, to, give, get });
      return undefined;
    }
    const o = st.offers.find(x => x.id === String(a.o));
    if (!o) return { error: 'Cette offre n\'existe plus.' };
    if (a.a === 'cancel') { if (o.from !== pid) return { error: 'Ce n\'est pas ton offre.' }; st.offers = st.offers.filter(x => x !== o); return undefined; }
    if (a.a === 'refuse') { if (o.to !== pid) return { error: 'Cette offre ne t\'est pas adressée.' }; st.offers = st.offers.filter(x => x !== o); return undefined; }
    if (a.a === 'accept') {
      if (o.from === pid) return { error: 'C\'est ta propre offre.' };
      if (o.to !== '*' && o.to !== pid) return { error: 'Cette offre ne t\'est pas adressée.' };
      if (st.embargo && (o.give === st.embargo || o.get === st.embargo)) return { error: 'Ressource sous embargo.' };
      if (st.inv[o.from][o.give] < 1) { st.offers = st.offers.filter(x => x !== o); return { error: 'L\'offrant n\'a plus cette ressource.' }; }
      if (o.get && st.inv[pid][o.get] < 1) return { error: 'Tu n\'as pas la ressource demandée.' };
      st.offers = st.offers.filter(x => x !== o);
      execTrade(st, o, pid, now);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },
  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'brief') startRound(st, now); else endRound(st, now);
    return true;
  },
  presence(st, pid, c, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!c;
    if (!st.over && st.players.some(p => online(st, p.id)) && st.players.filter(p => online(st, p.id)).every(p => st.ready[p.id])) { if (st.phase === 'brief') startRound(st, now); else endRound(st, now); }
  },
  isOver(st) { return !!st.over; },
  view(st, pid, now) {
    const th = st.theme;
    const v = {
      phase: st.phase, over: st.over, key: `${st.round}-${st.phase}`,
      round: st.round, rounds: st.cfg.rounds,
      theme: { id: th.id, name: th.name, icon: th.icon, res: th.res.map((r, i) => ({ id: RES[i], name: r[0], icon: r[1] })) },
      event: st.event, hot: Object.keys(st.hot), embargo: st.embargo, rush: st.rush,
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      board: st.offers.filter(o => o.to === '*').map(o => ({ id: o.id, from: o.from, give: o.give, get: o.get })),
      openOffers: st.offers.length, tradesTotal: st.tradesTotal, feed: st.feed.slice(),
      players: st.players.map(p => ({ id: p.id, trades: st.stats[p.id].trades, ready: !!st.ready[p.id], online: online(st, p.id) })),
    };
    if (pid != null && st.byId[pid]) {
      v.me = {
        inv: Object.assign({}, st.inv[pid]),
        objs: st.obj[pid].map(o => ({ text: objText(st, o), pts: o.pts, ok: objDone(st, pid, o) })),
        incoming: st.offers.filter(o => o.to === pid).map(o => ({ id: o.id, from: o.from, give: o.give, get: o.get, can: !o.get || st.inv[pid][o.get] > 0 })),
        mine: st.offers.filter(o => o.from === pid).map(o => ({ id: o.id, to: o.to, give: o.give, get: o.get })),
        ready: !!st.ready[pid], bonus: st.bonus[pid], trades: st.stats[pid].trades,
      };
    }
    if (st.over) {
      const nm = id => (st.players.find(p => p.id === id) || {}).name;
      const rk = st.final.map(f => ({ id: f.id, score: f.score, team: null })).sort((a, b) => b.score - a.score);
      rk.forEach((r, i) => { r.rank = i && r.score === rk[i - 1].score ? rk[i - 1].rank : i + 1; });
      v.reveal = st.final;
      const best = st.final.slice().sort((a, b) => b.objPts - a.objPts)[0];
      const traders = st.players.slice().sort((a, b) => st.stats[b.id].trades - st.stats[a.id].trades)[0];
      v.result = {
        win: null, title: `${nm(rk[0].id)} remporte le marché !`,
        subtitle: `${rk[0].score} points : unités, objectifs secrets et bonus.`, ranking: rk,
        stats: [
          { label: 'Échanges conclus', value: st.tradesTotal },
          { label: 'Meilleurs objectifs', value: `${nm(best.id)} (${best.objPts} pts)` },
          { label: 'Plus actif', value: `${nm(traders.id)} (${st.stats[traders.id].trades})` },
          { label: 'Ressources doublées', value: Object.keys(st.hot).length ? Object.keys(st.hot).map(r => th.res[RES.indexOf(r)][0]).join(', ') : 'aucune' },
        ],
      };
    }
    return v;
  },
};

'use strict';
/**
 * L'IMPOSTEUR — jeu de déduction orale (mode secret).
 *
 * Chaque manche : tout le monde reçoit en secret le même mot, sauf 1 ou 2 imposteurs qui reçoivent un mot
 * PROCHE (variante « proche ») ou aucun mot (variante « blanc »). Chacun donne un indice à voix haute à son
 * tour, on discute, puis on vote. Un imposteur démasqué peut tenter de deviner le mot des autres.
 *
 * Phases : reveal -> clues -> debate -> vote -> (guess) -> round -> ... -> over
 * Actions : seen | done | ready | vote{p} | guess{i}
 * Égalité au vote : personne n'est éliminé (les imposteurs s'en sortent).
 */

// ---------------------------------------------------------------------------------------------------
// CONTENU — paires « mot des innocents | mot de l'imposteur » (donnée à part, par thèmes)
// ---------------------------------------------------------------------------------------------------
const THEMES = {
  food: {
    name: 'Cuisine', icon: '🍽️', pairs: [
      'Croissant|Pain au chocolat', 'Pizza|Tarte flambée', 'Fraise|Framboise', 'Crêpe|Gaufre', 'Café|Thé',
      'Camembert|Brie', 'Sushi|Maki', 'Baguette|Ficelle', 'Mayonnaise|Moutarde', 'Chocolat|Caramel',
      'Pomme|Poire', 'Spaghetti|Tagliatelle', 'Burger|Hot-dog', 'Glace|Sorbet', 'Miel|Confiture',
      'Raclette|Fondue', 'Citron|Orange', 'Soupe|Velouté', 'Cookie|Brownie', 'Ketchup|Sauce tomate',
      'Omelette|Quiche', 'Banane|Mangue',
    ],
  },
  animals: {
    name: 'Animaux', icon: '🐾', pairs: [
      'Chat|Tigre', 'Chien|Loup', 'Cheval|Âne', 'Dauphin|Requin', 'Lapin|Lièvre', 'Grenouille|Crapaud',
      'Abeille|Guêpe', 'Aigle|Faucon', 'Crocodile|Alligator', 'Girafe|Zèbre', 'Mouton|Chèvre',
      'Pingouin|Manchot', 'Papillon|Libellule', 'Escargot|Limace', 'Singe|Gorille', 'Hibou|Chouette',
      'Souris|Hamster', 'Canard|Oie', 'Baleine|Orque', 'Poule|Dinde', 'Fourmi|Termite', 'Lion|Panthère',
    ],
  },
  places: {
    name: 'Lieux', icon: '📍', pairs: [
      'Plage|Piscine', 'Cinéma|Théâtre', 'Boulangerie|Pâtisserie', 'Aéroport|Gare', 'Musée|Bibliothèque',
      'Château|Palais', 'Montagne|Colline', 'Hôpital|Clinique', 'Désert|Savane', 'Camping|Hôtel',
      'Forêt|Jungle', 'Zoo|Aquarium', 'Stade|Gymnase', 'Marché|Supermarché', 'École|Université',
      'Fête foraine|Cirque', 'Lac|Étang', 'Île|Presqu\'île', 'Cave|Grenier', 'Restaurant|Cantine',
      'Banque|Bureau de poste', 'Ferme|Jardin',
    ],
  },
  objects: {
    name: 'Objets', icon: '🧰', pairs: [
      'Stylo|Crayon', 'Table|Bureau', 'Canapé|Fauteuil', 'Montre|Réveil', 'Lunettes|Jumelles',
      'Parapluie|Imperméable', 'Valise|Sac à dos', 'Couteau|Fourchette', 'Brosse à dents|Dentifrice',
      'Miroir|Fenêtre', 'Lampe|Bougie', 'Télévision|Ordinateur', 'Casque|Écouteurs', 'Clé|Cadenas',
      'Oreiller|Couette', 'Balai|Aspirateur', 'Tasse|Verre', 'Livre|Magazine', 'Marteau|Tournevis',
      'Vélo|Trottinette', 'Sac à main|Portefeuille', 'Savon|Shampoing',
    ],
  },
  fun: {
    name: 'Culture & loisirs', icon: '🎭', pairs: [
      'Guitare|Violon', 'Football|Rugby', 'Tennis|Badminton', 'Ski|Snowboard', 'Netflix|YouTube',
      'Pirate|Viking', 'Magicien|Sorcier', 'Dragon|Dinosaure', 'Superman|Batman', 'Karaoké|Discothèque',
      'Échecs|Dames', 'Piano|Accordéon', 'Natation|Plongée', 'Noël|Nouvel An', 'Halloween|Carnaval',
      'Mariage|Anniversaire', 'Vampire|Fantôme', 'Cowboy|Indien', 'Roi|Empereur', 'Poker|Belote',
      'Yoga|Pilates', 'Roman|Bande dessinée',
    ],
  },
  jobs: {
    name: 'Métiers', icon: '👷', pairs: [
      'Médecin|Infirmier', 'Pompier|Policier', 'Boulanger|Pâtissier', 'Pilote|Contrôleur aérien',
      'Professeur|Instituteur', 'Avocat|Juge', 'Cuisinier|Serveur', 'Plombier|Électricien',
      'Coiffeur|Barbier', 'Facteur|Livreur', 'Chanteur|Acteur', 'Astronaute|Aviateur', 'Maçon|Architecte',
      'Photographe|Peintre', 'Jardinier|Fleuriste', 'Journaliste|Écrivain', 'Vétérinaire|Dentiste',
      'Boucher|Poissonnier', 'Magicien|Clown', 'Détective|Espion', 'Danseur|Gymnaste',
    ],
  },
};
const THEME_IDS = Object.keys(THEMES);

const REVEAL_MS = 15000;
const VOTE_MS = 30000;
const GUESS_MS = 15000;
const ROUND_MS = 14000;

// ---------------------------------------------------------------------------------------------------
const LENGTHS = { short: { rounds: 2, clueSec: 10, debateSec: 45 }, normal: { rounds: 3, clueSec: 15, debateSec: 60 }, long: { rounds: 5, clueSec: 20, debateSec: 90 } };
const DEFAULTS = { theme: 'mix', length: 'normal', impostors: 'auto', variant: 'close', clueLaps: 1, rounds: 3, clueSec: 15, debateSec: 60 };

function pickNum(v, list, def) { const n = Number(v); return list.includes(n) ? n : def; }

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function impCountFor(n, pref) {
  const max = n >= 6 ? 2 : 1;
  if (pref === 1 || pref === 2) return Math.min(pref, max);
  return n >= 8 ? 2 : 1;
}

const connectedIds = st => st.ids.filter(id => st.connected[id] !== false);
const isImp = (st, id) => st.roles[id] === 'imp';

function startRound(st, now) {
  const rng = st._rng;
  st.round += 1;
  // thème
  const themeId = st.cfg.theme === 'mix' ? THEME_IDS[Math.floor(rng() * THEME_IDS.length)] : st.cfg.theme;
  const bank = THEMES[themeId].pairs;
  let idx = -1;
  for (let k = 0; k < 40; k++) {
    const i = Math.floor(rng() * bank.length);
    if (!st.used.has(themeId + i)) { idx = i; break; }
  }
  if (idx < 0) idx = Math.floor(rng() * bank.length);
  st.used.add(themeId + idx);
  if (st.seenOut && !st.seenOut.includes(themeId + idx)) st.seenOut.push(themeId + idx);
  let [a, b] = bank[idx].split('|');
  if (rng() < 0.5) [a, b] = [b, a];
  // imposteurs : ceux qui l'ont le moins été
  const k = impCountFor(st.ids.length, st.cfg.impostors);
  const sorted = shuffle(st.ids, rng).sort((x, y) => st.impTimes[x] - st.impTimes[y]);
  const imps = sorted.slice(0, k);
  st.roles = {};
  for (const id of st.ids) st.roles[id] = imps.includes(id) ? 'imp' : 'civ';
  for (const id of imps) st.impTimes[id] += 1;
  // choix pour la tentative de l'imposteur démasqué : mot vrai, mot proche (si présent), + leurres du thème
  const others = bank.map(p => p.split('|')[Math.floor(rng() * 2)]).filter(w => w !== a && w !== b);
  const pool = shuffle(Array.from(new Set(others)), rng);
  const choices = [a];
  if (st.cfg.variant === 'close') choices.push(b);
  while (choices.length < 4 && pool.length) choices.push(pool.pop());
  st.word = { theme: themeId, civ: a, imp: st.cfg.variant === 'blank' ? null : b, pairWord: b };
  st.choices = shuffle(choices, rng);
  st.order = shuffle(st.ids, rng);
  st.turn = 0; st.seen = {}; st.ready = {}; st.votes = {}; st.guess = null; st.last = null;
  st.phase = 'reveal'; st.dur = REVEAL_MS; st.endsAt = now + REVEAL_MS;
}

function startClues(st, now) {
  st.phase = 'clues'; st.turn = 0;
  st.dur = st.cfg.clueSec * 1000; st.endsAt = now + st.dur;
}
function nextTurn(st, now) {
  st.turn += 1;
  if (st.turn >= st.order.length * st.cfg.clueLaps) return startDebate(st, now);
  st.dur = st.cfg.clueSec * 1000; st.endsAt = now + st.dur;
}
function startDebate(st, now) {
  st.phase = 'debate'; st.ready = {};
  st.dur = st.cfg.debateSec * 1000; st.endsAt = now + st.dur;
}
function startVote(st, now) {
  st.phase = 'vote'; st.votes = {};
  st.dur = VOTE_MS; st.endsAt = now + VOTE_MS;
}

function resolveVote(st, now) {
  const counts = {};
  for (const v of Object.values(st.votes)) counts[v] = (counts[v] || 0) + 1;
  let max = 0;
  for (const c of Object.values(counts)) if (c > max) max = c;
  const top = Object.keys(counts).filter(id => counts[id] === max);
  st.tally = counts;
  st.tie = max > 0 && top.length > 1;
  st.eliminated = max > 0 && top.length === 1 ? top[0] : null;
  if (st.eliminated && isImp(st, st.eliminated)) {
    st.phase = 'guess'; st.guess = { by: st.eliminated, picked: null, ok: null };
    st.dur = GUESS_MS; st.endsAt = now + GUESS_MS;
  } else finishRound(st, now);
}

function finishRound(st, now) {
  const deltas = {};
  for (const id of st.ids) deltas[id] = 0;
  const imps = st.ids.filter(id => isImp(st, id));
  const caught = !!st.eliminated && isImp(st, st.eliminated);
  for (const id of st.ids) {
    if (isImp(st, id)) continue;
    if (st.votes[id] && isImp(st, st.votes[id])) deltas[id] += 100;
    if (caught) deltas[id] += 50;
  }
  for (const id of imps) {
    if (id !== st.eliminated) deltas[id] += 200;
  }
  if (st.guess && st.guess.ok) deltas[st.guess.by] += 150;
  for (const id of st.ids) st.scores[id] += deltas[id];
  st.last = {
    civ: st.word.civ, imp: st.word.imp, imps, votes: Object.assign({}, st.votes), eliminated: st.eliminated,
    tie: st.tie, caught, deltas,
    guess: st.guess ? { by: st.guess.by, word: st.guess.picked == null ? null : st.choices[st.guess.picked], ok: !!st.guess.ok } : null,
  };
  st.stats.caught += caught ? 1 : 0;
  st.stats.escaped += caught ? 0 : 1;
  st.phase = 'round'; st.ready = {};
  st.dur = ROUND_MS; st.endsAt = now + ROUND_MS;
}

function advanceRound(st, now) {
  if (st.round >= st.cfg.rounds) { st.phase = 'over'; st.over = true; st.endsAt = 0; return; }
  startRound(st, now);
}

function stepOnce(st, now) {
  if (st.over) return false;
  const conn = connectedIds(st);
  switch (st.phase) {
    case 'reveal':
      if (now >= st.endsAt || (conn.length && conn.every(id => st.seen[id]))) { startClues(st, now); return true; }
      return false;
    case 'clues': {
      const sp = st.order[st.turn % st.order.length];
      if (now >= st.endsAt || st.connected[sp] === false) { nextTurn(st, now); return true; }
      return false;
    }
    case 'debate':
      if (now >= st.endsAt || (conn.length && conn.every(id => st.ready[id]))) { startVote(st, now); return true; }
      return false;
    case 'vote':
      if (now >= st.endsAt || (conn.length && conn.every(id => st.votes[id]))) { resolveVote(st, now); return true; }
      return false;
    case 'guess':
      if (now >= st.endsAt || st.guess.picked != null || st.connected[st.guess.by] === false) { finishRound(st, now); return true; }
      return false;
    case 'round':
      if (now >= st.endsAt || (conn.length && conn.every(id => st.ready[id]))) { advanceRound(st, now); return true; }
      return false;
  }
  return false;
}
function step(st, now) {
  let changed = false;
  for (let g = 0; g < 12; g++) { if (!stepOnce(st, now)) break; changed = true; }
  return changed;
}

function ranking(st) {
  const list = st.ids.map(id => ({ id, score: st.scores[id], team: null })).sort((a, b) => b.score - a.score);
  let rank = 0, prev = null;
  list.forEach((e, i) => { if (e.score !== prev) { rank = i + 1; prev = e.score; } e.rank = rank; });
  return list;
}

module.exports = {
  id: 'imposteur',
  min: 4,
  max: 10,
  modes: ['secret'],
  needsTeams: 0,
  defaultConfig: Object.assign({}, DEFAULTS),
  THEMES,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const imp = cfg.impostors === 'auto' ? 'auto' : pickNum(cfg.impostors, [1, 2], 'auto');
    const length = LENGTHS[cfg.length] ? cfg.length : 'normal';
    return Object.assign({
      theme: cfg.theme === 'mix' || THEMES[cfg.theme] ? cfg.theme : 'mix',
      length,
      impostors: imp,
      variant: cfg.variant === 'blank' ? 'blank' : 'close',
      clueLaps: pickNum(cfg.clueLaps, [1, 2], 1),
    }, LENGTHS[length]);
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, DEFAULTS, this.sanitizeConfig(config || {}), { mode: 'secret' });
    const list = players.map(p => ({ id: p.id, name: p.name }));
    const st = {
      cfg, players: list, ids: list.map(p => p.id),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      scores: Object.fromEntries(list.map(p => [p.id, 0])),
      impTimes: Object.fromEntries(list.map(p => [p.id, 0])),
      used: new Set(Array.isArray(config && config._seen) ? config._seen : []), seenOut: Array.isArray(config && config._seen) ? config._seen : null, round: 0, over: false, tally: {}, tie: false, eliminated: null,
      stats: { caught: 0, escaped: 0 },
      _rng: rng,
    };
    startRound(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.connected.hasOwnProperty(pid)) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    let err;
    switch (action.a) {
      case 'seen':
        if (st.phase !== 'reveal') err = 'Trop tard.'; else st.seen[pid] = true;
        break;
      case 'done':
        if (st.phase !== 'clues') err = 'Ce n\'est pas le moment.';
        else if (st.order[st.turn % st.order.length] !== pid) err = 'Ce n\'est pas ton tour.';
        else nextTurn(st, now);
        break;
      case 'ready':
        if (st.phase !== 'debate' && st.phase !== 'round') err = 'Ce n\'est pas le moment.';
        else st.ready[pid] = !st.ready[pid] || st.phase === 'round';
        break;
      case 'vote': {
        const t = String(action.p == null ? '' : action.p);
        if (st.phase !== 'vote') err = 'Le vote n\'est pas ouvert.';
        else if (!st.connected.hasOwnProperty(t)) err = 'Joueur inconnu.';
        else if (t === pid) err = 'Tu ne peux pas voter pour toi-même.';
        else st.votes[pid] = t;
        break;
      }
      case 'guess': {
        const i = Number(action.i);
        if (st.phase !== 'guess') err = 'Ce n\'est pas le moment.';
        else if (st.guess.by !== pid) err = 'Seul l\'imposteur démasqué peut deviner.';
        else if (!Number.isInteger(i) || i < 0 || i >= st.choices.length) err = 'Choix invalide.';
        else { st.guess.picked = i; st.guess.ok = st.choices[i] === st.word.civ; }
        break;
      }
      default: err = 'Action inconnue.';
    }
    if (err) return { error: err };
    step(st, now);
    return undefined;
  },

  tick(st, now) { return step(st, now); },

  presence(st, pid, connected, now) {
    if (!st.connected.hasOwnProperty(pid)) return;
    st.connected[pid] = !!connected;
    step(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const me = pid != null && st.connected.hasOwnProperty(pid) ? pid : null;
    const th = THEMES[st.word.theme];
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.round}-${st.phase}-${st.phase === 'clues' ? st.turn : 0}`,
      round: st.round, rounds: st.cfg.rounds, variant: st.cfg.variant,
      theme: { id: st.word.theme, name: th.name, icon: th.icon },
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      scores: st.ids.map(id => ({ id, score: st.scores[id] })),
      nImp: st.ids.filter(id => isImp(st, id)).length,
      offline: st.ids.filter(id => st.connected[id] === false),
    };
    if (st.phase === 'reveal') v.seen = st.ids.filter(id => st.seen[id]);
    if (st.phase === 'clues' || st.phase === 'debate') {
      v.order = st.order.slice();
      v.laps = st.cfg.clueLaps;
    }
    if (st.phase === 'clues') { v.turn = st.turn; v.speaker = st.order[st.turn % st.order.length]; v.lap = Math.floor(st.turn / st.order.length) + 1; }
    if (st.phase === 'debate' || st.phase === 'round') v.ready = st.ids.filter(id => st.ready[id]);
    if (st.phase === 'vote') v.voted = st.ids.filter(id => st.votes[id]);
    if (st.phase === 'guess') v.guessBy = st.guess.by;
    if (st.phase === 'round' || st.over) v.last = st.last;
    // La variante est publique ; le nombre d'imposteurs aussi (règle du jeu) — jamais leur identité avant la révélation.
    if (me) {
      const imp = isImp(st, me);
      if (st.phase !== 'round' && !st.over) {
        v.word = imp ? (st.cfg.variant === 'blank' ? null : st.word.imp) : st.word.civ;
        if (imp && st.cfg.variant === 'blank') v.blank = true;
      }
      if (st.phase === 'vote') v.myVote = st.votes[me] || null;
      if (st.phase === 'debate' || st.phase === 'round') v.myReady = !!st.ready[me];
      if (st.phase === 'reveal') v.mySeen = !!st.seen[me];
      if (st.phase === 'guess' && st.guess.by === me) v.choices = st.choices.slice();
      v.me = me;
    }
    if (st.over) {
      const rk = ranking(st);
      const w = rk[0];
      const names = Object.fromEntries(st.players.map(p => [p.id, p.name]));
      const tied = rk.filter(e => e.rank === 1);
      v.result = {
        win: null,
        title: tied.length > 1 ? 'Égalité au sommet !' : `${names[w.id]} gagne la partie`,
        subtitle: tied.length > 1 ? tied.map(e => names[e.id]).join(' & ') + ` terminent à ${w.score} pts.` : `${w.score} points après ${st.cfg.rounds} manches.`,
        ranking: rk,
        stats: [
          { label: 'Manches jouées', value: st.cfg.rounds },
          { label: 'Imposteurs démasqués', value: st.stats.caught },
          { label: 'Imposteurs en fuite', value: st.stats.escaped },
          { label: 'Meilleur score', value: w.score },
        ],
      };
    }
    return v;
  },
};

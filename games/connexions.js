'use strict';
/**
 * CONNEXIONS — trouver des liens inattendus entre des mots.
 *
 * Variantes (config.variant) :
 *   lien    « Quel lien ? »      4 mots (puis 5, puis 6 : indices progressifs) -> choisir le bon lien parmi 4.
 *   intrus  « Trouve l'intrus »  5 mots dont 4 partagent un lien -> toucher l'intrus (indices : initiale, mot éliminé).
 *   groupes « Catégories cachées » 8 mots = 2 groupes de 4 -> former les deux groupes (faux = blocage 2 s, « presque » si 3/4).
 *   vote    « Vote du groupe »   4 à 6 mots -> chacun vote pour un lien, la majorité décide pour tout le monde.
 *   mix     enchaîne les quatre variantes.
 * Actions : {a:'pick', i} (lien / intrus / vote) · {a:'tog', i} puis {a:'submit'} (groupes)
 */

const THEMES = { tout: 'Tout mélanger', vie: 'Vie quotidienne', monde: 'Monde & nature', culture: 'Culture & loisirs' };
const VARIANTS = ['mix', 'lien', 'intrus', 'groupes', 'vote'];
const CYCLE = ['lien', 'intrus', 'groupes', 'vote'];
const DUR = { lien: 36000, intrus: 30000, groupes: 75000, vote: 36000 };
const REVEAL = 7000;
const ROUNDS = { courte: 6, normale: 9, longue: 13 };

const c = (t, th, w) => ({ t, th, w: w.split(',').map(x => x.trim()) });
/** Banque de catégories : titre, thème, 8 mots (jamais de mot en double entre catégories). */
const CATS = [
  // --- vie quotidienne ---
  c('Fromages', 'vie', 'Camembert,Roquefort,Comté,Brie,Cantal,Munster,Reblochon,Morbier'),
  c('Pâtes', 'vie', 'Spaghetti,Penne,Tagliatelle,Fusilli,Farfalle,Rigatoni,Lasagne,Coquillette'),
  c('Épices', 'vie', 'Cumin,Paprika,Safran,Curcuma,Cannelle,Muscade,Cardamome,Piment'),
  c('Légumes verts', 'vie', 'Courgette,Brocoli,Épinard,Haricot,Poireau,Concombre,Artichaut,Asperge'),
  c('Desserts', 'vie', 'Tiramisu,Éclair,Flan,Mousse,Tarte,Crêpe,Profiterole,Macaron'),
  c('Pièces de la maison', 'vie', 'Cuisine,Salon,Grenier,Cave,Garage,Véranda,Buanderie,Couloir'),
  c("Vêtements d'hiver", 'vie', 'Écharpe,Bonnet,Moufles,Manteau,Doudoune,Collants,Parka,Cache-oreilles'),
  c('Chaussures', 'vie', 'Sneaker,Mocassin,Sandale,Botte,Escarpin,Tong,Sabot,Pantoufle'),
  c('Métiers de la santé', 'vie', 'Infirmier,Dentiste,Pédiatre,Chirurgien,Pharmacien,Kinésithérapeute,Cardiologue,Radiologue'),
  c('Outils de bricolage', 'vie', 'Marteau,Tournevis,Perceuse,Scie,Pince,Truelle,Rabot,Niveau'),
  c('Ustensiles de cuisine', 'vie', 'Louche,Fouet,Spatule,Passoire,Économe,Rouleau,Écumoire,Mandoline'),
  c('Boissons chaudes', 'vie', 'Café,Thé,Tisane,Cappuccino,Chicorée,Maté,Chocolat,Infusion'),
  c('Jeux de société', 'vie', 'Monopoly,Cluedo,Scrabble,Risk,Uno,Puissance 4,Dominos,Mikado'),
  c('Meubles', 'vie', 'Commode,Buffet,Fauteuil,Étagère,Armoire,Tabouret,Canapé,Bureau'),
  c('Bijoux', 'vie', 'Bague,Collier,Bracelet,Broche,Pendentif,Créole,Gourmette,Diadème'),
  c('Petit-déjeuner', 'vie', 'Croissant,Tartine,Céréales,Brioche,Confiture,Yaourt,Pain au chocolat,Muesli'),
  // --- monde & nature ---
  c('Animaux de la ferme', 'monde', 'Vache,Cochon,Mouton,Poule,Chèvre,Âne,Oie,Canard'),
  c('Animaux marins', 'monde', 'Dauphin,Requin,Méduse,Hippocampe,Pieuvre,Raie,Baleine,Crabe'),
  c('Oiseaux', 'monde', 'Moineau,Hirondelle,Mésange,Pigeon,Faucon,Hibou,Merle,Rossignol'),
  c('Fleuves de France', 'monde', 'Seine,Loire,Rhône,Garonne,Dordogne,Meuse,Saône,Marne'),
  c('Capitales européennes', 'monde', 'Lisbonne,Vienne,Oslo,Dublin,Varsovie,Athènes,Prague,Budapest'),
  c("Pays d'Afrique", 'monde', 'Maroc,Sénégal,Kenya,Nigeria,Ghana,Tunisie,Éthiopie,Madagascar'),
  c('Montagnes célèbres', 'monde', 'Everest,Cervin,Kilimandjaro,Aconcagua,Mont-Blanc,Annapurna,Elbrouz,Mont Ventoux'),
  c('Planètes', 'monde', 'Mars,Vénus,Jupiter,Saturne,Neptune,Mercure,Uranus,Terre'),
  c('Arbres', 'monde', 'Chêne,Hêtre,Bouleau,Sapin,Saule,Platane,Érable,Peuplier'),
  c('Fleurs', 'monde', 'Tulipe,Rose,Pivoine,Marguerite,Muguet,Jonquille,Lilas,Coquelicot'),
  c('Insectes', 'monde', 'Fourmi,Coccinelle,Libellule,Moustique,Criquet,Scarabée,Guêpe,Papillon'),
  c('Îles', 'monde', 'Corse,Crète,Sicile,Madère,Bali,Tahiti,Majorque,Islande'),
  c('Mers et océans', 'monde', 'Atlantique,Pacifique,Baltique,Méditerranée,Caspienne,Adriatique,Arctique,Antarctique'),
  c('Phénomènes météo', 'monde', 'Brouillard,Grêle,Averse,Tempête,Verglas,Orage,Rosée,Brume'),
  c('Animaux de la savane', 'monde', 'Lion,Girafe,Zèbre,Gnou,Hyène,Guépard,Éléphant,Rhinocéros'),
  c('Pierres précieuses', 'monde', 'Rubis,Émeraude,Saphir,Opale,Topaze,Améthyste,Grenat,Turquoise'),
  // --- culture & loisirs ---
  c('Instruments de musique', 'culture', 'Violon,Flûte,Trompette,Harpe,Saxophone,Tuba,Accordéon,Hautbois'),
  c('Sports de balle', 'culture', 'Tennis,Rugby,Handball,Volley,Golf,Pétanque,Squash,Water-polo'),
  c("Sports d'hiver", 'culture', 'Ski,Biathlon,Curling,Luge,Bobsleigh,Snowboard,Patinage,Skeleton'),
  c('Dieux grecs', 'culture', 'Zeus,Apollon,Athéna,Poséidon,Hadès,Arès,Hermès,Dionysos'),
  c("Films d'animation", 'culture', 'Shrek,Coco,Ratatouille,Aladdin,Bambi,Mulan,Cars,Vaiana'),
  c('Peintres', 'culture', 'Monet,Picasso,Dalí,Renoir,Van Gogh,Matisse,Cézanne,Vermeer'),
  c('Écrivains français', 'culture', 'Hugo,Zola,Molière,Balzac,Flaubert,Camus,Proust,Sand'),
  c('Personnages de contes', 'culture', 'Cendrillon,Blanche-Neige,Raiponce,Pinocchio,Peter Pan,Chat botté,Barbe Bleue,Poucet'),
  c('Super-héros', 'culture', 'Batman,Superman,Spider-Man,Hulk,Wonder Woman,Thor,Iron Man,Flash'),
  c('Monuments de Paris', 'culture', 'Louvre,Panthéon,Sacré-Cœur,Invalides,Notre-Dame,Trocadéro,Madeleine,Concorde'),
  c('Danses', 'culture', 'Tango,Valse,Salsa,Flamenco,Samba,Charleston,Rumba,Polka'),
  c('Jeux vidéo célèbres', 'culture', 'Tetris,Zelda,Minecraft,Pacman,Fortnite,Sonic,Mario,Pokémon'),
  c('Chanteurs français', 'culture', 'Brel,Piaf,Aznavour,Gainsbourg,Johnny,Barbara,Brassens,Goldman'),
  c('Langues', 'culture', 'Espagnol,Allemand,Japonais,Italien,Russe,Portugais,Arabe,Néerlandais'),
  c('Sports nautiques', 'culture', 'Surf,Voile,Aviron,Plongée,Kayak,Natation,Planche à voile,Ski nautique'),
  c('Gens du cirque', 'culture', 'Clown,Acrobate,Jongleur,Trapéziste,Dompteur,Funambule,Magicien,Illusionniste'),
];

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pickOne = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const letters = t => t.replace(/[^\p{L}]/gu, '').length;
const pattern = t => `Commence par « ${t[0].toUpperCase()} » · ${letters(t)} lettres`;

/** File de catégories : jamais jouées d'abord (mémoire config._seen.cats), puis le reste, le tout mélangé. */
function buildQueue(st) {
  const idx = CATS.map((x, i) => i).filter(i => st.cfg.theme === 'tout' || CATS[i].th === st.cfg.theme);
  const seen = new Set(st.seen.cats);
  const fresh = shuffle(idx.filter(i => !seen.has(i)), st._rng);
  const old = shuffle(idx.filter(i => seen.has(i)), st._rng);
  st.queue = fresh.concat(old).reverse();
}
function nextCat(st) {
  if (!st.queue.length) buildQueue(st);
  const i = st.queue.pop();
  if (!st.seen.cats.includes(i)) st.seen.cats.push(i);
  if (st.seen.cats.length >= CATS.length) st.seen.cats = [];
  return CATS[i];
}
function distractors(cat, n, rng) {
  const same = shuffle(CATS.filter(x => x !== cat && x.th === cat.th), rng);
  const rest = shuffle(CATS.filter(x => x !== cat && x.th !== cat.th), rng);
  return same.concat(rest).slice(0, n);
}

function stageOf(r, now) {
  const f = (now - r.startedAt) / r.dur;
  return f < 1 / 3 ? 0 : f < 2 / 3 ? 1 : 2;
}

function newRound(st, now) {
  const rng = st._rng;
  st.round += 1;
  const variant = st.plan[st.round];
  const r = { variant, startedAt: now, dur: DUR[variant], endsAt: now + DUR[variant], stage: 0, answers: {}, gains: {}, sel: {}, got: {}, wrong: {}, lock: {}, pts: {} };
  const cat = nextCat(st);
  if (variant === 'lien' || variant === 'vote') {
    r.cat = cat;
    r.words = shuffle(cat.w, rng).slice(0, 6);
    r.options = shuffle([cat.t].concat(distractors(cat, 3, rng).map(x => x.t)), rng);
    r.answer = r.options.indexOf(cat.t);
  } else if (variant === 'intrus') {
    r.cat = cat;
    const other = distractors(cat, 1, rng)[0];
    const odd = pickOne(other.w, rng);
    const four = shuffle(cat.w, rng).slice(0, 4);
    r.words = shuffle(four.concat([odd]), rng);
    r.answer = r.words.indexOf(odd);
    r.oddCat = other.t;
    r.cross = r.words.findIndex((w, i) => i !== r.answer && (i + r.answer) % 2 === 1);
    if (r.cross < 0 || r.cross === r.answer) r.cross = r.words.findIndex((w, i) => i !== r.answer);
  } else {
    const b = nextCat(st);
    r.cats = [cat, b];
    const A = shuffle(cat.w, rng).slice(0, 4).map(w => ({ w, g: 0 }));
    const B = shuffle(b.w, rng).slice(0, 4).map(w => ({ w, g: 1 }));
    const all = shuffle(A.concat(B), rng);
    r.words = all.map(x => x.w);
    r.g = all.map(x => x.g);
  }
  st.r = r;
  st.phase = 'question';
}

const connectedIds = st => st.players.filter(p => st.connected[p.id] !== false).map(p => p.id);

function addScore(st, id, n) { st.score[id] = (st.score[id] || 0) + n; }

function resolve(st, now) {
  const r = st.r;
  const ids = st.players.map(p => p.id);
  if (r.variant === 'lien' || r.variant === 'intrus') {
    let firstId = null, firstAt = Infinity;
    for (const id of ids) {
      const a = r.answers[id];
      if (a && a.c === r.answer && a.at < firstAt) { firstAt = a.at; firstId = id; }
    }
    for (const id of ids) {
      const a = r.answers[id];
      if (a && a.c === r.answer) {
        r.gains[id] = 300 - 100 * a.stage + (id === firstId ? 50 : 0);
        st.right[id] = (st.right[id] || 0) + 1;
      } else r.gains[id] = 0;
    }
  } else if (r.variant === 'vote') {
    const counts = r.options.map(() => 0);
    for (const id of ids) { const a = r.answers[id]; if (a) counts[a.c]++; }
    const top = Math.max.apply(null, counts);
    const winners = counts.map((n, i) => (n === top && top > 0 ? i : -1)).filter(i => i >= 0);
    r.counts = counts;
    r.groupOk = winners.length === 1 && winners[0] === r.answer;
    r.groupChoice = winners.length === 1 ? winners[0] : -1;
    const team = 300 - 100 * stageOf(r, Math.min(now, r.endsAt - 1));
    for (const id of ids) {
      const a = r.answers[id];
      const good = !!a && a.c === r.answer;
      if (!a) r.gains[id] = 0;
      else r.gains[id] = (r.groupOk ? team : 0) + (good ? 50 : 0);
      if (good) st.right[id] = (st.right[id] || 0) + 1;
    }
    if (r.groupOk) st.groupWins += 1;
  } else {
    for (const id of ids) {
      r.gains[id] = r.pts[id] || 0;
      st.right[id] = (st.right[id] || 0) + Object.keys(r.got[id] || {}).length;
    }
  }
  for (const id of ids) addScore(st, id, r.gains[id] || 0);
  st.phase = 'reveal';
  r.revealEnd = now + REVEAL;
}

function maybeResolve(st, now) {
  if (st.over || st.phase !== 'question') return;
  const on = connectedIds(st);
  if (!on.length) return;
  const r = st.r;
  const done = r.variant === 'groupes'
    ? on.every(id => Object.keys(r.got[id] || {}).length >= 2)
    : on.every(id => r.answers[id]);
  if (done) resolve(st, now);
}

function ranking(st) {
  const arr = st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, team: null }));
  arr.sort((a, b) => b.score - a.score);
  let rank = 0, prev = null;
  arr.forEach((x, i) => { if (x.score !== prev) { rank = i + 1; prev = x.score; } x.rank = rank; });
  return arr;
}

function finish(st) {
  st.over = true;
  st.phase = 'over';
}

module.exports = {
  id: 'connexions',
  min: 3,
  max: 10,
  modes: ['solo'],
  needsTeams: 0,
  defaultConfig: { variant: 'mix', theme: 'tout', duree: 'normale' },
  CATS,
  THEMES,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    return {
      _seen: { cats: (Array.isArray(sn.cats) ? sn.cats : []).filter(i => Number.isInteger(i) && i >= 0 && i < CATS.length) },
      variant: VARIANTS.includes(cfg.variant) ? cfg.variant : 'mix',
      theme: Object.prototype.hasOwnProperty.call(THEMES, cfg.theme) ? cfg.theme : 'tout',
      duree: ROUNDS[cfg.duree] ? cfg.duree : 'normale',
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config || {}), { mode: 'solo' });
    const seen = config && config._seen && typeof config._seen === 'object' ? config._seen : cfg._seen;
    if (!Array.isArray(seen.cats)) seen.cats = [];
    const total = ROUNDS[cfg.duree];
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    let plan = [];
    if (cfg.variant === 'mix') while (plan.length < total) plan = plan.concat(shuffle(CYCLE, rng));
    else plan = new Array(total).fill(cfg.variant);
    plan = plan.slice(0, total);
    const st = {
      cfg, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      score: Object.fromEntries(list.map(p => [p.id, 0])),
      right: {}, groupWins: 0,
      plan, rounds: total, seen, round: -1, queue: [], phase: 'question', r: null,
      over: false, _rng: rng,
    };
    newRound(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action !== 'object') return { error: 'Action inconnue.' };
    if (st.phase !== 'question') return { error: 'Patiente : la manche est terminée.' };
    const r = st.r;
    st.connected[pid] = true;
    const a = action.a;
    if (a === 'pick') {
      if (r.variant === 'groupes') return { error: 'Ici, forme des groupes de 4 mots.' };
      const i = Number(action.i);
      const n = r.variant === 'intrus' ? r.words.length : r.options.length;
      if (!Number.isInteger(i) || i < 0 || i >= n) return { error: 'Choix invalide.' };
      const stage = stageOf(r, now);
      if (r.variant === 'intrus' && stage >= 2 && i === r.cross) return { error: 'Ce mot est déjà éliminé.' };
      if (r.variant !== 'vote' && r.answers[pid]) return { error: 'Tu as déjà répondu.' };
      r.answers[pid] = { c: i, stage, at: now };
      maybeResolve(st, now);
      return undefined;
    }
    if (a === 'tog' || a === 'submit') {
      if (r.variant !== 'groupes') return { error: 'Action inconnue.' };
      const got = r.got[pid] || (r.got[pid] = {});
      const sel = r.sel[pid] || (r.sel[pid] = []);
      if (now < (r.lock[pid] || 0)) return { error: 'Patiente une seconde…' };
      if (a === 'tog') {
        const i = Number(action.i);
        if (!Number.isInteger(i) || i < 0 || i >= r.words.length) return { error: 'Mot invalide.' };
        if (got[r.g[i]]) return { error: 'Ce mot est déjà placé.' };
        const at = sel.indexOf(i);
        if (at >= 0) sel.splice(at, 1);
        else if (sel.length < 4) sel.push(i);
        else return { error: 'Déjà 4 mots choisis : valide ou retire-en un.' };
        return undefined;
      }
      if (sel.length !== 4) return { error: 'Choisis 4 mots.' };
      const gs = sel.map(i => r.g[i]);
      const same = gs.every(g => g === gs[0]);
      if (same && !got[gs[0]]) {
        const remaining = Math.max(0, r.endsAt - now);
        const pts = Math.max(60, 200 + Math.round(100 * remaining / r.dur) - 40 * (r.wrong[pid] || 0));
        got[gs[0]] = pts;
        r.pts[pid] = (r.pts[pid] || 0) + pts;
        r.sel[pid] = [];
        maybeResolve(st, now);
        return undefined;
      }
      r.wrong[pid] = (r.wrong[pid] || 0) + 1;
      st.wrongTotal = (st.wrongTotal || 0) + 1;
      r.lock[pid] = now + 2000;
      const near = [0, 1].some(g => gs.filter(x => x === g).length === 3);
      r.sel[pid] = [];
      return { error: near ? 'Presque ! 3 mots sur 4 vont ensemble.' : 'Ces mots ne vont pas ensemble.' };
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over) return false;
    const r = st.r;
    if (st.phase === 'question') {
      if (now >= r.endsAt) { resolve(st, now); return true; }
      const s = stageOf(r, now);
      if (s !== r.stage) { r.stage = s; return true; }
      return false;
    }
    if (st.phase === 'reveal' && now >= r.revealEnd) {
      if (st.round + 1 >= st.rounds) finish(st);
      else newRound(st, now);
      return true;
    }
    return false;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    maybeResolve(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const r = st.r;
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.round}-${st.phase}`,
      variant: r.variant, round: st.round + 1, rounds: st.rounds, theme: st.cfg.theme,
      scores: st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, on: st.connected[p.id] !== false })),
      answered: st.players.filter(p => (r.variant === 'groupes' ? Object.keys(r.got[p.id] || {}).length >= 2 : !!r.answers[p.id])).map(p => p.id),
      endsAt: st.phase === 'question' ? r.endsAt : st.phase === 'reveal' ? r.revealEnd : 0,
      dur: st.phase === 'question' ? r.dur : REVEAL,
    };
    const stage = st.phase === 'question' ? r.stage : 2;
    v.stage = stage;
    if (r.variant === 'lien' || r.variant === 'vote') {
      v.words = st.phase === 'reveal' ? r.words.slice() : r.words.slice(0, 4 + stage);
      v.options = r.options.slice();
      v.hint = stage >= 2 ? pattern(r.options[r.answer]) : null;
    } else if (r.variant === 'intrus') {
      v.words = r.words.slice();
      v.hint = stage >= 1 ? pattern(r.cat.t) : null;
      v.crossed = stage >= 2 ? [r.cross] : [];
    } else {
      v.words = r.words.slice();
      v.hint = null;
      v.hints = [];
      if (stage >= 1) v.hints.push(pattern(r.cats[0].t));
      if (stage >= 2) v.hints.push(pattern(r.cats[1].t));
      v.prog = {};
      for (const p of st.players) v.prog[p.id] = Object.keys(r.got[p.id] || {}).length;
    }
    if (st.phase === 'reveal') {
      v.gains = Object.assign({}, r.gains);
      if (r.variant === 'lien') v.reveal = { answer: r.answer, title: r.options[r.answer], picks: pickMap(r) };
      else if (r.variant === 'vote') v.reveal = { answer: r.answer, title: r.options[r.answer], picks: pickMap(r), counts: r.counts, groupOk: r.groupOk, groupChoice: r.groupChoice };
      else if (r.variant === 'intrus') v.reveal = { answer: r.answer, title: r.cat.t, oddTitle: r.oddCat, picks: pickMap(r) };
      else v.reveal = { groups: r.cats.map((cc, g) => ({ title: cc.t, idx: r.words.map((w, i) => (r.g[i] === g ? i : -1)).filter(i => i >= 0) })) };
    }
    if (pid != null && st.byId[pid]) {
      const a = r.answers[pid];
      v.me = { id: pid, mine: a ? a.c : null };
      if (r.variant === 'groupes') {
        const got = r.got[pid] || {};
        v.me.sel = (r.sel[pid] || []).slice();
        v.me.found = Object.keys(got).map(g => ({
          g: Number(g), title: r.cats[Number(g)].t, pts: got[g],
          idx: r.words.map((w, i) => (r.g[i] === Number(g) ? i : -1)).filter(i => i >= 0),
        }));
        v.me.lockUntil = r.lock[pid] || 0;
        v.me.wrong = r.wrong[pid] || 0;
      }
    }
    if (st.over) {
      const rk = ranking(st);
      const best = rk[0];
      const winners = rk.filter(x => x.rank === 1).map(x => st.byId[x.id].name);
      const totalRight = Object.values(st.right).reduce((s, n) => s + n, 0);
      v.result = {
        win: null,
        title: winners.length > 1 ? 'Égalité au sommet !' : `${winners[0]} a le sens du lien !`,
        subtitle: `${best.score} points en ${st.rounds} manches.`,
        ranking: rk,
        stats: [
          { label: 'Manches', value: st.rounds },
          { label: 'Bonnes réponses', value: totalRight },
          { label: 'Votes de groupe réussis', value: st.groupWins },
          { label: 'Mauvais groupes', value: st.wrongTotal || 0 },
        ],
      };
    }
    return v;
  },
};

function pickMap(r) {
  const m = {};
  for (const id of Object.keys(r.answers)) m[id] = r.answers[id].c;
  return m;
}

'use strict';
/**
 * PROJET IMPOSSIBLE — concevoir ensemble une solution à un brief absurde, avec des contraintes privées absurdes.
 *
 * Un brief est tiré. Chaque joueur reçoit en secret 1 ou 2 contraintes (ex. « le projet doit être comestible »).
 * Puis, pour chaque rubrique (matériau, équipe, techno, lieu, financement, mascotte, plan B, nom) :
 * chacun propose un élément (carte parmi 5 ou texte libre ≤ 50 car.), puis vote anonyme ; le gagnant entre dans le projet.
 * Présentation finale : score de faisabilité + contraintes révélées (respectées ou non).
 *
 * Actions : {a:'card', i} · {a:'free', t} · {a:'vote', q:<id>}
 * Config : theme (mix|bureau|fantasy|ville) · duree (courte 4 | normale 6 | longue 8 rubriques) · contraintes (1|2)
 */

const THEMES = { mix: 'Tous les briefs', bureau: 'Bureau & business', fantasy: 'Fantasy', ville: 'Ville & société' };
const SLOT_COUNT = { courte: 4, normale: 6, longue: 8 };
const PROPOSE_MS = 35000, VOTE_MS = 20000, CHOSEN_MS = 6000, BRIEF_MS = 9000, MAX_FREE = 50, HAND = 5;

const L = s => s.split('|').map(x => x.trim());
const BRIEFS = [];
const addB = (th, s) => L(s).forEach(t => BRIEFS.push({ th, t }));
addB('bureau', "Organiser la fête de fin d'année de l'entreprise pour 800 personnes, sans salle ni budget.|Remplacer la machine à café par quelque chose de plus motivant.|Lancer un nouveau produit que personne ne comprend, mais que tout le monde veut.|Réduire de moitié les réunions, sans jamais annuler une réunion.|Inventer l'open space idéal pour 50 chats et 3 comptables.|Faire adopter le télétravail à une entreprise de plombiers.|Créer une publicité pour un produit qui n'existe pas encore.|Déménager tout le siège social en un week-end, radiateur compris.|Rédiger un règlement intérieur que personne ne pourra enfreindre ni lire.|Organiser un séminaire d'équipe en haut d'une montagne, sans montée.|Livrer toutes les commandes en moins d'une minute, même la nuit.|Concevoir un badge d'accès qui reconnaît les gens à leur façon d'éternuer.|Sauver l'entreprise de la faillite avec uniquement des trombones.|Mettre en place une cantine pour une équipe qui déteste tous les aliments.");
addB('fantasy', "Construire un château pour un dragon qui a peur du feu.|Organiser un mariage entre deux royaumes qui se détestent.|Protéger le village d'une invasion de gobelins très polis.|Créer une potion pour que le roi arrête de ronfler.|Ouvrir une auberge au sommet d'une tour hantée.|Retrouver une épée légendaire perdue dans un tas de chaussettes.|Apprivoiser une licorne allergique aux arcs-en-ciel.|Bâtir un pont entre la Terre et la Lune pour une course de chars.|Former une armée de lutins pour gagner un concours de cuisine.|Faire traverser le désert à un troupeau de nuages.|Fabriquer la carte magique d'un pays qui change toutes les heures.|Offrir un cadeau d'anniversaire à un géant qui a déjà tout.|Organiser les Jeux olympiques des sorciers, sans baguette.|Dresser un golem pour livrer le courrier avant midi.");
addB('ville', "Construire une piscine sur le toit de la mairie, ouverte à tous.|Transformer la gare en parc d'attractions sans arrêter les trains.|Créer un festival de musique pour des gens qui détestent le bruit.|Installer un ascenseur de la mairie jusqu'au sommet de la colline.|Faire disparaître les embouteillages, mais garder les klaxons.|Rénover un immeuble de 40 étages pendant que tout le monde y dort.|Imaginer le marché de Noël idéal en plein mois d'août.|Faire pousser une forêt dans le métro.|Organiser un marathon pour escargots dans la grand-rue.|Inventer un nouveau sport d'équipe qui se joue dans les ascenseurs.|Construire un zoo où les animaux visitent les humains.|Éclairer toute la ville avec des lucioles et de bonnes idées.|Bâtir un skatepark pour retraités et pigeons.|Créer une application pour retrouver les chaussettes perdues de la ville.");

const TAGS = ['comestible', 'nocturne', 'minuscule', 'geant', 'volant', 'musical', 'aquatique', 'secret', 'gratuit', 'chaud', 'ancien', 'collectif'];
const TAG_LABEL = { comestible: 'comestible', nocturne: 'nocturne', minuscule: 'minuscule', geant: 'géant', volant: 'volant', musical: 'musical', aquatique: 'aquatique', secret: 'secret', gratuit: 'gratuit', chaud: 'brûlant', ancien: 'ancien', collectif: 'collectif' };
const TAG_ICON = { comestible: '🍰', nocturne: '🌙', minuscule: '🔬', geant: '🦣', volant: '🎈', musical: '🎵', aquatique: '🌊', secret: '🕵️', gratuit: '🎁', chaud: '🔥', ancien: '🏺', collectif: '👥' };
/** Contraintes privées : 4 formulations par tag. */
const CONSTRAINT_TEXT = {
  comestible: L("Ton projet doit être mangeable, au moins en partie.|Un élément du projet doit pouvoir se manger avec de la moutarde.|Tu refuses tout projet qui ne se déguste pas.|Ton cousin gourmand exige quelque chose de comestible."),
  nocturne: L("Le projet doit fonctionner surtout la nuit.|Tu es allergique au soleil : il faut du nocturne !|Un élément doit briller dans le noir.|Ton hibou de compagnie veut que ça se passe à minuit."),
  minuscule: L("Une partie du projet doit tenir dans une poche.|Tu exiges quelque chose de minuscule, comme une fourmi.|Le projet doit pouvoir passer par le trou d'une serrure.|Ta loupe n'est pas là pour rien : il faut du tout petit."),
  geant: L("Un élément doit être visible depuis la Lune.|Tu veux du gigantesque, du colossal, de l'énorme.|Il faut au moins un truc plus grand qu'un immeuble.|Ton grand-père géant veut que ça prenne de la place."),
  volant: L("Quelque chose dans le projet doit voler.|Tu as le vertige, donc tout doit être au-dessus du sol.|Un élément doit pouvoir décoller sans prévenir.|Ton perroquet exige un projet qui passe par les airs."),
  musical: L("Le projet doit se danser, ou au moins se chanter.|Tu entends de la musique partout : il en faut dans le projet.|Un élément doit faire un bruit rythmé.|Ta fanfare personnelle doit jouer un rôle."),
  aquatique: L("Une partie du projet doit se passer dans l'eau.|Tu es une sirène dans l'âme : il faut du liquide.|Un élément doit flotter, ou couler avec panache.|Ton poisson rouge veut avoir son mot à dire."),
  secret: L("Une partie du projet doit rester absolument secrète.|Tu es un espion : rien ne doit être tout à fait public.|Un élément doit être caché ou déguisé.|Ton double personnage exige de la discrétion."),
  gratuit: L("Au moins un élément doit être gratuit.|Tu refuses de payer quoi que ce soit, même un trombone.|Le projet doit comporter un cadeau ou un don.|Ta tante radine exige de la gratuité."),
  chaud: L("Une partie du projet doit être brûlante.|Tu as toujours froid : il faut de la chaleur.|Un élément doit dégager de la vapeur ou des flammes.|Ton dragon domestique réclame du feu."),
  ancien: L("Un élément doit venir du passé, très lointain.|Tu adores les vieilleries : il faut de l'ancien.|Le projet doit contenir quelque chose d'historique.|Ta grand-mère exige un truc d'époque."),
  collectif: L("Le projet doit impliquer beaucoup de monde.|Tu détestes travailler seul : il faut du collectif.|Un élément doit se faire en foule, en chœur ou en équipe.|Ta tribu veut participer."),
};
const FLAT_CONS = [];
for (const tg of TAGS) CONSTRAINT_TEXT[tg].forEach(t => FLAT_CONS.push({ tag: tg, t }));
/** Mots-clés (début de mot) pour deviner les étiquettes d'un texte libre. */
const STEMS = {
  comestible: ['gateau', 'pizza', 'fromage', 'chocolat', 'bonbon', 'soupe', 'manger', 'pain', 'crepe', 'frite', 'sucre', 'tarte', 'miel', 'cuisin'],
  nocturne: ['nuit', 'lune', 'nocturne', 'etoile', 'hibou', 'minuit', 'noir'],
  minuscule: ['minuscule', 'petit', 'micro', 'mini', 'fourmi', 'nain'],
  geant: ['geant', 'enorme', 'gigantesque', 'immense', 'colossal', 'monstre'],
  volant: ['vol', 'volant', 'voler', 'ballon', 'avion', 'drone', 'aile', 'plane', 'fusee', 'nuage', 'oiseau'],
  musical: ['musique', 'chanson', 'chant', 'guitare', 'piano', 'fanfare', 'rythme', 'disco', 'kazoo', 'opera', 'danse'],
  aquatique: ['eau', 'mer', 'piscine', 'poisson', 'sous-marin', 'bateau', 'vague', 'ocean', 'canard', 'aqua'],
  secret: ['secret', 'cache', 'espion', 'mystere', 'invisible', 'discret', 'masque', 'code'],
  gratuit: ['gratuit', 'offert', 'cadeau', 'gratos', 'don'],
  chaud: ['chaud', 'feu', 'lave', 'sauna', 'soleil', 'brulant', 'volcan', 'fournaise'],
  ancien: ['ancien', 'antique', 'vieux', 'medieval', 'dinosaure', 'momie', 'pharaon', 'vintage', 'histoire'],
  collectif: ['tous', 'ensemble', 'foule', 'collectif', 'equipe', 'village', 'chorale', 'communaute'],
};

const k = s => s.split('|').map(x => { const [t, f, tg] = x.split('#'); return { t: t.trim(), f: Number(f), tags: tg ? tg.split(',') : [] }; });
/** 8 rubriques × 12 cartes : texte # faisabilité (1-9) # étiquettes */
const SLOTS = {
  materiau: { label: 'Le matériau principal', icon: '🧱', cards: k("Du carton, beaucoup de carton#7#gratuit|Des briques en pain d'épices#3#comestible|Du béton armé et un peu de scotch#8|Des bulles de savon renforcées#2#aquatique,minuscule|De la mousse au chocolat structurelle#2#comestible|Des nuages en conserve#1#volant|Du bois recyclé de vieux pianos#6#musical,ancien|De la glace, mais seulement l'été#3#aquatique|De l'acier forgé dans un volcan#5#chaud|Des élastiques géants#4#geant|Des ballons gonflés à l'hélium#4#volant|De la pierre taillée par des moines#7#ancien,collectif") },
  equipe: { label: "L'équipe de choc", icon: '🦸', cards: k("Cinq hamsters très motivés#3#minuscule|Une chorale de retraités sportifs#6#musical,collectif|Trois cousins et un chat expert-comptable#5|Une armée de stagiaires non payés#7#gratuit,collectif|Des ninjas à mi-temps#4#secret,nocturne|Le club de pétanque du village#6#collectif|Deux géants en pyjama#3#geant|Des pirates reconvertis en consultants#4#aquatique|Un orchestre de kazoos#3#musical|Des fantômes syndiqués#2#nocturne,ancien|Une brigade de cuisiniers sans recettes#5#comestible,chaud|Mamie, qui sait tout et ne dit rien#8#secret,ancien") },
  techno: { label: 'La technologie', icon: '⚙️', cards: k("Un logiciel écrit sur des post-it#7|Un drone-livreur de pizzas#6#volant,comestible|Une intelligence artificielle vexée#4|Des pigeons voyageurs connectés#5#volant|Un moteur à bonne humeur#2#gratuit|Un hologramme de grand-père#3#ancien|Un canon à confettis programmable#5#collectif|Une machine à vapeur miniature#5#chaud,minuscule|Un sous-marin à pédales#4#aquatique|Un panneau solaire qui marche la nuit#3#nocturne,chaud|Un code secret que seul le chat connaît#3#secret|Un robot-aspirateur géant#4#geant") },
  lieu: { label: 'Le lieu', icon: '📍', cards: k("Au sommet d'une montagne enneigée#4|Dans un sous-marin désaffecté#3#aquatique,secret|Sur le toit d'un supermarché#7|Dans un château médiéval#6#ancien|Au fond d'un jardin partagé#7#collectif,gratuit|Sur un nuage, faute de place#1#volant|Dans une cave à fromages#6#comestible,secret|Dans un volcan éteint (probablement)#3#chaud|Sous un pont, à minuit#5#nocturne|Dans une minuscule cabane#5#minuscule|Sur la scène d'un théâtre#6#musical|Dans un hangar gigantesque#7#geant") },
  budget: { label: 'Le financement', icon: '💰', cards: k("Une cagnotte de 12 euros et des bonbons#2#comestible|Un mécène mystérieux et masqué#4#secret|Une grande collecte de bouchons#5#collectif,gratuit|La vente de gâteaux à la sortie des écoles#6#comestible,collectif|Un prêt de la banque des dragons#3#chaud|Un concert de charité en pyjama#5#musical,nocturne|Un trésor de pirates retrouvé pile à temps#2#aquatique,ancien|Une subvention de la mairie, à rendre en timbres#6|Un financement participatif de voisins#7#collectif|Un cadeau d'un cousin très riche#4#gratuit|La revente de vieux objets du grenier#6#ancien|Une pluie de billets (météo incertaine)#1#volant") },
  mascotte: { label: 'La mascotte', icon: '🦆', cards: k("Un canard en costume trois-pièces#5#aquatique|Une tortue qui donne l'heure#6#ancien|Un hibou tout-terrain#5#nocturne,volant|Un éléphant en tutu#3#geant,musical|Une fourmi motivante#6#minuscule,collectif|Un gâteau parlant#2#comestible|Un phoque DJ#3#aquatique,musical|Un dragon en peluche#6#chaud|Un chat qui ne sert à rien mais très beau#8|Un fantôme timide#3#nocturne,secret|Un perroquet porte-parole#5#volant|Un yéti discret#4#secret") },
  secours: { label: 'Le plan B', icon: '🛟', cards: k("Tout recommencer en carton#7#gratuit|Appeler mamie#8#ancien|Organiser une fête pour faire oublier#6#musical,collectif|Se cacher quelques semaines#5#secret|Invoquer un dragon pour tout brûler#2#chaud|Lancer un grand pique-nique de réconciliation#7#comestible,collectif|S'enfuir en montgolfière#4#volant|Plonger et prétendre que rien ne s'est passé#3#aquatique|Attendre la nuit et réessayer#5#nocturne|Publier des excuses en rimes#6#musical|Réduire le projet à une boîte d'allumettes#5#minuscule|Proclamer que c'est un projet artistique#8") },
  nom: { label: 'Le nom du projet', icon: '🏷️', cards: k("Opération Pamplemousse#7#comestible|Projet Titanic 2#2#aquatique,geant|Les Étoiles Filantes de Bernard#5#nocturne|Mission Impossible (version cantine)#4|Le Grand Bazar Volant#3#volant|Plan Mini-Mammouth#3#minuscule,ancien|Opération Murmures#6#secret|Symphonie pour Trois Marteaux#4#musical|Projet Fournaise#3#chaud|Tous Ensemble, Presque#7#collectif|Gratuit mais pas trop#5#gratuit|Colosse & Compagnie#4#geant") },
};
const SLOT_ORDER = ['materiau', 'equipe', 'techno', 'lieu', 'budget', 'mascotte', 'secours'];
const VERDICTS = [
  [15, "Irréalisable. Les juges sont perplexes, mais conquis par l'audace."],
  [30, "Techniquement possible… un jour de grande chance et de pleine lune."],
  [45, "Risqué, mais avec un bon plan B et beaucoup de scotch, pourquoi pas ?"],
  [60, "Étonnamment faisable ! Les ingénieurs ont ri, puis ont pris des notes."],
  [80, "Solide. On pourrait presque le présenter à un vrai client."],
  [101, "Trop réaliste ! Vous avez dompté l'absurde avec brio."],
];

/* ---------- filtre texte libre ---------- */
const BAD_TOKENS = new Set(['merde', 'putain', 'pute', 'con', 'connard', 'connasse', 'conne', 'salope', 'salop', 'encule', 'bite', 'couille', 'couilles', 'nique', 'niquer', 'foutre', 'chier', 'bordel', 'fdp', 'ntm', 'pd', 'tg', 'nazi', 'viol', 'violer', 'suicide', 'pedo', 'negre', 'batard', 'ordure', 'trouduc', 'cul', 'chatte', 'sexe', 'porn', 'porno', 'cocaine']);
const BAD_STEMS = ['putain', 'salopar', 'encul', 'connar', 'merdeu', 'nazi', 'pedoph', 'bougnoul'];
const collapse = s => s.replace(/(.)\1+/g, '$1');
const BAD_COLLAPSED = new Set(Array.from(BAD_TOKENS).map(collapse));
const normalize = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function badWord(t) {
  const n = normalize(t).replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/@/g, 'a').replace(/\$/g, 's');
  for (const tok of n.split(/[^a-z]+/).filter(Boolean)) {
    if (BAD_TOKENS.has(tok) || BAD_COLLAPSED.has(collapse(tok))) return true;
    for (const s of BAD_STEMS) if (tok.startsWith(s) || collapse(tok).startsWith(collapse(s))) return true;
  }
  return false;
}
function cleanFree(raw) {
  if (typeof raw !== 'string') return { error: 'Écris une idée.' };
  let t = raw.replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f<>`{}\\|]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length > MAX_FREE) t = t.slice(0, MAX_FREE).trim();
  if (t.length < 3) return { error: 'Trop court : au moins 3 caractères.' };
  if (/https?:|www\.|\.(com|fr|net|org|io)\b|@/i.test(t)) return { error: "Pas de liens ni d'adresses, merci." };
  if (badWord(t)) return { error: 'Ce texte contient un mot refusé. Reste tout public !' };
  return { text: t.charAt(0).toUpperCase() + t.slice(1) };
}
function freeMeta(text) {
  const tokens = normalize(text).split(/[^a-z-]+/).filter(Boolean);
  const tags = TAGS.filter(tg => tokens.some(t => STEMS[tg].some(s => t === s || (s.length >= 4 && t.startsWith(s)))));
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h + text.charCodeAt(i) * (i + 1)) % 997;
  return { f: 2 + (h % 7), tags };
}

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
  if (seenArr.length > 400) seenArr.splice(0, seenArr.length - 400);
  return out;
}
const connectedIds = st => st.players.filter(p => st.connected[p.id] !== false).map(p => p.id);

function dealHands(st) {
  const key = st.slots[st.slot];
  st.hands = {};
  for (const p of st.players) st.hands[p.id] = shuffle(SLOTS[key].cards.map((c, i) => i), st._rng).slice(0, HAND);
}

function startPropose(st, now) {
  st.phase = 'propose';
  st.props = [];
  st.votes = {};
  st.chosen = null;
  dealHands(st);
  st.dur = PROPOSE_MS;
  st.endsAt = now + PROPOSE_MS;
}

function startVote(st, now) {
  const own = {};
  st.props = shuffle(st.props, st._rng);
  void own;
  if (st.props.length < 2) return choose(st, now);
  st.phase = 'vote';
  st.votes = {};
  st.dur = VOTE_MS;
  st.endsAt = now + VOTE_MS;
}

function choose(st, now) {
  const key = st.slots[st.slot];
  let counts = {};
  for (const q of st.props) counts[q.id] = 0;
  for (const pid of Object.keys(st.votes)) counts[st.votes[pid]] = (counts[st.votes[pid]] || 0) + 1;
  let win;
  if (!st.props.length) {
    const ci = Math.floor(st._rng() * SLOTS[key].cards.length);
    const c = SLOTS[key].cards[ci];
    win = { id: 'qa', by: null, text: c.t, f: c.f, tags: c.tags.slice(), kind: 'auto' };
    st.autos += 1;
  } else {
    const top = Math.max.apply(null, st.props.map(q => counts[q.id]));
    const tied = st.props.filter(q => counts[q.id] === top);
    win = tied[Math.floor(st._rng() * tied.length)];
  }
  for (const q of st.props) {
    if (!q.by) continue;
    st.score[q.by] = (st.score[q.by] || 0) + 100 * counts[q.id];
    st.votesGot[q.by] = (st.votesGot[q.by] || 0) + counts[q.id];
  }
  if (win.by) { st.score[win.by] += 150; st.wins[win.by] = (st.wins[win.by] || 0) + 1; }
  st.chosen = { slot: key, text: win.text, f: win.f, tags: win.tags.slice(), by: win.by, votes: counts[win.id] || 0, counts, props: st.props.map(q => ({ id: q.id, text: q.text, by: q.by })), winId: win.id };
  st.elements.push({ slot: key, text: win.text, f: win.f, tags: win.tags.slice(), by: win.by });
  st.phase = 'chosen';
  st.dur = CHOSEN_MS;
  st.endsAt = now + CHOSEN_MS;
}

function startPresent(st, now) {
  const els = st.elements;
  const avg = els.reduce((s, e) => s + e.f, 0) / Math.max(1, els.length);
  const all = new Set();
  els.forEach(e => e.tags.forEach(t => all.add(t)));
  const report = [];
  let met = 0, unmet = 0;
  for (const p of st.players) {
    for (const c of st.cons[p.id] || []) {
      const ok = all.has(c.tag);
      if (ok) { met++; st.score[p.id] += 200; } else unmet++;
      report.push({ id: p.id, tag: c.tag, text: c.t, ok });
    }
  }
  const feas = Math.max(1, Math.min(99, Math.round(avg * 9) + 6 * met - 5 * unmet));
  st.project = { name: (els.find(e => e.slot === 'nom') || els[els.length - 1]).text, feas, verdict: VERDICTS.find(v => feas < v[0])[1], report, avg: Math.round(avg * 10) / 10 };
  st.phase = 'present';
  st.dur = 8000 + 3200 * els.length + 2200 * Math.min(report.length, 8);
  st.dur = Math.min(st.dur, 80000);
  st.endsAt = now + st.dur;
  st.presentAt = now;
}

function maybeAdvance(st, now) {
  const on = connectedIds(st);
  if (!on.length) return;
  if (st.phase === 'propose' && on.every(id => st.props.some(q => q.by === id))) startVote(st, now);
  else if (st.phase === 'vote' && on.every(id => st.votes[id])) choose(st, now);
}

function ranking(st) {
  const arr = st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, team: null }));
  arr.sort((a, b) => b.score - a.score);
  let rank = 0, prev = null;
  arr.forEach((x, i) => { if (x.score !== prev) { rank = i + 1; prev = x.score; } x.rank = rank; });
  return arr;
}

module.exports = {
  id: 'projet',
  min: 3,
  max: 12,
  modes: ['solo'],
  needsTeams: 0,
  defaultConfig: { theme: 'mix', duree: 'normale', contraintes: 1 },
  content: { BRIEFS, SLOTS, CONSTRAINT_TEXT, TAGS },
  cleanFree,
  freeMeta,
  THEMES,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    const ints = (a, n) => (Array.isArray(a) ? a.filter(i => Number.isInteger(i) && i >= 0 && i < n) : []);
    return {
      theme: Object.prototype.hasOwnProperty.call(THEMES, cfg.theme) ? cfg.theme : 'mix',
      duree: SLOT_COUNT[cfg.duree] ? cfg.duree : 'normale',
      contraintes: Number(cfg.contraintes) === 2 ? 2 : 1,
      _seen: { briefs: ints(sn.briefs, BRIEFS.length), cons: ints(sn.cons, FLAT_CONS.length) },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config || {}), { mode: 'solo' });
    const seen = config && config._seen && typeof config._seen === 'object' ? config._seen : cfg._seen;
    for (const kk of ['briefs', 'cons']) if (!Array.isArray(seen[kk])) seen[kk] = [];
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    const pool = [];
    BRIEFS.forEach((b, i) => { if (cfg.theme === 'mix' || b.th === cfg.theme) pool.push(i); });
    const brief = BRIEFS[draw(pool, seen.briefs, 1, rng)[0]];
    // rubriques : on tire au hasard parmi les 7 classiques, « nom » toujours en dernier
    const n = SLOT_COUNT[cfg.duree];
    const slots = shuffle(SLOT_ORDER, rng).slice(0, n - 1).concat(['nom']);
    // contraintes privées : étiquettes distinctes pour un même joueur, variées entre joueurs
    const cons = {};
    const usedTags = {};
    for (const p of list) {
      cons[p.id] = [];
      for (let c = 0; c < cfg.contraintes; c++) {
        const cand = shuffle(FLAT_CONS.map((x, i) => i), rng);
        const sset = new Set(seen.cons);
        cand.sort((a, b) => (sset.has(a) ? 1 : 0) - (sset.has(b) ? 1 : 0) || (usedTags[FLAT_CONS[a].tag] || 0) - (usedTags[FLAT_CONS[b].tag] || 0));
        const pick = cand.find(i => !cons[p.id].some(x => x.tag === FLAT_CONS[i].tag));
        cons[p.id].push(FLAT_CONS[pick]);
        usedTags[FLAT_CONS[pick].tag] = (usedTags[FLAT_CONS[pick].tag] || 0) + 1;
        if (!seen.cons.includes(pick)) seen.cons.push(pick);
      }
    }
    if (seen.cons.length > 40) seen.cons.splice(0, seen.cons.length - 40);
    const st = {
      cfg, seen, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      score: Object.fromEntries(list.map(p => [p.id, 0])),
      votesGot: {}, wins: {}, autos: 0,
      brief, slots, slot: -1, cons, elements: [], props: [], votes: {}, hands: {}, chosen: null, project: null,
      phase: 'brief', over: false, _rng: rng, qn: 0,
    };
    st.dur = BRIEF_MS;
    st.endsAt = now + BRIEF_MS;
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action !== 'object') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    const a = action.a;
    if (a === 'card' || a === 'free') {
      if (st.phase !== 'propose') return { error: "Ce n'est pas le moment de proposer." };
      let q;
      if (a === 'card') {
        const i = Number(action.i);
        const hand = st.hands[pid] || [];
        if (!Number.isInteger(i) || i < 0 || i >= hand.length) return { error: 'Carte invalide.' };
        const c = SLOTS[st.slots[st.slot]].cards[hand[i]];
        q = { text: c.t, f: c.f, tags: c.tags.slice(), kind: 'card' };
      } else {
        const c = cleanFree(action.t);
        if (c.error) return c;
        q = Object.assign({ text: c.text, kind: 'free' }, freeMeta(c.text));
      }
      const old = st.props.findIndex(x => x.by === pid);
      q.by = pid;
      q.id = 'q' + (st.qn++);
      if (old >= 0) st.props[old] = q; else st.props.push(q);
      maybeAdvance(st, now);
      return undefined;
    }
    if (a === 'vote') {
      if (st.phase !== 'vote') return { error: "Ce n'est pas le moment de voter." };
      const q = st.props.find(x => x.id === String(action.q));
      if (!q) return { error: 'Idée inconnue.' };
      if (q.by === pid) return { error: 'Tu ne peux pas voter pour ta propre idée.' };
      st.votes[pid] = q.id;
      maybeAdvance(st, now);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'brief') { st.slot = 0; startPropose(st, now); }
    else if (st.phase === 'propose') startVote(st, now);
    else if (st.phase === 'vote') choose(st, now);
    else if (st.phase === 'chosen') {
      if (st.slot + 1 >= st.slots.length) startPresent(st, now);
      else { st.slot += 1; startPropose(st, now); }
    } else if (st.phase === 'present') { st.over = true; st.phase = 'over'; }
    return true;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    maybeAdvance(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const key = st.slots[Math.max(0, st.slot)];
    const slotInfo = st.slot >= 0 && st.phase !== 'present' && !st.over ? { i: st.slot + 1, n: st.slots.length, key, label: SLOTS[key].label, icon: SLOTS[key].icon } : null;
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.phase}-${st.slot}`,
      brief: st.brief.t, theme: st.cfg.theme,
      slot: slotInfo, total: st.slots.length,
      elements: st.elements.map(e => ({ slot: e.slot, label: SLOTS[e.slot].label, icon: SLOTS[e.slot].icon, text: e.text, by: e.by })),
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      scores: st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, on: st.connected[p.id] !== false })),
      free: MAX_FREE,
    };
    if (st.phase === 'propose') v.sent = st.props.map(q => q.by);
    if (st.phase === 'vote') v.vote = { options: st.props.map(q => ({ id: q.id, text: q.text })), voted: Object.keys(st.votes).length, total: connectedIds(st).length };
    if (st.phase === 'chosen' && st.chosen) v.chosen = { text: st.chosen.text, by: st.chosen.by, votes: st.chosen.votes, winId: st.chosen.winId, props: st.chosen.props.map(q => ({ id: q.id, text: q.text, by: q.by, votes: st.chosen.counts[q.id] || 0 })) };
    if ((st.phase === 'present' || st.over) && st.project) {
      v.project = { name: st.project.name, feas: st.project.feas, verdict: st.project.verdict, avg: st.project.avg, report: st.project.report.map(r => ({ id: r.id, tag: r.tag, icon: TAG_ICON[r.tag], label: TAG_LABEL[r.tag], text: r.text, ok: r.ok })) };
      v.presentAt = st.presentAt;
    }
    if (pid != null && st.byId[pid]) {
      v.me = { id: pid, cons: (st.cons[pid] || []).map(c => ({ tag: c.tag, icon: TAG_ICON[c.tag], label: TAG_LABEL[c.tag], text: c.t })) };
      if (st.phase === 'propose') {
        const hand = st.hands[pid] || [];
        v.me.cards = hand.map(i => SLOTS[key].cards[i].t);
        const mine = st.props.find(q => q.by === pid);
        v.me.sent = mine ? mine.text : null;
      }
      if (st.phase === 'vote') {
        v.me.voted = st.votes[pid] || null;
        const mine = st.props.find(q => q.by === pid);
        v.me.own = mine ? mine.id : null;
      }
    }
    if (st.over) {
      const rk = ranking(st);
      const winners = rk.filter(x => x.rank === 1).map(x => st.byId[x.id].name);
      const met = st.project.report.filter(r => r.ok).length;
      v.result = {
        win: null,
        title: `« ${st.project.name} » — faisabilité ${st.project.feas} %`,
        subtitle: winners.length > 1 ? 'Égalité au sommet de l\'absurde !' : `${winners[0]} a le plus brillamment défendu l'indéfendable.`,
        ranking: rk,
        stats: [
          { label: 'Faisabilité', value: st.project.feas + ' %' },
          { label: 'Contraintes respectées', value: `${met}/${st.project.report.length}` },
          { label: 'Éléments retenus', value: st.elements.length },
          { label: 'Éléments tirés au sort', value: st.autos },
        ],
      };
    }
    return v;
  },
};

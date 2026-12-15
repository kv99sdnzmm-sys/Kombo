'use strict';
/**
 * LE SCÉNARIO — histoire collective à rebondissements.
 *
 * À tour de rôle, un joueur écrit la phrase suivante : il choisit parmi 4 propositions (relançables une fois)
 * ou écrit un texte libre de 60 caractères max (nettoyé + filtré côté serveur). Le jeu injecte des rebondissements
 * aléatoires. Chaque acte (4 phrases) se termine par un vote du meilleur passage ; l'histoire finale est lue sur l'écran.
 *
 * Actions : {a:'prop', i} · {a:'free', t} · {a:'reroll'} · {a:'vote', s:<id de phrase>}
 * Config : genre (mix|aventure|comedie|mystere|scifi) · duree (courte 8 | normale 12 | longue 16 phrases) · chaos (calme|normal|fou)
 */

const GENRES = { mix: 'Tous genres', aventure: 'Aventure', comedie: 'Comédie', mystere: 'Mystère', scifi: 'Science-fiction' };
const GENRE_KEYS = ['aventure', 'comedie', 'mystere', 'scifi'];
const SENTENCES = { courte: 8, normale: 12, longue: 16 };
const CHAOS = ['calme', 'normal', 'fou'];
const PER_ACT = 4;
const WRITE_MS = 40000;
const VOTE_MS = 20000;
const VOTED_MS = 7000;
const MAX_FREE = 60;

const L = s => s.split('|').map(x => x.trim());
/** Propositions de phrases : {J} sera remplacé par le prénom d'un joueur. ouv = début, mid = milieu, fin = dénouement. */
const PROPS = {
  aventure: {
    ouv: L("Au petit matin, {J} découvrit une carte déchirée sous son oreiller.|Le bateau quitta le port sans que personne ose regarder en arrière.|Tout commença quand le perroquet du capitaine prononça un nom interdit.|La porte de la vieille tour s'ouvrit toute seule, juste pour {J}.|Un message dans une bouteille promettait un trésor et un très gros ennui.|Personne ne voulait de cette mission, alors on tira à la courte paille.|Le guide annonça avec un grand sourire qu'il ne connaissait pas le chemin.|Sous la poussière du grenier, une clé dorée se mit à briller."),
    mid: L("Le pont de corde craqua, et tout le monde fit semblant de ne pas avoir peur.|{J} proposa un plan audacieux, donc forcément très mauvais.|Dans la grotte, un écho répondit une phrase que personne n'avait prononcée.|La carte indiquait un lac, mais il n'y avait qu'une flaque et un canard.|Une tribu de marmottes exigea un péage en noisettes.|Ils crurent s'être perdus ; en fait, ils tournaient en rond depuis une heure.|Un vieux sage leur donna un conseil précieux, puis s'endormit aussitôt.|La boussole se mit à pointer vers {J}, ce qui n'était pas rassurant."),
    fin: L("Le trésor était là, mais il fallait d'abord résoudre une énigme sur les crêpes.|Au sommet, la vue était si belle que plus personne ne voulut redescendre.|Le trésor se révéla être une recette de famille, et ce fut le meilleur des butins.|{J} referma le coffre, sourit, et décida que l'aventure ne faisait que commencer.|Ils rentrèrent chez eux avec des cartes, des bosses et des souvenirs pour mille ans.|La carte brûla dans le feu de camp, car le vrai trésor était l'équipe.|Le dragon gardien accepta de partager le butin contre une sieste tranquille.|Tout le monde applaudit, sauf le perroquet, qui réclamait encore des biscuits."),
  },
  comedie: {
    ouv: L("Ce lundi-là, {J} se réveilla avec un pantalon à l'envers et une grande idée.|Le chat de la voisine tenait une conférence de presse dans le salon.|Pour son anniversaire, {J} reçut un manuel d'utilisation de la vie.|Tout le monde avait oublié le gâteau, sauf le gâteau.|L'ascenseur resta coincé entre deux étages avec une fanfare.|Au bureau, la machine à café venait de démissionner.|Le facteur apporta un colis qui sentait la raclette.|On annonça au dîner que la grand-mère avait fait fortune dans le yo-yo."),
    mid: L("{J} fit un discours si long que les plantes demandèrent la parole.|Par erreur, on envoya le chien négocier avec le maire.|Le plan était parfait, jusqu'à ce que quelqu'un éternue sur la maquette.|Les voisins organisèrent une réunion d'urgence à propos d'une chaussette.|Quelqu'un confondit le mixeur avec la télécommande, et la soirée changea.|{J} jura que ce n'était pas lui, tout en portant le costume de licorne.|Un flash mob éclata dans la salle d'attente, sans raison.|Le GPS commença à donner des conseils de vie."),
    fin: L("On fêta tout ça avec un gâteau géant, enfin retrouvé.|Le maire s'excusa, le chien reçut une médaille et la chaussette un nouveau foyer.|Tout rentra dans l'ordre, ou presque, et c'était très bien comme ça.|{J} avoua tout, et tout le monde éclata de rire pendant dix minutes.|La morale ? Ne jamais confier un mixeur à quelqu'un d'enthousiaste.|La fanfare joua un dernier morceau et l'ascenseur repartit, vexé.|Le lundi suivant, tout le monde recommença exactement pareil, par tradition.|Le générique de fin se lança, avec un solo de kazoo."),
  },
  mystere: {
    ouv: L("La pluie battait les vitres quand le téléphone sonna trois fois, puis se tut.|Le manoir était fermé depuis dix ans, pourtant une lumière brillait à l'étage.|{J} trouva une lettre sans nom, écrite avec une encre encore humide.|Le détective n'avait qu'un indice : une plume de paon et un ticket de bus.|Dans la bibliothèque, un livre manquait, et tous les autres semblaient le savoir.|Le portrait de l'ancêtre avait changé d'expression pendant la nuit.|Un cri retentit dans le brouillard, suivi d'un silence très poli.|Au dîner, la chaise de {J} resta vide, et personne n'osa poser de questions."),
    mid: L("Les empreintes menaient à la cuisine, puis sautaient directement au plafond.|{J} remarqua que le jardinier ne connaissait aucune plante.|Le coffre contenait un autre coffre, qui contenait une clé minuscule.|Quelqu'un mentait, et ce n'était sans doute pas le perroquet.|Le miroir de la salle de bal montrait une pièce qui n'existait pas.|Une cloche sonna treize coups, et l'horloge fit semblant de rien.|Le témoin se souvint d'un détail essentiel, puis l'oublia aussitôt.|Dans la cave, un message gravé disait simplement : « Trop tard »."),
    fin: L("Le coupable était celui qu'on attendait le moins : le majordome, mais déguisé en autre chose.|{J} réunit tout le monde au salon et lâcha : « Je sais qui c'est. »|Le mystère était résolu, mais un nouveau secret attendait déjà derrière la porte.|Tout s'expliquait : le fantôme voulait simplement qu'on range sa bibliothèque.|L'enquête s'acheva, la lumière revint, et le manoir soupira de soulagement.|Le coupable avoua, puis demanda poliment s'il restait du gâteau.|Le dernier indice était sous leurs yeux depuis le début : la plume de paon.|Le détective rangea sa loupe, satisfait, et commanda une soupe."),
  },
  scifi: {
    ouv: L("Le vaisseau sortit de l'hyperespace avec trois heures de retard et un passager clandestin.|En l'an 3042, {J} fut chargé de réparer le soleil.|La planète Zorb accueillit les voyageurs avec un buffet interminable.|Sur la station orbitale, toutes les lumières clignotèrent en rythme.|Le robot de ménage prit conscience et demanda aussitôt une augmentation.|Un signal inconnu venait de la Lune, et il ressemblait à du jazz.|Le capitaine annonça que la gravité était en option aujourd'hui.|Le dernier arbre de la Terre fut déplacé vers Mars, avec escorte."),
    mid: L("L'ordinateur de bord proposa une blague, puis un ultimatum.|{J} fut téléporté par erreur dans la cuisine d'une civilisation inconnue.|Les aliens exigèrent qu'on leur explique le concept de week-end.|Le trou noir se mit à avaler les chaussettes, une par une.|Un clone de {J} sortit de la machine et refusa de partager.|La navette dériva vers une comète couverte de glace à la vanille.|Le message radio disait : « Ne répondez surtout pas ». Quelqu'un répondit.|Le moteur à antimatière toussa, puis déclara forfait."),
    fin: L("La Terre fut sauvée, et l'équipage eut droit à une très longue sieste.|Les aliens repartirent avec des souvenirs, des recettes et une guirlande.|Le soleil se ralluma, et {J} reçut une médaille un peu trop brillante.|Le vaisseau rentra au port, plus cabossé et plus soudé que jamais.|Le robot devint capitaine, et personne ne s'en plaignit.|Un nouveau signal arriva alors de très loin : l'aventure continuait.|Les deux civilisations signèrent un traité de paix sur une serviette.|Dans l'espace, personne ne vous entend rire, mais ils rirent quand même."),
  },
};
/** Rebondissements injectés par le jeu. */
const TWISTS = L("Soudain, toutes les lumières s'éteignent !|Un inconnu masqué entre sans frapper.|Le sol se met à trembler doucement.|Une pluie de confettis tombe du plafond, sans explication.|Un animal parlant surgit et exige un café.|Le temps ralentit pendant dix secondes.|Quelqu'un s'écrie : « Ce n'est pas ce que vous croyez ! »|Un énorme fromage roule dans la rue.|Le téléphone sonne : c'est le futur qui appelle.|Un vieux secret est révélé à voix haute.|Un deuxième personnage, identique au premier, apparaît.|Tout le monde se met à parler en rimes.|Une porte secrète s'ouvre derrière une étagère.|Il se met à neiger… à l'intérieur.|Un drone livre une pizza que personne n'a commandée.|La gravité décide de faire une pause.|Un bébé dragon éternue des étincelles.|Quelqu'un découvre un journal intime qui parle d'eux.|Une musique dramatique retentit, sans orchestre.|Le héros perd la mémoire, mais garde le sourire.|Une voix venue de nulle part dit : « Dernier avertissement. »|Un ballon géant survole la scène avec une pancarte.|L'ennemi propose une alliance inattendue.|Les objets se mettent à marcher.|Quelqu'un avoue qu'il était là depuis le début.|Une tempête de plumes éclate.|Le narrateur se trompe de personnage.|Une horloge sonne vingt-cinq coups.|Un message mystérieux s'affiche : « Fais demi-tour ».|Un nuage prend la forme d'un visage connu.|Un robot-aspirateur s'avance, solennel.|Une carte au trésor tombe du ciel, un peu froissée.|La nourriture s'envole de la table.|Un inconnu réclame une récompense pour un exploit qu'il n'a pas fait.|Le sol devient glissant comme une patinoire.|Tout le monde échange sa voix avec son voisin.|Un cirque entier débarque, à la recherche d'un clown disparu.|Une rivière de bonbons coule soudain devant eux.|Un personnage se révèle être un espion depuis le début.|Le héros reçoit un SMS : « Où es-tu ? On t'attend. »|Un vent magique emporte tous les chapeaux.|Une trappe s'ouvre sous leurs pieds.|Un géant, très minuscule, demande son chemin.|Une autre équipe arrive, pour la même mission.|Une caméra cachée dévoile son petit voyant rouge.");
/** Phrases d'ouverture (une est tirée au début de l'histoire). */
const PREMISES = {
  aventure: L("Il était une fois une équipe d'explorateurs très mal équipés, mais très motivés.|Le village de Brumevent n'avait jamais vu d'étranger, jusqu'à ce matin.|Sur une île absente de toutes les cartes, un coffre attendait depuis mille ans.|Cet été-là, la vieille carte de grand-père allait tout changer.|Au bout du monde, un phare s'alluma pour la première fois depuis cent ans.|La caravane quitta l'oasis au lever du soleil, avec un chameau très sceptique."),
  comedie: L("Dans un immeuble très ordinaire vivaient des gens très peu ordinaires.|Tout alla de travers le jour où l'on décida d'organiser une fête surprise.|Un lundi matin, l'entreprise Bouloud & Fils annonça une grande nouvelle.|Le restaurant ouvrait dans une heure et le chef avait disparu.|Au camping des Tournesols, la saison commençait très mal.|Cette année-là, le concours du plus gros gâteau divisa tout le village."),
  mystere: L("Une nuit d'orage, le manoir des Valmont reçut une visite inattendue.|Le train de nuit s'arrêta au milieu de nulle part, et un passager manquait.|La petite ville de Corbeaumont gardait un secret depuis 1952.|Le musée ferma ses portes à 18 h ; à 18 h 05, un tableau avait disparu.|Sur l'île, la tempête coupa tout contact avec le continent.|Le journal intime fut retrouvé dans la bibliothèque, ouvert à la dernière page."),
  scifi: L("Dans un futur lointain, une équipe d'astronautes reçut un étrange colis.|La colonie Aurora venait de fêter son premier siècle quand tout s'éteignit.|Le vaisseau Pamplemousse partait pour sa dernière mission.|En 2150, les robots demandèrent le droit de vote.|Un matin, la Terre reçut un message en provenance d'une étoile morte.|À bord de la station Orion, le dîner de gala allait commencer."),
};
const ACT_TITLES = ["L'accroche", 'Les complications', 'Le grand tournant', 'Le dénouement'];

// index plats pour la mémoire _seen
const FLAT_PROPS = [];
for (const g of GENRE_KEYS) for (const s of ['ouv', 'mid', 'fin']) PROPS[g][s].forEach(t => FLAT_PROPS.push({ g, s, t }));
const FLAT_PREM = [];
for (const g of GENRE_KEYS) PREMISES[g].forEach(t => FLAT_PREM.push({ g, t }));

/* ---------- filtre du texte libre ---------- */
const BAD_TOKENS = new Set(['merde', 'putain', 'pute', 'con', 'connard', 'connasse', 'conne', 'salope', 'salop', 'encule', 'bite', 'couille', 'couilles', 'nique', 'niquer', 'foutre', 'chier', 'bordel', 'fdp', 'ntm', 'pd', 'tg', 'nazi', 'viol', 'violer', 'suicide', 'pedo', 'negre', 'batard', 'ordure', 'trouduc', 'cul', 'chatte', 'sexe', 'porn', 'porno', 'cocaine', 'tuer']);
const BAD_STEMS = ['putain', 'salopar', 'encul', 'connar', 'merdeu', 'nazi', 'pedoph', 'bougnoul', 'fdp'];
const collapse = s => s.replace(/(.)\1+/g, '$1');
const BAD_COLLAPSED = new Set(Array.from(BAD_TOKENS).map(collapse));
function normalize(t) {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/@/g, 'a').replace(/\$/g, 's');
}
function badWord(t) {
  const n = normalize(t);
  const tokens = n.split(/[^a-z]+/).filter(Boolean);
  for (const tok of tokens) {
    if (BAD_TOKENS.has(tok) || BAD_COLLAPSED.has(collapse(tok))) return true;
    for (const s of BAD_STEMS) if (tok.startsWith(s) || collapse(tok).startsWith(collapse(s))) return true;
  }
  return false;
}
/** -> {text} ou {error} */
function cleanFree(raw) {
  if (typeof raw !== 'string') return { error: 'Écris une phrase.' };
  let t = raw.replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f<>`{}\\|]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length > MAX_FREE) t = t.slice(0, MAX_FREE).trim();
  if (t.length < 3) return { error: 'Trop court : écris au moins 3 caractères.' };
  if (/https?:|www\.|\.(com|fr|net|org|io)\b|@/i.test(t)) return { error: 'Pas de liens ni d\'adresses, merci.' };
  if (badWord(t)) return { error: 'Ce texte contient un mot refusé. Reste tout public !' };
  if (!/[.!?…»]$/.test(t)) t += '.';
  return { text: t.charAt(0).toUpperCase() + t.slice(1) };
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Tire n indices parmi pool : d'abord jamais vus (mémoire), sinon les plus anciens ; mémorise. */
function draw(pool, seenArr, n, rng) {
  const s = new Set(seenArr);
  let fresh = pool.filter(i => !s.has(i));
  if (fresh.length < n) { for (const i of pool) { const at = seenArr.indexOf(i); if (at >= 0) seenArr.splice(at, 1); } fresh = pool.slice(); }
  const out = shuffle(fresh, rng).slice(0, n);
  out.forEach(i => seenArr.push(i));
  if (seenArr.length > 400) seenArr.splice(0, seenArr.length - 400);
  return out;
}

const actStage = (st, act) => (act === 0 ? 'ouv' : act === st.acts - 1 ? 'fin' : 'mid');
const actTitle = (st, act) => (act === st.acts - 1 ? ACT_TITLES[3] : ACT_TITLES[Math.min(act, 2)]);
const connectedIds = st => st.players.filter(p => st.connected[p.id] !== false).map(p => p.id);

function pickProposals(st, writer) {
  const genres = st.cfg.genre === 'mix' ? GENRE_KEYS : [st.cfg.genre];
  const stage = actStage(st, st.act);
  const pool = [];
  FLAT_PROPS.forEach((p, i) => { if (p.s === stage && genres.includes(p.g)) pool.push(i); });
  const names = st.players.filter(p => p.id !== writer).map(p => p.name);
  return draw(pool, st.seen.props, 4, st._rng).map(i => {
    const nm = names.length ? names[Math.floor(st._rng() * names.length)] : 'quelqu\'un';
    return FLAT_PROPS[i].t.replace(/\{J\}/g, nm);
  });
}

function wantsTwist(st) {
  const n = st.act === 0 && st.story.filter(x => x.k === 's').length === 0 ? -1 : st.inAct;
  if (n < 0) return false;
  if (st.cfg.chaos === 'calme') return n === 0 && st.act >= 1;
  if (st.cfg.chaos === 'normal') return (n === 0 && st.act >= 1) || n === 2;
  return n >= 1 || (n === 0 && st.act >= 1);
}

function startTurn(st, now) {
  if (wantsTwist(st)) {
    const i = draw(TWISTS.map((t, k) => k), st.seen.tw, 1, st._rng)[0];
    st.story.push({ id: 't' + st.story.length, k: 'twist', text: TWISTS[i], act: st.act });
    st.twists += 1;
  }
  const on = connectedIds(st);
  let writer = null;
  for (let tries = 0; tries < st.order.length; tries++) {
    const id = st.order[st.turn % st.order.length];
    st.turn += 1;
    if (!on.length || on.includes(id)) { writer = id; break; }
  }
  if (!writer) writer = st.order[0];
  st.phase = 'write';
  st.writer = writer;
  st.props = pickProposals(st, writer);
  st.rerolled = false;
  st.dur = WRITE_MS;
  st.endsAt = now + WRITE_MS;
}

function addSentence(st, id, text, how, now) {
  const s = { id: 's' + st.story.length, k: 's', text, by: id, how, act: st.act };
  st.story.push(s);
  if (how !== 'auto') { st.score[id] = (st.score[id] || 0) + 20; st.written[id] = (st.written[id] || 0) + 1; }
  else st.autos += 1;
  if (how === 'free') st.freeCount += 1;
  st.inAct += 1;
  if (st.inAct >= PER_ACT) startVote(st, now);
  else startTurn(st, now);
}

function actSentences(st) { return st.story.filter(x => x.k === 's' && x.act === st.act && x.how !== 'auto'); }

function startVote(st, now) {
  const opts = actSentences(st);
  const voters = connectedIds(st);
  if (opts.length < 2 || voters.length < 2) return nextAct(st, now);
  st.phase = 'vote';
  st.votes = {};
  st.voteOpts = opts.map(o => o.id);
  st.dur = VOTE_MS;
  st.endsAt = now + VOTE_MS;
}

function resolveVote(st, now) {
  const counts = {};
  for (const id of st.voteOpts) counts[id] = 0;
  for (const pid of Object.keys(st.votes)) counts[st.votes[pid]] = (counts[st.votes[pid]] || 0) + 1;
  const top = Math.max.apply(null, Object.values(counts));
  const winners = top > 0 ? Object.keys(counts).filter(k => counts[k] === top) : [];
  for (const sid of Object.keys(counts)) {
    const s = st.story.find(x => x.id === sid);
    if (!s) continue;
    st.score[s.by] = (st.score[s.by] || 0) + 100 * counts[sid];
    st.votesGot[s.by] = (st.votesGot[s.by] || 0) + counts[sid];
    if (winners.includes(sid)) st.score[s.by] += 100;
    if (counts[sid] > 0 && (!st.best || counts[sid] > st.best.votes)) st.best = { id: sid, text: s.text, by: s.by, votes: counts[sid] };
  }
  st.voteResult = { counts, winners, act: st.act };
  st.phase = 'voted';
  st.dur = VOTED_MS;
  st.endsAt = now + VOTED_MS;
}

function nextAct(st, now) {
  st.act += 1;
  st.inAct = 0;
  if (st.act >= st.acts) startRead(st, now);
  else startTurn(st, now);
}

function startRead(st, now) {
  st.phase = 'read';
  st.act = st.acts - 1;
  st.dur = Math.min(80000, 9000 + 2800 * st.story.length);
  st.readStart = now;
  st.endsAt = now + st.dur;
}

function maybeResolveVote(st, now) {
  if (st.phase !== 'vote') return;
  const on = connectedIds(st);
  if (on.length && on.every(id => st.votes[id])) resolveVote(st, now);
}

function ranking(st) {
  const arr = st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, team: null }));
  arr.sort((a, b) => b.score - a.score);
  let rank = 0, prev = null;
  arr.forEach((x, i) => { if (x.score !== prev) { rank = i + 1; prev = x.score; } x.rank = rank; });
  return arr;
}

module.exports = {
  id: 'scenario',
  min: 3,
  max: 10,
  modes: ['solo'],
  needsTeams: 0,
  defaultConfig: { genre: 'mix', duree: 'normale', chaos: 'normal' },
  content: { PROPS, TWISTS, PREMISES },
  cleanFree,
  GENRES,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    const ints = (a, n) => (Array.isArray(a) ? a.filter(i => Number.isInteger(i) && i >= 0 && i < n) : []);
    return {
      genre: Object.prototype.hasOwnProperty.call(GENRES, cfg.genre) ? cfg.genre : 'mix',
      duree: SENTENCES[cfg.duree] ? cfg.duree : 'normale',
      chaos: CHAOS.includes(cfg.chaos) ? cfg.chaos : 'normal',
      _seen: { props: ints(sn.props, FLAT_PROPS.length), tw: ints(sn.tw, TWISTS.length), prem: ints(sn.prem, FLAT_PREM.length) },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config || {}), { mode: 'solo' });
    const seen = config && config._seen && typeof config._seen === 'object' ? config._seen : cfg._seen;
    for (const k of ['props', 'tw', 'prem']) if (!Array.isArray(seen[k])) seen[k] = [];
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    const total = SENTENCES[cfg.duree];
    const st = {
      cfg, seen, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      score: Object.fromEntries(list.map(p => [p.id, 0])),
      written: {}, votesGot: {}, twists: 0, autos: 0, freeCount: 0, best: null,
      acts: total / PER_ACT, act: 0, inAct: 0, turn: 0, story: [],
      order: shuffle(list.map(p => p.id), rng), phase: 'write', over: false, _rng: rng,
      votes: {}, voteOpts: [], voteResult: null,
    };
    const genres = cfg.genre === 'mix' ? GENRE_KEYS : [cfg.genre];
    const pool = [];
    FLAT_PREM.forEach((p, i) => { if (genres.includes(p.g)) pool.push(i); });
    const pi = draw(pool, seen.prem, 1, rng)[0];
    st.premise = FLAT_PREM[pi];
    st.story.push({ id: 'p0', k: 'premise', text: FLAT_PREM[pi].t, act: 0 });
    startTurn(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action !== 'object') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    const a = action.a;
    if (a === 'prop' || a === 'free' || a === 'reroll') {
      if (st.phase !== 'write') return { error: "Ce n'est pas le moment d'écrire." };
      if (st.writer !== pid) return { error: "Ce n'est pas ton tour d'écrire." };
      if (a === 'reroll') {
        if (st.rerolled) return { error: 'Tu as déjà relancé les propositions.' };
        st.rerolled = true;
        st.props = pickProposals(st, pid);
        return undefined;
      }
      if (a === 'prop') {
        const i = Number(action.i);
        if (!Number.isInteger(i) || i < 0 || i >= st.props.length) return { error: 'Proposition invalide.' };
        addSentence(st, pid, st.props[i], 'prop', now);
        return undefined;
      }
      const c = cleanFree(action.t);
      if (c.error) return c;
      addSentence(st, pid, c.text, 'free', now);
      return undefined;
    }
    if (a === 'vote') {
      if (st.phase !== 'vote') return { error: "Ce n'est pas le moment de voter." };
      const sid = String(action.s == null ? '' : action.s);
      if (!st.voteOpts.includes(sid)) return { error: 'Passage inconnu.' };
      const s = st.story.find(x => x.id === sid);
      if (s.by === pid) return { error: 'Tu ne peux pas voter pour ta propre phrase.' };
      st.votes[pid] = sid;
      maybeResolveVote(st, now);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'write') {
      const pr = st.props[Math.floor(st._rng() * st.props.length)];
      addSentence(st, st.writer, pr, 'auto', now);
    } else if (st.phase === 'vote') resolveVote(st, now);
    else if (st.phase === 'voted') nextAct(st, now);
    else if (st.phase === 'read') { st.over = true; st.phase = 'over'; }
    return true;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    if (!connected && st.phase === 'write' && st.writer === pid) st.endsAt = Math.min(st.endsAt, now + 3000);
    maybeResolveVote(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const hideBy = st.phase === 'write' || st.phase === 'vote';
    const story = st.story.map(s => {
      const o = { id: s.id, k: s.k, text: s.text, act: s.act };
      if (s.k === 's' && !(hideBy && s.act === st.act)) { o.by = s.by; o.how = s.how; }
      return o;
    });
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.phase}-${st.act}-${st.story.length}`,
      genre: st.cfg.genre, act: st.act + 1, acts: st.acts, actTitle: actTitle(st, st.act), perAct: PER_ACT, inAct: st.inAct,
      story,
      writer: st.phase === 'write' ? st.writer : null,
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      readStart: st.phase === 'read' || st.over ? st.readStart : 0,
      scores: st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0, on: st.connected[p.id] !== false })),
      free: MAX_FREE,
    };
    if (st.phase === 'vote') {
      v.vote = { ids: st.voteOpts.slice(), voted: Object.keys(st.votes).length, total: connectedIds(st).length, who: Object.keys(st.votes) };
    }
    if (st.phase === 'voted' && st.voteResult) v.voteResult = st.voteResult;
    if (pid != null && st.byId[pid]) {
      v.me = { id: pid, writer: st.phase === 'write' && st.writer === pid };
      if (v.me.writer) { v.me.props = st.props.slice(); v.me.rerolled = st.rerolled; }
      if (st.phase === 'vote') { v.me.voted = st.votes[pid] || null; v.me.own = st.voteOpts.filter(id => st.story.find(x => x.id === id).by === pid); }
    }
    if (st.over) {
      const rk = ranking(st);
      const winners = rk.filter(x => x.rank === 1).map(x => st.byId[x.id].name);
      v.result = {
        win: null,
        title: winners.length > 1 ? 'Co-auteurs de l\'histoire !' : `${winners[0]} signe le meilleur scénario !`,
        subtitle: st.best ? `Meilleur passage : « ${st.best.text} » (${st.byId[st.best.by].name}, ${st.best.votes} vote${st.best.votes > 1 ? 's' : ''})` : 'Une histoire écrite à plusieurs mains.',
        ranking: rk,
        stats: [
          { label: 'Phrases écrites', value: st.story.filter(x => x.k === 's').length },
          { label: 'Rebondissements', value: st.twists },
          { label: 'Phrases libres', value: st.freeCount },
          { label: 'Phrases auto (temps écoulé)', value: st.autos },
        ],
      };
      v.best = st.best ? { text: st.best.text, by: st.best.by, votes: st.best.votes } : null;
    }
    return v;
  },
};

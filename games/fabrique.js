'use strict';
/**
 * LA FABRIQUE — création collective, coopération 2 à 8 joueurs.
 *
 * L'équipe construit ensemble une RECETTE, une INVENTION, une AFFICHE de film ou un PLAN D'ÉVASION, élément
 * par élément. À chaque étape : chacun propose (carte de sa main privée + petit plus au choix) → l'équipe vote
 * (propositions anonymes) → l'idée gagnante rejoint la création. Des IMPRÉVUS tombent en route (temps divisé,
 * trois mots max, échange de mains, double dose…). À la fin, tout le monde note le chef-d'œuvre.
 * Secrets : mains et propositions ne sont visibles que dans les vues privées / après le vote.
 *
 * Actions : prop{k, m?} (carte de la main + petit plus facultatif) | vote{i} | rate{n}
 */

const S = s => s.split('|');
const THEMES = {
  recette: {
    name: 'Recette impossible', icon: '🍳', noun: 'la recette', nameLabel: 'Le nom du plat',
    slots: [
      { id: 'base', label: 'Le plat de base', cards: S('Une soupe|Un gâteau|Une pizza|Une salade|Un burger|Des crêpes|Une tarte|Un sandwich|Un gratin|Une glace') },
      { id: 'vedette', label: 'L\'ingrédient vedette', cards: S('Des bananes|Des cornichons|Du chocolat|Des sardines|Des fraises|De la moutarde|Des bonbons|Du saucisson|Des guimauves|De l\'ananas') },
      { id: 'sauce', label: 'La sauce secrète', cards: S('Ketchup à la vanille|Mayonnaise bleue|Sirop d\'érable|Crème de marron|Jus de cornichon|Miel piquant|Soja sucré|Coulis de framboise|Vinaigrette au caramel|Moutarde au chocolat') },
      { id: 'cuisson', label: 'La cuisson', cards: S('Au micro-ondes|Dans un grille-pain|À la vapeur de bouilloire|Au barbecue de minuit|Au fer à repasser|Au soleil du balcon|Au four 5 minutes|Dans une casserole géante|Au sèche-cheveux|Au chalumeau à dessert') },
      { id: 'touche', label: 'La touche finale', cards: S('Une pluie de paillettes|Un parasol miniature|Du fromage râpé|Une cerise|De la chantilly|Un coup de poivre|Des feuilles d\'or|Une pincée de sel|Un glaçon|Des mini-guimauves') },
      { id: 'service', label: 'Servi avec', cards: S('Des frites|Un verre de lait|Une chanson|Des baguettes|Une paille|Un grand sourire|Une serviette en tissu|Du jus d\'orange|Un violon|Une cuillère géante') },
    ],
    names: S('Le Délice Impossible|Surprise du Chef|Cataclysme Gourmand|Le Grand Mélange|Festin Étrange|La Folie Douce|Mystère en Cuisine|Le Plat du Siècle'),
  },
  invention: {
    name: 'Invention du siècle', icon: '💡', noun: 'l\'invention', nameLabel: 'Le nom du produit',
    slots: [
      { id: 'objet', label: 'L\'objet de départ', cards: S('Une chaussette|Un parapluie|Un frigo|Un balai|Un oreiller|Une trottinette|Une casserole|Un chapeau|Une lampe|Une brosse à dents') },
      { id: 'pouvoir', label: 'Son super-pouvoir', cards: S('Il vole|Il parle aux chats|Il remonte le temps de 5 min|Il rend invisible|Il réchauffe les câlins|Il traduit les bébés|Il chante juste|Il retrouve les clés|Il fait pousser des fleurs|Il éteint le lundi') },
      { id: 'matiere', label: 'Sa matière', cards: S('En guimauve|En plumes|En métal rose|En bois flotté|En mousse de savon|En carton recyclé|En cristal|En élastique|En pâte à modeler|En papier alu') },
      { id: 'public', label: 'Pour qui ?', cards: S('Pour les grands-mères|Pour les astronautes|Pour les chats|Pour les pirates|Pour les dragons|Pour les écoliers|Pour les cuisiniers|Pour les marathoniens|Pour les fantômes|Pour les rois') },
      { id: 'defaut', label: 'Son petit défaut', cards: S('Il fait un bruit de canard|Il sent le fromage|Il ne marche que le jeudi|Il est très timide|Il est très collant|Il pèse une tonne|Il fond au soleil|Il donne le hoquet|Il parle trop|Il disparaît à minuit') },
      { id: 'prix', label: 'Son prix', cards: S('Un euro|Un million d\'euros|Trois bonbons|Une blague|Un câlin|Un gâteau|Une chaussette|Un selfie|Un bisou|Un secret') },
    ],
    names: S('Le Truc-Muche 3000|L\'Inventeur Fou|Gadgetron|Le Bidule Magique|Super-Machin|L\'Éclair Génial|Ultra-Chose|Le Zinzin'),
  },
  affiche: {
    name: 'Affiche de film', icon: '🎬', noun: 'l\'affiche', nameLabel: 'Le titre du film',
    slots: [
      { id: 'genre', label: 'Le genre', cards: S('Comédie|Horreur (gentille)|Science-fiction|Western|Comédie musicale|Espionnage|Conte de fées|Thriller|Documentaire animalier|Film de pirates') },
      { id: 'heros', label: 'Le héros', cards: S('Un chat détective|Une grand-mère ninja|Un robot timide|Un pompier poète|Une sorcière végétarienne|Un facteur courageux|Un clown sérieux|Une licorne fatiguée|Un cuisinier maladroit|Deux cousins rivaux') },
      { id: 'lieu', label: 'Le lieu', cards: S('Sur la Lune|Dans un supermarché|Au fond d\'une piscine|Dans un train fantôme|Sur une île déserte|Au pôle Nord|Dans une école abandonnée|À la cantine|Dans un volcan|Dans le métro') },
      { id: 'menace', label: 'La menace', cards: S('Des pigeons géants|Un grille-pain maléfique|Le lundi matin|Un dragon enrhumé|Une armée de chaussettes|Un nuage de paillettes|Le patron du monde|Un fantôme collant|Une tempête de pop-corn|Un mixeur affamé') },
      { id: 'acteur', label: 'Avec la star', cards: S('Un hamster|Votre voisin|Un mime célèbre|Le chien du quartier|Un pingouin star|Une mamie rock|Un inconnu moustachu|Un perroquet|Une tortue pressée|Le facteur') },
      { id: 'slogan', label: 'Le slogan', cards: S('Cette fois, c\'est personnel.|Rien ne sera plus comme avant.|Ça va secouer !|Aucun gâteau ne survivra.|Préparez les mouchoirs.|Le pire est à venir (ou pas).|Une histoire vraie… presque.|Riez, vous êtes filmés.|Le silence va faire du bruit.|Plus fort que le dessert.') },
    ],
    names: S('Le Retour du Hamster|Panique Totale|La Nuit des Chaussettes|Mission Câlin|Le Grand Bazar|Attention Fragile|Opération Biscuit|L\'Ultime Sieste'),
  },
  plan: {
    name: 'Plan d\'évasion', icon: '🗺️', noun: 'le plan', nameLabel: 'Le nom de code',
    slots: [
      { id: 'lieu', label: 'Le lieu à fuir', cards: S('Le zoo|L\'école|Le musée|Le centre commercial|La piscine|Le cinéma|Le grand hôtel|La mairie|L\'aéroport|La bibliothèque') },
      { id: 'complice', label: 'Le complice', cards: S('Un perroquet bavard|Un cousin acrobate|Une mamie hackeuse|Un chien dressé|Un magicien raté|Le gardien distrait|Un robot aspirateur|Un enfant génial|Un fantôme local|Un chat espion') },
      { id: 'outil', label: 'L\'outil indispensable', cards: S('Une corde en spaghettis|Un cure-dent géant|Des patins à roulettes|Une cape d\'invisibilité|Un pied-de-biche en mousse|Un ballon gonflé|Une trottinette|Un mégaphone|Une carte au trésor|Un lance-confettis') },
      { id: 'diversion', label: 'La diversion', cards: S('Un faux concert|Une alarme à gâteaux|Une pluie de ballons|Un défilé de clowns|Une fausse panne|Un cri de poule|De la fumée de scène|Un faux anniversaire|Un lâcher de pigeons|Un tour de magie') },
      { id: 'vehicule', label: 'Le véhicule de fuite', cards: S('Une montgolfière|Un camion de pizza|Un caddie|Un tandem|Un bateau gonflable|Une valise à roulettes|Un cheval à bascule|Un traîneau|Un tracteur|Un skateboard') },
      { id: 'refuge', label: 'Le refuge', cards: S('Une cabane secrète|Une île|Chez mamie|Un phare|Une grotte|Un champ de blé|Une pizzeria|Un igloo|La Lune|Un parc à jeux') },
    ],
    names: S('Opération Biscotte|Grand Chambardement|Plan Z|La Belle Évasion|Coup de Théâtre|Cavale Express|Mission Zéro Souci|Le Plan Parfait'),
  },
};
const THEME_IDS = Object.keys(THEMES);
const MODS = S('en version géante|en version minuscule|au chocolat|fluo|en pyjama|qui chante|de luxe|avec une moustache|tout doré|le lundi matin|en secret|à la française|version bio|avec un nœud papillon|pour de faux|en musique');

// fx : half | short | swap | handonly | remix | double | null (règle jugée au vote)
const TWISTS = [
  { t: 'Le temps est divisé par deux !', fx: 'half' },
  { t: 'Trois mots maximum !', fx: 'short' },
  { t: 'Échange de mains : vous jouez les cartes de votre voisin !', fx: 'swap' },
  { t: 'Pas de fioritures : cartes nues, sans petit plus !', fx: 'handonly' },
  { t: 'Remix : un petit plus tiré au sort est ajouté à ta carte !', fx: 'remix' },
  { t: 'Double dose : les deux meilleures idées sont retenues !', fx: 'double' },
  { t: 'Ça doit faire rire un enfant de six ans.', fx: null },
  { t: 'Ça doit faire peur à un chat.', fx: null },
  { t: 'Ça doit tenir dans une poche.', fx: null },
  { t: 'Ça doit sentir très bon.', fx: null },
  { t: 'Ça doit être très chic.', fx: null },
  { t: 'Ça doit être le plus bruyant possible.', fx: null },
  { t: 'Ça doit coûter trois fois rien.', fx: null },
  { t: 'Ça doit pouvoir se faire en cinq minutes.', fx: null },
  { t: 'Ça doit plaire à la grand-mère du groupe.', fx: null },
  { t: 'Ça doit être totalement inattendu.', fx: null },
  { t: 'Ça doit être respectueux de la planète.', fx: null },
  { t: 'Ça doit être dangereusement mignon.', fx: null },
  { t: 'Ça doit faire un super selfie.', fx: null },
  { t: 'Ça doit être digne d\'un roi.', fx: null },
  { t: 'Ça doit être complètement absurde.', fx: null },
  { t: 'Ça doit donner envie de danser.', fx: null },
];
const DUREES = { courte: 4, normale: 5, longue: 6 };
const PHASE_MS = { intro: 7000, propose: 45000, vote: 25000, reveal: 6000, rate: 25000 };
const HAND = 4;

/* ===================== utilitaires ===================== */
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const connectedIds = st => st.order.filter(id => st.connected[id] !== false);
const wordCount = t => t.split(' ').filter(Boolean).length;
const mark = (seen, key) => { if (!seen.includes(key)) seen.push(key); if (seen.length > 400) seen.splice(0, seen.length - 400); };

/* ===================== déroulement ===================== */
function startStep(st, now) {
  const slot = st.slots[st.idx];
  const r = st._rng, seen = st.seen;
  // imprévu : jamais à la 1re étape, jamais sur le nom, sinon 65 % de chances, sans répétition récente
  let twist = null;
  if (st.idx > 0 && slot.kind !== 'name' && r() < 0.65) {
    let free = TWISTS.map((_, i) => i).filter(i => !st.usedTwists.includes(i) && !seen.twists.includes(i));
    if (!free.length) free = TWISTS.map((_, i) => i).filter(i => !st.usedTwists.includes(i));
    const i = pick(free, r);
    st.usedTwists.push(i); mark(seen.twists, i); if (seen.twists.length > TWISTS.length - 4) seen.twists.shift();
    twist = TWISTS[i];
  }
  const fx = twist && twist.fx;
  // mains : cartes pas encore vues (mémoire de la salle), sans doublon entre joueurs tant que possible
  const key = st.cfg.theme + '.' + slot.id;
  const hands = {};
  const ids = st.order;
  let pool = slot.cards.map((_, i) => i).filter(i => !seen.cards.includes(key + '.' + i));
  if (pool.length < Math.min(slot.cards.length, HAND * 2)) {
    seen.cards = seen.cards.filter(k => !k.startsWith(key + '.'));
    pool = slot.cards.map((_, i) => i);
  }
  pool = shuffle(pool, r);
  ids.forEach(id => {
    const h = [];
    while (h.length < HAND) {
      if (!pool.length) pool = shuffle(slot.cards.map((_, i) => i), r);
      const c = pool.pop();
      if (!h.includes(c)) h.push(c);
      if (h.length >= slot.cards.length) break;
    }
    hands[id] = h;
  });
  Object.values(hands).forEach(h => h.forEach(c => mark(seen.cards, key + '.' + c)));
  let shown = hands;
  if (fx === 'swap' && ids.length > 1) {
    shown = {};
    const conn = ids;
    conn.forEach((id, i) => { shown[id] = hands[conn[(i + 1) % conn.length]]; });
  }
  st.step = { slot, twist, fx, hands: shown, props: {}, votes: {}, proposals: [], winners: [], doneAt: 0 };
  st.phase = 'propose';
  st.dur = fx === 'half' ? PHASE_MS.propose / 2 : PHASE_MS.propose;
  st.phaseEnds = now + st.dur;
  st.event = { seq: st.event.seq + 1, type: twist ? 'twist' : 'step' };
}

function startVote(st, now) {
  const stp = st.step;
  const byText = new Map();
  for (const id of st.order) {
    const p = stp.props[id];
    if (!p) continue;
    const k = p.text.toLowerCase();
    if (!byText.has(k)) byText.set(k, { text: p.text, authors: [] });
    byText.get(k).authors.push(id);
  }
  let list = Array.from(byText.values());
  if (!list.length) {
    const c = pick(stp.slot.cards, st._rng);
    list = [{ text: c, authors: [] }]; // le hasard décide
  }
  stp.proposals = shuffle(list, st._rng).map((x, i) => ({ id: i, text: x.text, authors: x.authors, votes: 0 }));
  if (stp.proposals.length === 1) { resolve(st, now); return; }
  st.phase = 'vote';
  st.dur = PHASE_MS.vote;
  st.phaseEnds = now + st.dur;
  st.event = { seq: st.event.seq + 1, type: 'vote' };
}

function resolve(st, now) {
  const stp = st.step;
  stp.proposals.forEach(p => { p.votes = 0; });
  for (const id of Object.keys(stp.votes)) { const p = stp.proposals[stp.votes[id]]; if (p) p.votes++; }
  const max = Math.max(...stp.proposals.map(p => p.votes));
  let ranked = shuffle(stp.proposals, st._rng).sort((a, b) => b.votes - a.votes);
  if (max === 0) ranked = shuffle(stp.proposals, st._rng);
  const n = stp.fx === 'double' && ranked.length > 1 ? 2 : 1;
  stp.winners = ranked.slice(0, n).map(p => p.id);
  stp.winners.forEach(i => {
    const p = stp.proposals[i];
    st.creation.push({ slot: stp.slot.id, label: stp.slot.label, text: p.text, by: p.authors.slice(), name: stp.slot.kind === 'name' });
    p.authors.forEach(a => { st.score[a] = (st.score[a] || 0) + 1; });
  });
  st.phase = 'reveal';
  st.dur = PHASE_MS.reveal;
  st.phaseEnds = now + st.dur;
  st.event = { seq: st.event.seq + 1, type: 'win' };
}

function nextStep(st, now) {
  if (st.idx + 1 >= st.slots.length) {
    st.phase = 'rate'; st.dur = PHASE_MS.rate; st.phaseEnds = now + st.dur; st.step = null;
    st.event = { seq: st.event.seq + 1, type: 'rate' };
    return;
  }
  st.idx += 1;
  startStep(st, now);
}

function finish(st) {
  const vals = st.order.filter(id => st.ratings[id]).map(id => st.ratings[id]);
  st.avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 3;
  st.over = true; st.phase = 'over';
  st.event = { seq: st.event.seq + 1, type: 'over' };
}

/* ===================== module ===================== */
module.exports = {
  id: 'fabrique',
  min: 2,
  max: 8,
  modes: ['coop'],
  needsTeams: 0,
  defaultConfig: { theme: 'surprise', duree: 'normale' },
  content: { THEMES, TWISTS, MODS },

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    const strs = (a, re) => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.length < 40 && re.test(x)).slice(-400) : []);
    return {
      theme: THEME_IDS.includes(cfg.theme) ? cfg.theme : 'surprise',
      duree: DUREES[cfg.duree] ? cfg.duree : 'normale',
      _seen: {
        themes: strs(sn.themes, /^[a-z]+$/).filter(t => THEME_IDS.includes(t)).slice(-4),
        cards: strs(sn.cards, /^[a-z]+\.[a-z]+\.\d+$/),
        slots: strs(sn.slots, /^[a-z]+\.[a-z]+$/),
        twists: (Array.isArray(sn.twists) ? sn.twists : []).filter(x => Number.isInteger(x) && x >= 0 && x < TWISTS.length).slice(-TWISTS.length),
      },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.sanitizeConfig(config || {}), { mode: 'coop' });
    const seen = cfg._seen;
    if (cfg.theme === 'surprise') {
      const fresh = THEME_IDS.filter(t => !seen.themes.includes(t));
      cfg.theme = pick(fresh.length ? fresh : THEME_IDS, rng);
    }
    mark(seen.themes, cfg.theme); if (seen.themes.length > 3) seen.themes.shift();
    const th = THEMES[cfg.theme];
    // étapes : sous-ensemble des 6 de la thématique (privilégie celles non vues), dans l'ordre canonique, + le nom
    const want = DUREES[cfg.duree];
    const keyed = th.slots.map((s, i) => ({ s, i, r: rng() + (seen.slots.includes(cfg.theme + '.' + s.id) ? 1 : 0) }));
    const chosen = keyed.sort((a, b) => a.r - b.r).slice(0, want).sort((a, b) => a.i - b.i).map(x => x.s);
    chosen.forEach(s => mark(seen.slots, cfg.theme + '.' + s.id));
    if (seen.slots.length > th.slots.length) seen.slots = seen.slots.slice(-2);
    const slots = chosen.map(s => Object.assign({ kind: 'card' }, s));
    slots.push({ id: 'nom', label: th.nameLabel, cards: shuffle(th.names, rng).slice(0, 8), kind: 'name' });
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    const st = {
      cfg, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      order: shuffle(list.map(p => p.id), rng),
      seen, slots, idx: 0, creation: [], score: {}, ratings: {}, usedTwists: [],
      phase: 'intro', phaseEnds: now + PHASE_MS.intro, dur: PHASE_MS.intro, step: null,
      event: { seq: 0, type: 'intro' }, over: false, avg: 0, _rng: rng,
    };
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    const stp = st.step;
    if (action.a === 'prop') {
      if (st.phase !== 'propose') return { error: 'Ce n\'est pas le moment de proposer.' };
      const hand = stp.hands[pid] || [];
      const prev = stp.props[pid];
      const k = action.k == null || action.k === '' ? (prev ? prev.k : NaN) : Number(action.k);
      if (!Number.isInteger(k) || k < 0 || k >= hand.length) return { error: action.k == null ? 'Choisis d\'abord une carte.' : 'Carte inconnue.' };
      let text = stp.slot.cards[hand[k]];
      let hasM = action.m != null && action.m !== '';
      let m = Number(action.m);
      if (!hasM && stp.fx === 'remix') { hasM = true; m = Math.floor(st._rng() * MODS.length); }
      if (hasM && (!Number.isInteger(m) || m < 0 || m >= MODS.length)) return { error: 'Petit plus inconnu.' };
      if (hasM && stp.fx === 'handonly') return { error: 'Cette étape : cartes nues uniquement.' };
      if (hasM) text += ' ' + MODS[m];
      if (stp.fx === 'short' && wordCount(text) > 3) return { error: 'Trois mots maximum à cette étape !' };
      stp.props[pid] = { text, k, m: hasM ? m : null };
      if (connectedIds(st).every(id => stp.props[id])) startVote(st, now);
      return undefined;
    }
    if (action.a === 'vote') {
      if (st.phase !== 'vote') return { error: 'Ce n\'est pas le moment de voter.' };
      const i = Number(action.i);
      const p = stp.proposals[i];
      if (!Number.isInteger(i) || !p) return { error: 'Proposition inconnue.' };
      if (p.authors.includes(pid)) return { error: 'Tu ne peux pas voter pour ta propre idée !' };
      stp.votes[pid] = i;
      if (voteDone(st)) resolve(st, now);
      return undefined;
    }
    if (action.a === 'rate') {
      if (st.phase !== 'rate') return { error: 'Pas encore !' };
      const n = Number(action.n);
      if (!Number.isInteger(n) || n < 1 || n > 5) return { error: 'Note de 1 à 5.' };
      st.ratings[pid] = n;
      if (connectedIds(st).every(id => st.ratings[id])) finish(st);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.phaseEnds) return false;
    if (st.phase === 'intro') startStep(st, now);
    else if (st.phase === 'propose') startVote(st, now);
    else if (st.phase === 'vote') resolve(st, now);
    else if (st.phase === 'reveal') nextStep(st, now);
    else if (st.phase === 'rate') finish(st);
    return true;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    if (st.over) return;
    const stp = st.step, conn = connectedIds(st);
    if (!conn.length) return;
    if (st.phase === 'propose' && conn.every(id => stp.props[id])) startVote(st, now);
    else if (st.phase === 'vote' && voteDone(st)) resolve(st, now);
    else if (st.phase === 'rate' && conn.every(id => st.ratings[id])) finish(st);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const th = THEMES[st.cfg.theme], stp = st.step;
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.idx}-${st.phase}`,
      theme: { id: st.cfg.theme, name: th.name, icon: th.icon, noun: th.noun },
      idx: Math.min(st.idx + 1, st.slots.length), total: st.slots.length,
      endsAt: st.over ? 0 : st.phaseEnds, dur: st.dur,
      creation: st.creation.map(c => ({ slot: c.slot, label: c.label, text: c.text, name: c.name, by: c.by.slice() })),
      slotLabels: st.slots.map(s => s.label),
      event: { seq: st.event.seq, type: st.event.type },
      players: st.players.map(p => ({ id: p.id, connected: st.connected[p.id] !== false })),
    };
    if (st.phase === 'intro') v.firstLabel = st.slots[0].label;
    if (stp) {
      v.step = { label: stp.slot.label, name: stp.slot.kind === 'name', twist: stp.twist ? { t: stp.twist.t, fx: stp.twist.fx } : null };
      if (st.phase === 'propose') {
        v.done = st.players.filter(p => stp.props[p.id]).map(p => p.id);
      } else if (st.phase === 'vote') {
        v.proposals = stp.proposals.map(p => ({ id: p.id, text: p.text }));
        v.voted = st.players.filter(p => stp.votes[p.id] != null).map(p => p.id);
      } else if (st.phase === 'reveal') {
        v.proposals = stp.proposals.map(p => ({ id: p.id, text: p.text, votes: p.votes, by: p.authors.slice(), won: stp.winners.includes(p.id) }));
      }
    }
    if (st.phase === 'rate') v.rated = st.players.filter(p => st.ratings[p.id]).map(p => p.id);
    if (pid != null && st.byId[pid]) {
      const me = { score: st.score[pid] || 0 };
      if (st.phase === 'propose') {
        me.hand = (stp.hands[pid] || []).map((c, k) => ({ k, text: stp.slot.cards[c] }));
        me.mine = stp.props[pid] ? stp.props[pid].text : null;
        me.mods = stp.fx === 'handonly' || stp.fx === 'remix' ? [] : MODS.map((t, i) => ({ i, t })); me.modRequired = stp.fx === 'remix';
        me.mineK = stp.props[pid] ? stp.props[pid].k : null; me.mineM = stp.props[pid] && stp.props[pid].m != null ? stp.props[pid].m : null;
        me.maxWords = stp.fx === 'short' ? 3 : 0;
      } else if (st.phase === 'vote') {
        me.mineIds = stp.proposals.filter(p => p.authors.includes(pid)).map(p => p.id);
        me.vote = stp.votes[pid] == null ? null : stp.votes[pid];
      } else if (st.phase === 'rate') me.rating = st.ratings[pid] || 0;
      v.me = me;
    }
    if (st.over) {
      const avg = Math.round(st.avg * 10) / 10;
      const ranked = st.players.map(p => ({ id: p.id, score: st.score[p.id] || 0 })).sort((a, b) => b.score - a.score);
      let rk = 0, last = null;
      const ranking = ranked.map((r, i) => { if (r.score !== last) { rk = i + 1; last = r.score; } return { id: r.id, score: r.score, rank: rk, team: null }; });
      v.avg = avg;
      v.result = {
        win: avg >= 3 ? true : null,
        title: avg >= 4.2 ? 'Un chef-d\'œuvre !' : avg >= 3.4 ? 'Belle création !' : avg >= 3 ? 'Pas mal du tout !' : 'Euh… original !',
        subtitle: `${th.name} : ${st.creation.length} idées assemblées, note de l'équipe ${avg.toFixed(1)}/5.`,
        ranking,
        stats: [
          { label: 'Idées retenues', value: st.creation.length },
          { label: 'Note moyenne', value: `${avg.toFixed(1)}/5` },
          { label: 'Étapes', value: st.slots.length },
          { label: 'Thème', value: th.name },
        ],
      };
    }
    return v;
  },
};

function voteDone(st) {
  const stp = st.step, conn = connectedIds(st);
  // seuls ceux qui peuvent voter (pas auteurs de toutes les idées) sont attendus
  const need = conn.filter(id => stp.proposals.some(p => !p.authors.includes(id)));
  return need.length > 0 ? need.every(id => stp.votes[id] != null) : true;
}

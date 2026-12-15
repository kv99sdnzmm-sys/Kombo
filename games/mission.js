'use strict';
/**
 * LA MISSION — coopération 2 à 8 joueurs.
 *
 * L'équipe enchaîne des missions collectives (code, phrase à reconstituer, nombres à jouer dans l'ordre,
 * quiz éclairé par des indices privés, synchro « tous ensemble »). Chaque joueur reçoit pour chaque mission
 * une CONTRAINTE verbale (« tu ne réponds que par des chiffres… ») et parfois une contrainte mécanique
 * appliquée par le serveur (le Bras, le Fantôme, le Prudent, Mémoire flash).
 * Les secrets (chiffres, morceaux de phrase, nombres, indices, rôles) ne sont que dans view(state, playerId).
 *
 * Actions : ready | peek | digit{d} | del | frag{i} | num{v} | pick{i} | tap
 */

/* ===================== CONTENU (données) ===================== */
const VERBAL = [
  { id: 'chiffres', icon: '🔢', name: 'Le Comptable', text: 'Tu ne peux répondre que par des chiffres : « 1 » pour oui, « 2 » pour non, « 3 » pour peut-être…' },
  { id: 'ouinon', icon: '🙂', name: 'Le Oui-Non', text: 'Tu ne peux répondre que par « oui » ou « non », jamais autre chose.' },
  { id: 'chuchote', icon: '🤫', name: 'Le Chuchoteur', text: 'Tu chuchotes tout le temps, même quand c\'est urgent.' },
  { id: 'chef', icon: '🫡', name: 'Le Subalterne', text: 'Tu termines chaque phrase par « chef ! ».' },
  { id: 'mime', icon: '🎭', name: 'Le Mime', text: 'Aucun mot permis : gestes et bruitages uniquement.' },
  { id: 'robot', icon: '🤖', name: 'Le Robot', text: 'Tu parles comme un robot, sans jamais dire « je ».' },
  { id: 'question', icon: '❓', name: 'Le Curieux', text: 'Tu ne t\'exprimes qu\'en posant des questions.' },
  { id: 'pirate', icon: '🏴‍☠️', name: 'Le Pirate', text: 'Tu parles comme un pirate : « mille sabords ! », « moussaillon ! ».' },
  { id: 'monosyl', icon: '🐣', name: 'Le Bébé', text: 'Tu ne dis que des mots d\'une seule syllabe.' },
  { id: 'opera', icon: '🎤', name: 'L\'Opéra', text: 'Tu chantes tout ce que tu dis, comme à l\'opéra.' },
  { id: 'zen', icon: '🐢', name: 'Le Zen', text: 'Tu parles très, très lentement, comme au ralenti.' },
  { id: 'noble', icon: '🎩', name: 'Le Noble', text: 'Tu parles de toi à la troisième personne : « Monsieur désire… ».' },
  { id: 'foot', icon: '⚽', name: 'Le Commentateur', text: 'Tu commentes tout comme un match de football, avec passion.' },
  { id: 'echo', icon: '🦜', name: 'Le Perroquet', text: 'Tu répètes toujours les derniers mots de la personne qui vient de parler.' },
];
const MECH = {
  bras: { id: 'bras', icon: '🦾', name: 'Le Bras', text: 'Toi seul(e) peux valider ! Les autres doivent te guider à la voix.' },
  fantome: { id: 'fantome', icon: '👻', name: 'Le Fantôme', text: 'Tu ne peux rien toucher : tu guides uniquement de la voix.' },
  lent: { id: 'lent', icon: '⏳', name: 'Le Prudent', text: 'Tes boutons ne répondent qu\'une fois toutes les 6 secondes.' },
  flash: { id: 'flash', icon: '🔦', name: 'Mémoire flash', text: 'Ton indice ne s\'affiche que 3 secondes quand tu touches « Voir ».' },
};
const MECH_BY_TYPE = { code: ['bras', 'fantome', 'lent', 'flash'], quiz: ['bras', 'fantome', 'lent', 'flash'], phrase: ['lent', 'flash'], order: ['lent', 'flash'], sync: [] };

const GOALS = {
  code: 'Entrez le code secret. Chacun détient quelques chiffres : parlez, puis tapez-le sur un téléphone.',
  phrase: 'Reconstituez la phrase. Chacun détient des morceaux : touchez-les dans le bon ordre.',
  order: 'Jouez tous vos nombres dans l\'ordre croissant, du plus petit au plus grand.',
  quiz: 'Répondez à la question. Vos indices privés écartent des mauvaises réponses : mettez-vous d\'accord.',
  sync: 'Touchez le bouton TOUS EN MÊME TEMPS, quand vous êtes prêts. Comptez ensemble !',
};
const TYPE_LABEL = { code: 'Code secret', phrase: 'Phrase brisée', order: 'Dans l\'ordre', quiz: 'Quiz éclairé', sync: 'Tous ensemble' };
const TYPE_ICON = { code: '🔐', phrase: '🧩', order: '🔢', quiz: '💡', sync: '🤝' };

const STORIES = {
  code: [
    ['Le coffre du pirate', 'Le coffre est verrouillé : chaque marin connaît un morceau du code.'],
    ['La bombe à confettis', 'Elle explose dans quelques instants : tapez le code pour la désamorcer !'],
    ['Le frigo de minuit', 'Un cadenas protège la dernière part de gâteau. Le code est dispersé.'],
    ['Le labo secret', 'La porte du laboratoire ne s\'ouvrira qu\'avec le bon code.'],
    ['La banque des licornes', 'Le coffre-fort arc-en-ciel réclame un code à plusieurs voix.'],
    ['Le casier maudit', 'Un casier du vestiaire cache un trésor, et son code est éclaté.'],
    ['Le journal du chat', 'Son cadenas est minuscule, mais le code est bien gardé.'],
    ['L\'ascenseur capricieux', 'Il ne repartira qu\'avec le bon code d\'urgence.'],
  ],
  phrase: [
    ['Le message codé', 'Un message secret a été découpé : remettez-le dans l\'ordre.'],
    ['Le parchemin déchiré', 'Chaque explorateur a retrouvé des morceaux du parchemin.'],
    ['Le télégramme en morceaux', 'Le télégraphiste a tout mélangé. Reconstituez-le !'],
    ['La recette perdue', 'La recette de la mamie est éparpillée dans vos poches.'],
    ['L\'alarme vocale', 'Le système n\'accepte que la phrase complète, dans le bon ordre.'],
    ['Le discours du roi', 'Le roi a perdu ses fiches, et le public attend.'],
    ['Le menu mélangé', 'Le chef a renversé son carnet : retrouvez la phrase.'],
    ['Le mot de passe poétique', 'Le portail ne s\'ouvre qu\'à celui qui récite la phrase entière.'],
  ],
  order: [
    ['Le grand défilé', 'Passez chacun votre tour, du plus petit numéro au plus grand.'],
    ['La file du cinéma', 'Les tickets sont numérotés : entrez dans l\'ordre !'],
    ['Le compte à rebours', 'Les chiffres doivent s\'enchaîner sans accroc.'],
    ['Le podium', 'Montez sur le podium dans l\'ordre croissant des numéros.'],
    ['Le lancement de fusée', 'Chaque module s\'active à son numéro, dans l\'ordre.'],
    ['La parade des numéros', 'Les majorettes défilent : le plus petit numéro ouvre la marche.'],
    ['Le numéro de cirque', 'Les artistes entrent en piste selon leur numéro.'],
    ['Le tirage truqué', 'Les boules doivent sortir de la plus petite à la plus grande.'],
  ],
  quiz: [
    ['Le jeu du millionnaire', 'Une seule bonne réponse, et chacun détient un indice secret.'],
    ['Le conseil des sages', 'Les sages savent ce qui est faux : à vous de trouver ce qui est vrai.'],
    ['L\'interrogatoire', 'L\'inspecteur attend une réponse unanime de la brigade.'],
    ['Le grand oral', 'Le jury est exigeant : répondez ensemble.'],
    ['Le quiz du roi', 'Le roi offre un banquet à qui trouve la bonne réponse.'],
    ['La boîte noire', 'Elle ne s\'ouvre qu\'avec la bonne réponse.'],
    ['Le duel de culture', 'Votre équipe défie le professeur Cortex.'],
    ['L\'énigme du sphinx', 'Le sphinx laisse passer ceux qui répondent juste.'],
  ],
  sync: [
    ['Le grand saut', 'Sautez tous ensemble au signal, pas une seconde de décalage.'],
    ['La vague', 'La vague humaine ne marche que si tout le monde la lance en même temps.'],
    ['Le coup de tonnerre', 'Un seul claquement parfait, tous ensemble.'],
    ['L\'ouverture des portes', 'Les portes ne s\'ouvrent que si tout le monde pousse en même temps.'],
    ['Le feu d\'artifice', 'Allumez toutes les mèches d\'un seul geste.'],
    ['Le cri de guerre', 'Un seul cri, une seule fois, pour toute la tribu.'],
    ['Le sprint final', 'Le départ doit être donné simultanément par tous les coureurs.'],
    ['La photo de groupe', 'Le déclencheur ne marche que si tout le monde appuie ensemble.'],
  ],
};

// [texte, ...] — au moins 8 mots chacun
const PHRASES = [
  ['Sagesse populaire', 'Il ne faut pas vendre la peau de l\'ours avant de l\'avoir tué'],
  ['Sagesse populaire', 'L\'appétit vient en mangeant et la soif en buvant'],
  ['Sagesse populaire', 'Quand le chat n\'est pas là les souris dansent sur la table'],
  ['Sagesse populaire', 'On n\'attrape pas les mouches avec du vinaigre mais avec du miel'],
  ['Sagesse populaire', 'Avec le temps les petits ruisseaux font les grandes rivières'],
  ['Sagesse populaire', 'Un tiens vaut mieux que deux tu l\'auras disait ma grand-mère'],
  ['Sagesse populaire', 'Après la pluie vient le beau temps mais pas toujours le parapluie'],
  ['Sagesse populaire', 'Rira bien qui rira le dernier surtout si c\'est le plus fort'],
  ['Sagesse populaire', 'À cœur vaillant rien d\'impossible même un lundi matin'],
  ['Sagesse populaire', 'Chacun voit midi à sa porte et son déjeuner à la sienne'],
  ['Phrase absurde', 'Mon hamster a perdu ses lunettes dans le frigo ce matin'],
  ['Phrase absurde', 'Le dinosaure a oublié son parapluie au sommet du volcan'],
  ['Phrase absurde', 'Trois pingouins en pyjama dansent la samba devant la boulangerie'],
  ['Phrase absurde', 'Une girafe très polie demande l\'heure à un escargot pressé'],
  ['Phrase absurde', 'Le facteur livre une baleine au troisième étage sans ascenseur'],
  ['Phrase absurde', 'Ma grand-mère conduit un camion de glaces à la vitesse de l\'éclair'],
  ['Phrase absurde', 'Un pirate enrhumé cherche son trésor derrière le distributeur de bonbons'],
  ['Phrase absurde', 'Le robot de la cantine a chanté l\'opéra avec les frites'],
  ['Phrase absurde', 'Deux fantômes timides partagent une pizza au clair de lune'],
  ['Phrase absurde', 'Le dragon du quartier fait ses courses en pantoufles de licorne'],
  ['Note de service', 'La réunion de demain est déplacée à hier si vous êtes d\'accord'],
  ['Note de service', 'Merci de ne plus recharger votre téléphone dans la machine à café'],
  ['Note de service', 'Les croissants du vendredi sont réservés aux personnes arrivées avant neuf heures'],
  ['Note de service', 'Quelqu\'un a encore mangé mon yaourt dans le frigo de l\'équipe'],
  ['Note de service', 'Le patron a décidé que le lundi sera désormais férié le mardi'],
  ['Note de service', 'Pensez à éteindre la lumière en quittant la planète à la fin de la mission'],
  ['Note de service', 'Veuillez ne pas nourrir la plante verte avec votre café brûlant'],
  ['Note de service', 'Le code de la photocopieuse est le nom de ton premier chat'],
  ['Conte revisité', 'Il était une fois une princesse qui détestait les petits pois'],
  ['Conte revisité', 'Le loup frappa à la porte et demanda poliment du fromage'],
  ['Conte revisité', 'Cendrillon perdit sa pantoufle en courant après le dernier bus'],
  ['Conte revisité', 'Le petit chaperon rouge livrait des pizzas dans la forêt profonde'],
  ['Conte revisité', 'Blanche-Neige partageait sa colocation avec sept nains très bruyants'],
  ['Conte revisité', 'Le chat botté vendait des chaussures dans le centre commercial du royaume'],
  ['Conte revisité', 'Dans une galaxie lointaine un hamster dirigeait la flotte entière'],
  ['Recette', 'Battre les œufs en neige puis ajouter la farine très doucement'],
  ['Recette', 'Faire revenir les oignons dans une poêle avec un peu de beurre'],
  ['Recette', 'Laisser reposer la pâte pendant une heure avant de la rouler'],
  ['Recette', 'Verser le lait chaud sur le chocolat et remuer sans arrêt'],
  ['Recette', 'Couper les tomates en rondelles et les ranger sur le plat'],
  ['Flash info', 'Le gardien de but a arrêté le penalty avec son chapeau'],
  ['Flash info', 'Demain il fera beau le matin puis il pleuvra des crêpes'],
  ['Flash info', 'Les nuages avancent doucement vers la mer en dessinant des moutons'],
  ['Flash info', 'Le coureur arriva premier à la ligne en tenant sa glace'],
  ['Flash info', 'Notre équipe a gagné le match grâce à un coup de génie'],
  ['Flash info', 'Un jour de vent fort mon chapeau est parti en vacances'],
];

// [question, bonne réponse, mauvaise 1, mauvaise 2, mauvaise 3]
const QUIZ = [
  ['Quelle est la capitale de l\'Australie ?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
  ['Combien de pattes a une araignée ?', '8', '6', '10', '12'],
  ['Quel est le plus grand océan du monde ?', 'Le Pacifique', 'L\'Atlantique', 'L\'océan Indien', 'L\'Arctique'],
  ['Qui a peint la Joconde ?', 'Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli'],
  ['Quelle planète est la plus proche du Soleil ?', 'Mercure', 'Vénus', 'Mars', 'Jupiter'],
  ['Quel animal est le plus rapide sur terre ?', 'Le guépard', 'Le lion', 'L\'antilope', 'L\'autruche'],
  ['En quelle année l\'homme a-t-il marché sur la Lune ?', '1969', '1959', '1975', '1981'],
  ['Quel est le plus grand mammifère du monde ?', 'La baleine bleue', 'L\'éléphant d\'Afrique', 'La girafe', 'L\'orque'],
  ['De quel pays vient la pizza ?', 'L\'Italie', 'La Grèce', 'L\'Espagne', 'La France'],
  ['Combien de joueurs sur le terrain dans une équipe de football ?', '11', '9', '10', '12'],
  ['Quel gaz les plantes absorbent-elles pour la photosynthèse ?', 'Le dioxyde de carbone', 'L\'oxygène', 'L\'azote', 'L\'hélium'],
  ['Quelle est la plus haute montagne du monde ?', 'L\'Everest', 'Le K2', 'Le Mont Blanc', 'Le Kilimandjaro'],
  ['Quel fleuve traverse Paris ?', 'La Seine', 'La Loire', 'Le Rhône', 'La Garonne'],
  ['Combien de couleurs compte l\'arc-en-ciel ?', '7', '5', '6', '8'],
  ['Quel est le symbole chimique de l\'or ?', 'Au', 'Ag', 'Or', 'Fe'],
  ['Quel pays a la forme d\'une botte ?', 'L\'Italie', 'Le Portugal', 'La Grèce', 'La Norvège'],
  ['Qui a écrit « Le Petit Prince » ?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Victor Hugo', 'Albert Camus'],
  ['Quel instrument possède 88 touches ?', 'Le piano', 'L\'accordéon', 'Le violon', 'La flûte'],
  ['Combien de minutes dans une heure et demie ?', '90', '80', '100', '75'],
  ['Dans quel pays se trouve la tour de Pise ?', 'L\'Italie', 'La France', 'L\'Espagne', 'L\'Allemagne'],
  ['Lequel de ces animaux pond des œufs ?', 'L\'ornithorynque', 'Le dauphin', 'Le lapin', 'Le chat'],
  ['Quelle est la monnaie du Japon ?', 'Le yen', 'Le won', 'Le yuan', 'Le dollar'],
  ['Qui est le dieu grec de la mer ?', 'Poséidon', 'Zeus', 'Hadès', 'Apollon'],
  ['Combien de cordes a une guitare classique ?', '6', '4', '5', '8'],
  ['Quel est le plus petit pays du monde ?', 'Le Vatican', 'Monaco', 'Malte', 'Saint-Marin'],
  ['Quelle langue parle-t-on au Brésil ?', 'Le portugais', 'L\'espagnol', 'Le brésilien', 'L\'anglais'],
  ['Quel fromage est célèbre pour ses trous ?', 'L\'emmental', 'Le camembert', 'Le roquefort', 'Le brie'],
  ['Combien de jours compte une année bissextile ?', '366', '365', '364', '367'],
  ['Quel organe pompe le sang dans le corps ?', 'Le cœur', 'Le foie', 'Les poumons', 'Le rein'],
  ['Quelle est la capitale du Canada ?', 'Ottawa', 'Toronto', 'Montréal', 'Vancouver'],
  ['Qui a atteint l\'Amérique en 1492 ?', 'Christophe Colomb', 'Magellan', 'Vasco de Gama', 'Marco Polo'],
  ['De quelle couleur est une boîte noire d\'avion ?', 'Orange', 'Noire', 'Rouge', 'Blanche'],
  ['Combien de joueurs sur le terrain dans une équipe de basket ?', '5', '6', '7', '4'],
  ['Quel est l\'os le plus long du corps humain ?', 'Le fémur', 'Le tibia', 'L\'humérus', 'Le radius'],
  ['Quel peintre s\'est coupé une partie de l\'oreille ?', 'Van Gogh', 'Picasso', 'Monet', 'Dalí'],
  ['Quel est le plus grand désert chaud du monde ?', 'Le Sahara', 'Le Gobi', 'Le Kalahari', 'L\'Atacama'],
  ['Dans quel sport utilise-t-on un volant ?', 'Le badminton', 'Le tennis', 'Le squash', 'Le ping-pong'],
  ['Combien de lettres compte l\'alphabet français ?', '26', '24', '25', '28'],
  ['Quel est l\'ingrédient principal du guacamole ?', 'L\'avocat', 'La tomate', 'Le concombre', 'Le poivron'],
  ['Quelle ville est surnommée la Grosse Pomme ?', 'New York', 'Los Angeles', 'Chicago', 'Boston'],
  ['Quelle est la capitale du Portugal ?', 'Lisbonne', 'Porto', 'Madrid', 'Faro'],
  ['Quel océan borde la côte ouest de la France ?', 'L\'Atlantique', 'Le Pacifique', 'L\'océan Indien', 'L\'Arctique'],
  ['Que produisent les abeilles ?', 'Du miel', 'Du sucre', 'Du lait', 'De la soie'],
  ['Combien font 7 × 8 ?', '56', '54', '58', '49'],
  ['Quel est le plus grand animal terrestre ?', 'L\'éléphant d\'Afrique', 'Le rhinocéros', 'La girafe', 'L\'hippopotame'],
  ['Combien de côtés a un hexagone ?', '6', '5', '8', '7'],
  ['Quelle planète est surnommée la planète rouge ?', 'Mars', 'Vénus', 'Jupiter', 'Saturne'],
  ['Dans quel pays trouve-t-on les pyramides de Gizeh ?', 'L\'Égypte', 'Le Mexique', 'Le Soudan', 'L\'Irak'],
];

const THEMES = {
  mix: ['code', 'phrase', 'order', 'quiz', 'sync'],
  mots: ['phrase', 'quiz', 'phrase', 'quiz', 'code'],
  chiffres: ['code', 'order', 'sync'],
  chaos: ['code', 'phrase', 'order', 'quiz', 'sync'],
};
const LEVELS = {
  cool: { mult: 1.35, lives: 4, mech: 0.12, label: 'Cool' },
  normal: { mult: 1, lives: 3, mech: 0.28, label: 'Normal' },
  expert: { mult: 0.75, lives: 2, mech: 0.45, label: 'Expert' },
};
const BASE_DUR = { code: 85, phrase: 80, order: 70, quiz: 65, sync: 55 };
const BRIEF_MS = 15000, DONE_MS = 7000, PEEK_MS = 3000, LENT_MS = 6000;
const PEN = { code: 8, phrase: 6, order: 6, quiz: 8, sync: 3 };

/* ===================== utilitaires ===================== */
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const verbalById = id => VERBAL.find(v => v.id === id);
const connectedIds = st => st.order.filter(id => st.connected[id] !== false);
const ownerOf = (st, i) => { const h = connectedIds(st); return h.length ? h[i % h.length] : null; };
const mineOf = (st, pid, count) => {
  const h = connectedIds(st), out = [];
  if (!h.length) return out;
  for (let i = 0; i < count; i++) if (h[i % h.length] === pid) out.push(i);
  return out;
};
const roleOut = r => r && { id: r.id, icon: r.icon, name: r.name, text: r.text };

/* ===================== construction des missions ===================== */
function planTypes(theme, count, rng) {
  const pool = THEMES[theme] || THEMES.mix;
  const out = [];
  let bag = [];
  while (out.length < count) {
    if (!bag.length) bag = shuffle(pool, rng);
    let t = bag.pop();
    if (t === out[out.length - 1]) {
      const alt = bag.findIndex(x => x !== t);
      if (alt >= 0) { const t2 = bag[alt]; bag[alt] = t; t = t2; }
    }
    out.push(t);
  }
  return out;
}

function nextStory(st, type) {
  const used = st.seen.story[type] = st.seen.story[type] || [];
  let free = STORIES[type].map((_, i) => i).filter(i => !used.includes(i));
  if (!free.length) { used.length = 0; free = STORIES[type].map((_, i) => i); }
  const i = pick(free, st._rng);
  used.push(i);
  return STORIES[type][i];
}

function assignRoles(st, type) {
  const rng = st._rng, lv = LEVELS[st.cfg.level];
  const p = clamp(lv.mech + (st.cfg.theme === 'chaos' ? 0.25 : 0), 0, 0.9);
  const allowed = MECH_BY_TYPE[type];
  const verbals = shuffle(VERBAL, rng);
  const roles = {};
  const ids = shuffle(st.players.map(x => x.id), rng);
  const n = ids.length;
  let bras = false, ghosts = 0;
  ids.forEach((id, i) => {
    const v = verbals[i % verbals.length];
    let mech = null;
    if (allowed.length && rng() < p) {
      const opts = allowed.filter(m => {
        if (m === 'bras') return !bras && ghosts === 0;
        if (m === 'fantome') return !bras && n >= 3 && ghosts < Math.floor((n - 1) / 2);
        return true;
      });
      if (opts.length) {
        mech = pick(opts, rng);
        if (mech === 'bras') bras = true;
        if (mech === 'fantome') ghosts++;
      }
    }
    roles[id] = { verbal: v.id, mech };
  });
  return roles;
}

function buildData(st, type, n) {
  const rng = st._rng, lv = st.cfg.level;
  if (type === 'code') {
    const len = clamp(Math.max(4, n) + (lv === 'expert' ? 1 : 0), 4, 8);
    return { digits: Array.from({ length: len }, () => Math.floor(rng() * 10)), entered: [] };
  }
  if (type === 'phrase') {
    let free = PHRASES.map((_, i) => i).filter(i => !st.seen.phrase.includes(i));
    if (!free.length) { st.seen.phrase = []; free = PHRASES.map((_, i) => i); }
    const idx = pick(free, rng); st.seen.phrase.push(idx);
    const [cat, text] = PHRASES[idx];
    const words = text.split(' ');
    const F = Math.min(words.length, n <= 3 ? n * 2 : n + (lv === 'expert' ? 1 : 0));
    const base = Math.floor(words.length / F), extra = words.length % F;
    const chunks = []; let pos = 0;
    for (let c = 0; c < F; c++) { const sz = base + (c < extra ? 1 : 0); chunks.push(words.slice(pos, pos + sz).join(' ')); pos += sz; }
    return { cat, text, chunks, perm: shuffle(chunks.map((_, i) => i), rng), placed: 0 };
  }
  if (type === 'order') {
    const per = n <= 2 ? 3 : n <= 4 ? 2 : 1;
    const total = Math.min(12, n * per + (lv === 'expert' && n <= 5 ? 1 : 0));
    const set = new Set();
    while (set.size < total) set.add(1 + Math.floor(rng() * 99));
    const nums = Array.from(set).sort((a, b) => a - b);
    return { nums, items: shuffle(nums, rng), played: [] };
  }
  if (type === 'quiz') {
    let free = QUIZ.map((_, i) => i).filter(i => !st.seen.quiz.includes(i));
    if (!free.length) { st.seen.quiz = []; free = QUIZ.map((_, i) => i); }
    const idx = pick(free, rng); st.seen.quiz.push(idx);
    const q = QUIZ[idx];
    const order = shuffle([0, 1, 2, 3], rng); // order[k] = index d'origine affiché en position k
    const choices = order.map(o => q[1 + o]);
    const answer = order.indexOf(0);
    const hints = shuffle([0, 1, 2, 3].filter(k => k !== answer), rng);
    return { q: q[0], choices, answer, hints, struck: [], picks: {} };
  }
  // sync
  const need = lv === 'cool' ? 2 : lv === 'expert' ? 4 : 3;
  const win = lv === 'cool' ? 1500 : lv === 'expert' ? 850 : 1150;
  return { need, win, rounds: 0, start: 0, taps: {} };
}

function startBrief(st, now) {
  const type = st.plan[st.idx];
  const [title, intro] = nextStory(st, type);
  st.m = { type, title, intro, roles: assignRoles(st, type), ready: {}, peek: {}, lastAct: {}, errors: 0, data: null, endsAt: 0, dur: 0 };
  st.phase = 'brief';
  st.phaseEnds = now + BRIEF_MS;
  st.event = { seq: st.event.seq + 1, type: 'brief' };
}

function startPlay(st, now) {
  const m = st.m;
  const n = Math.max(1, connectedIds(st).length);
  m.data = buildData(st, m.type, n);
  m.dur = Math.round(BASE_DUR[m.type] * LEVELS[st.cfg.level].mult) * 1000;
  m.startedAt = now;
  m.endsAt = now + m.dur;
  st.phase = 'play';
  st.event = { seq: st.event.seq + 1, type: 'go' };
}

function endMission(st, ok, now) {
  const m = st.m;
  const ratio = m.dur ? Math.max(0, m.endsAt - now) / m.dur : 0;
  const stars = ok ? (ratio >= 0.45 ? 3 : ratio >= 0.2 ? 2 : 1) : 0;
  m.ok = ok; m.stars = stars;
  st.results.push({ type: m.type, title: m.title, ok, stars, errors: m.errors });
  if (!ok) st.lives -= 1;
  st.phase = 'done';
  st.phaseEnds = now + DONE_MS;
  st.event = { seq: st.event.seq + 1, type: ok ? 'win' : 'fail' };
}

function finishGame(st) {
  st.over = true;
  st.phase = 'over';
  st.win = st.lives > 0;
  st.event = { seq: st.event.seq + 1, type: st.win ? 'victory' : 'defeat' };
}

function advance(st, now) {
  if (st.lives <= 0 || st.idx + 1 >= st.cfg.missions) { finishGame(st); return; }
  st.idx += 1;
  startBrief(st, now);
}

function penalize(st, now) {
  const m = st.m;
  m.errors += 1; st.errors += 1;
  m.endsAt -= PEN[m.type] * 1000;
  st.event = { seq: st.event.seq + 1, type: 'bad' };
  if (m.endsAt <= now) endMission(st, false, now);
}

/* ===================== règles d'accès ===================== */
function structBlock(st, m, pid) {
  if (m.type !== 'code' && m.type !== 'quiz') return null;
  const r = m.roles[pid];
  if (r.mech === 'fantome') return 'Tu es le Fantôme : tu ne peux rien toucher, guide les autres à la voix !';
  const bras = st.players.find(p => m.roles[p.id].mech === 'bras' && st.connected[p.id] !== false);
  if (bras && bras.id !== pid) return 'Seul(e) Le Bras peut valider : retrouve-le et guide-le !';
  return null;
}
function pressBlock(st, m, pid, now) {
  const b = structBlock(st, m, pid);
  if (b) return b;
  if (m.roles[pid].mech === 'lent') {
    const left = (m.lastAct[pid] || 0) + LENT_MS - now;
    if (left > 0) return `Prudent : encore ${Math.ceil(left / 1000)} s avant de pouvoir toucher.`;
  }
  return null;
}
const eligibleQuiz = (st, m) => st.players.filter(p => st.connected[p.id] !== false && !structBlock(st, m, p.id)).map(p => p.id);

function checkQuiz(st, now) {
  const m = st.m, d = m.data;
  const el = eligibleQuiz(st, m);
  if (!el.length) return;
  const ks = el.map(id => d.picks[id]);
  if (ks.some(k => k == null) || new Set(ks).size !== 1) return;
  if (ks[0] === d.answer) { endMission(st, true, now); return; }
  d.struck.push(ks[0]);
  d.picks = {};
  penalize(st, now);
}

function checkSync(st, now) {
  const m = st.m, d = m.data;
  const conn = connectedIds(st);
  if (!conn.length || !d.start) return;
  if (conn.every(id => d.taps[id])) {
    d.rounds += 1; d.start = 0; d.taps = {};
    st.event = { seq: st.event.seq + 1, type: 'ok' };
    if (d.rounds >= d.need) endMission(st, true, now);
  }
}

/* ===================== module ===================== */
module.exports = {
  id: 'mission',
  min: 2,
  max: 8,
  modes: ['coop'],
  needsTeams: 0,
  defaultConfig: { duree: 'normale', missions: 7, theme: 'mix', level: 'normal' },
  content: { VERBAL, MECH, STORIES, PHRASES, QUIZ, THEMES, LEVELS },

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const DUR = { courte: 5, normale: 7, longue: 9 };
    let duree = DUR[cfg.duree] ? cfg.duree : null;
    const m = Number(cfg.missions);
    if (!duree) duree = m === 5 ? 'courte' : m === 9 ? 'longue' : 'normale';
    // mémoire des contenus déjà joués (survit au « Rejouer » si le hub la repasse)
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    const ints = (a, max) => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < max).slice(-200) : []);
    const story = {};
    for (const t of Object.keys(STORIES)) story[t] = ints(sn.story && sn.story[t], STORIES[t].length);
    return {
      duree, missions: DUR[duree],
      theme: Object.keys(THEMES).includes(cfg.theme) ? cfg.theme : 'mix',
      level: Object.keys(LEVELS).includes(cfg.level) ? cfg.level : 'normal',
      _seen: { phrase: ints(sn.phrase, PHRASES.length), quiz: ints(sn.quiz, QUIZ.length), story },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.sanitizeConfig(config || {}), { mode: 'coop' });
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    const st = {
      cfg, players: list,
      byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      order: shuffle(list.map(p => p.id), rng),
      plan: planTypes(cfg.theme, cfg.missions, rng),
      idx: 0, lives: LEVELS[cfg.level].lives, maxLives: LEVELS[cfg.level].lives,
      results: [], errors: 0, seen: cfg._seen,
      event: { seq: 0, type: null }, over: false, win: null, phase: 'brief', phaseEnds: 0, m: null,
      _rng: rng,
    };
    startBrief(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    const m = st.m, a = action.a;
    if (a === 'ready') {
      if (st.phase !== 'brief') return { error: 'La mission a déjà commencé.' };
      m.ready[pid] = true;
      if (connectedIds(st).every(id => m.ready[id])) startPlay(st, now);
      return undefined;
    }
    if (st.phase !== 'play') return { error: 'Pas maintenant.' };
    const d = m.data;
    if (a === 'peek') {
      if (m.roles[pid].mech !== 'flash') return { error: 'Tu vois déjà tout ton indice.' };
      m.peek[pid] = now + PEEK_MS;
      return undefined;
    }
    if (m.type === 'sync') {
      if (a !== 'tap') return { error: 'Action inconnue.' };
      if (d.start && now - d.start > d.win) { d.start = 0; d.taps = {}; }
      if (!d.start) { d.start = now; d.taps = {}; }
      d.taps[pid] = 1;
      checkSync(st, now);
      return undefined;
    }
    const block = pressBlock(st, m, pid, now);
    if (m.type === 'code') {
      if (a !== 'digit' && a !== 'del') return { error: 'Action inconnue.' };
      if (block) return { error: block };
      if (a === 'del') { d.entered.pop(); m.lastAct[pid] = now; return undefined; }
      const dg = String(action.d == null ? '' : action.d);
      if (!/^[0-9]$/.test(dg)) return { error: 'Chiffre invalide.' };
      if (d.entered.length >= d.digits.length) return { error: 'Le code est complet.' };
      d.entered.push(Number(dg));
      m.lastAct[pid] = now;
      if (d.entered.length === d.digits.length) {
        if (d.entered.every((x, i) => x === d.digits[i])) endMission(st, true, now);
        else { d.entered = []; penalize(st, now); }
      }
      return undefined;
    }
    if (m.type === 'phrase') {
      if (a !== 'frag') return { error: 'Action inconnue.' };
      if (block) return { error: block };
      const j = Number(action.i);
      if (!Number.isInteger(j) || j < 0 || j >= d.chunks.length) return { error: 'Morceau inconnu.' };
      if (ownerOf(st, j) !== pid) return { error: 'Ce morceau est à un autre joueur.' };
      if (d.perm[j] < d.placed) return { error: 'Morceau déjà posé.' };
      m.lastAct[pid] = now;
      if (d.perm[j] === d.placed) {
        d.placed += 1;
        st.event = { seq: st.event.seq + 1, type: 'ok' };
        if (d.placed >= d.chunks.length) endMission(st, true, now);
      } else penalize(st, now);
      return undefined;
    }
    if (m.type === 'order') {
      if (a !== 'num') return { error: 'Action inconnue.' };
      if (block) return { error: block };
      const v = Number(action.v);
      const j = d.items.indexOf(v);
      if (j < 0) return { error: 'Nombre inconnu.' };
      if (ownerOf(st, j) !== pid) return { error: 'Ce nombre est à un autre joueur.' };
      if (d.played.includes(v)) return { error: 'Déjà joué.' };
      m.lastAct[pid] = now;
      const min = d.nums.find(x => !d.played.includes(x));
      if (v === min) {
        d.played.push(v);
        st.event = { seq: st.event.seq + 1, type: 'ok' };
        if (d.played.length >= d.nums.length) endMission(st, true, now);
      } else penalize(st, now);
      return undefined;
    }
    // quiz
    if (a !== 'pick') return { error: 'Action inconnue.' };
    if (block) return { error: block };
    const i = Number(action.i);
    if (!Number.isInteger(i) || i < 0 || i > 3) return { error: 'Choix inconnu.' };
    if (d.struck.includes(i)) return { error: 'Cette réponse est déjà barrée.' };
    m.lastAct[pid] = now;
    if (d.picks[pid] === i) delete d.picks[pid]; else d.picks[pid] = i;
    checkQuiz(st, now);
    return undefined;
  },

  tick(st, now) {
    if (st.over) return false;
    if (st.phase === 'brief') {
      if (now >= st.phaseEnds) { startPlay(st, now); return true; }
      return false;
    }
    if (st.phase === 'done') {
      if (now >= st.phaseEnds) { advance(st, now); return true; }
      return false;
    }
    const m = st.m;
    let changed = false;
    for (const id of Object.keys(m.peek)) if (m.peek[id] && now >= m.peek[id]) { m.peek[id] = 0; changed = true; }
    if (m.type === 'sync' && m.data.start && now - m.data.start > m.data.win) {
      m.data.start = 0; m.data.taps = {};
      penalize(st, now);
      changed = true;
    }
    if (st.phase === 'play' && now >= m.endsAt) { endMission(st, false, now); changed = true; }
    return changed;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    if (st.over || !st.m) return;
    if (st.phase === 'brief') {
      if (connectedIds(st).length && connectedIds(st).every(id => st.m.ready[id])) startPlay(st, now);
    } else if (st.phase === 'play') {
      if (st.m.type === 'quiz') checkQuiz(st, now);
      if (st.m.type === 'sync') checkSync(st, now);
    }
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const m = st.m;
    const stars = st.results.reduce((s, r) => s + r.stars, 0);
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.idx}-${st.phase}`,
      idx: Math.min(st.idx + 1, st.cfg.missions), total: st.cfg.missions,
      lives: Math.max(0, st.lives), maxLives: st.maxLives,
      stars, maxStars: st.cfg.missions * 3,
      level: st.cfg.level, theme: st.cfg.theme,
      results: st.results.map(r => ({ type: r.type, ok: r.ok, stars: r.stars })),
      event: { seq: st.event.seq, type: st.event.type },
      connectedCount: connectedIds(st).length,
    };
    if (m && !st.over) {
      v.mission = { type: m.type, label: TYPE_LABEL[m.type], icon: TYPE_ICON[m.type], title: m.title, intro: m.intro, goal: GOALS[m.type] };
      v.endsAt = st.phase === 'play' ? m.endsAt : st.phase === 'over' ? 0 : st.phaseEnds;
      v.dur = st.phase === 'play' ? m.dur : st.phase === 'brief' ? BRIEF_MS : DONE_MS;
      v.errors = m.errors;
      v.players = st.players.map(p => ({ id: p.id, connected: st.connected[p.id] !== false }));
      if (st.phase === 'brief') {
        v.brief = { ready: connectedIds(st).filter(id => m.ready[id]).length, total: connectedIds(st).length, readyIds: st.players.filter(p => m.ready[p.id]).map(p => p.id) };
      }
      if (st.phase === 'play') v.pub = publicState(st);
      if (st.phase === 'done') {
        v.outcome = {
          ok: !!m.ok, stars: m.stars, errors: m.errors, solution: solutionText(m),
          reveal: st.players.map(p => ({ id: p.id, verbal: roleOut(verbalById(m.roles[p.id].verbal)), mech: roleOut(m.roles[p.id].mech && MECH[m.roles[p.id].mech]) })),
        };
        if (m.type === 'phrase') v.pub = publicState(st);
      }
      if (pid != null && st.byId[pid]) {
        const r = m.roles[pid];
        v.me = { verbal: roleOut(verbalById(r.verbal)), mech: roleOut(r.mech && MECH[r.mech]), ready: !!m.ready[pid] };
        if (st.phase === 'play') {
          const block = structBlock(st, m, pid);
          v.me.can = !block;
          v.me.blockMsg = block || '';
          v.me.cdUntil = r.mech === 'lent' ? (m.lastAct[pid] || 0) + LENT_MS : 0;
          const peeking = (m.peek[pid] || 0) > now;
          v.me.peekUntil = peeking ? m.peek[pid] : 0;
          const sec = secretFor(st, pid);
          if (sec) {
            if (r.mech === 'flash' && !peeking) { v.me.hidden = true; v.me.secretKind = sec.kind; }
            else v.me.secret = sec;
          }
          if (m.type === 'quiz') v.me.pick = m.data.picks[pid] == null ? null : m.data.picks[pid];
          if (m.type === 'sync') v.me.tapped = !!(m.data.start && m.data.taps[pid]);
        }
      }
    }
    if (st.over) {
      const ok = st.results.filter(r => r.ok).length;
      const ratio = stars / (st.cfg.missions * 3);
      v.result = {
        win: !!st.win,
        title: st.win ? (ratio >= 0.8 ? 'Mission accomplie, brillamment !' : 'Mission accomplie !') : 'Mission échouée…',
        subtitle: st.win
          ? `${ok}/${st.cfg.missions} missions réussies, ${stars} étoiles sur ${st.cfg.missions * 3}.`
          : `L'équipe a épuisé ses vies après ${st.results.length} mission(s). Courage, on retente !`,
        ranking: [],
        stats: [
          { label: 'Missions réussies', value: `${ok}/${st.cfg.missions}` },
          { label: 'Étoiles', value: `${stars}/${st.cfg.missions * 3}` },
          { label: 'Erreurs', value: st.errors },
          { label: 'Vies restantes', value: `${Math.max(0, st.lives)}/${st.maxLives}` },
        ],
      };
    }
    return v;
  },
};

function solutionText(m) {
  const d = m.data;
  if (!d) return '';
  if (m.type === 'code') return d.digits.join(' ');
  if (m.type === 'phrase') return d.text;
  if (m.type === 'quiz') return d.choices[d.answer];
  return '';
}

/** Données publiques (écran commun) : jamais les secrets non encore révélés. */
function publicState(st) {
  const m = st.m, d = m.data;
  if (m.type === 'code') return { len: d.digits.length, entered: d.entered.slice() };
  if (m.type === 'phrase') {
    const placed = d.chunks.slice(0, d.placed);
    return { cat: d.cat, slots: d.chunks.length, placed };
  }
  if (m.type === 'order') return { total: d.nums.length, played: d.played.slice() };
  if (m.type === 'quiz') {
    const counts = [0, 0, 0, 0];
    Object.keys(d.picks).forEach(id => { counts[d.picks[id]]++; });
    return { q: d.q, choices: d.choices.slice(), struck: d.struck.slice(), counts, voted: Object.keys(d.picks).length, eligible: eligibleQuiz(st, m).length };
  }
  const conn = connectedIds(st);
  return { rounds: d.rounds, need: d.need, win: d.win, active: !!d.start, startedAt: d.start || 0, taps: conn.filter(id => d.taps[id]).length, conn: conn.length };
}

/** Secret privé d'un joueur pour la mission en cours. */
function secretFor(st, pid) {
  const m = st.m, d = m.data;
  if (m.type === 'code') {
    const items = mineOf(st, pid, d.digits.length).map(i => ({ i: i + 1, d: d.digits[i] }));
    return items.length ? { kind: 'code', items } : { kind: 'none' };
  }
  if (m.type === 'phrase') {
    const frags = mineOf(st, pid, d.chunks.length).map(j => ({ i: j, t: d.chunks[d.perm[j]], done: d.perm[j] < d.placed }));
    return frags.length ? { kind: 'phrase', cat: d.cat, frags } : { kind: 'none' };
  }
  if (m.type === 'order') {
    const nums = mineOf(st, pid, d.items.length).map(j => ({ v: d.items[j], done: d.played.includes(d.items[j]) }));
    return nums.length ? { kind: 'order', nums } : { kind: 'none' };
  }
  if (m.type === 'quiz') {
    const hints = mineOf(st, pid, d.hints.length).map(j => ({ t: `« ${d.choices[d.hints[j]]} » n'est PAS la bonne réponse.` }));
    return hints.length ? { kind: 'quiz', hints } : { kind: 'none' };
  }
  return null;
}

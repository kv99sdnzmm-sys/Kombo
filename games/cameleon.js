'use strict';
/**
 * LE CAMÉLÉON — mini-défis (culture, devinettes, réflexes) dont la RÈGLE GLOBALE change toutes les quelques questions.
 * Tout le monde répond en même temps sur son téléphone ; score individuel.
 *
 * Règles : normal | miroir (taper la case opposée) | lent (le plus lent gagne) | double | premier (interdit de répondre
 * le premier) | rafle (seul le plus rapide à répondre juste marque) | risque (faux = pénalité).
 * Phases : rule -> ask -> reveal -> (rule ->) ask ... -> over
 * Action : { a:'pick', i:0..3 }
 */

// ---------------------------------------------------------------------------------------------------
// CONTENU : [question, BONNE réponse, faux1, faux2, faux3, catégorie]
// ---------------------------------------------------------------------------------------------------
const CULTURE = [
  ['Quelle est la capitale de l\'Australie ?', 'Canberra', 'Sydney', 'Melbourne', 'Perth', 'Géo'],
  ['Quel est le plus grand océan du monde ?', 'Pacifique', 'Atlantique', 'Indien', 'Arctique', 'Géo'],
  ['Quel fleuve traverse Paris ?', 'La Seine', 'La Loire', 'Le Rhône', 'La Garonne', 'Géo'],
  ['Quel est le plus haut sommet d\'Europe de l\'Ouest ?', 'Le mont Blanc', 'Le Cervin', 'L\'Etna', 'Le Mulhacén', 'Géo'],
  ['Dans quel pays se trouve la ville de Marrakech ?', 'Maroc', 'Tunisie', 'Égypte', 'Algérie', 'Géo'],
  ['Quelle est la capitale du Canada ?', 'Ottawa', 'Toronto', 'Montréal', 'Vancouver', 'Géo'],
  ['Quel pays a la forme d\'une botte ?', 'L\'Italie', 'L\'Espagne', 'La Grèce', 'Le Portugal', 'Géo'],
  ['Quel est le plus grand désert chaud du monde ?', 'Le Sahara', 'Le Gobi', 'Le Kalahari', 'L\'Atacama', 'Géo'],
  ['Combien y a-t-il de continents (modèle courant) ?', '7', '5', '6', '8', 'Géo'],
  ['Quelle mer sépare l\'Europe de l\'Afrique ?', 'La Méditerranée', 'La mer Noire', 'La mer Rouge', 'La Baltique', 'Géo'],
  ['Quelle planète est la plus proche du Soleil ?', 'Mercure', 'Vénus', 'Mars', 'Jupiter', 'Science'],
  ['Quel gaz respirons-nous pour vivre ?', 'L\'oxygène', 'L\'azote', 'L\'hélium', 'Le gaz carbonique', 'Science'],
  ['Quelle est la formule chimique de l\'eau ?', 'H2O', 'CO2', 'O2', 'NaCl', 'Science'],
  ['Combien d\'os compte, environ, le corps humain adulte ?', '206', '106', '306', '412', 'Science'],
  ['Quel est le plus grand mammifère du monde ?', 'La baleine bleue', 'L\'éléphant d\'Afrique', 'Le cachalot', 'La girafe', 'Science'],
  ['Quelle planète est surnommée la planète rouge ?', 'Mars', 'Jupiter', 'Saturne', 'Mercure', 'Science'],
  ['À quelle température l\'eau bout-elle (en °C, au niveau de la mer) ?', '100', '90', '120', '80', 'Science'],
  ['Quel organe pompe le sang dans le corps ?', 'Le cœur', 'Le foie', 'Les poumons', 'Le rein', 'Science'],
  ['Quel animal produit le miel ?', 'L\'abeille', 'La guêpe', 'Le frelon', 'Le bourdon', 'Science'],
  ['Qui a peint « La Joconde » ?', 'Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli', 'Art'],
  ['Qui a écrit « Les Misérables » ?', 'Victor Hugo', 'Émile Zola', 'Alexandre Dumas', 'Balzac', 'Art'],
  ['Quel compositeur a écrit « La Flûte enchantée » ?', 'Mozart', 'Beethoven', 'Bach', 'Chopin', 'Art'],
  ['Quel peintre a coupé une partie de son oreille ?', 'Van Gogh', 'Monet', 'Picasso', 'Dalí', 'Art'],
  ['Dans quelle ville se trouve le musée du Louvre ?', 'Paris', 'Lyon', 'Rome', 'Bruxelles', 'Art'],
  ['Qui a écrit « Le Petit Prince » ?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Albert Camus', 'Marcel Pagnol', 'Art'],
  ['Combien de cordes a une guitare classique ?', '6', '4', '5', '8', 'Art'],
  ['Quel héros porte un masque et une cape et vit à Gotham ?', 'Batman', 'Superman', 'Spider-Man', 'Iron Man', 'Cinéma'],
  ['Quel film d\'animation met en scène un poisson-clown nommé Nemo ?', 'Le Monde de Nemo', 'Shrek', 'Là-haut', 'Cars', 'Cinéma'],
  ['Comment s\'appelle le sorcier à lunettes de J.K. Rowling ?', 'Harry Potter', 'Merlin', 'Gandalf', 'Dumbledore', 'Cinéma'],
  ['Quel réalisateur a signé « Titanic » ?', 'James Cameron', 'Steven Spielberg', 'Ridley Scott', 'Tim Burton', 'Cinéma'],
  ['Quelle princesse Disney perd une pantoufle de verre ?', 'Cendrillon', 'Belle', 'Raiponce', 'Ariel', 'Cinéma'],
  ['Quel roi de France était surnommé le Roi-Soleil ?', 'Louis XIV', 'Louis XVI', 'François Ier', 'Henri IV', 'Histoire'],
  ['En quelle année a eu lieu la prise de la Bastille ?', '1789', '1492', '1815', '1914', 'Histoire'],
  ['Quel peuple a construit les pyramides de Gizeh ?', 'Les Égyptiens', 'Les Romains', 'Les Mayas', 'Les Grecs', 'Histoire'],
  ['Qui fut le premier homme à marcher sur la Lune ?', 'Neil Armstrong', 'Buzz Aldrin', 'Youri Gagarine', 'John Glenn', 'Histoire'],
  ['En quelle année l\'être humain a-t-il posé le pied sur la Lune ?', '1969', '1959', '1975', '1981', 'Histoire'],
  ['Quelle reine d\'Angleterre a régné plus de 70 ans ?', 'Élisabeth II', 'Victoria', 'Élisabeth Ire', 'Marie Tudor', 'Histoire'],
  ['De quel pays vient le sport du sumo ?', 'Japon', 'Chine', 'Corée du Sud', 'Thaïlande', 'Sport'],
  ['Combien de joueurs composent une équipe de football sur le terrain ?', '11', '9', '10', '12', 'Sport'],
  ['Dans quel sport utilise-t-on un volant ?', 'Le badminton', 'Le tennis', 'Le squash', 'Le ping-pong', 'Sport'],
  ['Tous les combien d\'années ont lieu les Jeux olympiques d\'été ?', '4 ans', '2 ans', '3 ans', '5 ans', 'Sport'],
  ['Quel pays a remporté la Coupe du monde de football 2018 ?', 'La France', 'La Croatie', 'Le Brésil', 'L\'Allemagne', 'Sport'],
  ['De quel pays vient la pizza ?', 'L\'Italie', 'La Grèce', 'L\'Espagne', 'La France', 'Gastronomie'],
  ['Quel fruit est à la base du guacamole ?', 'L\'avocat', 'La banane', 'La mangue', 'La courgette', 'Gastronomie'],
  ['Quel fromage est traditionnellement utilisé dans la fondue savoyarde ?', 'Le beaufort', 'Le roquefort', 'Le chèvre', 'La mozzarella', 'Gastronomie'],
  ['Quelle céréale sert à fabriquer le pain ?', 'Le blé', 'Le riz', 'Le maïs', 'L\'avoine', 'Gastronomie'],
  ['De quel pays vient le sushi ?', 'Japon', 'Chine', 'Vietnam', 'Corée', 'Gastronomie'],
  ['Quel est l\'ingrédient principal de la raclette ?', 'Le fromage', 'La pomme de terre', 'Le jambon', 'Le pain', 'Gastronomie'],
  ['Combien de minutes dure une heure ?', '60', '50', '100', '30', 'Vie'],
  ['Quelle couleur obtient-on en mélangeant bleu et jaune ?', 'Vert', 'Orange', 'Violet', 'Marron', 'Vie'],
  ['Combien y a-t-il de jours dans une année bissextile ?', '366', '365', '364', '367', 'Vie'],
  ['Quel est le mot « bonjour » en anglais ?', 'Hello', 'Goodbye', 'Thanks', 'Please', 'Vie'],
];

const DEVIN = [
  ['Je monte mais ne descends jamais. Qui suis-je ?', 'L\'âge', 'Le ballon', 'La fumée', 'Le soleil'],
  ['Plus on m\'enlève, plus je grandis. Qui suis-je ?', 'Un trou', 'Une dette', 'Une ombre', 'Un puits'],
  ['J\'ai des villes mais pas de maisons, des fleuves mais pas d\'eau. Qui suis-je ?', 'Une carte', 'Un rêve', 'Un tableau', 'Un désert'],
  ['Je suis toujours devant toi mais tu ne peux pas me voir. Qui suis-je ?', 'L\'avenir', 'Ton nez', 'Un mur', 'Le brouillard'],
  ['On me brise sans jamais me toucher. Qui suis-je ?', 'Un secret', 'Un verre', 'Une vague', 'Un miroir'],
  ['J\'ai un cou mais pas de tête. Qui suis-je ?', 'Une bouteille', 'Une chemise vide', 'Une girafe', 'Une lampe'],
  ['Plus il y en a, moins on voit. Qu\'est-ce que c\'est ?', 'L\'obscurité', 'Le sable', 'La lumière', 'Le vent'],
  ['Qu\'est-ce qui a quatre pattes le matin, deux à midi et trois le soir ?', 'L\'être humain', 'Le chien', 'La chaise', 'Le chat'],
  ['Je parle toutes les langues sans jamais avoir appris. Qui suis-je ?', 'L\'écho', 'Le perroquet', 'La radio', 'Le vent'],
  ['Qu\'est-ce qui appartient à vous mais que les autres utilisent plus que vous ?', 'Votre prénom', 'Votre voiture', 'Votre brosse', 'Votre argent'],
  ['J\'ai des aiguilles mais ne pique pas. Qui suis-je ?', 'Une horloge', 'Un sapin', 'Un hérisson', 'Une couturière'],
  ['Qu\'est-ce qui court sans jamais avoir de jambes ?', 'L\'eau', 'Un lièvre', 'Un cheval', 'Un train'],
  ['Qu\'est-ce qui est plein de trous mais retient quand même l\'eau ?', 'Une éponge', 'Une passoire', 'Un filet', 'Un tamis'],
  ['Quel mois de l\'année a 28 jours ?', 'Tous', 'Février seulement', 'Aucun', 'Janvier'],
  ['Si tu as 3 pommes et que tu en prends 2, combien en as-tu ?', '2', '1', '3', '5'],
  ['Combien de fois peut-on soustraire 5 de 25 ?', 'Une seule', 'Cinq', 'Quatre', 'Zéro'],
  ['Qu\'est-ce qui est à toi, mais que tout le monde utilise pour t\'appeler ?', 'Ton nom', 'Ton téléphone', 'Ta voix', 'Ta sonnette'],
  ['Qu\'est-ce qui a un œil mais ne voit pas ?', 'Une aiguille', 'Un cyclone', 'Une patate', 'Un œuf'],
  ['Je suis léger comme une plume, pourtant le plus fort ne peut me tenir plus de quelques minutes. Qui suis-je ?', 'Le souffle', 'Un nuage', 'Un cheveu', 'Un secret'],
  ['Qu\'est-ce qui passe à travers la vitre sans la briser ?', 'La lumière', 'Un caillou', 'Le froid', 'Une mouche'],
  ['Qu\'est-ce qui a des dents mais ne mord pas ?', 'Un peigne', 'Un chien', 'Un crocodile', 'Un lacet'],
  ['Qu\'est-ce qui a un lit mais ne dort jamais ?', 'Une rivière', 'Un hôtel', 'Un ours', 'Un hamac'],
  ['Que peut-on garder après l\'avoir donné ?', 'Sa parole', 'Un cadeau', 'Un livre', 'Un bonbon'],
  ['Qu\'est-ce qui est blanc, froid et tombe en hiver ?', 'La neige', 'La pluie', 'Le brouillard', 'La rosée'],
  ['Qu\'est-ce qui mouille en séchant ?', 'Une serviette', 'Un parapluie', 'Un lac', 'Une éponge sèche'],
  ['Quel est le contraire de « jamais » ?', 'Toujours', 'Parfois', 'Souvent', 'Rarement'],
  ['Qu\'est-ce qui tombe sans jamais se blesser ?', 'La nuit', 'Un enfant', 'Une feuille morte', 'Un château'],
  ['Qu\'est-ce qui a deux roues et des pédales ?', 'Un vélo', 'Une moto', 'Un scooter', 'Un fauteuil'],
  ['Je suis rond, je rebondis et on me tape dessus. Qui suis-je ?', 'Un ballon', 'Une pomme', 'Un tambour', 'Une horloge'],
  ['Qu\'est-ce qui est plus léger : un kilo de plumes ou un kilo de plomb ?', 'Ils pèsent pareil', 'Les plumes', 'Le plomb', 'Ça dépend du vent'],
  ['Combien font 2 + 2 × 2 ?', '6', '8', '4', '10'],
  ['Quel nombre est le double de la moitié de 8 ?', '8', '4', '16', '2'],
  ['Qu\'est-ce qui vole sans ailes ?', 'Le temps', 'Un avion', 'Un papillon', 'Un oiseau'],
  ['Qu\'est-ce qu\'on peut entendre mais jamais toucher ?', 'Un son', 'Un nuage', 'Une odeur', 'Le froid'],
  ['Je suis dans le ciel, la nuit, et je change de forme chaque jour. Qui suis-je ?', 'La Lune', 'Une étoile', 'Un avion', 'Un nuage'],
  ['Qu\'est-ce qui commence par E, finit par E et ne contient qu\'une lettre ?', 'Une enveloppe', 'Une école', 'Une épée', 'Une étoile'],
  ['Qu\'est-ce qui se casse dès qu\'on prononce son nom ?', 'Le silence', 'Un verre', 'Un œuf', 'Une promesse en or'],
  ['Qu\'est-ce qui a une tête, un pied, mais pas de corps ?', 'Un lit', 'Un clou', 'Une allumette', 'Un champignon'],
  ['Plus on en a, moins on dort ?', 'Des soucis', 'Des oreillers', 'Des rêves', 'Des chaussettes'],
  ['Qu\'est-ce qui peut remplir une pièce sans prendre de place ?', 'La lumière', 'Un meuble', 'Un ballon', 'Une armoire'],
  ['Quel animal est surnommé le roi de la jungle ?', 'Le lion', 'Le tigre', 'L\'éléphant', 'Le gorille'],
  ['Qu\'est-ce qui a douze mois, trois cent soixante-cinq jours et ne vit qu\'une fois ?', 'Une année', 'Un calendrier', 'Un siècle', 'Une semaine'],
  ['Quel est le plus petit nombre premier ?', '2', '1', '3', '0'],
  ['Quelle lettre vient après le M dans l\'alphabet ?', 'N', 'L', 'O', 'P'],
];

const COLORS = [['Rouge', '#ff4d5e'], ['Bleu', '#1fa2ff'], ['Vert', '#3ddc4a'], ['Jaune', '#ffd23f'], ['Violet', '#a66bff'], ['Orange', '#ff8a2a']];
const EMOJIS = ['⭐', '🍎', '🐟', '🎈', '🔔', '🍀', '🚀', '🍩'];
const WORDSETS = [
  { rule: 'Lequel est un fruit ?', yes: ['Pomme', 'Cerise', 'Kiwi', 'Prune', 'Melon', 'Ananas', 'Citron'], no: ['Carotte', 'Poireau', 'Navet', 'Radis', 'Chou', 'Céleri', 'Haricot'] },
  { rule: 'Lequel est un animal ?', yes: ['Renard', 'Lynx', 'Cygne', 'Morse', 'Panda', 'Lama', 'Puma'], no: ['Fauteuil', 'Marteau', 'Tuile', 'Stylo', 'Carton', 'Balai', 'Cintre'] },
  { rule: 'Lequel est une ville ?', yes: ['Lyon', 'Nantes', 'Rome', 'Lille', 'Tokyo', 'Berne', 'Oslo'], no: ['Rhône', 'Alpes', 'Corse', 'Loire', 'Seine', 'Jura', 'Vosges'] },
  { rule: 'Lequel est un instrument de musique ?', yes: ['Flûte', 'Harpe', 'Tuba', 'Banjo', 'Cymbale', 'Violon', 'Piano'], no: ['Rateau', 'Tablier', 'Cuillère', 'Thermos', 'Ciseaux', 'Plumeau', 'Cadre'] },
];

const RULES = {
  normal: { name: 'Règle classique', icon: '🟢', text: 'Répondez juste, et vite : plus vous êtes rapide, plus vous marquez.' },
  miroir: { name: 'Réponses inversées', icon: '🪞', text: 'Ne touchez PAS la bonne réponse : touchez la case OPPOSÉE (A↔D, B↔C).' },
  lent: { name: 'Le plus lent gagne', icon: '🐌', text: 'Une bonne réponse, oui — mais le plus LENT à répondre juste rafle le plus de points !' },
  double: { name: 'Double points', icon: '✨', text: 'Tout ce que vous marquez est doublé. Sauf l\'erreur : elle ne rapporte rien.' },
  premier: { name: 'Interdit de répondre le premier', icon: '🚫', text: 'Le premier qui répond perd ses points et prend une pénalité. Patience…' },
  rafle: { name: 'Winner takes all', icon: '⚡', text: 'Seul le premier à répondre JUSTE marque. Une erreur vous bloque.' },
  risque: { name: 'Pari risqué', icon: '🎲', text: 'Bonne réponse : gros bonus. Mauvaise : vous perdez des points.' },
};
const RULE_IDS = Object.keys(RULES).filter(r => r !== 'normal');

const LENGTHS = {
  short: { questions: 12, chunk: 3 },
  normal: { questions: 18, chunk: 3 },
  long: { questions: 28, chunk: 4 },
};
const PACKS = ['mix', 'culture', 'devinette', 'reflexe'];
const CHAOS = { calm: 1.34, normal: 1, wild: 0.67 }; // multiplicateur de taille de bloc
const RULE_MS = 5000;
const REVEAL_MS = 4500;
const Q_MS = { culture: 16000, devin: 20000, reflex: 9000 };

// ---------------------------------------------------------------------------------------------------
const DEFAULTS = { pack: 'mix', length: 'normal', chaos: 'normal', questions: 18 };

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const rint = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

function qcm(row, kind, rng) {
  const choices = shuffle(row.slice(1, 5), rng);
  return { kind, cat: row[5] || 'Devinette', text: row[0], choices: choices.map(t => ({ t })), ans: choices.indexOf(row[1]) };
}

function reflexQ(rng) {
  const t = Math.floor(rng() * 6);
  if (t === 0) { // Stroop : couleur de l'encre
    const picks = shuffle(COLORS, rng).slice(0, 4);
    const ink = picks[Math.floor(rng() * 4)];
    let word = picks[Math.floor(rng() * 4)];
    if (word === ink) word = picks[(picks.indexOf(ink) + 1) % 4];
    return { kind: 'reflex', cat: 'Réflexe', text: 'Touche la COULEUR DE L\'ENCRE (pas le mot !)', big: word[0].toUpperCase(), bigColor: ink[1], choices: picks.map(c => ({ t: c[0], color: c[1] })), ans: picks.indexOf(ink) };
  }
  if (t === 1) { // calcul
    const a = rint(rng, 4, 19), b = rint(rng, 3, 12), op = rng() < 0.5 ? '+' : '−';
    const r = op === '+' ? a + b : a - b;
    const set = new Set([r]);
    while (set.size < 4) set.add(r + rint(rng, -4, 4));
    const arr = shuffle(Array.from(set), rng);
    return { kind: 'reflex', cat: 'Calcul', text: 'Calcule vite !', big: a + ' ' + op + ' ' + b, choices: arr.map(n => ({ t: String(n) })), ans: arr.indexOf(r) };
  }
  if (t === 2) { // plus grand
    const set = new Set();
    while (set.size < 4) set.add(rint(rng, 11, 99));
    const arr = shuffle(Array.from(set), rng);
    const mx = Math.max.apply(null, arr);
    return { kind: 'reflex', cat: 'Réflexe', text: 'Touche le PLUS GRAND nombre', choices: arr.map(n => ({ t: String(n) })), ans: arr.indexOf(mx) };
  }
  if (t === 3) { // compter
    const e = EMOJIS[Math.floor(rng() * EMOJIS.length)], n = rint(rng, 4, 12);
    const set = new Set([n]);
    while (set.size < 4) { const x = n + rint(rng, -3, 3); if (x > 0) set.add(x); }
    const arr = shuffle(Array.from(set), rng);
    const other = EMOJIS.filter(x => x !== e);
    const cells = [];
    for (let i = 0; i < n; i++) cells.push(e);
    for (let i = 0; i < rint(rng, 3, 6); i++) cells.push(other[Math.floor(rng() * other.length)]);
    return { kind: 'reflex', cat: 'Compte', text: 'Combien de ' + e + ' ?', big: shuffle(cells, rng).join(' '), small: true, choices: arr.map(x => ({ t: String(x) })), ans: arr.indexOf(n) };
  }
  if (t === 4) { // suite
    const s = rint(rng, 1, 9), d = rint(rng, 2, 7);
    const r = s + 4 * d;
    const set = new Set([r]);
    while (set.size < 4) { const x = r + rint(rng, -d, d + 2); if (x !== s + 3 * d) set.add(x); }
    const arr = shuffle(Array.from(set), rng);
    return { kind: 'reflex', cat: 'Suite', text: 'Quel nombre vient après ?', big: [s, s + d, s + 2 * d, s + 3 * d].join(' · ') + ' · ?', choices: arr.map(x => ({ t: String(x) })), ans: arr.indexOf(r) };
  }
  const ws = WORDSETS[Math.floor(rng() * WORDSETS.length)]; // intrus de catégorie
  const yes = ws.yes[Math.floor(rng() * ws.yes.length)];
  const nos = shuffle(ws.no, rng).slice(0, 3);
  const arr = shuffle([yes].concat(nos), rng);
  return { kind: 'reflex', cat: 'Réflexe', text: ws.rule, choices: arr.map(x => ({ t: x })), ans: arr.indexOf(yes) };
}

function buildDeck(cfg, rng, seen) {
  const n = cfg.questions;
  const cult = shuffle(CULTURE.map((r, i) => [r, 'c' + i]).filter(x => !seen.has(x[1])), rng);
  const dev = shuffle(DEVIN.map((r, i) => [r, 'd' + i]).filter(x => !seen.has(x[1])), rng);
  let cultAll = cult.length >= 4 ? cult : shuffle(CULTURE.map((r, i) => [r, 'c' + i]), rng);
  let devAll = dev.length >= 4 ? dev : shuffle(DEVIN.map((r, i) => [r, 'd' + i]), rng);
  const deck = [];
  const kinds = [];
  for (let i = 0; i < n; i++) {
    let k;
    if (cfg.pack === 'culture') k = 'culture';
    else if (cfg.pack === 'devinette') k = i % 4 === 3 ? 'reflex' : 'devin';
    else if (cfg.pack === 'reflexe') k = i % 5 === 4 ? 'devin' : 'reflex';
    else k = ['culture', 'reflex', 'devin', 'culture', 'reflex', 'devin'][i % 6];
    kinds.push(k);
  }
  // l'ordre des types est lui-même mélangé pour que deux parties ne se ressemblent pas
  const ks = shuffle(kinds, rng);
  for (const k of ks) {
    if (k === 'culture') { const e = cultAll.shift() || [CULTURE[Math.floor(rng() * CULTURE.length)], null]; deck.push(Object.assign(qcm(e[0], 'culture', rng), { id: e[1] })); }
    else if (k === 'devin') { const e = devAll.shift() || [DEVIN[Math.floor(rng() * DEVIN.length)], null]; deck.push(Object.assign(qcm(e[0], 'devin', rng), { id: e[1] })); }
    else deck.push(reflexQ(rng));
  }
  return deck;
}

function buildRules(cfg, rng) {
  const n = cfg.questions, base = LENGTHS[cfg.length].chunk * CHAOS[cfg.chaos];
  const seq = [];
  let bag = [], prev = 'normal';
  const nextRule = () => {
    if (!bag.length) bag = shuffle(RULE_IDS, rng);
    let r = bag.pop();
    if (r === prev) { bag.unshift(r); r = bag.pop(); }
    return r;
  };
  seq.push('normal'); // première règle : classique, pour apprendre l'interface
  let len = Math.max(2, Math.round(base));
  let i = 0;
  const chunks = [];
  while (i < n) { const l = Math.max(1, Math.min(len + (rng() < 0.4 ? rint(rng, -1, 1) : 0), n - i)); chunks.push(l); i += l; }
  const rules = ['normal'];
  for (let c = 1; c < chunks.length; c++) {
    const r = nextRule(); rules.push(r); prev = r;
  }
  // finale : double points
  if (chunks.length > 1) { if (rules[rules.length - 1] !== 'double') { rules[rules.length - 1] = 'double'; } if (rules.length > 2 && rules[rules.length - 2] === 'double') rules[rules.length - 2] = 'risque'; }
  return { chunks, rules };
}

function startQuestion(st, now) {
  const q = st.deck[st.qi];
  st.phase = 'ask';
  st.answers = {};
  st.seq = 0;
  st.dur = Q_MS[q.kind];
  st.endsAt = now + st.dur;
  st.startedAt = now;
}

function nextStep(st, now) {
  st.qi += 1;
  if (st.qi >= st.deck.length) { st.over = true; st.phase = 'over'; st.endsAt = 0; return; }
  if (st.chunkLeft <= 0) {
    st.chunkIdx += 1;
    st.chunkLeft = st.chunks[st.chunkIdx];
    st.rule = st.rules[st.chunkIdx];
    st.ruleNo += 1;
    st.phase = 'rule'; st.dur = RULE_MS; st.endsAt = now + RULE_MS;
    return;
  }
  startQuestion(st, now);
}

const online = st => st.ids.filter(id => st.connected[id] !== false);
const target = (st, q) => (st.rule === 'miroir' ? 3 - q.ans : q.ans);

/** Calcule les points de la question courante. */
function resolve(st, now) {
  const q = st.deck[st.qi];
  const ordered = Object.keys(st.answers).sort((a, b) => st.answers[a].seq - st.answers[b].seq);
  const deltas = {};
  for (const id of st.ids) deltas[id] = 0;
  const good = id => st.answers[id].i === target(st, q);
  const bonus = id => Math.round(50 * Math.max(0, 1 - (st.answers[id].t - st.startedAt) / st.dur));
  const rule = st.rule;
  const corrects = ordered.filter(good);
  if (rule === 'lent') {
    const slow = corrects.slice().reverse(); // le plus lent d'abord
    slow.forEach((id, k) => { deltas[id] = Math.max(60, 160 - 30 * k); });
  } else if (rule === 'rafle') {
    if (corrects.length) deltas[corrects[0]] = 250;
  } else if (rule === 'premier') {
    for (const id of corrects) deltas[id] = 100 + bonus(id);
    if (ordered.length && online(st).length > 1) deltas[ordered[0]] = -50;
  } else if (rule === 'risque') {
    for (const id of ordered) deltas[id] = good(id) ? 150 + bonus(id) : -75;
  } else {
    const mult = rule === 'double' ? 2 : 1;
    for (const id of corrects) deltas[id] = (100 + bonus(id)) * mult;
  }
  for (const id of st.ids) {
    const before = st.scores[id];
    st.scores[id] = Math.max(0, before + deltas[id]);
    deltas[id] = st.scores[id] - before;
    if (st.answers[id]) { st.stats[id].answered += 1; if (good(id)) { st.stats[id].right += 1; } }
  }
  st.reveal = { ans: q.ans, target: target(st, q), deltas, order: ordered, picks: Object.fromEntries(ordered.map(id => [id, st.answers[id].i])) };
  st.phase = 'reveal'; st.dur = REVEAL_MS; st.endsAt = now + REVEAL_MS;
  st.chunkLeft -= 1;
}

function stepOnce(st, now) {
  if (st.over) return false;
  if (st.phase === 'rule') { if (now >= st.endsAt) { startQuestion(st, now); return true; } return false; }
  if (st.phase === 'ask') {
    const conn = online(st);
    const all = conn.length > 0 && conn.every(id => st.answers[id]);
    const won = st.rule === 'rafle' && Object.keys(st.answers).some(id => st.answers[id].i === target(st, st.deck[st.qi]));
    if (now >= st.endsAt || all || won) { resolve(st, now); return true; }
    return false;
  }
  if (st.phase === 'reveal') { if (now >= st.endsAt) { nextStep(st, now); return true; } return false; }
  return false;
}
function step(st, now) { let c = false; for (let g = 0; g < 6; g++) { if (!stepOnce(st, now)) break; c = true; } return c; }

function ranking(st) {
  const list = st.ids.map(id => ({ id, score: st.scores[id], team: null })).sort((a, b) => b.score - a.score);
  let rank = 0, prev = null;
  list.forEach((e, i) => { if (e.score !== prev) { rank = i + 1; prev = e.score; } e.rank = rank; });
  return list;
}

module.exports = {
  id: 'cameleon',
  min: 3,
  max: 10,
  modes: ['solo'],
  needsTeams: 0,
  defaultConfig: Object.assign({}, DEFAULTS),
  RULES, CULTURE, DEVIN,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const length = LENGTHS[cfg.length] ? cfg.length : 'normal';
    return { pack: PACKS.includes(cfg.pack) ? cfg.pack : 'mix', length, chaos: CHAOS[cfg.chaos] ? cfg.chaos : 'normal', questions: LENGTHS[length].questions };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, DEFAULTS, this.sanitizeConfig(config || {}), { mode: 'solo' });
    const seenArr = Array.isArray(config && config._seen) ? config._seen : null;
    const seen = new Set(seenArr || []);
    const deck = buildDeck(cfg, rng, seen);
    if (seenArr) for (const q of deck) if (q.id && !seenArr.includes(q.id)) seenArr.push(q.id);
    const { chunks, rules } = buildRules(cfg, rng);
    const list = players.map(p => ({ id: p.id, name: p.name }));
    const ids = list.map(p => p.id);
    const st = {
      cfg, players: list, ids, connected: Object.fromEntries(ids.map(id => [id, true])),
      scores: Object.fromEntries(ids.map(id => [id, 0])), stats: Object.fromEntries(ids.map(id => [id, { answered: 0, right: 0 }])),
      deck, chunks, rules, chunkIdx: 0, chunkLeft: chunks[0], rule: rules[0], ruleNo: 1, qi: -1,
      answers: {}, seq: 0, over: false, reveal: null, _rng: rng,
    };
    st.qi = 0;
    st.phase = 'rule'; st.dur = RULE_MS; st.endsAt = now + RULE_MS;
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.connected.hasOwnProperty(pid)) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || action.a !== 'pick') return { error: 'Action inconnue.' };
    if (st.phase !== 'ask') return { error: 'Pas de question en cours.' };
    const i = Number(action.i);
    if (!Number.isInteger(i) || i < 0 || i > 3) return { error: 'Choix invalide.' };
    if (st.answers[pid]) return { error: 'Tu as déjà répondu.' };
    st.connected[pid] = true;
    st.answers[pid] = { i, t: now, seq: st.seq++ };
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
    const q = st.deck[Math.min(st.qi, st.deck.length - 1)];
    const rule = RULES[st.rule];
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.qi}-${st.phase}-${st.ruleNo}`,
      qNo: Math.min(st.qi + 1, st.deck.length), qTotal: st.deck.length,
      rule: st.rule, ruleName: rule.name, ruleIcon: rule.icon, ruleText: rule.text, ruleNo: st.ruleNo,
      left: st.chunkLeft,
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      scores: st.ids.map(id => ({ id, score: st.scores[id] })),
      offline: st.ids.filter(id => st.connected[id] === false),
    };
    if (st.phase === 'rule') v.nextCat = null;
    if (st.phase === 'ask' || st.phase === 'reveal') {
      v.q = { kind: q.kind, cat: q.cat, text: q.text, big: q.big || null, bigColor: q.bigColor || null, small: !!q.small, choices: q.choices.map(c => ({ t: c.t, color: c.color || null })) };
      v.answered = st.ids.filter(id => st.answers[id]);
    }
    if (st.phase === 'reveal') v.reveal = st.reveal;
    if (pid != null && st.connected.hasOwnProperty(pid)) {
      v.me = pid;
      if (st.phase === 'ask') v.myPick = st.answers[pid] ? st.answers[pid].i : null;
    }
    if (st.over) {
      const rk = ranking(st);
      const names = Object.fromEntries(st.players.map(p => [p.id, p.name]));
      const top = rk.filter(e => e.rank === 1);
      const best = st.ids.slice().sort((a, b) => st.stats[b].right - st.stats[a].right)[0];
      v.result = {
        win: null,
        title: top.length > 1 ? 'Égalité en tête !' : `${names[top[0].id]} est le Caméléon suprême`,
        subtitle: top.length > 1 ? top.map(e => names[e.id]).join(' & ') + ' à ' + top[0].score + ' pts' : `${top[0].score} points après ${st.deck.length} défis.`,
        ranking: rk,
        stats: [
          { label: 'Défis joués', value: st.deck.length },
          { label: 'Règles différentes', value: new Set(st.rules).size },
          { label: 'Plus de bonnes réponses', value: `${names[best]} (${st.stats[best].right})` },
          { label: 'Meilleur score', value: rk[0].score },
        ],
      };
    }
    return v;
  },
};

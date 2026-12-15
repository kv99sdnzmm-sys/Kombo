'use strict';
/**
 * LE MÉLANGE — duos tirés au sort à chaque manche, défis à deux.
 * Types : synchro (même choix), motlibre (même mot), miroir (se connaît-on ?), indice (un mot d'indice écrit),
 *         phrase (faire deviner à l'oral), tap (taper ensemble, défi rapide).
 * Actions : pick{i,k?} | text{t} | tap
 */

const SYNCHRO = `Fruit|pomme,banane,fraise,cerise,orange,poire,ananas,kiwi,mangue,raisin,citron,pêche,melon,abricot
Animal|chat,chien,lion,girafe,panda,pingouin,dauphin,renard,hibou,lapin,tigre,singe,éléphant,koala
Couleur|rouge,bleu,vert,jaune,rose,violet,orange,noir,blanc,turquoise,marron,gris,doré
Pays|France,Japon,Brésil,Canada,Italie,Égypte,Mexique,Inde,Suède,Maroc,Australie,Grèce,Pérou
Sport|football,tennis,natation,judo,rugby,ski,cyclisme,golf,boxe,surf,escrime,basket,volley
Métier|pompier,médecin,boulanger,pilote,professeur,chef,astronaute,jardinier,facteur,musicien,policier,pêcheur,artiste
Légume|carotte,tomate,poireau,courgette,brocoli,radis,aubergine,navet,poivron,épinard,haricot,oignon,maïs
Instrument|guitare,piano,violon,batterie,flûte,trompette,harpe,tambour,saxophone,accordéon,harmonica,cornemuse
Ville|Paris,Londres,Tokyo,Rome,Lisbonne,New York,Marseille,Berlin,Vienne,Dakar,Lyon,Madrid,Montréal
Boisson|eau,café,thé,jus d'orange,limonade,lait,sirop,chocolat chaud,smoothie,citronnade,tisane,cola
Dessert|tarte,glace,crêpe,mousse,flan,brownie,macaron,éclair,gaufre,tiramisu,beignet,sorbet,cookie
Fleur|rose,tulipe,marguerite,lys,tournesol,pivoine,orchidée,coquelicot,violette,lavande,jasmin,muguet
Saison ou météo|neige,pluie,soleil,orage,brouillard,vent,canicule,arc-en-ciel,grêle,givre,nuage,rosée
Moyen de transport|vélo,train,avion,bateau,trottinette,métro,fusée,tramway,moto,montgolfière,bus,hélicoptère
Pièce de la maison|cuisine,salon,cave,grenier,salle de bain,garage,balcon,bureau,chambre,couloir,jardin,buanderie
Vêtement|pull,chaussette,casquette,écharpe,jean,robe,manteau,short,bonnet,pyjama,cravate,gant,sandale
Forme ou objet rond|ballon,lune,pizza,pièce,horloge,roue,bouton,beignet,planète,assiette,cerceau,bille
Super-pouvoir|voler,invisibilité,télépathie,super-force,téléportation,voyage dans le temps,vitesse,lire les pensées
Film d'animation|Shrek,Nemo,Toy Story,Ratatouille,Cars,Vaiana,Aladdin,Raiponce,Encanto,Zootopie,Coco,Wall-E
Plat|pizza,pâtes,couscous,burger,sushi,raclette,crêpes,lasagnes,paella,tacos,ramen,gratin,quiche
Mot de vacances|plage,tente,valise,crème solaire,randonnée,hôtel,camping,piscine,souvenirs,train,montagne,glace
Animal marin|requin,baleine,pieuvre,méduse,hippocampe,tortue,crabe,étoile de mer,raie,otarie,homard,thon
Outil|marteau,tournevis,scie,pince,perceuse,pelle,râteau,clé,tenaille,mètre,échelle,rabot
Fête|Noël,Pâques,anniversaire,carnaval,Halloween,mariage,14 juillet,Nouvel An,Saint-Valentin,kermesse,Chandeleur`.split('\n').map(l => { const [c, r] = l.split('|'); return { cat: c, pool: r.split(',') }; });

const MOTLIBRE = ['Un animal de la ferme', 'Un fruit rouge', 'Un objet dans un sac à dos', 'Un prénom féminin court', 'Une couleur de l\'arc-en-ciel', 'Un pays d\'Europe',
  'Un légume vert', 'Un sport d\'équipe', 'Une pièce de la maison', 'Un métier dangereux', 'Un jouet d\'enfance', 'Une marque de voiture', 'Un instrument de musique',
  'Un animal de la jungle', 'Un plat typiquement français', 'Une boisson chaude', 'Un personnage de dessin animé', 'Un objet qu\'on trouve dans une trousse',
  'Un truc qu\'on emporte à la plage', 'Un fruit exotique', 'Un animal qui vole', 'Un mot qui rime avec « chat »', 'Une ville de France', 'Un film d\'action célèbre',
  'Un meuble', 'Un dessert au chocolat', 'Un prénom masculin court', 'Un mot lié à Noël', 'Un truc qu\'on trouve dans une cuisine', 'Un animal de compagnie',
  'Une chose qui fait du bruit', 'Un moyen de transport', 'Une partie du corps', 'Un fromage', 'Un outil de bricolage', 'Un mot lié à l\'école',
  'Un super-héros', 'Un truc qu\'on perd souvent', 'Un animal qui vit dans l\'eau', 'Une fleur', 'Un vêtement d\'hiver', 'Un mot lié au cinéma',
  'Une chose qui se mange au petit-déjeuner', 'Un truc rond', 'Un continent ou un océan', 'Un mot qui commence par « Z »'];

const INDICE = ['château', 'pirate', 'fusée', 'pyjama', 'parapluie', 'dragon', 'guitare', 'montagne', 'chocolat', 'horloge', 'volcan', 'bibliothèque', 'lunettes', 'trampoline',
  'boussole', 'fantôme', 'igloo', 'camping', 'cuisinier', 'robot', 'sirène', 'tonnerre', 'carnaval', 'dentiste', 'astronaute', 'moustache', 'labyrinthe', 'piscine', 'manège',
  'champignon', 'cactus', 'luciole', 'pyramide', 'cirque', 'jongleur', 'boulangerie', 'scooter', 'épouvantail', 'cascade', 'mirador', 'tortue', 'trésor', 'tempête',
  'aquarium', 'sorcière', 'fanfare', 'dinosaure', 'ascenseur', 'hamac', 'bonhomme de neige', 'banquise', 'chevalier', 'pizza', 'cerf-volant', 'phare', 'feu d\'artifice',
  'catapulte', 'toboggan', 'perroquet', 'cartable'];

const PHRASE = ['Avoir le [cafard]', 'Poser un [lapin]', 'Coûter les yeux de la [tête]', 'Mettre son grain de [sel]', 'Avoir un chat dans la [gorge]', 'Tomber dans les [pommes]',
  'Passer du coq à l\'[âne]', 'Raconter des [salades]', 'Avoir la tête dans les [nuages]', 'Appeler un chat un [chat]', 'Casser les [pieds]', 'Faire la [grasse] matinée',
  'Avoir un cœur d\'[artichaut]', 'Être dans le [pétrin]', 'Revenir à ses [moutons]', 'Se mettre sur son trente-et-[un]', 'Avoir le [bras] long', 'Tourner autour du [pot]',
  'Être fleur [bleue]', 'Mettre les pieds dans le [plat]', 'Avoir une faim de [loup]', 'Rire jaune comme un [citron]', 'Être serrés comme des [sardines]', 'Quand le chat n\'est pas là, les souris [dansent]',
  'Il pleut des [cordes]', 'Avoir un poil dans la [main]', 'Tirer le [diable] par la queue', 'Se jeter à l\'[eau]', 'Faire d\'une pierre deux [coups]', 'Pas de [nouvelles], bonnes nouvelles',
  'Être rouge comme une [tomate]', 'Dormir sur ses deux [oreilles]', 'Prendre le taureau par les [cornes]', 'Avoir les yeux plus gros que le [ventre]', 'Marcher sur des [œufs]',
  'Mettre de l\'huile sur le [feu]', 'Être sur son petit [nuage]', 'Pleurer comme une [madeleine]', 'Être têtu comme une [mule]', 'Avoir un appétit d\'[oiseau]',
  'Faire le [pont]', 'Se mettre la [rate] au court-bouillon', 'Être bête comme ses [pieds]', 'Chercher une aiguille dans une [botte] de foin', 'Garder la [poire] pour la soif',
  'Un [tien] vaut mieux que deux tu l\'auras', 'Voir la vie en [rose]'].map(s => { const m = s.match(/\[(.+?)\]/); return { full: s.replace(/[\[\]]/g, ''), stem: s.replace(/\[.+?\]/, '___'), ans: m[1] }; });

const MIROIR = `Mon petit-déjeuner idéal|Tartines|Céréales|Viennoiserie|Rien du tout
Je préfère passer mes vacances à…|La mer|La montagne|La campagne|La ville
Mon animal totem|Chat|Chien|Hibou|Dauphin
Le soir, je suis plutôt…|Cinéma|Jeux de société|Resto|Canapé et série
Mon super-pouvoir rêvé|Voler|Invisibilité|Téléportation|Lire les pensées
Ma saison préférée|Printemps|Été|Automne|Hiver
Je me réveille…|Avant 7h|Vers 8h|Vers 10h|Quand je peux
Mon type de film|Comédie|Action|Horreur|Animation
En voiture, je suis…|Conducteur|Copilote|DJ|Endormi
Mon dessert|Chocolat|Fruits|Glace|Fromage
Un bon week-end c'est…|Sortir|Dormir|Bricoler|Voyager
Ma boisson|Café|Thé|Jus|Eau pétillante
Je suis plutôt…|Matinal|Couche-tard|Les deux|Aucun des deux
Mon moyen de transport préféré|Vélo|Train|Voiture|Avion
Face à un buffet je prends…|Salé|Sucré|Un peu de tout|Seulement du pain
Mon style de musique|Pop|Rock|Rap|Classique
Mon cadeau idéal|Un voyage|Un objet high-tech|Un livre|Un bon repas
Je range ma chambre…|Tous les jours|Le week-end|Quand il le faut|Jamais
Ma pizza|Reine|Margherita|4 fromages|Ananas (oui !)
Au karaoké, je…|Chante fort|Chante faux|Écoute|Me cache
Mon sport|Foot|Natation|Course|Aucun
Dans un groupe, je suis…|Le leader|L'ambianceur|Le calme|Le stratège
Mon plat réconfort|Pâtes|Soupe|Pizza|Gratin
Je préfère…|Les chiens|Les chats|Les deux|Aucun
Mon moment préféré|Matin|Midi|Soir|Nuit
Si j'étais un élément|Feu|Eau|Terre|Air
Mon voyage de rêve|Japon|Islande|Brésil|Italie
Mon réflexe en retard|Courir|Prévenir|Mentir|Assumer
Mon fruit|Pomme|Banane|Fraise|Mangue
Je suis plutôt…|Chaud|Froid|Tiède|Ça dépend
Mon jeu vidéo|Course|Aventure|Sport|Je ne joue pas
Mon vice caché|Chocolat|Chips|Séries|Sieste
Pour me détendre|Musique|Lecture|Marche|Écrans
Pour un dîner, je cuisine…|Un classique|Un truc exotique|Rien|Une pizza surgelée
Mon appli la plus utilisée|Messages|Musique|Réseaux|Cartes
Mon film de Noël|Maman j'ai raté l'avion|Le Grinch|Un dessin animé|Aucun
À la plage je…|Nage|Bronze|Construis|Lis
Ma qualité|Humour|Générosité|Courage|Patience
Mon défaut|Retard|Têtu|Distrait|Gourmand
Mon sandwich|Jambon-beurre|Poulet|Végétarien|Kebab
Mon bruit préféré|Pluie|Vagues|Feu de bois|Oiseaux
Je préfère les gâteaux…|Aux fruits|Au chocolat|À la crème|Je suis plus salé
Mon jour préféré|Vendredi|Samedi|Dimanche|Lundi (oui !)
Mon sens le plus fort|Vue|Ouïe|Odorat|Goût
Ma couleur|Bleu|Rouge|Vert|Noir
Mon rêve|Célèbre|Riche|Heureux|Tranquille`.split('\n').map(l => { const a = l.split('|'); return { q: a[0], opts: a.slice(1) }; });

const TYPES = {
  synchro: { name: 'Même choix', icon: '🎯', rule: 'Choisissez le MÊME mot que votre partenaire — sans parler !', play: 22 },
  motlibre: { name: 'Même mot', icon: '✍️', rule: 'Écrivez le MÊME mot que votre partenaire — sans parler !', play: 28 },
  miroir: { name: 'Qui me connaît ?', icon: '🪞', rule: 'Répondez pour vous, puis devinez la réponse de votre partenaire.', play: 28 },
  indice: { name: 'L\'indice unique', icon: '💡', rule: 'L\'un écrit UN mot d\'indice, l\'autre devine le mot secret. Silence !', play: 22, play2: 22 },
  phrase: { name: 'Phrase à trous', icon: '🗣️', rule: 'L\'un fait deviner le mot manquant à l\'oral — sans le prononcer !', play: 38 },
  tap: { name: 'Top synchro', icon: '⚡', rule: 'Touchez le bouton en même temps dès qu\'il passe au vert — pas avant !', play: 0 },
};
const PACKS = { mix: ['synchro', 'motlibre', 'miroir', 'indice', 'phrase', 'tap'], complicite: ['synchro', 'motlibre', 'miroir'], rapide: ['tap', 'synchro', 'motlibre'], indices: ['indice', 'phrase', 'motlibre'] };
const ROUNDS = { court: 6, normal: 10, long: 14 };
const BANKS = { synchro: SYNCHRO, motlibre: MOTLIBRE, miroir: MIROIR, indice: INDICE, phrase: PHRASE };

/* ----- utilitaires ----- */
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
function norm(s) {
  let t = String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim();
  t = t.replace(/^((le|la|les|l|un|une|des|du|de|d|mon|ma|mes) )+/, '').replace(/ +/g, ' ');
  if (t.length > 3 && t.endsWith('s')) t = t.slice(0, -1);
  return t;
}
const key2 = (a, b) => [a, b].sort().join('~');
const online = (st, id) => st.connected[id] !== false;

function pairUp(st, ids, rng) {
  let best = null, bc = Infinity;
  for (let t = 0; t < 120; t++) {
    const s = shuffle(ids, rng), gs = [];
    for (let i = 0; i < s.length; i += 2) gs.push(s.slice(i, i + 2));
    if (gs.length > 1 && gs[gs.length - 1].length === 1) { const l = gs.pop(); gs[gs.length - 1].push(l[0]); }
    let c = 0;
    for (const g of gs) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) c += (st.pairCount[key2(g[i], g[j])] || 0) * 10 + (g.length === 3 ? 1 : 0);
    if (c < bc) { bc = c; best = gs; if (c === 0) break; }
  }
  return best;
}

function nextOf(st, type) {
  const d = st.decks[type]; const i = d.order[d.pos % d.order.length]; d.pos++; return BANKS[type][i];
}

function buildGroup(st, members, type, now) {
  const g = { id: 'd' + st.gseq++, members, type, done: false, ok: false, pts: {}, detail: {}, absent: members.filter(i => !online(st, i)).length > 0 };
  const rng = st.rng;
  if (type === 'synchro') { const c = nextOf(st, 'synchro'); g.cat = c.cat; g.opts = shuffle(c.pool, rng).slice(0, 6); g.picks = {}; }
  else if (type === 'motlibre') { g.prompt = nextOf(st, 'motlibre'); g.ans = {}; }
  else if (type === 'miroir') { const q = nextOf(st, 'miroir'); g.q = q.q; g.opts = q.opts.slice(); g.me = {}; g.guess = {}; }
  else if (type === 'indice') { g.word = nextOf(st, 'indice'); g.describer = members[Math.floor(rng() * members.length)]; g.clue = null; g.step = 0; g.opts = shuffle([g.word].concat(shuffle(INDICE.filter(w => w !== g.word), rng).slice(0, 5)), rng); g.picks = {}; }
  else if (type === 'phrase') { const p = nextOf(st, 'phrase'); g.full = p.full; g.stem = p.stem; g.word = p.ans; g.describer = members[Math.floor(rng() * members.length)]; g.opts = shuffle([p.ans].concat(shuffle(PHRASE.filter(x => x.ans !== p.ans).map(x => x.ans), rng).slice(0, 5)), rng); g.picks = {}; }
  else if (type === 'tap') { g.goAt = now + st.tIntro + 2500 + Math.floor(rng() * 3500); g.go = false; g.taps = {}; g.early = {}; }
  return g;
}

function startRound(st, now) {
  const ids = st.players.filter(p => online(st, p.id)).map(p => p.id);
  if (ids.length < 2) { st.over = true; st.phase = 'over'; return; }
  st.round++;
  const type = st.types[(st.round - 1) % st.types.length];
  st.type = type;
  st.tIntro = 6000;
  const gs = pairUp(st, ids, st.rng);
  st.gseq = 0;
  st.groups = gs.map(m => buildGroup(st, m, type, now));
  for (const g of st.groups) for (let i = 0; i < g.members.length; i++) for (let j = i + 1; j < g.members.length; j++) { const k = key2(g.members[i], g.members[j]); st.pairCount[k] = (st.pairCount[k] || 0) + 1; }
  st.step2 = false;
  st.phase = 'intro'; st.dur = st.tIntro; st.endsAt = now + st.dur;
}
function startPlay(st, now) {
  st.phase = 'play';
  const T = TYPES[st.type];
  if (st.type === 'tap') { st.endsAt = Math.max(...st.groups.map(g => g.goAt)) + 4500; st.dur = st.endsAt - now; }
  else { st.dur = T.play * 1000; st.endsAt = now + st.dur; }
  st.playStart = now;
  for (const g of st.groups) if (g.members.filter(i => online(st, i)).length < 2) g.skip = true;
  checkDone(st, now);
}
const live = (st, g) => g.members.filter(i => online(st, i));
function groupComplete(st, g) {
  if (g.skip) return true;
  const m = live(st, g);
  if (st.type === 'synchro') return m.every(i => g.picks[i] != null);
  if (st.type === 'motlibre') return m.every(i => g.ans[i] != null);
  if (st.type === 'miroir') return m.every(i => g.me[i] != null && g.guess[i] != null);
  if (st.type === 'tap') return m.every(i => g.taps[i] != null || g.early[i]);
  const guessers = m.filter(i => i !== g.describer);
  if (st.type === 'indice') return g.step === 1 && guessers.every(i => g.picks[i] != null);
  return guessers.every(i => g.picks[i] != null);
}
function checkDone(st, now) {
  if (st.phase !== 'play') return;
  if (st.type === 'indice') for (const g of st.groups) if (g.step === 0 && !g.skip && (g.clue != null || !online(st, g.describer))) { g.step = 1; if (g.clue == null) g.clue = ''; g.step1At = now; }
  if (st.type === 'indice' && !st.step2 && st.groups.every(g => g.skip || g.step === 1)) { st.step2 = true; st.dur = TYPES.indice.play2 * 1000; st.endsAt = now + st.dur; }
  if (st.groups.every(g => groupComplete(st, g))) startReveal(st, now);
}

function award(st, g, pts, ok) {
  g.pts = {}; g.ok = ok;
  for (const i of g.members) { g.pts[i] = pts[i] || 0; st.score[i] += g.pts[i]; if (g.pts[i] > 0) st.wins[i]++; }
  if (ok) for (let a = 0; a < g.members.length; a++) for (let b = a + 1; b < g.members.length; b++) { const k = key2(g.members[a], g.members[b]); st.duoPts[k] = (st.duoPts[k] || 0) + (g.pts[g.members[a]] + g.pts[g.members[b]]); }
}
function resolve(st, g) {
  const M = g.members, pts = {}, t = st.type;
  if (g.skip) { live(st, g).forEach(i => { pts[i] = 1; }); g.detail = { absent: true }; award(st, g, pts, false); return; }
  const same = (vals, full, half) => { // vals: {id: normalized}
    const cnt = {}; Object.values(vals).forEach(v => { if (v) cnt[v] = (cnt[v] || 0) + 1; });
    const top = Math.max(0, ...Object.values(cnt));
    if (top === M.length) { M.forEach(i => { pts[i] = full; }); return true; }
    if (M.length === 3 && top === 2) { M.forEach(i => { if (cnt[vals[i]] === 2) pts[i] = half; }); }
    return false;
  };
  if (t === 'synchro') { const vals = {}; M.forEach(i => { vals[i] = g.picks[i] != null ? g.opts[g.picks[i]] : ''; }); const ok = same(vals, 3, 1); g.detail = { picks: vals }; award(st, g, pts, ok); }
  else if (t === 'motlibre') { const vals = {}, raw = {}; M.forEach(i => { raw[i] = g.ans[i] || ''; vals[i] = norm(raw[i]); }); const ok = same(vals, 4, 2); g.detail = { ans: raw }; award(st, g, pts, ok); }
  else if (t === 'miroir') {
    const okc = {}; let all = true;
    M.forEach((i, k) => { const tg = M[(k + 1) % M.length]; okc[i] = g.guess[i] != null && g.guess[i] === g.me[tg]; if (!okc[i]) all = false; });
    M.forEach((i, k) => { pts[i] = okc[i] ? 3 + (all ? 1 : 0) : 0; });
    const lab = o => (o == null ? '…' : g.opts[o]);
    g.detail = { me: Object.fromEntries(M.map(i => [i, lab(g.me[i])])), guess: Object.fromEntries(M.map(i => [i, lab(g.guess[i])])), target: Object.fromEntries(M.map((i, k) => [i, M[(k + 1) % M.length]])), right: okc };
    award(st, g, pts, all);
  } else if (t === 'indice' || t === 'phrase') {
    const gs = M.filter(i => i !== g.describer); let right = 0; const picked = {};
    gs.forEach(i => { picked[i] = g.picks[i] != null ? g.opts[g.picks[i]] : null; if (picked[i] === g.word) { pts[i] = 4; right++; } });
    pts[g.describer] = right * 2;
    g.detail = { word: g.word, full: g.full, clue: g.clue, picked, describer: g.describer };
    award(st, g, pts, right === gs.length);
  } else if (t === 'tap') {
    const ts = M.map(i => g.taps[i]); const bad = M.some(i => g.early[i] || g.taps[i] == null);
    let spread = null;
    if (!bad) { spread = Math.max(...ts) - Math.min(...ts); const p = spread <= 300 ? 5 : spread <= 600 ? 3 : spread <= 1000 ? 1 : 0; M.forEach(i => { pts[i] = p; }); }
    g.detail = { spread, early: M.filter(i => g.early[i]), missed: M.filter(i => g.taps[i] == null && !g.early[i]) };
    award(st, g, pts, !bad && spread <= 600);
  }
}
function startReveal(st, now) {
  for (const g of st.groups) resolve(st, g);
  st.phase = 'reveal'; st.dur = 8000; st.endsAt = now + st.dur;
}
function advance(st, now) {
  if (st.round >= st.cfg.rounds) { st.over = true; st.phase = 'over'; return; }
  startRound(st, now);
}

module.exports = {
  id: 'melange', min: 4, max: 10, modes: ['solo'], needsTeams: 0,
  defaultConfig: { pack: 'mix', length: 'normal' },
  BANKS, TYPES, PACKS,
  sanitizeConfig(cfg) {
    cfg = cfg || {};
    return { pack: PACKS[cfg.pack] ? cfg.pack : 'mix', length: ROUNDS[cfg.length] ? cfg.length : 'normal' };
  },
  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign(this.sanitizeConfig(config), { mode: 'solo' });
    cfg.rounds = ROUNDS[cfg.length];
    const seen = config && config._seen;
    const kinds = PACKS[cfg.pack];
    // séquence de types : mélange de la liste répétée, jamais deux fois le même d'affilée
    let seq = [];
    while (seq.length < cfg.rounds) { let blk = shuffle(kinds, rng); if (seq.length && blk[0] === seq[seq.length - 1]) blk.push(blk.shift()); seq = seq.concat(blk); }
    seq = seq.slice(0, cfg.rounds);
    const decks = {};
    for (const k of kinds) {
      if (!BANKS[k]) continue;
      const need = seq.filter(x => x === k).length * Math.ceil(players.length / 2);
      decks[k] = { order: order(BANKS[k].length, 'mel-' + k, rng, seen, Math.min(BANKS[k].length, need)), pos: 0 };
    }
    const st = {
      cfg, rng, types: seq, decks, players: players.map(p => ({ id: p.id, name: p.name })),
      connected: Object.fromEntries(players.map(p => [p.id, true])), byId: Object.fromEntries(players.map(p => [p.id, true])),
      score: Object.fromEntries(players.map(p => [p.id, 0])), wins: Object.fromEntries(players.map(p => [p.id, 0])),
      pairCount: {}, duoPts: {}, round: 0, over: false, phase: 'intro', groups: [], gseq: 0,
    };
    startRound(st, now);
    return st;
  },
  act(st, pid, a, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!a || typeof a.a !== 'string') return { error: 'Action inconnue.' };
    if (st.phase === 'intro' && st.type === 'tap' && a.a === 'tap') return { error: 'Attends le début du défi.' };
    if (st.phase !== 'play') return { error: 'Pas maintenant.' };
    const g = st.groups.find(x => x.members.includes(pid));
    if (!g || g.skip) return { error: 'Pas de défi pour toi.' };
    st.connected[pid] = true;
    const t = st.type;
    if (a.a === 'pick') {
      const i = parseInt(a.i, 10);
      if (!Number.isInteger(i) || i < 0 || !g.opts || i >= g.opts.length) return { error: 'Choix invalide.' };
      if (t === 'synchro') g.picks[pid] = i;
      else if (t === 'miroir') { if (a.k === 'guess') g.guess[pid] = i; else g.me[pid] = i; }
      else if (t === 'indice' || t === 'phrase') {
        if (pid === g.describer) return { error: 'Tu fais deviner, tu ne choisis pas !' };
        if (t === 'indice' && g.step !== 1) return { error: 'Attends l\'indice.' };
        g.picks[pid] = i;
      } else return { error: 'Action inconnue.' };
    } else if (a.a === 'text') {
      const tx = String(a.t == null ? '' : a.t).trim().slice(0, 40);
      if (!tx) return { error: 'Écris quelque chose.' };
      if (t === 'motlibre') g.ans[pid] = tx;
      else if (t === 'indice') {
        if (pid !== g.describer) return { error: 'C\'est ton partenaire qui donne l\'indice.' };
        if (g.step !== 0) return { error: 'Indice déjà donné.' };
        const n = norm(tx), w = norm(g.word);
        if (!n || n.includes(w) || w.includes(n) || g.opts.some(o => norm(o) === n)) return { error: 'Cet indice est interdit : trop proche du mot ou d\'une proposition.' };
        g.clue = tx;
      } else return { error: 'Action inconnue.' };
    } else if (a.a === 'tap') {
      if (t !== 'tap') return { error: 'Action inconnue.' };
      if (g.taps[pid] != null || g.early[pid]) return { error: 'Déjà tapé.' };
      if (now < g.goAt) g.early[pid] = true; else g.taps[pid] = now;
    } else return { error: 'Action inconnue.' };
    checkDone(st, now);
    return undefined;
  },
  tick(st, now) {
    if (st.over) return false;
    let ch = false;
    if (st.phase === 'play' && st.type === 'tap') for (const g of st.groups) if (!g.go && now >= g.goAt) { g.go = true; ch = true; }
    if (now < st.endsAt) return ch;
    if (st.phase === 'intro') { startPlay(st, now); return true; }
    if (st.phase === 'play') {
      if (st.type === 'indice') {
        const need = st.groups.some(g => g.step === 0 && !g.skip);
        if (need && !st.step2) { st.step2 = true; for (const g of st.groups) if (g.step === 0) { g.step = 1; if (g.clue == null) g.clue = ''; } st.endsAt = now + TYPES.indice.play2 * 1000; st.dur = TYPES.indice.play2 * 1000; return true; }
        st.step2 = false;
      }
      startReveal(st, now); return true;
    }
    if (st.phase === 'reveal') { advance(st, now); return true; }
    return ch;
  },
  presence(st, pid, c, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!c;
    if (st.phase === 'play') checkDone(st, now);
  },
  isOver(st) { return !!st.over; },
  view(st, pid, now) {
    const T = TYPES[st.type] || TYPES.synchro;
    const v = {
      phase: st.phase, over: st.over, key: `${st.round}-${st.phase}`,
      round: st.round, rounds: st.cfg.rounds,
      type: { id: st.type, name: T.name, icon: T.icon, rule: T.rule },
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      scores: st.players.map(p => ({ id: p.id, score: st.score[p.id] })),
      groups: st.over ? [] : st.groups.map(g => {
        const o = { id: g.id, members: g.members.slice(), skip: !!g.skip };
        const m = live(st, g);
        if (st.phase === 'play') {
          if (st.type === 'synchro') { o.prompt = g.cat; o.done = m.filter(i => g.picks[i] != null).length; }
          else if (st.type === 'motlibre') { o.prompt = g.prompt; o.done = m.filter(i => g.ans[i] != null).length; }
          else if (st.type === 'miroir') { o.prompt = g.q; o.done = m.filter(i => g.me[i] != null && g.guess[i] != null).length; }
          else if (st.type === 'indice') { o.step = g.step; o.clue = g.step === 1 ? g.clue : null; o.describer = g.describer; o.done = m.filter(i => g.picks[i] != null).length; }
          else if (st.type === 'phrase') { o.describer = g.describer; o.done = m.filter(i => g.picks[i] != null).length; }
          else if (st.type === 'tap') { o.go = g.go; o.done = m.filter(i => g.taps[i] != null || g.early[i]).length; }
          o.total = m.length;
        } else if (st.phase === 'reveal') { o.ok = g.ok; o.pts = g.pts; o.detail = g.detail; o.prompt = g.cat || g.prompt || g.q || g.stem || ''; }
        return o;
      }),
    };
    if (pid != null && st.byId[pid] && !st.over) {
      const g = st.groups.find(x => x.members.includes(pid));
      if (g) {
        const me = { group: g.id, partners: g.members.filter(i => i !== pid), skip: !!g.skip, score: st.score[pid] };
        if (st.phase === 'play' && !g.skip) {
          if (st.type === 'synchro') { me.opts = g.opts.slice(); me.picked = g.picks[pid] != null ? g.picks[pid] : null; me.prompt = g.cat; }
          else if (st.type === 'motlibre') { me.prompt = g.prompt; me.text = g.ans[pid] != null ? g.ans[pid] : null; }
          else if (st.type === 'miroir') { const k = g.members.indexOf(pid); me.q = g.q; me.opts = g.opts.slice(); me.me = g.me[pid] != null ? g.me[pid] : null; me.guess = g.guess[pid] != null ? g.guess[pid] : null; me.target = g.members[(k + 1) % g.members.length]; }
          else if (st.type === 'indice' || st.type === 'phrase') {
            me.describer = g.describer === pid; me.step = g.step || 0;
            if (me.describer) { me.word = g.word; me.full = g.full || null; me.clue = g.clue; }
            else if (st.type === 'phrase') { me.stem = g.stem; me.opts = g.opts.slice(); me.picked = g.picks[pid] != null ? g.picks[pid] : null; }
            else if (g.step === 1) { me.clue = g.clue; me.opts = g.opts.slice(); me.picked = g.picks[pid] != null ? g.picks[pid] : null; }
          } else if (st.type === 'tap') { me.go = !!g.go; me.tapped = g.taps[pid] != null; me.early = !!g.early[pid]; }
        }
        v.me = me;
      }
    }
    if (st.over) {
      const nm = id => (st.players.find(p => p.id === id) || {}).name;
      const rk = st.players.map(p => ({ id: p.id, score: st.score[p.id], team: null })).sort((a, b) => b.score - a.score);
      rk.forEach((r, i) => { r.rank = i && r.score === rk[i - 1].score ? rk[i - 1].rank : i + 1; });
      const bd = Object.entries(st.duoPts).sort((a, b) => b[1] - a[1])[0];
      const bw = st.players.slice().sort((a, b) => st.wins[b.id] - st.wins[a.id])[0];
      v.result = {
        win: null, title: rk.length ? `${nm(rk[0].id)} est le roi du mélange !` : 'Partie terminée',
        subtitle: rk.length ? `${rk[0].score} points après ${st.round} manches.` : '', ranking: rk,
        stats: [
          { label: 'Manches', value: st.round },
          { label: 'Duo le plus complice', value: bd ? bd[0].split('~').map(nm).join(' + ') + ` (${bd[1]} pts)` : '—' },
          { label: 'Défis réussis (record)', value: bw && st.wins[bw.id] ? `${nm(bw.id)} (${st.wins[bw.id]})` : '—' },
        ],
      };
    }
    return v;
  },
};

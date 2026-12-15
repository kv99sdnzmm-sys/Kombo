'use strict';
/**
 * LA CRISE — gestion de crise en coopération, 3 à 12 joueurs.
 *
 * Un scénario (black-out, hôtel inondé, client furieux, fête qui dérape, station spatiale en détresse)
 * enchaîne des situations. À chaque situation : l'écran montre 3 actions possibles et 4 jauges communes ;
 * chaque joueur reçoit EN PRIVÉ des informations partielles (« telle action améliorerait/abîmerait telle
 * jauge ») et une ressource à usage unique (Oracle, Veto, Fonds d'urgence). L'équipe débat puis vote.
 * Les conséquences s'appliquent aux jauges ; si une jauge tombe à zéro, la crise vous submerge.
 * Secrets (effets des actions, infos, ressources) uniquement dans view(state, playerId).
 *
 * Actions : vote{i} | oracle{i} | veto{i} | fonds{g}
 */

const UNIT = 8, START = 60, DECIDE_MS = 60000, RESULT_MS = 9000, INTRO_MS = 9000;
const DUREES = { courte: 5, normale: 7, longue: 9 };
const RES = {
  oracle: { icon: '🔮', name: 'Oracle', text: 'Une fois, révèle en privé tous les effets d\'une action.' },
  veto: { icon: '🚫', name: 'Veto', text: 'Une fois, écarte définitivement une action de cette situation.' },
  fonds: { icon: '🧰', name: 'Fonds d\'urgence', text: 'Une fois, redonne un gros coup de pouce à la jauge de ton choix.' },
};

// jauges : [nom, icône] ; effets des actions dans l'ordre des jauges, de -3 à +3 (× 8 points)
const SCENARIOS = {
  panne: {
    name: 'Black-out au centre commercial', icon: '🔌',
    intro: 'Une panne de courant géante frappe le centre commercial en pleine affluence. Gardez la tête froide !',
    gauges: [['Sécurité', '🛡️'], ['Calme', '😌'], ['Budget', '💶'], ['Réputation', '⭐']],
    roles: ['🔧 Électricien', '👮 Agent de sécurité', '👩‍💼 Directrice', '🧮 Comptable', '🛍️ Vendeur', '💻 Technicien réseau', '📣 Responsable com', '🕶️ Videur', '🎓 Stagiaire', '☕ Gérant du café', '🧹 Agent d\'entretien', '🛵 Coursier'],
    rounds: [
      ['Tout s\'éteint d\'un coup. La foule commence à murmurer dans le noir.', [['Allumer les lampes de secours et guider la foule', [2, 1, -1, 1]], ['Demander à tout le monde de ne plus bouger', [1, -1, 0, 0]], ['Annoncer au micro que « tout va bien » (dans le noir)', [-1, 1, 0, -2]]]],
      ['Les escalators sont bloqués avec des gens dessus.', [['Envoyer l\'équipe technique les évacuer calmement', [2, 0, -1, 1]], ['Les laisser se débrouiller', [-3, -2, 1, -2]], ['Distribuer des gâteaux pour les occuper', [0, 2, -2, 0]]]],
      ['Le congélateur du supermarché se réchauffe : tout va fondre.', [['Appeler un groupe électrogène d\'urgence', [0, 0, -3, 1]], ['Vendre toutes les glaces à prix cassé', [0, 2, 1, -1]], ['Ouvrir les portes pour « aérer »', [0, -1, 0, -3]]]],
      ['Un enfant s\'est perdu dans le noir et pleure.', [['Lancer une chaîne humaine pour le retrouver', [1, 2, 0, 1]], ['Faire une annonce générale à tue-tête', [0, -1, 0, 0]], ['Continuer l\'évacuation, on verra après', [-2, -2, 0, -3]]]],
      ['Un influenceur filme tout en direct sur les réseaux.', [['Lui montrer comment on gère la crise, en toute transparence', [0, 1, 0, 3]], ['Lui confisquer le téléphone', [-1, -2, 0, -3]], ['L\'ignorer et espérer', [0, 0, 0, -1]]]],
      ['Les caisses ne fonctionnent plus et la file s\'allonge.', [['Passer en mode manuel, calculatrice et papier', [0, 1, -1, 1]], ['Offrir les articles du panier', [0, 2, -3, 1]], ['Fermer les portes, tant pis', [-1, -2, 1, -3]]]],
      ['Le groupe électrogène démarre mais fait un bruit d\'enfer.', [['Le laisser tourner et rassurer les clients', [1, 1, -1, 0]], ['Le déplacer dehors avec des rallonges', [2, 0, -2, 0]], ['Le brancher sur le sapin de Noël', [-3, 0, 1, -1]]]],
      ['Une alarme incendie se déclenche toute seule dans la panique.', [['Vérifier d\'abord, puis couper l\'alarme', [1, 1, 0, 0]], ['Évacuer tout le monde par précaution', [2, -1, -1, 1]], ['Débrancher l\'alarme pour avoir la paix', [-3, 1, 1, -2]]]],
      ['Le patron de l\'enseigne débarque, furieux, et exige des explications.', [['Lui faire un point calme et factuel', [0, 1, 0, 2]], ['Lui confier une lampe et un gilet fluo', [1, 0, 0, 1]], ['Dire que c\'est la faute du stagiaire', [0, -1, 0, -3]]]],
      ['Le courant revient d\'un coup : tout clignote et bippe.', [['Redémarrer tout en douceur, zone par zone', [1, 0, -1, 1]], ['Tout rallumer en même temps', [-2, 1, 0, 0]], ['Organiser une fête « du retour de la lumière »', [0, 3, -2, 2]]]],
    ],
  },
  fuite: {
    name: 'Hôtel inondé', icon: '💧',
    intro: 'Une canalisation a lâché dans le grand hôtel, en pleine nuit, avec des clients dans toutes les chambres.',
    gauges: [['Bâtiment', '🏨'], ['Clients', '🛏️'], ['Budget', '💶'], ['Équipe', '💪']],
    roles: ['🔧 Plombier', '🛎️ Réceptionniste', '👩‍💼 Directrice', '🧮 Comptable', '🍳 Chef cuisinier', '🧹 Gouvernante', '🏊 Maître-nageur', '🚪 Concierge', '🎓 Stagiaire', '📞 Standardiste', '💻 Informaticien', '🛗 Technicien d\'ascenseur'],
    rounds: [
      ['Une tache d\'eau grandit au plafond du hall d\'entrée.', [['Couper l\'arrivée d\'eau générale', [3, -1, -1, 0]], ['Mettre des seaux et fermer les yeux', [-1, 0, 1, -1]], ['Appeler un plombier en urgence', [1, 0, -2, 1]]]],
      ['Le restaurant de l\'hôtel a les pieds dans l\'eau pendant le service.', [['Évacuer la salle en offrant le dessert', [1, 2, -2, 1]], ['Continuer le service en bottes', [-1, 1, 1, -1]], ['Fermer la salle sans explication', [0, -3, 1, -1]]]],
      ['Un client réclame une chambre sèche à 3 h du matin.', [['Le surclasser dans une suite', [0, 3, -2, 0]], ['Lui proposer un matelas gonflable', [0, 1, 0, 1]], ['Lui dire de se rendormir', [0, -3, 0, -1]]]],
      ['L\'équipe de nuit est épuisée à force d\'éponger.', [['Faire venir des renforts et du café', [1, 0, -1, 3]], ['Doubler les cadences', [1, 0, 1, -3]], ['Distribuer des médailles en chocolat', [0, 0, -1, 2]]]],
      ['L\'eau menace la salle des serveurs informatiques.', [['Sauvegarder et couper le courant de la salle', [2, -1, 0, 0]], ['Poser des serviettes sur les serveurs', [-2, 0, 1, 0]], ['Déménager les serveurs dans la baignoire', [-3, 0, 0, -1]]]],
      ['Un journaliste local appelle pour « confirmer l\'inondation ».', [['Faire un communiqué honnête', [0, 2, 0, 1]], ['Nier : « quelle inondation ? »', [0, -2, 0, -1]], ['Offrir une nuit gratuite à tous', [0, 2, -2, 0]]]],
      ['La piscine déborde jusque dans l\'ascenseur.', [['Condamner l\'ascenseur et poser des panneaux', [2, -1, 0, 0]], ['Tester l\'ascenseur « pour voir »', [-3, 0, 0, -1]], ['Le rebaptiser « ascenseur aquatique »', [-1, 2, 0, 1]]]],
      ['L\'assureur veut des photos de tous les dégâts.', [['Prendre des photos propres et bien datées', [0, 0, 2, 0]], ['Photographier seulement les dégâts spectaculaires', [0, 0, 1, -1]], ['Envoyer les photos floues du stagiaire', [0, 0, -2, -1]]]],
      ['Un mur se met à gonfler dangereusement.', [['Évacuer l\'étage et appeler les pompiers', [3, -1, -1, 0]], ['Percer un petit trou pour libérer l\'eau', [1, 0, 0, -1]], ['Peindre dessus, ça tiendra', [-3, 0, 1, -1]]]],
      ['Le plombier arrive enfin… avec un rouleau de chewing-gum.', [['Le laisser tenter, sous surveillance', [1, 0, -1, 0]], ['Le remplacer par une entreprise spécialisée', [2, 0, -2, 0]], ['L\'applaudir et lui offrir un café', [0, 0, 0, 2]]]],
    ],
  },
  client: {
    name: 'Client furieux', icon: '😡',
    intro: 'Au restaurant « Chez Mimi », un client est hors de lui. Le service du soir est en jeu !',
    gauges: [['Client', '😠'], ['Cuisine', '🍳'], ['Salle', '🍽️'], ['Caisse', '💶']],
    roles: ['👨‍🍳 Chef', '🍽️ Serveuse', '🧑‍🍳 Commis', '👩‍💼 Gérante', '🍷 Sommelier', '🧽 Plongeur', '🎓 Stagiaire', '🛎️ Maître d\'hôtel', '🍰 Pâtissier', '🧾 Caissier', '🚚 Livreur', '🎻 Violoniste'],
    rounds: [
      ['Un client hurle que sa soupe est froide… et qu\'il y a une mouche.', [['S\'excuser sincèrement et refaire le plat', [3, -1, 0, -1]], ['Lui expliquer que la mouche est en option', [-3, 0, -1, 1]], ['Lui offrir un dessert maison', [1, 0, 0, -1]]]],
      ['Il exige de parler au « grand chef ».', [['Envoyer le chef lui parler calmement', [2, -2, 0, 0]], ['Envoyer le stagiaire déguisé en chef', [-1, 2, 0, 0]], ['Dire que le chef est en vacances', [-2, 0, 0, 0]]]],
      ['Les autres clients regardent la scène en silence.', [['Offrir une tournée de café à la salle', [0, 0, 2, -2]], ['Mettre de la musique pour couvrir', [0, 0, 1, 0]], ['Demander à tout le monde de ne pas filmer', [-1, 0, -2, 0]]]],
      ['La cuisine panique : toutes les commandes arrivent en même temps.', [['Mettre en pause les nouvelles commandes 10 minutes', [-1, 2, -1, -1]], ['Tout cuisiner en parallèle, tant pis', [0, -3, 0, 1]], ['Appeler la cousine en renfort', [0, 2, 0, -1]]]],
      ['Le client menace de laisser un avis d\'une seule étoile.', [['Lui demander ce qui lui ferait plaisir', [2, 0, 0, -1]], ['Le menacer d\'un avis sur lui aussi', [-3, 0, -1, 0]], ['Lui offrir son repas complet', [3, 0, 0, -3]]]],
      ['Il refuse de payer l\'addition.', [['Proposer de payer seulement la moitié', [1, 0, 0, -1]], ['Appeler la sécurité', [-2, -2, 0, 1]], ['Négocier calmement autour d\'un café', [1, 0, 0, 1]]]],
      ['Un serveur fait tomber un plateau de verres devant lui.', [['Rire de bon cœur et offrir un verre', [1, 0, 2, -1]], ['Réprimander le serveur devant tout le monde', [-1, -2, -2, 0]], ['Nettoyer en vitesse, comme si de rien n\'était', [0, 1, 0, 0]]]],
      ['Le client se met à pleurer : sa journée a été catastrophique.', [['Lui offrir une table au calme et un chocolat chaud', [3, 0, 0, -1]], ['Lui tendre un mouchoir et l\'addition', [-2, 0, 0, 1]], ['Raconter notre pire journée en retour', [1, 0, 1, 0]]]],
      ['Un critique gastronomique entre justement ce soir-là.', [['Lui servir le plat signature avec soin', [0, 0, 1, 2]], ['Lui offrir tout le menu', [0, -1, 1, -2]], ['Cacher la scène derrière un paravent', [-1, 0, -1, 1]]]],
      ['Le client veut finalement… commander le dessert.', [['Accepter avec le sourire', [2, 0, 0, 2]], ['Lui dire que la cuisine est fermée', [-3, 2, 0, 0]], ['Lui proposer un dessert « surprise » sans prix', [1, 0, 1, -1]]]],
    ],
  },
  fete: {
    name: 'Fête qui dérape', icon: '🎉',
    intro: 'Vous organisez l\'anniversaire de l\'année. Hélas, tout part de travers à partir de 22 h…',
    gauges: [['Ambiance', '🎶'], ['Voisins', '🏠'], ['Sécurité', '🛟'], ['Buffet', '🍕']],
    roles: ['🎧 DJ', '🎂 Hôte', '🍕 Traiteur', '🧑‍🤝‍🧑 Meilleur ami', '🧹 Cousine organisée', '📸 Photographe', '🚪 Videur', '🎤 Chanteur de karaoké', '🥤 Barman', '👵 Grand-mère', '🧸 Petit frère', '🕺 Roi de la piste'],
    rounds: [
      ['Le voisin du dessous tambourine au plafond : la musique est trop forte.', [['Baisser le son et lui offrir une part de gâteau', [-1, 3, 0, -1]], ['Monter le son : c\'est une fête !', [2, -3, -1, 0]], ['Inviter le voisin à la fête', [1, 2, 0, -1]]]],
      ['Quelqu\'un a renversé la fontaine de punch sur le tapis.', [['Éponger vite avec des serviettes', [0, 1, 2, -1]], ['Poser une plante dessus', [0, 0, -2, 0]], ['Lancer un concours de glissade', [2, 0, -3, -1]]]],
      ['Trois inconnus mangent tout le buffet.', [['Leur demander gentiment qui les a invités', [-1, 0, 0, 1]], ['Commander des pizzas en urgence', [1, 0, 0, 2]], ['Les envoyer chanter au karaoké', [2, -2, 0, -1]]]],
      ['La piste de danse est surpeuplée et le plancher grince.', [['Ouvrir le jardin pour répartir la foule', [1, -1, 2, 0]], ['Interdire de danser', [-3, 0, 1, 0]], ['Organiser un défilé en file indienne', [2, -1, 1, 0]]]],
      ['Un invité a mis le DJ à la porte et passe sa propre playlist.', [['Négocier une playlist à tour de rôle', [2, 0, 0, 0]], ['Éteindre la musique', [-3, 2, 0, 0]], ['Laisser faire, on verra bien', [-1, -1, 0, 0]]]],
      ['Les ballons du plafond approchent dangereusement d\'une bougie.', [['Retirer la bougie et rester zen', [0, 0, 2, 0]], ['Souffler dessus très fort', [0, 0, -2, 0]], ['Crier « Évacuez le gâteau ! »', [-1, 0, 1, -2]]]],
      ['La police sonne : « Plainte pour tapage nocturne ».', [['Ouvrir poliment et baisser le volume', [-1, 2, 1, 0]], ['Se cacher derrière le canapé', [0, -2, -2, 0]], ['Inviter les policiers à goûter le gâteau', [1, 0, -1, -1]]]],
      ['Le chat du voisin envahit la fête et vole la charcuterie.', [['Le raccompagner chez lui avec un sourire', [0, 2, 0, -1]], ['Le nommer mascotte officielle', [2, 0, 0, -2]], ['Le poursuivre dans toute la maison', [-1, -1, -2, -1]]]],
      ['Un invité veut plonger depuis le haut de l\'escalier.', [['Le convaincre avec des applaudissements… au sol', [1, 0, 2, 0]], ['Filmer pour les souvenirs', [1, 0, -3, 0]], ['Barricader l\'escalier avec des coussins', [-1, 0, 2, -1]]]],
      ['Minuit : tout le monde réclame une dernière chanson.', [['Une dernière chanson, tout en douceur', [2, 1, 0, 0]], ['Éteindre les lumières et fermer la soirée', [-2, 2, 1, 0]], ['Un concert surprise au karaoké, à fond', [3, -3, -1, 0]]]],
    ],
  },
  espace: {
    name: 'Station spatiale en détresse', icon: '🚀',
    intro: 'À 400 km de la Terre, la station Kombo-1 enchaîne les avaries. L\'équipage compte sur vous.',
    gauges: [['Oxygène', '🫁'], ['Énergie', '⚡'], ['Moral', '💪'], ['Coque', '🛰️']],
    roles: ['👩‍🚀 Commandante', '🔧 Ingénieur', '🩺 Médecin de bord', '🛰️ Pilote', '🧪 Biologiste', '📡 Opérateur radio', '🍽️ Cuisinier', '🤖 Technicien robot', '🧑‍🔬 Astrophysicien', '🎓 Stagiaire', '🪐 Navigatrice', '🎨 Artiste en résidence'],
    rounds: [
      ['Une alarme retentit : la pression de l\'air baisse doucement.', [['Chercher la fuite dans chaque module', [1, -1, 0, 2]], ['Couper l\'alarme pour réfléchir au calme', [-2, 0, 1, 0]], ['Augmenter l\'oxygène au maximum', [2, -2, 0, -1]]]],
      ['Un panneau solaire est coincé en position repliée.', [['Sortie dans l\'espace pour le débloquer', [0, 3, -1, -1]], ['Le secouer en poussant le module', [0, 1, 0, -3]], ['Économiser l\'énergie et attendre', [0, 1, -1, 0]]]],
      ['Le dîner est un tube de purée goût « mystère ».', [['Ouvrir la réserve secrète de chocolat', [0, 0, 3, 0]], ['Raconter des blagues pour oublier', [0, -1, 2, 0]], ['Mettre l\'équipage au régime', [0, 1, -2, 0]]]],
      ['Une pluie de micrométéorites crépite sur la coque.', [['Orienter la station pour se protéger', [0, -1, 0, 3]], ['Mettre les casques et continuer', [0, 0, -1, -2]], ['Réparer tout de suite à l\'extérieur', [0, -1, -1, 2]]]],
      ['Le système de recyclage d\'eau fait un bruit inquiétant.', [['Démonter le filtre et le nettoyer', [2, -1, 0, 0]], ['Frapper dessus (avec amour)', [-1, 0, 1, 0]], ['Le débrancher pour la nuit', [-2, 1, 0, 0]]]],
      ['Le contrôle au sol coupe la communication.', [['Garder son calme et tenter une autre fréquence', [0, -1, 1, 0]], ['Crier dans la radio', [0, 0, -2, 0]], ['Envoyer un message en morse avec la lampe', [0, -1, 2, 0]]]],
      ['Le robot de maintenance se prend pour le capitaine.', [['Le réinitialiser avec un tournevis', [0, -1, 1, 1]], ['Lui obéir pour voir', [0, 0, 0, -3]], ['Lui proposer un poste de cuisinier', [0, 0, 2, 0]]]],
      ['Un membre d\'équipage a le mal du pays.', [['Organiser un appel vidéo avec sa famille', [0, -2, 3, 0]], ['Lui montrer de belles photos de la Terre', [0, 0, 2, 0]], ['Lui rappeler qu\'on est en mission !', [0, 0, -2, 0]]]],
      ['Un nuage de débris menace la trajectoire de la station.', [['Allumer les propulseurs pour esquiver', [0, -3, 0, 2]], ['Faire le mort et prier', [0, 0, -1, -3]], ['Placer un module vide en bouclier', [0, 0, 0, 2]]]],
      ['Dernier jour : le vaisseau de retour est prêt à s\'amarrer.', [['Amarrage manuel, tout en douceur', [0, -1, 1, 2]], ['Amarrage automatique, en croisant les doigts', [-1, 0, 0, -2]], ['Fêter d\'abord, amarrer après', [0, 0, 3, -3]]]],
    ],
  },
};
const SC_IDS = Object.keys(SCENARIOS);

/* ===================== utilitaires ===================== */
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const connectedIds = st => st.order.filter(id => st.connected[id] !== false);
const word = d => (d >= 2 ? 'améliorerait beaucoup' : d === 1 ? 'améliorerait un peu' : d === -1 ? 'abîmerait un peu' : 'abîmerait beaucoup');
const exact = d => (d > 0 ? '+' : '') + d;

/* ===================== déroulement ===================== */
function startRound(st, now) {
  const sc = SCENARIOS[st.cfg.theme], r = st._rng;
  const sit = st.rounds[st.idx];
  const options = shuffle(sit.actions, r).map((a, i) => ({ i, text: a[0], fx: a[1].slice() }));
  const all = [];
  options.forEach(o => o.fx.forEach((d, g) => { if (d) all.push({ i: o.i, g, d }); }));
  const keep = Math.min(all.length, Math.max(5, Math.ceil(all.length * 0.7)));
  const facts = shuffle(all, r).slice(0, keep);
  st.cur = { sit: sit.text, options, facts, votes: {}, vetoed: [], extra: {} };
  st.phase = 'decide'; st.dur = DECIDE_MS; st.phaseEnds = now + DECIDE_MS;
  st.event = { seq: st.event.seq + 1, type: 'round' };
  void sc;
}

function resolve(st, now) {
  const c = st.cur;
  const tally = c.options.map(() => 0);
  Object.keys(c.votes).forEach(id => { tally[c.votes[id]]++; });
  const max = Math.max(...tally);
  const top = tally.map((t, i) => (t === max ? i : -1)).filter(i => i >= 0);
  let chosen = -1;
  if (max > 0 && top.length === 1) chosen = top[0];
  const fx = chosen >= 0 ? c.options[chosen].fx : st.gauges.map(() => -2);
  const before = st.gauges.slice();
  st.gauges = st.gauges.map((v, g) => clamp(v + fx[g] * UNIT, 0, 100));
  const deltas = st.gauges.map((v, g) => v - before[g]);
  const net = fx.reduce((a, b) => a + b, 0);
  if (chosen < 0) st.hesitations += 1;
  c.result = { chosen, deltas, net, hesitated: chosen < 0, tally };
  st.history.push({ text: c.sit, choice: chosen >= 0 ? c.options[chosen].text : null, net });
  st.phase = 'result'; st.dur = RESULT_MS; st.phaseEnds = now + RESULT_MS;
  st.event = { seq: st.event.seq + 1, type: net > 0 ? 'good' : net < 0 ? 'bad' : 'neutral' };
}

function afterResult(st, now) {
  const dead = st.gauges.findIndex(v => v <= 0);
  if (dead >= 0) { st.deadGauge = dead; return finish(st, false); }
  if (st.idx + 1 >= st.rounds.length) return finish(st, true);
  st.idx += 1;
  return startRound(st, now);
}

function finish(st, win) {
  st.over = true; st.phase = 'over'; st.win = win;
  st.event = { seq: st.event.seq + 1, type: win ? 'victory' : 'defeat' };
}

function voteDone(st) {
  const conn = connectedIds(st);
  return conn.length > 0 && conn.every(id => st.cur.votes[id] != null);
}

/* ===================== module ===================== */
module.exports = {
  id: 'crise',
  min: 3,
  max: 12,
  modes: ['coop'],
  needsTeams: 0,
  defaultConfig: { theme: 'surprise', duree: 'normale' },
  content: { SCENARIOS, RES },

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    const ints = (a, max) => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < max).slice(-60) : []);
    const sits = {};
    SC_IDS.forEach(id => { sits[id] = ints(sn.sits && sn.sits[id], SCENARIOS[id].rounds.length); });
    return {
      theme: SC_IDS.includes(cfg.theme) ? cfg.theme : 'surprise',
      duree: DUREES[cfg.duree] ? cfg.duree : 'normale',
      _seen: { scenarios: (Array.isArray(sn.scenarios) ? sn.scenarios.filter(x => SC_IDS.includes(x)) : []).slice(-3), sits },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.sanitizeConfig(config || {}), { mode: 'coop' });
    const seen = cfg._seen;
    if (cfg.theme === 'surprise') {
      const fresh = SC_IDS.filter(t => !seen.scenarios.includes(t));
      cfg.theme = pick(fresh.length ? fresh : SC_IDS, rng);
    }
    seen.scenarios.push(cfg.theme); seen.scenarios = seen.scenarios.slice(-3);
    const sc = SCENARIOS[cfg.theme];
    // situations : d'abord celles jamais jouées dans cette salle, puis le reste, ordre mélangé
    const want = DUREES[cfg.duree];
    const seenS = seen.sits[cfg.theme];
    let fresh = sc.rounds.map((_, i) => i).filter(i => !seenS.includes(i));
    if (fresh.length < want) { seen.sits[cfg.theme] = []; fresh = sc.rounds.map((_, i) => i); }
    const idxs = shuffle(fresh, rng).slice(0, want);
    idxs.forEach(i => seen.sits[cfg.theme].push(i));
    const list = players.map(p => ({ id: p.id, name: p.name, team: null }));
    const order = shuffle(list.map(p => p.id), rng);
    const roles = shuffle(sc.roles, rng);
    const resTypes = shuffle(Object.keys(RES), rng);
    const res = {}, roleOf = {};
    order.forEach((id, i) => { roleOf[id] = roles[i % roles.length]; res[id] = { type: resTypes[i % resTypes.length], used: false }; });
    const st = {
      cfg, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      order, roleOf, res, oracle: {},
      rounds: idxs.map(i => ({ text: sc.rounds[i][0], actions: sc.rounds[i][1] })),
      gauges: sc.gauges.map(() => START), idx: 0, history: [], hesitations: 0, funds: 0,
      phase: 'intro', phaseEnds: now + INTRO_MS, dur: INTRO_MS, cur: null,
      event: { seq: 0, type: 'intro' }, over: false, win: null, deadGauge: -1, minGauge: START, _rng: rng,
    };
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    if (st.phase !== 'decide') return { error: 'Pas maintenant : attends la prochaine situation.' };
    const c = st.cur, a = action.a;
    const optIdx = () => { const i = Number(action.i); return Number.isInteger(i) && c.options[i] ? i : -1; };
    if (a === 'vote') {
      const i = optIdx();
      if (i < 0) return { error: 'Action inconnue.' };
      if (c.vetoed.includes(i)) return { error: 'Cette action a été écartée par un veto.' };
      if (c.votes[pid] === i) delete c.votes[pid]; else c.votes[pid] = i;
      if (voteDone(st)) resolve(st, now);
      return undefined;
    }
    const r = st.res[pid];
    if (a === 'oracle' || a === 'veto' || a === 'fonds') {
      if (r.type !== a) return { error: 'Ce n\'est pas ta ressource.' };
      if (r.used) return { error: 'Ressource déjà utilisée.' };
      if (a === 'oracle') {
        const i = optIdx(); if (i < 0) return { error: 'Choisis une action.' };
        r.used = true;
        st.oracle[pid] = { round: st.idx, i };
      } else if (a === 'veto') {
        const i = optIdx(); if (i < 0) return { error: 'Choisis une action.' };
        if (c.vetoed.includes(i)) return { error: 'Déjà écartée.' };
        if (c.options.length - c.vetoed.length <= 2) return { error: 'Il doit rester au moins deux actions.' };
        r.used = true; c.vetoed.push(i); c.vetoBy = (c.vetoBy || 0) + 1;
        Object.keys(c.votes).forEach(id => { if (c.votes[id] === i) delete c.votes[id]; });
        st.event = { seq: st.event.seq + 1, type: 'veto' };
        if (voteDone(st)) resolve(st, now);
      } else {
        const g = Number(action.g);
        if (!Number.isInteger(g) || g < 0 || g >= st.gauges.length) return { error: 'Choisis une jauge.' };
        r.used = true; st.funds += 1;
        st.gauges[g] = clamp(st.gauges[g] + 2 * UNIT, 0, 100);
        st.event = { seq: st.event.seq + 1, type: 'fund' };
      }
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.phaseEnds) return false;
    if (st.phase === 'intro') startRound(st, now);
    else if (st.phase === 'decide') resolve(st, now);
    else if (st.phase === 'result') afterResult(st, now);
    return true;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    if (st.over || st.phase !== 'decide') return;
    if (voteDone(st)) resolve(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const sc = SCENARIOS[st.cfg.theme], c = st.cur;
    st.gauges.forEach(g => { if (g < st.minGauge) st.minGauge = g; });
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.idx}-${st.phase}`,
      scenario: { id: st.cfg.theme, name: sc.name, icon: sc.icon, intro: sc.intro },
      gauges: sc.gauges.map((g, i) => ({ name: g[0], icon: g[1], v: st.gauges[i] })),
      idx: Math.min(st.idx + 1, st.rounds.length), total: st.rounds.length,
      endsAt: st.over ? 0 : st.phaseEnds, dur: st.dur,
      event: { seq: st.event.seq, type: st.event.type },
      players: st.players.map(p => ({ id: p.id, connected: st.connected[p.id] !== false })),
      hesitations: st.hesitations,
    };
    if (c && !st.over) {
      v.situation = c.sit;
      v.options = c.options.map(o => ({ i: o.i, text: o.text, vetoed: c.vetoed.includes(o.i) }));
      if (st.phase === 'decide') v.voted = st.players.filter(p => c.votes[p.id] != null).map(p => p.id);
      if (st.phase === 'result') {
        const r = c.result;
        v.outcome = {
          chosen: r.chosen, hesitated: r.hesitated, net: r.net, deltas: r.deltas,
          note: r.hesitated ? 'L\'équipe n\'a pas su trancher : la crise s\'aggrave partout.' : r.net >= 3 ? 'Excellente décision !' : r.net > 0 ? 'Ça passe plutôt bien.' : r.net === 0 ? 'Ni bien ni mal : la situation reste tendue.' : r.net > -3 ? 'Aïe, ça se complique…' : 'Catastrophe !',
          options: c.options.map(o => ({ i: o.i, text: o.text, fx: o.fx.slice(), vetoed: c.vetoed.includes(o.i) })),
        };
      }
    }
    if (st.phase === 'intro') v.intro = true;
    if (pid != null && st.byId[pid]) {
      const me = { role: st.roleOf[pid], res: { type: st.res[pid].type, used: st.res[pid].used, icon: RES[st.res[pid].type].icon, name: RES[st.res[pid].type].name, text: RES[st.res[pid].type].text } };
      if (c && st.phase === 'decide') {
        const conn = connectedIds(st);
        const mineFacts = [];
        c.facts.forEach((f, j) => { if (conn.length && conn[j % conn.length] === pid) mineFacts.push(`« ${c.options[f.i].text} » ${word(f.d)} la jauge ${sc.gauges[f.g][0]}.`); });
        me.facts = mineFacts;
        me.vote = c.votes[pid] == null ? null : c.votes[pid];
        const o = st.oracle[pid];
        if (o && o.round === st.idx) me.oracle = { i: o.i, lines: c.options[o.i].fx.map((d, g) => ({ g: sc.gauges[g][0], icon: sc.gauges[g][1], d })).filter(x => x.d) };
      }
      v.me = me;
    }
    if (st.over) {
      const avg = Math.round(st.gauges.reduce((a, b) => a + b, 0) / st.gauges.length);
      const good = st.history.filter(h => h.net > 0).length;
      v.result = {
        win: st.win,
        title: st.win ? (avg >= 70 ? 'Crise maîtrisée avec brio !' : 'Crise maîtrisée de justesse !') : 'La crise vous a submergés…',
        subtitle: st.win
          ? `${sc.name} : ${st.rounds.length} situations traversées, jauges moyennes à ${avg} %.`
          : `La jauge « ${sc.gauges[st.deadGauge][0]} » est tombée à zéro à la situation ${st.history.length}/${st.rounds.length}.`,
        ranking: [],
        stats: [
          { label: 'Situations traversées', value: `${st.history.length}/${st.rounds.length}` },
          { label: 'Bonnes décisions', value: good },
          { label: 'Hésitations', value: st.hesitations },
          { label: 'Jauges moyennes', value: `${avg} %` },
        ],
      };
    }
    return v;
  },
};

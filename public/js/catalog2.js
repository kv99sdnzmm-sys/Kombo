/* KOMBO — catalogue (suite) : branche les jeux jouables, leurs options, et ajoute les nouveaux modes.
 * Chargé après catalog.js. Les options envoyées au serveur sont validées par chaque jeu (sanitizeConfig). */
(function () {
  const K = window.KOMBO;
  const opt = (key, label, choices, def) => ({ key, label, choices: choices.map(([v, l]) => ({ v, l })), def });
  const DUR = (key = 'duree', v = ['courte', 'normale', 'longue']) => opt(key, 'Durée', [[v[0], 'Courte'], [v[1], 'Normale'], [v[2], 'Longue']], v[1]);
  const DUR_C = () => DUR('length', ['court', 'normal', 'long']);
  const DUR_S = () => DUR('length', ['short', 'normal', 'long']);
  const ALLU = ['famille', 'couple', 'couple_famille', 'amis', 'mixte', 'collegues'];
  const tile = (e, c1, c2) => `<svg class="art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="t${e.codePointAt(0)}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="300" fill="url(#t${e.codePointAt(0)})"/><circle cx="330" cy="40" r="90" fill="#fff" opacity=".08"/><circle cx="60" cy="270" r="110" fill="#000" opacity=".12"/><text x="200" y="195" font-size="130" text-anchor="middle">${e}</text></svg>`;

  /* id: [min, max, options] */
  const LIVE = {
    mission: [2, 8, [DUR(), opt('theme', 'Missions', [['mix', 'Mélange'], ['mots', 'Mots'], ['chiffres', 'Chiffres'], ['chaos', 'Chaos']], 'mix')]],
    fabrique: [2, 8, [DUR(), opt('theme', 'Création', [['surprise', 'Surprise'], ['recette', 'Recette'], ['invention', 'Invention'], ['affiche', 'Affiche de film'], ['plan', 'Plan d’évasion']], 'surprise')]],
    crise: [3, 12, [DUR(), opt('theme', 'Scénario', [['surprise', 'Surprise'], ['panne', 'Black-out'], ['fuite', 'Hôtel inondé'], ['client', 'Client furieux'], ['fete', 'Fête qui dérape'], ['espace', 'Station spatiale']], 'surprise')]],
    synchro: [2, 2, [DUR(), opt('variant', 'Variante', [['mix', 'Mélange'], ['mots', 'Mots'], ['couleurs', 'Couleurs'], ['chiffres', 'Chiffres']], 'mix')]],
    duo: [2, 2, [DUR(), opt('pack', 'Règles', [['mix', 'Mélange'], ['silence', 'Silence'], ['interdits', 'Mots interdits'], ['folie', 'Folie']], 'mix')]],
    complice: [2, 2, [DUR(), opt('variant', 'Variante', [['mix', 'Mélange'], ['mots', 'Mots'], ['grille', 'Grille'], ['dessin', 'Dessin']], 'mix')]],
    alliances: [4, 10, [DUR_C(), opt('variant', 'Variante', [['mix', 'Mélange'], ['dilemme', 'Dilemme'], ['chasse', 'Chasse au cerf'], ['butin', 'Butin']], 'mix')]],
    melange: [4, 10, [DUR_C(), opt('pack', 'Défis', [['mix', 'Mélange'], ['complicite', 'Complicité'], ['rapide', 'Rapide'], ['indices', 'Indices']], 'mix')]],
    marche: [3, 10, [DUR_C()]],
    imposteur: [4, 10, [DUR_S(), opt('impostors', 'Imposteurs', [['auto', 'Auto'], ['1', '1'], ['2', '2']], 'auto')]],
    cameleon: [3, 10, [DUR_S(), opt('chaos', 'Chaos', [['calm', 'Calme'], ['normal', 'Normal'], ['wild', 'Fou']], 'normal')]],
    connexions: [3, 10, [DUR()]],
    scenario: [3, 10, [DUR(), opt('genre', 'Genre', [['mix', 'Mélange'], ['aventure', 'Aventure'], ['comédie', 'Comédie'], ['mystère', 'Mystère'], ['science-fiction', 'Science-fiction']], 'mix')]],
    projet: [3, 12, [DUR(), opt('contraintes', 'Contraintes', [[1, '1 par joueur'], [2, '2 par joueur']], 1)]],
    negociation: [3, 10, [DUR()]],
    tueur: [5, 12, [opt('setting', 'Décor', [['manoir', 'Manoir'], ['village', 'Village'], ['station', 'Station']], 'manoir')]],
    escape: [1, 8, [opt('scenario', 'Scénario', [['hasard', 'Au hasard'], ['manoir', 'Manoir hanté'], ['labo', 'Laboratoire'], ['navette', 'Navette spatiale']], 'hasard'), opt('duration', 'Temps', [[12, '12 min'], [20, '20 min'], [30, '30 min']], 20)]],
    defis: [3, 12, [opt('level', 'Niveau', [['famille', 'Famille'], ['amis', 'Amis'], ['soiree', 'Soirée']], 'amis'), DUR()]],
    quiz: [1, 12, [opt('rounds', 'Questions', [[10, '10'], [15, '15'], [20, '20']], 15)]],
  };
  const NEW = [
    { id: 'tueur', home: 'amis', name: 'Qui est le tueur ?', c: ['#7a1a3a', '#12061f'], art: () => tile('🔪', '#7a1a3a', '#12061f'), players: '5–12', duration: '15–20 min', modes: ['Rôles secrets'], tag: 'Nuit, soupçons et vote', principle: 'Un ou plusieurs tueurs se cachent parmi vous. Le jour on débat et on vote, la nuit on agit en secret sur son téléphone.', rules: [] },
    { id: 'escape', home: 'mixte', name: 'Escape game', c: ['#0e8f7a', '#10203f'], art: () => tile('🗝️', '#0e8f7a', '#10203f'), players: '1–8', duration: '12–30 min', modes: ['Coopération', 'Solo'], tag: 'Enfermés : décrivez, déduisez, évadez-vous', principle: 'Chacun voit des indices différents sur son téléphone. Décrivez-les à voix haute pour ouvrir toutes les salles avant la fin du temps. Jouable seul avec un scénario dédié.', rules: [] },
    { id: 'quiz', home: 'mixte', name: 'Quiz éclair', c: ['#ffb21e', '#e0242e'], art: () => tile('⚡', '#ffb21e', '#e0242e'), players: '1–12', duration: '8–12 min', modes: ['Chacun pour soi', 'Équipes', 'Solo survie'], tag: 'Culture générale, vitesse et jokers', principle: 'Réponds vite et juste pour marquer. Seul, le mode survie : 3 vies, questions de plus en plus dures.', rules: [] },
    { id: 'defis', home: 'amis', name: 'Défis', c: ['#ff3fa4', '#ff8a1f'], art: () => tile('🔥', '#ff3fa4', '#ff8a1f'), players: '3–12', duration: '10–20 min', modes: ['Chacun pour soi'], tag: 'Question ou défi ? Les autres jugent', principle: 'Chacun son tour : question ou défi tiré de plus de 150 cartes. Les autres votent depuis leur téléphone.', rules: [] },
  ];
  K.GAMES.push(...NEW.map(g => Object.assign({ status: 'soon' }, g)));
  K.GAMES.forEach(g => {
    const l = LIVE[g.id];
    if (l) { g.status = 'ready'; g.min = l[0]; g.max = l[1]; g.players = l[0] === l[1] ? String(l[0]) : l[0] + '–' + l[1]; g.options = l[2]; }
    if (g.status === 'ready') g.also = (g.min === 2 && g.max === 2 ? ['couple', 'amis'] : ALLU).filter(u => u !== g.home);
  });
})();

'use strict';
/**
 * SYNCHRO — deux joueurs, mêmes choix, sans se parler.
 * Chaque manche : une consigne + des options. Chacun choisit en secret ; révélation simultanée.
 * Variantes : mots, couleurs, chiffres, pensées communes, mix. Score de complicité qui monte.
 * Action : { a:'pick', o:'<index d'option>' }  (re-choisir possible tant que tout le monde n'a pas choisi)
 */

// ---------- Banques de contenu (données) ----------
const MOTS = [
  'Un animal|chat,chien,lion,cheval,dauphin,lapin', 'Un fruit|pomme,banane,fraise,orange,cerise,raisin',
  'Un légume|carotte,tomate,courgette,brocoli,poireau,maïs', 'Un métier|médecin,pompier,cuisinier,professeur,pilote,facteur',
  'Un pays|France,Italie,Japon,Brésil,Canada,Égypte', 'Une ville|Paris,Londres,Rome,New York,Tokyo,Marseille',
  'Un sport|football,tennis,natation,judo,rugby,ski', 'Un instrument|guitare,piano,batterie,violon,flûte,trompette',
  'Un meuble|chaise,table,canapé,lit,armoire,bureau', 'Un vêtement|pull,chaussette,jean,casquette,manteau,écharpe',
  'Une boisson|eau,café,thé,limonade,jus d\'orange,lait', 'Un dessert|gâteau,glace,crêpe,tarte,mousse,macaron',
  'Un fromage|camembert,brie,comté,chèvre,roquefort,emmental', 'Un oiseau|moineau,aigle,pingouin,perroquet,hibou,canard',
  'Un insecte|abeille,fourmi,papillon,moustique,coccinelle,mouche', 'Un moyen de transport|vélo,train,avion,bateau,bus,trottinette',
  'Un film d\'animation|Shrek,Nemo,Cars,Toy Story,Ratatouille,Frozen', 'Un super-héros|Batman,Superman,Spider-Man,Hulk,Wonder Woman,Iron Man',
  'Une couleur de voiture|rouge,noire,blanche,grise,bleue,verte', 'Un jour de la semaine|lundi,mardi,mercredi,vendredi,samedi,dimanche',
  'Un mois de l\'année|janvier,mars,juin,août,octobre,décembre', 'Une saison|printemps,été,automne,hiver,mousson,sécheresse',
  'Un outil|marteau,tournevis,scie,pince,perceuse,clé', 'Une pièce de la maison|salon,cuisine,chambre,garage,cave,grenier',
  'Un objet de la salle de bains|savon,brosse à dents,serviette,peigne,miroir,shampoing', 'Un animal de la ferme|vache,cochon,mouton,poule,âne,chèvre',
  'Un animal sauvage|tigre,ours,loup,girafe,singe,zèbre', 'Un animal marin|requin,baleine,pieuvre,tortue,méduse,crabe',
  'Une fleur|rose,tulipe,marguerite,tournesol,lavande,orchidée', 'Un arbre|chêne,sapin,palmier,bouleau,pommier,saule',
  'Un jeu de société|Monopoly,Scrabble,Cluedo,Uno,échecs,Dobble', 'Un plat|pizza,pâtes,hamburger,couscous,raclette,sushi',
  'Un goût de glace|vanille,chocolat,fraise,pistache,citron,caramel', 'Un bruit|boum,ding,toc toc,bzzz,splash,clap',
  'Un objet qu\'on emporte en vacances|valise,maillot,lunettes de soleil,appareil photo,crème solaire,livre', 'Un appareil électrique|frigo,four,aspirateur,grille-pain,sèche-cheveux,micro-ondes',
  'Un réseau ou une appli|messagerie,vidéos,photos,carte,musique,jeux', 'Une émotion|joie,peur,colère,surprise,tristesse,fierté',
  'Un endroit pour se détendre|plage,canapé,jardin,spa,forêt,hamac', 'Une forme|cercle,carré,triangle,étoile,losange,cœur',
  'Un astre ou un lieu du ciel|Lune,Soleil,Mars,Saturne,comète,étoile', 'Un personnage de conte|Cendrillon,Pinocchio,le Petit Chaperon rouge,Blanche-Neige,le Chat botté,Peter Pan',
  'Un animal qu\'on caresse|chat,chien,lapin,cheval,hamster,cochon d\'Inde', 'Un accessoire de plage|parasol,seau,serviette,bouée,pelle,ballon',
  'Un mot de politesse|merci,bonjour,s\'il vous plaît,pardon,bravo,bonne nuit', 'Une activité du dimanche|sieste,balade,brunch,cinéma,jardinage,jeux de société',
];
const PENSEES = [
  'Plage|sable,soleil,vacances,mer,parasol,glace', 'Montagne|neige,ski,randonnée,sommet,chalet,air pur', 'Anniversaire|gâteau,cadeau,bougies,fête,ballons,chanson',
  'Noël|sapin,cadeaux,neige,père Noël,repas,guirlande', 'École|cartable,récréation,professeur,cahier,cantine,devoirs', 'Cinéma|pop-corn,écran,film,fauteuil,obscurité,billet',
  'Pizza|fromage,tomate,four,italienne,livraison,part', 'Océan|vagues,poisson,bateau,sel,profondeur,baleine', 'Forêt|arbres,champignons,calme,feuilles,promenade,oiseaux',
  'Cuisine|casserole,recette,four,odeur,tablier,assiette', 'Voyage|valise,avion,passeport,aventure,carte,souvenirs', 'Orage|éclair,tonnerre,pluie,nuages,peur,parapluie',
  'Café|matin,tasse,réveil,chaud,croissant,terrasse', 'Livre|histoire,page,bibliothèque,lecture,héros,couverture', 'Musique|rythme,concert,casque,chanson,danse,guitare',
  'Chat|ronron,moustaches,griffes,sieste,lait,poils', 'Chien|laisse,aboiement,balle,fidèle,promenade,os', 'Hiver|froid,manteau,cheminée,chocolat chaud,neige,écharpe',
  'Été|chaleur,glace,piscine,vacances,soleil,short', 'Mariage|robe,alliance,gâteau,danse,famille,bouquet', 'Hôpital|docteur,blouse,piqûre,urgences,infirmière,lit',
  'Cirque|clown,trapèze,chapiteau,magicien,lion,acrobate', 'Pirate|trésor,bateau,perroquet,carte,crochet,rhum', 'Espace|fusée,étoiles,astronaute,planète,gravité,Lune',
  'Château|roi,tour,douves,princesse,chevalier,dragon', 'Jardin|fleurs,tondeuse,arrosoir,légumes,herbe,terrasse', 'Supermarché|caddie,caisse,rayon,promotion,sac,courses',
  'Vacances|repos,valise,plage,soleil,liberté,photos', 'Sport|effort,équipe,ballon,victoire,sueur,stade', 'Fête|musique,amis,danse,boissons,confettis,bruit',
  'Neige|bonhomme,ski,froid,blanc,traîneau,flocon', 'Magie|baguette,lapin,chapeau,tour,mystère,cartes', 'Train|gare,voyage,rails,billet,quai,vitesse',
  'Restaurant|menu,serveur,addition,réservation,table,dessert', 'Dormir|lit,rêve,oreiller,nuit,pyjama,ronfler', 'Chocolat|noir,gourmandise,Pâques,fondant,cacao,tablette',
  'Camping|tente,feu,étoiles,moustiques,sac de couchage,guitare', 'Pluie|parapluie,flaque,nuages,bottes,gouttes,arc-en-ciel', 'Ordinateur|clavier,écran,souris,internet,bug,fichier',
  'Mer|bleu,sel,bateau,coquillage,vagues,horizon', 'Bébé|couche,biberon,sourire,pleurs,doudou,berceau', 'Dessin animé|télé,héros,couleurs,enfance,samedi matin,voix',
  'Danse|musique,rythme,pas,scène,partenaire,soirée', 'Voiture|route,volant,embouteillage,essence,vitesse,permis', 'Soleil|chaleur,lumière,jaune,été,lunettes,bronzage',
  'Marché|fruits,légumes,étals,samedi,panier,odeurs', 'Piscine|maillot,plongeon,chlore,bouée,eau,serviette',
];
const COULEURS = [
  ['Rouge', '#e63946'], ['Orange', '#ff8c1a'], ['Jaune', '#ffd23f'], ['Vert', '#2fbf4a'], ['Turquoise', '#1ec8c8'], ['Bleu', '#2b6cff'],
  ['Violet', '#7a3cf0'], ['Rose', '#ff5fb0'], ['Marron', '#8a5a2b'], ['Gris', '#8c93a3'], ['Blanc', '#f5f5f7'], ['Noir', '#15151f'],
  ['Beige', '#e4cfa8'], ['Bordeaux', '#7a1230'], ['Vert foncé', '#14663a'], ['Bleu marine', '#142a6b'],
];
const COULEURS_Q = [
  'La couleur de l\'amour', 'La couleur d\'un coucher de soleil', 'La couleur de la chance', 'La couleur d\'un ciel d\'été', 'La couleur du danger',
  'La couleur de la nature', 'La couleur d\'un bonbon', 'La couleur de Noël', 'La couleur de la tristesse', 'La couleur de l\'énergie',
  'La couleur de la fête', 'La couleur d\'un gâteau d\'anniversaire', 'La couleur de la mer', 'La couleur d\'un monstre rigolo', 'La couleur du courage',
  'La couleur d\'une voiture de sport', 'La couleur d\'une chambre de bébé', 'La couleur de l\'été', 'La couleur d\'une soirée cosy', 'La couleur du mystère',
  'La couleur d\'un super-héros', 'La couleur d\'une glace', 'La couleur de l\'automne', 'La couleur d\'un jour de pluie', 'La couleur de la joie',
  'La couleur d\'un canapé', 'La couleur d\'un fruit', 'La couleur d\'une licorne', 'La couleur d\'un pull de Noël moche', 'La couleur du lundi matin',
  'La couleur d\'un vêtement chic', 'La couleur d\'un nuage d\'orage', 'La couleur d\'un jus de fruit', 'La couleur d\'une potion magique', 'La couleur du week-end',
  'La couleur d\'un vélo', 'La couleur d\'une piscine', 'La couleur de la sagesse', 'La couleur d\'un feu d\'artifice', 'La couleur d\'une bonne nouvelle',
  'La couleur d\'une valise', 'La couleur de l\'ennui', 'La couleur d\'un cadeau',
];
// [consigne, min, max, filtre]
const CHIFFRES = (() => {
  const out = [];
  const R = [[1, 5], [1, 10], [0, 9], [1, 20], [1, 30], [1, 50], [1, 100], [10, 99], [100, 999], [1, 1000]];
  for (const [lo, hi] of R) {
    out.push([`Un nombre entre ${lo} et ${hi}`, lo, hi, 'all']);
    if (hi - lo >= 9) {
      out.push([`Un nombre pair entre ${lo} et ${hi}`, lo, hi, 'pair']);
      out.push([`Un nombre impair entre ${lo} et ${hi}`, lo, hi, 'impair']);
    }
  }
  out.push(['Ton chiffre porte-bonheur', 0, 9, 'all'], ['Un âge', 1, 99, 'all'], ['Un nombre de personnes à une fête', 2, 40, 'all'],
    ['Une note sur 20', 0, 20, 'all'], ['Un multiple de 5', 5, 100, 'x5'], ['Un multiple de 10', 10, 200, 'x10'], ['Un nombre premier', 2, 50, 'prem'],
    ['Une température en degrés', 0, 40, 'all'], ['Un nombre de minutes', 1, 60, 'all'], ['Un nombre d\'heures', 1, 24, 'all'],
    ['Un nombre de kilomètres', 1, 100, 'all'], ['Un prix en euros', 1, 50, 'all']);
  return out;
})();
const FILT = { all: () => true, pair: n => n % 2 === 0, impair: n => n % 2 === 1, x5: n => n % 5 === 0, x10: n => n % 10 === 0, prem: n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; } };

const TYPES = ['mots', 'couleurs', 'chiffres', 'pensees'];
const VARIANTS = ['mots', 'couleurs', 'chiffres', 'pensees', 'mix'];
const ROUNDS = { courte: 7, normale: 10, longue: 14 };
const CHOOSE_MS = 22000, REVEAL_MS = 6500;
const LEVELS = ['Inconnus', 'Voisins', 'Copains', 'Complices', 'Âmes sœurs', 'Télépathes'];

const BANKS = { mots: MOTS, couleurs: COULEURS_Q, chiffres: CHIFFRES, pensees: PENSEES };

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const ints = (a, max) => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < max).slice(-200) : []);

/** Tire un élément jamais vu (mémoire seen[type]) ; remet à zéro quand la banque est épuisée. */
function draw(seen, type, rng) {
  const n = BANKS[type].length;
  const mem = seen[type] = seen[type] || [];
  let free = [];
  for (let i = 0; i < n; i++) if (!mem.includes(i)) free.push(i);
  if (!free.length) { mem.length = 0; free = Array.from({ length: n }, (_, i) => i); }
  const i = free[Math.floor(rng() * free.length)];
  mem.push(i);
  return i;
}

function buildRound(type, seen, rng, players) {
  const i = draw(seen, type, rng);
  let prompt, opts;
  if (type === 'mots' || type === 'pensees') {
    const [p, list] = BANKS[type][i].split('|');
    prompt = type === 'pensees' ? `Quel mot évoque « ${p} » ?` : p;
    opts = shuffle(list.split(','), rng).map(label => ({ label }));
  } else if (type === 'couleurs') {
    prompt = BANKS.couleurs[i];
    opts = shuffle(COULEURS, rng).slice(0, 6).map(([label, hex]) => ({ label, hex }));
  } else {
    const [p, lo, hi, f] = BANKS.chiffres[i];
    const pool = [];
    for (let n = lo; n <= hi; n++) if (FILT[f](n)) pool.push(n);
    const pickN = pool.length <= 10 ? pool : shuffle(pool, rng).slice(0, 8).sort((a, b) => a - b);
    prompt = p; opts = pickN.map(n => ({ label: String(n) }));
  }
  // ordre d'affichage propre à chaque joueur (pas de « je prends toujours le premier »)
  const order = {};
  for (const pl of players) order[pl.id] = shuffle(opts.map((_, k) => k), rng);
  return { type, prompt, opts, order };
}

function levelOf(bond) { return Math.min(LEVELS.length - 1, Math.floor(bond / 17)); }

function startChoose(st, now) {
  st.phase = 'choose';
  st.cur = st.rounds[st.idx];
  st.picks = {};
  st.lockAt = {};
  st.endsAt = now + CHOOSE_MS;
  st.last = null;
}

function resolve(st, now) {
  const ids = st.players.map(p => p.id);
  const picks = ids.map(id => st.picks[id]);
  const all = picks.every(p => p !== undefined);
  const match = all && new Set(picks).size === 1;
  const final = st.idx === st.rounds.length - 1;
  let pts = 0;
  if (match) {
    st.streak += 1;
    st.best = Math.max(st.best, st.streak);
    const lastLock = Math.max.apply(null, ids.map(id => st.lockAt[id] || now));
    const speed = Math.round(30 * Math.max(0, st.endsAt - lastLock) / CHOOSE_MS);
    pts = (100 + 25 * Math.min(st.streak - 1, 4) + speed) * (final ? 2 : 1);
    st.matches += 1;
    st.bond = Math.min(100, st.bond + 18);
  } else {
    st.streak = 0;
    st.bond = Math.max(0, st.bond - 8);
  }
  st.score += pts;
  st.track.push(match ? 1 : 0);
  st.history.push({ p: st.cur.prompt, t: st.cur.type, m: match ? 1 : 0, c: ids.map(id => (st.picks[id] === undefined ? null : st.cur.opts[st.picks[id]].label)) });
  st.last = { match, pts, picks: Object.assign({}, st.picks) };
  st.event = { seq: st.event.seq + 1, type: match ? 'match' : 'miss' };
  st.phase = 'reveal';
  st.endsAt = now + (final ? REVEAL_MS + 1500 : REVEAL_MS);
}

function maybeResolve(st, now) {
  if (st.phase !== 'choose') return;
  const on = st.players.filter(p => st.connected[p.id] !== false);
  if (on.length && on.every(p => st.picks[p.id] !== undefined)) resolve(st, now);
}

function finish(st) {
  st.over = true; st.phase = 'over';
  const total = st.rounds.length;
  st.win = st.matches * 2 >= total;
}

module.exports = {
  id: 'synchro', min: 2, max: 2, modes: ['coop'], needsTeams: 0,
  defaultConfig: { variant: 'mix', duree: 'normale' },
  content: { MOTS, PENSEES, COULEURS_Q, COULEURS, CHIFFRES },

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    return {
      variant: VARIANTS.includes(cfg.variant) ? cfg.variant : 'mix',
      duree: ROUNDS[cfg.duree] ? cfg.duree : 'normale',
      _seen: { mots: ints(sn.mots, MOTS.length), couleurs: ints(sn.couleurs, COULEURS_Q.length), chiffres: ints(sn.chiffres, CHIFFRES.length), pensees: ints(sn.pensees, PENSEES.length) },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.sanitizeConfig(config || {}), { mode: 'coop' });
    const list = players.slice(0, 2).map(p => ({ id: p.id, name: p.name, team: null }));
    const total = ROUNDS[cfg.duree];
    const seen = cfg._seen;
    let types;
    if (cfg.variant === 'mix') {
      types = [];
      while (types.length < total) types.push(...shuffle(TYPES, rng));
      types = types.slice(0, total);
    } else types = Array.from({ length: total }, () => cfg.variant);
    const rounds = types.map(t => buildRound(t, seen, rng, list));
    const st = {
      cfg, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      rounds, idx: 0, phase: 'choose', picks: {}, lockAt: {}, cur: null, endsAt: 0,
      score: 0, bond: 30, streak: 0, best: 0, matches: 0, track: [], history: [], last: null,
      event: { seq: 0, type: null }, over: false, win: null, seen,
    };
    startChoose(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || action.a !== 'pick') return { error: 'Action inconnue.' };
    if (st.phase !== 'choose') return { error: 'Attends la prochaine manche.' };
    const o = Number(action.o);
    if (!Number.isInteger(o) || o < 0 || o >= st.cur.opts.length) return { error: 'Option inconnue.' };
    const allPicked = st.players.every(p => st.picks[p.id] !== undefined);
    if (allPicked) return { error: 'Trop tard.' };
    st.connected[pid] = true;
    st.picks[pid] = o;
    st.lockAt[pid] = now;
    maybeResolve(st, now);
    return undefined;
  },

  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'choose') { resolve(st, now); return true; }
    if (st.phase === 'reveal') {
      if (st.idx + 1 >= st.rounds.length) { finish(st); return true; }
      st.idx += 1; startChoose(st, now);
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
    const reveal = st.phase === 'reveal' || st.over;
    const cur = st.cur;
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.idx}-${st.phase}`,
      idx: st.idx, total: st.rounds.length, final: st.idx === st.rounds.length - 1,
      type: cur.type, prompt: cur.prompt,
      endsAt: st.over ? 0 : st.endsAt, dur: st.phase === 'choose' ? CHOOSE_MS : REVEAL_MS,
      score: st.score, bond: st.bond, level: levelOf(st.bond), levels: LEVELS, streak: st.streak, best: st.best, matches: st.matches,
      track: st.track.slice(), variant: st.cfg.variant,
      event: { seq: st.event.seq, type: st.event.type },
      locked: st.players.map(p => ({ id: p.id, done: st.picks[p.id] !== undefined, connected: st.connected[p.id] !== false })),
    };
    if (st.phase === 'choose') {
      const isPlayer = pid != null && st.byId[pid];
      const ord = isPlayer ? st.cur.order[pid] : st.cur.opts.map((_, k) => k);
      v.opts = ord.map(k => ({ i: k, label: cur.opts[k].label, hex: cur.opts[k].hex || null }));
      if (isPlayer) v.mine = st.picks[pid] === undefined ? null : st.picks[pid];
    } else if (reveal && st.last) {
      v.opts = cur.opts.map((o, k) => ({ i: k, label: o.label, hex: o.hex || null }));
      v.reveal = { match: st.last.match, pts: st.last.pts, picks: st.last.picks };
    }
    if (st.over) {
      const total = st.rounds.length, pct = Math.round(100 * st.matches / total);
      const title = pct >= 90 ? 'Télépathes !' : pct >= 70 ? 'Âmes sœurs !' : pct >= 50 ? 'De vrais complices' : pct >= 30 ? 'Sur la même longueur d\'onde… parfois' : 'Deux inconnus (ou presque)';
      v.history = st.history.map(h => ({ p: h.p, m: h.m, c: h.c }));
      v.result = {
        win: !!st.win, title,
        subtitle: `${st.matches} accord${st.matches > 1 ? 's' : ''} sur ${total} manches — niveau ${LEVELS[levelOf(st.bond)]}.`,
        ranking: [],
        stats: [
          { label: 'Accords', value: `${st.matches}/${total}` },
          { label: 'Plus longue série', value: st.best },
          { label: 'Complicité finale', value: `${st.bond}%` },
          { label: 'Score', value: st.score },
        ],
      };
    }
    return v;
  },
};

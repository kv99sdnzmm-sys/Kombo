'use strict';
/* DÉFIS — « action ou vérité » en mieux. Un joueur est tiré au sort, choisit Question ou Défi, l'accomplit,
 * les autres jugent (valide / refuse) depuis leur téléphone. Niveaux : famille / amis / soirée (sans vulgarité). */
const PICK_MS = 20000, PLAY_Q_MS = 30000, PLAY_D_MS = 45000, VOTE_MS = 15000, VERDICT_MS = 4500;
const TURNS = { courte: 1, normale: 2, longue: 3 };

const Q = {
  famille: ['Quel est ton plus beau souvenir de vacances ?', 'Quel super-pouvoir choisirais-tu et pourquoi ?', 'Quel plat pourrais-tu manger tous les jours ?', 'Quelle est la chose la plus drôle qui te soit arrivée à l’école ?', 'Si tu pouvais dîner avec un personnage de film, lequel ?', 'Quel animal serais-tu et pourquoi ?', 'Quelle est ta plus grande peur ridicule ?', 'Quel est le meilleur cadeau que tu aies reçu ?', 'Quel métier rêvais-tu de faire enfant ?', 'Quelle est la dernière chose qui t’a fait éclater de rire ?', 'Quel est ton dessin animé préféré de tous les temps ?', 'Si tu gagnais 1 000 € maintenant, qu’en ferais-tu ?', 'Quelle règle de la maison changerais-tu ?', 'Quelle est ta pire bêtise d’enfant ?', 'Quel endroit du monde rêves-tu de visiter ?', 'Quel membre de la famille te fait le plus rire ?', 'Quelle chanson te met toujours de bonne humeur ?', 'Quelle est ta plus grande qualité selon toi ?', 'Quel jeu de société te rend mauvais perdant ?', 'Quelle odeur te rappelle ton enfance ?', 'Si tu étais invisible une heure, que ferais-tu ?', 'Quel est ton mot préféré en français ?', 'Quel talent caché as-tu ?', 'Quelle est la meilleure blague que tu connaisses ?', 'Quel film pourrais-tu revoir cent fois ?'],
  amis: ['Quelle est ta plus grosse honte en public ?', 'Quel est ton plus gros mensonge sans conséquence ?', 'Qui dans ce groupe ferait le meilleur colocataire ?', 'Quelle appli utilises-tu le plus et combien d’heures par jour ?', 'Quel est ton pire rendez-vous ?', 'Quel est le surnom le plus embarrassant qu’on t’ait donné ?', 'Quelle est la dernière chose que tu as cherchée sur internet ?', 'Avec qui d’ici partirais-tu en road trip ?', 'Quel est ton plus gros défaut en amitié ?', 'Quelle habitude agace le plus tes amis ?', 'Quelle chanson as-tu honte d’aimer ?', 'Quel est le pire cadeau que tu aies offert ?', 'Quelle excuse bidon as-tu déjà utilisée pour annuler une soirée ?', 'Quel est le message que tu regrettes d’avoir envoyé ?', 'Qui ici est le plus susceptible de devenir célèbre ?', 'Quelle série as-tu regardée en cachette ?', 'Quel est ton talent le plus inutile ?', 'Quelle est ta plus grosse folie dépensée ?', 'Quel est le souvenir de soirée dont tu te souviens le mieux ?', 'Si tu devais échanger ta vie avec quelqu’un d’ici, qui ?', 'Quel est ton plus gros rêve fou ?', 'Quel défaut chez les autres te rend dingue ?', 'Quelle est la pire coupe de cheveux que tu aies eue ?', 'Quelle est ta plus grosse peur en voyage ?', 'Quelle est la dernière fois que tu as pleuré devant un film ?'],
  soiree: ['Quel est le moment le plus gênant de ta vie sociale ?', 'Quelle personne ici te surprend le plus ?', 'Quel est ton plus gros regret de jeunesse ?', 'Quelle est la chose la plus folle que tu aies faite pour impressionner quelqu’un ?', 'Quel secret inoffensif n’as-tu jamais avoué ?', 'Quelle est la pire idée que tu aies eue en soirée ?', 'Quelle est la chose la plus audacieuse que tu aies osée ?', 'À qui d’ici confierais-tu ton téléphone déverrouillé ?', 'Quel est le plus gros mensonge que tu aies raconté à ta famille ?', 'Quel est ton « guilty pleasure » numéro un ?', 'Quelle est la chose la plus bizarre que tu aies mangée ?', 'Qui ici aurait le plus de chances de survivre sur une île déserte ?', 'Quelle est ta pire expérience professionnelle ?', 'Quel défi n’oserais-tu jamais relever ?', 'Quelle est la plus grosse dispute pour une raison stupide que tu aies eue ?', 'Quel est le dernier mensonge que tu as dit ?', 'Quelle célébrité aurais-tu aimé rencontrer ?', 'Si ta vie était un film, quel en serait le titre ?', 'Quelle est la pire chose que tu aies faite en cours ou au travail ?', 'Quelle personne d’ici est la plus drôle sans le savoir ?', 'Quelle est la chose la plus chère que tu aies cassée ?', 'Quelle est ta plus grande hantise le matin ?', 'Quelle chose te donne immédiatement le fou rire ?', 'À quoi ressemble ta journée parfaite ?', 'Quel est ton plus gros coup de chance ?'],
};
const D = {
  famille: ['Imite un animal pendant 10 secondes.', 'Fais le tour de la pièce en marchant comme un robot.', 'Raconte une blague en prenant l’accent de ton choix.', 'Fais 10 sauts de grenouille.', 'Chante le refrain d’une chanson sans que personne ne la nomme... ils doivent la deviner.', 'Fais rire quelqu’un sans parler ni le toucher.', 'Mime un métier, les autres devinent.', 'Parle comme un pirate pendant les 30 prochaines secondes.', 'Dessine dans l’air un animal, les autres devinent.', 'Fais le plus long « chut » silencieux possible pendant 15 secondes sans rire.', 'Marche en crabe jusqu’à la porte et reviens.', 'Récite l’alphabet à l’envers le plus loin possible.', 'Fais la statue pendant 20 secondes quoi qu’il arrive.', 'Fais une grimace de ton choix et garde-la 10 secondes.', 'Invente un petit slogan publicitaire pour un objet de la pièce.', 'Danse comme un dinosaure pendant 10 secondes.', 'Fais un compliment sincère à chaque joueur.', 'Parle sans fermer la bouche pendant 15 secondes.', 'Chante « Joyeux anniversaire » en opéra.', 'Fais le tour de la pièce sur un pied.', 'Raconte ta journée en 5 mots maximum.', 'Imite un joueur, les autres devinent qui.', 'Fais 5 pompes ou 10 flexions.', 'Mime une scène de film célèbre.', 'Tiens en équilibre un livre sur la tête en marchant 5 pas.'],
  amis: ['Imite l’un des joueurs jusqu’à ce qu’on le reconnaisse.', 'Fais ta meilleure danse de victoire de footballeur.', 'Parle avec un accent différent jusqu’à ton prochain tour.', 'Lis le dernier SMS que tu as envoyé (en omettant les noms).', 'Fais 20 secondes de stand-up improvisé sur un sujet tiré par un joueur.', 'Fais le chat qui tombe d’un meuble, avec bruitages.', 'Laisse un joueur choisir un surnom que tu garderas toute la soirée.', 'Mime une chanson, les autres doivent la deviner.', 'Fais le discours de remerciement d’un oscar pour un exploit ridicule.', 'Échange un vêtement ou accessoire avec ton voisin pour 3 tours.', 'Envoie un emoji de ton choix à la dernière personne de ta liste d’appels (au hasard).', 'Raconte une histoire en trois phrases, chaque phrase commençant par une lettre imposée.', 'Fais un selfie avec la pire grimace possible et montre-le.', 'Danse sans musique pendant 20 secondes avec le plus de sérieux possible.', 'Fais un beatbox, même raté, pendant 10 secondes.', 'Parle uniquement en questions pendant 1 minute.', 'Fais un défilé de mode dans la pièce.', 'Joue la scène d’un film d’horreur dans le rôle de la victime.', 'Fais deviner un mot en ne faisant que des bruitages.', 'Joue le présentateur météo d’une tempête de pizza.', 'Parle en rimes jusqu’à ton prochain tour.', 'Fais ton meilleur cri de Tarzan.', 'Tiens la planche pendant 30 secondes.', 'Imite une célébrité pendant 15 secondes.', 'Dis une phrase de ton choix en essayant de ne pas rire alors que tout le monde te fait des grimaces.'],
  soiree: ['Fais ton meilleur numéro de karaoké de 20 secondes sans musique.', 'Fais un toast improvisé pour chaque personne présente.', 'Joue la scène d’un film romantique avec un objet de la pièce.', 'Laisse les autres te coiffer en 30 secondes.', 'Raconte ta plus belle anecdote de soirée en moins d’une minute.', 'Fais le tour de la pièce en dansant le plus ridiculement possible.', 'Imite un animal en train de tomber amoureux.', 'Fais un discours de mariage pour deux objets au hasard.', 'Parle avec la voix d’un narrateur de documentaire pendant 1 minute.', 'Fais un strip-tease... de manteau/veste uniquement, avec élégance exagérée.', 'Pose pour un faux portrait de famille avec un autre joueur.', 'Appelle un proche et chante-lui une phrase de chanson (avec son accord !).', 'Défi imitation : choisis quelqu’un d’ici et fais-le parler de politique.', 'Joue un sketch de publicité pour un produit imaginaire absurde.', 'Fais le plus long compliment possible à ton voisin de gauche.', 'Tiens-toi en chaise murale 30 secondes.', 'Raconte un faux souvenir d’enfance très convaincant ; les autres devinent si c’est vrai.', 'Mime un film, les autres devinent.', 'Remplace ta voix par celle d’un dessin animé pendant 1 minute.', 'Lance une chorégraphie, les autres doivent la copier.', 'Fais un rap improvisé sur le prénom de chaque joueur.', 'Fais une déclaration d’amour à un aliment.', 'Interprète une scène de théâtre dramatique avec comme texte la liste de courses.', 'Joue le rôle d’un guide de musée qui présente un objet banal.', 'Fais le tour de la pièce les yeux fermés guidé par un joueur.'],
};

function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/* Ordre des cartes : jamais jouées d'abord (mémoire _seen), puis le reste, mélangés. */
function order(bank, key, rng, seen) {
  const s = seen && Array.isArray(seen[key]) ? seen[key] : [];
  const idx = bank.map((_, i) => i), fresh = shuffle(idx.filter(i => !s.includes(i)), rng), old = shuffle(idx.filter(i => s.includes(i)), rng);
  return fresh.concat(old);
}
const LV = ['famille', 'amis', 'soiree'];

module.exports = {
  id: 'defis', min: 3, max: 12, modes: ['solo'], needsTeams: 0,
  defaultConfig: { level: 'amis', duree: 'normale' },
  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const out = { level: LV.includes(cfg.level) ? cfg.level : 'amis', duree: TURNS[cfg.duree] ? cfg.duree : 'normale' };
    if (cfg._seen && typeof cfg._seen === 'object') out._seen = cfg._seen;
    return out;
  },
  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config), { mode: 'solo' });
    const seen = config && config._seen && typeof config._seen === 'object' ? config._seen : null;
    // Les cartes du niveau choisi, plus celles des niveaux « plus doux » pour la variété.
    const lvls = LV.slice(0, LV.indexOf(cfg.level) + 1);
    const qs = [], ds = [];
    lvls.forEach(l => { Q[l].forEach((t, i) => qs.push({ t, k: 'q:' + l + ':' + i })); D[l].forEach((t, i) => ds.push({ t, k: 'd:' + l + ':' + i })); });
    const qo = shuffle(qs.map((c, i) => i), rng), dlo = shuffle(ds.map((c, i) => i), rng);
    const seenKeys = new Set(seen && Array.isArray(seen.cards) ? seen.cards : []);
    const pri = (arr, bank) => arr.filter(i => !seenKeys.has(bank[i].k)).concat(arr.filter(i => seenKeys.has(bank[i].k)));
    const turns = TURNS[cfg.duree], n = players.length;
    let queue = [];
    for (let t = 0; t < turns; t++) queue = queue.concat(shuffle(players.map(p => p.id), rng));
    const st = {
      cfg, seen, qs, ds, qo: pri(qo, qs), dlo: pri(dlo, ds), qi: 0, di: 0,
      players: players.map(p => ({ id: p.id, name: p.name, connected: true })),
      score: Object.fromEntries(players.map(p => [p.id, 0])), done: Object.fromEntries(players.map(p => [p.id, 0])), skips: Object.fromEntries(players.map(p => [p.id, 0])),
      queue, turn: -1, cur: null, phase: 'pick', kind: null, card: null, endsAt: 0, votes: {}, verdict: null, n,
      key: 'start', over: false, log: [],
    };
    nextTurn(st, now);
    return st;
  },
  act(st, pid, a, now) {
    if (!a || st.over) return;
    const P = st.players.find(p => p.id === pid); if (!P) return;
    if (st.phase === 'pick') {
      if (pid !== st.cur) return { error: 'Ce n’est pas ton tour.' };
      if (a.a === 'pick' && (a.k === 'q' || a.k === 'd')) return startPlay(st, a.k, now);
    } else if (st.phase === 'play') {
      if (pid === st.cur) {
        if (a.a === 'done') { st.endsAt = Math.min(st.endsAt, now); return startVote(st, now); }
        if (a.a === 'skip') { if (st.skips[pid] >= 1) return { error: 'Tu as déjà passé une fois.' }; st.skips[pid]++; st.score[pid] = Math.max(0, st.score[pid] - 1); return finishTurn(st, now, 'skip'); }
      }
    } else if (st.phase === 'vote') {
      if (pid === st.cur) return { error: 'Tu ne peux pas voter pour toi.' };
      if (a.a === 'vote' && (a.v === 'ok' || a.v === 'no')) { st.votes[pid] = a.v; st.key = 'vote' + st.turn + ':' + Object.keys(st.votes).length; if (allVoted(st)) return finishTurn(st, now, 'vote'); return; }
    }
  },
  tick(st, now) {
    if (st.over) return false;
    const cur = st.players.find(p => p.id === st.cur);
    if (st.phase !== 'verdict' && cur && !cur.connected && st.phase !== 'vote') { finishTurn(st, now, 'absent'); return true; }
    if (now < st.endsAt) return false;
    if (st.phase === 'pick') { startPlay(st, ['q', 'd'][Math.floor(Math.random() * 2)], now); return true; }
    if (st.phase === 'play') { startVote(st, now); return true; }
    if (st.phase === 'vote') { finishTurn(st, now, 'vote'); return true; }
    if (st.phase === 'verdict') { nextTurn(st, now); return true; }
    return false;
  },
  presence(st, pid, connected, now) { const p = st.players.find(x => x.id === pid); if (p) p.connected = connected; if (st.phase === 'vote' && allVoted(st)) finishTurn(st, now, 'vote'); },
  isOver(st) { return !!st.over; },
  view(st, pid, now) {
    const voters = st.players.filter(p => p.id !== st.cur && p.connected);
    const v = {
      phase: st.phase, over: st.over, key: st.key, level: st.cfg.level, cur: st.cur, kind: st.kind, card: st.card ? st.card.t : null,
      endsAt: st.endsAt, dur: st.phase === 'pick' ? PICK_MS : st.phase === 'play' ? (st.kind === 'd' ? PLAY_D_MS : PLAY_Q_MS) : st.phase === 'vote' ? VOTE_MS : VERDICT_MS,
      turn: Math.max(0, st.turn) + 1, total: st.queue.length, scores: st.players.map(p => ({ id: p.id, score: st.score[p.id], done: st.done[p.id] })),
      voted: Object.keys(st.votes).length, voters: voters.length,
    };
    if (st.phase === 'verdict' && st.verdict) v.verdict = st.verdict;
    if (pid) v.mine = { me: pid === st.cur, canVote: st.phase === 'vote' && pid !== st.cur, vote: st.votes[pid] || null, canSkip: pid === st.cur && st.skips[pid] < 1 };
    if (st.over) {
      const rk = st.players.map(p => ({ id: p.id, score: st.score[p.id] })).sort((a, b) => b.score - a.score);
      rk.forEach((r, i) => { r.rank = i && r.score === rk[i - 1].score ? rk[i - 1].rank : i + 1; r.team = null; });
      v.result = { win: null, title: 'Fin des défis !', subtitle: 'Le plus audacieux gagne.', ranking: rk, stats: [{ label: 'Tours joués', value: st.queue.length }, { label: 'Niveau', value: { famille: 'Famille', amis: 'Amis', soiree: 'Soirée' }[st.cfg.level] }] };
    }
    return v;
  },
};

function allVoted(st) { const ids = st.players.filter(p => p.id !== st.cur && p.connected).map(p => p.id); return ids.length === 0 || ids.every(id => st.votes[id]); }
function nextTurn(st, now) {
  st.turn++;
  if (st.turn >= st.queue.length) return endGame(st, now);
  st.cur = st.queue[st.turn]; st.phase = 'pick'; st.kind = null; st.card = null; st.votes = {}; st.verdict = null; st.endsAt = now + PICK_MS; st.key = 'pick' + st.turn;
  const P = st.players.find(p => p.id === st.cur); if (P && !P.connected) finishTurn(st, now, 'absent');
}
function startPlay(st, k, now) {
  const bank = k === 'q' ? st.qs : st.ds, ord = k === 'q' ? st.qo : st.dlo, i = k === 'q' ? st.qi++ : st.di++;
  st.card = bank[ord[i % ord.length]]; st.kind = k; st.phase = 'play'; st.endsAt = now + (k === 'd' ? PLAY_D_MS : PLAY_Q_MS); st.key = 'play' + st.turn;
  if (st.seen) { (st.seen.cards = st.seen.cards || []).push(st.card.k); if (st.seen.cards.length > 400) st.seen.cards.splice(0, st.seen.cards.length - 400); }
}
function startVote(st, now) { st.phase = 'vote'; st.votes = {}; st.endsAt = now + VOTE_MS; st.key = 'vote' + st.turn; if (allVoted(st)) finishTurn(st, now, 'vote'); }
function finishTurn(st, now, why) {
  let ok = 0, no = 0; for (const id in st.votes) st.votes[id] === 'ok' ? ok++ : no++;
  const win = why === 'vote' && ok > no;
  if (win) { const pts = st.kind === 'd' ? 2 : 1; st.score[st.cur] += pts; st.done[st.cur]++; }
  st.verdict = { ok, no, win, why, pts: win ? (st.kind === 'd' ? 2 : 1) : 0 };
  st.phase = 'verdict'; st.endsAt = now + VERDICT_MS; st.key = 'verdict' + st.turn;
}
function endGame(st, now) { st.over = true; st.phase = 'end'; st.key = 'end'; }

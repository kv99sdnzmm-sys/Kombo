'use strict';
/**
 * DUO IMPOSSIBLE — deux joueurs, des missions, des règles de communication absurdes.
 * Chaque mission = un mini-défi (séquence, grille, mot mystère, ordre) + une règle de communication
 * (un seul parle, mots interdits, écran réservé…). Les rôles alternent. 3 vies.
 * Actions : ready | fault | sym{s} | cell{i} | clear | submit | guess{w} | play{n}
 */

// ---------- Banques de contenu ----------
const FLAVORS = {
  sequence: ['Code du coffre-fort', 'Désamorçage de la bombe', 'Mélodie du piano magique', 'Ouverture du portail secret', 'Cadenas de la bibliothèque', 'Danse des lumières',
    'Mot de passe du laboratoire', 'Recette de la potion', 'Sonnette de l\'espion', 'Jeu de lumières du concert', 'Séquence de décollage', 'Clavier du vieux manoir'],
  grille: ['Plan du trésor', 'Mosaïque à reproduire', 'Carte des pièges', 'Plan de l\'évasion', 'Constellation à retrouver', 'Motif du tapis magique', 'Cases piégées du château',
    'Code lumineux', 'Œuvre du musée', 'Empreintes sur le sable', 'Tableau de bord clignotant', 'Vitrail à restaurer'],
  devine: ['Mot mystère de l\'espion', 'Objet caché du magicien', 'Mot de passe oral', 'Réponse de l\'énigme', 'Mot secret du pirate', 'Colis à identifier', 'Commande au restaurant',
    'Suspect à désigner', 'Mot du professeur', 'Indice du détective', 'Souhait du génie', 'Cadeau surprise'],
  ordre: ['Défilé de mannequins', 'Ordre des planètes', 'File d\'attente du manège', 'Rangement des valises', 'Course de tortues', 'Compte à rebours synchronisé',
    'Montée d\'escalier', 'Passage des bagages', 'Ordre des feux d\'artifice', 'Tour de chant', 'Lancement des fusées', 'Parade des chars'],
};
const WORD_CATS = [
  ['Animaux', 'girafe,pingouin,hérisson,crocodile,papillon,kangourou,escargot,flamant'],
  ['Cuisine', 'casserole,fourchette,spatule,grille-pain,passoire,rouleau,tablier,mixeur'],
  ['Métiers', 'plombier,astronaute,boulanger,détective,jardinier,pilote,magicien,coiffeur'],
  ['Maison', 'rideau,tapis,étagère,radiateur,balai,lampe,fauteuil,miroir'],
  ['Nature', 'volcan,cascade,arc-en-ciel,champignon,iceberg,désert,tornade,falaise'],
  ['Sports', 'escrime,plongeon,pétanque,surf,boxe,badminton,marathon,trampoline'],
  ['Fêtes', 'confettis,bougie,guirlande,feu d\'artifice,piñata,déguisement,gâteau,serpentin'],
  ['Transports', 'sous-marin,montgolfière,tracteur,téléphérique,trottinette,hélicoptère,camion,ambulance'],
  ['Fantastique', 'dragon,licorne,sorcière,fantôme,sirène,robot,vampire,génie'],
  ['Vêtements', 'écharpe,bonnet,salopette,maillot,bottes,cravate,pyjama,tablier'],
  ['Musique', 'violon,tambour,micro,saxophone,harpe,accordéon,xylophone,cornemuse'],
  ['Voyage', 'valise,boussole,passeport,tente,carte,jumelles,parachute,sac à dos'],
].map(([cat, w]) => ({ cat, words: w.split(',') }));
const SYMSETS = [
  ['🐶', '🐱', '🐸', '🦊', '🐼', '🐵'], ['🍎', '🍌', '🍇', '🍓', '🍋', '🍒'], ['☀️', '🌧️', '❄️', '⚡', '🌈', '🌪️'],
  ['🚗', '🚲', '✈️', '🚂', '⛵', '🚀'], ['🌙', '⭐', '🪐', '☄️', '🌍', '🛸'], ['🎈', '🎁', '🎂', '🎉', '🎵', '🎤'],
];
const FORBIDDEN = ['oui', 'non', 'le', 'la', 'les', 'un', 'une', 'ça', 'truc', 'machin', 'chose', 'gauche', 'droite', 'haut', 'bas', 'premier', 'dernier', 'rouge', 'bleu', 'vert',
  'jaune', 'avant', 'après', 'puis', 'alors', 'donc', 'mais', 'très', 'vite', 'lent', 'là', 'ici', 'petit', 'grand', 'chiffre', 'nombre', 'lettre', 'forme', 'couleur', 'animal',
  'objet', 'comme', 'pareil', 'même', 'pas', 'tout', 'rien', 'toi', 'moi', 'stop'];
// sym = règle identique pour les deux ; blind = la manette du « Mains » n'indique pas si c'est juste (l'écran commun le fait)
const RULES = [
  { id: 'silence', ico: '🤫', title: 'Silence total', pub: 'Aucun mot, aucun son : gestes et regards uniquement.', voy: 'Tu ne dis rien. Gestes, mimes et regards seulement.', mai: 'Tu ne dis rien non plus. Interprète les gestes.', sym: true, packs: ['silence'] },
  { id: 'voix_seule', ico: '🗣️', title: 'Une seule voix', pub: 'Seul le Voyant a le droit de parler.', voy: 'Tu es la SEULE voix : décris tout ce qu\'il faut.', mai: 'Tu es muet(te) : aucun mot. Gestes autorisés.', packs: ['silence'] },
  { id: 'voyant_muet', ico: '🙊', title: 'Voyant muet', pub: 'Le Voyant est muet, le Mains peut poser des questions.', voy: 'Tu es muet(te) : mimes et gestes uniquement.', mai: 'Tu peux parler et poser toutes les questions du monde.', packs: ['silence'] },
  { id: 'chuchote', ico: '🤏', title: 'Chuchotements', pub: 'Tout se dit en chuchotant, jamais plus fort.', voy: 'Chuchote. Un seul éclat de voix et c\'est une faute.', mai: 'Chuchote aussi. Pas un décibel de trop.', sym: true, packs: ['silence', 'folie'] },
  { id: 'bruitages', ico: '🎺', title: 'Onomatopées', pub: 'Aucun vrai mot : uniquement des bruitages et des sons.', voy: 'Communique avec des bruitages : « bzzz », « boum »…', mai: 'Pas de vrai mot non plus ! Réponds en bruitages.', sym: true, packs: ['silence', 'folie'] },
  { id: 'dos_a_dos', ico: '🔙', title: 'Dos à dos', pub: 'Asseyez-vous dos à dos : interdit de vous regarder.', voy: 'Dos à dos avec ton partenaire, sans te retourner.', mai: 'Dos à dos avec ton partenaire, sans te retourner.', sym: true, packs: ['silence', 'folie'] },
  { id: 'oui_non', ico: '✅', title: 'Oui ou non', pub: 'Le Voyant ne peut dire que « oui » ou « non ».', voy: 'Tu ne peux répondre que « oui » ou « non », rien d\'autre.', mai: 'Pose des questions fermées : tu n\'auras que oui ou non.', packs: ['interdits'] },
  { id: 'interdits', ico: '🚫', title: 'Mots interdits', pub: 'Ces mots sont interdits pour tout le monde :', voy: 'Ne prononce jamais les mots interdits affichés.', mai: 'Ne prononce jamais les mots interdits affichés.', sym: true, packs: ['interdits'], forb: true },
  { id: 'trois_mots', ico: '3️⃣', title: 'Trois mots maximum', pub: 'Chaque phrase fait 3 mots au plus.', voy: 'Phrases de 3 mots maximum. Pas un de plus !', mai: 'Toi aussi : 3 mots maximum par phrase.', sym: true, packs: ['interdits', 'folie'] },
  { id: 'chaud_froid', ico: '🔥', title: 'Chaud / Froid', pub: 'Le Voyant ne dit que « chaud », « tiède » ou « froid ».', voy: 'Seuls mots permis : chaud, tiède, froid.', mai: 'Tente, observe, et suis les « chaud / froid ».', packs: ['interdits'] },
  { id: 'syllabes', ico: '🔤', title: 'Syllabe par syllabe', pub: 'On parle en détachant chaque syl-la-be.', voy: 'Dis chaque mot syl-la-be par syl-la-be.', mai: 'Toi aussi : syl-la-be par syl-la-be.', sym: true, packs: ['interdits', 'folie'] },
  { id: 'robot', ico: '🤖', title: 'Mode robot', pub: 'Parlez comme des robots : voix plate, mots hachés.', voy: 'Voix de robot. Bip. Zéro émotion.', mai: 'Voix de robot aussi. Bip bip.', sym: true, packs: ['folie'] },
  { id: 'accent', ico: '🎭', title: 'Accent exotique', pub: 'Tout se dit avec un accent de votre choix (le plus ridicule gagne).', voy: 'Prends un accent absurde et garde-le !', mai: 'Toi aussi : accent absurde obligatoire.', sym: true, packs: ['folie'] },
  { id: 'chanson', ico: '🎵', title: 'On chante !', pub: 'Chaque indice doit être chanté.', voy: 'Chante tes indices (peu importe l\'air).', mai: 'Chante aussi tes questions !', sym: true, packs: ['folie'] },
  { id: 'aveugle', ico: '🙈', title: 'Mains aveugles', pub: 'Le Mains ne reçoit aucun retour sur sa manette : l\'écran commun montre si c\'est juste.', voy: 'Regarde l\'écran commun : il te dit si ça marche. Guide le Mains à la voix.', mai: 'Ta manette ne dit pas si c\'est juste ! Ne regarde pas l\'écran, écoute le Voyant.', blind: true, packs: ['ecran'] },
  { id: 'un_ecran', ico: '📺', title: 'Un seul regard', pub: 'Un seul joueur regarde l\'écran commun. L\'autre tourne le dos et se fie à sa manette.', voy: 'Tu es le seul à regarder l\'écran commun. Annonce ce que tu vois.', mai: 'Tourne le dos à l\'écran. Ta manette ne te dit pas si c\'est juste.', blind: true, packs: ['ecran'] },
  { id: 'mime_voix', ico: '🎬', title: 'Cinéma muet', pub: 'Le Voyant mime, le Mains a le droit de parler à voix haute.', voy: 'Mime tout. Pas un son.', mai: 'Dis à voix haute ce que tu crois comprendre.', packs: ['silence', 'folie'] },
];
const PACKS = ['mix', 'silence', 'interdits', 'ecran', 'folie'];
const MISSIONS = { courte: 5, normale: 7, longue: 10 };
const ENGINES = ['sequence', 'grille', 'devine', 'ordre'];
const ENG_ICO = { sequence: '🔐', grille: '🔲', devine: '🕵️', ordre: '🧩' };
const ENG_DUR = { sequence: 52, grille: 60, devine: 45, ordre: 60 };
const BRIEF_MS = 13000, RESULT_MS = 5000, PENALTY_MS = 5000, FAULT_MS = 6000, FAULT_CD = 4000, MAX_LIVES = 3;

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const rint = (rng, n) => Math.floor(rng() * n);
const ints = (a, max) => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < max).slice(-300) : []);

/** Tire dans `cands` un élément absent de `mem` (mémoire des contenus déjà joués) ; recycle si tout est vu. */
function pickFresh(cands, mem, rng) {
  let free = cands.filter(c => !mem.includes(c));
  if (!free.length) { for (const c of cands) { const k = mem.indexOf(c); if (k >= 0) mem.splice(k, 1); } free = cands.slice(); }
  const c = free[rint(rng, free.length)];
  mem.push(c);
  return c;
}

function compatRules(engine, pack) {
  return RULES.filter(r => {
    if (engine === 'ordre' && !r.sym) return false;
    if (r.blind && !(engine === 'sequence' || engine === 'grille')) return false;
    if (pack !== 'mix' && !r.packs.includes(pack)) return false;
    return true;
  });
}

function planEngines(pack, n, rng) {
  const pool = pack === 'ecran' ? ['sequence', 'grille'] : ENGINES;
  const out = [];
  while (out.length < n) {
    const b = shuffle(pool, rng);
    if (out.length && b[0] === out[out.length - 1]) b.push(b.shift());
    out.push(...b);
  }
  return out.slice(0, n);
}

function buildMission(st, now) {
  const rng = st._rng, idx = st.idx, engine = st.plan[idx];
  const seen = st.seen;
  const flav = FLAVORS[engine][pickFresh(FLAVORS[engine].map((_, i) => i), seen.flav[engine], rng)];
  const rules = compatRules(engine, st.cfg.pack);
  const rid = pickFresh(rules.map(r => r.id), seen.rules, rng);
  const rule = RULES.find(r => r.id === rid);
  const voyIdx = engine === 'ordre' ? null : idx % 2;
  const m = {
    engine, title: flav, ico: ENG_ICO[engine], rule, blind: !!rule.blind,
    forb: rule.forb ? shuffle(FORBIDDEN, rng).slice(0, 4) : [],
    voy: voyIdx === null ? null : st.players[voyIdx].id, mai: voyIdx === null ? null : st.players[1 - voyIdx].id,
    errors: 0, maxErr: engine === 'ordre' ? 2 : 3, faults: 0, lastFault: -1e9, ready: {},
    dur: Math.max(35, ENG_DUR[engine] - 2 * idx) * 1000, endsAt: 0, ok: null, reason: '',
  };
  if (engine === 'sequence') {
    m.syms = SYMSETS[pickFresh(SYMSETS.map((_, i) => i), seen.sets, rng)];
    const len = Math.min(7, 4 + Math.floor(idx / 2)); m.seq = [];
    while (m.seq.length < len) { const s = rint(rng, 6); if (s !== m.seq[m.seq.length - 1]) m.seq.push(s); }
    m.prog = 0; m.taps = 0;
  } else if (engine === 'grille') {
    m.size = idx < 3 ? 4 : 5;
    const k = Math.min(m.size === 4 ? 5 : 7, 3 + Math.floor(idx / 2));
    m.cells = shuffle(Array.from({ length: m.size * m.size }, (_, i) => i), rng).slice(0, k).sort((a, b) => a - b);
    m.sel = []; m.right = null; m.subs = 0;
  } else if (engine === 'devine') {
    const all = []; WORD_CATS.forEach((c, ci) => c.words.forEach((w, wi) => all.push(ci * 8 + wi)));
    const t = pickFresh(all, seen.words, rng), ci = Math.floor(t / 8), cat = WORD_CATS[ci];
    m.cat = cat.cat; m.word = cat.words[t % 8];
    m.opts = shuffle([m.word].concat(shuffle(cat.words.filter(w => w !== m.word), rng).slice(0, 5)), rng);
    m.struck = [];
  } else {
    const h = idx >= 4 ? 4 : 3, nums = shuffle(Array.from({ length: 60 }, (_, i) => i + 1), rng).slice(0, 2 * h);
    m.hands = { [st.players[0].id]: nums.slice(0, h).sort((a, b) => a - b), [st.players[1].id]: nums.slice(h).sort((a, b) => a - b) };
    m.played = []; m.lost = [];
  }
  st.m = m;
  st.phase = 'brief';
  st.endsAt = now + BRIEF_MS;
  st.bdur = BRIEF_MS;
}

function startPlay(st, now) {
  st.phase = 'play';
  st.m.endsAt = now + st.m.dur;
  st.endsAt = st.m.endsAt;
  st.bdur = st.m.dur;
}

function endMission(st, ok, reason, now) {
  const m = st.m;
  m.ok = ok; m.reason = reason;
  if (ok) {
    const left = Math.max(0, m.endsAt - now);
    m.pts = Math.max(30, 100 + Math.round(100 * left / m.dur) - 20 * m.errors - 10 * m.faults);
    st.score += m.pts; st.done += 1;
  } else { m.pts = 0; st.lives -= 1; }
  st.history.push({ t: m.title, e: m.engine, r: m.rule.id, ok });
  st.event = { seq: st.event.seq + 1, type: ok ? 'win' : 'fail' };
  st.phase = 'result';
  st.endsAt = now + RESULT_MS; st.bdur = RESULT_MS;
}

function loseTime(st, ms) { st.m.endsAt -= ms; st.endsAt = st.m.endsAt; }
function addError(st, now) {
  const m = st.m; m.errors += 1;
  st.event = { seq: st.event.seq + 1, type: 'error' };
  if (m.errors >= m.maxErr) endMission(st, false, 'Trop d\'erreurs', now);
  else if (m.engine !== 'ordre') { loseTime(st, PENALTY_MS); if (st.m.endsAt <= now) endMission(st, false, 'Temps écoulé', now); }
}
const onlineIds = st => st.players.filter(p => st.connected[p.id] !== false).map(p => p.id);

function finish(st) {
  st.over = true; st.phase = 'over';
  st.win = st.lives > 0;
}

module.exports = {
  id: 'duo', min: 2, max: 2, modes: ['coop'], needsTeams: 0,
  defaultConfig: { pack: 'mix', duree: 'normale' },
  content: { FLAVORS, WORD_CATS, SYMSETS, FORBIDDEN, RULES },

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    const flav = {}; for (const e of ENGINES) flav[e] = ints(sn.flav && sn.flav[e], FLAVORS[e].length);
    return {
      pack: PACKS.includes(cfg.pack) ? cfg.pack : 'mix',
      duree: MISSIONS[cfg.duree] ? cfg.duree : 'normale',
      _seen: { flav, words: ints(sn.words, 96), sets: ints(sn.sets, SYMSETS.length), rules: Array.isArray(sn.rules) ? sn.rules.filter(x => RULES.some(r => r.id === x)).slice(-60) : [] },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.sanitizeConfig(config || {}), { mode: 'coop' });
    const list = shuffle(players.slice(0, 2), rng).map(p => ({ id: p.id, name: p.name, team: null }));
    const total = MISSIONS[cfg.duree];
    const st = {
      cfg, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      plan: planEngines(cfg.pack, total, rng), idx: 0, lives: MAX_LIVES, score: 0, done: 0, faults: 0, errors: 0, history: [],
      seen: cfg._seen, event: { seq: 0, type: null }, over: false, win: null, phase: 'brief', endsAt: 0, bdur: BRIEF_MS, m: null, _rng: rng,
    };
    buildMission(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    const m = st.m, a = action.a;
    st.connected[pid] = true;
    if (a === 'ready') {
      if (st.phase !== 'brief') return { error: 'Trop tard.' };
      m.ready[pid] = true;
      if (onlineIds(st).every(id => m.ready[id])) startPlay(st, now);
      return undefined;
    }
    if (st.phase !== 'play') return { error: 'La mission n\'est pas en cours.' };
    if (a === 'fault') {
      if (now - m.lastFault < FAULT_CD) return { error: 'Faute déjà signalée à l\'instant.' };
      m.lastFault = now; m.faults += 1; st.faults += 1;
      st.event = { seq: st.event.seq + 1, type: 'fault' };
      loseTime(st, FAULT_MS);
      if (m.endsAt <= now) endMission(st, false, 'Temps écoulé', now);
      return undefined;
    }
    if (m.engine === 'ordre') {
      if (a !== 'play') return { error: 'Action inconnue.' };
      const n = Number(action.n), hand = m.hands[pid];
      if (!Number.isInteger(n) || !hand.includes(n)) return { error: 'Tu n\'as pas cette carte.' };
      const all = [].concat(...Object.values(m.hands));
      const low = Math.min.apply(null, all);
      m.played.push(n);
      for (const id of Object.keys(m.hands)) m.hands[id] = m.hands[id].filter(x => x !== n);
      if (n !== low) {
        for (const id of Object.keys(m.hands)) { const lo = m.hands[id].filter(x => x < n); m.lost.push(...lo); m.hands[id] = m.hands[id].filter(x => x >= n); }
        m.lost.sort((x, y) => x - y);
        addError(st, now);
      } else st.event = { seq: st.event.seq + 1, type: 'tap' };
      if (st.phase === 'play' && [].concat(...Object.values(m.hands)).length === 0) endMission(st, true, '', now);
      return undefined;
    }
    if (pid !== m.mai) return { error: m.voy === pid ? 'Tu es le Voyant : guide ton partenaire !' : 'Action impossible.' };
    if (m.engine === 'sequence') {
      if (a !== 'sym') return { error: 'Action inconnue.' };
      const s = Number(action.s);
      if (!Number.isInteger(s) || s < 0 || s > 5) return { error: 'Symbole inconnu.' };
      m.taps += 1;
      if (s === m.seq[m.prog]) { m.prog += 1; st.event = { seq: st.event.seq + 1, type: 'tap' }; if (m.prog >= m.seq.length) endMission(st, true, '', now); }
      else { m.prog = 0; addError(st, now); }
      return undefined;
    }
    if (m.engine === 'grille') {
      if (a === 'clear') { m.sel = []; return undefined; }
      if (a === 'cell') {
        const i = Number(action.i);
        if (!Number.isInteger(i) || i < 0 || i >= m.size * m.size) return { error: 'Case inconnue.' };
        const k = m.sel.indexOf(i);
        if (k >= 0) m.sel.splice(k, 1); else m.sel.push(i);
        m.right = null;
        return undefined;
      }
      if (a === 'submit') {
        m.subs += 1;
        const ok = m.sel.length === m.cells.length && m.cells.every(c => m.sel.includes(c));
        if (ok) { endMission(st, true, '', now); return undefined; }
        m.right = m.sel.filter(c => m.cells.includes(c)).length;
        addError(st, now);
        return undefined;
      }
      return { error: 'Action inconnue.' };
    }
    if (m.engine === 'devine') {
      if (a !== 'guess') return { error: 'Action inconnue.' };
      const w = Number(action.w);
      if (!Number.isInteger(w) || w < 0 || w >= m.opts.length) return { error: 'Mot inconnu.' };
      if (m.struck.includes(w)) return { error: 'Déjà essayé.' };
      if (m.opts[w] === m.word) { endMission(st, true, '', now); return undefined; }
      m.struck.push(w); addError(st, now);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'brief') { startPlay(st, now); return true; }
    if (st.phase === 'play') { endMission(st, false, 'Temps écoulé', now); return true; }
    if (st.phase === 'result') {
      if (st.lives <= 0 || st.idx + 1 >= st.plan.length) { finish(st); return true; }
      st.idx += 1; buildMission(st, now); return true;
    }
    return false;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    if (st.phase === 'brief' && st.m && onlineIds(st).length && onlineIds(st).every(id => st.m.ready[id])) startPlay(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const m = st.m;
    const v = {
      phase: st.phase, over: st.over, key: `${st.idx}-${st.phase}`,
      idx: st.idx, total: st.plan.length, lives: st.lives, maxLives: MAX_LIVES, score: st.score, done: st.done,
      title: m.title, engine: m.engine, ico: m.ico,
      rule: { id: m.rule.id, ico: m.rule.ico, title: m.rule.title, pub: m.rule.pub, forb: m.forb, blind: m.blind },
      roles: { voy: m.voy, mai: m.mai },
      endsAt: st.over ? 0 : st.endsAt, dur: st.bdur,
      errors: m.errors, maxErr: m.maxErr, faults: m.faults, tfaults: st.faults,
      ready: Object.fromEntries(st.players.map(p => [p.id, !!m.ready[p.id]])),
      players: st.players.map(p => ({ id: p.id, connected: st.connected[p.id] !== false })),
      event: { seq: st.event.seq, type: st.event.type },
    };
    const pubProgress = () => {
      if (m.engine === 'sequence') return { prog: m.prog, len: m.seq.length, taps: m.taps };
      if (m.engine === 'grille') return { sel: m.sel.length, k: m.cells.length, subs: m.subs };
      if (m.engine === 'devine') return { struck: m.struck.length, n: m.opts.length };
      return { played: m.played.slice(), lost: m.lost.slice(), left: Object.fromEntries(st.players.map(p => [p.id, m.hands[p.id].length])) };
    };
    if (st.phase === 'play') v.progress = pubProgress();
    if (st.phase === 'result' || st.over) {
      v.res = { ok: m.ok, reason: m.reason, pts: m.pts || 0 };
      if (st.phase === 'result') {
        if (m.engine === 'sequence') v.res.answer = { syms: m.syms, seq: m.seq };
        else if (m.engine === 'grille') v.res.answer = { size: m.size, cells: m.cells, sel: m.sel };
        else if (m.engine === 'devine') v.res.answer = { word: m.word };
        else v.res.answer = { played: m.played.slice(), lost: m.lost.slice() };
      }
    }
    const me = pid != null && st.byId[pid] ? pid : null;
    if (me && !st.over) {
      const asym = m.engine !== 'ordre';
      v.me = { role: !asym ? 'duo' : (pid === m.voy ? 'voy' : 'mai') };
      v.me.rt = !asym ? m.rule.voy : (v.me.role === 'voy' ? m.rule.voy : m.rule.mai);
      if (m.engine === 'ordre') v.me.rt += ' Ne dites jamais vos nombres !';
      if (st.phase === 'play') {
        const blindMai = m.blind && v.me.role === 'mai';
        if (m.engine === 'sequence') {
          if (v.me.role === 'voy') v.me.secret = { syms: m.syms, seq: m.seq.slice() };
          else { v.me.syms = m.syms; v.me.taps = m.taps; if (!blindMai) { v.me.prog = m.prog; } }
        } else if (m.engine === 'grille') {
          if (v.me.role === 'voy') v.me.secret = { size: m.size, cells: m.cells.slice() };
          else { v.me.size = m.size; v.me.sel = m.sel.slice(); if (!blindMai) v.me.right = m.right; }
        } else if (m.engine === 'devine') {
          if (v.me.role === 'voy') v.me.secret = { word: m.word, cat: m.cat };
          else { v.me.opts = m.opts.slice(); v.me.struck = m.struck.slice(); v.me.cat = m.cat; }
        } else {
          v.me.hand = m.hands[pid].slice();
        }
        if (blindMai) v.me.blind = true;
      }
    }
    if (st.over) {
      const total = st.plan.length;
      v.result = {
        win: !!st.win,
        title: st.win ? 'Duo impossible… devenu possible !' : 'Le duo a craqué',
        subtitle: st.win ? `${st.done}/${total} missions réussies avec ${st.lives} vie${st.lives > 1 ? 's' : ''} en réserve.` : `${st.done} mission${st.done > 1 ? 's' : ''} réussie${st.done > 1 ? 's' : ''} avant la fin des vies.`,
        ranking: [],
        stats: [
          { label: 'Missions réussies', value: `${st.done}/${total}` },
          { label: 'Vies restantes', value: `${st.lives}/${MAX_LIVES}` },
          { label: 'Fautes signalées', value: st.faults },
          { label: 'Score', value: st.score },
        ],
      };
      v.history = st.history.map(h => ({ t: h.t, ok: h.ok, r: h.r }));
    }
    return v;
  },
};

'use strict';
/**
 * LES ALLIANCES — négociation orale + choix secrets.
 * Chaque manche : les joueurs forment des alliances depuis leur téléphone (création, demandes, acceptation),
 * discutent à l'oral, puis chaque membre choisit EN SECRET une stratégie. Révélation simultanée, points.
 * Actions : create | ask{g} | cancel | accept{p} | refuse{p} | kick{p} | leave | ready | choose{c}
 */

const NAMES = ['Les Loups Gris', 'Les Fourmis Rebelles', 'La Bande à Bernard', 'Les Cactus Joyeux', 'Les Pirates du Dimanche', 'Les Hiboux Stratèges',
  'Les Moustaches Dorées', 'Le Clan des Pandas', 'Les Dragons Enrhumés', 'Les Renards Polis', 'La Ligue des Pingouins', 'Les Crêpes Volantes',
  'Les Ninjas Discrets', 'Les Tortues Pressées', 'Les Corbeaux Malins', 'Le Cercle des Poireaux', 'Les Licornes Syndiquées', 'Les Chats Botteurs',
  'Les Lamas Zen', 'La Confrérie du Fromage', 'Les Castors Bâtisseurs', 'Les Fantômes Polis', 'Les Mouettes Voleuses', 'Les Sphinx Bavards',
  'Les Hérissons Câlins', 'Les Vikings Végétariens', 'Les Koalas Insomniaques', 'La Troupe des Yétis', 'Les Gnous Gourmands', 'Les Pieuvres Associées',
  'Les Mammouths Modernes', 'Les Chouettes Chevronnées', 'Les Piranhas Sympas', 'Les Alpagas Alliés', 'Les Dodos Dynamiques', 'Les Cigales Cupides',
  'Les Raton-Laveurs', 'La Guilde des Marmottes', 'Les Kangourous Rapides', 'Les Perroquets Rusés', 'Les Zèbres Rayonnants', 'Les Girafes Hautaines',
  'Les Crabes Cachottiers', 'Les Lynx Lunaires', 'Les Flamants Fiers', 'Les Phoques Philosophes', 'Les Taupes Tenaces', 'Les Bisons Bavards'];
const EMOJIS = ['🐺', '🐜', '🦁', '🌵', '🏴‍☠️', '🦉', '🐱', '🐼', '🐉', '🦊', '🐧', '🥞', '🥷', '🐢', '🐦‍⬛', '🥬', '🦄', '😼', '🦙', '🧀', '🦫', '👻',
  '🦅', '🗿', '🦔', '🪓', '🐨', '❄️', '🐃', '🐙', '🦣', '🦉', '🐟', '🦙', '🦤', '🦗', '🦝', '🐿️', '🦘', '🦜', '🦓', '🦒', '🦀', '🐆', '🦩', '🦭', '🪱', '🦬'];

const SCENES = {
  dilemme: ['Un coffre rempli de pièces est caché dans la grotte. Qui joue franc jeu ?', 'Le roi offre une récompense au clan le plus soudé.', 'Vous gardez la clé du grenier : partage ou coup de poignard ?',
    'Une nuit sans lune : un traître se cache peut-être parmi vous.', 'Le marché noir ouvre à minuit, chacun a un plan secret.', 'La recette du gâteau secret est en jeu.',
    'Le trésor du pirate Barbe-Rose se partage… ou pas.', 'Le jury regarde : qui fait confiance à qui ?', 'Un héritage tombe, la famille se déchire en douce.',
    'Le dernier croissant de la boulangerie vous sépare.', 'Concours de cuisine : saboter ou aider son équipe ?', 'Le chef promet une prime à ceux qui restent loyaux.',
    'Mission commando : un seul mot de travers et tout s\'écroule.', 'La loterie du village tombe sur votre groupe.'],
  chasse: ['Le grand cerf traverse la clairière : il faut être tous là pour l\'attraper.', 'Une battue au petit matin : cerf géant ou lièvre rapide ?', 'Le festin du village dépend de votre chasse.',
    'Brume épaisse : si un seul fait du bruit, le cerf s\'enfuit.', 'Le cerf blanc de la légende est de retour.', 'Les loups rôdent, mieux vaut ne pas se disperser.',
    'La forêt est calme… trop calme. Cerf ou lièvre ?', 'Une chasse nocturne aux flambeaux.', 'Le roi veut du gibier pour le banquet.',
    'Un troupeau passe, mais seulement si vous restez groupés.', 'La saison est dure, un lièvre assure au moins le dîner.', 'Vous guettez au bord de l\'étang.',
    'Le cerf est là, silence absolu.', 'Le chef de clan compte sur vous.'],
  butin: ['Le butin du château est étalé sur la table.', 'Un galion espagnol a coulé, les coffres flottent.', 'Le casse du siècle a réussi : on partage ?',
    'Des lingots d\'or, des gardes qui dorment… ou pas.', 'La caravane des épices est à votre merci.', 'Vous avez trouvé la cache du dragon.',
    'Le diamant est sur le coussin, l\'alarme est branchée.', 'Un sac de pièces oublié au tripot.', 'Le trésor des Templiers est devant vous.',
    'Les mineurs ont découvert une veine d\'or.', 'La banque de bonbons est sans surveillance.', 'Le coffre de la sorcière s\'ouvre enfin.',
    'Un guetteur doit veiller pendant le partage.', 'Le gâteau d\'anniversaire géant est servi.'],
};

const VARIANTS = {
  dilemme: { id: 'dilemme', name: 'Le Dilemme', icon: '🤝', solo: 2,
    opts: [{ k: 'coop', label: 'Coopérer', icon: '🤝', desc: 'Je joue franc jeu' }, { k: 'trahir', label: 'Trahir', icon: '🗡️', desc: 'Je tente le coup', bad: true }],
    rules: ['Tous coopèrent : +3 chacun.', 'Un traître face à des coopérants : il rafle jusqu\'à 8, les autres 0.', 'Tous trahissent : +1 chacun.', 'Seul, sans alliance : +2 sûrs.'] },
  chasse: { id: 'chasse', name: 'La Chasse au cerf', icon: '🦌', solo: 2,
    opts: [{ k: 'cerf', label: 'Cerf', icon: '🦌', desc: 'Gros gibier, il faut tout le monde' }, { k: 'lievre', label: 'Lièvre', icon: '🐇', desc: 'Petit mais sûr : +2', bad: true }],
    rules: ['Tous chassent le cerf : +4 chacun.', 'Lièvre : +2 garantis.', 'Cerf alors que quelqu\'un prend le lièvre : 0.', 'Seul : +2.'] },
  butin: { id: 'butin', name: 'Le Butin', icon: '💰', solo: 2,
    opts: [{ k: 'partage', label: 'Partager', icon: '🪙', desc: 'On se le divise' }, { k: 'rafle', label: 'Rafler', icon: '🧤', desc: 'Je prends tout', bad: true }, { k: 'veille', label: 'Veiller', icon: '👁️', desc: 'Je surveille les mains' }],
    rules: ['Personne ne rafle : partageurs +3, veilleurs +1.', 'Des rafleurs sans veilleur : ils se partagent le butin (max 8), les autres 0.', 'Des rafleurs mais un veilleur : rafleurs -2, veilleurs +3, partageurs +2.', 'Seul : +2.'] },
};
const VKEYS = Object.keys(VARIANTS);

const SPEED = { court: { talk: 40, choose: 18, reveal: 8 }, normal: { talk: 60, choose: 25, reveal: 10 }, long: { talk: 90, choose: 35, reveal: 12 } };

/* ----- mémoire anti-répétition ----- */
const MEM = {};
function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function order(n, key, rng, seen, use) {
  const mem = seen && typeof seen === 'object' ? seen : MEM;
  let used = new Set(Array.isArray(mem[key]) ? mem[key] : []);
  let fresh = []; for (let i = 0; i < n; i++) if (!used.has(i)) fresh.push(i);
  if (fresh.length < use) { used = new Set(); fresh = shuffle([...Array(n).keys()], rng); mem[key] = []; }
  const rest = [...Array(n).keys()].filter(i => used.has(i));
  const out = shuffle(fresh, rng).concat(shuffle(rest, rng));
  mem[key] = (mem[key] || []).concat(out.slice(0, use));
  return out;
}

/* ----- règles de gains ----- */
function payoff(vid, choices) { // choices: {pid: key} -> {pid: pts}
  const ids = Object.keys(choices), n = ids.length, out = {};
  const cnt = k => ids.filter(i => choices[i] === k).length;
  if (vid === 'dilemme') {
    const t = cnt('trahir'), c = n - t;
    for (const i of ids) out[i] = t === 0 ? 3 : c === 0 ? 1 : choices[i] === 'trahir' ? Math.min(8, 2 + Math.round(3 * c / t)) : 0;
  } else if (vid === 'chasse') {
    const h = cnt('lievre');
    for (const i of ids) out[i] = choices[i] === 'lievre' ? 2 : h === 0 ? 4 : 0;
  } else {
    const r = cnt('rafle'), g = cnt('veille');
    for (const i of ids) {
      const k = choices[i];
      if (r === 0) out[i] = k === 'partage' ? 3 : 1;
      else if (g === 0) out[i] = k === 'rafle' ? Math.min(8, Math.round(3 * n / r)) : 0;
      else out[i] = k === 'rafle' ? -2 : k === 'veille' ? 3 : 2;
    }
  }
  return out;
}

const cap = n => Math.max(2, Math.min(6, Math.ceil(n / 2) + 1));
const online = (st, id) => st.connected[id] !== false;

function startRound(st, now) {
  st.round += 1;
  st.vid = st.cfg.variant === 'mix' ? st.vseq[(st.round - 1) % st.vseq.length] : st.cfg.variant;
  st.scene = st.scenes[st.vid][(st.round - 1) % st.scenes[st.vid].length];
  st.groups = []; st.reqs = {}; st.ready = {}; st.choices = {}; st.results = null;
  st.phase = 'forming'; st.dur = st.sp.talk * 1000; st.endsAt = now + st.dur; st.gseq = 0;
}
function mkGroup(st, pid) {
  const nm = st.nameOrder[st.nameIdx % st.nameOrder.length], em = st.emoOrder[st.nameIdx % st.emoOrder.length];
  st.nameIdx++;
  const g = { id: 'g' + (++st.gseq), name: NAMES[nm], emoji: EMOJIS[em % EMOJIS.length], members: [pid], founder: pid };
  st.groups.push(g); return g;
}
const groupOf = (st, pid) => st.groups.find(g => g.members.includes(pid));
function removeFrom(st, pid) {
  const g = groupOf(st, pid); if (!g) return;
  g.members = g.members.filter(i => i !== pid);
  if (!g.members.length) st.groups = st.groups.filter(x => x !== g);
  else if (g.founder === pid) g.founder = g.members.find(i => online(st, i)) || g.members[0];
}
function startChoose(st, now) {
  st.groups = st.groups.map(g => { g.members = g.members.filter(i => online(st, i)); return g; }).filter(g => g.members.length);
  st.phase = 'choose';
  st.dur = st.sp.choose * 1000; st.endsAt = now + st.dur;
  st.chooseGroups = st.groups.filter(g => g.members.length >= 2);
  if (!st.chooseGroups.length) return startReveal(st, now);
}
const choosers = st => st.chooseGroups.flatMap(g => g.members).filter(i => online(st, i));
function startReveal(st, now) {
  const V = VARIANTS[st.vid], res = { groups: [], solos: [] };
  for (const g of (st.chooseGroups || [])) {
    const ch = {};
    for (const i of g.members) ch[i] = st.choices[i] || V.opts[0].k;
    const pts = payoff(st.vid, ch);
    const bads = g.members.filter(i => V.opts.find(o => o.k === ch[i]).bad);
    const mixed = bads.length > 0 && bads.length < g.members.length;
    for (const i of g.members) {
      st.score[i] += pts[i];
      if (mixed && bads.includes(i)) st.betray[i]++;
      if (!bads.includes(i)) st.loyal[i]++;
    }
    res.groups.push({ id: g.id, name: g.name, emoji: g.emoji, members: g.members.map(i => ({ id: i, c: ch[i], pts: pts[i], def: !st.choices[i] })) });
  }
  const inGroup = new Set((st.chooseGroups || []).flatMap(g => g.members));
  for (const p of st.players) {
    if (inGroup.has(p.id)) continue;
    const pts = online(st, p.id) ? V.solo : 0;
    st.score[p.id] += pts; res.solos.push({ id: p.id, pts });
  }
  st.maxAlliance = Math.max(st.maxAlliance, ...(st.chooseGroups || []).map(g => g.members.length), 0);
  st.results = res; st.phase = 'reveal'; st.dur = st.sp.reveal * 1000; st.endsAt = now + st.dur;
}
function advance(st, now) {
  if (st.round >= st.cfg.rounds) { st.phase = 'over'; st.over = true; return; }
  startRound(st, now);
}

module.exports = {
  id: 'alliances', min: 4, max: 10, modes: ['solo'], needsTeams: 0,
  defaultConfig: { variant: 'mix', speed: 'normal', length: 'normal' },
  VARIANTS, NAMES, SCENES,
  sanitizeConfig(cfg) {
    cfg = cfg || {};
    return {
      variant: cfg.variant === 'mix' || VKEYS.includes(cfg.variant) ? cfg.variant : 'mix',
      speed: SPEED[cfg.speed] ? cfg.speed : 'normal',
      length: ['court', 'normal', 'long'].includes(cfg.length) ? cfg.length : 'normal',
    };
  },
  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign(this.sanitizeConfig(config), { mode: 'solo' });
    const sp = SPEED[cfg.speed];
    cfg.rounds = { court: 5, normal: 7, long: 9 }[cfg.length];
    const seen = config && config._seen;
    const scenes = {};
    for (const v of VKEYS) { const o = order(SCENES[v].length, 'sc-' + v, rng, seen, cfg.rounds); scenes[v] = o.map(i => SCENES[v][i]); }
    const no = order(NAMES.length, 'names', rng, seen, 24);
    const st = {
      cfg, sp, players: players.map(p => ({ id: p.id, name: p.name })),
      connected: Object.fromEntries(players.map(p => [p.id, true])),
      byId: Object.fromEntries(players.map(p => [p.id, true])),
      score: Object.fromEntries(players.map(p => [p.id, 0])),
      betray: Object.fromEntries(players.map(p => [p.id, 0])),
      loyal: Object.fromEntries(players.map(p => [p.id, 0])),
      vseq: shuffle(VKEYS, rng), scenes, nameOrder: no, emoOrder: shuffle([...Array(EMOJIS.length).keys()], rng), nameIdx: 0,
      round: 0, maxAlliance: 0, over: false, groups: [], reqs: {}, ready: {}, choices: {}, phase: 'forming', seq: 0,
    };
    startRound(st, now);
    return st;
  },
  act(st, pid, a, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!a || typeof a.a !== 'string') return { error: 'Action inconnue.' };
    st.connected[pid] = true;
    const mine = groupOf(st, pid);
    if (a.a === 'choose') {
      if (st.phase !== 'choose') return { error: 'Ce n\'est pas le moment de choisir.' };
      if (!st.chooseGroups.some(g => g.members.includes(pid))) return { error: 'Tu n\'as pas d\'alliance cette manche.' };
      const o = VARIANTS[st.vid].opts.find(x => x.k === String(a.c));
      if (!o) return { error: 'Stratégie inconnue.' };
      st.choices[pid] = o.k;
      if (choosers(st).every(i => st.choices[i])) startReveal(st, now);
      return undefined;
    }
    if (st.phase !== 'forming') return { error: 'Les alliances sont verrouillées.' };
    const lim = cap(st.players.length);
    switch (a.a) {
      case 'create': if (mine) return { error: 'Tu es déjà dans une alliance.' }; delete st.reqs[pid]; mkGroup(st, pid); break;
      case 'ask': {
        if (mine) return { error: 'Quitte d\'abord ton alliance.' };
        const g = st.groups.find(x => x.id === String(a.g));
        if (!g) return { error: 'Alliance introuvable.' };
        if (g.members.length >= lim) return { error: 'Alliance complète.' };
        st.reqs[pid] = g.id; break;
      }
      case 'cancel': delete st.reqs[pid]; break;
      case 'accept': case 'refuse': {
        if (!mine || mine.founder !== pid) return { error: 'Seul le fondateur décide.' };
        const p = String(a.p);
        if (st.reqs[p] !== mine.id) return { error: 'Demande introuvable.' };
        delete st.reqs[p];
        if (a.a === 'accept') { if (mine.members.length >= lim) return { error: 'Alliance complète.' }; if (groupOf(st, p)) return { error: 'Déjà allié ailleurs.' }; mine.members.push(p); delete st.ready[p]; }
        break;
      }
      case 'kick': {
        if (!mine || mine.founder !== pid) return { error: 'Seul le fondateur peut exclure.' };
        const p = String(a.p); if (p === pid || !mine.members.includes(p)) return { error: 'Joueur introuvable.' };
        removeFrom(st, p); delete st.ready[p]; break;
      }
      case 'leave': if (!mine) return { error: 'Pas d\'alliance.' }; removeFrom(st, pid); break;
      case 'ready': st.ready[pid] = !st.ready[pid]; break;
      default: return { error: 'Action inconnue.' };
    }
    st.seq++;
    if (st.phase === 'forming' && st.players.filter(p => online(st, p.id)).every(p => st.ready[p.id])) startChoose(st, now);
    return undefined;
  },
  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'forming') startChoose(st, now);
    else if (st.phase === 'choose') startReveal(st, now);
    else if (st.phase === 'reveal') advance(st, now);
    return true;
  },
  presence(st, pid, c, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!c;
    if (st.phase === 'forming') {
      if (!c) { removeFrom(st, pid); delete st.reqs[pid]; delete st.ready[pid]; }
      if (st.players.some(p => online(st, p.id)) && st.players.filter(p => online(st, p.id)).every(p => st.ready[p.id])) startChoose(st, now);
    } else if (st.phase === 'choose' && !st.over) {
      if (choosers(st).every(i => st.choices[i])) startReveal(st, now);
    }
  },
  isOver(st) { return !!st.over; },
  view(st, pid, now) {
    const V = VARIANTS[st.vid];
    const v = {
      phase: st.phase, over: st.over, key: `${st.round}-${st.phase}`,
      round: st.round, rounds: st.cfg.rounds, scene: st.scene, cap: cap(st.players.length),
      variant: { id: V.id, name: V.name, icon: V.icon, solo: V.solo, rules: V.rules, opts: V.opts.map(o => ({ k: o.k, label: o.label, icon: o.icon, desc: o.desc })) },
      endsAt: st.over ? 0 : st.endsAt, dur: st.dur,
      groups: (st.phase === 'choose' ? st.chooseGroups : st.groups).map(g => ({
        id: g.id, name: g.name, emoji: g.emoji, founder: g.founder, members: g.members.slice(),
        chosen: st.phase === 'choose' ? g.members.filter(i => st.choices[i]).length : 0,
      })),
      free: st.players.filter(p => !groupOf(st, p.id) || (st.phase === 'choose' && !st.chooseGroups.some(g => g.members.includes(p.id)))).map(p => p.id),
      ready: st.players.filter(p => st.ready[p.id]).length,
      online: st.players.filter(p => online(st, p.id)).length,
      scores: st.players.map(p => ({ id: p.id, score: st.score[p.id] })),
    };
    if (st.phase === 'reveal') v.results = st.results;
    if (pid != null && st.byId[pid]) {
      const g = groupOf(st, pid);
      v.me = { group: g ? g.id : null, founder: !!g && g.founder === pid, ask: st.reqs[pid] || null, ready: !!st.ready[pid], score: st.score[pid] };
      if (g && g.founder === pid && st.phase === 'forming') v.me.requests = Object.keys(st.reqs).filter(p => st.reqs[p] === g.id);
      if (st.phase === 'choose') {
        const cg = st.chooseGroups.find(x => x.members.includes(pid));
        v.me.canChoose = !!cg; v.me.choice = st.choices[pid] || null; v.me.group = cg ? cg.id : null;
      }
    }
    if (st.over) {
      const rk = st.players.map(p => ({ id: p.id, score: st.score[p.id], team: null })).sort((a, b) => b.score - a.score);
      rk.forEach((r, i) => { r.rank = i && r.score === rk[i - 1].score ? rk[i - 1].rank : i + 1; });
      const nm = id => (st.players.find(p => p.id === id) || {}).name;
      const tr = st.players.slice().sort((a, b) => st.betray[b.id] - st.betray[a.id])[0];
      const lo = st.players.slice().sort((a, b) => st.loyal[b.id] - st.loyal[a.id])[0];
      v.betrayals = st.players.map(p => ({ id: p.id, betray: st.betray[p.id], loyal: st.loyal[p.id] }));
      v.result = {
        win: null, title: `${nm(rk[0].id)} règne sur les alliances !`,
        subtitle: `${rk[0].score} points après ${st.cfg.rounds} manches.`,
        ranking: rk,
        stats: [
          { label: 'Manches', value: st.cfg.rounds },
          { label: 'Plus grande alliance', value: st.maxAlliance || '—' },
          { label: 'Traître en chef', value: st.betray[tr.id] ? `${nm(tr.id)} (${st.betray[tr.id]})` : 'personne' },
          { label: 'Le plus loyal', value: st.loyal[lo.id] ? `${nm(lo.id)} (${st.loyal[lo.id]})` : 'personne' },
        ],
      };
    }
    return v;
  },
};

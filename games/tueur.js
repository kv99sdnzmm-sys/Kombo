'use strict';
/**
 * QUI EST LE TUEUR ? — déduction sociale type Loup-garou (mode secret).
 *
 * Rôles secrets sur les téléphones : tueur(s), détective, médecin, villageois.
 * NUIT : les rôles agissent en secret sur leur téléphone ; l'écran commun n'affiche que « la nuit tombe ».
 * JOUR : annonce publique, discussion orale (timer), vote d'élimination.
 *
 * Égalité au vote : second tour entre les ex æquo ; si l'égalité persiste (ou si « ne pas éliminer » arrive en tête),
 * personne n'est éliminé. Joueur absent : ignoré (ni action requise, ni vote), action de nuit par défaut.
 * Égalité entre tueurs : tirage au sort parmi les cibles à égalité. Aucun choix des tueurs : victime tirée au sort
 * (pour que la partie avance toujours).
 *
 * Phases : roles -> night -> dawn -> discuss -> vote -> verdict -> night ... -> over
 * Actions : seen | kill{p} | protect{p} | inspect{p} | ready | vote{p|'skip'}
 */

// ---------------------------------------------------------------------------------------------------
// CONTENU (ambiances)
// ---------------------------------------------------------------------------------------------------
const SETTINGS = {
  manoir: {
    name: 'Le manoir', icon: '🏚️', crowd: 'les invités', place: 'au manoir',
    night: 'La nuit tombe sur le manoir…',
    day: 'L\'aube se lève sur le manoir',
    deathLines: [
      '{n} a été retrouvé(e) sans vie dans la bibliothèque.',
      '{n} ne descendra jamais prendre son petit-déjeuner.',
      'On a découvert {n} au pied du grand escalier.',
      'Le chandelier s\'est éteint… et {n} avec lui.',
      '{n} gît dans le salon, une tasse de thé encore tiède.',
      'Les domestiques ont trouvé {n} dans la cave à vin.',
    ],
    peace: ['Aucun cri cette nuit : le manoir s\'est réveillé au complet.', 'Chacun se réveille… et se regarde avec méfiance.', 'La nuit fut longue, mais tout le monde est là.'],
    saved: 'Une ombre a frappé, mais quelqu\'un veillait…',
  },
  village: {
    name: 'Le village', icon: '🏘️', crowd: 'les villageois', place: 'au village',
    night: 'La nuit tombe sur le village…',
    day: 'Le coq chante sur le village',
    deathLines: [
      '{n} a été retrouvé(e) près du vieux puits.',
      'Le boulanger a découvert {n} devant la boulangerie.',
      '{n} ne reviendra pas du marché.',
      'On a trouvé {n} dans la grange, au petit matin.',
      'Les cloches sonnent pour {n}.',
      '{n} gît sur la place du village.',
    ],
    peace: ['Le village s\'éveille : personne ne manque à l\'appel.', 'Un silence étrange… mais aucune victime.', 'Les volets s\'ouvrent un à un : tout le monde est vivant.'],
    saved: 'Quelqu\'un a été attaqué cette nuit… et a survécu !',
  },
  station: {
    name: 'La station spatiale', icon: '🛰️', crowd: 'l\'équipage', place: 'à bord',
    night: 'Cycle de nuit : les lumières de la station s\'éteignent…',
    day: 'Le cycle de jour reprend à bord',
    deathLines: [
      '{n} a été retrouvé(e) dans le sas, sans scaphandre.',
      'Le signal vital de {n} vient de disparaître.',
      '{n} flotte dans la salle des machines.',
      'On a découvert {n} dans le module de survie.',
      'L\'ordinateur de bord annonce : « {n} est hors service ».',
      '{n} ne répond plus sur aucun canal.',
    ],
    peace: ['Tous les signaux vitaux sont au vert.', 'Le cycle de nuit s\'achève sans incident.', 'Personne n\'a disparu : l\'équipage est au complet.'],
    saved: 'Une alerte a été déclenchée, mais le pire a été évité.',
  },
};

const LENGTHS = {
  short: { discussSec: 60, nightSec: 35 },
  normal: { discussSec: 90, nightSec: 40 },
  long: { discussSec: 150, nightSec: 50 },
};
const DEFAULTS = { setting: 'manoir', length: 'normal', killers: 'auto', detective: true, doctor: true, revealRole: true, discussSec: 90, nightSec: 40 };

const ROLES_MS = 25000;
const MIN_NIGHT_MS = 15000;
const DAWN_MS = 8000;
const VOTE_MS = 30000;
const RUNOFF_MS = 20000;
const VERDICT_MS = 9000;
const ROLE_NAMES = { killer: 'Tueur', detective: 'Détective', doctor: 'Médecin', villager: 'Villageois' };

// ---------------------------------------------------------------------------------------------------
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pickOne = (arr, rng) => arr[Math.floor(rng() * arr.length)];

function killerCount(n, pref) {
  const max = Math.max(1, Math.floor((n - 1) / 3));
  if (pref === 1 || pref === 2 || pref === 3) return Math.min(pref, max);
  return n <= 7 ? 1 : n <= 10 ? 2 : 3;
}

const aliveIds = st => st.ids.filter(id => st.alive[id]);
const connAlive = st => aliveIds(st).filter(id => st.connected[id] !== false);
const withRole = (st, role, aliveOnly) => st.ids.filter(id => st.roles[id] === role && (!aliveOnly || st.alive[id]));

function winnerOf(st) {
  const K = withRole(st, 'killer', true).length;
  const O = aliveIds(st).length - K;
  if (K === 0) return 'village';
  if (K >= O) return 'killers';
  return null;
}

function startNight(st, now) {
  st.day += 1;
  st.phase = 'night';
  st.night = { kill: {}, protect: null, inspect: null, acted: {} };
  st.lastAct = now;
  st.minEnd = now + MIN_NIGHT_MS;
  st.dur = st.cfg.nightSec * 1000; st.endsAt = now + st.dur;
}

function nightActors(st) {
  return connAlive(st).filter(id => ['killer', 'doctor', 'detective'].includes(st.roles[id]));
}

function resolveNight(st, now) {
  const rng = st._rng;
  const killers = withRole(st, 'killer', true);
  const counts = {};
  for (const k of killers) {
    const t = st.night.kill[k];
    if (t && st.alive[t] && st.roles[t] !== 'killer') counts[t] = (counts[t] || 0) + 1;
  }
  let max = 0;
  for (const c of Object.values(counts)) if (c > max) max = c;
  let top = Object.keys(counts).filter(t => counts[t] === max);
  let target = null;
  if (top.length) target = top.length === 1 ? top[0] : pickOne(top, rng);          // égalité entre tueurs : tirage
  else {
    const prey = aliveIds(st).filter(id => st.roles[id] !== 'killer');            // aucun choix : victime par défaut
    if (prey.length) target = pickOne(prey, rng);
  }
  const doc = withRole(st, 'doctor', true)[0];
  const protectedId = doc ? st.night.protect : null;
  const saved = !!target && target === protectedId;
  st.dawn = { victim: null, saved, line: null, peace: null };
  if (target && !saved) {
    st.alive[target] = false;
    st.dead.push({ id: target, how: 'night', day: st.day });
    st.dawn.victim = target;
    st.dawn.line = pickOne(SETTINGS[st.cfg.setting].deathLines, rng);
    st.stats.nightKills += 1;
  } else {
    st.dawn.peace = pickOne(SETTINGS[st.cfg.setting].peace, rng);
  }
  st.docSaved = doc && saved ? doc : null;
  st.lastProtect = doc ? protectedId : st.lastProtect;
  const det = withRole(st, 'detective', true)[0];
  if (det && st.night.inspect) {
    const t = st.night.inspect;
    st.intel.push({ night: st.day, target: t, killer: st.roles[t] === 'killer' });
  }
  st.freshIntel = !!(det && st.night.inspect);
  st.winner = winnerOf(st);
  st.phase = 'dawn'; st.dur = DAWN_MS; st.endsAt = now + DAWN_MS;
}

function startDiscuss(st, now) {
  st.phase = 'discuss'; st.ready = {};
  st.dur = st.cfg.discussSec * 1000; st.endsAt = now + st.dur;
}
function startVote(st, now, cands) {
  st.phase = 'vote'; st.votes = {}; st.cands = cands || null; st.runoff = !!cands;
  st.dur = cands ? RUNOFF_MS : VOTE_MS; st.endsAt = now + st.dur;
}

function resolveVote(st, now) {
  const counts = {};
  for (const v of Object.values(st.votes)) counts[v] = (counts[v] || 0) + 1;
  let max = 0;
  for (const c of Object.values(counts)) if (c > max) max = c;
  const top = Object.keys(counts).filter(t => counts[t] === max);
  if (max > 0 && top.length > 1 && !st.runoff) {
    st.prevTally = { counts, votes: Object.assign({}, st.votes) };
    return startVote(st, now, top);                       // second tour entre les ex æquo
  }
  let eliminated = null;
  if (max > 0 && top.length === 1 && top[0] !== 'skip') eliminated = top[0];
  st.verdict = { counts, votes: Object.assign({}, st.votes), eliminated, runoff: st.runoff, tie: max > 0 && top.length > 1, skip: top.length === 1 && top[0] === 'skip', first: st.prevTally || null };
  if (eliminated) {
    st.alive[eliminated] = false;
    st.dead.push({ id: eliminated, how: 'vote', day: st.day });
    st.stats.voted += 1;
    if (st.roles[eliminated] === 'killer') st.stats.killersCaught += 1;
  }
  st.prevTally = null;
  st.winner = winnerOf(st);
  st.phase = 'verdict'; st.dur = VERDICT_MS; st.endsAt = now + VERDICT_MS;
}

function finish(st) {
  st.over = true; st.phase = 'over'; st.endsAt = 0;
}

function stepOnce(st, now) {
  if (st.over) return false;
  switch (st.phase) {
    case 'roles': {
      const c = connAlive(st);
      if (now >= st.endsAt || (c.length && c.every(id => st.seen[id]))) { startNight(st, now); return true; }
      return false;
    }
    case 'night': {
      const actors = nightActors(st);
      const done = actors.every(id => st.night.acted[id]);
      if (now >= st.endsAt || (done && now >= Math.max(st.minEnd, st.lastAct + 2500))) { resolveNight(st, now); return true; }
      return false;
    }
    case 'dawn':
      if (now >= st.endsAt) { if (st.winner) finish(st); else startDiscuss(st, now); return true; }
      return false;
    case 'discuss': {
      const c = connAlive(st);
      if (now >= st.endsAt || (c.length && c.every(id => st.ready[id]))) { startVote(st, now, null); return true; }
      return false;
    }
    case 'vote': {
      const c = connAlive(st);
      if (now >= st.endsAt || (c.length && c.every(id => st.votes[id]))) { resolveVote(st, now); return true; }
      return false;
    }
    case 'verdict':
      if (now >= st.endsAt) { if (st.winner) finish(st); else startNight(st, now); return true; }
      return false;
  }
  return false;
}
function step(st, now) { let c = false; for (let g = 0; g < 8; g++) { if (!stepOnce(st, now)) break; c = true; } return c; }

function assignRoles(ids, cfg, rng, seenArr) {
  const n = ids.length, k = killerCount(n, cfg.killers);
  const kinds = [];
  for (let i = 0; i < k; i++) kinds.push('killer');
  if (cfg.detective && n >= 5) kinds.push('detective');
  if (cfg.doctor && n >= 5) kinds.push('doctor');
  while (kinds.length < n) kinds.push('villager');
  let roles, key;
  for (let t = 0; t < 30; t++) {
    const order = shuffle(ids, rng);
    roles = {};
    order.forEach((id, i) => { roles[id] = kinds[i]; });
    key = ids.filter(id => roles[id] === 'killer').join(',') + '|' + ids.filter(id => roles[id] === 'detective').join(',') + '|' + ids.filter(id => roles[id] === 'doctor').join(',');
    if (!seenArr || !seenArr.includes(key)) break;     // rôles redistribués différemment d'une partie à l'autre
  }
  if (seenArr && !seenArr.includes(key)) seenArr.push(key);
  return roles;
}

module.exports = {
  id: 'tueur',
  min: 5,
  max: 12,
  modes: ['secret'],
  needsTeams: 0,
  defaultConfig: Object.assign({}, DEFAULTS),
  SETTINGS, ROLE_NAMES,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const length = LENGTHS[cfg.length] ? cfg.length : 'normal';
    const k = Number(cfg.killers);
    return Object.assign({
      setting: SETTINGS[cfg.setting] ? cfg.setting : 'manoir',
      length,
      killers: [1, 2, 3].includes(k) ? k : 'auto',
      detective: cfg.detective === false || cfg.detective === 'off' ? false : true,
      doctor: cfg.doctor === false || cfg.doctor === 'off' ? false : true,
      revealRole: cfg.revealRole === false || cfg.revealRole === 'off' ? false : true,
    }, LENGTHS[length]);
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, DEFAULTS, this.sanitizeConfig(config || {}), { mode: 'secret' });
    const list = players.map(p => ({ id: p.id, name: p.name }));
    const ids = list.map(p => p.id);
    const seenArr = Array.isArray(config && config._seen) ? config._seen : null;
    const roles = assignRoles(ids, cfg, rng, seenArr);
    const st = {
      cfg, players: list, ids, roles,
      connected: Object.fromEntries(ids.map(id => [id, true])),
      alive: Object.fromEntries(ids.map(id => [id, true])),
      dead: [], day: 0, seen: {}, ready: {}, votes: {}, cands: null, runoff: false, prevTally: null,
      night: { kill: {}, protect: null, inspect: null, acted: {} }, intel: [], lastProtect: null, freshIntel: false, docSaved: null,
      dawn: null, verdict: null, winner: null, over: false, lastAct: now, minEnd: now,
      nk: ids.filter(id => roles[id] === 'killer').length,
      stats: { nightKills: 0, voted: 0, killersCaught: 0 },
      _rng: rng,
    };
    st.phase = 'roles'; st.dur = ROLES_MS; st.endsAt = now + ROLES_MS;
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.roles.hasOwnProperty(pid)) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    const a = action.a, role = st.roles[pid], t = String(action.p == null ? '' : action.p);
    st.connected[pid] = true;
    let err = null;
    if (a === 'seen') {
      if (st.phase !== 'roles') err = 'Trop tard.'; else st.seen[pid] = true;
    } else if (!st.alive[pid]) {
      err = 'Tu es mort : tu observes la partie.';
    } else if (a === 'kill' || a === 'protect' || a === 'inspect') {
      const need = { kill: 'killer', protect: 'doctor', inspect: 'detective' }[a];
      if (st.phase !== 'night') err = 'Ce n\'est pas la nuit.';
      else if (role !== need) err = 'Ce n\'est pas ton rôle.';
      else if (!st.ids.includes(t) || !st.alive[t]) err = 'Cible invalide.';
      else if (a === 'kill' && st.roles[t] === 'killer') err = 'Tu ne peux pas viser un complice.';
      else if (a === 'inspect' && t === pid) err = 'Tu te connais déjà…';
      else if (a === 'protect' && t === st.lastProtect) err = 'Tu l\'as déjà protégé(e) la nuit dernière : choisis quelqu\'un d\'autre.';
      else {
        if (a === 'kill') st.night.kill[pid] = t; else if (a === 'protect') st.night.protect = t; else st.night.inspect = t;
        st.night.acted[pid] = true; st.lastAct = now;
      }
    } else if (a === 'ready') {
      if (st.phase !== 'discuss') err = 'Ce n\'est pas le moment.'; else st.ready[pid] = !st.ready[pid];
    } else if (a === 'vote') {
      if (st.phase !== 'vote') err = 'Le vote n\'est pas ouvert.';
      else if (t === 'skip') { if (st.cands && !st.cands.includes('skip')) err = 'Choisis l\'un des ex æquo.'; else st.votes[pid] = 'skip'; }
      else if (!st.ids.includes(t) || !st.alive[t]) err = 'Joueur invalide.';
      else if (t === pid) err = 'Tu ne peux pas voter contre toi-même.';
      else if (st.cands && !st.cands.includes(t)) err = 'Second tour : choisis l\'un des ex æquo.';
      else st.votes[pid] = t;
    } else err = 'Action inconnue.';
    if (err) return { error: err };
    step(st, now);
    return undefined;
  },

  tick(st, now) { return step(st, now); },

  presence(st, pid, connected, now) {
    if (!st.roles.hasOwnProperty(pid)) return;
    st.connected[pid] = !!connected;
    step(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const S = SETTINGS[st.cfg.setting];
    const deadMap = Object.fromEntries(st.dead.map(d => [d.id, d]));
    const pub = id => {
      const o = { id, alive: !!st.alive[id], off: st.connected[id] === false };
      if (!st.alive[id] && st.cfg.revealRole) o.role = st.roles[id];
      return o;
    };
    const v = {
      phase: st.phase, over: st.over,
      key: `${st.day}-${st.phase}-${st.runoff ? 1 : 0}`,
      day: st.day, setting: { id: st.cfg.setting, name: S.name, icon: S.icon, crowd: S.crowd, night: S.night, dayText: S.day },
      reveal: st.cfg.revealRole, nk: st.nk,
      players: st.ids.map(pub),
      dead: st.dead.map(d => ({ id: d.id, how: d.how, day: d.day })),
    };
    // La nuit, l'écran commun n'affiche aucun timer ni compteur : rien ne doit trahir qui agit.
    if (st.phase !== 'night' || pid != null) { v.endsAt = st.over ? 0 : st.endsAt; v.dur = st.dur; }
    if (st.phase === 'roles') v.seen = st.ids.filter(id => st.seen[id]);
    if (st.phase === 'dawn') v.dawn = { victim: st.dawn.victim, line: st.dawn.line, peace: st.dawn.peace };
    if (st.phase === 'discuss') v.ready = st.ids.filter(id => st.ready[id]);
    if (st.phase === 'vote') { v.voted = st.ids.filter(id => st.votes[id]); v.runoff = st.runoff; v.cands = st.cands; v.first = st.prevTally ? st.prevTally.counts : null; }
    if (st.phase === 'verdict') v.verdict = st.verdict;
    if (st.phase === 'dawn' || st.phase === 'verdict') v.peaceEnd = !!st.winner;

    if (pid != null && st.roles.hasOwnProperty(pid)) {
      const role = st.roles[pid], alive = !!st.alive[pid];
      v.me = pid; v.role = role; v.roleName = ROLE_NAMES[role]; v.imAlive = alive;
      if (role === 'killer') {
        v.mates = st.ids.filter(id => st.roles[id] === 'killer' && id !== pid);
        if (st.phase === 'night' && alive) { v.myPick = st.night.kill[pid] || null; v.picks = Object.assign({}, st.night.kill); }
      }
      if (role === 'doctor' && st.phase === 'night' && alive) { v.myPick = st.night.protect || null; v.lastProtect = st.lastProtect; }
      if (role === 'detective') {
        if (st.phase === 'night' && alive) v.myPick = st.night.inspect || null;
        v.intel = st.intel.map(i => ({ night: i.night, target: i.target, killer: i.killer }));
        v.fresh = (st.phase === 'dawn' || st.phase === 'discuss') && st.freshIntel;
      }
      if (role === 'doctor' && st.phase === 'dawn' && st.docSaved === pid) v.saved = true;
      if (st.phase === 'discuss') v.myReady = !!st.ready[pid];
      if (st.phase === 'vote') v.myVote = st.votes[pid] || null;
      if (st.phase === 'roles') v.mySeen = !!st.seen[pid];
      // vue des morts : spectateur, voit tous les rôles et la nuit en direct
      if (!alive && !st.over) {
        v.spec = { roles: Object.assign({}, st.roles) };
        if (st.phase === 'night') v.spec.night = { kill: Object.assign({}, st.night.kill), protect: st.night.protect, inspect: st.night.inspect };
      }
    }
    if (st.over) {
      v.roles = Object.assign({}, st.roles);
      const villageWin = st.winner === 'village';
      const rk = st.ids.map(id => {
        const killerSide = st.roles[id] === 'killer';
        const won = villageWin ? !killerSide : killerSide;
        return { id, score: (won ? 100 : 0) + (st.alive[id] ? 20 : 0), team: null, won };
      }).sort((a, b) => b.score - a.score);
      let rank = 0, prev = null;
      rk.forEach((e, i) => { if (e.score !== prev) { rank = i + 1; prev = e.score; } e.rank = rank; });
      v.winner = st.winner;
      v.result = {
        win: villageWin,
        title: villageWin ? 'Les villageois l\'emportent !' : 'Les tueurs ont gagné…',
        subtitle: villageWin
          ? (st.nk > 1 ? 'Tous les tueurs ont été démasqués.' : 'Le tueur a été démasqué.')
          : 'Les innocents sont désormais à leur merci.',
        ranking: rk.map(e => ({ id: e.id, score: e.score, rank: e.rank, team: null })),
        stats: [
          { label: 'Nuits jouées', value: st.day },
          { label: 'Victimes de la nuit', value: st.stats.nightKills },
          { label: 'Éliminés par le vote', value: st.stats.voted },
          { label: 'Tueurs démasqués', value: `${st.stats.killersCaught}/${st.nk}` },
        ],
      };
    }
    return v;
  },
};

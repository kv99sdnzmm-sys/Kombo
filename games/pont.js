'use strict';
/**
 * LE PONT — jeu de coordination entre deux groupes (deux rives).
 *
 * À chaque planche, un groupe GUIDE détient un « verrou » secret (couleur + forme + nombre) dont les
 * attributs sont répartis entre ses membres ; l'autre groupe CONSTRUCTEUR voit des clés et doit trouver
 * celle qui correspond en interrogeant l'autre rive À L'ORAL. Une clé est jouée quand TOUS les constructeurs
 * connectés ont choisi la même. Les rôles s'inversent à chaque nouveau verrou.
 *
 * Actions acceptées : { a:'pick', k:'<id de clé>' }   (re-toucher sa clé = désélectionner)
 */

const COLORS = ['rouge', 'bleu', 'vert', 'jaune'];
const SHAPES = ['cercle', 'triangle', 'carre', 'etoile'];
const NUMS = [1, 2, 3, 4];
const DOMAIN = { c: COLORS, s: SHAPES, n: NUMS };
const ATTRS = ['c', 's', 'n'];
const MAX_LIVES = 3;

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const tupleKey = k => `${k.c}|${k.s}|${k.n}`;
const sameTuple = (a, b) => a && b && a.c === b.c && a.s === b.s && a.n === b.n;

const plankDur = placed => Math.max(30, 45 - 3 * Math.floor(placed / 3)) * 1000;
const keyCount = placed => Math.min(6, 4 + Math.floor(placed / 3));

/** Prépare un nouveau verrou, ses clés, les rôles et le chrono. */
function newLock(st, now) {
  const rng = st._rng;
  let lock;
  do {
    lock = { c: pick(COLORS, rng), s: pick(SHAPES, rng), n: pick(NUMS, rng) };
  } while (sameTuple(lock, st.lock));

  const total = keyCount(st.placed);
  const keys = [{ c: lock.c, s: lock.s, n: lock.n }];
  const used = new Set([tupleKey(lock)]);
  // difficulté croissante : à partir de la 3ᵉ planche, des leurres ne diffèrent que d'UN attribut
  const near = st.placed >= 2 ? Math.min(total - 1, 2 + Math.floor((st.placed - 2) / 2)) : 0;
  let tries = 0;
  while (keys.length - 1 < near && tries++ < 300) {
    const attr = pick(ATTRS, rng);
    const alt = pick(DOMAIN[attr].filter(v => v !== lock[attr]), rng);
    const cand = { c: lock.c, s: lock.s, n: lock.n };
    cand[attr] = alt;
    if (used.has(tupleKey(cand))) continue;
    used.add(tupleKey(cand));
    keys.push(cand);
  }
  while (keys.length < total && tries++ < 2000) {
    const cand = { c: pick(COLORS, rng), s: pick(SHAPES, rng), n: pick(NUMS, rng) };
    if (used.has(tupleKey(cand))) continue;
    used.add(tupleKey(cand));
    keys.push(cand);
  }
  const shuffled = shuffle(keys, rng).map((k, i) => ({ id: 'k' + i, c: k.c, s: k.s, n: k.n }));
  st.lock = lock;
  st.keys = shuffled;
  st.answer = shuffled.find(k => sameTuple(k, lock)).id;
  st.struck = [];
  st.picks = {};
  st.guideTeam = st.round % 2 === 0 ? 0 : 1;
  st.builderTeam = 1 - st.guideTeam;
  st.guideOrder = shuffle(st.players.filter(p => p.team === st.guideTeam).map(p => p.id), rng);
  st.attrOrder = shuffle(ATTRS, rng);
  st.dur = plankDur(st.placed);
  st.startedAt = now;
  st.endsAt = now + st.dur;
}

const connectedOf = (st, team) => st.players.filter(p => p.team === team && st.connected[p.id] !== false).map(p => p.id);

/** Qui voit quel attribut du verrou (recalculé dynamiquement selon les guides connectés). */
function holders(st) {
  const guides = st.guideOrder.filter(id => st.connected[id] !== false);
  const map = {};
  if (!guides.length) return map;
  st.attrOrder.forEach((attr, i) => {
    const id = guides[i % guides.length];
    (map[id] = map[id] || []).push(attr);
  });
  return map;
}

function finish(st, win) {
  st.over = true;
  st.win = win;
  st.score = st.placed * 100 + st.bonus + st.lives * 200;
}

function nextPlank(st, now) {
  st.round += 1;
  newLock(st, now);
}

function loseLife(st, type) {
  st.lives -= 1;
  st.cracks += 1;
  st.event = { seq: st.event.seq + 1, type };
}

function resolve(st, keyId, now) {
  if (keyId === st.answer) {
    const remaining = Math.max(0, st.endsAt - now);
    st.bonus += Math.round(50 * remaining / st.dur);
    st.placed += 1;
    st.built.push(st.builderTeam);
    st.event = { seq: st.event.seq + 1, type: 'placed' };
    if (st.placed >= st.cfg.planks) finish(st, true);
    else nextPlank(st, now);
  } else {
    st.wrong += 1;
    st.struck.push(keyId);
    st.picks = {};
    loseLife(st, 'crack');
    if (st.lives <= 0) finish(st, false);
  }
}

function checkConsensus(st, now) {
  if (st.over) return;
  const bs = connectedOf(st, st.builderTeam);
  if (!bs.length) return;
  const ks = bs.map(id => st.picks[id]);
  if (ks.some(k => !k)) return;
  if (new Set(ks).size !== 1) return;
  resolve(st, ks[0], now);
}

module.exports = {
  id: 'pont',
  min: 2,
  max: 12,
  modes: ['teams'],
  needsTeams: 2,
  defaultConfig: { planks: 8 },

  sanitizeConfig(cfg) {
    const p = Number(cfg && cfg.planks);
    return { planks: [6, 8, 10].includes(p) ? p : 8 };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({ planks: 8 }, this.sanitizeConfig(config || {}), { mode: 'teams' });
    // équipes : on respecte celles du salon, on rééquilibre si un groupe est vide
    const list = players.map((p, i) => ({ id: p.id, name: p.name, team: p.team === 0 || p.team === 1 ? p.team : i % 2 }));
    if (list.length >= 2) {
      const c0 = list.filter(p => p.team === 0).length;
      if (c0 === 0) list[list.length - 1].team = 0;
      else if (c0 === list.length) list[list.length - 1].team = 1;
    }
    const st = {
      cfg, players: list,
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      byId: Object.fromEntries(list.map(p => [p.id, p])),
      placed: 0, lives: MAX_LIVES, round: 0, bonus: 0, score: 0,
      wrong: 0, timeouts: 0, cracks: 0, built: [],
      event: { seq: 0, type: null },
      over: false, win: null,
      _rng: rng,
    };
    newLock(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!action || action.a !== 'pick') return { error: 'Action inconnue.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (p.team !== st.builderTeam) return { error: "Tu guides cette planche : décris ce que tu vois à l'autre rive !" };
    const k = String(action.k == null ? '' : action.k);
    const key = st.keys.find(x => x.id === k);
    if (!key) return { error: 'Clé inconnue.' };
    if (st.struck.includes(k)) return { error: 'Cette clé est déjà barrée.' };
    st.connected[pid] = true;
    if (st.picks[pid] === k) delete st.picks[pid];
    else st.picks[pid] = k;
    checkConsensus(st, now);
    return undefined;
  },

  tick(st, now) {
    if (st.over) return false;
    if (now < st.endsAt) return false;
    st.timeouts += 1;
    loseLife(st, 'timeout');
    if (st.lives <= 0) finish(st, false);
    else nextPlank(st, now);
    return true;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    checkConsensus(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const bs = st.players.filter(p => p.team === st.builderTeam);
    const bsOn = bs.filter(p => st.connected[p.id] !== false);
    const v = {
      phase: st.over ? 'over' : 'play',
      over: st.over,
      key: `${st.round}-${st.placed}-${st.lives}-${st.over ? 1 : 0}`,
      planks: st.cfg.planks,
      placed: st.placed,
      lives: st.lives,
      maxLives: MAX_LIVES,
      round: st.round,
      guideTeam: st.guideTeam,
      builderTeam: st.builderTeam,
      endsAt: st.over ? 0 : st.endsAt,
      dur: st.dur,
      built: st.built.slice(),
      cracks: st.cracks,
      event: { seq: st.event.seq, type: st.event.type },
      score: st.placed * 100 + st.bonus,
      builders: {
        total: bsOn.length,
        picked: bsOn.filter(p => st.picks[p.id]).length,
        list: bs.map(p => ({ id: p.id, picked: !!st.picks[p.id], connected: st.connected[p.id] !== false })),
      },
    };
    if (pid != null && st.byId[pid]) {
      const me = st.byId[pid];
      v.team = me.team;
      if (st.over) {
        v.role = null;
      } else if (me.team === st.guideTeam) {
        v.role = 'guide';
        const mine = (holders(st)[pid] || []);
        v.attrs = ATTRS.filter(a => mine.includes(a)).map(a => ({ k: a, v: st.lock[a] }));
      } else {
        v.role = 'builder';
        v.keys = st.keys.map(k => ({ id: k.id, c: k.c, s: k.s, n: k.n, struck: st.struck.includes(k.id) }));
        v.mine = st.picks[pid] || null;
        v.picks = {};
        for (const p of bs) if (st.picks[p.id]) v.picks[p.id] = st.picks[p.id];
      }
    }
    if (st.over) {
      v.result = {
        win: !!st.win,
        title: st.win ? 'Le pont est terminé !' : "Le pont s'est effondré…",
        subtitle: st.win
          ? `Les deux rives sont réunies : ${st.placed} planches posées, solidité ${st.lives}/${MAX_LIVES}.`
          : `${st.placed}/${st.cfg.planks} planches posées avant l'effondrement.`,
        ranking: [],
        stats: [
          { label: 'Planches posées', value: `${st.placed}/${st.cfg.planks}` },
          { label: 'Solidité restante', value: `${st.lives}/${MAX_LIVES}` },
          { label: 'Mauvaises clés', value: st.wrong },
          { label: 'Planches ratées (temps)', value: st.timeouts },
          { label: 'Score', value: st.score },
        ],
      };
    }
    return v;
  },
};

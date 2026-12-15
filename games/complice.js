'use strict';
/**
 * LE COMPLICE — un guide connaît la cible (téléphone privé) et ne peut communiquer que par un nombre
 * limité d'indices-boutons ; son partenaire doit la retrouver. Les rôles alternent à chaque manche.
 * Variantes : mots (12 mots, indices par étiquettes), grille (repères sur une carte), dessin (figure 5×5 à
 * reconstituer), mix.
 * Actions guide : { a:'hint', h:'<id>' }   partenaire : { a:'sel', i } | { a:'confirm' } | { a:'clear' }
 */

// ---------- Banques de contenu ----------
const TAGS = { an: 'Animal', mg: 'Se mange', ob: 'Objet', li: 'Lieu', gd: 'Grand', pt: 'Petit', ch: 'Chaud', fr: 'Froid', rp: 'Rapide', dx: 'Doux', dg: 'Dangereux', ea: 'Lié à l\'eau', na: 'Nature', te: 'Technologie', su: 'Sucré', bu: 'Bruyant' };
const WORDS = ('chat:an,pt,dx;chien:an,dx,bu;lion:an,gd,dg;requin:an,ea,dg,rp;dauphin:an,ea,rp;éléphant:an,gd;souris:an,pt;cheval:an,gd,rp;poule:an,pt,bu;pingouin:an,fr,ea;serpent:an,dg;abeille:an,pt,dg,rp;' +
  'pizza:mg,ch;glace:mg,fr,su;gâteau:mg,su,dx;banane:mg,su;pomme:mg,su;soupe:mg,ch;fromage:mg;chocolat:mg,su;pâtes:mg,ch;frites:mg,ch;citron:mg;miel:mg,su,dx;' +
  'téléphone:ob,te,pt;ordinateur:ob,te;télévision:ob,te,bu;fusée:ob,gd,rp,te,bu;voiture:ob,rp,bu;vélo:ob,rp;avion:ob,gd,rp,bu;bateau:ob,ea,gd;guitare:ob,bu;ballon:ob;lampe:ob;parapluie:ob,ea;montre:ob,pt,te;clé:ob,pt;livre:ob;chaise:ob;' +
  'plage:li,ea,ch;montagne:li,gd,fr,na;forêt:li,na,gd;désert:li,ch,na;piscine:li,ea;école:li,bu;cinéma:li;cuisine:li,ch;igloo:li,fr;volcan:li,ch,dg,na,gd;jungle:li,na,dg;île:li,ea,na;' +
  'neige:fr,na,dx;soleil:ch,gd,na;orage:bu,dg,na;pluie:ea,na,fr;glaçon:fr,pt,ea;feu:ch,dg;vent:rp,na;nuage:dx,na,gd;' +
  'coussin:ob,dx;marteau:ob,bu,dg;bougie:ob,ch,pt;cactus:na,dg,pt;tonnerre:bu,na,dg;oreiller:ob,dx;tornade:rp,dg,na,gd;ours:an,gd,dg,dx;lapin:an,pt,dx,rp;tortue:an,ea,pt;café:mg,ch;bonbon:mg,su,pt').split(';').map(s => {
  const [w, t] = s.split(':'); return { w, tags: t.split(',') };
});
const ICONS = ['Cœur|.#.#.,#####,#####,.###.,..#..', 'Sourire|.#.#.,.#.#.,.....,#...#,.###.', 'Maison|..#..,.###.,#####,#####,##.##', 'Arbre|.###.,#####,.###.,..#..,..#..', 'Étoile|..#..,..#..,#####,.###.,.#.#.',
  'Flèche haut|..#..,.###.,#.#.#,..#..,..#..', 'Soleil|#.#.#,.###.,#####,.###.,#.#.#', 'Croix|..#..,..#..,#####,..#..,..#..', 'Diamant|..#..,.###.,#####,.###.,..#..', 'Lune|..##.,.#...,#....,.#...,..##.',
  'Clé|.###.,.#.#.,.###.,..#..,..##.', 'Fusée|..#..,.###.,.###.,#####,#.#.#', 'Poisson|.....,#.##.,#####,#.##.,.....', 'Champignon|.###.,#####,#.#.#,..#..,..#..', 'Bateau|..#..,..##.,#####,.###.,.....',
  'Fantôme|.###.,#####,#.#.#,#####,#.#.#', 'Papillon|#...#,##.##,..#..,##.##,#...#', 'Couronne|#.#.#,#####,#####,#####,.....', 'Éclair|..###,.##..,..##.,.##..,##...', 'Chat|#...#,#####,#.#.#,#####,.###.',
  'Escalier|....#,...##,..###,.####,#####', 'Sablier|#####,.###.,..#..,.###.,#####', 'Triangle|..#..,..#..,.###.,.###.,#####', 'Flèche droite|..#..,...#.,#####,...#.,..#..', 'Flèche gauche|..#..,.#...,#####,.#...,..#..', 'Flèche bas|..#..,..#..,#.#.#,.###.,..#..'];
const SHAPES = ['Cadre|#####,#...#,#...#,#...#,#####', 'Damier|#.#.#,.#.#.,#.#.#,.#.#.,#.#.#', 'Diagonale|#....,.#...,..#..,...#.,....#', 'Grand X|#...#,.#.#.,..#..,.#.#.,#...#', 'Cercle|.###.,#...#,#...#,#...#,.###.',
  'Peigne|#####,#.#.#,#.#.#,#.#.#,#.#.#', 'Rayures|#####,.....,#####,.....,#####', 'Barreaux|#.#.#,#.#.#,#.#.#,#.#.#,#.#.#'];
const LETTERS = ['T|#####,..#..,..#..,..#..,..#..', 'L|#....,#....,#....,#....,#####', 'H|#...#,#...#,#####,#...#,#...#', 'E|#####,#....,####.,#....,#####', 'U|#...#,#...#,#...#,#...#,.###.',
  'Z|#####,...#.,..#..,.#...,#####', 'V|#...#,#...#,.#.#.,.#.#.,..#..', 'A|.###.,#...#,#####,#...#,#...#', 'M|#...#,##.##,#.#.#,#...#,#...#', 'N|#...#,##..#,#.#.#,#..##,#...#',
  'F|#####,#....,####.,#....,#....', 'P|####.,#...#,####.,#....,#....', 'S|.####,#....,.###.,....#,####.', 'W|#...#,#...#,#.#.#,##.##,#...#', 'C|.####,#....,#....,#....,.####', 'I|#####,..#..,..#..,..#..,#####'];
const DRAW = [].concat(ICONS.map(s => [s, 'icône']), SHAPES.map(s => [s, 'forme']), LETTERS.map(s => [s, 'lettre'])).map(([s, cat]) => {
  const [name, rows] = s.split('|'); return { name: cat === 'lettre' ? 'Lettre ' + name : name, cat, rows: rows.split(',') };
});
const LAND = ['🌲', '🏠', '⛵', '⭐', '🔥', '🍎', '🐟', '🚗', '🎈', '🔑', '🌙', '🍄'];

const VARIANTS = ['mots', 'grille', 'dessin', 'mix'];
const ROUNDS = { courte: 4, normale: 6, longue: 9 };
const HINTS = { serre: { mots: 2, grille: 2, dessin: 4 }, normal: { mots: 3, grille: 3, dessin: 6 }, large: { mots: 4, grille: 4, dessin: 8 } };
const DURS = { mots: 50, grille: 55, dessin: 80 };
const INTRO_MS = 3500, RESULT_MS = 6000, GUESSES = 2, N = 5;

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const ints = (a, max) => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < max).slice(-300) : []);
function pickFresh(cands, mem, rng) {
  let free = cands.filter(c => !mem.includes(c));
  if (!free.length) { for (const c of cands) { const k = mem.indexOf(c); if (k >= 0) mem.splice(k, 1); } free = cands.slice(); }
  const c = free[Math.floor(rng() * free.length)];
  mem.push(c);
  return c;
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- mots ---------- */
function buildMots(rng, seen) {
  const ti = pickFresh(WORDS.map((_, i) => i), seen.words, rng), T = WORDS[ti];
  const sig = w => w.tags.slice().sort().join();
  const decoys = shuffle(WORDS.filter((w, i) => i !== ti && sig(w) !== sig(T)), rng).slice(0, 11);
  const board = shuffle([T].concat(decoys), rng);
  const opts = T.tags.map(t => ({ id: 't:' + t, text: TAGS[t] }));
  opts.push({ id: 'init', text: `Commence par « ${cap(T.w).charAt(0)} »` }, { id: 'len', text: `${T.w.replace(/[\s-]/g, '').length} lettres` });
  return { board: board.map(b => b.w), target: board.indexOf(T), opts: shuffle(opts, rng), word: T.w, tags: T.tags, wordsAll: board };
}
/* ---------- grille ---------- */
const cheb = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
function stmtDefs(L) {
  const out = [];
  L.forEach((l, i) => {
    out.push({ k: 'row', l: i, t: `Sur la même ligne que ${l.e}`, f: c => c.r === l.r });
    out.push({ k: 'col', l: i, t: `Dans la même colonne que ${l.e}`, f: c => c.c === l.c });
    out.push({ k: 'near', l: i, t: `Juste à côté de ${l.e} (diagonale comprise)`, f: c => cheb(c, l) === 1 });
    out.push({ k: 'far', l: i, t: `Loin de ${l.e} (3 cases ou plus)`, f: c => cheb(c, l) >= 3 });
    out.push({ k: 'up', l: i, t: `Plus haut que ${l.e}`, f: c => c.r < l.r });
    out.push({ k: 'dn', l: i, t: `Plus bas que ${l.e}`, f: c => c.r > l.r });
    out.push({ k: 'lf', l: i, t: `À gauche de ${l.e}`, f: c => c.c < l.c });
    out.push({ k: 'rt', l: i, t: `À droite de ${l.e}`, f: c => c.c > l.c });
  });
  out.push({ k: 'edge', t: 'Sur un bord de la grille', f: c => c.r === 0 || c.c === 0 || c.r === N - 1 || c.c === N - 1 },
    { k: 'inner', t: 'Pas sur un bord', f: c => c.r > 0 && c.c > 0 && c.r < N - 1 && c.c < N - 1 },
    { k: 'corner', t: 'Dans un coin', f: c => (c.r === 0 || c.r === N - 1) && (c.c === 0 || c.c === N - 1) },
    { k: 'top', t: 'Dans les deux lignes du haut', f: c => c.r <= 1 }, { k: 'bot', t: 'Dans les deux lignes du bas', f: c => c.r >= 3 },
    { k: 'left', t: 'Dans les deux colonnes de gauche', f: c => c.c <= 1 }, { k: 'right', t: 'Dans les deux colonnes de droite', f: c => c.c >= 3 },
    { k: 'mrow', t: 'Sur la ligne du milieu', f: c => c.r === 2 }, { k: 'mcol', t: 'Sur la colonne du milieu', f: c => c.c === 2 });
  return out.map((s, i) => Object.assign(s, { id: 's' + i }));
}
function buildGrille(rng) {
  const cells = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push({ r, c });
  const sh = shuffle(cells, rng), emo = shuffle(LAND, rng).slice(0, 6);
  const L = sh.slice(0, 6).map((p, i) => ({ e: emo[i], r: p.r, c: p.c }));
  const free = sh.slice(6), T = free[0];
  const defs = stmtDefs(L);
  const truths = shuffle(defs.filter(s => s.f(T)), rng);
  let cand = free.slice();
  const picked = [];
  for (let k = 0; k < 4 && cand.length > 1; k++) {
    let best = null, bn = 1e9;
    for (const s of truths) { if (picked.includes(s)) continue; const n = cand.filter(s.f).length; if (n < bn) { bn = n; best = s; } }
    if (!best) break;
    picked.push(best); cand = cand.filter(best.f);
  }
  const rest = truths.filter(s => !picked.includes(s)).slice(0, 10 - picked.length);
  const opts = shuffle(picked.concat(rest), rng).map(s => ({ id: s.id, text: s.t }));
  return { L, T, tIdx: T.r * N + T.c, opts };
}
/* ---------- dessin ---------- */
const dsum = rows => rows.join('').split('#').length - 1;
function buildDessin(rng, seen) {
  const di = pickFresh(DRAW.map((_, i) => i), seen.draw, rng), D = DRAW[di];
  const rows = D.rows, cellsOn = [];
  rows.forEach((row, r) => { for (let c = 0; c < N; c++) if (row[c] === '#') cellsOn.push(r * N + c); });
  const opts = [];
  for (let i = 0; i < N; i++) {
    const n = rows[i].split('#').length - 1; opts.push({ id: 'r' + i, text: `Ligne ${i + 1} : ${n} case${n > 1 ? 's' : ''} noire${n > 1 ? 's' : ''}` });
  }
  for (let i = 0; i < N; i++) {
    let n = 0; for (let r = 0; r < N; r++) if (rows[r][i] === '#') n++;
    opts.push({ id: 'c' + i, text: `Colonne ${i + 1} : ${n} case${n > 1 ? 's' : ''} noire${n > 1 ? 's' : ''}` });
  }
  const tot = dsum(rows), sym = rows.every(r => r === r.split('').reverse().join(''));
  opts.push({ id: 'tot', text: `${tot} cases noires au total` }, { id: 'sym', text: `Symétrique gauche-droite : ${sym ? 'oui' : 'non'}` },
    { id: 'cen', text: `Case du centre : ${rows[2][2] === '#' ? 'noire' : 'vide'}` }, { id: 'cat', text: `Thème : ${D.cat}` });
  return { name: D.name, cellsOn, opts };
}

function newRound(st, now) {
  const rng = st._rng, idx = st.idx, type = st.plan[idx];
  const gi = idx % 2, hmax = HINTS[st.cfg.hints][type];
  const r = {
    type, guide: st.players[gi].id, partner: st.players[1 - gi].id, hmax, sent: [], wrong: 0, sel: type === 'dessin' ? [] : null, struck: [],
    dur: DURS[type] * 1000, endsAt: 0, ok: null, pts: 0, reason: '', mism: null, subs: 0,
  };
  if (type === 'mots') Object.assign(r, buildMots(rng, st.seen));
  else if (type === 'grille') Object.assign(r, buildGrille(rng));
  else Object.assign(r, buildDessin(rng, st.seen));
  st.r = r; st.phase = 'intro'; st.endsAt = now + INTRO_MS; st.pdur = INTRO_MS;
}
function startPlay(st, now) { st.phase = 'play'; st.r.endsAt = now + st.r.dur; st.endsAt = st.r.endsAt; st.pdur = st.r.dur; }

function endRound(st, ok, reason, now, extra) {
  const r = st.r;
  r.ok = ok; r.reason = reason;
  const left = Math.max(0, r.hmax - r.sent.length), tl = Math.max(0, r.endsAt - now) / r.dur;
  if (ok) {
    if (r.type === 'dessin') r.pts = Math.max(60, 200 - 60 * r.mism + 10 * left + Math.round(30 * tl));
    else r.pts = Math.max(40, 100 + 30 * left + Math.round(50 * tl) - 40 * r.wrong);
    st.score += r.pts; st.done += 1;
  }
  st.history.push({ t: r.type === 'dessin' ? r.name : r.type === 'mots' ? r.word : 'Carte', y: r.type, ok });
  st.event = { seq: st.event.seq + 1, type: ok ? 'win' : 'fail' };
  st.phase = 'result'; st.endsAt = now + RESULT_MS; st.pdur = RESULT_MS;
}
function submitDessin(st, now) {
  const r = st.r; r.subs += 1;
  const on = new Set(r.cellsOn), sel = new Set(r.sel);
  let mism = 0; for (let i = 0; i < N * N; i++) if (on.has(i) !== sel.has(i)) mism++;
  r.mism = mism;
  endRound(st, mism <= 2, mism <= 2 ? '' : `${mism} cases différentes`, now);
}

module.exports = {
  id: 'complice', min: 2, max: 2, modes: ['coop'], needsTeams: 0,
  defaultConfig: { variant: 'mix', duree: 'normale', hints: 'normal' },
  content: { WORDS, TAGS, DRAW, LAND },

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const sn = cfg._seen && typeof cfg._seen === 'object' ? cfg._seen : {};
    return {
      variant: VARIANTS.includes(cfg.variant) ? cfg.variant : 'mix',
      duree: ROUNDS[cfg.duree] ? cfg.duree : 'normale',
      hints: HINTS[cfg.hints] ? cfg.hints : 'normal',
      _seen: { words: ints(sn.words, WORDS.length), draw: ints(sn.draw, DRAW.length) },
    };
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.sanitizeConfig(config || {}), { mode: 'coop' });
    const list = shuffle(players.slice(0, 2), rng).map(p => ({ id: p.id, name: p.name, team: null }));
    const total = ROUNDS[cfg.duree];
    let plan;
    if (cfg.variant === 'mix') { plan = []; while (plan.length < total) { const b = shuffle(['mots', 'grille', 'dessin'], rng); if (plan.length && b[0] === plan[plan.length - 1]) b.push(b.shift()); plan.push(...b); } plan = plan.slice(0, total); }
    else plan = Array.from({ length: total }, () => cfg.variant);
    const st = {
      cfg, players: list, byId: Object.fromEntries(list.map(p => [p.id, p])), connected: Object.fromEntries(list.map(p => [p.id, true])),
      plan, idx: 0, score: 0, done: 0, wrongs: 0, hintsUsed: 0, history: [], seen: cfg._seen, event: { seq: 0, type: null },
      over: false, win: null, phase: 'intro', endsAt: 0, pdur: INTRO_MS, r: null, _rng: rng,
    };
    newRound(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || typeof action.a !== 'string') return { error: 'Action inconnue.' };
    if (st.phase !== 'play') return { error: 'La manche n\'est pas en cours.' };
    const r = st.r, a = action.a;
    st.connected[pid] = true;
    if (pid === r.guide) {
      if (a !== 'hint') return { error: 'Tu es le guide : donne des indices avec les boutons !' };
      const id = String(action.h == null ? '' : action.h);
      const o = r.opts.find(x => x.id === id);
      if (!o) return { error: 'Indice inconnu.' };
      if (r.sent.some(s => s.id === id)) return { error: 'Indice déjà donné.' };
      if (r.sent.length >= r.hmax) return { error: 'Plus d\'indice disponible !' };
      r.sent.push({ id: o.id, text: o.text });
      st.hintsUsed += 1;
      st.event = { seq: st.event.seq + 1, type: 'hint' };
      return undefined;
    }
    // partenaire
    if (r.type === 'dessin') {
      if (a === 'clear') { r.sel = []; return undefined; }
      if (a === 'sel') {
        const i = Number(action.i);
        if (!Number.isInteger(i) || i < 0 || i >= N * N) return { error: 'Case inconnue.' };
        const k = r.sel.indexOf(i); if (k >= 0) r.sel.splice(k, 1); else r.sel.push(i);
        return undefined;
      }
      if (a === 'confirm') { submitDessin(st, now); return undefined; }
      return { error: 'Action inconnue.' };
    }
    const max = r.type === 'mots' ? 12 : N * N;
    if (a === 'sel') {
      const i = Number(action.i);
      if (!Number.isInteger(i) || i < 0 || i >= max) return { error: 'Choix inconnu.' };
      if (r.struck.includes(i)) return { error: 'Déjà essayé.' };
      if (r.type === 'grille' && r.L.some(l => l.r * N + l.c === i)) return { error: 'Un repère occupe cette case.' };
      r.sel = r.sel === i ? null : i;
      return undefined;
    }
    if (a === 'confirm') {
      if (r.sel === null) return { error: 'Choisis d\'abord une case.' };
      const goal = r.type === 'mots' ? r.target : r.tIdx;
      if (r.sel === goal) { endRound(st, true, '', now); return undefined; }
      r.struck.push(r.sel); r.sel = null; r.wrong += 1; st.wrongs += 1;
      st.event = { seq: st.event.seq + 1, type: 'wrong' };
      if (r.wrong >= GUESSES) endRound(st, false, 'Plus d\'essais', now);
      return undefined;
    }
    return { error: 'Action inconnue.' };
  },

  tick(st, now) {
    if (st.over || now < st.endsAt) return false;
    if (st.phase === 'intro') { startPlay(st, now); return true; }
    if (st.phase === 'play') {
      if (st.r.type === 'dessin') submitDessin(st, now); else endRound(st, false, 'Temps écoulé', now);
      return true;
    }
    if (st.phase === 'result') {
      if (st.idx + 1 >= st.plan.length) { st.over = true; st.phase = 'over'; st.win = st.done >= Math.ceil(st.plan.length * 0.6); return true; }
      st.idx += 1; newRound(st, now); return true;
    }
    return false;
  },

  presence(st, pid, connected) { if (st.byId[pid]) st.connected[pid] = !!connected; },
  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const r = st.r;
    const v = {
      phase: st.phase, over: st.over, key: `${st.idx}-${st.phase}`, idx: st.idx, total: st.plan.length, type: r.type,
      guide: r.guide, partner: r.partner, score: st.score, done: st.done,
      hintsMax: r.hmax, hintsLeft: r.hmax - r.sent.length, hints: r.sent.map(h => ({ id: h.id, text: h.text })),
      guessesLeft: r.type === 'dessin' ? null : GUESSES - r.wrong, wrong: r.wrong,
      endsAt: st.over ? 0 : st.endsAt, dur: st.pdur, event: { seq: st.event.seq, type: st.event.type },
      players: st.players.map(p => ({ id: p.id, connected: st.connected[p.id] !== false })),
      struck: r.struck.slice(), sel: r.sel,
    };
    if (r.type === 'mots') v.board = r.board.slice();
    else if (r.type === 'grille') { v.size = N; v.land = r.L.map(l => ({ e: l.e, r: l.r, c: l.c })); }
    else { v.size = N; }
    if (st.phase === 'play' && pid != null && pid === r.guide) {
      v.secret = r.type === 'mots' ? { target: r.target, word: r.word } : r.type === 'grille' ? { target: r.tIdx } : { cells: r.cellsOn.slice(), name: r.name };
      v.opts = r.opts.map(o => ({ id: o.id, text: o.text, used: r.sent.some(s => s.id === o.id) }));
    }
    if (st.phase === 'result' || st.over) {
      v.res = { ok: r.ok, reason: r.reason, pts: r.pts };
      if (st.phase === 'result') v.res.answer = r.type === 'mots' ? { target: r.target, word: r.word } : r.type === 'grille' ? { target: r.tIdx } : { cells: r.cellsOn.slice(), name: r.name, mism: r.mism };
    }
    if (st.over) {
      const total = st.plan.length;
      v.history = st.history.map(h => ({ t: h.t, y: h.y, ok: h.ok }));
      v.result = {
        win: !!st.win,
        title: st.win ? 'Complices comme larrons !' : 'Pas tout à fait sur la même longueur d\'onde',
        subtitle: `${st.done} manche${st.done > 1 ? 's' : ''} réussie${st.done > 1 ? 's' : ''} sur ${total}${st.win ? ' : belle complicité !' : ' — il fallait en réussir ' + Math.ceil(total * 0.6) + '.'}`,
        ranking: [],
        stats: [
          { label: 'Manches réussies', value: `${st.done}/${total}` },
          { label: 'Indices utilisés', value: st.hintsUsed },
          { label: 'Mauvaises réponses', value: st.wrongs },
          { label: 'Score', value: st.score },
        ],
      };
    }
    return v;
  },
};

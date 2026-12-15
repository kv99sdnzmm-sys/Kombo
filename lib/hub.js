'use strict';
/* Hub temps réel de KOMBO : salons, joueurs, reconnexion, synchronisation.
 * Indépendant du transport : une "conn" est { send(obj), ip } ; server.js branche les WebSocket dessus.
 * Chaque changement d'état est diffusé en ENTIER à chaque client, avec la vue PRIVÉE qui lui correspond :
 * un écran commun ne reçoit jamais la vue d'un joueur (informations secrètes), et un joueur ne reçoit que la sienne.
 * La reconnexion est donc triviale : on renvoie l'instantané courant. */
const crypto = require('crypto');
const GAMES = require('../games');
const AVATARS = require('./avatars');

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const INTRO_MS = 5000;
const LOBBY_GRACE_MS = 90_000;      // joueur hors ligne en salon d'attente : retiré après ce délai
const IDLE_ROOM_MS = 30 * 60_000;   // salon sans aucune connexion
const MAX_ROOM_AGE_MS = 8 * 3600_000;
const MAX_ROOMS = 400;
const MAX_NAME = 14;

const rid = n => crypto.randomBytes(n).toString('hex');
const isHexToken = t => typeof t === 'string' && /^[0-9a-f]{16,64}$/.test(t);

function cleanName(s) {
  s = String(s == null ? '' : s).normalize('NFKC').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, MAX_NAME).join('');
}
function cleanAction(msg) {
  const a = {}; let n = 0;
  for (const k of Object.keys(msg)) {
    if (k === 't' || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (++n > 8 || k.length > 12) return null;
    const v = msg[k];
    if (typeof v === 'string') { if (v.length > 40) return null; a[k] = v; }
    else if (typeof v === 'number' && Number.isFinite(v)) a[k] = v;
    else if (typeof v === 'boolean') a[k] = v;
    else return null;
  }
  return typeof a.a === 'string' ? a : null;
}

class Hub {
  constructor(opts = {}) {
    this.now = opts.now || Date.now;
    this.rng = opts.rng || Math.random;
    this.rooms = new Map();
    this.fails = new Map(); // ip -> {n, until}
  }

  /* ---------- utilitaires ---------- */
  gameMeta() {
    return Object.values(GAMES).map(g => ({
      id: g.id, min: g.min, max: g.max, modes: g.modes, needsTeams: g.needsTeams || 0, defaultConfig: g.defaultConfig,
    }));
  }
  newCode() {
    for (let i = 0; i < 200; i++) {
      let c = ''; for (let k = 0; k < 4; k++) c += ALPHA[Math.floor(this.rng() * ALPHA.length)];
      if (!this.rooms.has(c)) return c;
    }
    return null;
  }
  teamsActive(room) { const g = GAMES[room.gameId]; return g.needsTeams === 2 || room.config.mode === 'teams'; }
  err(conn, code, msg) { conn.send({ t: 'err', code, msg }); }
  failIp(conn) {
    const ip = conn.ip || '?', now = this.now();
    const f = this.fails.get(ip) || { n: 0, until: 0, t0: now };
    if (now - f.t0 > 60_000) { f.n = 0; f.t0 = now; }
    f.n++; if (f.n >= 12) f.until = now + 60_000;
    this.fails.set(ip, f);
  }
  blocked(conn) { const f = this.fails.get(conn.ip || '?'); return !!f && f.until > this.now(); }

  buildConfig(game, cfg) {
    cfg = cfg && typeof cfg === 'object' ? cfg : {};
    const mode = game.modes.includes(cfg.mode) ? cfg.mode : game.modes[0];
    const max = Math.min(game.max, Math.max(game.min, Number.isInteger(cfg.max) ? cfg.max : game.max));
    return Object.assign({}, game.defaultConfig, game.sanitizeConfig(cfg), { mode, max });
  }

  /* ---------- diffusion ---------- */
  roomInfo(room) {
    const g = GAMES[room.gameId];
    return {
      code: room.code, gameId: room.gameId, config: room.config, phase: room.phase, introEndsAt: room.introEndsAt || 0,
      teams: this.teamsActive(room), min: g.min, max: Math.min(g.max, room.config.max),
      players: room.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, team: p.team, ready: p.ready, connected: p.connected, host: p.host })),
    };
  }
  snapshot(room, conn, info) {
    const b = conn.binding, now = this.now();
    let view = null;
    if (room.state && (room.phase === 'playing' || room.phase === 'results')) {
      view = GAMES[room.gameId].view(room.state, b.role === 'player' ? b.playerId : null, now);
    }
    const p = b.role === 'player' ? room.players.find(x => x.id === b.playerId) : null;
    return { t: 'state', now, room: info, view, you: { role: b.role, id: p ? p.id : null, host: b.role === 'screen' ? !!b.hostOk : !!(p && p.host) } };
  }
  broadcast(room) {
    const info = this.roomInfo(room);
    for (const c of room.screens) c.send(this.snapshot(room, c, info));
    for (const p of room.players) if (p.conn) p.conn.send(this.snapshot(room, p.conn, info));
  }
  touch(room) { room.lastActive = this.now(); }

  /* ---------- messages entrants ---------- */
  handle(conn, msg) {
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    const now = this.now();
    // anti-flood : 25 messages / seconde, par connexion
    const rl = conn.rl || (conn.rl = { tokens: 25, at: now });
    rl.tokens = Math.min(25, rl.tokens + (now - rl.at) * 0.025); rl.at = now;
    if (rl.tokens < 1) return;
    rl.tokens -= 1;

    switch (msg.t) {
      case 'ping': return conn.send({ t: 'pong', now });
      case 'create': return this.onCreate(conn, msg);
      case 'screen': return this.onScreen(conn, msg);
      case 'join': return this.onJoin(conn, msg);
    }
    const b = conn.binding; if (!b) return;
    const room = this.rooms.get(b.code); if (!room) return;
    this.touch(room);
    const isHost = b.role === 'screen' ? !!b.hostOk : !!(room.players.find(p => p.id === b.playerId) || {}).host;
    const me = b.role === 'player' ? room.players.find(p => p.id === b.playerId) : null;

    switch (msg.t) {
      case 'ready': if (me && room.phase === 'lobby') { me.ready = !!msg.ready; this.broadcast(room); } return;
      case 'team': {
        if (!me || room.phase !== 'lobby' || !this.teamsActive(room)) return;
        if (msg.team === 0 || msg.team === 1) { me.team = msg.team; this.broadcast(room); }
        return;
      }
      case 'start': return isHost ? this.start(room, conn, !!msg.force) : this.err(conn, 'FORBIDDEN', 'Seul l’hôte peut lancer la partie.');
      case 'skipintro': if (isHost && room.phase === 'intro') { room.introEndsAt = now; this.tick(); } return;
      case 'act': return this.onAct(room, me, msg, conn);
      case 'again': return isHost ? this.again(room, conn) : this.err(conn, 'FORBIDDEN', 'Seul l’hôte peut relancer.');
      case 'setgame': return isHost ? this.setGame(room, msg, conn) : this.err(conn, 'FORBIDDEN', 'Seul l’hôte peut changer de jeu.');
      case 'kick': {
        if (!isHost || room.phase !== 'lobby') return;
        const i = room.players.findIndex(p => p.id === msg.id && !p.host);
        if (i >= 0) { const [p] = room.players.splice(i, 1); if (p.conn) { p.conn.send({ t: 'kicked' }); p.conn.binding = null; } this.broadcast(room); }
        return;
      }
      case 'leave': return this.leave(conn);
    }
  }

  onCreate(conn, msg) {
    if (this.blocked(conn)) return this.err(conn, 'RATE', 'Trop de tentatives, patientez une minute.');
    const game = GAMES[msg.gameId];
    if (!game) return this.err(conn, 'NOGAME', 'Ce jeu n’est pas encore disponible.');
    if (this.rooms.size >= MAX_ROOMS) return this.err(conn, 'BUSY', 'Le serveur est complet, réessayez dans un instant.');
    this.detach(conn);
    const code = this.newCode(); if (!code) return this.err(conn, 'BUSY', 'Impossible de créer un salon.');
    const room = {
      code, hostToken: rid(16), gameId: game.id, config: this.buildConfig(game, msg.config), phase: 'lobby',
      players: [], screens: new Set(), state: null, introEndsAt: 0, createdAt: this.now(), lastActive: this.now(), seq: 0,
    };
    this.rooms.set(code, room);
    conn.binding = { code, role: 'screen', hostOk: true }; room.screens.add(conn);
    conn.send({ t: 'created', code, hostToken: room.hostToken });
    this.broadcast(room);
  }

  onScreen(conn, msg) {
    if (this.blocked(conn)) return this.err(conn, 'RATE', 'Trop de tentatives, patientez une minute.');
    const room = this.rooms.get(String(msg.code || '').toUpperCase());
    if (!room) { this.failIp(conn); return this.err(conn, 'NOROOM', 'Salon introuvable ou expiré.'); }
    this.detach(conn);
    const hostOk = isHexToken(msg.hostToken) && msg.hostToken === room.hostToken;
    conn.binding = { code: room.code, role: 'screen', hostOk }; room.screens.add(conn);
    this.touch(room); this.broadcast(room);
  }

  onJoin(conn, msg) {
    if (this.blocked(conn)) return this.err(conn, 'RATE', 'Trop de tentatives, patientez une minute.');
    const room = this.rooms.get(String(msg.code || '').toUpperCase().trim());
    if (!room) { this.failIp(conn); return this.err(conn, 'NOROOM', 'Code inconnu : vérifiez les 4 lettres.'); }
    this.detach(conn);
    // reconnexion par jeton
    let p = isHexToken(msg.token) ? room.players.find(x => x.token === msg.token) : null;
    if (p) {
      if (p.conn && p.conn !== conn) { p.conn.binding = null; p.conn.send({ t: 'replaced' }); }
      p.conn = conn; p.connected = true;
      conn.binding = { code: room.code, role: 'player', playerId: p.id };
      if (room.state) GAMES[room.gameId].presence && GAMES[room.gameId].presence(room.state, p.id, true, this.now());
      conn.send({ t: 'joined', code: room.code, id: p.id, token: p.token, host: p.host });
      this.touch(room); return this.broadcast(room);
    }
    if (room.phase !== 'lobby') return this.err(conn, 'STARTED', 'La partie est déjà en cours.');
    const game = GAMES[room.gameId], cap = Math.min(game.max, room.config.max);
    if (room.players.length >= cap) return this.err(conn, 'FULL', 'Le salon est complet.');
    let name = cleanName(msg.name) || ('Joueur ' + (room.players.length + 1));
    const base = name; let k = 2;
    while (room.players.some(x => x.name.toLowerCase() === name.toLowerCase())) name = Array.from(base).slice(0, MAX_NAME - 2).join('') + ' ' + k++;
    const av = AVATARS.includes(msg.avatar) ? msg.avatar : AVATARS[room.players.length % AVATARS.length];
    const host = isHexToken(msg.hostToken) && msg.hostToken === room.hostToken && !room.players.some(x => x.host);
    p = { id: 'p' + rid(3), token: rid(16), name, avatar: av, team: null, ready: false, conn, connected: true, host, lastSeen: this.now() };
    if (this.teamsActive(room)) p.team = this.smallestTeam(room);
    room.players.push(p);
    conn.binding = { code: room.code, role: 'player', playerId: p.id };
    conn.send({ t: 'joined', code: room.code, id: p.id, token: p.token, host: p.host });
    this.touch(room); this.broadcast(room);
  }

  smallestTeam(room) {
    const c = [0, 0]; for (const p of room.players) if (p.team === 0 || p.team === 1) c[p.team]++;
    return c[1] < c[0] ? 1 : 0;
  }
  rebalanceTeams(room) {
    if (!this.teamsActive(room)) { for (const p of room.players) p.team = null; return; }
    room.players.forEach((p, i) => { if (p.team !== 0 && p.team !== 1) p.team = i % 2; });
  }

  /* ---------- cycle de partie ---------- */
  start(room, conn, force) {
    if (room.phase !== 'lobby') return;
    const game = GAMES[room.gameId];
    room.players = room.players.filter(p => p.connected);    // les absents ne jouent pas
    const n = room.players.length;
    if (n < game.min) return this.err(conn, 'MIN', `Il faut au moins ${game.min} joueurs.`);
    if (this.teamsActive(room)) {
      const c = [0, 0]; for (const p of room.players) c[p.team === 1 ? 1 : 0]++;
      if (!c[0] || !c[1]) return this.err(conn, 'TEAMS', 'Chaque équipe doit avoir au moins un joueur.');
    }
    if (!force && room.players.some(p => !p.ready)) return this.err(conn, 'NOTREADY', 'Tous les joueurs ne sont pas prêts.');
    room.phase = 'intro'; room.introEndsAt = this.now() + INTRO_MS; room.state = null;
    this.broadcast(room);
  }
  launch(room) {
    const game = GAMES[room.gameId], now = this.now();
    const list = room.players.map(p => ({ id: p.id, name: p.name, team: p.team }));
    // Mémoire « déjà joué » : conservée d'une partie à l'autre dans le salon, pour que Rejouer change le contenu.
    const cfg = Object.assign({}, room.config); cfg._seen = room.seen && room.seenGame === game.id ? room.seen : {}; room.seen = cfg._seen; room.seenGame = game.id;
    room.state = game.create(list, cfg, now, this.rng);
    const mem = room.state && (room.state.seen || (room.state.cfg && room.state.cfg._seen));
    if (mem && typeof mem === 'object') { room.seen = mem; room.seenGame = game.id; }
    for (const p of room.players) if (!p.connected && game.presence) game.presence(room.state, p.id, false, now);
    room.phase = 'playing';
    this.afterGameStep(room);
  }
  afterGameStep(room) {
    const game = GAMES[room.gameId];
    if (room.phase === 'playing' && game.isOver(room.state)) room.phase = 'results';
  }
  again(room, conn) {
    if (room.phase !== 'results') return;
    for (const p of room.players) p.ready = true;
    room.state = null; room.phase = 'lobby'; this.start(room, conn, true);
    if (room.phase === 'lobby') this.broadcast(room);
  }
  setGame(room, msg, conn) {
    if (room.phase !== 'results' && room.phase !== 'lobby') return;
    const game = GAMES[msg.gameId];
    if (!game) return this.err(conn, 'NOGAME', 'Ce jeu n’est pas encore disponible.');
    const n = room.players.filter(p => p.connected).length;
    if (n > game.max) return this.err(conn, 'MAX', `Ce jeu accepte ${game.max} joueurs maximum.`);
    room.seen = null; room.seenGame = null; room.gameId = game.id; room.config = this.buildConfig(game, msg.config); room.config.max = Math.min(game.max, Math.max(room.config.max, n));
    room.state = null; room.phase = 'lobby'; room.introEndsAt = 0;
    room.players = room.players.filter(p => p.connected || p.host);
    for (const p of room.players) { p.ready = false; p.team = null; }
    this.rebalanceTeams(room);
    this.broadcast(room);
  }
  onAct(room, me, msg, conn) {
    if (!me || room.phase !== 'playing' || !room.state) return;
    const action = cleanAction(msg); if (!action) return;
    const game = GAMES[room.gameId];
    let res; try { res = game.act(room.state, me.id, action, this.now()); } catch (e) { console.error('act', e); return this.err(conn, 'ERR', 'Action impossible.'); }
    if (res && res.error) conn.send({ t: 'err', code: 'ACT', msg: res.error, soft: true });
    this.afterGameStep(room);
    this.broadcast(room);
  }

  /* ---------- connexions ---------- */
  detach(conn) {
    const b = conn.binding; if (!b) return;
    const room = this.rooms.get(b.code); conn.binding = null; if (!room) return;
    if (b.role === 'screen') room.screens.delete(conn);
    else {
      const p = room.players.find(x => x.id === b.playerId);
      if (p && p.conn === conn) this.markOffline(room, p);
    }
  }
  markOffline(room, p) {
    p.conn = null; p.connected = false; p.lastSeen = this.now();
    const g = GAMES[room.gameId];
    if (room.state && g.presence) g.presence(room.state, p.id, false, this.now());
    this.broadcast(room);
  }
  disconnect(conn) { this.detach(conn); }
  leave(conn) {
    const b = conn.binding; if (!b) return;
    const room = this.rooms.get(b.code);
    if (room && b.role === 'player' && room.phase === 'lobby') {
      room.players = room.players.filter(p => p.id !== b.playerId); conn.binding = null; this.broadcast(room);
    } else this.detach(conn);
  }

  /* ---------- horloge ---------- */
  tick() {
    const now = this.now();
    for (const room of this.rooms.values()) {
      const game = GAMES[room.gameId];
      if (room.phase === 'intro' && now >= room.introEndsAt) { this.launch(room); this.broadcast(room); }
      else if (room.phase === 'playing' && room.state) {
        let changed = false;
        try { changed = game.tick(room.state, now); } catch (e) { console.error('tick', e); }
        const was = room.phase; this.afterGameStep(room);
        if (changed || was !== room.phase) this.broadcast(room);
      }
      if (room.phase === 'lobby') {
        const n = room.players.length;
        room.players = room.players.filter(p => p.connected || now - p.lastSeen < LOBBY_GRACE_MS || p.host);
        if (room.players.length !== n) this.broadcast(room);
      }
    }
  }
  sweep() {
    const now = this.now();
    for (const [code, room] of this.rooms) {
      const live = room.screens.size + room.players.filter(p => p.connected).length;
      if ((!live && now - room.lastActive > IDLE_ROOM_MS) || now - room.createdAt > MAX_ROOM_AGE_MS) this.rooms.delete(code);
    }
    for (const [ip, f] of this.fails) if (f.until < now && now - f.t0 > 120_000) this.fails.delete(ip);
  }
}

module.exports = { Hub, AVATARS, INTRO_MS, cleanName };

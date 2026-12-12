/* KOMBO — application : routeur, connexion temps réel, accueil, salons, parties, résultats. */
(function () {
  'use strict';
  const K = window.KOMBO, { esc, rnd, clamp, ease } = K.util;
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  const INTRO_MS = 5000;
  const S = { meta: null, session: null, ws: null, online: false, pending: null, room: null, view: null, prevView: null, you: null, offset: 0, seen: new Set(),
    setup: null, backoff: 500, lastRx: 0, stopFx: null, introOn: false, introLocalSkip: false, picker: false, resKey: null, installEvt: null, hostJoin: false };

  /* ---------------- stockage ---------------- */
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  };
  S.session = ls.get('kombo.session');
  const saveSession = s => { S.session = s; ls.set('kombo.session', s); };
  const profile = () => ls.get('kombo.profile') || {};
  const setHtml = (el, html) => { if (el._h === html) return false; el.innerHTML = html; el._h = html; return true; };
  const now = () => Date.now() + S.offset;
  const setMode = m => { if (app.dataset.mode !== m) { app.dataset.mode = m; app._h = null; app.innerHTML = ''; } };

  /* ---------------- toasts, réseau ---------------- */
  function toast(msg, bad) {
    const t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove('on'), 2800);
  }
  const net = on => $('#net').classList.toggle('on', on);

  /* ---------------- WebSocket ---------------- */
  const wantOnline = () => !!(S.session || S.pending);
  function connect() {
    if (S.ws && S.ws.readyState <= 1) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); S.ws = ws;
    ws.onopen = () => { S.online = true; S.backoff = 500; S.lastRx = Date.now(); net(false); resume(); };
    ws.onmessage = e => { S.lastRx = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg(m); };
    ws.onclose = () => { if (S.ws === ws) { S.ws = null; S.online = false; } if (wantOnline()) { net(true); setTimeout(connect, S.backoff); S.backoff = Math.min(S.backoff * 1.7, 5000); } };
    ws.onerror = () => { };
  }
  function send(o) { if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(o)); }
  function resume() {
    if (S.pending) return send(S.pending);
    const s = S.session; if (!s) return;
    if (s.role === 'screen') send({ t: 'screen', code: s.code, hostToken: s.hostToken });
    else send({ t: 'join', code: s.code, token: s.token });
  }
  setInterval(() => {
    if (!wantOnline()) return;
    if (S.ws && S.ws.readyState === 1) { send({ t: 'ping' }); if (Date.now() - S.lastRx > 30000) S.ws.close(); } else connect();
  }, 8000);
  ['visibilitychange', 'online', 'focus'].forEach(ev => addEventListener(ev, () => { if (wantOnline() && !document.hidden) { if (!S.ws || S.ws.readyState > 1) connect(); else send({ t: 'ping' }); } }));

  function onMsg(m) {
    switch (m.t) {
      case 'state':
        S.offset = m.now - Date.now(); S.prevView = S.view; S.room = m.room; S.view = m.view; S.you = m.you;
        if (m.room.phase !== 'results') { S.picker = false; }
        return onState();
      case 'created': saveSession({ role: 'screen', code: m.code, hostToken: m.hostToken }); S.pending = null; S.room = null; go('#/room'); return;
      case 'joined': {
        const p = profile();
        saveSession({ role: 'player', code: m.code, token: m.token, name: p.name, avatar: p.avatar }); S.pending = null; S.hostJoin = false;
        if (!/^#\/play/.test(location.hash)) go('#/play'); return;
      }
      case 'err':
        if (m.soft) { toast(m.msg, true); K.buzz(60); return; }
        if (['NOROOM', 'STARTED', 'FULL'].includes(m.code) || (m.code === 'RATE')) {
          S.pending = null; if (S.session && m.code !== 'RATE') saveSession(null);
          toast(m.msg, true); if (/^#\/(room|play)/.test(location.hash)) go('#/'); else route(); return;
        }
        if (m.code === 'NOGAME') S.pending = null;
        toast(m.msg, true); route(); return;
      case 'kicked': saveSession(null); S.room = null; toast('Vous avez été retiré du salon.', true); go('#/'); return;
      case 'replaced': saveSession(null); S.room = null; toast('Session ouverte sur un autre appareil.', true); go('#/'); return;
    }
  }

  /* ---------------- navigation ---------------- */
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  addEventListener('hashchange', route);
  function cleanupFx() { if (S.stopFx) { S.stopFx(); S.stopFx = null; } clearInterval(S.rouletteT); }

  function route() {
    const h = location.hash || '#/'; const parts = h.replace(/^#\//, '').split('/');
    cleanupFx(); closeResultsFx(); app._h = null;
    if (parts[0] !== 'room' && parts[0] !== 'play') { app.dataset.mode = 'page'; closeIntro(); }
    window.scrollTo(0, 0);
    switch (parts[0]) {
      case 'u': return pageUniverse(parts[1]);
      case 'g': return pageGame(parts[1]);
      case 'join': return pageJoin(parts[1]);
      case 'tv': { const code = (parts[1] || '').toUpperCase(); if (/^[A-Z]{4}$/.test(code)) { saveSession({ role: 'screen', code }); S.room = null; connect(); go('#/room'); } else go('#/'); return; }
      case 'room': case 'play':
        if (!S.session) return go('#/');
        connect(); S.room ? renderRoom() : (app.dataset.mode = 'wait', app.innerHTML = waitHtml('Connexion au salon…')); return;
      default: return pageHome();
    }
  }
  const waitHtml = t => `<div class="waitgame"><div><img src="icons/icon-512.png" alt="KOMBO"><p class="muted" style="margin-top:16px">${esc(t)}</p></div></div>`;

  /* ---------------- composants ---------------- */
  const BRAND = `<div class="brand"><img src="icons/icon-192.png" alt="KOMBO"><span>KOMBO</span></div>`;
  const topbar = (back, extra = '') => `<div class="top">${back ? `<button class="back" data-go="${back}">‹ Retour</button>` : BRAND}${extra || (back ? BRAND : '')}</div>`;
  const hue = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const avatarHtml = (p, size) => { const px = size || 40; return `<span class="av" style="--h:${hue(p ? p.id : '?')};width:${px}px;height:${px}px;font-size:${px * .5}px"><span>${p ? p.avatar : '?'}</span></span>`; };
  function wordLetters(text, d0, step) {
    let i = 0; return String(text).split(' ').map(w => `<span class="w">${[...w].map(ch => `<span style="animation-delay:${(d0 + (i++) * step).toFixed(2)}s">${esc(ch)}</span>`).join('')}</span>`).join(' ');
  }
  const gameName = id => (K.gameById(id) || {}).name || id;
  const teamName = (gid, t) => gid === 'pont' ? K.TEAM_NAMES[t] || 'Rive' : 'Équipe ' + (t + 1);
  const teamColor = t => t === 1 ? 'var(--pink)' : 'var(--blue)';

  function gameCard(g, i) {
    const soon = g.status !== 'ready';
    return `<button class="gcard${soon ? ' soon' : ''}" style="--i:${i}" data-go="#/g/${g.id}"><div class="gart">${g.art()}</div><div class="gb"><b>${esc(g.name)}</b><span class="t">${esc(g.tag)}</span>
      <div class="tags"><span class="tag ${soon ? 'soon' : 'ok'}">${soon ? 'Bientôt' : '● Jouable'}</span>${g.adapted ? '<span class="tag adapt">Aussi adapté</span>' : ''}<span class="tag">👥 ${g.players}</span></div></div></button>`;
  }

  /* ---------------- ouverture ---------------- */
  function playSplash(done) {
    const ov = document.createElement('div'); ov.id = 'splash'; ov.className = 'ov';
    ov.innerHTML = `<canvas></canvas><div class="stage2"><div class="glow"></div><div class="ring"></div><div class="ring r2"></div><div class="ring r3"></div><div class="lg"><img src="icons/icon-512.png" alt="KOMBO — Le jeu qui nous rassemble."></div></div><div class="hintx">Préparez-vous</div><button class="skip">Passer ›</button>`;
    document.body.appendChild(ov);
    const dur = K.reduceMotion ? 1.2 : 4.2; let burst = false, parts = [], finished = false;
    const orbs = [['#1fa2ff', 0, 0], ['#ffb21e', 1, 0], ['#ff3fa4', 0, 1], ['#3ddc4a', 1, 1]];
    const stop = K.reduceMotion ? () => { } : K.runLoop(ov.querySelector('canvas'), (c, w, h, t, dt) => {
      c.clearRect(0, 0, w, h); const cx = w / 2, cy = h / 2;
      if (t < .85) {
        const k = ease(t / .85);
        orbs.forEach(([col, ox, oy], i) => {
          const sx = ox ? w + 30 : -30, sy = oy ? h + 30 : -30, ang = (1 - k) * 2.2 * (i % 2 ? 1 : -1);
          const x = sx + (cx - sx) * k + Math.sin(ang * 3) * 40 * (1 - k), y = sy + (cy - sy) * k + Math.cos(ang * 3) * 40 * (1 - k);
          c.shadowColor = col; c.shadowBlur = 30; c.fillStyle = col; c.beginPath(); c.arc(x, y, 12 + 6 * k, 0, 7); c.fill();
        }); c.shadowBlur = 0;
      }
      if (!burst && t >= .85) { burst = true; K.tone([523, 659, 784, 1047], .14, 'triangle'); for (let i = 0; i < 150; i++) { const a = rnd(0, 6.283), s = rnd(160, 620); parts.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, r: rnd(3, 8), col: K.COLORS[i % 5], rot: rnd(0, 6), vr: rnd(-9, 9), life: rnd(1.6, 3), age: 0, sq: Math.random() < .5 }); } }
      parts.forEach(p => { p.age += dt; p.vy += 520 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; c.globalAlpha = clamp(1 - p.age / p.life); c.fillStyle = p.col; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); if (p.sq) c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { c.beginPath(); c.arc(0, 0, p.r / 1.5, 0, 7); c.fill(); } c.restore(); });
      c.globalAlpha = 1; parts = parts.filter(p => p.age < p.life);
    });
    const end = () => { if (finished) return; finished = true; clearTimeout(timer); ov.classList.add('out'); setTimeout(() => { stop(); ov.remove(); done && done(); }, 560); };
    const timer = setTimeout(end, dur * 1000); ov.querySelector('.skip').onclick = e => { e.stopPropagation(); end(); }; ov.onclick = end;
    return end;
  }

  /* ---------------- accueil ---------------- */
  function pageHome() {
    const s = S.session;
    const resume = s ? `<div class="resume"><span>${s.role === 'screen' ? '📺 Salon' : '📱 Partie'} <b>${esc(s.code)}</b> en cours</span><button class="btn sm" data-go="${s.role === 'screen' ? '#/room' : '#/play'}">Reprendre</button><button class="btn alt sm" data-do="forget">Quitter</button></div>` : '';
    const inst = S.installEvt ? `<button class="pill" data-do="install">⬇ Installer l’app</button>` : '';
    app.innerHTML = `<div class="page">${topbar(null, inst)}
      <div class="hero"><img class="logo" src="icons/icon-512.png" alt="KOMBO — Le jeu qui nous rassemble.">
        <h1>Le jeu qui nous <em>rassemble.</em></h1><p>Chaque téléphone est une manette. Un écran partagé. Des moments qu’on n’oublie pas.</p>
        <form class="joinbar" data-form="joincode"><input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" aria-label="Code du salon"><button class="btn" type="submit">Rejoindre</button></form>
        ${resume}</div>
      <div class="sect">Choisissez votre univers</div>
      <div class="ugrid">${K.UNIVERSES.map((u, i) => {
        const n = K.gamesFor(u.id).length, ready = K.gamesFor(u.id).filter(g => g.status === 'ready').length;
        return `<button class="ucard" style="--i:${i};--c1:${u.c[0]}" data-go="#/u/${u.id}" data-wipe="${u.c[0]}"><div class="artw">${u.art()}</div><span class="cnt">${u.random ? '🎲 Surprise' : `${n} jeux · ${ready} jouable${ready > 1 ? 's' : ''}`}</span><div class="meta"><b>${esc(u.name)}</b><span>${esc(u.tag)}</span></div></button>`;
      }).join('')}</div>
      <p class="footnote">Astuce : ouvrez KOMBO sur la TV ou l’ordinateur pour l’écran commun, et sur chaque téléphone pour jouer.</p></div>`;
  }

  /* ---------------- univers ---------------- */
  function pageUniverse(id) {
    const u = K.universeById(id); if (!u) return go('#/');
    const games = K.gamesFor(id), ready = games.filter(g => g.status === 'ready'), soon = games.filter(g => g.status !== 'ready');
    const letters = wordLetters(u.name, .35, .05);
    app.innerHTML = `<div class="page">${topbar('#/')}
      <div class="uhero" style="--c1:${u.c[0]}"><div class="artw">${u.art()}</div><canvas></canvas><div class="txt"><h1>${letters}</h1><p>${esc(u.pitch)}</p></div></div>
      ${u.random ? `<div class="roulette"><div class="slot" id="slot"></div><button class="btn big gold" data-do="roulette">🎲 Surprenez-nous</button></div>` : ''}
      ${ready.length ? `<div class="sect">${u.random ? 'Tous les jeux jouables' : 'Jouable maintenant'}</div><div class="ggrid">${ready.map((g, i) => gameCard(g, i)).join('')}</div>` : ''}
      ${soon.length ? `<div class="sect">Bientôt disponible</div><div class="ggrid">${soon.map((g, i) => gameCard(g, i + ready.length)).join('')}</div>` : ''}</div>`;
    const cv = $('.uhero canvas'); if (cv) S.stopFx = K.universeFx(cv, u.fx, u.id === 'aleatoire' ? 'fall' : 'rise');
    const slot = $('#slot'); if (slot) { const r = K.GAMES.filter(g => g.status === 'ready'); slot.innerHTML = r[0].art(); }
  }
  function roulette() {
    const slot = $('#slot'); if (!slot) return; const r = K.GAMES.filter(g => g.status === 'ready'); let i = 0, n = 0; const total = 22 + Math.floor(Math.random() * r.length);
    slot.classList.add('spin'); clearInterval(S.rouletteT);
    S.rouletteT = setInterval(() => {
      i = (i + 1) % r.length; slot.innerHTML = r[i].art(); K.tone(300 + i * 90, .05, 'square', .04); n++;
      if (n >= total) { clearInterval(S.rouletteT); slot.classList.remove('spin'); K.tone([523, 659, 784], .12, 'triangle'); setTimeout(() => go('#/g/' + r[i].id), 800); }
    }, 90 + 0);
  }

  /* ---------------- détail d'un jeu + configuration ---------------- */
  function pageGame(id) {
    const g = K.gameById(id); if (!g) return go('#/');
    const home = K.universeById(g.home);
    const meta = S.meta && S.meta.games.find(x => x.id === id);
    if (g.status === 'ready' && (!S.setup || S.setup.gameId !== id)) {
      const opts = {}; (g.options || []).forEach(o => { opts[o.key] = o.def; });
      const modes = meta ? meta.modes : ['coop']; S.setup = { gameId: id, max: Math.min(g.max, Math.max(g.min, 6)), mode: modes[0], opts };
    }
    app.innerHTML = `<div class="page">${topbar('#/u/' + (home ? home.id : ''))}
      <div class="ghero" style="--c1:${g.c[0]}"><div class="gbig">${g.art()}</div>
      <div class="ginfo"><span class="pill">${esc(home ? home.name : '')}</span><h1 style="margin-top:12px">${esc(g.name)}</h1><p class="pr">${esc(g.principle)}</p>
        <div class="facts"><span class="pill">👥 ${g.players} joueurs</span><span class="pill">⏱ ${esc(g.duration)}</span>${g.modes.map(m => `<span class="pill">${esc(m)}</span>`).join('')}</div>
        ${g.rules.length ? `<ol class="rules">${g.rules.map((r, i) => `<li style="--i:${i}">${esc(r)}</li>`).join('')}</ol>` : ''}
        <div id="setup" class="setup"></div></div></div></div>`;
    renderSetup();
  }
  function renderSetup() {
    const el = $('#setup'); if (!el) return; const id = location.hash.split('/')[2]; const g = K.gameById(id); if (!g) return;
    if (g.status !== 'ready') { el.innerHTML = `<div class="soonbox">🚧 <b>Bientôt disponible.</b> Ce jeu fait partie de la bibliothèque KOMBO et arrive dans une prochaine mise à jour.</div><button class="btn alt" data-go="#/u/${g.home}">Voir les jeux disponibles</button>`; return; }
    const st = S.setup, meta = S.meta && S.meta.games.find(x => x.id === id);
    const modes = meta ? meta.modes : ['coop'];
    const chips = (list, cur, key) => list.map(c => `<button class="chip${String(c.v) === String(cur) ? ' on' : ''}" data-do="opt" data-k="${key}" data-v="${esc(c.v)}">${esc(c.l)}</button>`).join('');
    el.innerHTML = `<div class="panel stack" style="gap:18px">
      <div class="field"><label>Nombre de joueurs attendus</label><div class="slider"><input type="range" id="maxp" min="${g.min}" max="${g.max}" value="${st.max}" aria-label="Nombre de joueurs"><output id="maxo">${st.max}</output></div></div>
      ${modes.length > 1 ? `<div class="field"><label>Mode de jeu</label><div class="chips">${chips(modes.map(m => ({ v: m, l: K.MODE_LABELS[m] })), st.mode, 'mode')}</div></div>` : `<div class="field"><label>Mode de jeu</label><div class="chips"><span class="chip on">${esc(g.modes.join(' · '))}</span></div></div>`}
      ${(g.options || []).map(o => `<div class="field"><label>${esc(o.label)}</label><div class="chips">${chips(o.choices, st.opts[o.key], 'o:' + o.key)}</div></div>`).join('')}
      <button class="btn big gold" data-do="create" ${S.pending ? 'disabled' : ''}>${S.pending ? 'Création du salon…' : '🎮 Créer le salon'}</button></div>`;
    const r = $('#maxp'); r.oninput = () => { st.max = +r.value; $('#maxo').textContent = r.value; };
  }

  /* ---------------- connexion d'un joueur ---------------- */
  function pageJoin(codeParam) {
    const p = profile(); const code = (codeParam || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const avs = (S.meta && S.meta.avatars) || ['🦊', '🐼', '🦁', '🐯', '🐸', '🐵', '🦄', '🐙'];
    const sel = p.avatar && avs.includes(p.avatar) ? p.avatar : avs[Math.floor(Math.random() * avs.length)];
    S.joinAvatar = sel;
    app.innerHTML = `<div class="page joinpage"><div class="top"><button class="back" data-go="#/">‹ Accueil</button>${BRAND}</div>
      <img class="logo" src="icons/icon-512.png" alt="KOMBO"><h1 class="h2 center" style="margin:6px 0 16px">${S.hostJoin ? 'Jouer depuis cet appareil' : 'Rejoindre une partie'}</h1>
      <form class="stack" style="gap:18px" data-form="join">
        <div class="field"><label>Code du salon</label><input class="input code" name="code" maxlength="4" value="${esc(code)}" autocomplete="off" autocapitalize="characters" spellcheck="false" ${S.hostJoin ? 'readonly' : ''} placeholder="ABCD"></div>
        <div class="field"><label>Votre pseudo</label><input class="input" name="name" maxlength="14" value="${esc(p.name || '')}" autocomplete="nickname" placeholder="Ex : Léa"></div>
        <div class="field"><label>Votre avatar</label><div class="avgrid" id="avgrid">${avs.map(a => `<button type="button" class="${a === sel ? 'on' : ''}" data-do="avatar" data-a="${a}" aria-label="Avatar ${a}">${a}</button>`).join('')}</div></div>
        <button class="btn big" type="submit">Rejoindre</button></form></div>`;
    if (!code) $('input[name=code]').focus();
  }

  /* ---------------- actions de l'interface ---------------- */
  function createRoom() {
    const st = S.setup, g = K.gameById(st.gameId); if (!g || S.pending) return;
    S.pending = { t: 'create', gameId: g.id, config: Object.assign({ mode: st.mode, max: st.max }, st.opts) };
    connect(); if (S.ws && S.ws.readyState === 1) send(S.pending); renderSetup();
    setTimeout(() => { if (S.pending && S.pending.t === 'create') { S.pending = null; renderSetup(); toast('Connexion impossible. Réessayez.', true); } }, 8000);
  }
  function submitJoin(f) {
    const code = f.code.value.toUpperCase().trim(), name = f.name.value.trim();
    if (!/^[A-Z]{4}$/.test(code)) return toast('Le code comporte 4 lettres.', true);
    if (!name) return toast('Choisissez un pseudo.', true);
    ls.set('kombo.profile', { name, avatar: S.joinAvatar });
    const msg = { t: 'join', code, name, avatar: S.joinAvatar };
    if (S.hostJoin && S.session && S.session.hostToken) msg.hostToken = S.session.hostToken;
    // un joueur déjà présent dans ce salon se reconnecte avec son jeton
    if (S.session && S.session.role === 'player' && S.session.code === code) msg.token = S.session.token;
    S.pending = msg; connect(); if (S.ws && S.ws.readyState === 1) send(msg);
    setTimeout(() => { if (S.pending && S.pending.t === 'join') { S.pending = null; toast('Connexion impossible. Réessayez.', true); } }, 8000);
  }
  function forget() { send({ t: 'leave' }); saveSession(null); S.room = null; S.view = null; S.pending = null; if (S.ws) { const w = S.ws; S.ws = null; w.close(); } go('#/'); }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-do],[data-act]'); if (!t) return;
    if (t.dataset.act) { const m = { t: 'act', a: t.dataset.act }; for (const k in t.dataset) if (k !== 'act' && k !== 'go' && k !== 'do') m[k] = t.dataset[k]; send(m); return; }
    if (t.dataset.go !== undefined) {
      const h = t.dataset.go; if (!h) return;
      if (t.dataset.wipe) { const r = t.getBoundingClientRect(), w = document.createElement('div'); w.className = 'wipe'; const sz = Math.hypot(innerWidth, innerHeight) * 2.2;
        w.style.cssText = `left:${e.clientX || r.left + r.width / 2}px;top:${e.clientY || r.top + r.height / 2}px;width:${sz}px;height:${sz}px;background:radial-gradient(circle,${t.dataset.wipe},#1b1b92)`; document.body.appendChild(w);
        K.tone([392, 523], .08, 'triangle', .06); setTimeout(() => { go(h); w.style.transition = 'opacity .5s'; w.style.opacity = '0'; setTimeout(() => w.remove(), 520); }, 420); return; }
      return go(h);
    }
    const d = t.dataset;
    switch (d.do) {
      case 'create': return createRoom();
      case 'opt': { const st = S.setup; if (d.k === 'mode') st.mode = d.v; else { const key = d.k.slice(2), g = K.gameById(st.gameId), o = g.options.find(x => x.key === key); const c = o.choices.find(c => String(c.v) === d.v); st.opts[key] = c.v; } return renderSetup(); }
      case 'avatar': S.joinAvatar = d.a; document.querySelectorAll('#avgrid button').forEach(b => b.classList.toggle('on', b.dataset.a === d.a)); return;
      case 'forget': return forget();
      case 'roulette': return roulette();
      case 'install': if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; } return;
      case 'ready': return send({ t: 'ready', ready: d.v === '1' });
      case 'team': return send({ t: 'team', team: +d.v });
      case 'start': return send({ t: 'start', force: d.force === '1' });
      case 'kick': return send({ t: 'kick', id: d.id });
      case 'skipintro': S.introLocalSkip = true; closeIntro(); if (S.you && S.you.host) send({ t: 'skipintro' }); renderRoom(); return;
      case 'again': return send({ t: 'again' });
      case 'picker': S.picker = !S.picker; return renderRoom();
      case 'setgame': return send({ t: 'setgame', gameId: d.id, config: {} });
      case 'copy': { const u = (S.joinUrl || location.origin) + '/#/join/' + (S.room ? S.room.code : ''); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Lien copié !'), () => toast(u)); return; }
      case 'hostplay': S.hostJoin = true; go('#/join/' + (S.session.code)); return;
    }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    if (f.dataset.form === 'joincode') { const c = f.code.value.toUpperCase().trim(); if (!/^[A-Z]{4}$/.test(c)) return toast('Le code comporte 4 lettres.', true); go('#/join/' + c); }
    else if (f.dataset.form === 'join') submitJoin(f);
  });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if ((location.hash || '#/') === '#/') pageHome(); });

  /* ---------------- salon ---------------- */
  function onState() { if (/^#\/(room|play)/.test(location.hash)) renderRoom(); }
  function makeCtx() {
    const r = S.room, byId = id => r.players.find(p => p.id === id);
    return { me: r.players.find(p => p.id === (S.you || {}).id) || null, players: r.players, isScreen: S.you.role === 'screen',
      name: id => esc((byId(id) || {}).name || '?'), av: (id, size) => avatarHtml(byId(id), size), esc, teamName: t => teamName(r.gameId, t), now, tone: K.tone, buzz: K.buzz };
  }
  function renderRoom() {
    const r = S.room; if (!r || !S.you) return;
    if (r.phase !== 'intro') { S.introLocalSkip = false; closeIntro(); }
    if (r.phase !== 'results') closeResultsFx();
    document.body.dataset.role = S.you.role;
    switch (r.phase) {
      case 'lobby': return S.you.role === 'screen' ? lobbyScreen(r) : lobbyPad(r);
      case 'intro': showIntro(r); return waitIntro(r);
      case 'playing': return renderGame(r);
      case 'results': return renderResults(r);
    }
  }
  function waitIntro(r) { setMode('intro'); setHtml(app, waitHtml('La partie va commencer…')); }

  function plRow(p, r, host, seenNow) {
    const fresh = !S.seen.has(p.id); if (seenNow) S.seen.add(p.id);
    return `<div class="pl${p.ready ? ' ready' : ''}${p.connected ? '' : ' off'}${fresh ? ' new' : ''}">${avatarHtml(p, 44)}<span class="nm">${esc(p.name)}${p.host ? ' 👑' : ''}</span><span class="st">${p.connected ? (p.ready ? '✅' : '⏳') : '📴'}</span>${host && !p.host ? `<button class="x" data-do="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">✕</button>` : ''}</div>`;
  }
  function playersHtml(r, host) {
    const rows = r.players;
    let h;
    if (r.teams) {
      h = `<div class="teamcols">${[0, 1].map(t => `<div class="tcol" style="--tc:${teamColor(t)}"><h3>${esc(teamName(r.gameId, t))}</h3><div class="plist">${rows.filter(p => p.team === t).map(p => plRow(p, r, host)).join('') || '<div class="pl empty">en attente…</div>'}</div></div>`).join('')}</div>`;
    } else {
      const empty = Math.max(0, Math.min(r.max, Math.max(r.min, rows.length + 1)) - rows.length);
      h = `<div class="plist">${rows.map(p => plRow(p, r, host)).join('')}${Array.from({ length: empty }, () => '<div class="pl empty">en attente…</div>').join('')}</div>`;
    }
    r.players.forEach(p => S.seen.add(p.id)); return h;
  }
  function cfgChips(r) {
    const g = K.gameById(r.gameId), c = r.config, out = [`<span class="pill">👥 ${r.players.length}/${r.max}</span>`, `<span class="pill">${esc(K.MODE_LABELS[c.mode] || c.mode)}</span>`];
    (g.options || []).forEach(o => { const ch = o.choices.find(x => String(x.v) === String(c[o.key])); if (ch) out.push(`<span class="pill">${esc(ch.l)}</span>`); });
    return out.join('');
  }
  function startBlock(r, host) {
    if (!host) return `<p class="hint">⏳ L’hôte lancera la partie quand tout le monde est prêt.</p>`;
    const conn = r.players.filter(p => p.connected), ready = conn.filter(p => p.ready).length, all = conn.length > 0 && ready === conn.length;
    let reason = '';
    if (conn.length < r.min) reason = `Il faut au moins ${r.min} joueurs.`;
    else if (r.teams) { const c = [0, 0]; conn.forEach(p => c[p.team === 1 ? 1 : 0]++); if (!c[0] || !c[1]) reason = 'Chaque équipe doit avoir au moins un joueur.'; }
    return `<div class="actions"><button class="btn big ${all ? 'good' : 'gold'}" data-do="start" data-force="${all ? 0 : 1}" ${reason ? 'disabled' : ''}>${all ? '▶ Lancer la partie' : `▶ Lancer (${ready}/${conn.length} prêts)`}</button></div>${reason ? `<p class="hint">${esc(reason)}</p>` : ''}`;
  }

  function lobbyScreen(r) {
    const host = S.you.host, g = K.gameById(r.gameId);
    if (app.dataset.mode !== 'lobby-screen' || app.dataset.code !== r.code + r.gameId) {
      app.dataset.mode = 'lobby-screen'; app.dataset.code = r.code + r.gameId;
      if (!S.joinUrl) fetch('/api/join-url').then(x => x.json()).then(j => { S.joinUrl = j.url; const u = $('#lb-url'); if (u) u.textContent = j.url.replace(/^https?:\/\//, ''); }).catch(() => { });
      app.innerHTML = `<div class="lobby"><div class="stack" style="gap:clamp(12px,2.4vmin,28px)">
        <div class="head"><img src="icons/icon-192.png" alt="KOMBO"><div><div class="gn" id="lb-name"></div><div class="hint">Le jeu qui nous rassemble.</div></div></div>
        <div class="joinbox"><div class="lbl">Rejoignez avec le code</div><div class="code4">${[...r.code].map((c, i) => `<b style="--i:${i}">${c}</b>`).join('')}</div>
          <div class="qr"><img src="/qr/${r.code}.svg" alt="QR code pour rejoindre la partie"></div><div class="joinurl" id="lb-url">${esc(location.host)}</div>
          <div class="hint">Scannez le QR code avec votre téléphone, ou ouvrez l’adresse puis saisissez le code.</div></div></div>
        <div class="stack" style="gap:clamp(12px,2.4vmin,26px)"><div class="cfgline" id="lb-cfg"></div><div id="lb-players"></div><div id="lb-act" class="stack"></div></div></div>`;
      app._h = null;
    }
    setHtml($('#lb-name'), esc(g.name)); setHtml($('#lb-cfg'), cfgChips(r));
    setHtml($('#lb-players'), playersHtml(r, host));
    const extra = `<div class="row">${host && !r.players.some(p => p.host) ? `<button class="btn alt sm" data-do="hostplay">📱 Jouer aussi depuis cet appareil</button>` : ''}<button class="btn alt sm" data-do="copy">🔗 Copier le lien</button><button class="btn alt sm" data-do="forget">Annuler le salon</button></div>`;
    setHtml($('#lb-act'), startBlock(r, host) + extra);
  }

  function lobbyPad(r) {
    const me = r.players.find(p => p.id === S.you.id); if (!me) return;
    const host = S.you.host, g = K.gameById(r.gameId);
    setMode('lobby-pad');
    const teams = r.teams ? `<div class="field"><label class="muted tiny">Votre équipe</label><div class="teamsel">${[0, 1].map(t => `<button data-do="team" data-v="${t}" class="${me.team === t ? 'on' : ''}" style="--tc:${teamColor(t)}">${esc(teamName(r.gameId, t))}</button>`).join('')}</div></div>` : '';
    const html = `<div class="padlobby"><div class="top">${BRAND}<span class="pill">${esc(r.code)}</span></div>
      <h1 class="h2 center">${esc(g.name)}</h1><div class="row" style="justify-content:center">${cfgChips(r)}</div>
      <div class="me">${avatarHtml(me, 56)}<div class="grow"><b>${esc(me.name)}</b><div class="muted tiny">${me.ready ? 'Prêt ✔' : 'Pas encore prêt'}</div></div></div>
      ${teams}<div class="sect" style="margin:6px 0 0">Joueurs connectés</div>${playersHtml(r, false)}
      ${host ? startBlock(r, true) : ''}
      <div class="readybtn"><button class="btn big ${me.ready ? 'alt' : 'good'}" style="width:100%" data-do="ready" data-v="${me.ready ? 0 : 1}">${me.ready ? 'Je ne suis plus prêt' : '✔ Je suis prêt !'}</button>
      <div class="waitcard" style="margin-top:8px"><span class="dots"><i></i><i></i><i></i></span><span class="tiny">En attente du lancement</span></div></div></div>`;
    if (!setHtml(app, html)) return;
  }

  /* ---------------- intro avant partie ---------------- */
  function showIntro(r) {
    if (S.introOn || S.introLocalSkip) return;
    const def = K.INTROS[r.gameId]; if (!def) return;
    S.introOn = true;
    const ov = document.createElement('div'); ov.id = 'intro'; ov.className = 'ov'; ov.style.background = `linear-gradient(${def.bg[0]},${def.bg[1]})`;
    const letters = wordLetters(def.title, .5, .06);
    ov.innerHTML = `<canvas></canvas><div class="itxt"><small>KOMBO présente</small><h1>${letters}</h1><p>${esc(def.line)}</p></div><div class="bar"><i></i></div><button class="skip" data-do="skipintro">Passer ›</button>`;
    document.body.appendChild(ov);
    const left = Math.max(0, r.introEndsAt - now()), elapsed = clamp((INTRO_MS - left) / 1000, 0, INTRO_MS / 1000);
    const bar = ov.querySelector('.bar i'); bar.style.width = (elapsed / (INTRO_MS / 1000) * 100) + '%'; void bar.offsetWidth; bar.style.transition = `width ${left}ms linear`; bar.style.width = '100%';
    S.introStop = K.runLoop(ov.querySelector('canvas'), def.make(), elapsed);
    K.tone(def.sound || [440, 554, 659], .15, def.wave || 'triangle', .08); K.buzz([40, 60, 40]);
    S.introEl = ov;
  }
  function closeIntro() {
    if (!S.introOn && !S.introEl) return; S.introOn = false; const ov = S.introEl, stop = S.introStop; S.introEl = null; S.introStop = null;
    if (ov) { ov.classList.add('out'); setTimeout(() => { stop && stop(); ov.remove(); }, 560); }
  }

  /* ---------------- partie ---------------- */
  function renderGame(r) {
    const mod = K.games && K.games[r.gameId], v = S.view; if (!mod || !v) return;
    const ctx = makeCtx(), isScreen = S.you.role === 'screen'; let html;
    try { html = isScreen ? mod.screen(v, ctx) : mod.pad(v, ctx); } catch (e) { console.error(e); html = '<div class="center grow"><p class="muted">Affichage indisponible…</p></div>'; }
    const key = (v.key || v.phase) + '|' + (isScreen ? 's' : 'p');
    if (app.dataset.mode !== 'game') { setMode('game'); app.innerHTML = '<div class="stage" id="stage"></div>'; }
    const stage = $('#stage'); let el = stage.firstElementChild;
    if (!el || el.dataset.key !== key || el.dataset.gid !== r.gameId) {
      stage.innerHTML = `<div class="${isScreen ? 'scr' : 'pad'} g-${r.gameId} enter" data-key="${esc(key)}" data-gid="${r.gameId}">${html}</div>`; stage.firstElementChild._h = html;
    } else if (el._h !== html) { const st = el.scrollTop; el.innerHTML = html; el._h = html; el.scrollTop = st; }
    try { mod.onView && mod.onView(S.prevView, v, ctx); } catch (e) { console.error(e); }
    tickTimers();
  }

  /* ---------------- résultats ---------------- */
  function closeResultsFx() { if (S.resStop) { S.resStop(); S.resStop = null; } const c = $('#resfx'); if (c) c.remove(); S.resKey = null; }
  function renderResults(r) {
    const v = S.view; if (!v || !v.result) return; const res = v.result, host = S.you.host, mod = K.games[r.gameId];
    const ctx = makeCtx(), byId = id => r.players.find(p => p.id === id);
    const trophy = res.win === true ? '🏆' : res.win === false ? '💥' : '🎉';
    const rk = (res.ranking || []).slice().sort((a, b) => a.rank - b.rank || b.score - a.score);
    const colors = ['#ffd21f', '#cfd8e8', '#e0914a'];
    const top = rk.slice(0, 3), order = top.length === 3 ? [1, 0, 2] : top.length === 2 ? [1, 0] : [0];
    const podium = top.length ? `<div class="podium">${order.map(idx => { const e = top[idx], p = byId(e.id); if (!p) return ''; const hh = [150, 110, 80][idx];
      return `<div class="st" style="--i:${idx}">${avatarHtml(p, idx === 0 ? 76 : 58)}<div class="nm">${esc(p.name)}</div><div class="sc">${e.score} pts</div><div class="blk" style="--c:${colors[idx]};height:${hh}px">${e.rank}</div></div>`; }).join('')}</div>` : '';
    const rest = rk.slice(3).map(e => { const p = byId(e.id); return p ? `<div class="rrow"><span class="rk">${e.rank}</span>${avatarHtml(p, 36)}<span class="nm">${esc(p.name)}</span><span class="gold">${e.score}</span></div>` : ''; }).join('');
    const teams = res.teams ? `<div class="teamcols" style="width:100%">${res.teams.map(t => `<div class="tcol center" style="--tc:${teamColor(t.team)}"><h3>${esc(teamName(r.gameId, t.team))}</h3><b style="font-size:2rem">${t.score}</b></div>`).join('')}</div>` : '';
    const stats = (res.stats || []).length ? `<div class="statgrid">${res.stats.map(s => `<div class="stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('')}</div>` : '';
    let extra = ''; try { extra = mod && mod.resultExtra ? mod.resultExtra(v, ctx) || '' : ''; } catch (e) { }
    const n = r.players.filter(p => p.connected).length;
    const picker = S.picker ? `<div class="pickgrid">${K.GAMES.filter(g => g.status === 'ready').map((g, i) => { const ok = n >= g.min && n <= g.max; return `<button class="gcard${ok ? '' : ' dis'}" data-do="setgame" data-id="${g.id}" title="${ok ? '' : `Nécessite ${g.players} joueurs`}"><div class="gart">${g.art()}</div><div class="gb"><b>${esc(g.name)}</b><span class="t">${ok ? esc(g.tag) : `👥 ${g.players} joueurs requis`}</span></div></button>`; }).join('')}</div>` : '';
    const actions = host ? `<div class="nextbox"><div class="row" style="justify-content:center"><button class="btn big good" data-do="again">↻ Rejouer</button><button class="btn big alt" data-do="picker">🎮 ${S.picker ? 'Masquer' : 'Choisir un autre jeu'}</button><button class="btn alt" data-do="forget">Quitter</button></div>${picker}</div>`
      : `<div class="nextbox"><p class="hint">⏳ L’hôte choisira la suite…</p><button class="btn alt sm" data-do="forget">Quitter</button></div>`;
    const html = `<div class="results" id="results"><div class="rwrap"><div class="trophy">${trophy}</div><h1>${esc(res.title || 'Partie terminée')}</h1><div class="sub">${esc(res.subtitle || '')}</div>${teams}${podium}<div class="rlist">${rest}</div>${stats}${extra}${actions}</div></div>`;
    setMode('results');
    const keep = $('#results'); const st = keep ? keep.scrollTop : 0;
    const changed = setHtml(app, html); if (keep && changed) { const nr = $('#results'); if (nr) nr.scrollTop = st; }
    const rkey = r.code + r.gameId + (v.key || '') + JSON.stringify(res.ranking || '').length;
    if (S.resKey !== rkey) {
      S.resKey = rkey; K.buzz(res.win === false ? [200] : [60, 40, 60, 40, 120]); K.tone(res.win === false ? [330, 262, 196] : [523, 659, 784, 1047], .14, 'triangle');
      if ((res.win === true || res.win === null) && !K.reduceMotion) { const cv = document.createElement('canvas'); cv.id = 'resfx'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:25'; document.body.appendChild(cv); S.resStop = K.confetti(cv, 1); }
    }
  }

  /* ---------------- compteurs temps réel ---------------- */
  function tickTimers() {
    const t = now();
    document.querySelectorAll('.tbar[data-end]').forEach(b => {
      const end = +b.dataset.end, dur = +b.dataset.dur || 1000, f = clamp((end - t) / dur), i = b.firstElementChild;
      if (i) i.style.transform = `scaleX(${f})`; b.classList.toggle('low', f < .25 && f > 0);
    });
    document.querySelectorAll('.secs[data-end]').forEach(s => { const v = Math.max(0, Math.ceil((+s.dataset.end - t) / 1000)); if (s.textContent !== String(v)) s.textContent = v; });
  }
  setInterval(tickTimers, 100);

  K.debug = () => S; // utilisé par les tests de bout en bout

  /* ---------------- démarrage ---------------- */
  $('#snd').onclick = () => { K.sound.set(!K.sound.on); $('#snd').textContent = K.sound.on ? '🔊' : '🔇'; if (K.sound.on) K.tone([660, 880], .12); };
  $('#snd').textContent = K.sound.on ? '🔊' : '🔇';
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));

  fetch('/api/meta').then(r => r.json()).then(m => { S.meta = m; if (/^#\/(g|join)/.test(location.hash)) route(); }).catch(() => { });
  const first = (location.hash || '#/') === '#/' && !sessionStorage.getItem('kombo-splashed');
  if (first) { try { sessionStorage.setItem('kombo-splashed', '1'); } catch (e) { } }
  if (S.session) connect();
  route();
  if (first) playSplash();
})();

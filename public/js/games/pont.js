/* LE PONT — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var COL = { rouge: '#ff4d5e', bleu: '#1fa2ff', vert: '#3ddc4a', jaune: '#ffd23f' };
  var COLN = { rouge: 'Rouge', bleu: 'Bleu', vert: 'Vert', jaune: 'Jaune' };
  var SHN = { cercle: 'Cercle', triangle: 'Triangle', carre: 'Carré', etoile: 'Étoile' };
  var TEAM_COL = ['#1fa2ff', '#ff3fa4'];
  var TEAM_NAME = ['Rive Bleue', 'Rive Rose'];
  var ATTR_LABEL = { c: 'COULEUR', s: 'FORME', n: 'NOMBRE' };

  var STAR = (function () {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? 18 : 42, a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (53 + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  })();

  function teamName(ctx, t) { return ctx && ctx.teamName ? ctx.teamName(t) : TEAM_NAME[t] || 'Rive'; }

  function shapeSvg(s, fill) {
    var f = 'fill="' + fill + '" stroke="rgba(255,255,255,.85)" stroke-width="3" stroke-linejoin="round"';
    var g = '';
    if (s === 'cercle') g = '<circle cx="50" cy="50" r="38" ' + f + '/>';
    else if (s === 'triangle') g = '<polygon points="50,12 90,84 10,84" ' + f + '/>';
    else if (s === 'carre') g = '<rect x="15" y="15" width="70" height="70" rx="9" ' + f + '/>';
    else g = '<polygon points="' + STAR + '" ' + f + '/>';
    return '<svg class="pt-shape" viewBox="0 0 100 100" aria-hidden="true">' + g + '</svg>';
  }
  function dots(n, color) {
    var h = '<span class="pt-dots" aria-hidden="true">';
    for (var i = 0; i < n; i++) h += '<i style="background:' + (color || '#fff') + '"></i>';
    return h + '</span>';
  }

  /* ---------- Pont (SVG) ---------- */
  function bridge(v) {
    var N = v.planks, X0 = 232, W = 536, sw = W / N, Y = 250;
    var L = 0, R = 0, h = '';
    var built = v.built || [];
    var last = built.length - 1;
    var cells = [];
    for (var i = 0; i < built.length; i++) {
      var t = built[i], slot = t === 0 ? L++ : N - 1 - R++;
      cells.push({ slot: slot, t: t, last: i === last });
    }
    var done = v.placed >= N;
    h += '<svg class="pt-svg" viewBox="0 0 1000 440" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Pont en construction">';
    h += '<defs>' +
      '<linearGradient id="ptSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f4a"/><stop offset=".55" stop-color="#4a1d86"/><stop offset="1" stop-color="#ff7a4a"/></linearGradient>' +
      '<radialGradient id="ptSun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset="1" stop-color="#ff7a4a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="ptB0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d6bff"/><stop offset="1" stop-color="#0c1a5c"/></linearGradient>' +
      '<linearGradient id="ptB1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3fa4"/><stop offset="1" stop-color="#4b0e4f"/></linearGradient>' +
      '<linearGradient id="ptW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1b7a"/><stop offset="1" stop-color="#0a0630"/></linearGradient>' +
      '</defs>';
    h += '<rect width="1000" height="440" fill="url(#ptSky)"/>';
    h += '<circle cx="500" cy="300" r="170" fill="url(#ptSun)"/>';
    // étoiles
    var st = [[60, 40], [150, 90], [260, 30], [340, 80], [430, 24], [560, 50], [650, 22], [730, 84], [830, 36], [920, 70], [980, 20], [110, 140], [880, 130]];
    for (var s = 0; s < st.length; s++) h += '<circle class="pt-star" style="animation-delay:' + (s * 0.37).toFixed(2) + 's" cx="' + st[s][0] + '" cy="' + st[s][1] + '" r="' + (1.2 + (s % 3) * 0.5) + '" fill="#fff"/>';
    // montagnes lointaines
    h += '<polygon points="0,260 90,190 170,240 270,170 380,250 500,200 620,250 740,180 840,245 930,195 1000,240 1000,330 0,330" fill="#2a1260" opacity=".75"/>';
    // eau
    h += '<rect x="0" y="330" width="1000" height="110" fill="url(#ptW)"/>';
    h += '<g class="pt-waves"><path class="w1" d="M-200 352 q50 -14 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0" fill="none" stroke="rgba(255,178,30,.55)" stroke-width="3"/>' +
      '<path class="w2" d="M-200 384 q50 -14 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0" fill="none" stroke="rgba(255,63,164,.45)" stroke-width="3"/>' +
      '<path class="w3" d="M-200 414 q50 -14 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0" fill="none" stroke="rgba(31,162,255,.45)" stroke-width="3"/></g>';
    // rives
    h += '<path d="M0 250 H228 L252 440 H0 Z" fill="url(#ptB0)"/><rect x="0" y="246" width="228" height="8" fill="#7fb0ff"/>';
    h += '<path d="M1000 250 H772 L748 440 H1000 Z" fill="url(#ptB1)"/><rect x="772" y="246" width="228" height="8" fill="#ff9bd2"/>';
    // piles + câbles
    h += '<rect x="214" y="150" width="10" height="100" rx="3" fill="#a9c6ff"/><rect x="776" y="150" width="10" height="100" rx="3" fill="#ffb3dc"/>';
    h += '<path d="M219 152 Q500 ' + (done ? 205 : 235) + ' 781 152" fill="none" stroke="rgba(255,210,122,.8)" stroke-width="3" stroke-dasharray="' + (done ? '0' : '8 6') + '"/>';
    // emplacements vides
    for (var i2 = 0; i2 < N; i2++) {
      var occupied = false;
      for (var c = 0; c < cells.length; c++) if (cells[c].slot === i2) occupied = true;
      if (!occupied) h += '<rect class="pt-slot" x="' + (X0 + i2 * sw + 2).toFixed(1) + '" y="' + (Y - 4) + '" width="' + (sw - 4).toFixed(1) + '" height="12" rx="3" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="5 4"/>';
    }
    // planches posées
    for (var k = 0; k < cells.length; k++) {
      var cl = cells[k], px = X0 + cl.slot * sw + 2;
      var col = TEAM_COL[cl.t];
      h += '<g class="pt-plank' + (cl.last ? ' drop' : '') + '">' +
        '<rect x="' + px.toFixed(1) + '" y="' + (Y - 4) + '" width="' + (sw - 4).toFixed(1) + '" height="14" rx="3" fill="' + col + '" stroke="rgba(255,255,255,.85)" stroke-width="1.5"/>' +
        '<rect x="' + (px + 3).toFixed(1) + '" y="' + (Y - 2) + '" width="' + (sw - 10).toFixed(1) + '" height="3" rx="1.5" fill="rgba(255,255,255,.45)"/>' +
        '<line x1="' + (px + (sw - 4) / 2).toFixed(1) + '" y1="' + (Y - 4) + '" x2="' + (px + (sw - 4) / 2).toFixed(1) + '" y2="' + (Y - 46) + '" stroke="rgba(255,210,122,.5)" stroke-width="2"/>' +
        '</g>';
      if (cl.last && !done && v.event && v.event.type === 'placed') {
        var cx = px + (sw - 4) / 2;
        h += '<g class="pt-sparks" transform="translate(' + cx.toFixed(1) + ' ' + (Y + 2) + ')">';
        for (var a = 0; a < 8; a++) {
          var ang = a * Math.PI / 4;
          h += '<line x1="' + (Math.cos(ang) * 8).toFixed(1) + '" y1="' + (Math.sin(ang) * 8).toFixed(1) + '" x2="' + (Math.cos(ang) * 22).toFixed(1) + '" y2="' + (Math.sin(ang) * 22).toFixed(1) + '" stroke="#ffd27a" stroke-width="3" stroke-linecap="round"/>';
        }
        h += '</g>';
      }
    }
    // fissures
    var cr = Math.max(0, Math.min(3, v.cracks));
    if (cr >= 1) h += '<polyline class="pt-crack" points="236,262 228,292 242,318 232,350" fill="none" stroke="#ffe3e8" stroke-width="3" stroke-linejoin="round"/>';
    if (cr >= 2) h += '<polyline class="pt-crack" points="764,262 774,296 758,322 770,352" fill="none" stroke="#ffe3e8" stroke-width="3" stroke-linejoin="round"/>';
    if (cr >= 3) h += '<polyline class="pt-crack" points="500,262 492,286 510,304 498,330" fill="none" stroke="#ffe3e8" stroke-width="3" stroke-linejoin="round"/>';
    // jonction
    if (done) {
      h += '<g class="pt-join" transform="translate(500 ' + (Y + 2) + ')"><circle class="ring" r="20" fill="none" stroke="#ffd27a" stroke-width="5"/><circle r="16" fill="rgba(255,236,170,.85)"/>';
      for (var q = 0; q < 12; q++) {
        var an = q * Math.PI / 6;
        h += '<line x1="' + (Math.cos(an) * 24).toFixed(1) + '" y1="' + (Math.sin(an) * 24).toFixed(1) + '" x2="' + (Math.cos(an) * 52).toFixed(1) + '" y2="' + (Math.sin(an) * 52).toFixed(1) + '" stroke="#ffd27a" stroke-width="4" stroke-linecap="round"/>';
      }
      h += '</g>';
    }
    return h + '</svg>';
  }

  function lives(v) {
    var h = '<div class="pt-lives" role="img" aria-label="Solidité ' + v.lives + ' sur ' + v.maxLives + '">';
    for (var i = 0; i < v.maxLives; i++) h += '<span class="pt-life ' + (i < v.lives ? 'on' : 'off') + '"></span>';
    return h + '</div>';
  }
  function timer(v) {
    if (v.over || !v.endsAt) return '';
    return '<div class="pt-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }

  function panel(v, ctx, t) {
    var guide = v.guideTeam === t;
    var members = ctx.players.filter(function (p) { return p.team === t; });
    var byPick = {};
    (v.builders.list || []).forEach(function (b) { byPick[b.id] = b.picked; });
    var h = '<section class="pt-bank t' + t + (guide ? ' guide' : ' build') + '">';
    h += '<div class="pt-bank-head"><span class="pt-bank-name">' + ctx.esc(teamName(ctx, t)) + '</span>' +
      '<span class="pt-role ' + (guide ? 'g' : 'b') + '">' + (guide ? 'GUIDE' : 'CONSTRUCTEURS') + '</span></div>';
    h += '<div class="pt-bank-sub">' + (guide ? 'Décrivent le verrou à voix haute' : 'Cherchent la bonne clé ensemble') + '</div>';
    h += '<div class="pt-members">';
    members.forEach(function (p) {
      var ok = !guide && byPick[p.id];
      h += '<span class="pt-mem' + (ok ? ' ok' : '') + (p.connected === false ? ' off' : '') + '">' + ctx.av(p.id, 46) + '<b>' + ctx.name(p.id) + '</b>' + (ok ? '<em aria-label="a choisi">✓</em>' : '') + '</span>';
    });
    h += '</div>';
    if (!guide) h += '<div class="pt-count"><b>' + v.builders.picked + '</b>/' + v.builders.total + ' ont choisi</div>';
    return h + '</section>';
  }

  function screen(v, ctx) {
    var shake = v.event && (v.event.type === 'crack' || v.event.type === 'timeout') ? ' shake' : '';
    var cur = Math.min(v.planks, v.placed + 1);
    var h = '<div class="pt-scr' + shake + '">';
    h += '<header class="pt-head"><div class="pt-title">LE PONT</div>' +
      '<div class="pt-prog">Planche <b>' + cur + '</b><span>/' + v.planks + '</span></div>' + lives(v) + '</header>';
    h += '<div class="pt-bridge">' + bridge(v) + '</div>';
    h += '<div class="pt-banks">' + panel(v, ctx, 0) + '<div class="pt-mid">' +
      '<div class="pt-mid-role">' + ctx.esc(teamName(ctx, v.guideTeam)) + ' guide · ' + ctx.esc(teamName(ctx, v.builderTeam)) + ' construit</div>' + timer(v) +
      '<div class="pt-hint">Parlez d\'une rive à l\'autre — ne montrez pas vos écrans !</div></div>' + panel(v, ctx, 1) + '</div>';
    return h + '</div>';
  }

  /* ---------- Manette ---------- */
  function padHead(v, ctx) {
    var cur = Math.min(v.planks, v.placed + 1);
    return '<div class="pt-padhead"><span class="pt-prog sm">Planche <b>' + cur + '</b>/' + v.planks + '</span>' + lives(v) + '</div>';
  }

  function attrCard(a, ctx) {
    var h = '<div class="pt-acard a-' + a.k + '"><div class="pt-alabel">' + ATTR_LABEL[a.k] + '</div><div class="pt-abody">';
    if (a.k === 'c') h += '<span class="pt-swatch" style="background:' + COL[a.v] + '"></span><b>' + COLN[a.v] + '</b>';
    else if (a.k === 's') h += shapeSvg(a.v, 'rgba(255,255,255,.18)') + '<b>' + SHN[a.v] + '</b>';
    else h += '<span class="pt-bignum">' + (Number(a.v) || 0) + '</span>';
    return h + '</div></div>';
  }
  function attrCardSafe(a, ctx) {
    if (a.k === 'n') {
      var n = Number(a.v) || 0;
      return '<div class="pt-acard a-n"><div class="pt-alabel">' + ATTR_LABEL.n + '</div><div class="pt-abody"><span class="pt-bignum">' + n + '</span>' + dots(n, '#ffd27a') + '</div></div>';
    }
    return attrCard(a, ctx);
  }

  function padGuide(v, ctx) {
    var tc = TEAM_COL[v.team] || '#fff';
    var h = '<div class="pt-pad guide" style="--tc:' + tc + '">' + padHead(v, ctx);
    h += '<div class="pt-padrole"><span class="badge">GUIDE</span> ' + ctx.esc(teamName(ctx, v.team)) + '</div>';
    if (v.attrs && v.attrs.length) {
      h += '<h2 class="h2 pt-ask">Décris-le à l\'autre rive, sans montrer ton écran</h2>';
      h += '<div class="pt-acards">' + v.attrs.map(function (a) { return attrCardSafe(a, ctx); }).join('') + '</div>';
      h += '<p class="muted center pt-note">Tu ne peux pas jouer cette planche : ' + ctx.esc(teamName(ctx, v.builderTeam)) + ' cherche la bonne clé. Ton équipe détient le reste du verrou.</p>';
    } else {
      h += '<h2 class="h2 pt-ask">Pas d\'indice pour toi cette fois</h2><p class="muted center pt-note">Écoute tes coéquipiers : ils détiennent le verrou. Aide-les à le décrire à l\'autre rive !</p>';
    }
    return h + timer(v) + '</div>';
  }

  function padBuilder(v, ctx) {
    var tc = TEAM_COL[v.team] || '#fff';
    var byKey = {};
    Object.keys(v.picks || {}).forEach(function (pid) { (byKey[v.picks[pid]] = byKey[v.picks[pid]] || []).push(pid); });
    var h = '<div class="pt-pad build" style="--tc:' + tc + '">' + padHead(v, ctx);
    h += '<div class="pt-padrole"><span class="badge">CONSTRUCTEUR</span> ' + ctx.esc(teamName(ctx, v.team)) + '</div>';
    h += '<h2 class="h2 pt-ask">Interrogez ' + ctx.esc(teamName(ctx, v.guideTeam)) + ' puis choisissez la même clé</h2>';
    h += '<div class="pt-keys n' + v.keys.length + '">';
    v.keys.forEach(function (k, i) {
      var mine = v.mine === k.id;
      var who = byKey[k.id] || [];
      h += '<button class="pt-key' + (mine ? ' mine' : '') + (who.length ? ' picked' : '') + (k.struck ? ' struck' : '') + '" style="--i:' + i + '" data-act="pick" data-k="' + k.id + '"' + (k.struck ? ' disabled' : '') +
        ' aria-label="' + COLN[k.c] + ' ' + SHN[k.s] + ' ' + k.n + (k.struck ? ' (barrée)' : '') + '" aria-pressed="' + (mine ? 'true' : 'false') + '">' +
        shapeSvg(k.s, COL[k.c]) + dots(k.n) + '<span class="pt-kname">' + COLN[k.c] + ' · ' + SHN[k.s] + ' · ' + k.n + '</span>';
      if (who.length) h += '<span class="pt-who">' + who.map(function (pid) { return ctx.av(pid, 26); }).join('') + '</span>';
      if (k.struck) h += '<span class="pt-x" aria-hidden="true">✕</span>';
      h += '</button>';
    });
    h += '</div>';
    h += '<div class="pt-count"><b>' + v.builders.picked + '</b>/' + v.builders.total + ' ont choisi · la clé part quand tout le monde est d\'accord</div>';
    return h + timer(v) + '</div>';
  }

  function pad(v, ctx) {
    if (v.role === 'guide') return padGuide(v, ctx);
    if (v.role === 'builder') return padBuilder(v, ctx);
    return '<div class="pt-pad idle">' + padHead(v, ctx) + '<h2 class="h2 center pt-ask">' + (v.over ? 'Partie terminée' : 'Regarde l\'écran principal') + '</h2></div>';
  }

  window.KOMBO.games.pont = {
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      var ev = v.event, pe = prev && prev.event;
      try {
        if (ev && (!pe || ev.seq !== pe.seq) && ev.type) {
          if (ev.type === 'placed') { ctx.tone && ctx.tone([523, 659, 784], 0.12, 'triangle', 0.1); ctx.buzz && ctx.buzz(40); }
          else { ctx.tone && ctx.tone([196, 147], 0.2, 'sawtooth', 0.1); ctx.buzz && ctx.buzz([80, 40, 120]); }
        } else if (prev && prev.key !== v.key && !ctx.isScreen && !v.over) {
          ctx.buzz && ctx.buzz(30);
        }
      } catch (e) { /* sons facultatifs */ }
    }
  };
})();

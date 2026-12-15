/* LE MÉLANGE — rendu client */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="ml-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function duo(g, ctx, s) {
    return '<div class="ml-duo-av">' + g.members.map(function (m, i) { return (i ? '<span class="ml-link" aria-hidden="true"></span>' : '') + ctx.av(m, s); }).join('') + '</div>';
  }
  function names(g, ctx) { return g.members.map(function (m) { return ctx.name(m); }).join(' + '); }
  function head(v) {
    return '<div class="ml-head"><div class="ml-title">LE MÉLANGE</div><div class="ml-round">Manche <b>' + v.round + '</b>/' + v.rounds + '</div>' +
      '<div class="ml-type">' + v.type.icon + ' ' + v.type.name + '</div></div>';
  }
  function board(v, ctx) {
    var s = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    return '<div class="ml-board">' + s.map(function (r, i) {
      return '<div class="ml-brow" style="--i:' + i + '">' + ctx.av(r.id, 26) + '<span class="ml-bn">' + ctx.name(r.id) + '</span><b>' + r.score + '</b></div>';
    }).join('') + '</div>';
  }
  function detail(v, g, ctx) {
    var d = g.detail || {}, t = v.type.id, h = '';
    if (d.absent) return '<div class="ml-det">Partenaire absent</div>';
    if (t === 'synchro') h = g.members.map(function (m) { return '<span class="ml-tag">' + ctx.name(m) + ' : <b>' + ctx.esc(d.picks[m] || '…') + '</b></span>'; }).join('');
    else if (t === 'motlibre') h = g.members.map(function (m) { return '<span class="ml-tag">' + ctx.name(m) + ' : <b>' + ctx.esc(d.ans[m] || '…') + '</b></span>'; }).join('');
    else if (t === 'miroir') h = g.members.map(function (m) {
      return '<span class="ml-tag ' + (d.right[m] ? 'ok' : 'ko') + '">' + ctx.name(m) + ' → ' + ctx.name(d.target[m]) + ' : ' + ctx.esc(d.guess[m]) + ' (réel : ' + ctx.esc(d.me[d.target[m]]) + ')</span>'; }).join('');
    else if (t === 'indice' || t === 'phrase') {
      h = '<span class="ml-tag">Mot : <b>' + ctx.esc(d.word) + '</b></span>' + (t === 'indice' ? '<span class="ml-tag">Indice : <b>' + ctx.esc(d.clue || '—') + '</b></span>' : '') +
        Object.keys(d.picked || {}).map(function (m) { return '<span class="ml-tag ' + (d.picked[m] === d.word ? 'ok' : 'ko') + '">' + ctx.name(m) + ' : ' + ctx.esc(d.picked[m] || '…') + '</span>'; }).join('');
    } else if (t === 'tap') {
      h = d.spread != null ? '<span class="ml-tag"><b>' + d.spread + ' ms</b> d\'écart</span>' : (d.early.length ? '<span class="ml-tag ko">Faux départ !</span>' : '<span class="ml-tag ko">Trop lent…</span>');
    }
    return '<div class="ml-det">' + h + '</div>';
  }

  function screen(v, ctx) {
    var h = '<div class="ml-scr">' + head(v);
    if (v.over) return h + '<div class="ml-over">' + board(v, ctx) + '</div></div>';
    h += '<div class="ml-main"><div class="ml-left">';
    if (v.phase === 'intro') {
      h += '<div class="ml-rule"><span class="ml-bigi">' + v.type.icon + '</span><div><div class="ml-rn">' + v.type.name + '</div><div class="ml-rt">' + v.type.rule + '</div></div></div>';
      h += '<div class="ml-duos">' + v.groups.map(function (g, i) { return '<div class="ml-duo" style="--i:' + i + '">' + duo(g, ctx, 56) + '<div class="ml-dn">' + names(g, ctx) + '</div></div>'; }).join('') + '</div>';
    } else if (v.phase === 'play') {
      h += '<div class="ml-rule sm"><span class="ml-bigi">' + v.type.icon + '</span><div class="ml-rt">' + v.type.rule + '</div></div>';
      h += '<div class="ml-duos">' + v.groups.map(function (g, i) {
        var st = g.skip ? 'Partenaire absent' : v.type.id === 'tap' ? (g.go ? '<b class="go">TOP !</b>' : 'Attendez…') : g.done + '/' + g.total + ' ont répondu';
        if (v.type.id === 'indice' && g.step === 0 && !g.skip) st = '✍️ ' + ctx.name(g.describer) + ' écrit un indice…';
        if (v.type.id === 'indice' && g.step === 1 && g.clue) st = 'Indice : <b>' + ctx.esc(g.clue) + '</b> · ' + g.done + '/' + (g.total - 1);
        if (v.type.id === 'phrase') st = '🗣️ ' + ctx.name(g.describer) + ' fait deviner · ' + g.done + '/' + (g.total - 1);
        return '<div class="ml-duo' + (g.done >= g.total ? ' done' : '') + (g.go ? ' go' : '') + '" style="--i:' + i + '">' + duo(g, ctx, 56) + '<div class="ml-dn">' + names(g, ctx) + '</div>' +
          (g.prompt ? '<div class="ml-pr">' + ctx.esc(g.prompt) + '</div>' : '') + '<div class="ml-st">' + st + '</div></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="ml-duos">' + v.groups.map(function (g, i) {
        return '<div class="ml-duo rev ' + (g.ok ? 'ok' : 'ko') + '" style="--i:' + i + '">' + duo(g, ctx, 56) + '<div class="ml-dn">' + names(g, ctx) + '</div>' +
          '<div class="ml-res">' + (g.ok ? '✨ Complices !' : '💥 Raté') + '</div>' + detail(v, g, ctx) +
          '<div class="ml-pts">' + g.members.map(function (m) { return '+' + (g.pts[m] || 0); }).join(' · ') + '</div></div>';
      }).join('') + '</div>';
    }
    h += timer(v) + '</div><div class="ml-right">' + board(v, ctx) + '</div></div></div>';
    return h;
  }

  /* ----- manette ----- */
  function tiles(me, act, extra, sel) {
    return '<div class="ml-tiles">' + me.opts.map(function (o, i) {
      return '<button class="ml-tile' + (sel === i ? ' on' : '') + '" style="--i:' + i + '" data-act="' + act + '" data-i="' + i + '"' + (extra || '') + ' aria-pressed="' + (sel === i ? 'true' : 'false') + '">' + escS(o) + '</button>';
    }).join('') + '</div>';
  }
  var escS = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function textBox(val, ph, label) {
    return '<div class="ml-tbox"><input class="input ml-in" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="' + ph + '" value="' + escS(val || '') + '" aria-label="' + ph + '">' +
      '<button class="btn gold big" data-act="text" data-t="' + escS(val || '') + '">' + label + '</button></div>' + (val ? '<p class="ml-ok">✓ Envoyé : <b>' + escS(val) + '</b> (tu peux modifier)</p>' : '');
  }
  function pad(v, ctx) {
    var me = v.me || {};
    var h = '<div class="ml-pad"><div class="ml-phead"><span>' + v.type.icon + ' ' + v.type.name + '</span><b>' + (me.score || 0) + ' pts</b></div>';
    if (v.over) return h + '<h2 class="h2 center">Partie terminée</h2></div>';
    if (!me.group) return h + '<h2 class="h2 center ml-wait">Tu regardes cette manche</h2><p class="lead center">Tu joueras à la prochaine.</p>' + timer(v) + '</div>';
    var partner = (me.partners || []).map(function (p) { return ctx.av(p, 44) + '<b>' + ctx.name(p) + '</b>'; }).join(' ');
    if (v.phase === 'intro') {
      return h + '<div class="ml-meet"><p class="muted center">Ton duo</p><div class="ml-pp">' + partner + '</div></div><p class="lead center">' + v.type.rule + '</p>' + timer(v) + '</div>';
    }
    if (v.phase === 'reveal') {
      var mine = null; v.groups.forEach(function (g) { if (g.id === me.group) mine = g; });
      var pts = mine && ctx.me ? (mine.pts[ctx.me.id] || 0) : 0;
      return h + '<div class="ml-gain ' + (mine && mine.ok ? 'up' : '') + '">+' + pts + '</div><p class="lead center">' + (mine && mine.ok ? 'Bien joué, duo complice !' : 'Pas cette fois…') + '</p>' + timer(v) + '</div>';
    }
    h += '<div class="ml-pp small">' + partner + '</div>' + timer(v);
    var t = v.type.id;
    if (me.skip) h += '<h2 class="h2 center">Ton partenaire est parti</h2><p class="lead center">+1 point de consolation.</p>';
    else if (t === 'synchro') h += '<h2 class="h2 center ml-q">Même choix : ' + escS(me.prompt) + '</h2>' + tiles(me, 'pick', '', me.picked) + '<p class="muted center">Sans parler ni regarder !</p>';
    else if (t === 'motlibre') h += '<h2 class="h2 center ml-q">' + escS(me.prompt) + '</h2><p class="muted center">Écris le mot que ton partenaire écrira.</p>' + textBox(me.text, 'Ton mot', 'Valider');
    else if (t === 'miroir') {
      h += '<h2 class="h2 center ml-q">' + escS(me.q) + '</h2><div class="ml-sect">Moi :</div>' + tiles(me, 'pick', ' data-k="me"', me.me) +
        '<div class="ml-sect">Je devine pour ' + ctx.name(me.target) + ' :</div>' + tiles(me, 'pick', ' data-k="guess"', me.guess);
    } else if (t === 'indice') {
      if (me.describer) {
        h += '<div class="ml-secret">Mot secret<b>' + escS(me.word) + '</b></div>';
        h += me.clue ? '<p class="ml-ok">✓ Indice envoyé : <b>' + escS(me.clue) + '</b></p><p class="muted center">Ton partenaire devine…</p>' : '<p class="lead center">Écris UN mot d\'indice (sans le mot lui-même).</p>' + textBox('', 'Ton indice', 'Envoyer l\'indice');
      } else if (me.step === 1) h += '<h2 class="h2 center ml-q">Indice : « ' + escS(me.clue) + ' »</h2><p class="muted center">Quel est le mot secret ?</p>' + tiles(me, 'pick', '', me.picked);
      else h += '<h2 class="h2 center ml-wait">Ton partenaire écrit un indice…</h2>';
    } else if (t === 'phrase') {
      if (me.describer) h += '<div class="ml-secret">Fais deviner le mot manquant, à l\'oral !<b>' + escS(me.full) + '</b><small>Mot caché : ' + escS(me.word) + ' — interdit de le dire</small></div>';
      else h += '<h2 class="h2 center ml-q">' + escS(me.stem) + '</h2><p class="muted center">Écoute ton partenaire, puis choisis le mot.</p>' + tiles(me, 'pick', '', me.picked);
    } else if (t === 'tap') {
      var lbl = me.early ? 'Faux départ…' : me.tapped ? 'Tapé !' : me.go ? 'TOP !' : 'Attends…';
      h += '<button class="ml-tap' + (me.go && !me.tapped ? ' go' : '') + (me.early ? ' early' : '') + '" data-act="tap"' + (me.tapped || me.early ? ' disabled' : '') + '>' + lbl + '</button><p class="muted center">Vert = tape en même temps que ' + (me.partners.length > 1 ? 'tes partenaires' : 'ton partenaire') + '. Trop tôt = raté !</p>';
    }
    return h + '</div>';
  }

  if (typeof document !== 'undefined' && !window.KOMBO._mlIn) {
    window.KOMBO._mlIn = true;
    document.addEventListener('input', function (e) {
      var el = e.target; if (!el || !el.classList || !el.classList.contains('ml-in')) return;
      var b = el.parentNode.querySelector('[data-act="text"]'); if (b) b.dataset.t = el.value;
    });
    document.addEventListener('keydown', function (e) {
      var el = e.target; if (e.key !== 'Enter' || !el || !el.classList || !el.classList.contains('ml-in')) return;
      var b = el.parentNode.querySelector('[data-act="text"]'); if (b) { b.dataset.t = el.value; b.click(); }
    });
  }

  window.KOMBO.games.melange = {
    howto: [
      { icon: '🎲', title: 'Duos surprise', text: 'À chaque manche, le jeu tire de nouveaux duos au sort : vous jouez avec quelqu\'un d\'inattendu.' },
      { icon: '🎯', title: 'Défis à deux', text: 'Même mot, indices, phrases à trous, réflexes : réussissez le défi ensemble.' },
      { icon: '🤫', title: 'Pas de triche', text: 'Selon le défi, il faut se taire… ou au contraire se faire comprendre à l\'oral.' },
      { icon: '🏆', title: 'Score individuel', text: 'Chaque réussite rapporte des points à chacun : le classement cumulé désigne le roi du mélange.' },
    ],
    screen: screen, pad: pad,
    onView: function (prev, v, ctx) {
      try {
        if (prev && prev.phase !== v.phase && v.phase === 'reveal') { ctx.tone([440, 554, 659], 0.1, 'triangle', 0.1); ctx.buzz(50); }
        if (v.type && v.type.id === 'tap' && !ctx.isScreen && v.me && v.me.go && !(prev && prev.me && prev.me.go)) ctx.buzz(120);
      } catch (e) { /* facultatif */ }
    },
  };
})();

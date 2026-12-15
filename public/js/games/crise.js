/* LA CRISE — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var LET = 'ABCDEF';

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="cr-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function gaugeLvl(x) { return x <= 25 ? 'crit' : x <= 45 ? 'warn' : 'ok'; }

  function gauges(v, deltas) {
    var h = '<div class="cr-gauges">';
    v.gauges.forEach(function (g, i) {
      var d = deltas ? deltas[i] : 0;
      h += '<div class="cr-g ' + gaugeLvl(g.v) + '" role="img" aria-label="' + g.name + ' : ' + g.v + ' sur 100">' +
        '<div class="cr-gtop"><span class="cr-gi">' + g.icon + '</span><b>' + g.name + '</b><em>' + g.v + '</em>' +
        (d ? '<span class="cr-d ' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '') + d + '</span>' : '') + '</div>' +
        '<div class="cr-bar"><i style="width:' + Math.max(0, Math.min(100, g.v)) + '%"></i></div></div>';
    });
    return h + '</div>';
  }
  function head(v) {
    return '<header class="cr-head"><div class="cr-logo">🚨 LA CRISE</div><div class="cr-sc">' + v.scenario.icon + ' ' + v.scenario.name + '</div>' +
      '<div class="cr-round">Situation <b>' + v.idx + '</b>/' + v.total + '</div></header>';
  }
  function chips(v, ctx, ids) {
    var h = '<div class="cr-chips">';
    v.players.forEach(function (p) {
      var ok = ids && ids.indexOf(p.id) >= 0;
      h += '<span class="cr-chip' + (ok ? ' ok' : '') + (p.connected === false ? ' off' : '') + '">' + ctx.av(p.id, 38) + '<b>' + ctx.name(p.id) + '</b>' + (ok ? '<em>✓</em>' : '') + '</span>';
    });
    return h + '</div>';
  }
  function fxPills(fx, names) {
    var h = '<span class="cr-fx">';
    fx.forEach(function (d, g) { if (d) h += '<i class="' + (d > 0 ? 'up' : 'dn') + '">' + names[g].icon + (d > 0 ? '+' : '') + d + '</i>'; });
    return h + '</span>';
  }

  function screen(v, ctx) {
    var h = '<div class="cr-scr ph-' + v.phase + '">' + head(v), lowest = Math.min.apply(null, v.gauges.map(function (g) { return g.v; }));
    if (v.phase === 'intro') {
      h += '<div class="cr-intro"><div class="cr-bigicon">' + v.scenario.icon + '</div><h1 class="cr-h1">' + ctx.esc(v.scenario.name) + '</h1><p class="cr-lead">' + ctx.esc(v.scenario.intro) + '</p>' +
        '<p class="cr-how">Chacun reçoit des informations secrètes sur son téléphone. Partagez-les à voix haute, puis votez ensemble !</p>' + gauges(v) + chips(v, ctx) + timer(v) + '</div>';
    } else if (v.phase === 'decide') {
      h += gauges(v) + '<div class="cr-situ"><div class="cr-tag">⚠ SITUATION ' + v.idx + '</div><h2 class="cr-h2">' + ctx.esc(v.situation) + '</h2></div><div class="cr-opts n' + v.options.length + '">';
      v.options.forEach(function (o, i) {
        h += '<div class="cr-opt' + (o.vetoed ? ' vetoed' : '') + '" style="--i:' + i + '"><i>' + LET.charAt(i) + '</i><span>' + ctx.esc(o.text) + '</span>' + (o.vetoed ? '<em>🚫 Écartée</em>' : '') + '</div>';
      });
      h += '</div><div class="cr-foot">' + chips(v, ctx, v.voted) + '<div class="cr-vcount"><b>' + v.voted.length + '</b>/' + v.players.filter(function (p) { return p.connected !== false; }).length + ' ont voté</div></div>' + timer(v);
    } else if (v.phase === 'result') {
      var r = v.outcome;
      h += gauges(v, r.deltas) + '<div class="cr-res ' + (r.net > 0 ? 'good' : r.net < 0 ? 'bad' : 'neu') + '"><div class="cr-note">' + ctx.esc(r.note) + '</div>' +
        '<div class="cr-chosen">' + (r.hesitated ? '⏳ Aucune décision claire' : '<i>' + LET.charAt(r.chosen) + '</i> ' + ctx.esc(r.options[r.chosen].text)) + '</div>' +
        '<div class="cr-all"><small>Ce qui se serait passé :</small>';
      r.options.forEach(function (o, i) {
        h += '';
        void i;
      });
      var all = '';
      r.options.forEach(function (o, i) {
        all += '<div class="cr-ropt' + (i === r.chosen ? ' on' : '') + '"><i>' + LET.charAt(i) + '</i><span>' + ctx.esc(o.text) + '</span>' + fxPills(o.fx, v.gauges) + '</div>';
      });
      h += all + '</div></div>' + timer(v);
    }
    return h + '<div class="cr-vig" style="--lv:' + (lowest <= 25 ? 1 : lowest <= 45 ? 0.5 : 0) + '"></div></div>';
  }

  /* ---------- manette ---------- */
  function padTop(v) {
    return '<div class="cr-padtop"><span>' + v.scenario.icon + ' Situation <b>' + v.idx + '</b>/' + v.total + '</span></div>';
  }
  function miniGauges(v) {
    var h = '<div class="cr-mini">';
    v.gauges.forEach(function (g) { h += '<span class="' + gaugeLvl(g.v) + '">' + g.icon + ' <b>' + g.v + '</b></span>'; });
    return h + '</div>';
  }

  function resourceBlock(v, ctx) {
    var r = v.me.res, h = '<div class="cr-res-card' + (r.used ? ' used' : '') + '"><div class="cr-rhead"><span class="cr-ri">' + r.icon + '</span><div><b>Ta ressource : ' + ctx.esc(r.name) + '</b><p>' + ctx.esc(r.text) + '</p></div></div>';
    if (r.used) return h + '<div class="cr-rused">Déjà utilisée</div></div>';
    if (r.type === 'fonds') {
      h += '<div class="cr-rbtns">';
      v.gauges.forEach(function (g, i) { h += '<button class="cr-rb" data-act="fonds" data-g="' + i + '" aria-label="Renforcer ' + g.name + '">' + g.icon + '<small>' + g.name + '</small></button>'; });
    } else {
      h += '<div class="cr-rbtns">';
      v.options.forEach(function (o, i) {
        h += '<button class="cr-rb" data-act="' + r.type + '" data-i="' + i + '"' + (o.vetoed ? ' disabled' : '') + ' aria-label="' + r.name + ' sur l\'action ' + LET.charAt(i) + '">' + r.icon + ' ' + LET.charAt(i) + '</button>';
      });
    }
    return h + '</div></div>';
  }

  function pad(v, ctx) {
    var h = '<div class="cr-pad">';
    if (!v.me) return h + '<h2 class="h2 center">' + (v.over ? 'Partie terminée' : 'Regarde l\'écran principal') + '</h2></div>';
    var me = v.me;
    if (v.phase === 'intro') {
      h += '<div class="cr-pcenter"><div class="cr-bigicon">' + v.scenario.icon + '</div><h2 class="cr-h2 center">' + ctx.esc(v.scenario.name) + '</h2>' +
        '<div class="cr-role">Tu es : <b>' + ctx.esc(me.role) + '</b></div><div class="cr-res-card"><div class="cr-rhead"><span class="cr-ri">' + me.res.icon + '</span><div><b>Ressource : ' + ctx.esc(me.res.name) + '</b><p>' + ctx.esc(me.res.text) + '</p></div></div></div>' +
        '<p class="muted center">Tes infos secrètes arrivent avec la première situation : partage-les à voix haute !</p></div>' + timer(v);
    } else if (v.phase === 'decide') {
      h += padTop(v) + miniGauges(v) + '<div class="cr-situ sm">' + ctx.esc(v.situation) + '</div>';
      h += '<div class="cr-role">Tu es : <b>' + ctx.esc(me.role) + '</b></div>';
      h += '<div class="cr-intel"><div class="cr-sl">🔒 Tes informations secrètes</div>';
      if (me.facts.length) me.facts.forEach(function (f) { h += '<div class="cr-fact">' + ctx.esc(f) + '</div>'; });
      else h += '<div class="cr-fact none">Rien de sûr pour toi cette fois : écoute les autres et fais confiance à ton instinct.</div>';
      if (me.oracle) {
        h += '<div class="cr-oracle"><b>🔮 Oracle · action ' + LET.charAt(me.oracle.i) + '</b>';
        me.oracle.lines.forEach(function (l) { h += '<span class="' + (l.d > 0 ? 'up' : 'dn') + '">' + l.icon + ' ' + ctx.esc(l.g) + ' ' + (l.d > 0 ? '+' : '') + l.d + '</span>'; });
        h += '</div>';
      }
      h += '</div><div class="cr-sl">Vote (touche pour changer)</div><div class="cr-vopts">';
      v.options.forEach(function (o, i) {
        var sel = me.vote === i;
        h += '<button class="cr-vo' + (sel ? ' mine' : '') + (o.vetoed ? ' vetoed' : '') + '" data-act="vote" data-i="' + i + '"' + (o.vetoed ? ' disabled' : '') + ' aria-pressed="' + sel + '"><i>' + LET.charAt(i) + '</i><span>' + ctx.esc(o.text) + '</span>' + (sel ? '<em>✓</em>' : '') + '</button>';
      });
      h += '</div>' + resourceBlock(v, ctx) + timer(v);
    } else if (v.phase === 'result') {
      var r = v.outcome;
      h += padTop(v) + '<div class="cr-pcenter"><div class="cr-bigicon">' + (r.net > 0 ? '✅' : r.net < 0 ? '💥' : '😬') + '</div><h2 class="cr-h2 center">' + ctx.esc(r.note) + '</h2>' + miniGauges(v) + '<p class="muted center">Regarde l\'écran !</p></div>' + timer(v);
    } else h += '<h2 class="h2 center">Partie terminée</h2>';
    return h + '</div>';
  }

  window.KOMBO.games.crise = {
    howto: [
      { icon: '🚨', title: 'La crise éclate', text: 'Panne, fuite, client furieux, fête qui dérape… une situation tombe, trois actions sont possibles.' },
      { icon: '🔒', title: 'Infos secrètes', text: 'Chacun reçoit sur son téléphone des informations partielles sur les effets des actions. Partagez-les à voix haute !' },
      { icon: '🗳️', title: 'Décidez ensemble', text: 'Votez avant la fin du temps : les conséquences s\'appliquent aux jauges communes. Pas de décision, c\'est pire.' },
      { icon: '📊', title: 'Tenez bon', text: 'Si une jauge tombe à zéro, la crise vous submerge. Traversez toutes les situations pour gagner !' },
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && (!pe || ev.seq !== pe.seq) && ev.type) {
          if (ev.type === 'good' || ev.type === 'victory') { ctx.tone && ctx.tone([523, 659, 784], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz(40); }
          else if (ev.type === 'bad' || ev.type === 'defeat') { ctx.tone && ctx.tone([196, 147, 110], 0.18, 'sawtooth', 0.1); ctx.buzz && ctx.buzz([90, 40, 120]); }
          else if (ev.type === 'round') { ctx.tone && ctx.tone([880, 660, 880], 0.1, 'square', 0.07); ctx.buzz && ctx.buzz(60); }
          else if (ev.type === 'veto' || ev.type === 'fund') { ctx.tone && ctx.tone([440, 554], 0.1, 'sine', 0.08); }
        }
      } catch (e) { /* sons facultatifs */ }
    },
  };
})();

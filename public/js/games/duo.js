/* DUO IMPOSSIBLE — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var ENG = { sequence: 'Séquence', grille: 'Grille', devine: 'Mot mystère', ordre: 'Ordre muet' };

  function timer(v) {
    if (v.over || !v.endsAt) return '';
    return '<div class="du-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function hearts(v) {
    var h = '<div class="du-lives" role="img" aria-label="' + v.lives + ' vies sur ' + v.maxLives + '">';
    for (var i = 0; i < v.maxLives; i++) h += '<span class="' + (i < v.lives ? 'on' : 'off') + '">♥</span>';
    return h + '</div>';
  }
  function dotsErr(v) {
    var h = '<span class="du-err" aria-label="Erreurs ' + v.errors + ' sur ' + v.maxErr + '">';
    for (var i = 0; i < v.maxErr; i++) h += '<i class="' + (i < v.errors ? 'x' : '') + '"></i>';
    return h + '</span>';
  }
  function grid(size, lit, cls, attr, ctx) {
    var h = '<div class="du-grid s' + size + ' ' + (cls || '') + '">';
    for (var i = 0; i < size * size; i++) {
      var on = lit.indexOf(i) >= 0;
      h += (attr ? '<button class="du-cell' + (on ? ' on' : '') + '" data-act="cell" data-i="' + i + '" aria-pressed="' + on + '" aria-label="Case ' + (i + 1) + '"></button>' : '<i class="du-cell' + (on ? ' on' : '') + '"></i>');
    }
    return h + '</div>';
  }
  function who(v, ctx, id) { return id ? '<span class="du-who">' + ctx.av(id, 44) + '<b>' + ctx.name(id) + '</b></span>' : ''; }

  function ruleCard(v, ctx, priv) {
    var r = v.rule;
    var h = '<div class="du-rule' + (r.blind ? ' blind' : '') + '"><div class="du-rule-ico">' + r.ico + '</div><div class="du-rule-body"><div class="du-rule-t">' + ctx.esc(r.title) + '</div><div class="du-rule-p">' + ctx.esc(priv || r.pub) + '</div>';
    if (r.forb && r.forb.length) h += '<div class="du-forb">' + r.forb.map(function (w) { return '<span>' + ctx.esc(w) + '</span>'; }).join('') + '</div>';
    return h + '</div></div>';
  }

  function rolesRow(v, ctx) {
    if (!v.roles.voy) return '<div class="du-roles"><span class="du-role duo">🤝 Vous avez tous les deux la même mission</span></div>';
    return '<div class="du-roles"><span class="du-role voy"><em>👁️ VOYANT</em>' + who(v, ctx, v.roles.voy) + '</span><span class="du-role mai"><em>🖐️ MAINS</em>' + who(v, ctx, v.roles.mai) + '</span></div>';
  }

  function progressViz(v, ctx) {
    var p = v.progress; if (!p) return '';
    var h = '<div class="du-prog">';
    if (v.engine === 'sequence') {
      h += '<div class="du-seq">';
      for (var i = 0; i < p.len; i++) h += '<i class="' + (i < p.prog ? 'ok' : '') + '"></i>';
      h += '</div><div class="du-cap">' + p.prog + ' / ' + p.len + ' symboles justes</div>';
    } else if (v.engine === 'grille') {
      h += '<div class="du-big">' + p.sel + '<span>/' + p.k + '</span></div><div class="du-cap">cases cochées par le Mains · ' + p.subs + ' validation' + (p.subs > 1 ? 's' : '') + '</div>';
    } else if (v.engine === 'devine') {
      h += '<div class="du-big">' + p.struck + '<span>/' + (p.n - 1) + '</span></div><div class="du-cap">mots écartés</div>';
    } else {
      h += '<div class="du-pile">' + p.played.map(function (n) { return '<span class="du-card' + (p.lost.indexOf(n) >= 0 ? ' lost' : '') + '">' + n + '</span>'; }).join('') + (p.played.length ? '' : '<span class="du-cap">Aucune carte jouée</span>') + '</div>';
      if (p.lost.length) h += '<div class="du-cap bad">Cartes perdues : ' + p.lost.join(' · ') + '</div>';
      h += '<div class="du-cap">' + v.players.map(function (pl) { return ctx.name(pl.id) + ' : ' + (p.left[pl.id] || 0) + ' carte' + ((p.left[pl.id] || 0) > 1 ? 's' : ''); }).join(' · ') + '</div>';
    }
    return h + '</div>';
  }

  function answer(v, ctx) {
    var a = v.res && v.res.answer; if (!a) return '';
    if (v.engine === 'sequence') return '<div class="du-ans">' + a.seq.map(function (s) { return '<span class="du-sym">' + a.syms[s] + '</span>'; }).join('') + '</div>';
    if (v.engine === 'grille') return '<div class="du-ans">' + grid(a.size, a.cells, 'sm', false, ctx) + '</div>';
    if (v.engine === 'devine') return '<div class="du-ans"><span class="du-word">' + ctx.esc(a.word) + '</span></div>';
    return '<div class="du-ans">' + a.played.map(function (n) { return '<span class="du-card' + (a.lost.indexOf(n) >= 0 ? ' lost' : '') + '">' + n + '</span>'; }).join('') + '</div>';
  }

  function screen(v, ctx) {
    var shake = v.event && (v.event.type === 'error' || v.event.type === 'fault') ? ' shake' : '';
    var h = '<div class="du-scr' + shake + '"><header class="du-head"><div class="du-logo">DUO IMPOSSIBLE</div><div class="du-m">Mission <b>' + (v.idx + 1) + '</b>/' + v.total + '</div>' + hearts(v) + '</header>';
    h += '<div class="du-title"><span>' + v.ico + '</span>' + ctx.esc(v.title) + '<em>' + ENG[v.engine] + '</em></div>';
    h += rolesRow(v, ctx);
    h += ruleCard(v, ctx);
    if (v.phase === 'brief') {
      h += '<div class="du-ready">' + v.players.map(function (p) { return '<span class="' + (v.ready[p.id] ? 'ok' : '') + '">' + ctx.av(p.id, 40) + ' ' + ctx.name(p.id) + ' ' + (v.ready[p.id] ? '✓ prêt' : '…') + '</span>'; }).join('') + '</div>';
      h += '<div class="du-hint">Lisez la règle, puis appuyez sur « Prêt » sur vos manettes.</div>' + timer(v);
    } else if (v.phase === 'play') {
      h += progressViz(v, ctx);
      h += '<div class="du-meta"><span>Erreurs ' + dotsErr(v) + '</span><span>🚨 Fautes : <b>' + v.faults + '</b></span></div>' + timer(v);
    } else if (v.phase === 'result') {
      h += '<div class="du-verdict ' + (v.res.ok ? 'ok' : 'ko') + '">' + (v.res.ok ? '✅ Mission réussie +' + v.res.pts : '💥 ' + ctx.esc(v.res.reason || 'Échec')) + '</div>' + answer(v, ctx);
    }
    return h + '<footer class="du-foot">Score <b>' + v.score + '</b></footer></div>';
  }

  /* ---------------- manette ---------------- */
  function faultBtn() { return '<button class="du-fault" data-act="fault" aria-label="Signaler une faute de communication">🚨 Faute ! <small>l\'autre a enfreint la règle</small></button>'; }

  function padPlay(v, ctx) {
    var me = v.me, h = '';
    if (v.engine === 'sequence') {
      if (me.role === 'voy') {
        h += '<div class="du-p-t">Fais reproduire cette séquence</div><div class="du-ans big">' + me.secret.seq.map(function (s, i) { return '<span class="du-sym"><sup>' + (i + 1) + '</sup>' + me.secret.syms[s] + '</span>'; }).join('') + '</div>';
        h += '<div class="du-p-s">Avancée : ' + v.progress.prog + '/' + v.progress.len + (v.rule.blind ? '' : '') + '</div>';
      } else {
        h += '<div class="du-p-t">Appuie dans le bon ordre</div><div class="du-keys">' + me.syms.map(function (s, i) { return '<button class="du-key" data-act="sym" data-s="' + i + '" aria-label="Symbole ' + (i + 1) + '">' + s + '</button>'; }).join('') + '</div>';
        h += '<div class="du-p-s">' + (me.blind ? '🙈 Aucun retour : ' + me.taps + ' appui' + (me.taps > 1 ? 's' : '') : 'Justes d\'affilée : ' + me.prog + '/' + v.progress.len) + '</div>';
      }
    } else if (v.engine === 'grille') {
      if (me.role === 'voy') h += '<div class="du-p-t">Fais reproduire ce motif</div>' + grid(me.secret.size, me.secret.cells, 'view', false, ctx);
      else {
        h += '<div class="du-p-t">Recopie le motif</div>' + grid(me.size, me.sel, 'edit', true, ctx);
        h += '<div class="du-row"><button class="btn alt" data-act="clear">Effacer</button><button class="btn good" data-act="submit">Valider</button></div>';
        h += '<div class="du-p-s">' + (me.blind ? '🙈 Aucun retour sur ta manette' : (me.right === null || me.right === undefined ? 'Coche les cases décrites' : me.right + ' case(s) bien placée(s) sur ta dernière validation')) + '</div>';
      }
    } else if (v.engine === 'devine') {
      if (me.role === 'voy') h += '<div class="du-p-t">Fais deviner ce mot (sans le dire !)</div><div class="du-word big">' + ctx.esc(me.secret.word) + '</div><div class="du-p-s">Catégorie : ' + ctx.esc(me.secret.cat) + '</div>';
      else {
        h += '<div class="du-p-t">Quel est le mot ? <small>' + ctx.esc(me.cat) + '</small></div><div class="du-words">' + me.opts.map(function (w, i) {
          var st = me.struck.indexOf(i) >= 0;
          return '<button class="du-w' + (st ? ' struck' : '') + '" data-act="guess" data-w="' + i + '"' + (st ? ' disabled' : '') + '>' + ctx.esc(w) + '</button>';
        }).join('') + '</div>';
      }
    } else {
      h += '<div class="du-p-t">Joue ta carte quand c\'est ton tour… sans parler des nombres</div><div class="du-hand">' + (me.hand.length ? me.hand.map(function (n) { return '<button class="du-hc" data-act="play" data-n="' + n + '">' + n + '</button>'; }).join('') : '<span class="du-p-s">Plus de carte !</span>') + '</div>';
      h += '<div class="du-pile sm">' + v.progress.played.map(function (n) { return '<span class="du-card' + (v.progress.lost.indexOf(n) >= 0 ? ' lost' : '') + '">' + n + '</span>'; }).join('') + '</div>';
    }
    return h + '<div class="du-meta sm"><span>Erreurs ' + dotsErr(v) + '</span></div>' + timer(v) + faultBtn();
  }

  function pad(v, ctx) {
    var me = v.me;
    var h = '<div class="du-pad"><div class="du-padtop"><span>Mission ' + (v.idx + 1) + '/' + v.total + '</span>' + hearts(v) + '</div>';
    if (!me) return h + '<h2 class="h2 center">Regarde l\'écran principal</h2></div>';
    var roleLbl = me.role === 'voy' ? '👁️ VOYANT' : me.role === 'mai' ? '🖐️ MAINS' : '🤝 DUO';
    h += '<div class="du-p-head"><span class="du-badge ' + me.role + '">' + roleLbl + '</span><b>' + ctx.esc(v.title) + '</b></div>';
    if (v.phase === 'brief') {
      h += ruleCard(v, ctx, me.rt);
      h += '<button class="btn gold big du-go" data-act="ready"' + (v.ready[ctx.me.id] ? ' disabled' : '') + '>' + (v.ready[ctx.me.id] ? 'En attente de l\'autre…' : 'Prêt !') + '</button>' + timer(v);
    } else if (v.phase === 'play') {
      h += '<div class="du-rtxt">' + v.rule.ico + ' ' + ctx.esc(me.rt) + (v.rule.forb.length ? '<div class="du-forb">' + v.rule.forb.map(function (w) { return '<span>' + ctx.esc(w) + '</span>'; }).join('') + '</div>' : '') + '</div>';
      h += padPlay(v, ctx);
    } else if (v.phase === 'result') {
      h += '<div class="du-verdict ' + (v.res.ok ? 'ok' : 'ko') + '">' + (v.res.ok ? '✅ Réussi +' + v.res.pts : '💥 ' + ctx.esc(v.res.reason || 'Échec')) + '</div>' + answer(v, ctx);
    }
    return h + '</div>';
  }

  function resultExtra(v, ctx) {
    if (!v.history) return '';
    return '<div class="g-duo du-hist">' + v.history.map(function (r) { return '<div class="' + (r.ok ? 'ok' : 'ko') + '"><span>' + (r.ok ? '✅' : '💥') + '</span>' + ctx.esc(r.t) + '</div>'; }).join('') + '</div>';
  }

  window.KOMBO.games.duo = {
    howto: [
      { icon: '📜', title: 'Une mission, une règle', text: 'Chaque mission impose une règle de communication : un seul parle, mots interdits, écran caché…' },
      { icon: '👁️', title: 'Voyant et Mains', text: 'Le Voyant connaît le secret sur son téléphone ; le Mains agit sur le sien. Les rôles alternent.' },
      { icon: '🚨', title: 'Faute !', text: 'Si votre partenaire enfreint la règle, appuyez sur « Faute » : il vous coûte du temps.' },
      { icon: '❤️', title: 'Trois vies', text: 'Une mission ratée coûte une vie. Terminez toutes les missions avant de tout perdre !' },
    ],
    screen: screen, pad: pad, resultExtra: resultExtra,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && ev.type && (!pe || pe.seq !== ev.seq)) {
          if (ev.type === 'win') { ctx.tone && ctx.tone([523, 659, 784], 0.12, 'triangle', 0.1); ctx.buzz && ctx.buzz(60); }
          else if (ev.type === 'error' || ev.type === 'fault' || ev.type === 'fail') { ctx.tone && ctx.tone([196, 147], 0.18, 'sawtooth', 0.09); ctx.buzz && ctx.buzz([70, 40, 90]); }
          else if (ev.type === 'tap') { ctx.tone && ctx.tone([660], 0.05, 'triangle', 0.06); }
        }
      } catch (e) { /* facultatif */ }
    },
  };
})();

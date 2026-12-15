/* LA NÉGOCIATION — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var COL = ['#1fa2ff', '#ff3fa4', '#ffb21e', '#3ddc4a', '#a56bff', '#ff6a3d'];

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="ng-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function head(v) {
    return '<header class="ng-head"><div class="ng-logo">LA NÉGOCIATION</div><div class="ng-theme">' + v.theme.icon + ' ' + v.theme.name + '</div><div class="ng-round">Manche <b>' + v.round + '</b>/' + v.rounds +
      (v.phase === 'propose' || v.phase === 'vote' ? ' · tentative ' + v.attempt + '/' + v.maxAttempts : '') + '</div></header>';
  }
  function bar(v, alloc, big) {
    var h = '<div class="ng-bar' + (big ? ' big' : '') + '">';
    alloc.forEach(function (x, i) {
      if (x > 0) h += '<span style="flex:' + x + ';background:' + COL[i % 6] + '" title="' + v.groups[i].label + '"><i>' + v.groups[i].icon + '</i><b>' + x + '</b></span>';
    });
    return h + '</div>';
  }
  function legend(v) {
    var h = '<div class="ng-legend">';
    v.groups.forEach(function (g, i) {
      var lim = g.min > 0 ? ' <em>min ' + g.min + '%</em>' : g.max < 100 ? ' <em>max ' + g.max + '%</em>' : '';
      h += '<span style="--c:' + COL[i % 6] + '"><i></i>' + g.icon + ' ' + g.label + lim + '</span>';
    });
    return h + '</div>';
  }
  function eventBanner(v, ctx) { return '<div class="ng-event"><span>⚡</span> ' + ctx.esc(v.event) + '</div>'; }
  function strip(v, ctx, marks, key) {
    var sorted = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    var h = '<div class="ng-strip">';
    sorted.forEach(function (s) {
      var m = marks && marks.indexOf(s.id) >= 0;
      var mood = v.moods && v.moods[s.id] ? v.moods[s.id] : '';
      h += '<div class="ng-pl' + (m ? ' done' : '') + (s.on ? '' : ' off') + '">' + ctx.av(s.id, 34) + '<b>' + ctx.name(s.id) + '</b><span>' + s.score + '</span>' + (mood ? '<em>' + mood + '</em>' : '') + (m ? '<i>✓</i>' : '') + '</div>';
    });
    return h + '</div>';
  }
  function props(v, ctx, withVotes) {
    if (!v.props.length) return '<p class="ng-empty">Aucune proposition pour l\'instant — discutez, puis proposez une répartition depuis votre téléphone.</p>';
    var h = '<div class="ng-props">';
    v.props.forEach(function (q, i) {
      h += '<div class="ng-prop" style="--i:' + i + '"><div class="ng-pby"><span class="ng-pn">' + (i + 1) + '</span>' + (q.by ? ctx.av(q.by, 30) + '<b>' + ctx.name(q.by) + '</b>' : '<b>Comité</b>') + '</div>' + bar(v, q.alloc, false) + '</div>';
    });
    return h + '</div>';
  }

  function screen(v, ctx) {
    var h = '<div class="ng-scr">' + head(v);
    if (v.over) return h + '<div class="ng-center"><div class="h1">Négociation terminée</div></div>' + strip(v, ctx) + '</div>';
    if (v.phase === 'intro') {
      h += '<div class="ng-intro"><div class="ng-bigicon">' + v.theme.icon + '</div><div class="ng-title">' + ctx.esc(v.theme.name) + '</div><p class="ng-lead">' + ctx.esc(v.theme.intro) + '</p>' + eventBanner(v, ctx) + legend(v) +
        '<p class="ng-hint">🤫 Chacun a des objectifs secrets sur son téléphone. Négociez, sans les montrer !</p></div>' + timer(v) + strip(v, ctx);
    } else if (v.phase === 'propose') {
      h += eventBanner(v, ctx) + (v.notice ? '<div class="ng-notice">' + ctx.esc(v.notice) + '</div>' : '') + legend(v) + props(v, ctx) +
        '<div class="ng-need">Il faudra <b>' + v.need + '</b> voix pour adopter une répartition</div>' + timer(v) + strip(v, ctx, v.ready);
    } else if (v.phase === 'vote') {
      h += '<h2 class="h2 center ng-q">Votez : quelle répartition adopter ?</h2>' + legend(v) + props(v, ctx) +
        '<div class="ng-need"><b>' + v.voted.length + '</b> vote' + (v.voted.length > 1 ? 's' : '') + ' · majorité = <b>' + v.need + '</b> voix</div>' + timer(v) + strip(v, ctx, v.voted);
    } else {
      var a = v.adopted;
      h += '<div class="ng-res"><div class="ng-rt">' + (a.noDeal ? '🚫 Pas d\'accord : budget par défaut, points divisés par deux' : a.unanimous ? '🤝 Adopté à l\'unanimité ! +20 pts pour tous' : '✅ Répartition adoptée') + '</div>' + bar(v, a.alloc, true) + legend(v) +
        (a.by ? '<div class="ng-pby center">proposée par ' + ctx.name(a.by) + '</div>' : '') + '</div>' + strip(v, ctx);
    }
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function goals(v, ctx) {
    var me = v.me;
    var h = '<div class="ng-goals"><div class="ng-gk">🤫 TES OBJECTIFS SECRETS</div>';
    me.goals.forEach(function (g) { h += '<div class="ng-goal"><span>' + ctx.esc(g.text) + '</span><b>+' + g.pts + '</b></div>'; });
    return h + '</div>';
  }
  function padHead(v, ctx) {
    var me = ctx.me && v.scores.filter(function (s) { return s.id === ctx.me.id; })[0];
    return '<div class="ng-padhead"><span>' + v.theme.icon + ' Manche ' + v.round + '/' + v.rounds + '</span><span><b>' + (me ? me.score : 0) + '</b> pts</span></div>';
  }
  function steppers(v, ctx) {
    var me = v.me, h = '<div class="ng-steps">';
    v.groups.forEach(function (g, i) {
      var val = me.draft[i];
      var lim = g.min > 0 ? 'min ' + g.min + ' %' : g.max < 100 ? 'max ' + g.max + ' %' : '';
      h += '<div class="ng-step" style="--c:' + COL[i % 6] + '"><div class="ng-sl"><span>' + g.icon + ' ' + ctx.esc(g.label) + '</span><small>' + lim + '</small></div>' +
        '<button class="ng-pm" data-act="adj" data-g="' + i + '" data-d="-5" aria-label="Retirer 5 % à ' + ctx.esc(g.label) + '"' + (val <= g.min ? ' disabled' : '') + '>−</button>' +
        '<div class="ng-val">' + val + '<small>%</small></div>' +
        '<button class="ng-pm" data-act="adj" data-g="' + i + '" data-d="5" aria-label="Ajouter 5 % à ' + ctx.esc(g.label) + '"' + (val >= g.max || me.pool <= 0 ? ' disabled' : '') + '>+</button></div>';
    });
    return h + '</div>';
  }
  function padProp(v, ctx, q, i, vote) {
    var me = v.me, fit = me.fit[q.id];
    var h = '<div class="ng-pp' + (me.vote === q.id ? ' mine' : '') + '" style="--i:' + i + '"><div class="ng-pby"><span class="ng-pn">' + (i + 1) + '</span><b>' + (q.by ? ctx.name(q.by) : 'Comité') + '</b><em class="ng-fit' + (fit >= me.max * 0.6 ? ' good' : '') + '">+' + fit + ' pts pour moi</em></div>' + bar(v, q.alloc, false);
    if (vote) h += '<button class="btn ng-vote" data-act="vote" data-p="' + q.id + '">' + (me.vote === q.id ? '✓ Mon vote' : 'Voter pour celle-ci') + '</button>';
    else h += '<button class="btn alt sm ng-adopt" data-act="adopt" data-p="' + q.id + '">Reprendre pour la modifier</button>';
    return h + '</div>';
  }
  function pad(v, ctx) {
    var me = v.me;
    var h = '<div class="ng-pad">' + padHead(v, ctx);
    if (v.over) return h + '<h2 class="h2 center ng-wait">Négociation terminée</h2></div>';
    if (!me) return h + '</div>';
    if (v.phase === 'intro') {
      h += eventBanner(v, ctx) + goals(v, ctx) + '<p class="muted center">Défends tes objectifs sans les révéler. Il faudra une majorité pour adopter une répartition.</p>' + timer(v);
    } else if (v.phase === 'propose') {
      h += eventBanner(v, ctx) + (v.notice ? '<div class="ng-notice">' + ctx.esc(v.notice) + '</div>' : '') + goals(v, ctx);
      h += '<div class="ng-pool' + (me.pool === 0 ? ' ok' : '') + '">' + (me.pool === 0 ? 'Total : 100 % ✓' : 'Reste à répartir : <b>' + me.pool + ' %</b>') + '</div>' + steppers(v, ctx);
      h += '<button class="btn big good ng-send" data-act="send"' + (me.pool === 0 ? '' : ' disabled') + '>Proposer cette répartition</button>';
      h += '<button class="btn ' + (me.ready ? 'gold' : 'alt') + ' ng-ready" data-act="ready">' + (me.ready ? '✓ Prêt à voter (annuler)' : 'Je suis prêt à voter') + '</button>';
      if (v.props.length) { h += '<div class="ng-gk">Propositions sur la table</div>'; v.props.forEach(function (q, i) { h += padProp(v, ctx, q, i, false); }); }
      h += timer(v);
    } else if (v.phase === 'vote') {
      h += '<h2 class="h2 center">Vote : il faut ' + v.need + ' voix</h2>' + goals(v, ctx);
      v.props.forEach(function (q, i) { h += padProp(v, ctx, q, i, true); });
      h += '<button class="btn bad ng-vote' + (me.vote === 'x' ? ' mine' : '') + '" data-act="vote" data-p="x">' + (me.vote === 'x' ? '✓ ' : '') + 'Aucune : on renégocie</button>' + timer(v);
    } else {
      h += '<div class="ng-padres' + (me.gain > 0 ? ' win' : '') + '"><div class="ng-big">+' + (me.gain || 0) + '<small> pts</small></div>' + bar(v, v.adopted.alloc, false) +
        '<p class="muted">' + (v.adopted.noDeal ? 'Pas d\'accord : points divisés par deux.' : 'Répartition adoptée.') + '</p></div>' + goals(v, ctx).replace('TES OBJECTIFS SECRETS', 'TES OBJECTIFS') + '<p class="muted center">Manche suivante dans un instant…</p>';
    }
    return h + '</div>';
  }

  function resultExtra(v, ctx) {
    if (!v.reveal) return '';
    var h = '<div class="g-negociation ng-final"><div class="ng-ft">Les objectifs secrets révélés</div>';
    v.reveal.forEach(function (r) {
      h += '<div class="ng-fr"><div class="ng-frh">' + r.icon + ' Manche ' + r.round + ' — ' + ctx.esc(r.theme) + (r.noDeal ? ' (sans accord)' : '') + '</div><div class="ng-fev">' + ctx.esc(r.event) + '</div><div class="ng-flab">' + r.alloc.map(function (x, i) { return ctx.esc(r.labels[i]) + ' ' + x + '%'; }).join(' · ') + '</div>';
      r.players.forEach(function (p) {
        h += '<div class="ng-fp"><b>' + ctx.name(p.id) + '</b> ' + p.goals.map(function (g) { return '<span class="' + (g.ok ? 'ok' : 'ko') + '">' + (g.ok ? '✓ ' : '✗ ') + ctx.esc(g.text) + '</span>'; }).join('') + '<em>+' + p.gain + '</em></div>';
      });
      h += '</div>';
    });
    return h + '</div>';
  }

  window.KOMBO.games.negociation = {
    howto: [
      { icon: '🤫', title: 'Un intérêt secret', text: 'Chacun reçoit des objectifs privés : par exemple « Écoles ≥ 35 % ».' },
      { icon: '💬', title: 'Discutez et proposez', text: 'Répartissez 100 % du budget entre les postes, en tenant compte de l\'événement de la manche.' },
      { icon: '🗳️', title: 'Majorité requise', text: 'Une répartition est adoptée si plus de la moitié des joueurs votent pour. Sinon, compromis !' },
      { icon: '🏆', title: 'Points', text: 'Chaque objectif atteint par la répartition adoptée rapporte des points. Sans accord, tout est divisé par deux.' }
    ],
    screen: screen,
    pad: pad,
    resultExtra: resultExtra,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        if (prev && prev.phase !== v.phase) {
          if (v.phase === 'vote') ctx.tone && ctx.tone([440, 554], 0.1, 'triangle', 0.1);
          if (v.phase === 'result') {
            var ok = v.me ? v.me.gain > 0 : !v.adopted.noDeal;
            ctx.tone && ctx.tone(ok ? [523, 659, 784] : [220, 196], 0.12, ok ? 'triangle' : 'sawtooth', 0.09);
            ctx.buzz && !ctx.isScreen && ctx.buzz(ok ? 40 : [60, 40, 60]);
          }
          if (v.phase === 'propose' && v.notice) ctx.buzz && !ctx.isScreen && ctx.buzz(60);
        }
      } catch (e) { /* facultatif */ }
    }
  };
})();

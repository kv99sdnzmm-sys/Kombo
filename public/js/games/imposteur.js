/* L'IMPOSTEUR — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var PH = {
    reveal: ['🤫', 'Découvrez votre mot', 'Chacun lit son mot en secret'],
    clues: ['🗣️', 'Un indice chacun', 'À voix haute, à tour de rôle'],
    debate: ['💬', 'Discussion', 'Qui cache quelque chose ?'],
    vote: ['🗳️', 'Le vote', 'Désignez l\'imposteur'],
    guess: ['🎯', 'Dernière chance', 'L\'imposteur démasqué tente de deviner'],
    round: ['🎭', 'Révélation', 'Les masques tombent'],
  };

  function esc(ctx, s) { return ctx.esc(String(s == null ? '' : s)); }
  function sc(v, id) { for (var i = 0; i < v.scores.length; i++) if (v.scores[i].id === id) return v.scores[i].score; return 0; }

  function timer(v) {
    if (v.over || !v.endsAt) return '';
    return '<div class="im-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }

  function head(v) {
    return '<header class="im-head"><div class="im-logo">L\'IMPOSTEUR</div>' +
      '<div class="im-theme">' + v.theme.icon + ' ' + v.theme.name + '</div>' +
      '<div class="im-rd">Manche <b>' + v.round + '</b>/' + v.rounds + '</div></header>';
  }

  function chips(v, ctx, ids, mark) {
    return '<div class="im-ppl">' + ids.map(function (id) {
      var on = mark && mark.indexOf(id) >= 0;
      var off = v.offline.indexOf(id) >= 0;
      return '<div class="im-p' + (on ? ' ok' : '') + (off ? ' off' : '') + '">' + ctx.av(id, 52) + '<b>' + ctx.name(id) + '</b><i>' + sc(v, id) + '</i></div>';
    }).join('') + '</div>';
  }

  function board(v, ctx) {
    var list = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    return '<ol class="im-board">' + list.map(function (e, i) {
      var d = v.last && v.last.deltas ? v.last.deltas[e.id] : 0;
      return '<li style="--i:' + i + '"><span class="r">' + (i + 1) + '</span>' + ctx.av(e.id, 40) + '<b>' + ctx.name(e.id) + '</b>' +
        (d ? '<em>+' + d + '</em>' : '') + '<span class="s">' + e.score + '</span></li>';
    }).join('') + '</ol>';
  }

  function revealBox(v, ctx) {
    var l = v.last; if (!l) return '';
    var h = '<div class="im-reveal">';
    h += '<div class="im-words"><div class="w civ"><small>Mot des innocents</small><b>' + esc(ctx, l.civ) + '</b></div>' +
      '<div class="w imp"><small>' + (l.imp == null ? 'Imposteur' : 'Mot de l\'imposteur') + '</small><b>' + (l.imp == null ? 'aucun mot !' : esc(ctx, l.imp)) + '</b></div></div>';
    h += '<div class="im-imps">' + l.imps.map(function (id) { return '<span class="im-mask' + (l.eliminated === id ? ' caught' : '') + '">' + ctx.av(id, 56) + '<b>' + ctx.name(id) + '</b></span>'; }).join('') + '</div>';
    var msg;
    if (l.caught) msg = '<b>' + ctx.name(l.eliminated) + '</b> est démasqué !';
    else if (l.tie) msg = 'Égalité : personne n\'est éliminé.';
    else if (l.eliminated) msg = '<b>' + ctx.name(l.eliminated) + '</b> était innocent…';
    else msg = 'Personne n\'a été désigné.';
    h += '<div class="im-verdict ' + (l.caught ? 'good' : 'bad') + '">' + msg + '</div>';
    if (l.guess) h += '<div class="im-gres ' + (l.guess.ok ? 'good' : 'bad') + '">' + ctx.name(l.guess.by) + (l.guess.word ? ' a deviné « ' + esc(ctx, l.guess.word) + ' » : ' + (l.guess.ok ? 'bravo !' : 'raté.') : ' n\'a pas deviné.') + '</div>';
    return h + '</div>';
  }

  function screen(v, ctx) {
    var p = PH[v.phase] || PH.round;
    var h = '<div class="im-scr">' + head(v);
    if (v.over) {
      return h + '<div class="im-main"><div class="im-big">🎭</div><h1 class="h1">Fin de partie</h1>' + board(v, ctx) + '</div></div>';
    }
    h += '<div class="im-main"><div class="im-phase"><span class="ic">' + p[0] + '</span><div><div class="im-pt">' + p[1] + '</div><div class="im-ps">' + p[2] + '</div></div></div>';
    if (v.phase === 'reveal') {
      h += '<div class="im-note">' + (v.nImp > 1 ? v.nImp + ' imposteurs se cachent parmi vous' : 'Un imposteur se cache parmi vous') + (v.variant === 'blank' ? ' — il n\'a reçu AUCUN mot' : ' — son mot est très proche du vôtre') + '</div>';
      h += chips(v, ctx, v.scores.map(function (e) { return e.id; }), v.seen);
    } else if (v.phase === 'clues') {
      h += '<div class="im-spot" key="' + v.turn + '">' + ctx.av(v.speaker, 120) + '<div class="im-spn">' + ctx.name(v.speaker) + '</div><div class="im-spl">donne son indice' + (v.laps > 1 ? ' (tour ' + v.lap + '/' + v.laps + ')' : '') + '</div></div>';
      h += '<div class="im-order">' + v.order.map(function (id, i) { var cur = id === v.speaker, past = (v.turn % v.order.length) > i; return '<span class="' + (cur ? 'cur' : past ? 'past' : '') + '">' + ctx.av(id, 36) + '</span>'; }).join('') + '</div>';
    } else if (v.phase === 'debate') {
      h += '<div class="im-note">Défendez-vous, questionnez, accusez…</div>' + chips(v, ctx, v.order, v.ready);
      h += '<div class="im-sub">' + v.ready.length + ' prêt(s) à voter</div>';
    } else if (v.phase === 'vote') {
      h += chips(v, ctx, v.scores.map(function (e) { return e.id; }), v.voted);
      h += '<div class="im-sub">' + v.voted.length + '/' + v.scores.length + ' ont voté</div>';
    } else if (v.phase === 'guess') {
      h += '<div class="im-spot">' + ctx.av(v.guessBy, 120) + '<div class="im-spn">' + ctx.name(v.guessBy) + '</div><div class="im-spl">cherche le mot des innocents…</div></div>';
    } else if (v.phase === 'round') {
      h += revealBox(v, ctx) + board(v, ctx);
    }
    h += timer(v) + '</div></div>';
    return h;
  }

  function holdWord(v, ctx) {
    var w = v.blank ? 'Aucun mot : tu es l\'imposteur !' : esc(ctx, v.word);
    return '<button class="im-hold" aria-label="Maintenir pour revoir ton mot"><span class="cover">👆 Maintiens pour revoir ton mot</span><span class="rev">' + w + '</span></button>';
  }

  function pad(v, ctx) {
    var h = '<div class="im-pad"><div class="im-padhead"><span>' + v.theme.icon + ' ' + v.theme.name + '</span><span>Manche ' + v.round + '/' + v.rounds + '</span></div>';
    if (v.over || !v.me) return h + '<h2 class="h2 center im-ask">Regarde l\'écran principal</h2></div>';
    var me = v.me;
    if (v.phase === 'reveal') {
      h += '<div class="im-card ' + (v.blank ? 'blank' : '') + '"><small>' + (v.blank ? 'Ton rôle' : 'Ton mot secret') + '</small><b>' + (v.blank ? 'IMPOSTEUR' : esc(ctx, v.word)) + '</b>' +
        (v.blank ? '<span>Tu n\'as aucun mot : écoute, bluffe, déduis-le !</span>' : '<span>Ne le montre à personne. Donne ensuite un indice flou !</span>') + '</div>';
      h += '<button class="btn big good im-act" data-act="seen"' + (v.mySeen ? ' disabled' : '') + '>' + (v.mySeen ? 'En attente des autres…' : 'J\'ai mémorisé ✓') + '</button>';
    } else if (v.phase === 'clues') {
      var mine = v.speaker === me;
      h += holdWord(v, ctx);
      if (mine) h += '<div class="im-turn mine"><div class="ic">🗣️</div><h2 class="h2">À toi !</h2><p>Donne ton indice à voix haute : un mot ou une courte phrase.</p></div><button class="btn big good im-act" data-act="done">J\'ai donné mon indice ✓</button>';
      else h += '<div class="im-turn"><div class="ic">👂</div><h2 class="h2">' + ctx.name(v.speaker) + ' parle</h2><p>Écoute bien son indice.</p></div>';
      h += timer(v);
    } else if (v.phase === 'debate') {
      h += holdWord(v, ctx) + '<div class="im-turn"><div class="ic">💬</div><h2 class="h2">Discutez !</h2><p>Qui a donné un indice louche ?</p></div>' +
        '<button class="btn big ' + (v.myReady ? 'alt' : 'gold') + ' im-act" data-act="ready">' + (v.myReady ? 'Prêt ✓ (annuler)' : 'Prêt à voter') + '</button>' +
        '<div class="im-sub">' + v.ready.length + '/' + v.scores.length + ' prêts</div>' + timer(v);
    } else if (v.phase === 'vote') {
      h += '<h2 class="h2 center im-ask">Qui est l\'imposteur ?</h2><div class="im-vgrid">' +
        v.scores.filter(function (e) { return e.id !== me; }).map(function (e) {
          return '<button class="im-vb' + (v.myVote === e.id ? ' on' : '') + '" data-act="vote" data-p="' + e.id + '" aria-pressed="' + (v.myVote === e.id) + '">' + ctx.av(e.id, 44) + '<b>' + ctx.name(e.id) + '</b></button>';
        }).join('') + '</div>' + timer(v);
    } else if (v.phase === 'guess') {
      if (v.choices) {
        h += '<h2 class="h2 center im-ask">Démasqué ! Devine le mot des innocents</h2><div class="im-vgrid one">' +
          v.choices.map(function (c, i) { return '<button class="im-vb" data-act="guess" data-i="' + i + '"><b>' + esc(ctx, c) + '</b></button>'; }).join('') + '</div>';
      } else h += '<div class="im-turn"><div class="ic">🎯</div><h2 class="h2">' + ctx.name(v.guessBy) + ' tente sa chance</h2></div>';
      h += timer(v);
    } else if (v.phase === 'round') {
      var d = v.last && v.last.deltas ? v.last.deltas[me] : 0;
      h += '<div class="im-turn"><div class="ic">' + (d > 0 ? '🎉' : '😶') + '</div><h2 class="h2">' + (d > 0 ? '+' + d + ' points' : 'Pas de points') + '</h2></div>' + revealBox(v, ctx) +
        '<button class="btn big good im-act" data-act="ready"' + (v.myReady ? ' disabled' : '') + '>' + (v.myReady ? 'Prêt ✓' : 'Manche suivante') + '</button>' + timer(v);
    }
    return h + '</div>';
  }

  window.KOMBO.games.imposteur = {
    howto: [
      { icon: '🤫', title: 'Un mot secret', text: 'Tout le monde reçoit le même mot sur son téléphone, sauf l\'imposteur qui en reçoit un très proche.' },
      { icon: '🗣️', title: 'Un indice chacun', text: 'À tour de rôle, donnez un indice à voix haute sans trop en dire : l\'imposteur doit bluffer.' },
      { icon: '🗳️', title: 'Discutez et votez', text: 'Après la discussion, votez pour celui que vous soupçonnez.' },
      { icon: '🏆', title: 'Points sur plusieurs manches', text: 'Démasquer rapporte des points, s\'échapper aussi : le meilleur total gagne.' },
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        if (prev && prev.key !== v.key) {
          if (v.phase === 'clues' && v.speaker === v.me && !ctx.isScreen) { ctx.buzz && ctx.buzz([60, 40, 60]); ctx.tone && ctx.tone([660, 880], 0.1, 'triangle', 0.1); }
          else if (v.phase === 'round') ctx.tone && ctx.tone([392, 330, 262], 0.15, 'sawtooth', 0.08);
          else if (v.phase === 'vote') ctx.tone && ctx.tone([440, 440], 0.1, 'square', 0.06);
        }
      } catch (e) { /* facultatif */ }
    },
  };
})();

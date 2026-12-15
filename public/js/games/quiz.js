/* QUIZ ÉCLAIR — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var LET = ['A', 'B', 'C', 'D'];
  var TEAM_COL = ['#1fa2ff', '#ff3fa4'];

  function diffTxt(d) { return d === 1 ? 'Facile' : d === 2 ? 'Moyen' : 'Difficile'; }
  function stars(d) { return '★★★'.slice(0, d) + '☆☆☆'.slice(0, 3 - d); }
  function teamName(ctx, t) { return ctx && ctx.teamName ? ctx.teamName(t) : (t === 0 ? 'Équipe 1' : 'Équipe 2'); }

  function timer(v) {
    if (v.phase !== 'question' || !v.endsAt) return '';
    return '<div class="qz-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs qz-secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function hearts(v) {
    if (!v.survival) return '';
    var h = '<div class="qz-hearts" role="img" aria-label="' + v.lives + ' vies sur ' + v.maxLives + '">';
    for (var i = 0; i < v.maxLives; i++) h += '<span class="' + (i < v.lives ? 'on' : 'off') + '">❤</span>';
    return h + '</div>';
  }
  function head(v) {
    var prog = v.survival ? 'Question <b>' + v.n + '</b>' : 'Question <b>' + v.n + '</b><span>/' + v.total + '</span>';
    return '<header class="qz-head"><div class="qz-cat"><span>' + v.cat.icon + '</span>' + v.cat.name + '</div>' +
      '<div class="qz-prog">' + prog + '</div><div class="qz-diff" title="Difficulté ' + diffTxt(v.diff) + '">' + stars(v.diff) + '</div>' + hearts(v) + '</header>';
  }

  function choices(v, mode) {
    var rev = v.phase === 'reveal' || v.over;
    var h = '<div class="qz-choices ' + mode + '">';
    v.choices.forEach(function (c, i) {
      var cls = 'qz-ch c' + i;
      if (rev) cls += i === v.correct ? ' good' : ' dim';
      h += '<div class="' + cls + '" style="--i:' + i + '"><span class="ltr">' + LET[i] + '</span><span class="tx">' + escS(c) + '</span>' +
        (rev && v.counts && v.counts[i] ? '<span class="cnt">' + v.counts[i] + '</span>' : '') + '</div>';
    });
    return h + '</div>';
  }
  function escS(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function board(v, ctx, max) {
    var rows = (v.board || []).slice(0, max || 6);
    var h = '<ol class="qz-board">';
    rows.forEach(function (e) {
      var r = v.results && v.results[e.id];
      h += '<li><span class="rk">' + e.rank + '</span>' + ctx.av(e.id, 34) + '<b class="nm">' + ctx.name(e.id) + '</b>' +
        (r && r.pts ? '<em class="gain">+' + r.pts + '</em>' : '') + '<span class="sc">' + e.score + '</span></li>';
    });
    return h + '</ol>';
  }

  function whoRow(v, ctx) {
    var h = '<div class="qz-who">';
    (v.who || []).forEach(function (p) {
      h += '<span class="qz-p' + (p.done ? ' done' : '') + (p.connected ? '' : ' off') + '">' + ctx.av(p.id, 40) + (p.done ? '<i aria-label="a répondu">✓</i>' : '') + '</span>';
    });
    return h + '</div>';
  }

  function teamsBar(v, ctx) {
    if (!v.teams) return '';
    var h = '<div class="qz-teams">';
    v.teams.forEach(function (t) { h += '<div class="t' + t.team + '"><span>' + ctx.esc(teamName(ctx, t.team)) + '</span><b>' + t.score + '</b></div>'; });
    return h + '</div>';
  }

  /* ---------- écran ---------- */
  function screen(v, ctx) {
    var h = '<div class="qz-scr' + (v.phase === 'reveal' ? ' reveal' : '') + '"><div class="qz-beams" aria-hidden="true"><i></i><i></i><i></i></div>';
    h += head(v);
    if (v.over) return h + '<div class="qz-q"><h1>' + escS(v.text) + '</h1></div>' + choices(v, 'scr') + '</div>';
    h += timer(v);
    h += '<div class="qz-q"><h1 class="qz-text">' + escS(v.text) + '</h1></div>';
    h += choices(v, 'scr');
    if (v.survival) {
      h += '<div class="qz-surv"><span>🔥 Série <b>' + (v.streak || 0) + '</b></span><span>Score <b>' + ((v.board[0] || {}).score || 0) + '</b></span><span>🏆 Record <b>' + (v.best || '—') + '</b></span></div>';
    } else {
      h += teamsBar(v, ctx);
      h += '<div class="qz-foot">' + (v.phase === 'question' ? whoRow(v, ctx) + '<div class="qz-count"><b>' + v.answered.count + '</b>/' + v.answered.total + ' ont répondu</div>' : board(v, ctx, 6)) + '</div>';
    }
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function pad(v, ctx) {
    var me = v.me || { mine: null, hidden: [], jokers: 0, streak: 0, score: 0 };
    var h = '<div class="qz-pad">' + head(v);
    if (v.over) return h + '<div class="center grow"><h2 class="h2">Partie terminée</h2><p class="muted">Regarde les résultats !</p></div></div>';
    h += timer(v);
    h += '<h2 class="qz-ptext">' + escS(v.text) + '</h2>';
    if (v.phase === 'question') {
      h += '<div class="qz-btns">';
      v.choices.forEach(function (c, i) {
        var hid = me.hidden.indexOf(i) >= 0, mine = me.mine === i;
        h += '<button class="qz-btn c' + i + (mine ? ' mine' : '') + (hid ? ' gone' : '') + '" data-act="answer" data-c="' + i + '"' + (hid || me.mine !== null ? ' disabled' : '') + ' style="--i:' + i + '"><span class="ltr">' + LET[i] + '</span><span class="tx">' + escS(c) + '</span></button>';
      });
      h += '</div>';
      if (me.mine !== null) h += '<p class="qz-wait">Réponse envoyée… on attend les autres <span class="dots"><i></i><i></i><i></i></span></p>';
      else h += '<button class="btn alt qz-joker" data-act="joker"' + (me.jokers > 0 && !me.hidden.length ? '' : ' disabled') + '>✂️ 50/50 <small>(' + me.jokers + ' restant' + (me.jokers > 1 ? 's' : '') + ')</small></button>';
      h += '<div class="qz-mini"><span>🔥 Série ' + me.streak + '</span><span>' + me.score + ' pts</span></div>';
    } else {
      var r = (v.results || {})[ctx.me && ctx.me.id] || {};
      var good = !!r.ok;
      h += '<div class="qz-verdict ' + (good ? 'ok' : 'ko') + '"><div class="big">' + (good ? '✔' : (r.c == null ? '⏱' : '✘')) + '</div><div><b>' + (good ? 'Bonne réponse !' : (r.c == null ? 'Temps écoulé' : 'Raté…')) + '</b>' +
        (good ? '<div class="pts">+' + r.pts + ' pts</div>' : '<div class="pts">La réponse : ' + LET[v.correct] + ' · ' + escS(v.choices[v.correct]) + '</div>') + '</div></div>';
      h += '<div class="qz-mini"><span>🔥 Série ' + me.streak + '</span><span>' + me.score + ' pts</span></div>';
      if (v.survival) h += '<p class="muted center">Record à battre : ' + (v.best || '—') + '</p>';
    }
    return h + '</div>';
  }

  window.KOMBO.games.quiz = {
    howto: [
      { icon: '❓', title: 'Une question, quatre réponses', text: 'La question apparaît sur l\'écran : choisis vite la bonne réponse sur ton téléphone.' },
      { icon: '⚡', title: 'Vite = plus de points', text: 'Plus tu réponds vite, plus tu gagnes : les séries de bonnes réponses ajoutent un bonus.' },
      { icon: '✂️', title: 'Joker 50/50', text: 'Un joker élimine deux mauvaises réponses… mais rapporte moins de points.' },
      { icon: '🏆', title: 'Solo ou équipes', text: 'Chacun pour soi ou en équipes ; seul, tente le parcours survie avec 3 vies.' },
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && (!pe || ev.seq !== pe.seq) && ev.type) {
          if (!ctx.isScreen && v.results && ctx.me && v.results[ctx.me.id]) {
            var ok = v.results[ctx.me.id].ok;
            ctx.tone(ok ? [523, 784] : [247, 196], 0.14, ok ? 'triangle' : 'sawtooth', 0.1);
            ctx.buzz(ok ? 40 : [90, 40, 90]);
          } else if (ctx.isScreen) ctx.tone([440, 554], 0.1, 'triangle', 0.07);
        } else if (prev && prev.key !== v.key && !v.over) {
          ctx.buzz && ctx.buzz(25);
        }
      } catch (e) { /* sons facultatifs */ }
    },
  };
})();

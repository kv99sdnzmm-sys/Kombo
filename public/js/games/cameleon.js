/* LE CAMÉLÉON — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var LET = ['A', 'B', 'C', 'D'];

  function sc(v, id) { for (var i = 0; i < v.scores.length; i++) if (v.scores[i].id === id) return v.scores[i].score; return 0; }
  function timer(v) {
    if (v.over || !v.endsAt) return '';
    return '<div class="cm-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function head(v) {
    return '<header class="cm-head"><div class="cm-logo">🦎 LE CAMÉLÉON</div>' +
      '<div class="cm-rule"><span>' + v.ruleIcon + '</span> ' + v.ruleName + '</div>' +
      '<div class="cm-q">Défi <b>' + v.qNo + '</b>/' + v.qTotal + '</div></header>';
  }
  function board(v, ctx, withDelta) {
    var list = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    return '<ol class="cm-board">' + list.map(function (e, i) {
      var d = withDelta && v.reveal ? v.reveal.deltas[e.id] : 0;
      var off = v.offline.indexOf(e.id) >= 0;
      return '<li class="' + (off ? 'off' : '') + '" style="--i:' + i + '"><span class="r">' + (i + 1) + '</span>' + ctx.av(e.id, 38) + '<b>' + ctx.name(e.id) + '</b>' +
        (d ? '<em class="' + (d < 0 ? 'neg' : '') + '">' + (d > 0 ? '+' : '') + d + '</em>' : '') + '<span class="s">' + e.score + '</span></li>';
    }).join('') + '</ol>';
  }
  function bigBlock(q, ctx) {
    if (!q.big) return '';
    return '<div class="cm-big' + (q.small ? ' small' : '') + '"' + (q.bigColor ? ' style="color:' + q.bigColor + '"' : '') + '>' + ctx.esc(q.big) + '</div>';
  }
  function choicesBlock(v, ctx, interactive) {
    var q = v.q, rv = v.reveal;
    return '<div class="cm-choices">' + q.choices.map(function (c, i) {
      var cls = 'cm-c c' + i;
      if (rv) { if (i === rv.target) cls += ' right'; else cls += ' dim'; if (rv.target !== rv.ans && i === rv.ans) cls += ' real'; }
      if (interactive && v.myPick === i) cls += ' mine';
      var inner = '<span class="L">' + LET[i] + '</span><b' + (c.color ? ' style="color:' + c.color + '"' : '') + '>' + ctx.esc(c.t) + '</b>';
      if (interactive) return '<button class="' + cls + '" data-act="pick" data-i="' + i + '"' + (v.myPick != null ? ' disabled' : '') + ' aria-label="Réponse ' + LET[i] + '">' + inner + '</button>';
      return '<div class="' + cls + '">' + inner + '</div>';
    }).join('') + '</div>';
  }
  function ruleCard(v) {
    return '<div class="cm-rulecard"><div class="ic">' + v.ruleIcon + '</div><div class="nm">' + v.ruleName + '</div><div class="tx">' + v.ruleText + '</div></div>';
  }

  function screen(v, ctx) {
    var h = '<div class="cm-scr rl-' + v.rule + '">' + head(v);
    if (v.over) return h + '<div class="cm-main"><div class="cm-bigemoji">🦎</div><h1 class="h1">Partie terminée</h1>' + board(v, ctx, false) + '</div></div>';
    if (v.phase === 'rule') {
      h += '<div class="cm-main cm-change" key="' + v.ruleNo + '"><div class="cm-newrule">' + (v.ruleNo > 1 ? 'LA RÈGLE CHANGE !' : 'RÈGLE DE DÉPART') + '</div>' + ruleCard(v) +
        '<div class="cm-sub">Cette règle dure ' + v.left + ' défi' + (v.left > 1 ? 's' : '') + '</div>' + timer(v) + '</div></div>';
      return h;
    }
    h += '<div class="cm-main cm-play"><div class="cm-cat">' + ctx.esc(v.q.cat) + '</div><h2 class="cm-qt">' + ctx.esc(v.q.text) + '</h2>' + bigBlock(v.q, ctx) + choicesBlock(v, ctx, false);
    if (v.phase === 'ask') {
      h += '<div class="cm-reminder">' + v.ruleIcon + ' ' + v.ruleText + '</div>';
      h += '<div class="cm-who">' + v.scores.map(function (e) { var a = v.answered.indexOf(e.id) >= 0; return '<span class="' + (a ? 'on' : '') + '">' + ctx.av(e.id, 40) + '</span>'; }).join('') + '</div>' + timer(v);
    } else {
      h += board(v, ctx, true);
    }
    return h + '</div></div>';
  }

  function pad(v, ctx) {
    var h = '<div class="cm-pad rl-' + v.rule + '"><div class="cm-padhead"><span>🦎 Défi ' + v.qNo + '/' + v.qTotal + '</span><span class="cm-pill">' + v.ruleIcon + ' ' + v.ruleName + '</span></div>';
    if (v.over) return h + '<h2 class="h2 center">Regarde l\'écran principal</h2></div>';
    if (v.phase === 'rule') {
      return h + '<div class="cm-newrule sm">' + (v.ruleNo > 1 ? 'LA RÈGLE CHANGE !' : 'RÈGLE DE DÉPART') + '</div>' + ruleCard(v) + timer(v) + '</div>';
    }
    if (v.phase === 'ask') {
      h += '<div class="cm-cat">' + ctx.esc(v.q.cat) + '</div><h2 class="cm-qt pad">' + ctx.esc(v.q.text) + '</h2>' + bigBlock(v.q, ctx);
      h += '<div class="cm-hint">' + v.ruleIcon + ' ' + v.ruleText + '</div>';
      h += choicesBlock(v, ctx, true);
      h += v.myPick != null ? '<div class="cm-sent">Réponse envoyée ✓ — attends les autres…</div>' : '';
      return h + timer(v) + '</div>';
    }
    // reveal
    var d = v.reveal.deltas[v.me] || 0, picked = v.reveal.picks[v.me];
    var msg = picked == null ? 'Pas de réponse' : (picked === v.reveal.target ? 'Bonne réponse !' : 'Raté…');
    h += '<div class="cm-res ' + (d > 0 ? 'win' : d < 0 ? 'lose' : '') + '"><div class="pts">' + (d > 0 ? '+' : '') + d + '</div><div class="msg">' + msg + '</div></div>';
    h += '<div class="cm-hint">Bonne réponse : <b>' + ctx.esc(v.q.choices[v.reveal.ans].t) + '</b>' + (v.reveal.target !== v.reveal.ans ? ' → case à toucher : <b>' + LET[v.reveal.target] + '</b>' : '') + '</div>';
    h += '<div class="cm-mini">Ton score : <b>' + sc(v, v.me) + '</b></div>';
    return h + '</div>';
  }

  window.KOMBO.games.cameleon = {
    howto: [
      { icon: '⚡', title: 'Défis éclair', text: 'Culture, devinettes et réflexes : répondez le plus vite possible depuis votre téléphone.' },
      { icon: '🦎', title: 'La règle change !', text: 'Toutes les quelques questions, une règle globale s\'affiche : réponses inversées, le plus lent gagne…' },
      { icon: '🧠', title: 'Adaptez-vous', text: 'Lisez bien la règle en cours : la même bonne réponse ne rapporte pas toujours la même chose.' },
      { icon: '🏆', title: 'Le plus malin gagne', text: 'Chacun joue pour soi : le plus gros score à la fin remporte la partie.' },
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        if (prev && prev.key !== v.key) {
          if (v.phase === 'rule') { ctx.tone && ctx.tone([330, 494, 660, 880], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz([40, 30, 80]); }
          else if (v.phase === 'reveal' && v.reveal && v.me) {
            var d = v.reveal.deltas[v.me] || 0;
            if (d > 0) { ctx.tone && ctx.tone([523, 784], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz(40); }
            else { ctx.tone && ctx.tone([196], 0.15, 'sawtooth', 0.07); }
          }
        }
      } catch (e) { /* facultatif */ }
    },
  };
})();

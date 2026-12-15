/* LE COMPLICE — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var TYPE = { mots: ['🔤', 'Mots'], grille: ['🗺️', 'Grille'], dessin: ['🎨', 'Dessin'] };
  var N = 5;

  function timer(v) {
    if (v.over || !v.endsAt) return '';
    return '<div class="cp-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function hintsBox(v, ctx) {
    var h = '<div class="cp-hints"><div class="cp-hcount">Indices <b>' + v.hintsLeft + '</b>/' + v.hintsMax + ' restants</div><div class="cp-chips">';
    if (!v.hints.length) h += '<span class="cp-wait">Le guide n\'a encore rien dit…</span>';
    v.hints.forEach(function (x) { h += '<span class="cp-chip">' + ctx.esc(x.text) + '</span>'; });
    return h + '</div></div>';
  }
  function roles(v, ctx) {
    return '<div class="cp-roles"><span class="cp-role g"><em>🧭 GUIDE</em>' + ctx.av(v.guide, 40) + '<b>' + ctx.name(v.guide) + '</b></span><span class="cp-role p"><em>🔎 PARTENAIRE</em>' + ctx.av(v.partner, 40) + '<b>' + ctx.name(v.partner) + '</b></span></div>';
  }
  function landAt(v, i) {
    if (!v.land) return '';
    for (var k = 0; k < v.land.length; k++) if (v.land[k].r * N + v.land[k].c === i) return v.land[k].e;
    return '';
  }

  /* plateau : mode = 'screen' | 'guide' | 'partner' | 'result' */
  function board(v, ctx, mode, ans) {
    var h = '', i;
    var interactive = mode === 'partner' && v.phase === 'play';
    if (v.type === 'mots') {
      h += '<div class="cp-words">';
      v.board.forEach(function (w, k) {
        var cls = 'cp-w' + (v.sel === k ? ' sel' : '') + (v.struck.indexOf(k) >= 0 ? ' struck' : '');
        if (mode === 'guide' && v.secret && v.secret.target === k) cls += ' target';
        if (ans && ans.target === k) cls += ' target';
        h += interactive && v.struck.indexOf(k) < 0 ? '<button class="' + cls + '" data-act="sel" data-i="' + k + '">' + ctx.esc(w) + '</button>' : '<div class="' + cls + '">' + ctx.esc(w) + '</div>';
      });
      return h + '</div>';
    }
    h += '<div class="cp-grid">';
    for (i = 0; i < N * N; i++) {
      var land = landAt(v, i), cls = 'cp-c';
      if (v.type === 'grille') {
        if (v.sel === i) cls += ' sel';
        if (v.struck.indexOf(i) >= 0) cls += ' struck';
        if ((mode === 'guide' && v.secret && v.secret.target === i) || (ans && ans.target === i)) cls += ' target';
        var inner = land ? '<span>' + land + '</span>' : (cls.indexOf('target') >= 0 ? '<span>🎯</span>' : (cls.indexOf('struck') >= 0 ? '<span>✕</span>' : ''));
        h += interactive && !land && v.struck.indexOf(i) < 0 ? '<button class="' + cls + '" data-act="sel" data-i="' + i + '" aria-label="Case ' + (i + 1) + '">' + inner + '</button>' : '<div class="' + cls + (land ? ' land' : '') + '">' + inner + '</div>';
      } else {
        var on = mode === 'guide' ? v.secret && v.secret.cells.indexOf(i) >= 0 : (ans ? ans.cells.indexOf(i) >= 0 : v.sel.indexOf(i) >= 0);
        cls += on ? ' on' : '';
        if (mode === 'result' && ans && v.sel.indexOf(i) >= 0 !== (ans.cells.indexOf(i) >= 0)) cls += ' diff';
        h += interactive ? '<button class="' + cls + '" data-act="sel" data-i="' + i + '" aria-label="Case ' + (i + 1) + '"></button>' : '<div class="' + cls + '"></div>';
      }
    }
    return h + '</div>';
  }

  function resBlock(v, ctx) {
    var a = v.res.answer || {}, h = '<div class="cp-verdict ' + (v.res.ok ? 'ok' : 'ko') + '">' + (v.res.ok ? '🎯 Trouvé ! +' + v.res.pts : '💥 ' + ctx.esc(v.res.reason || 'Raté')) + '</div>';
    if (v.type === 'mots' && a.target != null) h += '<div class="cp-reveal">Le mot était <b>' + ctx.esc(v.board[a.target]) + '</b></div>';
    if (v.type === 'dessin' && a.name) h += '<div class="cp-reveal">Le dessin : <b>' + ctx.esc(a.name) + '</b>' + (a.mism != null ? ' · ' + a.mism + ' case' + (a.mism > 1 ? 's' : '') + ' d\'écart' : '') + '</div>';
    return h;
  }

  function screen(v, ctx) {
    var t = TYPE[v.type];
    var h = '<div class="cp-scr' + (v.event && v.event.type === 'wrong' ? ' shake' : '') + '"><header class="cp-head"><div class="cp-logo">LE COMPLICE</div><div class="cp-tag">' + t[0] + ' ' + t[1] + '</div><div class="cp-m">Manche <b>' + (v.idx + 1) + '</b>/' + v.total + '</div><div class="cp-sc">★ ' + v.score + '</div></header>';
    h += roles(v, ctx);
    if (v.phase === 'intro') {
      h += '<div class="cp-intro"><b>' + ctx.name(v.guide) + '</b> sait où il faut aller… et n\'a que <b>' + v.hintsMax + '</b> indices pour le dire à <b>' + ctx.name(v.partner) + '</b>.</div>';
    } else {
      h += '<div class="cp-main">' + hintsBox(v, ctx) + '<div class="cp-board">' + board(v, ctx, v.phase === 'result' ? 'result' : 'screen', v.res && v.res.answer ? v.res.answer : null) + '</div></div>';
      if (v.phase === 'play') h += '<div class="cp-foot">' + (v.guessesLeft != null ? '<span>Essais : ' + '●'.repeat(Math.max(0, v.guessesLeft)) + '<i>' + '●'.repeat(Math.max(0, 2 - v.guessesLeft)) + '</i></span>' : '<span>Le partenaire dessine…</span>') + '</div>' + timer(v);
      else h += resBlock(v, ctx);
    }
    return h + '</div>';
  }

  function pad(v, ctx) {
    var me = ctx.me && ctx.me.id, t = TYPE[v.type];
    var h = '<div class="cp-pad"><div class="cp-padtop"><span class="cp-tag">' + t[0] + ' ' + t[1] + '</span><span>Manche ' + (v.idx + 1) + '/' + v.total + '</span></div>';
    var guide = me === v.guide, partner = me === v.partner;
    if (v.over || (!guide && !partner)) return h + '<h2 class="h2 center">' + (v.over ? 'Partie terminée' : 'Regarde l\'écran principal') + '</h2></div>';
    h += '<div class="cp-badge ' + (guide ? 'g' : 'p') + '">' + (guide ? '🧭 Tu es le GUIDE' : '🔎 Tu es le PARTENAIRE') + '</div>';
    if (v.phase === 'intro') {
      h += '<p class="cp-intro sm">' + (guide ? 'Tu vas voir la cible en secret. Aide ' + ctx.name(v.partner) + ' avec tes indices limités (' + v.hintsMax + ').' : ctx.name(v.guide) + ' va te guider avec ' + v.hintsMax + ' indices. Écoute, observe, décide !') + '</p>';
    } else if (v.phase === 'result') {
      h += resBlock(v, ctx);
    } else if (guide) {
      h += '<div class="cp-p-t">Ta cible' + (v.type === 'dessin' ? ' : « ' + ctx.esc(v.secret.name) + ' »' : '') + '</div><div class="cp-board sm">' + board(v, ctx, 'guide') + '</div>';
      h += '<div class="cp-p-t">Envoie un indice <small>(' + v.hintsLeft + ' restant' + (v.hintsLeft > 1 ? 's' : '') + ' — ne dis pas la réponse !)</small></div><div class="cp-opts">';
      (v.opts || []).forEach(function (o) {
        h += '<button class="cp-opt' + (o.used ? ' used' : '') + '" data-act="hint" data-h="' + ctx.esc(o.id) + '"' + (o.used || v.hintsLeft < 1 ? ' disabled' : '') + '>' + ctx.esc(o.text) + (o.used ? ' ✓' : '') + '</button>';
      });
      h += '</div>' + timer(v);
    } else {
      h += hintsBox(v, ctx);
      h += '<div class="cp-board' + (v.type === 'mots' ? '' : ' sm') + '">' + board(v, ctx, 'partner') + '</div>';
      if (v.type === 'dessin') h += '<div class="cp-row"><button class="btn alt" data-act="clear">Effacer</button><button class="btn good" data-act="confirm">Valider mon dessin</button></div>';
      else h += '<button class="btn gold big cp-ok" data-act="confirm"' + (v.sel === null ? ' disabled' : '') + '>Valider ce choix (' + v.guessesLeft + ' essai' + (v.guessesLeft > 1 ? 's' : '') + ')</button>';
      h += timer(v);
    }
    return h + '</div>';
  }

  function resultExtra(v, ctx) {
    if (!v.history) return '';
    return '<div class="g-complice cp-hist">' + v.history.map(function (r) { return '<div class="' + (r.ok ? 'ok' : 'ko') + '"><span>' + (r.ok ? '🎯' : '✗') + '</span>' + ctx.esc(r.t) + '</div>'; }).join('') + '</div>';
  }

  window.KOMBO.games.complice = {
    howto: [
      { icon: '🧭', title: 'Un guide, une cible', text: 'Le guide voit la cible en secret sur son téléphone : un mot, une case ou un dessin.' },
      { icon: '🔘', title: 'Indices limités', text: 'Il ne peut parler qu\'avec quelques boutons d\'indices : à lui de choisir les plus malins.' },
      { icon: '🔎', title: 'Le partenaire devine', text: 'Il choisit le mot, la case ou reproduit le dessin, avec un nombre d\'essais restreint.' },
      { icon: '🔄', title: 'On échange', text: 'Les rôles alternent à chaque manche : réussissez-en assez pour gagner !' },
    ],
    screen: screen, pad: pad, resultExtra: resultExtra,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && ev.type && (!pe || pe.seq !== ev.seq)) {
          if (ev.type === 'win') { ctx.tone && ctx.tone([523, 659, 784, 1047], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz([40, 30, 40]); }
          else if (ev.type === 'hint') { ctx.tone && ctx.tone([700, 880], 0.07, 'sine', 0.08); ctx.buzz && ctx.buzz(30); }
          else { ctx.tone && ctx.tone([196, 147], 0.18, 'sawtooth', 0.09); ctx.buzz && ctx.buzz([70, 40, 90]); }
        }
      } catch (e) { /* facultatif */ }
    },
  };
})();

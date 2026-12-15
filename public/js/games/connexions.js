/* CONNEXIONS — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var VN = { lien: 'Quel lien ?', intrus: "Trouve l'intrus", groupes: 'Catégories cachées', vote: 'Vote du groupe' };
  var VI = { lien: '🔗', intrus: '🕵️', groupes: '🧩', vote: '🗳️' };
  var VH = {
    lien: 'Quel lien unit ces mots ? Plus tu attends, plus il y a de mots… mais moins de points.',
    intrus: "Un mot n'a rien à faire ici. Touche l'intrus !",
    groupes: 'Ces 8 mots forment 2 groupes de 4. Retrouve-les !',
    vote: 'Votez : la majorité décide du lien pour tout le monde.'
  };
  var LET = ['A', 'B', 'C', 'D'];
  var GC = ['#22d3c5', '#ffb21e'];

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="cx-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function head(v, ctx) {
    return '<header class="cx-head"><div class="cx-logo">CONNEXIONS</div><div class="cx-var">' + VI[v.variant] + ' ' + VN[v.variant] +
      '</div><div class="cx-round">Manche <b>' + v.round + '</b>/' + v.rounds + '</div></header>';
  }
  function hints(v) {
    var h = [];
    if (v.hint) h.push(v.hint);
    (v.hints || []).forEach(function (x, i) { h.push('Groupe ' + (i ? 'B' : 'A') + ' : ' + x); });
    if (!h.length) return '';
    return '<div class="cx-hints">' + h.map(function (x) { return '<span class="cx-hint">💡 ' + x.replace(/</g, '&lt;') + '</span>'; }).join('') + '</div>';
  }
  function words(v, ctx, opts) {
    opts = opts || {};
    var n = v.words.length, cols = n === 8 ? 4 : n >= 5 ? 3 : 2;
    var h = '<div class="cx-words c' + cols + '">';
    v.words.forEach(function (w, i) {
      var cls = 'cx-word';
      if (v.reveal && v.variant === 'intrus') cls += i === v.reveal.answer ? ' odd' : ' fine';
      if (v.reveal && v.variant === 'groupes') {
        v.reveal.groups.forEach(function (g, gi) { if (g.idx.indexOf(i) >= 0) cls += ' g' + gi; });
      }
      if (v.crossed && v.crossed.indexOf(i) >= 0) cls += ' cross';
      h += '<div class="' + cls + '" style="--i:' + i + '">' + ctx.esc(w) + '</div>';
    });
    return h + '</div>';
  }
  function strip(v, ctx) {
    var sorted = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    var done = {};
    v.answered.forEach(function (id) { done[id] = 1; });
    var h = '<div class="cx-strip">';
    sorted.forEach(function (s) {
      var g = v.gains && v.gains[s.id];
      h += '<div class="cx-pl' + (done[s.id] ? ' done' : '') + (s.on ? '' : ' off') + '">' + ctx.av(s.id, 40) + '<b>' + ctx.name(s.id) + '</b><span class="cx-sc">' + s.score + '</span>' +
        (g ? '<em class="cx-gain">+' + g + '</em>' : '') + (done[s.id] && v.phase === 'question' ? '<i class="cx-ok" aria-label="a répondu">✓</i>' : '') + '</div>';
    });
    return h + '</div>';
  }
  function options(v, ctx) {
    var h = '<div class="cx-opts">';
    v.options.forEach(function (o, i) {
      var cls = 'cx-opt';
      if (v.reveal) cls += i === v.reveal.answer ? ' right' : ' wrong';
      var cnt = v.reveal && v.reveal.counts ? '<em>' + v.reveal.counts[i] + ' 🗳️</em>' : '';
      h += '<div class="' + cls + '" style="--i:' + i + '"><b>' + LET[i] + '</b><span>' + ctx.esc(o) + '</span>' + cnt + '</div>';
    });
    return h + '</div>';
  }
  function revealBanner(v, ctx) {
    var r = v.reveal;
    if (!r) return '';
    if (v.variant === 'groupes') {
      return '<div class="cx-banner">' + r.groups.map(function (g, i) { return '<span class="cx-tag g' + i + '">' + ctx.esc(g.title) + '</span>'; }).join('') + '</div>';
    }
    var t = v.variant === 'intrus' ? ctx.esc(r.title) + ' <small>(l\'intrus venait de « ' + ctx.esc(r.oddTitle) + ' »)</small>' : ctx.esc(r.title);
    var extra = '';
    if (v.variant === 'vote') extra = r.groupOk ? '<div class="cx-verdict ok">Le groupe a trouvé !</div>' : '<div class="cx-verdict ko">Le groupe s\'est trompé…</div>';
    return '<div class="cx-banner"><span class="cx-lbl">Le lien</span><b>' + t + '</b></div>' + extra;
  }

  function screen(v, ctx) {
    if (v.over) return '<div class="cx-scr">' + head(v, ctx) + '<div class="cx-center"><div class="h1">Partie terminée</div></div>' + strip(v, ctx) + '</div>';
    var h = '<div class="cx-scr">' + head(v, ctx);
    h += '<div class="cx-body ' + v.variant + '">';
    if (v.phase === 'question') h += '<p class="cx-ask">' + VH[v.variant] + '</p>';
    h += words(v, ctx);
    if (v.options) h += options(v, ctx);
    h += hints(v) + revealBanner(v, ctx);
    h += '</div>';
    if (v.phase === 'question') h += timer(v);
    h += strip(v, ctx) + '</div>';
    return h;
  }

  /* ---------- manette ---------- */
  function padHead(v, ctx) {
    var me = v.scores.filter(function (s) { return ctx.me && s.id === ctx.me.id; })[0];
    return '<div class="cx-padhead"><span>' + VI[v.variant] + ' ' + VN[v.variant] + '</span><span>Manche ' + v.round + '/' + v.rounds + ' · <b>' + (me ? me.score : 0) + '</b> pts</span></div>';
  }
  function padWords(v, ctx) {
    var h = '<div class="cx-pw">';
    v.words.forEach(function (w) { h += '<span>' + ctx.esc(w) + '</span>'; });
    return h + '</div>';
  }
  function padReveal(v, ctx) {
    var id = ctx.me && ctx.me.id, g = (v.gains && v.gains[id]) || 0;
    var h = '<div class="cx-padres' + (g > 0 ? ' win' : '') + '"><div class="cx-big">' + (g > 0 ? '+' + g : '0') + '<small> pts</small></div>';
    if (v.reveal && v.reveal.title) h += '<div class="cx-answer">Le lien : <b>' + ctx.esc(v.reveal.title) + '</b></div>';
    if (v.reveal && v.reveal.groups) h += v.reveal.groups.map(function (gr, i) { return '<div class="cx-answer"><span class="cx-tag g' + i + '">' + ctx.esc(gr.title) + '</span></div>'; }).join('');
    if (v.variant === 'vote' && v.reveal) h += '<div class="cx-answer">' + (v.reveal.groupOk ? 'Le groupe a trouvé !' : 'Le groupe s\'est trompé.') + '</div>';
    return h + '</div><p class="muted center">Manche suivante dans un instant…</p>';
  }

  function padGroupes(v, ctx) {
    var me = v.me || {}, sel = me.sel || [], found = me.found || [];
    var foundOf = {};
    found.forEach(function (f) { f.idx.forEach(function (i) { foundOf[i] = f.g; }); });
    var h = '<div class="cx-grid">';
    v.words.forEach(function (w, i) {
      var cls = 'cx-tile';
      if (foundOf[i] !== undefined) cls += ' f g' + foundOf[i];
      else if (sel.indexOf(i) >= 0) cls += ' on';
      h += '<button class="' + cls + '" data-act="tog" data-i="' + i + '"' + (foundOf[i] !== undefined ? ' disabled' : '') + ' aria-pressed="' + (sel.indexOf(i) >= 0) + '">' + ctx.esc(w) + '</button>';
    });
    h += '</div>';
    h += '<div class="cx-found">' + found.map(function (f) { return '<span class="cx-tag g' + f.g + '">' + ctx.esc(f.title) + ' +' + f.pts + '</span>'; }).join('') + '</div>';
    h += '<button class="btn big cx-go" data-act="submit"' + (sel.length === 4 ? '' : ' disabled') + '>Valider ces 4 mots (' + sel.length + '/4)</button>';
    return h;
  }

  function pad(v, ctx) {
    var h = '<div class="cx-pad">' + padHead(v, ctx);
    if (v.over) return h + '<h2 class="h2 center cx-wait">Partie terminée</h2></div>';
    if (v.phase === 'reveal') return h + padReveal(v, ctx) + '</div>';
    var me = v.me || {};
    if (v.variant === 'groupes') {
      h += hints(v) + padGroupes(v, ctx);
    } else if (v.variant === 'intrus') {
      h += '<h2 class="h2 center cx-q">Touche l\'intrus</h2>' + hints(v) + '<div class="cx-choices">';
      v.words.forEach(function (w, i) {
        var cx = v.crossed && v.crossed.indexOf(i) >= 0;
        h += '<button class="cx-ch' + (me.mine === i ? ' mine' : '') + (cx ? ' cross' : '') + '" style="--i:' + i + '" data-act="pick" data-i="' + i + '"' + (me.mine !== null && me.mine !== undefined || cx ? ' disabled' : '') + '>' + ctx.esc(w) + '</button>';
      });
      h += '</div>';
    } else {
      h += padWords(v, ctx) + hints(v) + '<h2 class="h2 center cx-q">' + (v.variant === 'vote' ? 'Ton vote pour le lien' : 'Quel est le lien ?') + '</h2><div class="cx-choices">';
      v.options.forEach(function (o, i) {
        var lock = v.variant === 'lien' && me.mine !== null && me.mine !== undefined;
        h += '<button class="cx-ch' + (me.mine === i ? ' mine' : '') + '" style="--i:' + i + '" data-act="pick" data-i="' + i + '"' + (lock ? ' disabled' : '') + '><b>' + LET[i] + '</b>' + ctx.esc(o) + '</button>';
      });
      h += '</div>';
    }
    if (v.variant !== 'groupes' && me.mine !== null && me.mine !== undefined) h += '<p class="cx-wait center">' + (v.variant === 'vote' ? 'Vote enregistré — tu peux encore changer.' : 'Réponse envoyée ✓ — en attente des autres…') + '</p>';
    return h + timer(v) + '</div>';
  }

  window.KOMBO.games.connexions = {
    howto: [
      { icon: '🔗', title: 'Des mots, un lien', text: 'Quatre mots s\'affichent : trouve ce qui les relie.' },
      { icon: '💡', title: 'Indices progressifs', text: 'Le temps passe : de nouveaux mots et des indices apparaissent, mais les points baissent.' },
      { icon: '🕵️', title: 'Intrus et catégories', text: 'Repère l\'intrus, forme les groupes de 4 mots ou votez ensemble pour le bon lien.' },
      { icon: '🏆', title: 'Points', text: 'Plus tu réponds juste et tôt, plus tu marques. Le meilleur score gagne.' }
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        if (prev && prev.phase !== v.phase && v.phase === 'reveal') {
          var id = ctx.me && ctx.me.id, g = v.gains && v.gains[id];
          if (g > 0) { ctx.tone && ctx.tone([523, 659, 784], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz(40); }
          else if (!ctx.isScreen) { ctx.tone && ctx.tone([220], 0.2, 'sine', 0.08); }
        } else if (prev && prev.round !== v.round && !ctx.isScreen) ctx.buzz && ctx.buzz(30);
      } catch (e) { /* facultatif */ }
    }
  };
})();

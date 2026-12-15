/* LE SCÉNARIO — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var draft = '';
  var GN = { mix: 'Tous genres', aventure: 'Aventure', comedie: 'Comédie', mystere: 'Mystère', scifi: 'Science-fiction' };

  /* le texte tapé sur la manette est transmis avec le bouton « Envoyer » (data-t), sans toucher à l'app */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-sc-send]');
      if (!b) return;
      var inp = document.querySelector('.g-scenario .sc-input');
      b.dataset.t = inp ? inp.value : '';
    }, true);
    document.addEventListener('input', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('sc-input')) {
        draft = e.target.value;
        var c = document.querySelector('.g-scenario .sc-count');
        if (c) c.textContent = draft.length + '/' + (e.target.maxLength || 60);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.classList && e.target.classList.contains('sc-input')) {
        var b = document.querySelector('.g-scenario [data-sc-send]');
        if (b) { e.preventDefault(); b.click(); }
      }
    });
  }

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="sc-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function dots(v) {
    var h = '<span class="sc-dots" aria-label="Progression">';
    for (var i = 0; i < v.acts; i++) h += '<i class="' + (i + 1 < v.act ? 'done' : i + 1 === v.act ? 'cur' : '') + '"></i>';
    return h + '</span>';
  }
  function head(v) {
    return '<header class="sc-head"><div class="sc-logo">LE SCÉNARIO</div><div class="sc-act">Acte <b>' + v.act + '</b>/' + v.acts + ' · ' + v.actTitle + '</div>' + dots(v) + '</header>';
  }
  function entry(s, ctx, i, read) {
    var st = read ? ' style="--d:' + (1 + i * 2.8).toFixed(1) + 's"' : '';
    var cls = 'sc-line ' + (s.k === 'twist' ? 'twist' : s.k === 'premise' ? 'premise' : 'sent') + (read ? ' rd' : '');
    var h = '<p class="' + cls + '"' + st + '>';
    if (s.k === 'twist') h += '<span class="sc-tag">⚡ REBONDISSEMENT</span> ';
    h += ctx.esc(s.text);
    if (s.k === 's' && s.by) h += ' <span class="sc-by">— ' + ctx.name(s.by) + '</span>';
    return h + '</p>';
  }
  function book(v, ctx, n) {
    var arr = v.story;
    if (n && arr.length > n) arr = arr.slice(arr.length - n);
    var h = '<div class="sc-book">';
    if (n && v.story.length > n) h += '<p class="sc-more">…</p>';
    arr.forEach(function (s, i) { h += entry(s, ctx, i, false); });
    return h + '</div>';
  }
  function strip(v, ctx) {
    var sorted = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    var h = '<div class="sc-strip">';
    sorted.forEach(function (s) {
      h += '<div class="sc-pl' + (v.writer === s.id ? ' pen' : '') + (s.on ? '' : ' off') + '">' + ctx.av(s.id, 36) + '<b>' + ctx.name(s.id) + '</b><span>' + s.score + '</span></div>';
    });
    return h + '</div>';
  }
  function voteCards(v, ctx, withRes) {
    var h = '<div class="sc-cands">';
    v.vote && v.vote.ids.forEach(function (id, i) { h += cand(v, ctx, id, i, null); });
    return h + '</div>';
  }
  function cand(v, ctx, id, i, res) {
    var s = v.story.filter(function (x) { return x.id === id; })[0];
    if (!s) return '';
    var cls = 'sc-cand' + (res && res.winners.indexOf(id) >= 0 ? ' win' : '');
    var h = '<div class="' + cls + '" style="--i:' + i + '"><span class="sc-n">' + (i + 1) + '</span><span class="sc-ct">' + ctx.esc(s.text) + '</span>';
    if (res) h += '<span class="sc-res"><b>' + (res.counts[id] || 0) + '</b> vote' + ((res.counts[id] || 0) > 1 ? 's' : '') + (s.by ? ' · ' + ctx.name(s.by) : '') + '</span>';
    return h + '</div>';
  }

  function screen(v, ctx) {
    var h = '<div class="sc-scr">' + head(v);
    if (v.phase === 'read' || v.over) {
      h += '<div class="sc-reading"><div class="sc-title">Il était une fois…</div><div class="sc-cols">';
      v.story.forEach(function (s, i) { h += entry(s, ctx, i, v.phase === 'read'); });
      h += '</div></div>';
      if (v.phase === 'read') h += '<div class="sc-end">Lecture de l\'histoire — ' + (GN[v.genre] || '') + '</div>';
      return h + '</div>';
    }
    if (v.phase === 'write') {
      h += '<div class="sc-who"><span class="sc-pen">✍️</span>' + ctx.av(v.writer, 54) + '<b>' + ctx.name(v.writer) + '</b> écrit la suite… <small>(phrase ' + (v.inAct + 1) + '/' + v.perAct + ')</small></div>';
      h += book(v, ctx, 6) + timer(v);
    } else if (v.phase === 'vote') {
      h += '<h2 class="h2 center sc-q">Quel est le meilleur passage de cet acte ?</h2>' + voteCards(v, ctx) +
        '<div class="sc-voted"><b>' + v.vote.voted + '</b>/' + v.vote.total + ' ont voté</div>' + timer(v);
    } else {
      h += '<h2 class="h2 center sc-q">Le passage préféré du public</h2><div class="sc-cands">';
      var ids = Object.keys(v.voteResult.counts);
      ids.forEach(function (id, i) { h += cand(v, ctx, id, i, v.voteResult); });
      h += '</div>';
    }
    h += strip(v, ctx);
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function padHead(v, ctx) {
    var me = ctx.me && v.scores.filter(function (s) { return s.id === ctx.me.id; })[0];
    return '<div class="sc-padhead"><span>Acte ' + v.act + '/' + v.acts + '</span><span><b>' + (me ? me.score : 0) + '</b> pts</span></div>';
  }
  function padWrite(v, ctx) {
    var me = v.me, h = '';
    h += '<div class="sc-mine"><span class="sc-badge">À TOI D\'ÉCRIRE ✍️</span></div>' + book(v, ctx, 3);
    h += '<div class="sc-props">';
    me.props.forEach(function (t, i) {
      h += '<button class="sc-prop" style="--i:' + i + '" data-act="prop" data-i="' + i + '">' + ctx.esc(t) + '</button>';
    });
    h += '</div>';
    h += '<button class="btn alt sc-reroll" data-act="reroll"' + (me.rerolled ? ' disabled' : '') + '>🎲 Autres propositions</button>';
    h += '<div class="sc-free"><label for="sc-in">…ou écris la tienne (60 caractères max)</label><input id="sc-in" class="sc-input input" maxlength="' + v.free + '" autocomplete="off" autocapitalize="sentences" placeholder="Ta phrase" value="' + ctx.esc(draft) + '">' +
      '<div class="sc-count tiny muted">' + draft.length + '/' + v.free + '</div><button class="btn big good sc-send" data-act="free" data-sc-send="1">Envoyer ma phrase</button></div>';
    return h + timer(v);
  }
  function pad(v, ctx) {
    var me = v.me || {};
    if (!me.writer) draft = '';
    var h = '<div class="sc-pad">' + padHead(v, ctx);
    if (v.over) return h + '<h2 class="h2 center sc-wait">Fin de l\'histoire !</h2></div>';
    if (v.phase === 'write') {
      if (me.writer) h += padWrite(v, ctx);
      else h += '<div class="sc-wait center"><div class="sc-pen">✍️</div><h2 class="h2">' + ctx.name(v.writer) + ' écrit…</h2><p class="muted">Prépare-toi à voter pour le meilleur passage.</p></div>' + book(v, ctx, 3) + timer(v);
    } else if (v.phase === 'vote') {
      h += '<h2 class="h2 center">Vote pour le meilleur passage</h2><div class="sc-props">';
      v.vote.ids.forEach(function (id, i) {
        var s = v.story.filter(function (x) { return x.id === id; })[0];
        var own = me.own && me.own.indexOf(id) >= 0;
        h += '<button class="sc-prop' + (me.voted === id ? ' mine' : '') + '" style="--i:' + i + '" data-act="vote" data-s="' + id + '"' + (own ? ' disabled' : '') + '>' + ctx.esc(s.text) + (own ? ' <em>(la tienne)</em>' : '') + '</button>';
      });
      h += '</div>' + timer(v);
    } else if (v.phase === 'voted') {
      h += '<div class="sc-wait center"><h2 class="h2">Résultat du vote</h2><p class="muted">Regarde l\'écran…</p></div>';
    } else {
      h += '<div class="sc-wait center"><h2 class="h2">Lecture de l\'histoire</h2><p class="muted">Regarde l\'écran principal !</p></div>';
    }
    return h + '</div>';
  }

  function resultExtra(v, ctx) {
    var h = '<div class="g-scenario sc-final"><div class="sc-title">L\'histoire complète</div><div class="sc-cols">';
    (v.story || []).forEach(function (s, i) { h += entry(s, ctx, i, false); });
    return h + '</div></div>';
  }

  window.KOMBO.games.scenario = {
    howto: [
      { icon: '✍️', title: 'À tour de rôle', text: 'Chacun écrit la phrase suivante : choisis une proposition ou écris la tienne (60 caractères).' },
      { icon: '⚡', title: 'Rebondissements', text: 'Le jeu injecte des surprises : il faut les intégrer dans l\'histoire !' },
      { icon: '🗳️', title: 'Vote', text: 'À la fin de chaque acte, votez pour le meilleur passage (pas le vôtre).' },
      { icon: '📖', title: 'Lecture', text: 'L\'histoire finale est lue sur l\'écran, avec le nom de ses auteurs.' }
    ],
    screen: screen,
    pad: pad,
    resultExtra: resultExtra,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var last = v.story[v.story.length - 1];
        if (prev && prev.story.length !== v.story.length && last && last.k === 'twist') { ctx.tone && ctx.tone([330, 523, 262], 0.12, 'sawtooth', 0.08); }
        if (v.me && v.me.writer && (!prev || !prev.me || !prev.me.writer)) { ctx.buzz && ctx.buzz([60, 40, 60]); ctx.tone && ctx.tone([523, 659], 0.1, 'triangle', 0.1); }
        if (prev && prev.phase !== 'voted' && v.phase === 'voted') ctx.tone && ctx.tone([523, 659, 784], 0.1, 'triangle', 0.1);
      } catch (e) { /* facultatif */ }
    }
  };
})();

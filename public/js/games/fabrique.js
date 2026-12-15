/* LA FABRIQUE — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var NOTE_COL = ['#ffd23f', '#ff8fb8', '#7fe0ff', '#b6f27a', '#ffb066', '#c9a8ff'];

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="fb-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function steps(v) {
    var h = '<div class="fb-steps" aria-label="Étapes">';
    for (var i = 0; i < v.total; i++) h += '<i class="' + (i < v.idx - 1 || v.phase === 'rate' || v.phase === 'over' ? 'ok' : i === v.idx - 1 ? 'cur' : '') + '"></i>';
    return h + '</div>';
  }
  function head(v) {
    return '<header class="fb-head"><div class="fb-logo">' + v.theme.icon + ' LA FABRIQUE</div>' + steps(v) + '<div class="fb-theme">' + v.theme.name + '</div></header>';
  }
  function chips(v, ctx, doneIds) {
    var h = '<div class="fb-chips">';
    v.players.forEach(function (p) {
      var ok = doneIds && doneIds.indexOf(p.id) >= 0;
      h += '<span class="fb-chip' + (ok ? ' ok' : '') + (p.connected === false ? ' off' : '') + '">' + ctx.av(p.id, 40) + '<b>' + ctx.name(p.id) + '</b>' + (ok ? '<em>✓</em>' : '') + '</span>';
    });
    return h + '</div>';
  }

  /* la création en cours : post-its (recette, invention, plan) ou affiche */
  function creation(v, ctx, big) {
    var items = v.creation || [], title = '', h = '';
    items.forEach(function (c) { if (c.name) title = c; });
    h += '<div class="fb-creation th-' + v.theme.id + (big ? ' big' : '') + '">';
    if (title) h += '<div class="fb-ctitle">' + ctx.esc(title.text) + '</div>';
    else h += '<div class="fb-ctitle ghost">' + v.theme.icon + ' ' + ctx.esc(v.theme.name) + '</div>';
    h += '<div class="fb-notes">';
    var n = 0;
    items.forEach(function (c, i) {
      if (c.name) return;
      var by = (c.by || []).map(function (id) { return ctx.av(id, 24); }).join('');
      h += '<div class="fb-note" style="--c:' + NOTE_COL[i % NOTE_COL.length] + ';--r:' + (((i * 7) % 5) - 2) + 'deg"><small>' + ctx.esc(c.label) + '</small><b>' + ctx.esc(c.text) + '</b>' + (by ? '<span class="by">' + by + '</span>' : '') + '</div>';
      n++;
    });
    if (!n) h += '<div class="fb-empty">Votre création apparaîtra ici…</div>';
    return h + '</div></div>';
  }

  function twistBanner(v, ctx) {
    var t = v.step && v.step.twist;
    if (!t) return '';
    return '<div class="fb-twist ' + (t.fx ? 'fx' : 'rule') + '"><span class="fb-tag">' + (t.fx ? '⚡ IMPRÉVU' : '📜 CONTRAINTE') + '</span><b>' + ctx.esc(t.t) + '</b></div>';
  }

  function screen(v, ctx) {
    var h = '<div class="fb-scr ph-' + v.phase + ' th-' + v.theme.id + '">' + head(v);
    if (v.phase === 'intro') {
      h += '<div class="fb-intro"><div class="fb-bigicon">' + v.theme.icon + '</div><h1 class="fb-h1">' + ctx.esc(v.theme.name) + '</h1>' +
        '<p class="fb-lead">Vous allez créer ' + ctx.esc(v.theme.noun) + ' ensemble, en ' + v.total + ' étapes.</p>' +
        '<p class="fb-how">Chacun propose une idée depuis son téléphone, puis l\'équipe vote. Attention aux imprévus !</p>' + chips(v, ctx) + timer(v) + '</div>';
    } else if (v.phase === 'propose') {
      h += '<div class="fb-main"><div class="fb-left"><div class="fb-step">Étape ' + v.idx + ' / ' + v.total + '</div><h2 class="fb-h2' + (v.step.name ? ' nm' : '') + '">' + ctx.esc(v.step.label) + '</h2>' + twistBanner(v, ctx) +
        '<div class="fb-wait"><b>' + v.done.length + '</b>/' + v.players.filter(function (p) { return p.connected !== false; }).length + ' ont proposé</div>' + chips(v, ctx, v.done) + timer(v) + '</div><div class="fb-right">' + creation(v, ctx, false) + '</div></div>';
    } else if (v.phase === 'vote') {
      h += '<div class="fb-main vote"><div class="fb-step">Étape ' + v.idx + ' · ' + ctx.esc(v.step.label) + '</div><h2 class="fb-h2">' + (v.step.twist && !v.step.twist.fx ? 'Laquelle respecte le mieux la contrainte ?' : 'Votez pour la meilleure idée !') + '</h2>' + twistBanner(v, ctx) + '<div class="fb-props n' + v.proposals.length + '">';
      v.proposals.forEach(function (p, i) {
        h += '<div class="fb-prop" style="--i:' + i + ';--c:' + NOTE_COL[i % NOTE_COL.length] + '"><i>' + String.fromCharCode(65 + (i % 26)) + '</i><span>' + ctx.esc(p.text) + '</span></div>';
      });
      h += '</div>' + chips(v, ctx, v.voted) + timer(v) + '</div>';
    } else if (v.phase === 'reveal') {
      h += '<div class="fb-main vote"><div class="fb-step">Étape ' + v.idx + ' · ' + ctx.esc(v.step.label) + '</div><h2 class="fb-h2">Retenu !</h2><div class="fb-props n' + v.proposals.length + '">';
      v.proposals.forEach(function (p, i) {
        h += '<div class="fb-prop' + (p.won ? ' won' : ' lost') + '" style="--i:' + i + ';--c:' + NOTE_COL[i % NOTE_COL.length] + '"><i>' + (p.won ? '★' : String.fromCharCode(65 + (i % 26))) + '</i><span>' + ctx.esc(p.text) + '</span>' +
          '<div class="by">' + (p.by.length ? p.by.map(function (id) { return ctx.av(id, 30); }).join('') : '<small>le hasard</small>') + '<em>' + p.votes + ' vote' + (p.votes > 1 ? 's' : '') + '</em></div></div>';
      });
      h += '</div></div>';
    } else if (v.phase === 'rate') {
      h += '<div class="fb-main rate"><h2 class="fb-h2">Voici votre chef-d\'œuvre !</h2>' + creation(v, ctx, true) + '<p class="fb-lead">Notez-le sur votre téléphone</p>' + chips(v, ctx, v.rated) + timer(v) + '</div>';
    }
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function padTop(v) { return '<div class="fb-padtop"><span>' + v.theme.icon + ' Étape <b>' + v.idx + '</b>/' + v.total + '</span><span class="fb-pill">' + v.theme.name + '</span></div>'; }

  function pad(v, ctx) {
    var h = '<div class="fb-pad th-' + v.theme.id + '">';
    if (!v.me) return h + '<h2 class="h2 center">' + (v.over ? 'Partie terminée' : 'Regarde l\'écran principal') + '</h2></div>';
    if (v.phase === 'intro') {
      h += '<div class="fb-pcenter"><div class="fb-bigicon">' + v.theme.icon + '</div><h2 class="fb-h2">' + ctx.esc(v.theme.name) + '</h2><p class="muted center">Prépare tes idées : première étape « ' + ctx.esc(v.firstLabel || '') + ' ».</p></div>' + timer(v);
    } else if (v.phase === 'propose') {
      var me = v.me;
      h += padTop(v) + '<h2 class="fb-h2 sm">' + ctx.esc(v.step.label) + '</h2>' + twistBanner(v, ctx);
      h += '<div class="fb-sl">Ta main : touche une carte pour la proposer</div><div class="fb-hand">';
      me.hand.forEach(function (c, i) {
        var sel = me.mineK === c.k;
        h += '<button class="fb-card' + (sel ? ' mine' : '') + '" style="--i:' + i + '" data-act="prop" data-k="' + c.k + '"' + (sel && me.mineM != null ? ' data-m="' + me.mineM + '"' : '') + ' aria-pressed="' + sel + '">' + ctx.esc(c.text) + (sel ? '<em>✓</em>' : '') + '</button>';
      });
      h += '</div>';
      if (me.mods && me.mods.length) {
        h += '<div class="fb-sl">Petit plus facultatif (après avoir choisi une carte)</div><div class="fb-mods">';
        me.mods.forEach(function (m) {
          var on = me.mineM === m.i;
          h += '<button class="fb-mod' + (on ? ' on' : '') + '" data-act="prop" data-m="' + (on ? '' : m.i) + '"' + (me.mineK == null ? ' disabled' : '') + '>' + ctx.esc(m.t) + '</button>';
        });
        h += '</div>';
      }
      h += '<div class="fb-mine">' + (me.mine ? 'Ta proposition : <b>' + ctx.esc(me.mine) + '</b> (tu peux la changer)' : 'Pas encore de proposition') + '</div>' + timer(v);
    } else if (v.phase === 'vote') {
      h += padTop(v) + '<h2 class="fb-h2 sm">' + (v.step.twist && !v.step.twist.fx ? 'Qui respecte la contrainte ?' : 'Vote pour la meilleure idée') + '</h2>' + twistBanner(v, ctx) + '<div class="fb-vlist">';
      v.proposals.forEach(function (p, i) {
        var own = v.me.mineIds.indexOf(p.id) >= 0, sel = v.me.vote === p.id;
        h += '<button class="fb-vote' + (sel ? ' mine' : '') + (own ? ' own' : '') + '" style="--c:' + NOTE_COL[i % NOTE_COL.length] + '" data-act="vote" data-i="' + p.id + '"' + (own ? ' disabled' : '') + ' aria-pressed="' + sel + '"><i>' + String.fromCharCode(65 + (i % 26)) + '</i><span>' + ctx.esc(p.text) + '</span>' + (own ? '<small>ton idée</small>' : '') + (sel ? '<em>✓</em>' : '') + '</button>';
      });
      h += '</div>' + timer(v);
    } else if (v.phase === 'reveal') {
      var w = v.proposals.filter(function (p) { return p.won; });
      h += padTop(v) + '<div class="fb-pcenter"><div class="fb-bigicon">🏆</div>' + w.map(function (p) { return '<h2 class="fb-h2">' + ctx.esc(p.text) + '</h2>'; }).join('') + '<p class="muted center">Regarde l\'écran !</p></div>';
    } else if (v.phase === 'rate') {
      h += '<h2 class="fb-h2 center">Ta note pour la création</h2><div class="fb-rate">';
      for (var n = 1; n <= 5; n++) h += '<button class="fb-star' + (v.me.rating >= n ? ' on' : '') + '" data-act="rate" data-n="' + n + '" aria-label="' + n + ' sur 5">★</button>';
      h += '</div><p class="muted center">' + (v.me.rating ? 'Merci ! Tu peux changer ta note.' : 'Touche une étoile.') + '</p>' + timer(v);
    } else h += '<h2 class="h2 center">Partie terminée</h2>';
    return h + '</div>';
  }

  window.KOMBO.games.fabrique = {
    howto: [
      { icon: '🃏', title: 'Ta main d\'idées', text: 'À chaque étape, choisis une carte parmi ta main privée et ajoute un petit plus si tu veux.' },
      { icon: '🗳️', title: 'On vote', text: 'Les idées s\'affichent sans nom : l\'équipe vote pour la meilleure, sauf pour la sienne !' },
      { icon: '⚡', title: 'Imprévus', text: 'Temps divisé, trois mots max, échange de mains… les imprévus tombent en cours de route.' },
      { icon: '🎨', title: 'Chef-d\'œuvre', text: 'Les idées gagnantes s\'assemblent : donnez un nom à votre création puis notez-la !' },
    ],
    screen: screen,
    pad: pad,
    resultExtra: function (v, ctx) {
      if (!v || !v.creation || !v.theme) return '';
      return '<div class="fb-scr th-' + v.theme.id + ' fb-final">' + creation(v, ctx, true) + '</div>';
    },
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && (!pe || ev.seq !== pe.seq)) {
          if (ev.type === 'twist') { ctx.tone && ctx.tone([330, 220, 440], 0.12, 'square', 0.08); ctx.buzz && ctx.buzz([60, 40, 60]); }
          else if (ev.type === 'win') { ctx.tone && ctx.tone([523, 659, 784], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz(40); }
          else if (ev.type === 'vote' || ev.type === 'step') { ctx.tone && ctx.tone([440, 554], 0.08, 'sine', 0.08); }
          else if (ev.type === 'over') { ctx.tone && ctx.tone([523, 659, 784, 1047], 0.14, 'triangle', 0.12); }
        }
      } catch (e) { /* sons facultatifs */ }
    },
  };
})();

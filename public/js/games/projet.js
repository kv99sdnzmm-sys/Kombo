/* PROJET IMPOSSIBLE — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var draft = '';

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-pj-send]');
      if (!b) return;
      var inp = document.querySelector('.g-projet .pj-input');
      b.dataset.t = inp ? inp.value : '';
    }, true);
    document.addEventListener('input', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('pj-input')) {
        draft = e.target.value;
        var c = document.querySelector('.g-projet .pj-count');
        if (c) c.textContent = draft.length + '/' + (e.target.maxLength || 50);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.classList && e.target.classList.contains('pj-input')) {
        var b = document.querySelector('.g-projet [data-pj-send]');
        if (b) { e.preventDefault(); b.click(); }
      }
    });
  }

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="pj-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function head(v) {
    var h = '<header class="pj-head"><div class="pj-logo">PROJET IMPOSSIBLE</div>';
    if (v.slot) {
      h += '<div class="pj-prog">';
      for (var i = 1; i <= v.slot.n; i++) h += '<i class="' + (i < v.slot.i ? 'done' : i === v.slot.i ? 'cur' : '') + '"></i>';
      h += '</div>';
    }
    return h + '</header>';
  }
  function briefBar(v) { return '<div class="pj-briefbar"><span>📋</span> ' + v.brief.replace(/</g, '&lt;') + '</div>'; }
  function rail(v, ctx) {
    if (!v.elements.length) return '';
    var h = '<div class="pj-rail">';
    v.elements.forEach(function (e, i) {
      h += '<div class="pj-el" style="--i:' + i + '"><small>' + e.icon + ' ' + ctx.esc(e.label) + '</small><b>' + ctx.esc(e.text) + '</b></div>';
    });
    return h + '</div>';
  }
  function strip(v, ctx, sent) {
    var sorted = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    var h = '<div class="pj-strip">';
    sorted.forEach(function (s) {
      var done = sent && sent.indexOf(s.id) >= 0;
      h += '<div class="pj-pl' + (done ? ' done' : '') + (s.on ? '' : ' off') + '">' + ctx.av(s.id, 34) + '<b>' + ctx.name(s.id) + '</b><span>' + s.score + '</span>' + (done ? '<i aria-label="a proposé">✓</i>' : '') + '</div>';
    });
    return h + '</div>';
  }

  function present(v, ctx) {
    var p = v.project, n = v.elements.length, T = 1.4;
    var h = '<div class="pj-present"><div class="pj-pname">« ' + ctx.esc(p.name) + ' »</div><div class="pj-pbrief">' + v.brief.replace(/</g, '&lt;') + '</div><div class="pj-els">';
    v.elements.forEach(function (e, i) {
      h += '<div class="pj-pel" style="--d:' + (0.8 + i * T).toFixed(1) + 's"><small>' + e.icon + ' ' + ctx.esc(e.label) + '</small><b>' + ctx.esc(e.text) + '</b>' + (e.by ? '<em>' + ctx.name(e.by) + '</em>' : '') + '</div>';
    });
    var t0 = 0.8 + n * T + 0.6;
    h += '</div><div class="pj-meter" style="--d:' + t0.toFixed(1) + 's;--v:' + p.feas + '"><div class="pj-mlabel">FAISABILITÉ</div><div class="pj-mbar"><i></i></div><div class="pj-mval">' + p.feas + ' %</div></div>';
    h += '<div class="pj-verdict" style="--d:' + (t0 + 1.8).toFixed(1) + 's">' + ctx.esc(p.verdict) + '</div>';
    h += '<div class="pj-report">';
    p.report.forEach(function (r, i) {
      h += '<div class="pj-rep ' + (r.ok ? 'ok' : 'ko') + '" style="--d:' + (t0 + 3 + i * 0.9).toFixed(1) + 's"><span>' + ctx.av(r.id, 28) + '</span><span>' + r.icon + ' ' + ctx.name(r.id) + ' : « ' + ctx.esc(r.text) + ' »</span><b>' + (r.ok ? '✓ respectée' : '✗ ignorée') + '</b></div>';
    });
    return h + '</div></div>';
  }

  function screen(v, ctx) {
    var h = '<div class="pj-scr">' + head(v);
    if (v.phase === 'brief') {
      h += '<div class="pj-bigbrief"><div class="pj-kicker">Le brief impossible</div><div class="pj-btext">' + v.brief.replace(/</g, '&lt;') + '</div>' +
        '<p class="pj-hint">🤫 Chacun reçoit en secret une contrainte absurde sur son téléphone. Regardez-la, et gardez-la pour vous !</p></div>' + timer(v) + strip(v, ctx);
    } else if (v.phase === 'propose') {
      h += briefBar(v) + '<div class="pj-slot"><span class="pj-sicon">' + v.slot.icon + '</span><div><small>Rubrique ' + v.slot.i + '/' + v.slot.n + '</small><h2>' + ctx.esc(v.slot.label) + '</h2></div></div>' +
        '<p class="pj-hint center">Proposez un élément depuis votre téléphone : carte ou idée libre.</p>' + rail(v, ctx) + timer(v) + strip(v, ctx, v.sent);
    } else if (v.phase === 'vote') {
      h += briefBar(v) + '<h2 class="h2 center pj-q">' + v.slot.icon + ' ' + ctx.esc(v.slot.label) + ' : votez pour la meilleure idée</h2><div class="pj-cands">';
      v.vote.options.forEach(function (o, i) { h += '<div class="pj-cand" style="--i:' + i + '"><span class="pj-n">' + (i + 1) + '</span>' + ctx.esc(o.text) + '</div>'; });
      h += '</div><div class="pj-voted"><b>' + v.vote.voted + '</b>/' + v.vote.total + ' ont voté</div>' + timer(v) + strip(v, ctx);
    } else if (v.phase === 'chosen') {
      var c = v.chosen;
      h += briefBar(v) + '<div class="pj-win"><small>' + v.slot.icon + ' ' + ctx.esc(v.slot.label) + ' — retenu :</small><div class="pj-wt">' + ctx.esc(c.text) + '</div>' +
        '<div class="pj-wby">' + (c.by ? 'proposé par ' + ctx.name(c.by) + ' · ' + c.votes + ' vote' + (c.votes > 1 ? 's' : '') : 'tiré au sort par le jeu') + '</div></div><div class="pj-others">';
      c.props.forEach(function (q) { if (q.id !== c.winId) h += '<span class="pj-oth">' + ctx.esc(q.text) + ' <em>' + (q.by ? ctx.name(q.by) : '') + ' · ' + q.votes + '</em></span>'; });
      h += '</div>' + rail(v, ctx) + strip(v, ctx);
    } else {
      h += present(v, ctx);
    }
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function consBlock(v, ctx, big) {
    var me = v.me;
    if (!me || !me.cons || !me.cons.length) return '';
    var h = '<div class="pj-cons' + (big ? ' big' : '') + '"><div class="pj-ck">🤫 TA CONTRAINTE SECRÈTE</div>';
    me.cons.forEach(function (c) { h += '<div class="pj-con"><span>' + c.icon + '</span><b>' + ctx.esc(c.text) + '</b></div>'; });
    return h + '</div>';
  }
  function pad(v, ctx) {
    if (v.phase !== 'propose') draft = '';
    var me = v.me || {};
    var h = '<div class="pj-pad">';
    if (v.over) return h + '<div class="pj-wait center"><h2 class="h2">Projet présenté !</h2>' + (v.project ? '<p class="muted">« ' + ctx.esc(v.project.name) + ' » — faisabilité ' + v.project.feas + ' %</p>' : '') + '</div></div>';
    if (v.phase === 'brief') {
      h += '<div class="pj-kicker center">Le brief</div><div class="pj-padbrief">' + v.brief.replace(/</g, '&lt;') + '</div>' + consBlock(v, ctx, true) +
        '<p class="muted center">Fais respecter ta contrainte dans le projet… discrètement.</p>' + timer(v);
    } else if (v.phase === 'propose') {
      h += '<div class="pj-padslot">' + v.slot.icon + ' <b>' + ctx.esc(v.slot.label) + '</b> <small>' + v.slot.i + '/' + v.slot.n + '</small></div>' + consBlock(v, ctx, false);
      if (me.sent) h += '<div class="pj-sent">✓ Proposé : <b>' + ctx.esc(me.sent) + '</b><small> (tu peux changer)</small></div>';
      h += '<div class="pj-cards">';
      (me.cards || []).forEach(function (t, i) {
        h += '<button class="pj-card' + (me.sent === t ? ' mine' : '') + '" style="--i:' + i + '" data-act="card" data-i="' + i + '">' + ctx.esc(t) + '</button>';
      });
      h += '</div><div class="pj-free"><label for="pj-in">…ou ton idée (' + v.free + ' caractères max)</label><input id="pj-in" class="pj-input input" maxlength="' + v.free + '" autocomplete="off" placeholder="Ton idée" value="' + ctx.esc(draft) + '">' +
        '<div class="pj-count tiny muted">' + draft.length + '/' + v.free + '</div><button class="btn big good" data-act="free" data-pj-send="1">Proposer mon idée</button></div>' + timer(v);
    } else if (v.phase === 'vote') {
      h += '<h2 class="h2 center">Vote pour la meilleure idée</h2>' + consBlock(v, ctx, false) + '<div class="pj-cards">';
      v.vote.options.forEach(function (o, i) {
        var own = me.own === o.id;
        h += '<button class="pj-card' + (me.voted === o.id ? ' mine' : '') + '" style="--i:' + i + '" data-act="vote" data-q="' + o.id + '"' + (own ? ' disabled' : '') + '>' + ctx.esc(o.text) + (own ? ' <em>(la tienne)</em>' : '') + '</button>';
      });
      h += '</div>' + timer(v);
    } else if (v.phase === 'chosen') {
      h += '<div class="pj-wait center"><div class="pj-kicker">Retenu</div><h2 class="h2">' + ctx.esc(v.chosen.text) + '</h2><p class="muted">' + (v.chosen.by ? 'par ' + ctx.name(v.chosen.by) : 'tiré au sort') + '</p></div>' + consBlock(v, ctx, false);
    } else {
      h += '<div class="pj-wait center"><h2 class="h2">Présentation du projet</h2><p class="muted">Regarde l\'écran : ta contrainte va être révélée…</p></div>';
    }
    return h + '</div>';
  }

  window.KOMBO.games.projet = {
    howto: [
      { icon: '📋', title: 'Un brief absurde', text: 'Le jeu tire une mission impossible que toute l\'équipe doit réaliser.' },
      { icon: '🤫', title: 'Contrainte secrète', text: 'Chacun reçoit en secret une contrainte absurde à faire respecter dans le projet.' },
      { icon: '💡', title: 'Idées et votes', text: 'Pour chaque rubrique, tout le monde propose un élément, puis on vote pour le meilleur.' },
      { icon: '🎤', title: 'Présentation', text: 'Le projet est présenté avec son score de faisabilité, et les contraintes sont révélées.' }
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        if (prev && prev.phase !== v.phase) {
          if (v.phase === 'brief' || v.phase === 'propose') ctx.buzz && !ctx.isScreen && ctx.buzz(35);
          if (v.phase === 'chosen') ctx.tone && ctx.tone([523, 659, 784], 0.1, 'triangle', 0.1);
          if (v.phase === 'present') ctx.tone && ctx.tone([392, 523, 659, 784], 0.14, 'triangle', 0.1);
        }
      } catch (e) { /* facultatif */ }
    }
  };
})();

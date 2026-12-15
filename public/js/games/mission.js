/* LA MISSION — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var TYPE_ICON = { code: '🔐', phrase: '🧩', order: '🔢', quiz: '💡', sync: '🤝' };

  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="ms-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function hearts(v) {
    var h = '<div class="ms-lives" role="img" aria-label="Vies : ' + v.lives + ' sur ' + v.maxLives + '">';
    for (var i = 0; i < v.maxLives; i++) h += '<span class="' + (i < v.lives ? 'on' : 'off') + '">♥</span>';
    return h + '</div>';
  }
  function pips(v) {
    var h = '<div class="ms-pips" aria-label="Progression des missions">';
    for (var i = 0; i < v.total; i++) {
      var r = v.results[i], c = r ? (r.ok ? 'ok' : 'ko') : (i === v.idx - 1 ? 'cur' : '');
      h += '<i class="' + c + '">' + (r ? (r.ok ? '✓' : '✕') : '') + '</i>';
    }
    return h + '</div>';
  }
  function stars(n, max) {
    var h = '<span class="ms-stars" aria-label="' + n + ' étoiles sur ' + max + '">';
    for (var i = 0; i < max; i++) h += '<b class="' + (i < n ? 'on' : '') + '">★</b>';
    return h + '</span>';
  }
  function head(v) {
    return '<header class="ms-head"><div class="ms-logo">LA MISSION</div>' + pips(v) +
      '<div class="ms-hr"><span class="ms-score">★ ' + v.stars + '</span>' + hearts(v) + '</div></header>';
  }

  function chips(v, ctx, readyIds) {
    var h = '<div class="ms-chips">';
    (v.players || []).forEach(function (p) {
      var ok = readyIds && readyIds.indexOf(p.id) >= 0;
      h += '<span class="ms-chip' + (ok ? ' ok' : '') + (p.connected === false ? ' off' : '') + '">' + ctx.av(p.id, 44) + '<b>' + ctx.name(p.id) + '</b>' + (ok ? '<em>✓</em>' : '') + '</span>';
    });
    return h + '</div>';
  }

  /* ---------- widgets écran ---------- */
  function widget(v, ctx) {
    var m = v.mission, p = v.pub || {}, h = '';
    if (m.type === 'code') {
      h = '<div class="ms-code">';
      for (var i = 0; i < p.len; i++) h += '<span class="ms-slot' + (i < p.entered.length ? ' f' : '') + '">' + (i < p.entered.length ? p.entered[i] : '') + '</span>';
      h += '</div><div class="ms-sub">Chacun détient quelques chiffres — qui tapera le code ?</div>';
    } else if (m.type === 'phrase') {
      h = '<div class="ms-cat">' + ctx.esc(p.cat) + '</div><div class="ms-phrase">';
      for (var j = 0; j < p.slots; j++) h += '<span class="ms-frag' + (j < p.placed.length ? ' f' : '') + '">' + (j < p.placed.length ? ctx.esc(p.placed[j]) : '<u></u>') + '</span>';
      h += '</div>';
    } else if (m.type === 'order') {
      h = '<div class="ms-nums">';
      for (var k = 0; k < p.total; k++) h += '<span class="ms-num' + (k < p.played.length ? ' f' : '') + '">' + (k < p.played.length ? p.played[k] : '?') + '</span>';
      h += '</div><div class="ms-sub">' + p.played.length + ' / ' + p.total + ' nombres joués</div>';
    } else if (m.type === 'quiz') {
      h = '<div class="ms-q">' + ctx.esc(p.q) + '</div><div class="ms-choices">';
      p.choices.forEach(function (c, i) {
        h += '<div class="ms-choice' + (p.struck.indexOf(i) >= 0 ? ' struck' : '') + '"><i>' + 'ABCD'.charAt(i) + '</i><span>' + ctx.esc(c) + '</span>' + (p.counts[i] ? '<em>' + p.counts[i] + '</em>' : '') + '</div>';
      });
      h += '</div><div class="ms-sub">' + p.voted + ' / ' + p.eligible + ' ont choisi — la réponse part quand tous sont d\'accord</div>';
    } else {
      h = '<div class="ms-sync">';
      for (var r = 0; r < p.need; r++) h += '<span class="ms-ring' + (r < p.rounds ? ' f' : '') + '"></span>';
      h += '</div><div class="ms-sub">' + (p.active ? p.taps + ' / ' + p.conn + ' ont tapé — vite !' : 'Comptez « 3, 2, 1, TAP ! » à voix haute') + '</div>';
    }
    return '<div class="ms-widget">' + h + '</div>';
  }

  function screen(v, ctx) {
    if (!v.mission) return '<div class="ms-scr">' + head(v) + '</div>';
    var m = v.mission, h = '<div class="ms-scr ph-' + v.phase + '">' + head(v);
    if (v.phase === 'brief') {
      h += '<div class="ms-brief"><div class="ms-bicon">' + m.icon + '</div><div class="ms-bnum">MISSION ' + v.idx + ' / ' + v.total + ' · ' + ctx.esc(m.label) + '</div>' +
        '<h1 class="ms-btitle">' + ctx.esc(m.title) + '</h1><p class="ms-bintro">' + ctx.esc(m.intro) + '</p>' +
        '<p class="ms-goal">' + ctx.esc(m.goal) + '</p>' +
        '<div class="ms-warn">Lisez votre CONTRAINTE secrète sur votre téléphone, puis touchez « Prêt ». Ne la révélez pas !</div>' +
        '<div class="ms-ready"><b>' + v.brief.ready + '</b>/' + v.brief.total + ' prêts</div>' + chips(v, ctx, v.brief.readyIds) + timer(v) + '</div>';
    } else if (v.phase === 'play') {
      h += '<div class="ms-play"><div class="ms-ptop"><span class="ms-ptype">' + m.icon + ' ' + ctx.esc(m.label) + '</span><span class="ms-ptitle">' + ctx.esc(m.title) + '</span>' +
        (v.errors ? '<span class="ms-err">⚠ ' + v.errors + ' erreur' + (v.errors > 1 ? 's' : '') + '</span>' : '') + '</div>' +
        widget(v, ctx) + timer(v) + chips(v, ctx) + '</div>';
    } else if (v.phase === 'done') {
      var o = v.outcome;
      h += '<div class="ms-done ' + (o.ok ? 'ok' : 'ko') + '"><div class="ms-verdict">' + (o.ok ? 'MISSION RÉUSSIE' : 'MISSION RATÉE') + '</div>' + (o.ok ? stars(o.stars, 3) : '') +
        (o.solution ? '<div class="ms-sol"><span>' + (o.ok ? 'La solution' : 'Il fallait trouver') + '</span><b>' + ctx.esc(o.solution) + '</b></div>' : '') +
        '<div class="ms-reveal">';
      o.reveal.forEach(function (r) {
        h += '<div class="ms-rv">' + ctx.av(r.id, 40) + '<div><b>' + ctx.name(r.id) + '</b><span>' + r.verbal.icon + ' ' + ctx.esc(r.verbal.name) + (r.mech ? ' · ' + r.mech.icon + ' ' + ctx.esc(r.mech.name) : '') + '</span></div></div>';
      });
      h += '</div>' + timer(v) + '</div>';
    }
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function roleCards(me, compact) {
    var h = '<div class="ms-roles' + (compact ? ' sm' : '') + '">';
    [me.verbal, me.mech].forEach(function (r, i) {
      if (!r) return;
      h += '<div class="ms-role ' + (i ? 'mech' : 'verbal') + '"><span class="ms-ri" aria-hidden="true">' + r.icon + '</span><div><b>' + (i ? 'Contrainte réelle · ' : 'Ta contrainte · ') + r.name + '</b>' +
        (compact ? '' : '<p>' + r.text + '</p>') + '</div></div>';
    });
    return h + '</div>';
  }
  function padTop(v) {
    return '<div class="ms-padtop"><span>Mission <b>' + v.idx + '</b>/' + v.total + '</span>' + hearts(v) + '</div>';
  }
  function dis(me) { return me.can === false ? ' disabled' : ''; }

  function secretBlock(v, ctx) {
    var me = v.me, s = me.secret, t = v.mission.type, h = '';
    if (t === 'sync') return '';
    if (me.hidden) {
      return '<div class="ms-secret hid"><p>Ton indice est caché.</p><button class="btn ms-peek" data-act="peek">🔦 Voir (3 s)</button></div>';
    }
    if (me.peekUntil) h += '<div class="tbar ms-peekbar" data-end="' + me.peekUntil + '" data-dur="3000"><i></i></div>';
    if (!s || s.kind === 'none') return '<div class="ms-secret none">' + h + '<p>Tu n\'as pas d\'indice cette fois : écoute les autres et aide-les à décider.</p></div>';
    if (s.kind === 'code') {
      h += '<div class="ms-sl">Tes chiffres secrets</div><div class="ms-digs">';
      s.items.forEach(function (it) { h += '<span class="ms-dig"><small>n°' + it.i + '</small><b>' + it.d + '</b></span>'; });
      h += '</div>';
    } else if (s.kind === 'quiz') {
      h += '<div class="ms-sl">Ton indice secret</div>';
      s.hints.forEach(function (x) { h += '<div class="ms-hint">' + ctx.esc(x.t) + '</div>'; });
    }
    return '<div class="ms-secret">' + h + '</div>';
  }

  function keypad(me) {
    var h = '<div class="ms-keys">';
    for (var i = 1; i <= 9; i++) h += '<button class="ms-k" data-act="digit" data-d="' + i + '"' + dis(me) + '>' + i + '</button>';
    h += '<button class="ms-k alt" data-act="del" aria-label="Effacer"' + dis(me) + '>⌫</button><button class="ms-k" data-act="digit" data-d="0"' + dis(me) + '>0</button><span></span></div>';
    return h;
  }

  function padPlay(v, ctx) {
    var me = v.me, t = v.mission.type, p = v.pub || {}, s = me.secret, h = '';
    h += padTop(v) + roleCards(me, true) + timer(v);
    if (me.can === false && (t === 'code' || t === 'quiz')) h += '<div class="ms-block">' + ctx.esc(me.blockMsg) + '</div>';
    else if (me.cdUntil) h += '<div class="ms-cd">⏳ Prudent : 1 action toutes les 6 s</div>';
    h += secretBlock(v, ctx);
    if (t === 'code') {
      h += '<div class="ms-entry">';
      for (var i = 0; i < p.len; i++) h += '<span class="' + (i < p.entered.length ? 'f' : '') + '">' + (i < p.entered.length ? p.entered[i] : '·') + '</span>';
      h += '</div>' + keypad(me);
    } else if (t === 'phrase') {
      h += '<div class="ms-sl">' + ctx.esc((p.cat || '')) + ' · ' + p.placed.length + '/' + p.slots + ' morceaux posés</div>';
      if (s && s.frags) {
        h += '<div class="ms-list">';
        s.frags.forEach(function (f) { h += '<button class="ms-big' + (f.done ? ' done' : '') + '" data-act="frag" data-i="' + f.i + '"' + (f.done ? ' disabled' : '') + '>' + ctx.esc(f.t) + '</button>'; });
        h += '</div>';
      }
    } else if (t === 'order') {
      h += '<div class="ms-sl">Joués : ' + (p.played.length ? p.played.join(' · ') : 'aucun') + '</div>';
      if (s && s.nums) {
        h += '<div class="ms-list nums">';
        s.nums.forEach(function (n) { h += '<button class="ms-big num' + (n.done ? ' done' : '') + '" data-act="num" data-v="' + n.v + '"' + (n.done ? ' disabled' : '') + '>' + n.v + '</button>'; });
        h += '</div>';
      }
    } else if (t === 'quiz') {
      h += '<div class="ms-q sm">' + ctx.esc(p.q) + '</div><div class="ms-qopts">';
      p.choices.forEach(function (c, i) {
        var st = p.struck.indexOf(i) >= 0;
        h += '<button class="ms-opt' + (me.pick === i ? ' mine' : '') + (st ? ' struck' : '') + '" data-act="pick" data-i="' + i + '"' + (st || me.can === false ? ' disabled' : '') + ' aria-pressed="' + (me.pick === i) + '"><i>' + 'ABCD'.charAt(i) + '</i>' + ctx.esc(c) + (p.counts[i] ? '<em>' + p.counts[i] + '</em>' : '') + '</button>';
      });
      h += '</div>';
    } else {
      h += '<div class="ms-syncinfo">Manche ' + Math.min(p.need, p.rounds + 1) + ' / ' + p.need + '</div>' +
        '<button class="ms-tap' + (me.tapped ? ' on' : '') + '" data-act="tap" aria-label="Taper">TAP !</button>' +
        '<div class="ms-sub">Comptez ensemble à voix haute, puis tapez TOUS en même temps (moins d\'une seconde d\'écart).</div>';
    }
    return h;
  }

  function pad(v, ctx) {
    var h = '<div class="ms-pad">';
    if (!v.mission || !v.me) {
      return h + '<div class="ms-padtop"><span>Mission</span></div><h2 class="h2 center">' + (v.over ? 'Partie terminée' : 'Regarde l\'écran principal') + '</h2></div>';
    }
    if (v.phase === 'brief') {
      h += padTop(v) + '<div class="ms-bnum">MISSION ' + v.idx + ' · ' + ctx.esc(v.mission.label) + '</div><h2 class="ms-ptitle2">' + ctx.esc(v.mission.title) + '</h2>' +
        roleCards(v.me, false) + '<p class="muted center tiny">Secret ! Ne montre pas ton écran. ' + ctx.esc(v.mission.goal) + '</p>' +
        '<button class="btn ms-go" data-act="ready"' + (v.me.ready ? ' disabled' : '') + '>' + (v.me.ready ? 'En attente des autres… (' + v.brief.ready + '/' + v.brief.total + ')' : 'Prêt !') + '</button>' + timer(v);
    } else if (v.phase === 'play') {
      h += padPlay(v, ctx);
    } else if (v.phase === 'done') {
      h += padTop(v) + '<div class="ms-padverdict ' + (v.outcome.ok ? 'ok' : 'ko') + '">' + (v.outcome.ok ? '✓ Réussie' : '✕ Ratée') + '</div>' +
        (v.outcome.ok ? stars(v.outcome.stars, 3) : '') + '<p class="muted center">Regarde l\'écran : les contraintes sont révélées !</p>';
    } else h += '<h2 class="h2 center">Partie terminée</h2>';
    return h + '</div>';
  }

  window.KOMBO.games.mission = {
    howto: [
      { icon: '🕵️', title: 'Une contrainte secrète', text: 'Chaque mission, tu reçois une contrainte privée : parler en chiffres, chuchoter, ne rien toucher…' },
      { icon: '🧩', title: 'Chacun sa pièce', text: 'Code, phrase brisée, nombres, quiz : personne ne détient toute la solution.' },
      { icon: '⏱️', title: 'Contre la montre', text: 'Parlez, tapez sur vos téléphones et réussissez avant la fin du temps : chaque erreur coûte des secondes.' },
      { icon: '⭐', title: 'Vies et étoiles', text: 'Une mission ratée coûte une vie. Finissez toutes les missions avec le plus d\'étoiles possible !' },
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && (!pe || ev.seq !== pe.seq) && ev.type) {
          if (ev.type === 'ok' || ev.type === 'win') { ctx.tone && ctx.tone([523, 659, 784], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz(30); }
          else if (ev.type === 'bad' || ev.type === 'fail' || ev.type === 'defeat') { ctx.tone && ctx.tone([196, 147], 0.18, 'sawtooth', 0.1); ctx.buzz && ctx.buzz([80, 40, 100]); }
          else if (ev.type === 'go') { ctx.tone && ctx.tone([440, 660], 0.1, 'square', 0.07); }
          else if (ev.type === 'victory') { ctx.tone && ctx.tone([523, 659, 784, 1047], 0.14, 'triangle', 0.12); }
        }
      } catch (e) { /* sons facultatifs */ }
    },
  };
})();

/* LES ALLIANCES — rendu client */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="al-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function avs(ids, ctx, s) { return ids.map(function (i) { return ctx.av(i, s); }).join(''); }
  function optOf(v, k) { var r = null; (v.variant.opts || []).forEach(function (o) { if (o.k === k) r = o; }); return r; }
  function head(v) {
    return '<div class="al-head"><div class="al-title">LES ALLIANCES</div><div class="al-round">Manche <b>' + v.round + '</b>/' + v.rounds + '</div>' +
      '<div class="al-var">' + v.variant.icon + ' ' + v.variant.name + '</div></div>';
  }
  function board(v, ctx) {
    var s = v.scores.slice().sort(function (a, b) { return b.score - a.score; });
    return '<div class="al-board">' + s.map(function (r, i) {
      return '<div class="al-brow" style="--i:' + i + '">' + ctx.av(r.id, 28) + '<span class="al-bn">' + ctx.name(r.id) + '</span><b>' + r.score + '</b></div>';
    }).join('') + '</div>';
  }
  function rules(v) {
    return '<ul class="al-rules">' + v.variant.rules.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>';
  }
  function groupCard(g, v, ctx, extra) {
    return '<div class="al-card' + (g.members.length >= v.cap ? ' full' : '') + '"><div class="al-emb">' + g.emoji + '</div><div class="al-cn">' + ctx.esc(g.name) + '</div>' +
      '<div class="al-mem">' + avs(g.members, ctx, 44) + '</div><div class="al-cnt">' + g.members.length + '/' + v.cap + (extra || '') + '</div></div>';
  }

  function screen(v, ctx) {
    var h = '<div class="al-scr">' + head(v);
    if (v.over) return h + '<div class="al-over">' + board(v, ctx) + '</div></div>';
    h += '<div class="al-scene">' + ctx.esc(v.scene) + '</div>';
    h += '<div class="al-main"><div class="al-left">';
    if (v.phase === 'forming') {
      h += '<div class="al-phase">🗣️ Négociez à voix haute — formez vos alliances sur vos téléphones</div>';
      h += '<div class="al-cards">' + (v.groups.length ? v.groups.map(function (g) { return groupCard(g, v, ctx); }).join('') : '<div class="al-empty">Aucune alliance pour l\'instant…</div>') + '</div>';
      if (v.free.length) h += '<div class="al-free"><span>Sans alliance</span>' + avs(v.free, ctx, 36) + '</div>';
      h += '<div class="al-ready">' + v.ready + '/' + v.online + ' prêts</div>';
    } else if (v.phase === 'choose') {
      h += '<div class="al-phase">🔒 Choisissez en secret — ne montrez pas votre écran !</div><div class="al-cards">' +
        v.groups.map(function (g) { return groupCard(g, v, ctx, ' · 🔒 ' + g.chosen + '/' + g.members.length); }).join('') + '</div>';
      if (v.free.length) h += '<div class="al-free"><span>En solo (+' + v.variant.solo + ')</span>' + avs(v.free, ctx, 36) + '</div>';
    } else {
      h += '<div class="al-phase">🎭 Révélation !</div><div class="al-cards">';
      (v.results.groups || []).forEach(function (g, gi) {
        h += '<div class="al-card rev" style="--gi:' + gi + '"><div class="al-emb">' + g.emoji + '</div><div class="al-cn">' + ctx.esc(g.name) + '</div><div class="al-revm">';
        g.members.forEach(function (m, i) {
          var o = optOf(v, m.c) || { icon: '❔', label: '?' };
          h += '<div class="al-rm' + (m.pts > 0 ? ' up' : m.pts < 0 ? ' dn' : '') + '" style="--i:' + i + '">' + ctx.av(m.id, 36) + '<span class="al-ic">' + o.icon + '</span><span>' + o.label + (m.def ? ' (défaut)' : '') + '</span><b>' + (m.pts > 0 ? '+' : '') + m.pts + '</b></div>';
        });
        h += '</div></div>';
      });
      h += '</div>';
      if ((v.results.solos || []).length) h += '<div class="al-free"><span>Solos</span>' + v.results.solos.map(function (s) { return ctx.av(s.id, 36) + '<b>+' + s.pts + '</b>'; }).join('') + '</div>';
    }
    h += timer(v) + '</div><div class="al-right">' + rules(v) + board(v, ctx) + '</div></div></div>';
    return h;
  }

  function pad(v, ctx) {
    var me = v.me || {};
    var h = '<div class="al-pad">' + '<div class="al-phead"><span>' + v.variant.icon + ' Manche ' + v.round + '/' + v.rounds + '</span><b>' + (me.score || 0) + ' pts</b></div>';
    if (v.over) return h + '<h2 class="h2 center al-ask">Partie terminée</h2></div>';
    if (v.phase === 'forming') {
      h += '<div class="al-pscene">' + ctx.esc(v.scene) + '</div>' + timer(v);
      var g = null; v.groups.forEach(function (x) { if (x.id === me.group) g = x; });
      if (!g) {
        h += '<button class="btn gold big" data-act="create">➕ Créer mon alliance</button>';
        h += '<div class="al-sect">Alliances ouvertes</div>';
        var open = v.groups.filter(function (x) { return x.members.length < v.cap; });
        if (!open.length) h += '<p class="muted center">Aucune pour l\'instant. Crée la tienne ou attends.</p>';
        open.forEach(function (x) {
          var asked = me.ask === x.id;
          h += '<div class="al-prow"><span class="al-emb s">' + x.emoji + '</span><div class="grow"><b>' + ctx.esc(x.name) + '</b><div class="al-mem">' + avs(x.members, ctx, 30) + '</div></div>' +
            (asked ? '<button class="btn alt" data-act="cancel">Annuler</button>' : '<button class="btn" data-act="ask" data-g="' + x.id + '">Demander</button>') + '</div>';
        });
        if (me.ask) h += '<p class="muted center">⏳ Demande envoyée, attends la réponse du fondateur.</p>';
      } else {
        h += '<div class="al-mine"><div class="al-emb">' + g.emoji + '</div><div class="al-cn">' + ctx.esc(g.name) + '</div><div class="al-cnt">' + g.members.length + '/' + v.cap + '</div></div>';
        h += '<div class="al-prows">' + g.members.map(function (m) {
          return '<div class="al-prow">' + ctx.av(m, 36) + '<b class="grow">' + ctx.name(m) + (m === g.founder ? ' 👑' : '') + '</b>' +
            (me.founder && m !== g.founder ? '<button class="btn bad sm" data-act="kick" data-p="' + m + '" aria-label="Exclure">✕</button>' : '') + '</div>';
        }).join('') + '</div>';
        (me.requests || []).forEach(function (p) {
          h += '<div class="al-prow req">' + ctx.av(p, 36) + '<b class="grow">' + ctx.name(p) + ' demande à entrer</b>' +
            '<button class="btn good" data-act="accept" data-p="' + p + '" aria-label="Accepter">✓</button><button class="btn bad" data-act="refuse" data-p="' + p + '" aria-label="Refuser">✕</button></div>';
        });
        h += '<button class="btn alt" data-act="leave">Quitter l\'alliance</button>';
      }
      h += '<button class="btn ' + (me.ready ? 'good' : 'alt') + ' big" data-act="ready">' + (me.ready ? '✓ Prêt (annuler)' : 'Je suis prêt') + '</button>';
      h += '<details class="al-det"><summary>Règles</summary>' + rules(v) + '</details>';
    } else if (v.phase === 'choose') {
      h += timer(v);
      if (me.canChoose) {
        h += '<h2 class="h2 center al-ask">Ton choix secret</h2><div class="al-opts">';
        v.variant.opts.forEach(function (o, i) {
          h += '<button class="al-opt' + (me.choice === o.k ? ' on' : '') + '" style="--i:' + i + '" data-act="choose" data-c="' + o.k + '" aria-pressed="' + (me.choice === o.k ? 'true' : 'false') + '"><span class="al-oi">' + o.icon + '</span><b>' + o.label + '</b><small>' + o.desc + '</small></button>';
        });
        h += '</div><p class="muted center">' + (me.choice ? '🔒 Choix enregistré — tu peux encore changer.' : 'Sans choix, ce sera ' + v.variant.opts[0].label + ' par défaut.') + '</p>';
      } else h += '<h2 class="h2 center al-ask">Tu joues en solo</h2><p class="lead center">+' + v.variant.solo + ' points assurés. Regarde l\'écran.</p>';
    } else {
      var mine = null;
      (v.results.groups || []).forEach(function (gg) { gg.members.forEach(function (m) { if (ctx.me && m.id === ctx.me.id) mine = m; }); });
      var solo = null; (v.results.solos || []).forEach(function (s) { if (ctx.me && s.id === ctx.me.id) solo = s; });
      var pts = mine ? mine.pts : solo ? solo.pts : 0;
      h += '<div class="al-gain ' + (pts > 0 ? 'up' : pts < 0 ? 'dn' : '') + '">' + (pts > 0 ? '+' : '') + pts + '</div><p class="lead center">' + (mine ? 'Tu as joué ' + ((optOf(v, mine.c) || {}).label || '') + '.' : 'Manche en solo.') + ' Regarde l\'écran !</p>';
    }
    return h + '</div>';
  }

  window.KOMBO.games.alliances = {
    howto: [
      { icon: '🤝', title: 'Formez des alliances', text: 'Créez une alliance ou demandez à en rejoindre, tout en discutant à voix haute.' },
      { icon: '🗣️', title: 'Négociez', text: 'Promettez, bluffez, convainquez : personne ne vérifie ce que vous dites.' },
      { icon: '🔒', title: 'Choisissez en secret', text: 'Chacun choisit sa stratégie sur son téléphone : coopérer, trahir ou autre.' },
      { icon: '🏆', title: 'Révélation', text: 'Les choix sont dévoilés, les points tombent : le plus malin (ou le plus loyal) gagne.' },
    ],
    screen: screen, pad: pad,
    resultExtra: function (v, ctx) {
      if (!v || !v.betrayals) return '';
      return '<div class="al-extra">' + v.betrayals.map(function (b) {
        return '<div class="al-brow">' + ctx.av(b.id, 28) + '<span class="al-bn">' + ctx.name(b.id) + '</span><span>🗡️ ' + b.betray + ' · 🤝 ' + b.loyal + '</span></div>';
      }).join('') + '</div>';
    },
    onView: function (prev, v, ctx) {
      try {
        if (prev && prev.phase !== v.phase && v.phase === 'reveal') { ctx.tone([392, 523, 659], 0.12, 'triangle', 0.1); ctx.buzz(60); }
        else if (prev && prev.phase !== v.phase && v.phase === 'choose' && !ctx.isScreen) ctx.buzz([40, 30, 40]);
      } catch (e) { /* facultatif */ }
    },
  };
})();

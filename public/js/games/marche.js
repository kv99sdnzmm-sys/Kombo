/* LE MARCHÉ — rendu client */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var S = { to: '*', give: '', get: '' }; // brouillon d'offre (état local de la manette)
  function timer(v) {
    if (!v.endsAt) return '';
    return '<div class="mc-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function R(v, id) { var r = null; v.theme.res.forEach(function (x) { if (x.id === id) r = x; }); return r || { icon: '❔', name: '?' }; }
  function chip(v, id, n) { var r = R(v, id); return '<span class="mc-res" title="' + r.name + '"><i>' + r.icon + '</i>' + r.name + (n != null ? ' <b>×' + n + '</b>' : '') + '</span>'; }
  function eventBanner(v, ctx, big) {
    var e = v.event; if (!e) return '';
    var r = R(v, e.r), txt = e.txt.replace(/\{r\}/g, r.icon + ' ' + r.name), title = e.title.replace(/\{r\}/g, r.icon + ' ' + r.name);
    return '<div class="mc-event' + (big ? ' big' : '') + ' k-' + e.k + '"><div class="mc-et">📣 ' + title + '</div><div class="mc-ex">' + txt + (e.who ? ' → <b>' + ctx.name(e.who) + '</b>' : '') + '</div></div>';
  }
  function head(v) { return '<div class="mc-head"><div class="mc-title">LE MARCHÉ</div><div class="mc-theme">' + v.theme.icon + ' ' + v.theme.name + '</div><div class="mc-round">' + (v.round ? 'Ronde <b>' + v.round + '</b>/' + v.rounds : 'Briefing') + '</div></div>'; }

  function screen(v, ctx) {
    var h = '<div class="mc-scr">' + head(v);
    if (v.over) {
      var rv = (v.reveal || []).slice().sort(function (a, b) { return b.score - a.score; });
      h += '<div class="mc-reveal">' + rv.map(function (f, i) {
        return '<div class="mc-rv" style="--i:' + i + '">' + ctx.av(f.id, 44) + '<div class="grow"><b>' + ctx.name(f.id) + '</b><div class="mc-ro">' +
          f.objs.map(function (o) { return '<span class="' + (o.ok ? 'ok' : 'ko') + '">' + (o.ok ? '✓' : '✗') + ' ' + o.text + ' (' + o.pts + ')</span>'; }).join('') + '</div></div><div class="mc-sc">' + f.score + '</div></div>';
      }).join('') + '</div></div>';
      return h;
    }
    if (v.phase === 'brief') {
      h += '<div class="mc-brief"><div class="mc-bi">' + v.theme.icon + '</div><div class="mc-bt">Bienvenue : ' + v.theme.name + '</div>' +
        '<div class="mc-legend">' + v.theme.res.map(function (r) { return chip(v, r.id); }).join('') + '</div>' +
        '<p class="lead">Lisez vos objectifs secrets sur votre téléphone. Négociez à voix haute, échangez 1 contre 1, créez des alliances !</p></div>' + timer(v) +
        '<div class="mc-players">' + v.players.map(function (p) { return '<span class="mc-pl' + (p.ready ? ' ok' : '') + '">' + ctx.av(p.id, 40) + '</span>'; }).join('') + '</div></div>';
      return h;
    }
    h += eventBanner(v, ctx, true);
    var flags = '';
    if (v.embargo) flags += '<span class="mc-flag bad">⛔ Embargo : ' + chip(v, v.embargo) + '</span>';
    if (v.hot.length) flags += '<span class="mc-flag">✨ Double valeur : ' + v.hot.map(function (r) { return chip(v, r); }).join(' ') + '</span>';
    if (flags) h += '<div class="mc-flags">' + flags + '</div>';
    h += '<div class="mc-main"><div class="mc-boardwrap"><div class="mc-sect">Tableau du marché (offres ouvertes à tous)</div><div class="mc-board">';
    if (!v.board.length) h += '<div class="mc-empty">Aucune offre publique. Parlez, proposez, marchandez !</div>';
    v.board.forEach(function (o, i) {
      h += '<div class="mc-offer" style="--i:' + i + '">' + ctx.av(o.from, 36) + '<span>' + chip(v, o.give) + '</span><span class="mc-arr">⇄</span><span>' + (o.get ? chip(v, o.get) : '🎁 cadeau') + '</span></div>';
    });
    h += '</div><div class="mc-sect">Derniers échanges</div><div class="mc-feed">' + (v.feed.length ? v.feed.slice().reverse().map(function (f) {
      return '<div class="mc-fi">' + ctx.av(f.a, 28) + (f.gift ? ' 🎁 ' : ' ⇄ ') + ctx.av(f.b, 28) + '</div>'; }).join('') : '<span class="muted">—</span>') + '</div></div>';
    h += '<div class="mc-side"><div class="mc-sect">Joueurs</div>' + v.players.map(function (p) {
      return '<div class="mc-prow' + (p.ready ? ' ok' : '') + (p.online ? '' : ' off') + '">' + ctx.av(p.id, 32) + '<span class="mc-bn">' + ctx.name(p.id) + '</span><span>⇄ ' + p.trades + '</span>' + (p.ready ? '<span>✓</span>' : '') + '</div>'; }).join('') +
      '<div class="mc-total">' + v.tradesTotal + ' échanges · ' + v.openOffers + ' offres ouvertes</div></div></div>';
    return h + timer(v) + '</div>';
  }

  function radio(name, val, checked, inner, extra) {
    return '<label class="mc-rd' + (extra ? ' ' + extra : '') + '"><input type="radio" name="' + name + '" value="' + val + '"' + (checked ? ' checked' : '') + '><span>' + inner + '</span></label>';
  }
  function pad(v, ctx) {
    var me = v.me; if (!me) return '<div class="mc-pad"><h2 class="h2 center">Regarde l\'écran</h2></div>';
    var h = '<div class="mc-pad"><div class="mc-phead"><span>' + v.theme.icon + ' ' + (v.round ? 'Ronde ' + v.round + '/' + v.rounds : 'Briefing') + '</span><span>⇄ ' + me.trades + '</span></div>' + timer(v);
    if (v.over) return h + '<h2 class="h2 center">Partie terminée</h2></div>';
    if (v.event) h += eventBanner(v, ctx, false);
    h += '<div class="mc-inv">' + v.theme.res.map(function (r) { return '<div class="mc-ic' + (me.inv[r.id] ? '' : ' zero') + (v.hot.indexOf(r.id) >= 0 ? ' hot' : '') + '"><i>' + r.icon + '</i><b>' + me.inv[r.id] + '</b><small>' + r.name + '</small></div>'; }).join('') + '</div>';
    h += '<div class="mc-sect">🔒 Mes objectifs secrets</div><div class="mc-objs">' + me.objs.map(function (o) { return '<div class="mc-obj' + (o.ok ? ' ok' : '') + '"><span>' + (o.ok ? '✅' : '🎯') + '</span><span class="grow">' + o.text + '</span><b>' + o.pts + '</b></div>'; }).join('') + '</div>';
    if (v.phase === 'market') {
      if (me.incoming.length) {
        h += '<div class="mc-sect">Offres reçues</div>';
        me.incoming.forEach(function (o) {
          h += '<div class="mc-card in"><div class="mc-line">' + ctx.av(o.from, 32) + '<b>' + ctx.name(o.from) + '</b></div><div class="mc-line">Te donne ' + chip(v, o.give) + (o.get ? ' contre ' + chip(v, o.get) : ' <b>en cadeau</b>') + '</div>' +
            '<div class="mc-btns"><button class="btn good" data-act="accept" data-o="' + o.id + '"' + (o.can ? '' : ' disabled') + '>✓ Accepter</button><button class="btn bad" data-act="refuse" data-o="' + o.id + '">✕ Refuser</button></div></div>';
        });
      }
      var pubs = v.board.filter(function (o) { return o.from !== (ctx.me && ctx.me.id); });
      if (pubs.length) {
        h += '<div class="mc-sect">Tableau public</div>';
        pubs.forEach(function (o) {
          var can = !o.get || me.inv[o.get] > 0;
          h += '<div class="mc-card"><div class="mc-line">' + ctx.av(o.from, 32) + '<b>' + ctx.name(o.from) + '</b>: ' + chip(v, o.give) + (o.get ? ' ⇄ ' + chip(v, o.get) : ' 🎁') + '</div>' +
            '<button class="btn" data-act="accept" data-o="' + o.id + '"' + (can ? '' : ' disabled') + '>Accepter</button></div>';
        });
      }
      // composeur d'offre
      var give = S.give && me.inv[S.give] > 0 ? S.give : (v.theme.res.filter(function (r) { return me.inv[r.id] > 0; })[0] || { id: '' }).id;
      var get = S.get === '' || v.theme.res.some(function (r) { return r.id === S.get; }) ? S.get : '';
      if (get === '' && S.get === '') get = '';
      var others = v.players.filter(function (p) { return !ctx.me || p.id !== ctx.me.id; });
      var to = S.to === '*' || others.some(function (p) { return p.id === S.to; }) ? S.to : '*';
      h += '<div class="mc-sect">Proposer un échange 1 pour 1</div><div class="mc-comp">';
      h += '<div class="mc-lab">À qui ?</div><div class="mc-opts">' + radio('mc-to', '*', to === '*', '📢 Tout le monde') + others.map(function (p) { return radio('mc-to', p.id, to === p.id, ctx.av(p.id, 26) + ' ' + ctx.name(p.id)); }).join('') + '</div>';
      h += '<div class="mc-lab">Je donne</div><div class="mc-opts">' + v.theme.res.map(function (r) { return radio('mc-give', r.id, give === r.id, r.icon + ' ' + r.name + ' ×' + me.inv[r.id], me.inv[r.id] ? '' : 'dis'); }).join('') + '</div>';
      h += '<div class="mc-lab">Je veux</div><div class="mc-opts">' + radio('mc-get', '', get === '', '🎁 Rien (cadeau)') + v.theme.res.map(function (r) { return radio('mc-get', r.id, get === r.id, r.icon + ' ' + r.name); }).join('') + '</div>';
      h += '<button class="btn gold big" data-act="offer" data-to="' + to + '" data-give="' + give + '" data-get="' + get + '"' + (give ? '' : ' disabled') + '>📨 Envoyer l\'offre</button></div>';
      if (me.mine.length) {
        h += '<div class="mc-sect">Mes offres en attente</div>' + me.mine.map(function (o) {
          return '<div class="mc-card"><div class="mc-line">' + (o.to === '*' ? '📢' : ctx.av(o.to, 28)) + ' ' + chip(v, o.give) + (o.get ? ' ⇄ ' + chip(v, o.get) : ' 🎁') + '</div><button class="btn alt sm" data-act="cancel" data-o="' + o.id + '">Annuler</button></div>';
        }).join('');
      }
    } else h += '<p class="lead center">Le marché ouvre bientôt. Mémorise tes objectifs !</p>';
    h += '<button class="btn ' + (me.ready ? 'good' : 'alt') + ' big" data-act="ready">' + (me.ready ? '✓ Prêt (annuler)' : (v.phase === 'brief' ? 'J\'ai lu mes objectifs' : 'J\'ai fini cette ronde')) + '</button>';
    return h + '</div>';
  }

  if (typeof document !== 'undefined' && !window.KOMBO._mcIn) {
    window.KOMBO._mcIn = true;
    document.addEventListener('change', function (e) {
      var el = e.target; if (!el || el.type !== 'radio' || !/^mc-/.test(el.name)) return;
      var key = el.name.slice(3); S[key] = el.value;
      var b = document.querySelector('.g-marche [data-act="offer"]'); if (b) b.dataset[key] = el.value;
    });
  }

  window.KOMBO.games.marche = {
    howto: [
      { icon: '🎒', title: 'Ton stock secret', text: 'Tu as des ressources que personne ne connaît, et 3 objectifs secrets à atteindre.' },
      { icon: '🗣️', title: 'Négocie', text: 'Discutez à voix haute : alliances, promesses, bluffs. Les événements du marché changent la donne chaque ronde.' },
      { icon: '🤝', title: 'Échange 1 pour 1', text: 'Envoie une offre depuis ton téléphone : elle n\'a lieu que si l\'autre joueur accepte.' },
      { icon: '🏆', title: 'Révélation finale', text: 'À la fin, tout est dévoilé : unités, objectifs réussis et bonus font le score.' },
    ],
    screen: screen, pad: pad,
    onView: function (prev, v, ctx) {
      try {
        if (prev && v.tradesTotal > prev.tradesTotal) { ctx.tone([660, 880], 0.08, 'triangle', 0.08); ctx.buzz(30); }
        if (prev && !ctx.isScreen && v.me && prev.me && v.me.incoming.length > prev.me.incoming.length) ctx.buzz([40, 40, 40]);
        if (prev && v.round !== prev.round && v.round) ctx.tone([392, 523], 0.12, 'sine', 0.08);
      } catch (e) { /* facultatif */ }
    },
  };
})();

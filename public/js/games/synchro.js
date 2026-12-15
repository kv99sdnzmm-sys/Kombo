/* SYNCHRO — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var TYPE = { mots: ['💬', 'Mots'], couleurs: ['🎨', 'Couleurs'], chiffres: ['🔢', 'Chiffres'], pensees: ['💭', 'Pensées communes'] };

  function timer(v) {
    if (v.over || !v.endsAt) return '';
    return '<div class="sy-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div></div>';
  }
  function track(v) {
    var h = '<div class="sy-track" role="img" aria-label="Manche ' + (v.idx + 1) + ' sur ' + v.total + '">';
    for (var i = 0; i < v.total; i++) {
      var c = i < v.track.length ? (v.track[i] ? 'ok' : 'ko') : (i === v.idx ? 'now' : '');
      h += '<i class="' + c + '"></i>';
    }
    return h + '</div>';
  }
  function bond(v) {
    return '<div class="sy-bond"><div class="sy-bond-top"><span>Complicité</span><b>' + esc2(v.levels[v.level]) + '</b></div>' +
      '<div class="sy-bond-bar"><i style="width:' + v.bond + '%"></i></div></div>';
  }
  function esc2(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function optInner(o, v, ctx) {
    var h = '';
    if (o.hex) h += '<span class="sy-sw" style="background:' + o.hex + '"></span>';
    return h + '<span class="sy-lab">' + ctx.esc(o.label) + '</span>';
  }

  function orbs(v, ctx, merged) {
    var ids = v.locked.map(function (l) { return l.id; });
    return '<div class="sy-orbs' + (merged ? ' merged' : '') + '">' +
      v.locked.map(function (l, i) {
        return '<div class="sy-orb o' + i + (l.done ? ' done' : '') + (l.connected ? '' : ' off') + '">' + ctx.av(l.id, 54) + '<b>' + ctx.name(l.id) + '</b><em>' + (l.done ? 'a choisi ✓' : 'réfléchit…') + '</em></div>';
      }).join('') + '</div>';
  }

  function header(v, ctx) {
    var t = TYPE[v.type] || TYPE.mots;
    return '<header class="sy-head"><div class="sy-title">SYNCHRO</div><div class="sy-tag">' + t[0] + ' ' + t[1] + '</div>' +
      '<div class="sy-prog">Manche <b>' + (v.idx + 1) + '</b>/' + v.total + (v.final ? ' · <span class="gold">double points</span>' : '') + '</div></header>';
  }

  function screen(v, ctx) {
    var rev = v.phase === 'reveal';
    var h = '<div class="sy-scr' + (rev ? (v.reveal.match ? ' hit' : ' miss') : '') + '">' + header(v, ctx) + track(v);
    h += '<div class="sy-prompt">' + ctx.esc(v.prompt) + '</div>';
    var byOpt = {};
    if (rev) Object.keys(v.reveal.picks).forEach(function (pid) { (byOpt[v.reveal.picks[pid]] = byOpt[v.reveal.picks[pid]] || []).push(pid); });
    h += '<div class="sy-opts n' + (v.opts || []).length + '">';
    (v.opts || []).forEach(function (o, k) {
      var who = byOpt[o.i] || [];
      h += '<div class="sy-opt' + (who.length ? ' picked' : '') + (who.length > 1 ? ' both' : '') + (rev && !who.length ? ' dim' : '') + '" style="--k:' + k + '">' + optInner(o, v, ctx);
      if (who.length) h += '<span class="sy-who">' + who.map(function (p) { return ctx.av(p, 40); }).join('') + '</span>';
      h += '</div>';
    });
    h += '</div>';
    if (rev) {
      var ids = v.locked.map(function (l) { return l.id; });
      var none = ids.filter(function (id) { return v.reveal.picks[id] === undefined; });
      h += '<div class="sy-verdict ' + (v.reveal.match ? 'ok' : 'ko') + '">' +
        (v.reveal.match ? '🎯 Synchro ! +' + v.reveal.pts : (none.length ? '⏳ Il manquait un choix…' : '💥 Raté, pas la même idée')) + '</div>';
    } else {
      h += orbs(v, ctx, false) + timer(v);
    }
    h += '<footer class="sy-foot">' + bond(v) + '<div class="sy-score"><span>Score</span><b>' + v.score + '</b></div><div class="sy-streak">' + (v.streak > 1 ? '🔥 série ×' + v.streak : '') + '</div></footer>';
    return h + '</div>';
  }

  function pad(v, ctx) {
    var me = ctx.me && ctx.me.id;
    var rev = v.phase === 'reveal';
    var h = '<div class="sy-pad' + (rev ? (v.reveal.match ? ' hit' : ' miss') : '') + '">';
    h += '<div class="sy-padhead"><span class="sy-tag">' + (TYPE[v.type] || TYPE.mots).join(' ') + '</span><span class="sy-prog">' + (v.idx + 1) + '/' + v.total + '</span></div>' + track(v);
    h += '<h2 class="sy-pprompt">' + ctx.esc(v.prompt) + '</h2>';
    if (v.over) return h + '<p class="muted center">Partie terminée</p></div>';
    var byOpt = {};
    if (rev) Object.keys(v.reveal.picks).forEach(function (pid) { (byOpt[v.reveal.picks[pid]] = byOpt[v.reveal.picks[pid]] || []).push(pid); });
    h += '<div class="sy-popts">';
    (v.opts || []).forEach(function (o, k) {
      var mine = !rev && v.mine === o.i;
      var who = byOpt[o.i] || [];
      h += '<button class="sy-pbtn' + (mine ? ' mine' : '') + (who.length ? ' picked' : '') + '" style="--k:' + k + '" data-act="pick" data-o="' + o.i + '"' + (rev ? ' disabled' : '') + ' aria-pressed="' + (mine ? 'true' : 'false') + '">' +
        optInner(o, v, ctx) + (who.length ? '<span class="sy-who">' + who.map(function (p) { return ctx.av(p, 30); }).join('') + '</span>' : '') + '</button>';
    });
    h += '</div>';
    if (rev) h += '<div class="sy-verdict ' + (v.reveal.match ? 'ok' : 'ko') + '">' + (v.reveal.match ? '🎯 Synchro ! +' + v.reveal.pts : '💥 Pas la même idée') + '</div>';
    else {
      var other = v.locked.filter(function (l) { return l.id !== me; })[0];
      h += '<div class="sy-status">' + (v.mine === null || v.mine === undefined ? 'Choisis sans regarder ton partenaire !' : 'Choix enregistré ✓ — tu peux encore changer') +
        (other ? '<br><span class="muted">' + ctx.name(other.id) + ' : ' + (other.done ? 'a choisi ✓' : 'réfléchit…') + '</span>' : '') + '</div>' + timer(v);
    }
    return h + '</div>';
  }

  function resultExtra(v, ctx) {
    if (!v.history) return '';
    var h = '<div class="g-synchro sy-hist"><div class="sy-hist-t">Vos manches</div>';
    v.history.forEach(function (r) {
      h += '<div class="sy-hrow ' + (r.m ? 'ok' : 'ko') + '"><span>' + (r.m ? '🎯' : '✗') + '</span><b>' + ctx.esc(r.p) + '</b><i>' + r.c.map(function (c) { return ctx.esc(c == null ? '—' : c); }).join(' · ') + '</i></div>';
    });
    return h + '</div>';
  }

  window.KOMBO.games.synchro = {
    howto: [
      { icon: '🧠', title: 'Même idée', text: 'Une consigne apparaît : choisissez chacun en secret parmi les options.' },
      { icon: '🤫', title: 'Pas un mot', text: 'Interdit de se parler ou de se regarder : devinez ce que l\'autre va choisir.' },
      { icon: '🎯', title: 'Révélation', text: 'Les deux choix sont dévoilés en même temps : même choix = point de complicité !' },
      { icon: '🔥', title: 'Complicité', text: 'Enchaînez les accords pour faire monter la jauge jusqu\'à la télépathie.' },
    ],
    screen: screen, pad: pad, resultExtra: resultExtra,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && ev.type && (!pe || pe.seq !== ev.seq)) {
          if (ev.type === 'match') { ctx.tone && ctx.tone([523, 659, 784, 1047], 0.1, 'triangle', 0.1); ctx.buzz && ctx.buzz([40, 30, 40]); }
          else { ctx.tone && ctx.tone([220, 165], 0.18, 'sawtooth', 0.08); ctx.buzz && ctx.buzz(90); }
        }
      } catch (e) { /* facultatif */ }
    },
  };
})();

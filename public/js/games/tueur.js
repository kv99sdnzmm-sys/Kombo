/* QUI EST LE TUEUR ? — rendu client (écran commun + manette) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var ROLE = {
    killer: { icon: '🔪', name: 'Tueur', color: '#ff2a3d', text: 'Chaque nuit, choisis une victime avec tes complices. Le jour, fais-toi passer pour innocent.' },
    detective: { icon: '🔍', name: 'Détective', color: '#4db8ff', text: 'Chaque nuit, enquête sur un joueur : tu sauras s\'il est le tueur.' },
    doctor: { icon: '💉', name: 'Médecin', color: '#3ddc8a', text: 'Chaque nuit, protège un joueur de l\'attaque (pas deux nuits de suite le même).' },
    villager: { icon: '🏠', name: 'Villageois', color: '#ffd27a', text: 'Observe, discute et vote pour éliminer le tueur avant qu\'il ne soit trop tard.' },
  };

  function aliveList(v) { return v.players.filter(function (p) { return p.alive; }); }
  function byId(v, id) { for (var i = 0; i < v.players.length; i++) if (v.players[i].id === id) return v.players[i]; return null; }
  function roleTag(v, id) { var p = byId(v, id); return p && p.role && ROLE[p.role] ? ' <span class="tu-rt" style="color:' + ROLE[p.role].color + '">' + ROLE[p.role].icon + ' ' + ROLE[p.role].name + '</span>' : ''; }
  function timer(v) {
    if (!v.endsAt || v.over) return '';
    return '<div class="tu-time"><div class="tbar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div><span class="secs" data-end="' + v.endsAt + '"></span></div>';
  }
  function setCls(v) { return 'tu-set-' + v.setting.id; }
  function head(v) {
    return '<header class="tu-head"><div class="tu-logo">QUI EST LE TUEUR ?</div><div class="tu-set">' + v.setting.icon + ' ' + v.setting.name + '</div>' +
      '<div class="tu-day">' + (v.day ? (v.phase === 'night' ? 'Nuit ' : 'Jour ') + '<b>' + v.day + '</b>' : 'Préparatifs') + '</div></header>';
  }
  function fillLine(line, ctx, id) { return ctx.esc(line || '').replace('{n}', '<b>' + ctx.name(id) + '</b>'); }

  function cast(v, ctx, mark, markCls) {
    return '<div class="tu-cast">' + v.players.map(function (p) {
      var m = mark && mark.indexOf(p.id) >= 0;
      return '<div class="tu-pl' + (p.alive ? '' : ' dead') + (p.off ? ' off' : '') + (m ? ' ' + (markCls || 'ok') : '') + '">' + ctx.av(p.id, 56) + '<b>' + ctx.name(p.id) + '</b>' + (p.alive ? '' : '<span class="x">✝</span>' + roleTag(v, p.id)) + '</div>';
    }).join('') + '</div>';
  }

  function tallyBars(v, ctx, counts, votes) {
    var keys = Object.keys(counts || {}).sort(function (a, b) { return counts[b] - counts[a]; });
    if (!keys.length) return '<div class="tu-sub">Personne n\'a voté.</div>';
    return '<div class="tu-tally">' + keys.map(function (k) {
      var who = Object.keys(votes || {}).filter(function (x) { return votes[x] === k; });
      return '<div class="tu-tr"><span class="n">' + (k === 'skip' ? 'Ne pas éliminer' : ctx.name(k)) + '</span><span class="bar"><i style="width:' + (counts[k] * 100 / Math.max(1, Object.keys(votes || {}).length)) + '%"></i></span><span class="c">' + counts[k] + '</span>' +
        '<span class="vs">' + who.map(function (w) { return ctx.av(w, 26); }).join('') + '</span></div>';
    }).join('') + '</div>';
  }

  function screen(v, ctx) {
    var h = '<div class="tu-scr ' + setCls(v) + ' ph-' + v.phase + '">' + head(v);
    if (v.phase === 'night') {
      return h + '<div class="tu-main tu-night"><div class="tu-moon" aria-hidden="true"></div><h1 class="tu-title">' + ctx.esc(v.setting.night) + '</h1><p class="tu-sub">Fermez les yeux. Ne regardez pas l\'écran de votre voisin.</p></div></div>';
    }
    h += '<div class="tu-main">';
    if (v.phase === 'roles') {
      h += '<h1 class="tu-title">Découvrez votre rôle</h1><p class="tu-sub">' + v.nk + (v.nk > 1 ? ' tueurs se cachent' : ' tueur se cache') + ' parmi ' + v.setting.crowd + '. Maintenez votre carte pour la lire en secret.</p>' + cast(v, ctx, v.seen, 'ok') + timer(v);
    } else if (v.phase === 'dawn') {
      h += '<div class="tu-dawn">' + (v.dawn.victim ? '<div class="tu-victim">' + ctx.av(v.dawn.victim, 140) + '<div class="tu-cross">✝</div></div><h1 class="tu-title red">' + fillLine(v.dawn.line, ctx, v.dawn.victim) + '</h1>' + (v.reveal ? '<div class="tu-revrole">' + roleTag(v, v.dawn.victim) + '</div>' : '')
        : '<div class="tu-sun">🌅</div><h1 class="tu-title">' + ctx.esc(v.dawn.peace || '') + '</h1>') + '</div>' + cast(v, ctx) + timer(v);
    } else if (v.phase === 'discuss') {
      h += '<h1 class="tu-title">Discutez ! Qui est le tueur ?</h1><p class="tu-sub">' + v.ready.length + ' joueur(s) prêt(s) à voter · parlez à voix haute</p>' + cast(v, ctx, v.ready, 'ok') + timer(v);
    } else if (v.phase === 'vote') {
      h += '<h1 class="tu-title">' + (v.runoff ? 'Second tour : égalité !' : 'Le vote') + '</h1><p class="tu-sub">' + (v.runoff ? 'Départagez ' + v.cands.map(function (c) { return c === 'skip' ? 'ne pas éliminer' : ctx.name(c); }).join(', ') : 'Qui éliminer ?') + ' · ' + v.voted.length + '/' + aliveList(v).length + ' ont voté</p>' + cast(v, ctx, v.voted, 'ok') + timer(v);
    } else if (v.phase === 'verdict') {
      var vd = v.verdict;
      h += '<h1 class="tu-title ' + (vd.eliminated ? 'red' : '') + '">' + (vd.eliminated ? '<b>' + ctx.name(vd.eliminated) + '</b> est éliminé(e)' : vd.tie ? 'Égalité : personne n\'est éliminé' : vd.skip ? 'Le village préfère attendre' : 'Aucun vote : personne n\'est éliminé') + '</h1>';
      if (vd.eliminated && v.reveal) h += '<div class="tu-revrole">' + roleTag(v, vd.eliminated) + '</div>';
      if (vd.first) h += '<div class="tu-sub">Premier tour</div>' + tallyBars(v, ctx, vd.first.counts, vd.first.votes) + '<div class="tu-sub">Second tour</div>';
      h += tallyBars(v, ctx, vd.counts, vd.votes);
    } else if (v.over) {
      h += '<h1 class="tu-title">' + (v.winner === 'village' ? 'Le village est sauvé' : 'Les tueurs triomphent') + '</h1><div class="tu-cast">' + v.players.map(function (p) {
        var r = ROLE[v.roles[p.id]];
        return '<div class="tu-pl' + (p.alive ? '' : ' dead') + '">' + ctx.av(p.id, 56) + '<b>' + ctx.name(p.id) + '</b><span class="tu-rt" style="color:' + r.color + '">' + r.icon + ' ' + r.name + '</span></div>';
      }).join('') + '</div>';
    }
    return h + '</div></div>';
  }

  function holdCard(v, compact) {
    var r = ROLE[v.role];
    return '<button class="tu-hold' + (compact ? ' compact' : '') + '" style="--rc:' + r.color + '" aria-label="Maintenir pour voir ton rôle"><span class="cover">' + (compact ? '👁 Maintiens pour voir ton rôle' : '🂠<br>Maintiens pour révéler ton rôle') + '</span>' +
      '<span class="rev"><i>' + r.icon + '</i><b>' + r.name + '</b>' + (compact ? '' : '<em>' + r.text + '</em>') + '</span></button>';
  }

  function grid(v, ctx, act, ids, sel, extraCls) {
    return '<div class="tu-grid ' + (extraCls || '') + '">' + ids.map(function (id) {
      return '<button class="tu-tb' + (sel === id ? ' on' : '') + '" data-act="' + act + '" data-p="' + id + '" aria-pressed="' + (sel === id) + '">' + ctx.av(id, 44) + '<b>' + ctx.name(id) + '</b></button>';
    }).join('') + '</div>';
  }

  function intelBlock(v, ctx) {
    if (!v.intel || !v.intel.length) return '';
    return '<div class="tu-intel"><h3>🔍 Tes enquêtes</h3>' + v.intel.map(function (i) {
      return '<div class="tu-ir ' + (i.killer ? 'bad' : 'ok') + '">Nuit ' + i.night + ' · <b>' + ctx.name(i.target) + '</b> : ' + (i.killer ? 'TUEUR !' : 'innocent') + '</div>';
    }).join('') + '</div>';
  }

  function specBlock(v, ctx) {
    var s = v.spec; if (!s) return '';
    var h = '<div class="tu-spec"><h3>👻 Tu es mort : tu observes</h3><p class="tu-sub">Ne dis rien aux vivants !</p><div class="tu-sroles">' + v.players.map(function (p) {
      var r = ROLE[s.roles[p.id]];
      return '<div class="tu-sr' + (p.alive ? '' : ' dead') + '">' + ctx.av(p.id, 32) + '<b>' + ctx.name(p.id) + '</b><span style="color:' + r.color + '">' + r.icon + ' ' + r.name + '</span></div>';
    }).join('') + '</div>';
    if (s.night) {
      var k = Object.keys(s.night.kill).map(function (x) { return ctx.name(x) + ' vise ' + ctx.name(s.night.kill[x]); });
      h += '<div class="tu-live">' + (k.length ? k.join(' · ') : 'Les tueurs hésitent…') + (s.night.protect ? '<br>Le médecin protège ' + ctx.name(s.night.protect) : '') + (s.night.inspect ? '<br>Le détective enquête sur ' + ctx.name(s.night.inspect) : '') + '</div>';
    }
    return h + '</div>';
  }

  function pad(v, ctx) {
    if (!v.me) return '<div class="tu-pad ' + setCls(v) + '"><h2 class="h2 center">Regarde l\'écran principal</h2></div>';
    var r = ROLE[v.role], h = '<div class="tu-pad ' + setCls(v) + ' ph-' + v.phase + '" style="--rc:' + r.color + '">';
    h += '<div class="tu-padhead"><span>' + v.setting.icon + ' ' + (v.day ? (v.phase === 'night' ? 'Nuit ' : 'Jour ') + v.day : 'Préparatifs') + '</span><span>' + (v.imAlive ? '❤ en vie' : '✝ mort') + '</span></div>';
    if (v.over) return h + '<h2 class="h2 center">' + (v.winner === 'village' ? 'Victoire du village' : 'Victoire des tueurs') + '</h2><p class="center muted">Regarde l\'écran pour les résultats.</p></div>';
    if (v.phase === 'roles') {
      h += holdCard(v, false) + '<button class="btn big good tu-act" data-act="seen"' + (v.mySeen ? ' disabled' : '') + '>' + (v.mySeen ? 'En attente des autres…' : 'J\'ai vu mon rôle ✓') + '</button>';
      if (v.mates && v.mates.length) h += '<div class="tu-mates">Tes complices : ' + v.mates.map(function (m) { return '<b>' + ctx.name(m) + '</b>'; }).join(', ') + '</div>';
      return h + timer(v) + '</div>';
    }
    if (!v.imAlive) {
      h += specBlock(v, ctx);
      if (v.phase === 'vote' || v.phase === 'discuss') h += '<p class="tu-sub center">Les vivants ' + (v.phase === 'vote' ? 'votent' : 'discutent') + '.</p>';
      return h + timer(v) + '</div>';
    }
    h += holdCard(v, true);
    if (v.phase === 'night') {
      var alive = aliveList(v).map(function (p) { return p.id; });
      if (v.role === 'killer') {
        h += '<h2 class="h2 center tu-ask">Qui frappes-tu cette nuit ?</h2>';
        if (v.mates.length) h += '<div class="tu-mates">Complices : ' + v.mates.map(function (m) { return ctx.name(m) + (v.picks && v.picks[m] ? ' → ' + ctx.name(v.picks[m]) : ''); }).join(' · ') + '</div>';
        h += grid(v, ctx, 'kill', alive.filter(function (id) { return v.mates.indexOf(id) < 0 && id !== v.me; }), v.myPick, 'kill');
      } else if (v.role === 'doctor') {
        h += '<h2 class="h2 center tu-ask">Qui protèges-tu ?</h2>' + grid(v, ctx, 'protect', alive.filter(function (id) { return id !== v.lastProtect; }), v.myPick) +
          (v.lastProtect ? '<p class="tu-sub center">Tu ne peux pas protéger ' + ctx.name(v.lastProtect) + ' deux nuits de suite.</p>' : '');
      } else if (v.role === 'detective') {
        h += '<h2 class="h2 center tu-ask">Sur qui enquêtes-tu ?</h2>' + grid(v, ctx, 'inspect', alive.filter(function (id) { return id !== v.me; }), v.myPick) + intelBlock(v, ctx);
      } else {
        h += '<div class="tu-sleep"><div class="tu-moon sm" aria-hidden="true"></div><h2 class="h2 center">Tu dors profondément…</h2><p class="tu-sub center">Ferme les yeux et attends le matin. Ne parle pas.</p></div>';
      }
      return h + timer(v) + '</div>';
    }
    if (v.phase === 'dawn') {
      h += '<div class="tu-sleep"><h2 class="h2 center">' + (v.dawn.victim ? ctx.name(v.dawn.victim) + ' est mort(e)' : 'Pas de victime') + '</h2></div>';
      if (v.saved) h += '<div class="tu-intel"><div class="tu-ir ok">💉 Ta protection a sauvé quelqu\'un cette nuit !</div></div>';
      h += intelBlock(v, ctx);
    } else if (v.phase === 'discuss') {
      h += '<div class="tu-sleep"><h2 class="h2 center">Discutez à voix haute</h2><p class="tu-sub center">Accusez, défendez-vous, observez.</p></div>' + intelBlock(v, ctx) +
        '<button class="btn big ' + (v.myReady ? 'alt' : 'gold') + ' tu-act" data-act="ready">' + (v.myReady ? 'Prêt ✓ (annuler)' : 'Prêt à voter') + '</button><div class="tu-sub center">' + v.ready.length + '/' + aliveList(v).length + ' prêts</div>';
    } else if (v.phase === 'vote') {
      var ids = v.cands ? v.cands.filter(function (c) { return c !== 'skip' && c !== v.me; }) : aliveList(v).map(function (p) { return p.id; }).filter(function (id) { return id !== v.me; });
      h += '<h2 class="h2 center tu-ask">' + (v.runoff ? 'Second tour : départage !' : 'Qui éliminer ?') + '</h2>' + grid(v, ctx, 'vote', ids, v.myVote);
      if (!v.cands || v.cands.indexOf('skip') >= 0) h += '<button class="tu-skip' + (v.myVote === 'skip' ? ' on' : '') + '" data-act="vote" data-p="skip">🕊 Ne pas éliminer</button>';
    } else if (v.phase === 'verdict') {
      var vd = v.verdict;
      h += '<div class="tu-sleep"><h2 class="h2 center">' + (vd.eliminated ? ctx.name(vd.eliminated) + ' est éliminé(e)' : 'Personne n\'est éliminé') + '</h2></div>' + intelBlock(v, ctx);
    }
    return h + timer(v) + '</div>';
  }

  window.KOMBO.games.tueur = {
    howto: [
      { icon: '🎭', title: 'Rôles secrets', text: 'Chacun reçoit en secret un rôle : tueur, détective, médecin ou simple villageois.' },
      { icon: '🌙', title: 'La nuit', text: 'Le tueur choisit une victime, le médecin protège, le détective enquête — tout se joue sur les téléphones.' },
      { icon: '☀️', title: 'Le jour', text: 'On découvre la victime, on discute à voix haute, puis on vote pour éliminer un suspect.' },
      { icon: '🏆', title: 'Victoire', text: 'Les villageois gagnent s\'ils démasquent tous les tueurs ; les tueurs gagnent s\'ils sont aussi nombreux que les innocents.' },
    ],
    screen: screen,
    pad: pad,
    resultExtra: function (v, ctx) {
      if (!v || !v.roles) return '';
      return '<div class="g-tueur tu-reveal"><h3>Qui était qui ?</h3>' + v.players.map(function (p) {
        var r = ROLE[v.roles[p.id]];
        return '<div class="tu-rr">' + ctx.av(p.id, 30) + '<b>' + ctx.name(p.id) + '</b><span style="color:' + r.color + '">' + r.icon + ' ' + r.name + '</span></div>';
      }).join('') + '</div>';
    },
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      try {
        if (prev && prev.key !== v.key) {
          if (v.phase === 'night') ctx.tone && ctx.tone([220, 165, 110], 0.25, 'sine', 0.08);
          else if (v.phase === 'dawn') { ctx.tone && ctx.tone(v.dawn && v.dawn.victim ? [196, 147] : [392, 523, 659], 0.18, 'triangle', 0.08); ctx.buzz && !ctx.isScreen && ctx.buzz(v.dawn && v.dawn.victim ? [120, 60, 200] : 40); }
          else if (v.phase === 'verdict') ctx.tone && ctx.tone([294, 220], 0.2, 'sawtooth', 0.07);
        }
      } catch (e) { /* facultatif */ }
    },
  };
})();

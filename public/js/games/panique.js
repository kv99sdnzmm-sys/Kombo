/* PANIQUE — rendu client (écran commun + manette). Voir CONTRACT.md */
(function () {
  window.KOMBO = window.KOMBO || {};
  window.KOMBO.games = window.KOMBO.games || {};

  var COL = [
    { n: 'ROUGE', c: '#ff4d5e', g: '▲' },
    { n: 'BLEU', c: '#1fa2ff', g: '●' },
    { n: 'VERT', c: '#3ddc4a', g: '■' },
    { n: 'JAUNE', c: '#ffb21e', g: '★' }
  ];
  var SETS = [
    ['🍕', '🎸', '🚀', '🐙'],
    ['🌞', '🌙', '⭐', '☁️'],
    ['🐶', '🐱', '🐸', '🦊'],
    ['🍓', '🍋', '🥝', '🍇']
  ];
  var TYPES = {
    stroop: { n: 'ENCRE OU MOT ?', d: 'Touche la bonne couleur, plus vite que les autres', ico: '🎨' },
    majority: { n: 'LA MAJORITÉ', d: 'Pense comme le groupe', ico: '🧠' },
    bomb: { n: 'LA BOMBE', d: 'Ne la garde surtout pas', ico: '💣' },
    memory: { n: 'MÉMO FLASH', d: 'Mémorise, puis rejoue la séquence', ico: '⚡' }
  };
  var RULES = {
    normal: { ico: '🎯', t: 'NORMAL', d: 'Aucune règle spéciale. Profitez-en…' },
    double: { ico: '✖2', t: 'POINTS ×2', d: 'Tout compte double : les gains ET les pertes' },
    inverse: { ico: '🔄', t: 'INVERSÉ', d: '' },
    speed: { ico: '⚡', t: 'ACCÉLÉRÉ', d: 'Temps réduit de 40 %' },
    swap: { ico: '🔀', t: 'ÉCHANGE', d: 'À la fin, le 1er et le dernier échangent leurs scores' }
  };

  function inverseText(type) {
    if (type === 'stroop') return 'La consigne est inversée : ENCRE ↔ MOT';
    if (type === 'majority') return 'La MINORITÉ gagne !';
    if (type === 'bomb') return 'La bombe est un CADEAU : +150 pour celui qui la tient';
    if (type === 'memory') return 'Rejoue la séquence À L’ENVERS';
    return 'Tout est inversé';
  }
  function ruleText(id, type) { return id === 'inverse' ? inverseText(type) : RULES[id].d; }

  function dur(v) {
    var k = v.rules.indexOf('speed') >= 0 ? 0.6 : 1, t = v.type;
    return t === 'stroop' ? 12000 * k : t === 'majority' ? 10000 * k : t === 'bomb' ? 15000 * k : 10000 * k;
  }
  function timer(v) {
    var p = v.play;
    if (v.type === 'memory' && p.sub === 'show') return '<div class="tbar pq-tbar" data-end="' + p.showEnds + '" data-dur="3000"><i></i></div>';
    return '<div class="tbar pq-tbar" data-end="' + p.endsAt + '" data-dur="' + dur(v) + '"><i></i></div>';
  }
  function secs(v) {
    var p = v.play;
    var end = v.type === 'memory' && p.sub === 'show' ? p.showEnds : p.endsAt;
    return '<span class="secs pq-secs" data-end="' + end + '"></span>';
  }

  function glitch(txt) { return '<span class="pq-glitch" data-t="' + txt + '">' + txt + '</span>'; }

  function ruleCard(id, type, big) {
    var r = RULES[id];
    return '<div class="pq-rule r-' + id + (big ? ' big' : '') + '"><div class="ico">' + r.ico + '</div>' +
      '<div class="tt">' + glitch(r.t) + '</div><div class="dd">' + ruleText(id, type) + '</div></div>';
  }
  function chips(v) {
    return v.rules.map(function (id) {
      return '<span class="pq-chip r-' + id + '">' + RULES[id].ico + ' ' + RULES[id].t + '</span>';
    }).join('');
  }
  function roundLabel(v) { return v.finale ? 'FINALE' : 'MANCHE ' + v.round + '/' + v.rounds; }

  function delta(d) {
    if (!d) return '';
    return '<em class="d ' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</em>';
  }

  function board(v, ctx, deltas, anim) {
    var max = 1, i;
    for (i = 0; i < v.board.length; i++) if (v.board[i].score > max) max = v.board[i].score;
    var h = '<div class="pq-boardwrap">';
    if (v.teamsMode && v.teams) {
      h += '<div class="pq-teams">' + v.teams.map(function (t) {
        return '<div class="pq-team t' + t.team + '"><span>' + ctx.teamName(t.team) + '</span><b>' + t.score + '</b></div>';
      }).join('') + '</div>';
    }
    h += '<ol class="pq-board' + (anim ? ' anim' : '') + '">';
    v.board.forEach(function (e, k) {
      var off = false;
      (ctx.players || []).forEach(function (p) { if (p.id === e.id && p.connected === false) off = true; });
      var me = ctx.me && ctx.me.id === e.id;
      h += '<li class="pq-row' + (me ? ' me' : '') + (off ? ' off' : '') + (v.teamsMode && e.team != null ? ' tm' + e.team : '') +
        '" style="--w:' + Math.round(e.score / max * 100) + '%;--i:' + k + '">' +
        '<i class="bar"></i><span class="rk">' + e.rank + '</span>' + ctx.av(e.id, 34) +
        '<span class="nm">' + ctx.name(e.id) + '</span>' + (deltas ? delta(deltas[e.id]) : '') +
        '<span class="sc">' + e.score + '</span></li>';
    });
    return h + '</ol></div>';
  }

  /* ================== ÉCRAN COMMUN ================== */
  function topbar(v) {
    return '<div class="pq-top"><div class="pq-logo">' + glitch('PANIQUE') + '</div>' +
      '<div class="pq-mid"><span class="pq-chip round' + (v.finale ? ' fin' : '') + '">' + roundLabel(v) + '</span>' +
      (v.phase !== 'rule' ? chips(v) : '') + '</div>' +
      (v.phase === 'play' ? '<div class="pq-time">' + secs(v) + '</div>' : '<div class="pq-time"></div>') + '</div>';
  }

  function screenRule(v) {
    var t = TYPES[v.type];
    return '<div class="pq-alert" style="--shake:' + Math.min(7, 1 + v.round * 0.5).toFixed(1) + '">' +
      '<div class="pq-sirens"><i></i><i></i><i></i><i></i></div>' +
      '<div class="pq-warn">⚠ ' + (v.finale ? 'FINALE — PANIQUE GÉNÉRALE' : (v.rules.length > 1 ? 'NOUVELLES RÈGLES' : 'NOUVELLE RÈGLE')) + ' ⚠</div>' +
      '<div class="pq-rules n' + v.rules.length + '">' + v.rules.map(function (id) { return ruleCard(id, v.type, true); }).join('') + '</div>' +
      '<div class="pq-next"><span>' + t.ico + '</span> Épreuve : <b>' + t.n + '</b></div></div>' +
      '<div class="pq-hazard"></div>';
  }

  function screenPlay(v, ctx) {
    var p = v.play, h = '', t = TYPES[v.type], inv = v.rules.indexOf('inverse') >= 0, i;
    h += '<div class="pq-stage t-' + v.type + '">';
    h += '<div class="pq-kind">' + t.ico + ' ' + t.n + '</div>';
    if (v.type === 'stroop') {
      h += '<div class="pq-instr">Suis ' + (p.instr === 'ink' ? 'l’<b>ENCRE</b>' : 'le <b>MOT</b>') + '</div>';
      if (inv) h += '<div class="pq-inv">🔄 RÈGLE INVERSÉE : fais le contraire !</div>';
      h += '<div class="pq-word" style="color:' + COL[p.ink].c + '">' + COL[p.word].n + '</div>';
      h += '<div class="pq-legend">' + COL.map(function (c) { return '<span style="--c:' + c.c + '">' + c.g + '</span>'; }).join('') + '</div>';
    } else if (v.type === 'majority') {
      h += '<div class="pq-instr">Choisis comme ' + (inv ? 'la <b>MINORITÉ</b>' : 'la <b>MAJORITÉ</b>') + '</div>';
      if (inv) h += '<div class="pq-inv">🔄 RÈGLE INVERSÉE : sois original !</div>';
      h += '<div class="pq-syms">' + SETS[p.set].map(function (s) { return '<div class="pq-sym">' + s + '</div>'; }).join('') + '</div>';
    } else if (v.type === 'bomb') {
      h += '<div class="pq-instr">' + (inv ? 'Garde le <b>TRÉSOR</b> !' : 'Ne garde pas la <b>BOMBE</b> !') + '</div>';
      if (inv) h += '<div class="pq-inv">🔄 RÈGLE INVERSÉE : +150 pour le détenteur</div>';
      h += '<div class="pq-bombbig' + (inv ? ' gift' : '') + '">' + (inv ? '💰' : '💣') + '</div>';
      h += '<div class="pq-holder">' + ctx.av(p.holder, 64) + '<span>' + ctx.name(p.holder) + '</span></div>';
    } else if (v.type === 'memory') {
      if (p.sub === 'show') {
        h += '<div class="pq-instr">Regarde <b>ton téléphone</b> !</div>';
        h += '<div class="pq-seqph">' + new Array(p.len + 1).join('<span>?</span>') + '</div>';
        h += '<div class="pq-hint">Mémorise ' + p.len + ' symboles' + (inv ? ' — puis rejoue-les À L’ENVERS' : '') + '</div>';
      } else {
        h += '<div class="pq-instr">Rejoue la séquence' + (inv ? ' <b>À L’ENVERS</b>' : '') + '</div>';
        h += '<div class="pq-seqph go">' + new Array(p.len + 1).join('<span>●</span>') + '</div>';
        if (inv) h += '<div class="pq-inv">🔄 RÈGLE INVERSÉE</div>';
      }
    }
    if (v.type === 'bomb') h += '<div class="pq-count"><b>' + p.passes + '</b> passe' + (p.passes > 1 ? 's' : '') + '</div>';
    else h += '<div class="pq-count"><b>' + p.answered + '</b> / ' + p.expected + ' ont joué</div>';
    h += '</div>';
    return h;
  }

  function screenReveal(v, ctx) {
    var R = v.reveal, d = R.detail || {}, h = '<div class="pq-stage rev">', t = TYPES[R.type];
    h += '<div class="pq-kind">' + t.ico + ' RÉSULTATS</div>';
    if (R.type === 'stroop') {
      var c = COL[d.correct];
      h += '<div class="pq-answer" style="--c:' + c.c + '"><span class="g">' + c.g + '</span> Bonne réponse : <b>' + c.n + '</b></div>';
      h += orderList(R.order, ctx);
    } else if (R.type === 'majority') {
      h += '<div class="pq-syms res">' + SETS[d.set].map(function (s, i) {
        var win = d.winners.indexOf(i) >= 0;
        return '<div class="pq-sym' + (win ? ' win' : '') + '">' + s + '<b>' + d.counts[i] + '</b></div>';
      }).join('') + '</div>';
      h += '<div class="pq-hint">' + (d.winners.length ? 'Les gagnants : ' + (v.rules.indexOf('inverse') >= 0 ? 'la minorité !' : 'la majorité !') : 'Personne n’a voté…') + '</div>';
    } else if (R.type === 'bomb') {
      if (d.gift) h += '<div class="pq-boom gift">💰 ' + ctx.name(d.holder) + ' empoche le trésor !</div>';
      else h += '<div class="pq-boom">💥 BOOM ! ' + ctx.name(d.holder) + ' garde la bombe</div>';
      h += '<div class="pq-hint">' + d.passes + ' passe' + (d.passes > 1 ? 's' : '') + ' pendant la manche</div>';
    } else if (R.type === 'memory') {
      h += '<div class="pq-seqph res">' + d.target.map(function (i) {
        return '<span style="--c:' + COL[i].c + '">' + COL[i].g + '</span>';
      }).join('') + '</div>';
      h += '<div class="pq-hint">' + (v.rules.indexOf('inverse') >= 0 ? 'Séquence attendue (à l’envers)' : 'Séquence attendue') + '</div>';
      h += orderList(R.order, ctx);
    }
    if (R.swap) {
      h += '<div class="pq-swap"><span class="ic">🔀</span> ÉCHANGE ! ' + ctx.name(R.swap.hi) + ' <b>' + R.swap.hiScore + '</b> ⇄ <b>' + R.swap.loScore + '</b> ' + ctx.name(R.swap.lo) + '</div>';
    }
    return h + '</div>';
  }
  function orderList(order, ctx) {
    if (!order.length) return '<div class="pq-hint">Personne n’a réussi…</div>';
    return '<div class="pq-order">' + order.slice(0, 6).map(function (id, k) {
      return '<span class="o">' + (k + 1) + '. ' + ctx.av(id, 30) + ctx.name(id) + '</span>';
    }).join('') + '</div>';
  }

  function screen(v, ctx) {
    if (v.over) return '<div class="pq-wrap"><div class="pq-over">' + glitch('FIN DE PARTIE') + '</div></div>';
    var main;
    if (v.phase === 'rule') {
      return '<div class="pq-wrap rule">' + topbar(v) + '<div class="pq-body solo">' + screenRule(v) + '</div></div>';
    }
    main = v.phase === 'play' ? screenPlay(v, ctx) : screenReveal(v, ctx);
    return '<div class="pq-wrap">' + topbar(v) +
      (v.phase === 'play' ? timer(v) : '') +
      '<div class="pq-body"><div class="pq-main">' + main + '</div>' +
      '<aside class="pq-side">' + board(v, ctx, v.phase === 'reveal' ? v.reveal.deltas : null, v.phase === 'reveal') + '</aside></div></div>';
  }

  /* ================== MANETTE ================== */
  function padTop(v) {
    var me = v.me || { score: 0 };
    return '<div class="pq-ptop"><span class="pq-chip round' + (v.finale ? ' fin' : '') + '">' + roundLabel(v) + '</span>' +
      '<span class="pq-score"><b>' + me.score + '</b> pts</span></div>' +
      '<div class="pq-pchips">' + chips(v) + '</div>';
  }
  function colButtons(disabled, sel) {
    return '<div class="pq-grid">' + COL.map(function (c, i) {
      return '<button class="pq-col' + (sel === i ? ' sel' : '') + '" style="--c:' + c.c + '" data-act="pick" data-c="' + i + '"' +
        (disabled ? ' disabled' : '') + ' aria-label="' + c.n.toLowerCase() + '"><span>' + c.g + '</span></button>';
    }).join('') + '</div>';
  }

  function pad(v, ctx) {
    if (v.over) return '<div class="pq-pwrap"><div class="pq-over">' + glitch('FIN DE PARTIE') + '</div></div>';
    var me = v.me || {}, h = '<div class="pq-pwrap">', inv = v.rules.indexOf('inverse') >= 0, p = v.play, t = TYPES[v.type];
    h += padTop(v);

    if (v.phase === 'rule') {
      h += '<div class="pq-alert small" style="--shake:' + Math.min(5, 1 + v.round * 0.4).toFixed(1) + '"><div class="pq-sirens"><i></i><i></i><i></i></div>' +
        '<div class="pq-warn">⚠ ' + (v.finale ? 'FINALE' : 'RÈGLE') + ' ⚠</div>' +
        '<div class="pq-rules n' + v.rules.length + '">' + v.rules.map(function (id) { return ruleCard(id, v.type, false); }).join('') + '</div>' +
        '<div class="pq-next">' + t.ico + ' <b>' + t.n + '</b></div><div class="pq-hint">Prépare-toi…</div></div>';
      return h + '</div>';
    }

    if (v.phase === 'play') {
      h += timer(v);
      if (v.type === 'stroop') {
        h += '<div class="pq-prompt"><div class="pq-instr">Suis ' + (p.instr === 'ink' ? 'l’<b>ENCRE</b>' : 'le <b>MOT</b>') + '</div>' +
          (inv ? '<div class="pq-inv">🔄 INVERSÉ !</div>' : '') +
          '<div class="pq-word" style="color:' + COL[p.ink].c + '">' + COL[p.word].n + '</div></div>';
        h += colButtons(!!me.status, -1);
        h += me.status === 'ok' ? '<div class="pq-status ok">✔ Bien joué ! Attends les autres…</div>'
          : me.status === 'bad' ? '<div class="pq-status bad">✖ Raté ! −50</div>' : '<div class="pq-status">Touche la bonne couleur</div>';
      } else if (v.type === 'majority') {
        var voted = me.vote != null;
        h += '<div class="pq-prompt"><div class="pq-instr">Choisis comme ' + (inv ? 'la <b>MINORITÉ</b>' : 'la <b>MAJORITÉ</b>') + '</div>' +
          (inv ? '<div class="pq-inv">🔄 INVERSÉ !</div>' : '') + '</div>';
        h += '<div class="pq-grid">' + SETS[p.set].map(function (s, i) {
          return '<button class="pq-symb' + (me.vote === i ? ' sel' : '') + '" data-act="pick" data-c="' + i + '"' + (voted ? ' disabled' : '') + '>' + s + '</button>';
        }).join('') + '</div>';
        h += '<div class="pq-status' + (voted ? ' ok' : '') + '">' + (voted ? '✔ Vote enregistré, attends les autres…' : 'Un seul vote : réfléchis bien !') + '</div>';
      } else if (v.type === 'bomb') {
        var gift = inv;
        if (me.has) {
          h += '<div class="pq-bombbig has' + (gift ? ' gift' : '') + '">' + (gift ? '💰' : '💣') + '</div>';
          h += '<div class="pq-instr">' + (gift ? 'C’est un <b>TRÉSOR</b> : garde-le !' : '<b>PASSE-LA !</b>') + '</div>';
          h += '<div class="pq-targets">' + (me.targets || []).map(function (id) {
            return '<button class="pq-tg" data-act="pass" data-to="' + ctx.esc(id) + '">' + ctx.av(id, 40) + '<span>' + ctx.name(id) + '</span></button>';
          }).join('') + '</div>';
          if (gift) h += '<div class="pq-hint">Mais les autres vont te le voler…</div>';
        } else {
          h += '<div class="pq-bombbig far' + (gift ? ' gift' : '') + '">' + (gift ? '💰' : '💣') + '</div>';
          h += '<div class="pq-holder">' + ctx.av(p.holder, 56) + '<span>' + ctx.name(p.holder) + '</span></div>';
          h += '<div class="pq-status">' + (gift ? 'Il tient le trésor… vole-le !' : 'Il la tient ! Ouf, pas toi.') + '</div>';
        }
      } else if (v.type === 'memory') {
        if (p.sub === 'show') {
          var seq = me.seq || [];
          h += '<div class="pq-instr">Mémorise' + (inv ? ' <span class="pq-inv in">puis rejoue À L’ENVERS</span>' : '') + '</div>';
          h += '<div class="pq-seq n' + seq.length + '">' + seq.map(function (i, k) {
            return '<div class="pq-tile" style="--c:' + COL[i].c + '"><small>' + (k + 1) + '</small><span>' + COL[i].g + '</span></div>';
          }).join('') + '</div>';
        } else {
          var dots = '';
          for (var k = 0; k < p.len; k++) dots += '<i class="' + (k < (me.prog || 0) ? 'on' : '') + '"></i>';
          h += '<div class="pq-instr">Rejoue la séquence' + (inv ? ' <b>À L’ENVERS</b>' : '') + '</div><div class="pq-dots">' + dots + '</div>';
          h += colButtons(!!me.status, -1);
          h += me.status === 'ok' ? '<div class="pq-status ok">✔ Parfait ! Attends les autres…</div>'
            : me.status === 'bad' ? '<div class="pq-status bad">✖ Raté…</div>' : '<div class="pq-status">Tape dans le bon ordre</div>';
        }
      }
      return h + '</div>';
    }

    // reveal
    var R = v.reveal, d = me.delta || 0, rank = '—';
    v.board.forEach(function (e) { if (me.id === e.id) rank = e.rank; });
    h += '<div class="pq-revpad"><div class="pq-delta ' + (d > 0 ? 'up' : d < 0 ? 'dn' : '') + '">' + (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d) + '</div>' +
      '<div class="pq-instr">' + (d > 0 ? 'Bien joué !' : d < 0 ? 'Aïe…' : 'Rien cette fois') + '</div>';
    if (R.swap && (R.swap.hi === me.id || R.swap.lo === me.id)) {
      h += '<div class="pq-swap"><span class="ic">🔀</span> ' + (R.swap.hi === me.id ? 'Tu perds ta place de leader !' : 'Tu récupères le score du leader !') + '</div>';
    } else if (R.swap) h += '<div class="pq-swap"><span class="ic">🔀</span> Échange de scores !</div>';
    h += '<div class="pq-rank">Classement : <b>' + rank + (rank === 1 ? 'er' : 'e') + '</b></div></div>';
    return h + '</div>';
  }

  /* ================== Sons & vibrations ================== */
  function onView(prev, v, ctx) {
    if (!v || v.over) return;
    var tone = ctx.tone || function () {}, buzz = ctx.buzz || function () {};
    var newKey = !prev || prev.key !== v.key;
    if (newKey && v.phase === 'rule') {
      if (ctx.isScreen) tone([440, 330, 440, 330], 0.1, 'square', 0.06);
      else buzz([60, 40, 60]);
    }
    if (newKey && v.phase === 'reveal' && v.me && !ctx.isScreen) {
      if (v.me.delta > 0) { tone([660, 880, 1100], 0.08, 'triangle', 0.1); buzz(40); }
      else if (v.me.delta < 0) { tone([220, 160], 0.14, 'sawtooth', 0.08); buzz([90, 40, 90]); }
    }
    if (v.me && prev && prev.me && !ctx.isScreen) {
      if (v.me.status !== prev.me.status) {
        if (v.me.status === 'ok') { tone([880, 1175], 0.09, 'triangle', 0.12); buzz(30); }
        else if (v.me.status === 'bad') { tone([180, 140], 0.15, 'sawtooth', 0.1); buzz([80, 40, 80]); }
      }
      if (v.me.has && !prev.me.has) { tone([300, 300, 300], 0.08, 'square', 0.1); buzz([200, 80, 200]); }
      if (v.me.vote != null && prev.me.vote == null) buzz(25);
    }
  }

  window.KOMBO.games.panique = { screen: screen, pad: pad, onView: onView };
})();

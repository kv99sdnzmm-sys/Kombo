/* ESCAPE GAME — rendu client (écran commun = la salle ; manette = indices privés + énigme partagée) */
(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
(function () {
  var lastCtx = null;
  var KIND_LABEL = { digits: 'Cadenas à code', word: 'Mot de passe', seq: 'Séquence à respecter', dial: 'Cadenas à symboles', combine: 'Objets à combiner' };
  var KIND_ICON = { digits: '🔢', word: '🔤', seq: '🔀', dial: '🔮', combine: '🧩' };
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  function mmss(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function theme(v) { return 'th-' + String((v.scen && v.scen.id) || 'manoir').replace(/[^a-z]/g, ''); }
  function clock(v, cls) {
    if (v.over) return '';
    if (v.phase === 'transition') return '<div class="es-clock ' + (cls || '') + ' paused" aria-label="Chrono en pause">' + mmss(v.leftMs) + '</div>';
    return '<div class="es-clock ' + (cls || '') + '" data-end="' + v.endsAt + '" aria-label="Temps restant">' + mmss(v.endsAt - (lastCtx && lastCtx.now ? lastCtx.now() : v.endsAt)) + '</div>';
  }
  function bar(v) {
    if (v.over || v.phase === 'transition') return '';
    return '<div class="tbar es-bar" data-end="' + v.endsAt + '" data-dur="' + v.dur + '"><i></i></div>';
  }
  function ambience() {
    return '<div class="es-fx" aria-hidden="true"><i class="f1"></i><i class="f2"></i><i class="f3"></i><i class="p1"></i><i class="p2"></i><i class="p3"></i><i class="p4"></i><i class="p5"></i></div>';
  }
  function progress(v) {
    var h = '<ol class="es-prog" aria-label="Progression">';
    (v.progress || []).forEach(function (p) {
      h += '<li class="' + p.state + '"><span class="ic">' + (p.state === 'done' ? '✔' : p.icon) + '</span>' +
        (p.name ? '<span class="nm">' + p.name.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>' : '<span class="nm">?</span>') + '</li>';
    });
    return h + '</ol>';
  }

  /* ---------- écran commun ---------- */
  function slotsPublic(v) {
    var n = v.room.len, h = '<div class="es-slots" aria-label="Saisie en cours">';
    for (var i = 0; i < n; i++) h += '<span class="es-slot' + (i < v.filled ? ' on' : '') + '"></span>';
    return h + '</div>';
  }

  function screen(v, ctx) {
    lastCtx = ctx;
    if (v.over) return '<div class="es ' + theme(v) + '">' + ambience() + '<div class="es-center"><div class="es-bigicon">' + v.scen.icon + '</div></div></div>';
    var h = '<div class="es ' + theme(v) + ' es-screen">' + ambience();
    h += '<header class="es-head"><div class="es-brand"><span>' + v.scen.icon + '</span><b>' + ctx.esc(v.scen.name) + '</b></div>' + clock(v, 'big') + '</header>' + bar(v);
    h += progress(v);
    if (v.phase === 'transition') {
      h += '<main class="es-main es-solved"><div class="es-bigicon pop">🔓</div><h1 class="es-title">Salle résolue !</h1><p class="es-lead">' + ctx.esc(v.done || '') + '</p>' +
        '<p class="es-sub">Chrono en pause… la salle suivante arrive.</p></main>';
    } else {
      h += '<main class="es-main"><div class="es-roomcard"><div class="es-roomicon">' + v.room.icon + '</div><div class="es-roomtxt">' +
        '<div class="es-kicker">Salle ' + (v.idx + 1) + ' / ' + v.total + ' · ' + KIND_ICON[v.room.kind] + ' ' + KIND_LABEL[v.room.kind] + '</div>' +
        '<h1 class="es-title">' + ctx.esc(v.room.name) + '</h1><p class="es-lead">' + ctx.esc(v.room.intro) + '</p></div></div>';
      h += '<div class="es-goal"><div class="es-goalt">' + ctx.esc(v.room.prompt) + '</div>' + slotsPublic(v) + '</div>';
      h += '<div class="es-rule">' + (v.solo ? 'Seul face au chrono : cherche tous les indices sur ta manette.' : '🗣️ Décrivez vos objets à voix haute : personne ne voit les mêmes indices !') + '</div>';
    }
    h += '<footer class="es-foot"><div class="es-team">';
    (v.players || []).forEach(function (p) {
      h += '<span class="es-pl' + (p.connected ? '' : ' off') + '">' + ctx.av(p.id, 44) + '<b>' + ctx.name(p.id) + '</b></span>';
    });
    h += '</div><div class="es-stats"><span>💡 Indices <b>' + v.hintsUsed + '/' + v.hintsMax + '</b></span><span>❌ Erreurs <b>' + v.errors + '</b></span></div></footer>';
    return h + '</div>';
  }

  /* ---------- manette ---------- */
  function items(v, ctx) {
    var list = v.items || [];
    var h = '<section class="es-items" aria-label="Tes indices"><div class="es-sech">' + (v.solo ? '🔎 Tous les indices' : '🔎 Ce que TU vois (décris-le aux autres)') + '</div>';
    list.forEach(function (it, i) {
      h += '<article class="es-item" style="--i:' + i + '"><div class="ic">' + it.i + '</div><div class="tx"><b>' + ctx.esc(it.t) + (it.n ? ' <span class="es-n">N° ' + it.n + '</span>' : '') + '</b><p>' + ctx.esc(it.x) + '</p></div></article>';
    });
    return h + '</section>';
  }

  function entryBoxes(len, chars) {
    var h = '<div class="es-slots big" aria-live="polite">';
    for (var i = 0; i < len; i++) h += '<span class="es-slot' + (chars[i] ? ' on' : '') + '">' + (chars[i] ? chars[i] : '') + '</span>';
    return h + '</div>';
  }
  var ACTS = '<div class="es-acts"><button class="btn alt" data-act="del" aria-label="Effacer le dernier">⌫ Effacer</button><button class="btn good" data-act="submit">Valider ✔</button></div>';

  function puzzle(v, ctx) {
    var k = v.room.kind, e = v.entry || {}, h = '';
    if (k === 'digits') {
      h += entryBoxes(v.room.len, String(e.txt || '').split(''));
      h += '<div class="es-pad num">';
      '123456789'.split('').forEach(function (d) { h += '<button class="es-key" data-act="digit" data-d="' + d + '">' + d + '</button>'; });
      h += '<button class="es-key alt" data-act="del" aria-label="Effacer">⌫</button><button class="es-key" data-act="digit" data-d="0">0</button><button class="es-key ok" data-act="submit" aria-label="Valider">✔</button></div>';
    } else if (k === 'word') {
      h += entryBoxes(v.room.len, String(e.txt || '').split(''));
      h += '<div class="es-pad letters">';
      LETTERS.forEach(function (l) { h += '<button class="es-key sm" data-act="letter" data-l="' + l + '">' + l + '</button>'; });
      h += '</div>' + ACTS;
    } else if (k === 'seq') {
      var chosen = e.seq || [], byId = {};
      (v.opts || []).forEach(function (o) { byId[o.id] = o; });
      h += '<div class="es-slots seq">';
      for (var i = 0; i < v.room.len; i++) {
        var o = byId[chosen[i]];
        h += '<span class="es-slot' + (o ? ' on' : '') + '"><em>' + (i + 1) + '</em>' + (o ? o.i : '') + '</span>';
      }
      h += '</div><div class="es-opts">';
      (v.opts || []).forEach(function (o) {
        var n = chosen.indexOf(o.id);
        h += '<button class="es-opt' + (n >= 0 ? ' used' : '') + '" data-act="seq" data-s="' + ctx.esc(o.id) + '"' + (n >= 0 ? ' disabled' : '') + '><span class="oi">' + o.i + '</span><span>' + ctx.esc(o.l) + '</span>' + (n >= 0 ? '<em>' + (n + 1) + '</em>' : '') + '</button>';
      });
      h += '</div><div class="es-acts"><button class="btn alt" data-act="del">↩ Retirer</button><button class="btn good" data-act="submit">Valider ✔</button></div>';
    } else if (k === 'dial') {
      h += '<div class="es-dials">';
      (v.wheels || []).forEach(function (w, i) {
        var p = (e.pos || [])[i] || 0;
        h += '<div class="es-dial"><button class="es-key sm" data-act="dial" data-w="' + i + '" data-dir="1" aria-label="Molette ' + (i + 1) + ' suivant">▲</button>' +
          '<div class="es-sym" aria-label="Molette ' + (i + 1) + '">' + w[p] + '</div>' +
          '<button class="es-key sm" data-act="dial" data-w="' + i + '" data-dir="-1" aria-label="Molette ' + (i + 1) + ' précédent">▼</button><small>' + (i + 1) + '</small></div>';
      });
      h += '</div><div class="es-acts"><button class="btn good wide" data-act="submit">Ouvrir le cadenas 🔓</button></div>';
    } else {
      var sel = e.sel || [];
      h += '<div class="es-combo">';
      for (var n2 = 1; n2 <= (v.slots || 0); n2++) {
        var on = sel.indexOf(n2) >= 0;
        h += '<button class="es-key tok' + (on ? ' sel' : '') + '" data-act="tog" data-n="' + n2 + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + n2 + '</button>';
      }
      h += '</div><p class="es-note">Objets choisis : <b>' + (sel.length ? sel.slice().sort().join(' + ') : 'aucun') + '</b> (' + v.room.len + ' à combiner)</p>';
      h += '<div class="es-acts"><button class="btn alt" data-act="clear">Vider</button><button class="btn good" data-act="submit">Combiner ⚙️</button></div>';
    }
    return h;
  }

  function hintBox(v, ctx) {
    var h = '<section class="es-hints">';
    (v.hintTexts || []).forEach(function (t) { h += '<div class="es-hint">💡 ' + ctx.esc(t) + '</div>'; });
    if (v.hintsMax > 0) {
      h += '<button class="btn alt es-hintbtn" data-act="hint"' + (v.hintLeft > 0 ? '' : ' disabled') + '>💡 Demander un indice <small>(−1 min · ' + Math.max(0, v.hintsMax - v.hintsUsed) + ' restant' + (v.hintsMax - v.hintsUsed > 1 ? 's' : '') + ')</small></button>';
    }
    return h + '</section>';
  }

  function pad(v, ctx) {
    lastCtx = ctx;
    var h = '<div class="es ' + theme(v) + ' es-pad-root">' + ambience();
    h += '<header class="es-phead"><span class="es-pbrand">' + v.scen.icon + ' ' + (v.idx + 1) + '/' + v.total + '</span>' + clock(v, 'sm') + '<span class="es-perr">❌ ' + v.errors + '</span></header>' + bar(v);
    if (v.over) return h + '<div class="es-center"><h2 class="h2">Partie terminée</h2><p class="muted">Regarde l\'écran principal.</p></div></div>';
    if (v.phase === 'transition') {
      return h + '<div class="es-center es-solved"><div class="es-bigicon pop">🔓</div><h2 class="h2">Salle résolue !</h2><p class="lead">' + ctx.esc(v.done || '') + '</p><p class="muted">Chrono en pause…</p></div></div>';
    }
    h += '<div class="es-ptitle"><span class="es-roomicon sm">' + v.room.icon + '</span><div><div class="es-kicker">' + KIND_ICON[v.room.kind] + ' ' + KIND_LABEL[v.room.kind] + '</div><b>' + ctx.esc(v.room.name) + '</b></div></div>';
    h += '<p class="es-ctx">' + ctx.esc(v.room.intro) + '</p>';
    h += items(v, ctx);
    h += '<section class="es-puzzle"><div class="es-sech">' + (v.solo ? '🧩 L\'énigme' : '🧩 L\'énigme (commune à toute l\'équipe)') + '</div><p class="es-prompt">' + ctx.esc(v.room.prompt) + '</p>' + puzzle(v, ctx) + '</section>';
    h += hintBox(v, ctx);
    return h + '</div>';
  }

  /* ---------- horloge vivante (mm:ss) ---------- */
  if (typeof document !== 'undefined' && typeof setInterval === 'function') {
    setInterval(function () {
      if (!lastCtx || !lastCtx.now) return;
      var t = lastCtx.now();
      var els = document.querySelectorAll('.es-clock[data-end]');
      for (var i = 0; i < els.length; i++) {
        var ms = +els[i].getAttribute('data-end') - t, txt = mmss(ms);
        if (els[i].textContent !== txt) els[i].textContent = txt;
        els[i].classList.toggle('low', ms < 120000);
        els[i].classList.toggle('crit', ms < 30000);
      }
    }, 250);
  }

  function flash(cls) {
    if (typeof document === 'undefined') return;
    try {
      var el = document.querySelector('.g-escape .es');
      if (!el) return;
      el.classList.add(cls);
      setTimeout(function () { el.classList.remove(cls); }, 700);
    } catch (e) { /* facultatif */ }
  }

  window.KOMBO.games.escape = {
    howto: [
      { icon: '🔒', title: 'Enfermés !', text: "L'équipe est piégée dans une salle et doit s'échapper avant la fin du chrono." },
      { icon: '🗣️', title: 'Décrivez vos objets', text: 'Chaque téléphone montre des indices différents : décrivez-les à voix haute, personne ne voit tout.' },
      { icon: '🧩', title: 'Résolvez ensemble', text: "Codes, mots, séquences, symboles ou objets à combiner : n'importe quel téléphone peut valider." },
      { icon: '💡', title: 'Indices et erreurs', text: 'Un indice coûte 1 minute et une erreur 10 secondes : réfléchissez avant de valider !' },
    ],
    screen: screen,
    pad: pad,
    onView: function (prev, v, ctx) {
      if (!v || !ctx) return;
      lastCtx = ctx;
      try {
        var ev = v.event, pe = prev && prev.event;
        if (ev && (!pe || ev.seq !== pe.seq) && ev.type) {
          if (ev.type === 'bad') { ctx.tone([196, 147], 0.2, 'sawtooth', 0.1); ctx.buzz([80, 40, 120]); flash('flash-bad'); }
          else if (ev.type === 'room') { ctx.tone([523, 659, 784], 0.14, 'triangle', 0.1); ctx.buzz(60); flash('flash-ok'); }
          else if (ev.type === 'hint') { ctx.tone([440, 554], 0.12, 'sine', 0.08); flash('flash-hint'); }
          else if (ev.type === 'win') { ctx.tone([523, 659, 784, 1047], 0.14, 'triangle', 0.1); ctx.buzz([60, 40, 60, 40, 120]); }
          else if (ev.type === 'lose') { ctx.tone([330, 262, 196], 0.2, 'sawtooth', 0.1); ctx.buzz([200]); }
        }
      } catch (e) { /* sons facultatifs */ }
    },
  };
})();

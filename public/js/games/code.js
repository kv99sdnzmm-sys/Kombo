/* LE CODE SECRET — rendu client (écran commun + manette) */
(function () {
  'use strict';
  const K = (window.KOMBO = window.KOMBO || {});
  K.games = K.games || {};

  const DIG = '0123456789';

  /* Pluie de chiffres décorative (déterministe) */
  function rain(count) {
    let h = '<div class="gc-rain" aria-hidden="true">';
    for (let i = 0; i < count; i++) {
      let s = '';
      for (let j = 0; j < 16; j++) s += DIG[(i * 7 + j * 3 + i * j) % 10] + '\n';
      h += `<span style="--x:${((i + 0.5) * 100 / count).toFixed(2)}%;--d:${9 + ((i * 5) % 7)}s;--o:${-((i * 3) % 9)}s">${s}</span>`;
    }
    return h + '</div>';
  }

  function hearts(v) {
    let h = '';
    for (let i = 0; i < v.maxLives; i++) h += `<span class="gc-heart ${i < v.lives ? 'on' : 'off'}" aria-hidden="true">♥</span>`;
    return `<div class="gc-hearts" role="img" aria-label="${v.lives} vie${v.lives > 1 ? 's' : ''} restante${v.lives > 1 ? 's' : ''}">${h}</div>`;
  }

  /* Tuiles du code : saisie en cours (draft) ou code résolu (solved) */
  function tiles(n, text, mode) {
    let h = '';
    for (let i = 0; i < n; i++) {
      const ch = text[i];
      const on = ch !== undefined;
      const cls = mode === 'solved' ? 'on gold' : on ? 'on' + (i === text.length - 1 ? ' last' : '') : '';
      h += `<span class="gc-tile ${cls}" style="--i:${i}">${on ? ch : ''}</span>`;
    }
    return h;
  }

  function attemptRow(a, n) {
    let pips = '';
    for (let i = 0; i < n; i++) pips += `<i class="${i < a.exact ? 'on' : ''}"></i>`;
    return `<li class="gc-att"><span class="gc-g">${a.guess.split('').map(d => `<b>${d}</b>`).join('')}</span>` +
      `<span class="gc-pips" aria-hidden="true">${pips}</span>` +
      `<span class="gc-fb">${a.exact}/${n} bien placé${a.exact > 1 ? 's' : ''}</span></li>`;
  }

  function timerBlock(v) {
    return `<div class="tbar gc-tbar" data-end="${v.endsAt}" data-dur="${v.dur}"><i></i></div>`;
  }

  /* ---------- ÉCRAN COMMUN ---------- */
  function screen(v, ctx) {
    if (v.over) {
      return `${rain(14)}<div class="gc-solved"><h1 class="gc-big">${v.result && v.result.win ? 'COFFRE OUVERT' : 'COFFRE VERROUILLÉ'}</h1></div>`;
    }
    const n = v.digits;
    const top = `<header class="gc-top">
      <div class="gc-badge"><small>Manche</small><b>${v.round}/${v.rounds}</b></div>
      <div class="gc-brand">LE CODE SECRET</div>
      ${hearts(v)}
      <div class="gc-timer">${v.phase === 'playing' ? `<span class="secs" data-end="${v.endsAt}"></span><small>s</small>` : '<small>✓</small>'}</div>
    </header>${v.phase === 'playing' ? timerBlock(v) : '<div class="gc-tbar gc-tbar-off"></div>'}`;

    let main;
    if (v.phase === 'solved') {
      main = `<main class="gc-main gc-solvedwrap"><section class="gc-vault gc-solved">
        <div class="gc-burst" aria-hidden="true"></div>
        <h1 class="gc-big">CODE DÉCHIFFRÉ !</h1>
        <div class="gc-tiles n${n}">${tiles(n, v.lastCode || '', 'solved')}</div>
        <p class="gc-points">+100 <span>+${v.bonus} bonus temps</span></p>
        <p class="gc-sub">Nouvelle manche, nouveaux indices…</p>
      </section></main>`;
    } else {
      const err = v.lastEvent === 'wrong' && !v.draft ? ' err' : '';
      const hist = v.attempts.length
        ? `<ul class="gc-attlist">${v.attempts.map(a => attemptRow(a, n)).join('')}</ul>`
        : '<p class="gc-empty">Aucun essai pour l\'instant.<br>Chaque erreur coûte une vie.</p>';
      main = `<main class="gc-main">
        <section class="gc-vault">
          <div class="gc-dial" aria-hidden="true"></div>
          <div class="gc-tiles n${n}${err}" aria-label="Code en cours de saisie">${tiles(n, v.draft, 'draft')}</div>
          <p class="gc-sub">Lisez vos indices à voix haute, puis saisissez le code ensemble.</p>
        </section>
        <aside class="gc-hist"><h3>Essais</h3>${hist}</aside>
      </main>`;
    }

    const crew = v.order.map(id => {
      const pl = ctx.players.find(p => p.id === id);
      const off = pl && pl.connected === false;
      const c = v.clueCounts[id] || 0;
      return `<div class="gc-p${off ? ' off' : ''}">${ctx.av(id, 52)}<span class="gc-pn">${ctx.name(id)}</span><span class="gc-pc"><b>${c}</b> indice${c > 1 ? 's' : ''}</span></div>`;
    }).join('');

    return `${rain(18)}${top}${main}<footer class="gc-crew">${crew}</footer>`;
  }

  /* ---------- MANETTE ---------- */
  function pad(v, ctx) {
    if (v.over) {
      return `${rain(6)}<div class="gc-solved"><h1 class="gc-big">${v.result && v.result.win ? 'COFFRE OUVERT' : 'COFFRE VERROUILLÉ'}</h1></div>`;
    }
    const n = v.digits;
    const head = `<header class="gc-ptop">
      <span class="gc-r">M${v.round}/${v.rounds}</span>${hearts(v)}
      <span class="gc-pt">${v.phase === 'playing' ? '<span class="secs" data-end="' + v.endsAt + '"></span>s' : '✓'}</span>
    </header>${v.phase === 'playing' ? timerBlock(v) : '<div class="gc-tbar gc-tbar-off"></div>'}`;

    if (v.phase === 'solved') {
      return `${rain(6)}${head}<section class="gc-solved gc-psolved">
        <div class="gc-burst" aria-hidden="true"></div>
        <h1 class="gc-big">CODE DÉCHIFFRÉ !</h1>
        <div class="gc-tiles n${n}">${tiles(n, v.lastCode || '', 'solved')}</div>
        <p class="gc-points">+100 <span>+${v.bonus} bonus</span></p>
        <p class="gc-sub">Nouveaux indices dans un instant…</p></section>`;
    }

    const mine = v.mine || { clues: [], borrowed: [] };
    const err = v.lastEvent === 'wrong' && !v.draft ? ' err' : '';
    const last = v.attempts[v.attempts.length - 1];
    const lastLine = last && !v.draft
      ? `<p class="gc-last">Dernier essai <b>${last.guess}</b> → ${last.exact}/${n} bien placé${last.exact > 1 ? 's' : ''}</p>` : '';

    let clues = mine.clues.map((t, i) => `<li class="gc-clue"><span class="gc-num">${i + 1}</span><p>${ctx.esc(t)}</p></li>`).join('');
    clues += mine.borrowed.map(b => `<li class="gc-clue gc-borrowed"><span class="gc-num">↯</span><p>${ctx.esc(b.text)}<small>Indice de ${ctx.name(b.from)} (hors ligne)</small></p></li>`).join('');
    if (!clues) clues = '<li class="gc-clue"><p>Vous n\'avez pas d\'indice : aidez les autres à raisonner !</p></li>';

    const ready = v.draft.length === n;
    let keys = '';
    for (let d = 1; d <= 9; d++) keys += `<button class="gc-key" data-act="digit" data-d="${d}">${d}</button>`;
    keys += '<button class="gc-key del" data-act="del" aria-label="Effacer le dernier chiffre">⌫</button>';
    keys += '<button class="gc-key" data-act="digit" data-d="0">0</button>';
    keys += `<button class="gc-key ok" data-act="submit" aria-label="Valider le code"${ready ? '' : ' disabled'}>✓</button>`;

    return `${rain(6)}${head}
      <section class="gc-pdraft">
        <div class="gc-tiles n${n}${err}" aria-label="Code en cours de saisie">${tiles(n, v.draft, 'draft')}</div>
        <button class="gc-clear" data-act="clear" aria-label="Tout effacer"${v.draft ? '' : ' disabled'}>✕</button>
      </section>${lastLine}
      <section class="gc-pclues"><p class="gc-hint">🗣️ Lisez vos indices à voix haute — ne les montrez pas !</p><ol class="gc-cl">${clues}</ol></section>
      <section class="gc-keys">${keys}</section>`;
  }

  /* ---------- hooks ---------- */
  function onView(prev, v, ctx) {
    try {
      if (!prev) return;
      if (v.attempts.length > prev.attempts.length && v.lastEvent === 'wrong') {
        ctx.tone && ctx.tone([196, 147], 0.16, 'sawtooth', 0.09);
        ctx.buzz && ctx.buzz([90, 40, 90]);
      } else if (prev.phase === 'playing' && v.phase === 'solved') {
        ctx.tone && ctx.tone([523, 659, 784, 1047], 0.13, 'triangle', 0.1);
        ctx.buzz && ctx.buzz([40, 30, 40, 30, 120]);
      } else if (prev.phase === 'solved' && v.phase === 'playing') {
        ctx.tone && ctx.tone([440, 554], 0.12, 'sine', 0.08);
      } else if (!ctx.isScreen && v.draft.length !== prev.draft.length) {
        ctx.buzz && ctx.buzz(8);
      }
    } catch (e) { /* sons/vibrations facultatifs */ }
  }

  function resultExtra(v, ctx) {
    if (!v || !v.reveal) return '';
    const label = v.result && v.result.win ? 'Dernier code déchiffré' : 'Le code était';
    return `<div class="g-code gc-reveal"><small>${label}</small><div class="gc-tiles n${v.reveal.length}">${tiles(v.reveal.length, v.reveal, 'solved')}</div></div>`;
  }

  K.games.code = { screen, pad, onView, resultExtra };
})();

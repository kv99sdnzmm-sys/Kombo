(window.KOMBO = window.KOMBO || {}).games = window.KOMBO.games || {};
window.KOMBO.games.defis = {
  howto: [
    { icon: '🎲', title: 'Un joueur est tiré au sort', text: 'À chaque tour, quelqu’un choisit sur son téléphone : Question ou Défi.' },
    { icon: '🃏', title: 'La carte s’affiche', text: 'La carte apparaît sur l’écran : on répond à voix haute ou on relève le défi devant tout le monde.' },
    { icon: '👍', title: 'Les autres jugent', text: 'Chacun vote Valide ou Refuse depuis son téléphone. La majorité décide.' },
    { icon: '🏆', title: 'Des points pour l’audace', text: 'Défi réussi : 2 points. Question : 1 point. On peut passer une fois (−1).' },
  ],
  screen(v, ctx) {
    const nm = id => ctx.name(id), cur = v.cur ? `<div class="df-cur">${ctx.av(v.cur, 64)}<b>${nm(v.cur)}</b></div>` : '';
    const sc = [...v.scores].sort((a, b) => b.score - a.score).map(s => `<span class="chip">${ctx.av(s.id, 28)} ${nm(s.id)} <b>${s.score}</b></span>`).join('');
    let mid = '';
    if (v.phase === 'pick') mid = `<div class="h2">C’est le tour de</div>${cur}<p class="lead">Question ou Défi ? Il choisit sur son téléphone…</p>`;
    else if (v.phase === 'play') mid = `${cur}<div class="df-card ${v.kind}"><span class="df-k">${v.kind === 'd' ? '🔥 DÉFI' : '💬 QUESTION'}</span><div class="df-t">${ctx.esc(v.card)}</div></div>`;
    else if (v.phase === 'vote') mid = `<div class="df-card ${v.kind}"><span class="df-k">${v.kind === 'd' ? '🔥 DÉFI' : '💬 QUESTION'}</span><div class="df-t">${ctx.esc(v.card)}</div></div><div class="h2">Valide ou refuse ? <span class="gold">${v.voted}/${v.voters}</span></div>`;
    else if (v.phase === 'verdict' && v.verdict) { const d = v.verdict; mid = `${cur}<div class="df-verdict ${d.win ? 'win' : 'lose'}"><div class="h1">${d.win ? '✅ Validé !' : d.why === 'skip' ? '⏭️ Passé' : '❌ Refusé'}</div><p class="lead">👍 ${d.ok} · 👎 ${d.no}${d.pts ? ` · +${d.pts} pt${d.pts > 1 ? 's' : ''}` : ''}</p></div>`; }
    return `<div class="stack center"><div class="row"><span class="pill">Tour ${Math.min(v.turn, v.total)}/${v.total}</span><span class="pill">${{ famille: '👨‍👩‍👧 Famille', amis: '🎉 Amis', soiree: '🍸 Soirée' }[v.level]}</span></div>${v.phase !== 'verdict' ? `<div class="tbar" data-end="${v.endsAt}" data-dur="${v.dur}"><i></i></div>` : ''}${mid}<div class="row">${sc}</div></div>`;
  },
  pad(v, ctx) {
    const m = v.mine || {};
    if (v.phase === 'pick') return m.me ? `<div class="stack center"><div class="h2">À toi !</div><button class="btn" data-act="pick" data-k="q">💬 Question</button><button class="btn alt" data-act="pick" data-k="d">🔥 Défi</button><p class="tiny muted">Sans choix, le hasard décide.</p></div>` : `<div class="stack center"><div class="h2">Au tour de ${ctx.name(v.cur)}</div><p class="muted">Prépare-toi à juger.</p></div>`;
    if (v.phase === 'play') return m.me ? `<div class="stack center"><div class="df-card ${v.kind}"><div class="df-t">${ctx.esc(v.card)}</div></div><button class="btn good" data-act="done">J’ai terminé</button>${m.canSkip ? '<button class="btn alt" data-act="skip">Passer (−1 pt)</button>' : ''}</div>` : `<div class="stack center"><div class="h2">${ctx.name(v.cur)} s’y colle…</div><div class="df-card ${v.kind}"><div class="df-t">${ctx.esc(v.card)}</div></div></div>`;
    if (v.phase === 'vote') return m.canVote ? `<div class="stack center"><div class="h2">Verdict ?</div><button class="btn good" data-act="vote" data-v="ok" ${m.vote === 'ok' ? 'aria-pressed="true"' : ''}>👍 Valide${m.vote === 'ok' ? ' ✓' : ''}</button><button class="btn bad" data-act="vote" data-v="no">👎 Refuse${m.vote === 'no' ? ' ✓' : ''}</button></div>` : `<div class="stack center"><div class="h2">Les autres votent…</div></div>`;
    if (v.phase === 'verdict' && v.verdict) return `<div class="stack center"><div class="h1">${v.verdict.win ? '✅' : '❌'}</div><p class="lead">👍 ${v.verdict.ok} · 👎 ${v.verdict.no}</p></div>`;
    return '<div class="stack center"><div class="h2">…</div></div>';
  },
};

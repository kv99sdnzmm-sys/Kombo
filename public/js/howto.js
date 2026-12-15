/* KOMBO — « Comment jouer » : présentation d'entrée (types de jeux) + mini-animation rejouable pour chaque jeu.
 * Déclenchée par tout élément [data-howto="intro"] ou [data-howto="<idDuJeu>"]. */
(function () {
  const K = (window.KOMBO = window.KOMBO || {});
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FALL = {
    code: [{ icon: '🔒', title: 'Un indice par téléphone', text: 'Chacun reçoit en secret un indice différent sur la combinaison.' }, { icon: '🗣️', title: 'Parlez-en à voix haute', text: 'Décrivez vos indices, comparez, déduisez ensemble.' }, { icon: '🔢', title: 'Entrez le code', text: 'Vous avez 3 vies : une erreur coûte une vie.' }, { icon: '🏆', title: '3 manches', text: 'Trouvez les 3 codes pour gagner.' }],
    panique: [{ icon: '⚡', title: 'Mini-défis éclairs', text: 'Couleurs, mémoire, majorité, bombe à passer…' }, { icon: '🌀', title: 'Les règles changent', text: 'Points doublés, réponses inversées, vitesse accélérée !' }, { icon: '👆', title: 'Réponds sur ton téléphone', text: 'Le plus rapide et le plus juste marque le plus de points.' }, { icon: '🥇', title: 'Le podium', text: 'Chacun pour soi ou en équipes.' }],
    pont: [{ icon: '🌉', title: 'Deux rives, deux ponts', text: 'Chaque équipe construit son pont planche par planche.' }, { icon: '🧭', title: 'Un guide, des constructeurs', text: 'Le guide voit la bonne touche et la fait deviner sans la dire.' }, { icon: '🤝', title: 'Mettez-vous d’accord', text: 'Tous les constructeurs doivent choisir la même touche.' }, { icon: '🏁', title: 'Traversez en premier', text: 'Une erreur fragilise le pont. Premier arrivé gagne.' }],
  };
  const INTRO = [
    { icon: '📺📱', title: 'Un écran, des téléphones', text: 'Ouvrez KOMBO sur la TV ou l’ordinateur : c’est l’écran commun. Chaque joueur rejoint avec son téléphone, qui devient sa manette.' },
    { icon: '🔢', title: 'Code et QR code', text: 'L’écran affiche un code à 4 lettres et un QR code. On scanne, on choisit un pseudo et un avatar, puis on appuie sur « Prêt ».' },
    { icon: '🤝', title: 'Coopération', text: 'Toute l’équipe contre le jeu : Code secret, La Mission, Escape game, La Crise… On se parle, on s’entraide.' },
    { icon: '⚔️', title: 'Chacun pour soi ou en équipes', text: 'Panique, Quiz éclair, Le Pont, Le Marché… Des scores, un podium, de la rivalité amicale.' },
    { icon: '🕵️', title: 'Rôles secrets', text: 'Qui est le tueur ? L’Imposteur… Votre rôle n’apparaît que sur votre téléphone, jamais sur l’écran.' },
    { icon: '🎲', title: 'Solo aussi', text: 'Quiz survie et Escape game se jouent seul, avec une expérience dédiée.' },
    { icon: '🔁', title: 'Rejouez : tout change', text: 'À chaque nouvelle partie, les questions, mots, énigmes et rôles sont renouvelés. Le bouton « Comment jouer » est toujours là.' },
  ];
  let t = null, root = null;
  const close = () => { clearInterval(t); t = null; if (root) { root.classList.add('out'); const r = root; setTimeout(() => r.remove(), 250); root = null; } };
  function open(id) {
    close();
    let steps, name, c1 = '#6a2cf5', c2 = '#1fa2ff';
    if (id === 'intro') { steps = INTRO; name = 'Bienvenue dans KOMBO'; } else {
      const g = K.gameById(id), mod = K.games && K.games[id];
      steps = (mod && mod.howto) || FALL[id]; name = g ? g.name : 'Comment jouer';
      if (!steps) steps = [{ icon: '🎮', title: g ? g.name : 'Jeu', text: g ? g.principle : '' }];
      if (g) { c1 = g.c[0]; c2 = g.c[1]; }
    }
    let i = 0;
    root = document.createElement('div'); root.className = 'howto'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Comment jouer');
    root.style.setProperty('--c1', c1); root.style.setProperty('--c2', c2);
    const draw = () => {
      const s = steps[i];
      root.innerHTML = `<div class="hw-card"><button class="hw-x" data-hw="close" aria-label="Fermer">✕</button>
        <div class="hw-name">${id === 'intro' ? '🎮 ' : '▶ Comment jouer · '}${esc(name)}</div>
        <div class="hw-stage" key="${i}"><div class="hw-ic">${esc(s.icon)}</div><div class="hw-n">${i + 1}/${steps.length}</div><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p></div>
        <div class="hw-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="hw-bar"><i style="animation-duration:${id === 'intro' ? 5200 : 3800}ms"></i></div>
        <div class="hw-nav"><button class="pill" data-hw="prev">◀</button><button class="btn sm" data-hw="close">${i === steps.length - 1 ? 'Compris !' : 'Passer'}</button><button class="pill" data-hw="next">▶</button></div></div>`;
    };
    const go = d => { i = (i + d + steps.length) % steps.length; draw(); restart(); try { K.tone && K.tone([523 + i * 40], .06, 'triangle', .05); } catch (e) { } };
    const restart = () => { clearInterval(t); t = setInterval(() => { i = (i + 1) % steps.length; draw(); }, id === 'intro' ? 5200 : 3800); };
    root.addEventListener('click', e => {
      const a = e.target.closest('[data-hw]'); if (!a) { if (e.target === root) close(); return; }
      const v = a.dataset.hw; if (v === 'close') { if (id === 'intro') try { localStorage.setItem('kombo.introSeen', '1'); } catch (x) { } close(); } else go(v === 'next' ? 1 : -1);
    });
    document.body.appendChild(root); draw(); restart();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-howto]'); if (b) { e.preventDefault(); open(b.dataset.howto); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && root) close(); });
  K.howto = { open, close };
  // Première visite : présentation d'entrée (une seule fois, sur l'accueil).
  addEventListener('load', () => setTimeout(() => {
    let seen = false; try { seen = localStorage.getItem('kombo.introSeen') === '1'; } catch (e) { }
    if (!seen && (location.hash === '' || location.hash === '#/' || location.hash === '#')) open('intro');
  }, 4200));
})();

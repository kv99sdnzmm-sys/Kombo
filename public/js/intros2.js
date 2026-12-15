/* KOMBO — intros animées (≈5 s) pour tous les jeux sans intro dédiée : aux couleurs du jeu, emoji du jeu qui jaillit,
 * particules thématiques, titre animé. Chaque jeu a son motif d'animation propre. */
(function () {
  const K = window.KOMBO, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a);
  const THEME = {
    mission: ['🎯', ['🎯', '✅', '⭐'], 'rise'], fabrique: ['🛠️', ['🛠️', '💡', '🎨'], 'orbit'], crise: ['🚨', ['🚨', '💥', '🔧'], 'shake'],
    synchro: ['💞', ['💞', '✨', '🔗'], 'pair'], duo: ['🎭', ['🎭', '🤫', '🗣️'], 'pair'], complice: ['🕵️', ['🕵️', '🔎', '💬'], 'orbit'],
    alliances: ['🤝', ['🤝', '🛡️', '⚔️'], 'orbit'], melange: ['🌀', ['🌀', '🎲', '✨'], 'spin'], marche: ['💰', ['💰', '🪙', '📦'], 'fall'],
    imposteur: ['🕶️', ['🕶️', '❓', '🤥'], 'shake'], cameleon: ['🦎', ['🦎', '🎨', '🌀'], 'spin'], tueur: ['🔪', ['🔪', '🌙', '🩸'], 'fog'],
    connexions: ['🔗', ['🔗', '💡', '🧩'], 'orbit'], scenario: ['📖', ['📖', '✒️', '🎬'], 'rise'], projet: ['📐', ['📐', '🧱', '🤯'], 'fall'],
    negociation: ['⚖️', ['⚖️', '💼', '🤝'], 'pair'], escape: ['🗝️', ['🗝️', '🔒', '🕯️'], 'fog'], quiz: ['⚡', ['⚡', '❓', '🧠'], 'spin'], defis: ['🔥', ['🔥', '😈', '🎤'], 'rise'],
  };
  K.INTROS = K.INTROS || {};
  K.GAMES.forEach(g => {
    if (K.INTROS[g.id] || g.status !== 'ready') return;
    const th = THEME[g.id] || ['🎮', ['🎮', '⭐'], 'rise'], hex = (a) => a;
    K.INTROS[g.id] = {
      title: g.name, line: g.tag, bg: [g.c[1], '#050520'], sound: [392, 523, 659, 784], wave: 'triangle',
      make() {
        const ps = [];
        return (c, w, h, t) => {
          const grd = c.createLinearGradient(0, 0, w, h); grd.addColorStop(0, g.c[0] + '55'); grd.addColorStop(1, g.c[1]); c.fillStyle = grd; c.fillRect(0, 0, w, h);
          while (ps.length < 38) ps.push({ x: rnd(0, w), y: rnd(0, h), v: rnd(30, 140), s: rnd(22, 64), g: th[1][ps.length % th[1].length], ph: rnd(0, 6.28), a: rnd(.25, .6) });
          c.textAlign = 'center'; c.textBaseline = 'middle';
          ps.forEach((p, i) => {
            let x = p.x, y = p.y; const mode = th[2];
            if (mode === 'rise') y = (p.y - t * p.v + h * 3) % (h + 80) - 40;
            else if (mode === 'fall') y = (p.y + t * p.v) % (h + 80) - 40;
            else if (mode === 'orbit') { const a = p.ph + t * (.4 + i % 3 * .2), r = (i % 5 + 1) * Math.min(w, h) * .11; x = w / 2 + Math.cos(a) * r * 1.6; y = h * .46 + Math.sin(a) * r; }
            else if (mode === 'spin') { const a = p.ph + t * 1.2, r = Math.min(w, h) * (.12 + (i % 6) * .07); x = w / 2 + Math.cos(a) * r * 1.5; y = h * .46 + Math.sin(a * 1.3) * r; }
            else if (mode === 'shake') { x += Math.sin(t * 20 + p.ph) * 6; y = (p.y - t * p.v * .3 + h * 2) % (h + 60) - 30; }
            else if (mode === 'pair') { const side = i % 2 ? 1 : -1, k = ez(clamp(t / 2.4)); x = w / 2 + side * (w * .42 * (1 - k) + Math.sin(t * 2 + p.ph) * 40 + (i % 7) * 12); y = h * .3 + (i % 9) * h * .05 + Math.sin(t * 1.5 + p.ph) * 12; }
            else if (mode === 'fog') { x = (p.x + t * p.v * .5) % (w + 100) - 50; y = h * .25 + (i % 8) * h * .09; }
            c.globalAlpha = p.a * clamp(t * 1.2); c.font = `${p.s}px system-ui,"Apple Color Emoji","Segoe UI Emoji"`; c.fillText(p.g, x, y);
          });
          c.globalAlpha = 1;
          const s = ez(clamp((t - .2) / .9)), pulse = 1 + Math.sin(t * 5) * .03, fs = Math.min(w, h) * .34 * s * pulse;
          c.save(); c.translate(w / 2, h * .4); c.rotate((1 - s) * -.6); c.font = `${fs}px system-ui,"Apple Color Emoji","Segoe UI Emoji"`; c.shadowColor = g.c[0]; c.shadowBlur = 40 * s; c.fillText(th[0], 0, 0); c.restore();
          if (th[2] === 'fog') { const f = c.createLinearGradient(0, h, 0, h * .5); f.addColorStop(0, 'rgba(0,0,0,.55)'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(0, h * .5, w, h * .5); }
        };
        function ez(x) { return x * x * (3 - 2 * x); }
      },
    };
  });
})();

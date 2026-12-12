/* KOMBO — moteur d'effets : boucle canvas, particules d'univers, confettis, son. */
(function () {
  const K = (window.KOMBO = window.KOMBO || {});
  const rnd = (a, b) => a + Math.random() * (b - a);
  K.reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  K.util = {
    rnd, clamp: (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
    ease: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, easeOut: t => 1 - Math.pow(1 - t, 3),
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  };
  K.COLORS = ['#1fa2ff', '#ffb21e', '#ff3fa4', '#3ddc4a', '#a855f7'];

  function fit(canvas) {
    const d = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    const c = canvas.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, w, h };
  }
  /* draw(ctx, w, h, t, dt) — t en secondes ; offset = secondes déjà écoulées (pour synchroniser plusieurs écrans) */
  K.runLoop = function (canvas, draw, offset = 0) {
    let raf, alive = true, last = performance.now(); const start = last - offset * 1000;
    let { c, w, h } = fit(canvas);
    const onResize = () => { ({ c, w, h } = fit(canvas)); };
    addEventListener('resize', onResize);
    (function frame(now) {
      if (!alive) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      draw(c, w, h, (now - start) / 1000, dt);
      raf = requestAnimationFrame(frame);
    })(performance.now());
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', onResize); };
  };

  /* Particules d'ambiance propres à chaque univers : des glyphes qui montent (ou tombent). */
  K.universeFx = function (canvas, glyphs, mode = 'rise') {
    const ps = []; const N = K.reduceMotion ? 8 : 26;
    const spawn = (w, h, init) => ({ g: glyphs[Math.floor(Math.random() * glyphs.length)], x: rnd(0, w), y: init ? rnd(0, h) : (mode === 'rise' ? h + 30 : -30),
      s: rnd(16, 40), v: rnd(18, 60), a: rnd(.35, .9), ph: rnd(0, 6.28), sw: rnd(8, 30), r: rnd(-.4, .4) });
    return K.runLoop(canvas, (c, w, h, t, dt) => {
      while (ps.length < N) ps.push(spawn(w, h, true));
      c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
      ps.forEach((p, i) => {
        p.y += (mode === 'rise' ? -p.v : p.v) * dt; const x = p.x + Math.sin(t + p.ph) * p.sw;
        if (p.y < -40 || p.y > h + 40) ps[i] = spawn(w, h, false);
        c.globalAlpha = p.a; c.font = `${p.s}px system-ui,"Apple Color Emoji","Segoe UI Emoji"`;
        c.save(); c.translate(x, p.y); c.rotate(p.r + Math.sin(t + p.ph) * .2); c.fillText(p.g, 0, 0); c.restore();
      });
      c.globalAlpha = 1;
    });
  };

  /* Confettis (victoire) */
  K.confetti = function (canvas, power = 1) {
    let parts = [], fired = 0;
    return K.runLoop(canvas, (c, w, h, t, dt) => {
      c.clearRect(0, 0, w, h);
      if (fired < 3 && t > fired * .7) {
        fired++;
        for (let i = 0; i < 70 * power; i++) { const a = rnd(-2.6, -.54), s = rnd(300, 800); parts.push({ x: fired % 2 ? w * .15 : w * .85, y: h * .9, vx: Math.cos(a) * s * (fired % 2 ? 1 : -1), vy: Math.sin(a) * s, r: rnd(4, 9), col: K.COLORS[i % 5], rot: rnd(0, 6), vr: rnd(-9, 9), age: 0, life: rnd(2, 3.6), sq: Math.random() < .5 }); }
      }
      parts.forEach(p => {
        p.age += dt; p.vy += 700 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        c.globalAlpha = K.util.clamp(1 - p.age / p.life); c.fillStyle = p.col; c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        if (p.sq) c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { c.beginPath(); c.arc(0, 0, p.r / 1.5, 0, 7); c.fill(); } c.restore();
      });
      c.globalAlpha = 1; parts = parts.filter(p => p.age < p.life);
    });
  };

  /* Son facultatif : désactivé par défaut. */
  let on = false, actx; try { on = localStorage.getItem('kombo-snd') === '1'; } catch (e) { }
  K.sound = { get on() { return on; }, set(v) { on = !!v; try { localStorage.setItem('kombo-snd', on ? '1' : '0'); } catch (e) { } } };
  K.tone = function (freqs, dur = .18, type = 'sine', vol = .12) {
    if (!on) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
      [].concat(freqs).forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * dur * .8;
        o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur * 2.2);
        o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + dur * 2.4);
      });
    } catch (e) { }
  };
  K.buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
})();

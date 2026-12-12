/* KOMBO — écrans d'introduction (4,8 s) : une animation canvas propre à la mécanique de chaque jeu. */
(function () {
  const K = (window.KOMBO = window.KOMBO || {});
  const { rnd, clamp, ease, easeOut } = K.util;

  K.INTROS = {
    code: {
      title: 'Le Code secret', line: 'Chacun détient un indice. Ensemble, trouvez le code.', bg: ['#02103a', '#050520'], sound: [440, 554, 659],
      make() {
        const cols = [], digits = '0123456789';
        return (c, w, h, t) => {
          c.fillStyle = '#04082a'; c.fillRect(0, 0, w, h);
          const cw = 26, n = Math.ceil(w / cw);
          while (cols.length < n) cols.push({ y: rnd(-h, 0), v: rnd(80, 260), s: rnd(0, 99) });
          c.font = '18px ui-monospace,Menlo,monospace'; c.textAlign = 'center';
          const fade = 1 - clamp((t - 2.2) / 1.2) * .75;
          cols.forEach((col, i) => {
            col.y += col.v / 60; if (col.y > h + 200) col.y = rnd(-300, -20);
            for (let j = 0; j < 9; j++) { c.fillStyle = `rgba(31,162,255,${(1 - j / 9) * .55 * fade})`; c.fillText(digits[(Math.floor(col.s + j * 3 + t * 6)) % 10], i * cw + cw / 2, col.y - j * 22); }
          });
          const s = Math.min(w * .19, 96), gap = s * .25, total = 4 * s + 3 * gap, x0 = (w - total) / 2, y0 = h * .52 - s / 2;
          for (let i = 0; i < 4; i++) {
            const k = clamp((t - (.9 + i * .45)) / .5), flip = Math.abs(Math.cos(k * Math.PI)), open = k >= .5, scale = k < 1 ? flip : 1;
            c.save(); c.translate(x0 + i * (s + gap) + s / 2, y0 + s / 2); c.scale(scale || .02, 1);
            c.shadowColor = open ? '#ffb21e' : '#1fa2ff'; c.shadowBlur = 26; c.fillStyle = open ? '#ffb21e' : '#0f2a7a';
            c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * .2); c.fill(); c.shadowBlur = 0;
            c.fillStyle = open ? '#1a1030' : '#7fc6ff'; c.font = `900 ${s * .58}px system-ui`; c.textBaseline = 'middle'; c.fillText(open ? '★' : '?', 0, 4); c.restore();
          }
          const ly = y0 - 20 + ((t * .9) % 1) * (s + 40), lg = c.createLinearGradient(0, ly - 14, 0, ly + 14);
          lg.addColorStop(0, 'rgba(61,220,74,0)'); lg.addColorStop(.5, 'rgba(61,220,74,.55)'); lg.addColorStop(1, 'rgba(61,220,74,0)');
          c.fillStyle = lg; c.fillRect(x0 - 20, ly - 14, total + 40, 28);
        };
      },
    },
    panique: {
      title: 'Panique', line: 'Les règles vont changer. Gardez votre sang-froid.', bg: ['#2a0610', '#0b0206'], sound: [220, 180, 220, 180], wave: 'sawtooth',
      make() {
        const words = ['INTERDIT DE PARLER', 'TOUT À L’ENVERS', 'CHANGEMENT !', 'ÉCHANGEZ-VOUS', 'POINTS ×2', 'SILENCE', 'NOUVELLE RÈGLE', 'FAITES VITE'];
        let wi = 0, wt = 0, shown = [];
        return (c, w, h, t, dt) => {
          const amp = t * 2.2; c.save(); c.translate(rnd(-amp, amp), rnd(-amp, amp));
          const flash = Math.sin(t * 9) > .55 ? .22 : 0; c.fillStyle = `rgb(${14 + flash * 300},3,${10 + flash * 40})`; c.fillRect(-20, -20, w + 40, h + 40);
          for (let i = 0; i < 6; i++) { const k = ((t * .9 + i / 6) % 1); c.strokeStyle = `rgba(255,${60 + i * 25},60,${(1 - k) * .55})`; c.lineWidth = 4 + 10 * (1 - k); c.beginPath(); c.arc(w / 2, h * .55, k * Math.max(w, h) * .75, 0, 7); c.stroke(); }
          const off = (t * 120) % 60; c.globalAlpha = .9;
          for (let x = -60; x < w + 60; x += 60) { c.fillStyle = (Math.floor((x + t * 120) / 60) % 2) ? '#ffb21e' : '#14030a'; c.beginPath(); c.moveTo(x + off, h - 26); c.lineTo(x + 30 + off, h - 26); c.lineTo(x + 6 + off, h); c.lineTo(x - 24 + off, h); c.fill(); }
          c.globalAlpha = 1;
          wt += dt; if (wt > .28 && t > .5) { wt = 0; wi = (wi + 1 + Math.floor(rnd(0, 3))) % words.length; shown.push({ txt: words[wi], x: rnd(.3, .7) * w, y: rnd(.38, .85) * h, r: rnd(-.25, .25), age: 0, s: rnd(.8, 1.4) }); }
          shown.forEach(s => {
            s.age += dt; const a = clamp(1 - s.age / .9); if (a <= 0) return;
            c.save(); c.translate(s.x, s.y); c.rotate(s.r); c.textAlign = 'center'; c.font = `900 ${Math.min(w * .062, 40) * s.s}px system-ui`; c.globalAlpha = a;
            c.fillStyle = '#00e5ff'; c.fillText(s.txt, -4, 0); c.fillStyle = '#ff3fa4'; c.fillText(s.txt, 4, 0); c.fillStyle = '#fff'; c.fillText(s.txt, 0, 0); c.restore();
          });
          shown = shown.filter(s => s.age < .9); c.restore();
        };
      },
    },
    pont: {
      title: 'Le Pont', line: 'Deux rives. Un seul pont. Avancez ensemble.', bg: ['#0a1a4a', '#1a0a3a'], sound: [392, 523, 659],
      make() {
        const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * .5, r: rnd(.5, 1.8), p: rnd(0, 6) }));
        return (c, w, h, t) => {
          const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0a1450'); sky.addColorStop(.7, '#4a1a7a'); sky.addColorStop(1, '#ff7a3c'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
          stars.forEach(s => { c.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * 2 + s.p)); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * w, s.y * h, s.r, 0, 7); c.fill(); }); c.globalAlpha = 1;
          const gy = h * .66, gapW = Math.min(w * .34, 260), lx = w / 2 - gapW / 2, rx = w / 2 + gapW / 2;
          c.fillStyle = 'rgba(20,10,60,.85)'; c.fillRect(0, gy + 40, w, h); c.strokeStyle = 'rgba(255,178,30,.5)'; c.lineWidth = 2;
          for (let r = 0; r < 4; r++) { c.beginPath(); for (let x = 0; x <= w; x += 10) { const y = gy + 70 + r * 22 + Math.sin(x * .03 + t * 2 + r) * 5; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
          c.fillStyle = '#16093a'; c.beginPath(); c.moveTo(0, gy); c.lineTo(lx, gy); c.lineTo(lx - 20, h); c.lineTo(0, h); c.fill(); c.beginPath(); c.moveTo(w, gy); c.lineTo(rx, gy); c.lineTo(rx + 20, h); c.lineTo(w, h); c.fill();
          const n = 8, build = clamp((t - .6) / 2.2);
          for (let side = 0; side < 2; side++) {
            const col = side ? '#ff3fa4' : '#1fa2ff', dir = side ? -1 : 1, x0 = side ? rx : lx;
            for (let i = 0; i < n; i++) { const k = clamp(build * n - i); if (k <= 0) continue; const pw = gapW / 2 / n, x = x0 + dir * i * pw, y = gy - (1 - easeOut(k)) * 60; c.globalAlpha = k; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 14; c.fillRect(Math.min(x, x + dir * pw) + 1, y, pw - 2, 10); c.shadowBlur = 0; }
          }
          c.globalAlpha = 1;
          if (t > 2.8) { const k = clamp((t - 2.8) / .9); c.strokeStyle = `rgba(255,178,30,${1 - k})`; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, gy + 5, 20 + k * 160, 0, 7); c.stroke(); c.fillStyle = `rgba(255,230,150,${(1 - k) * .8})`; c.beginPath(); c.arc(w / 2, gy + 5, 14 + k * 30, 0, 7); c.fill(); }
          const walk = clamp((t - 3.1) / 1.6);
          for (let side = 0; side < 2; side++) {
            const col = side ? '#ff3fa4' : '#1fa2ff';
            for (let i = 0; i < 4; i++) {
              const sx = side ? w - 30 - i * 22 : 30 + i * 22, tx = w / 2 + (side ? 14 : -14) + (side ? 1 : -1) * i * 14, x = sx + (tx - sx) * ease(walk);
              const bob = Math.abs(Math.sin(t * 9 + i)) * 4 * (walk > 0 && walk < 1 ? 1 : 0);
              c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 10; c.beginPath(); c.arc(x, gy - 14 - bob, 8, 0, 7); c.fill(); c.fillRect(x - 5, gy - 6 - bob, 10, 8); c.shadowBlur = 0;
            }
          }
        };
      },
    },
  };
})();

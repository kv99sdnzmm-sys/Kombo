/* KOMBO — musique d'ambiance par univers (WebAudio, aucun fichier audio).
 * Boucle courte et entraînante : basse + arpège + percussions légères ; un tempo, une gamme et un timbre par univers. */
(function () {
  const K = (window.KOMBO = window.KOMBO || {});
  const mt = n => 440 * Math.pow(2, (n - 69) / 12);
  const SC = { maj: [0, 2, 4, 7, 9], min: [0, 3, 5, 7, 10], mixo: [0, 2, 4, 7, 10], dor: [0, 2, 3, 7, 9] };
  const T = {
    famille:        { bpm: 120, root: 60, sc: 'maj', prog: [0, 5, 3, 4], lead: 'triangle', bass: 'sine', kick: [1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0], arp: [0, 2, 1, 3, 2, 4, 3, 1] },
    couple:         { bpm: 98, root: 57, sc: 'dor', prog: [0, 3, 4, 2], lead: 'sine', bass: 'sine', kick: [1, 0, 0, 0, 0, 0, 1, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0], arp: [0, 1, 2, 4, 2, 1, 3, 2] },
    couple_famille: { bpm: 112, root: 62, sc: 'mixo', prog: [0, 4, 3, 4], lead: 'triangle', bass: 'triangle', kick: [1, 0, 0, 1, 1, 0, 0, 0], hat: [0, 1, 0, 1, 0, 1, 0, 1], arp: [0, 2, 4, 2, 1, 3, 4, 3] },
    amis:           { bpm: 128, root: 57, sc: 'min', prog: [0, 0, 3, 4], lead: 'square', bass: 'sawtooth', kick: [1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 1, 1, 1, 0, 1, 1, 1], arp: [0, 3, 2, 4, 0, 3, 4, 2] },
    mixte:          { bpm: 114, root: 60, sc: 'maj', prog: [0, 4, 5, 3], lead: 'triangle', bass: 'sine', kick: [1, 0, 0, 0, 1, 0, 1, 0], hat: [0, 0, 1, 0, 0, 0, 1, 1], arp: [0, 1, 2, 1, 3, 2, 4, 2] },
    collegues:      { bpm: 106, root: 55, sc: 'dor', prog: [0, 0, 4, 3], lead: 'sawtooth', bass: 'triangle', kick: [1, 0, 0, 0, 1, 0, 0, 1], hat: [0, 1, 0, 1, 0, 1, 0, 1], arp: [0, 2, 3, 2, 4, 2, 3, 1] },
    aleatoire:      { bpm: 132, root: 62, sc: 'mixo', prog: [0, 3, 0, 4], lead: 'square', bass: 'square', kick: [1, 0, 1, 0, 1, 0, 1, 0], hat: [0, 1, 0, 1, 0, 1, 0, 1], arp: [0, 4, 2, 4, 3, 4, 1, 4] },
  };
  let ctx, master, cur = null, timer = null, step = 0, nextT = 0, want = null, lastId = null;
  const ensure = () => {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); return ctx;
  };
  const note = (f, t, d, type, v) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(master); o.start(t); o.stop(t + d + .05);
  };
  const noise = (t, d, v, hp) => {
    const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v;
    s.connect(f).connect(g).connect(master); s.start(t);
  };
  const tick = () => {
    if (!cur || !ctx) return;
    const sp = 60 / cur.bpm / 2; // croche
    while (nextT < ctx.currentTime + .25) {
      const s = step % 32, bar = Math.floor(s / 8) % cur.prog.length, i8 = s % 8, deg = cur.prog[bar], sc = SC[cur.sc];
      const pitch = d => cur.root + sc[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
      if (i8 === 0 || i8 === 4) note(mt(pitch(deg) - 12), nextT, sp * 3.2, cur.bass, .5);
      note(mt(pitch(deg + cur.arp[i8]) + 12), nextT, sp * 1.4, cur.lead, .22);
      if (i8 === 0 && bar % 2 === 0) note(mt(pitch(deg + 2)), nextT, sp * 7, 'sine', .16);
      if (cur.kick[i8]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, nextT); o.frequency.exponentialRampToValueAtTime(45, nextT + .12); g.gain.setValueAtTime(.9, nextT); g.gain.exponentialRampToValueAtTime(.001, nextT + .16); o.connect(g).connect(master); o.start(nextT); o.stop(nextT + .2); }
      if (cur.hat[i8]) noise(nextT, .04, .22, 7000);
      if (i8 === 4 || i8 === 6 && s % 16 === 14) noise(nextT, .1, .18, 1800);
      nextT += sp; step++;
    }
  };
  const level = () => (K.sound && K.sound.on ? .075 : 0);
  K.music = {
    play(id) {
      want = id; if (!K.sound || !K.sound.on) return;
      try {
        ensure(); if (ctx.state === 'suspended') ctx.resume();
        if (lastId === id && cur) { master.gain.setTargetAtTime(level(), ctx.currentTime, .3); return; }
        lastId = id; cur = T[id] || T.mixte; step = 0; nextT = ctx.currentTime + .1;
        master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0, ctx.currentTime); master.gain.linearRampToValueAtTime(level(), ctx.currentTime + 1.2);
        if (!timer) timer = setInterval(tick, 80);
      } catch (e) { }
    },
    stop() { want = null; try { if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, .25); } catch (e) { } lastId = null; cur = null; },
    refresh() { if (K.sound && K.sound.on) { if (want) K.music.play(want); } else try { if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, .1); } catch (e) { } },
    duck(on) { try { if (ctx && master && cur) master.gain.setTargetAtTime(on ? level() * .35 : level(), ctx.currentTime, .15); } catch (e) { } },
  };
  // Les navigateurs exigent un geste : au premier toucher on lance l'ambiance demandée.
  const unlock = () => { if (want) K.music.play(want); };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
})();

// Parties de bout en bout avec 1 écran + plusieurs téléphones (contextes navigateur séparés), via la vraie interface.
const { chromium } = require('playwright');
const { createServer } = require('../../server');
const OUT = process.argv[2]; const only = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = []; let step = 0;
const ok = (c, m) => { if (!c) { console.error('✗ ' + m); process.exitCode = 1; throw new Error(m); } console.log('  ✓ ' + m); };
async function until(fn, ms = 8000, what = '') { const t0 = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { } if (Date.now() - t0 > ms) throw new Error('timeout: ' + what); await sleep(100); } }

(async () => {
  const { server, hub, port } = await createServer({ port: 0 }); const url = `http://localhost:${port}`;
  const browser = await chromium.launch();
  const newPage = async (vw, vh, mobile) => { const c = await browser.newContext({ viewport: { width: vw, height: vh }, isMobile: !!mobile, hasTouch: !!mobile }); const p = await c.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); }); await p.addInitScript(() => sessionStorage.setItem('kombo-splashed', '1')); p.ctx = c; return p; };
  const shot = (p, n) => p.screenshot({ path: `${OUT}/${String(++step).padStart(2, '0')}-${n}.png` });
  const room = () => [...hub.rooms.values()].pop();

  async function open(gameId, nPhones, setup) {
    const screen = await newPage(1280, 720, false);
    await screen.goto(`${url}/#/g/${gameId}`); await screen.waitForSelector('[data-do=create]');
    if (setup) await setup(screen);
    await screen.click('[data-do=create]'); await screen.waitForSelector('.code4');
    const code = await screen.$$eval('.code4 b', b => b.map(x => x.textContent).join(''));
    const phones = [];
    for (let i = 0; i < nPhones; i++) {
      const p = await newPage(390, 800, true); await p.goto(`${url}/#/join/${code}`); await p.fill('input[name=name]', ['Léa', 'Tom', 'Inès', 'Hugo', 'Zoé', 'Max'][i]);
      await p.click('form[data-form=join] button[type=submit]'); await p.waitForSelector('.padlobby'); phones.push(p);
    }
    await until(async () => (await screen.$$eval('.pl:not(.empty)', n => n.length)) === nPhones, 6000, 'joueurs visibles sur écran');
    return { screen, phones, code };
  }
  async function launch({ screen, phones }) {
    for (const p of phones) await p.click('[data-do=ready][data-v="1"]');
    await until(async () => (await screen.textContent('#lb-act')).includes('Lancer la partie'), 5000, 'tous prêts');
    await screen.click('[data-do=start]'); await screen.waitForSelector('#intro'); await sleep(1600); await shot(screen, 'intro-ecran'); await shot(phones[0], 'intro-tel');
    await screen.click('#intro .skip'); await until(() => room().phase === 'playing', 4000, 'phase playing');
    await sleep(700);
  }

  /* ---------- LE CODE SECRET ---------- */
  if (!only || only === 'code') {
    console.log('Le Code secret — 1 écran + 3 téléphones');
    const g = await open('code', 3, async s => { await s.click('[data-k="o:difficulty"][data-v=easy]'); });
    await shot(g.screen, 'code-salon-ecran'); await shot(g.phones[0], 'code-salon-tel');
    ok((await g.screen.$$('.pl:not(.empty)')).length === 3, 'les 3 joueurs apparaissent sur l’écran commun');
    await launch(g); await shot(g.screen, 'code-jeu-ecran'); await shot(g.phones[0], 'code-jeu-tel');
    const hasClues = await g.phones[0].evaluate(() => document.body.innerText.length > 40);
    ok(hasClues, 'le téléphone affiche des indices');
    const screenTxt = await g.screen.evaluate(() => document.body.innerText); const clue0 = room().state.clues[room().state.pids[0]][0];
    ok(!screenTxt.includes(clue0), 'l’écran commun ne montre pas les indices secrets');
    // une mauvaise saisie, puis les 3 manches
    for (let r = 0; r < 3; r++) {
      const st = room().state; const code = st.code;
      if (r === 0) { const wrong = code.split('').map(d => (+d + 1) % 10).join(''); for (const d of wrong) await g.phones[1].click(`[data-act=digit][data-d="${d}"]`); await g.phones[2].click('[data-act=submit]'); await until(() => room().state.lives === 2, 3000, 'vie perdue'); ok(true, 'un code faux coûte une vie (saisi sur un téléphone, validé depuis un autre)'); await sleep(500); await shot(g.screen, 'code-erreur-ecran'); }
      // saisie répartie : chaque chiffre depuis un téléphone différent
      for (let i = 0; i < code.length; i++) await g.phones[i % 3].click(`[data-act=digit][data-d="${code[i]}"]`);
      await until(async () => (await g.screen.$$eval('.g-code *', e => e.length)) > 5 && room().state.draft === code, 3000, 'brouillon synchronisé');
      if (r === 0) await shot(g.screen, 'code-brouillon-ecran');
      await g.phones[0].click('[data-act=submit]');
      if (r < 2) { await until(() => room().state.phase === 'solved' || room().state.round > r, 3000, 'manche gagnée'); if (r === 0) await shot(g.screen, 'code-manche-ok'); await until(() => room().state.phase === 'playing', 6000, 'manche suivante'); }
    }
    await until(() => room().phase === 'results', 6000, 'résultats'); await sleep(1200);
    ok(true, '3 manches réussies, résultats affichés'); await shot(g.screen, 'code-resultats-ecran'); await shot(g.phones[0], 'code-resultats-tel');
    // reconnexion d'un téléphone en pleine partie : on enchaîne par "Rejouer" puis coupe un téléphone
    await g.screen.click('[data-do=again]'); await g.screen.waitForSelector('#intro'); await g.screen.click('#intro .skip'); await until(() => room().phase === 'playing', 4000, 'rejouer');
    await sleep(400); await g.phones[1].evaluate(() => { const S = KOMBO.debug(); S.backoff = 3500; S.ws.close(); }); await sleep(300);
    await until(() => room().players.some(p => !p.connected), 14000, 'déconnexion détectée'); ok(true, 'la déconnexion d’un téléphone est détectée, la partie continue'); 
    await until(() => room().players.every(p => p.connected), 15000, 'reconnexion'); await sleep(500);
    ok(await g.phones[1].evaluate(() => !!document.querySelector('.g-code .gc-key, .g-code button')), 'le téléphone reconnecté retrouve sa manette'); await shot(g.phones[1], 'code-reconnecte-tel');
    // enchaîner avec un autre jeu depuis l'écran des résultats
    room().state.endsAt = 1; await until(() => room().phase === 'results', 8000, 'fin forcée');
    await g.screen.click('[data-do=picker]'); await sleep(300); await shot(g.screen, 'resultats-choix-jeu');
    await g.screen.click('[data-do=setgame][data-id=panique]'); await until(() => room().gameId === 'panique' && room().phase === 'lobby', 4000, 'changement de jeu');
    ok(true, 'enchaînement : le même salon passe de Code secret à Panique');
    for (const p of [g.screen, ...g.phones]) await p.ctx.close();
  }

  /* ---------- PANIQUE ---------- */
  if (!only || only === 'panique') {
    console.log('Panique — 1 écran + 4 téléphones (équipes)');
    const g = await open('panique', 4, async s => { await s.click('[data-k=mode][data-v=teams]'); await s.click('[data-k="o:rounds"][data-v="8"]'); });
    await shot(g.screen, 'panique-salon-equipes'); await launch(g);
    let seen = new Set(), picks = 0;
    for (let guard = 0; guard < 2000 && room().phase === 'playing'; guard++) {
      const s = room().state; const key = s.phase + (s.r && s.r.type) + s.round;
      if (s.phase === 'rule' && !seen.has('r' + s.round)) { seen.add('r' + s.round); await sleep(250); if (s.round === 1 || s.round === 4) { await shot(g.screen, 'panique-regle-' + s.round); await shot(g.phones[0], 'panique-regle-tel-' + s.round); } }
      if (s.phase === 'play' && !seen.has('p' + s.round)) {
        seen.add('p' + s.round); await sleep(300);
        if (s.round === 1 || s.round === 2 || s.round === 3) { await shot(g.screen, 'panique-jeu-' + s.r.type); await shot(g.phones[0], 'panique-jeu-tel-' + s.r.type); }
        // vrais clics sur les téléphones
        for (const p of g.phones) { if (room().phase !== 'playing') break; const btn = await p.$('.g-panique [data-act=pick]').catch(() => null); if (btn) { try { await btn.click({ timeout: 1500, force: true }); picks++; } catch (e) { if (!global.__e) { global.__e = 1; console.log('clic KO:', e.message.split('\n').slice(0, 4).join(' / ')); } } } }
      }
      await sleep(120);
    }
    await until(() => room().phase === 'results', 20000, 'fin de partie Panique'); await sleep(900);
    ok(picks > 4, `les boutons des téléphones répondent (${picks} choix envoyés)`); ok(seen.size >= 10, 'les 8 manches se sont enchaînées (règles et épreuves)');
    await shot(g.screen, 'panique-resultats-ecran'); await shot(g.phones[0], 'panique-resultats-tel');
    for (const p of [g.screen, ...g.phones]) await p.ctx.close();
  }

  /* ---------- LE PONT ---------- */
  if (!only || only === 'pont') {
    console.log('Le Pont — 1 écran + 4 téléphones (2 équipes)');
    const g = await open('pont', 4, async s => { await s.click('[data-k="o:planks"][data-v="6"]'); });
    await shot(g.screen, 'pont-salon'); await launch(g);
    await shot(g.screen, 'pont-jeu-ecran'); for (let i = 0; i < 4; i++) await shot(g.phones[i], 'pont-jeu-tel' + i);
    const dump = await g.screen.evaluate(() => document.body.innerText); ok(dump.length > 10, 'l’écran du Pont est affiché');
    // Vrais clics : à chaque planche, les constructeurs touchent la bonne clé (lue côté serveur) ; une première erreur volontaire
    let placed = 0, wrongDone = false, shotB = false;
    for (let guard = 0; guard < 2000 && room().phase === 'playing'; guard++) {
      const st = room().state, ps = room().players; if (st.over) break;
      const builders = ps.map((p, i) => ({ p, i })).filter(x => x.p.team !== st.guideTeam);
      if (!wrongDone && st.placed === 1) {
        wrongDone = true; const wrong = st.keys.find(k => k.id !== st.answer).id;
        for (const { i } of builders) await g.phones[i].click(`.g-pont [data-k="${wrong}"]`);
        await until(() => room().state.cracks >= 1 || room().state.lives < 3, 3000, 'fissure après mauvaise clé'); ok(true, 'une mauvaise clé choisie par tous fissure le pont'); await sleep(500); await shot(g.screen, 'pont-fissure'); continue;
      }
      const before = st.placed;
      for (const { i } of builders) { try { await g.phones[i].click(`.g-pont [data-k="${st.answer}"]`, { timeout: 1500 }); } catch (e) { } if (room().state.placed > before) break; }
      await until(() => room().state.placed > before || room().phase !== 'playing', 3000, 'planche posée').catch(() => { });
      if (room().state.placed > before) { placed++; if (!shotB && placed === 2) { shotB = true; await sleep(300); await shot(g.screen, 'pont-milieu'); await shot(g.phones[0], 'pont-milieu-tel0'); await shot(g.phones[1], 'pont-milieu-tel1'); } }
      await sleep(150);
    }
    await until(() => room().phase === 'results', 8000, 'résultats Pont'); await sleep(900);
    ok(placed >= 5, `le pont se construit avec de vrais clics (${placed} planches posées)`); ok(room().state.win === true, 'victoire des deux rives');
    await shot(g.screen, 'pont-resultats-ecran'); await shot(g.phones[0], 'pont-resultats-tel');
    for (const p of [g.screen, ...g.phones]) await p.ctx.close();
  }
  console.log('erreurs navigateur :', errs.length ? errs.slice(0, 8) : 'aucune');
  await browser.close(); server.close(); process.exit(process.exitCode || (errs.length ? 1 : 0));
})().catch(e => { console.error('ÉCHEC :', e.message); process.exit(1); });

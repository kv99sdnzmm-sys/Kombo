// Visite guidée : accueil, univers, jeu, formulaire — erreurs console + captures (téléphone et ordinateur).
const { chromium } = require('playwright');
const { createServer } = require('../../server');
const OUT = process.argv[2];
(async () => {
  const { server, port } = await createServer({ port: 0 });
  const b = await chromium.launch(); const errs = [];
  const mk = async (vw, vh, mobile) => { const c = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: !!mobile, hasTouch: !!mobile }); const p = await c.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); }); return p; };
  const ph = await mk(390, 800, true), url = `http://localhost:${port}`;
  await ph.goto(url); await ph.waitForTimeout(1800); await ph.screenshot({ path: OUT + '/01-splash.png' });
  await ph.click('#splash .skip'); await ph.waitForTimeout(1200); await ph.screenshot({ path: OUT + '/02-home.png' });
  await ph.click('[data-go="#/u/couple_famille"]'); await ph.waitForTimeout(2200); await ph.screenshot({ path: OUT + '/03-universe.png' });
  await ph.click('[data-go="#/g/pont"]'); await ph.waitForTimeout(1800); await ph.screenshot({ path: OUT + '/04-game.png', fullPage: true });
  await ph.goto(url + '/#/u/aleatoire'); await ph.waitForTimeout(1500); await ph.screenshot({ path: OUT + '/05-random.png' });
  await ph.goto(url + '/#/join/ABCD'); await ph.waitForTimeout(800); await ph.screenshot({ path: OUT + '/06-join.png' });
  const pc = await mk(1280, 760, false); await pc.goto(url + '/#/'); await pc.evaluate(() => sessionStorage.setItem('kombo-splashed', '1')); await pc.goto(url + '/#/'); await pc.waitForTimeout(1500); await pc.screenshot({ path: OUT + '/07-home-desktop.png' });
  console.log('erreurs:', errs.length ? errs : 'aucune'); await b.close(); server.close(); process.exit(errs.length ? 1 : 0);
})();

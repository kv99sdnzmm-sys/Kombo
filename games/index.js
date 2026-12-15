'use strict';
// Registre des jeux jouables. Pour ajouter un jeu : créer games/<id>.js (voir CONTRACT.md) et l'ajouter ici,
// puis ajouter ses métadonnées d'affichage dans public/js/catalog.js et son rendu dans public/js/games/<id>.js.
const list = [require('./code'), require('./panique'), require('./pont'), require('./mission'), require('./fabrique'), require('./crise'), require('./synchro'), require('./duo'), require('./complice'), require('./alliances'), require('./melange'), require('./marche'), require('./imposteur'), require('./cameleon'), require('./tueur'), require('./connexions'), require('./scenario'), require('./projet'), require('./negociation'), require('./escape'), require('./quiz'), require('./defis')];
const games = {};
for (const g of list) games[g.id] = g;
module.exports = games;

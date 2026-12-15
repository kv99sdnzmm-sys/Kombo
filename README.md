# KOMBO — Le jeu qui nous rassemble.

Plateforme de jeux multijoueurs : chaque téléphone est une manette, un écran partagé (TV, ordinateur, tablette) affiche la partie.

## Lancer
```bash
npm install
npm start            # http://localhost:3000
```
Node 18+ requis. Pour jouer à plusieurs, KOMBO doit être joignable depuis les téléphones :
- **En ligne** (recommandé) : déployez le dossier sur un hébergeur Node avec WebSocket (Render, Railway, Fly.io, un VPS…). Commande de démarrage : `npm start`. L'app lit `PORT`. HTTPS est requis pour installer l'app sur l'écran d'accueil du téléphone.
- **Réseau local** : ouvrez `http://<IP-de-l-ordinateur>:3000` (et non `localhost`) sur l'écran commun, sinon le QR code contiendra une adresse inaccessible aux téléphones. Variable optionnelle : `PUBLIC_URL=https://mon-domaine.fr`.

## Parcours
1. Accueil → choisir un univers → choisir un jeu → régler joueurs / mode / options → **Créer le salon**.
2. L'écran commun affiche le code à 4 lettres et le QR code. Chaque joueur scanne, choisit un pseudo + avatar, se déclare prêt.
3. L'hôte lance : intro animée propre au jeu (5 s, passable) → partie → résultats → **Rejouer** ou **Choisir un autre jeu** (même salon).
4. « Jouer aussi depuis cet appareil » : l'hôte peut jouer depuis son téléphone. `#/tv/CODE` ouvre un second écran miroir.
5. Installer sur l'écran d'accueil : iPhone (Safari → Partager → Sur l'écran d'accueil), Android (Chrome → Installer l'application).

## Jeux jouables
| Jeu | Joueurs | Principe |
|---|---|---|
| Le Code secret | 2–8 | Indices logiques répartis en secret entre les joueurs, brouillon de code partagé, 3 vies, 3 manches |
| Panique | 2–10 (solo / équipes) | Épreuves éclair (Stroop, majorité, bombe, mémoire) + règles qui changent à chaque manche, finale « double + échange » |
| Le Pont | 2–12 (2 équipes) | Un groupe guide (attributs du verrou répartis), l'autre construit (consensus sur la bonne clé), rôles alternés |

Les 18 autres jeux de la bibliothèque (Mission, Fabrique, Synchro, Duo impossible, Complice, Alliances, Mélange, Imposteur, Marché, Caméléon, Connexions, Scénario, Projet impossible, Négociation, Crise) sont présentés avec leur illustration et marqués « Bientôt ».

## Architecture
- `server.js` : HTTP statique + `/qr/XXXX.svg` + WebSocket `/ws`.
- `lib/hub.js` : salons, joueurs, reconnexion par jeton, phases (lobby → intro → partie → résultats), diffusion d'un état complet **par destinataire** (l'écran commun ne reçoit jamais les infos secrètes d'un joueur).
- `games/<id>.js` : moteur autoritaire d'un jeu (voir `CONTRACT.md`). Ajouter un jeu = un moteur serveur + un rendu `public/js/games/<id>.js` + un CSS + une entrée dans `games/index.js` et `public/js/catalog.js`.
- `public/` : front responsive sans build (routeur, accueil, univers, salons, résultats, intros canvas, PWA).

## Sécurité
Codes de salon à 4 lettres + limitation des essais par IP, messages WebSocket limités en taille et en débit, noms assainis, vues serveur filtrées par joueur, jetons de reconnexion aléatoires, en-têtes CSP.

## Tests
```bash
npm test                              # moteurs des jeux + hub temps réel (vrais WebSocket)
node test/e2e/play.js /tmp/shots      # parties complètes avec navigateur (Playwright), 1 écran + plusieurs téléphones
```

## Jeux (22)
Coopération : Code secret, La Mission, La Fabrique, La Crise, Synchro, Duo impossible, Le Complice, Escape game (solo possible).
Chacun pour soi / équipes : Panique, Le Pont, Quiz éclair (solo « survie »), Les Alliances, Le Mélange, Le Marché, Le Caméléon, Connexions, Le Scénario, Projet impossible, La Négociation, Défis.
Rôles secrets : Qui est le tueur ?, L'Imposteur.
Chaque jeu a ses options (durée courte/normale/longue, thèmes…) et tire un contenu différent à chaque partie. « Comment jouer » (animation) est disponible sur chaque jeu ; une musique d'ambiance différente par univers (bouton 🔊/🔇).
Tests : `npm test` (moteurs) et `node test/e2e/all.js <dossier>` (écran + téléphones réels dans Chromium).

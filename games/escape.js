'use strict';
/**
 * ESCAPE GAME — l'équipe est enfermée et doit s'échapper à temps.
 *
 * Chaque joueur voit sur son téléphone des objets / indices DIFFÉRENTS (privés) qu'il doit décrire à voix haute.
 * Les énigmes (codes, mots, séquences, cadenas à symboles, objets à combiner) se résolvent en commun depuis
 * n'importe quel téléphone : la saisie est partagée. Les solutions sont GÉNÉRÉES À CHAQUE PARTIE (rng) et ne
 * quittent jamais le serveur : seuls les indices privés (fragments) sont envoyés, aux joueurs concernés.
 *
 * Solo (1 joueur ou mode 'solo') : scénario dédié « Le Casse du siècle », tous les indices visibles sur sa manette.
 *
 * Actions : {a:'digit',d} {a:'letter',l} {a:'seq',s} {a:'dial',w,dir} {a:'tog',n} {a:'del'} {a:'clear'} {a:'submit'} {a:'hint'}
 */

const WRONG_PENALTY = 10000;   // une erreur coûte 10 s
const HINT_PENALTY = 60000;    // un indice coûte 60 s
const LOCK_MS = 1500;          // délai anti-spam après une erreur
const TRANS_MS = 4500;         // transition entre deux salles (chrono en pause)
const MAX_HINTS_PER_ROOM = 2;
const DURATIONS = [12, 20, 30]; // courte / normale / longue (minutes)

const CALM = ['🔦', 'Rien de particulier', "Tu fouilles la pièce sans rien trouver d'utile pour l'instant. Écoute les autres, pose des questions et aide à relier les indices !"];

const pl = n => (n > 1 ? 's' : '');
const ordl = p => (p === 1 ? '1re' : p + 'e');
const ordm = p => (p === 1 ? '1er' : p + 'e');

/* ------------------------------------------------------------------ banques de contenu ------------------------------------------------------------------ */
// digits.objs : [icône, titre, n => texte]   word.words : [MOT, indice thème]   seq.opts : [id, icône, libellé]
// dial.syms : [symbole, [descriptions…]]     combine.puzzles : {intro,prompt,hint,objs:[[icône,titre,texte,need?]]}
const SCENARIOS = {
  manoir: {
    id: 'manoir', name: 'Le Manoir hanté', icon: '🏚️', tag: 'Minuit sonne. Les portes se verrouillent une à une…',
    intro: "La porte du manoir Vane vient de claquer dans votre dos. Les chandeliers vacillent : si vous n'avez pas fui avant l'aube, vous rejoindrez les portraits.",
    outro: 'Vous franchissez le portail alors que le coq chante. Derrière vous, le manoir soupire… puis se tait.',
    decoys: [['🕷️', "Toile d'araignée", "Une toile géante, avec une araignée qui a l'air très contrariée."], ['🧹', 'Vieux balai', "Il a servi, c'est sûr. À quoi, mystère."], ['🔎', 'Loupe ébréchée', 'Elle grossit tout… même les mauvaises idées.'], ['🦉', 'Hibou empaillé', 'Ses yeux de verre semblent te suivre.'], ['🧸', 'Ours en peluche', "Il manque un œil. Il ne dit rien, c'est mieux."], ['👑', 'Couronne tordue', 'Du toc. Même les fantômes ont des problèmes d\'argent.']],
    digits: {
      name: 'Le vestibule', icon: '🚪', intro: 'Un escalier brisé, une horloge figée. Une serrure à chiffres garde la porte du grand salon.', prompt: 'Entrez le code à {n} chiffres de la porte du salon.', done: 'Un déclic ! La porte du salon grince sur ses gonds.',
      rel: ['📜', 'Parchemin froissé'],
      objs: [['🕰️', 'Horloge murale', n => `Arrêtée : la petite aiguille est bloquée sur le ${n}.`], ['🖼️', 'Portrait du comte', n => `Le comte tient ${n} clé${pl(n)} dans la main.`], ['🕯️', 'Candélabre', n => `Il porte ${n} bougie${pl(n)} encore allumée${pl(n)}.`], ['🔥', 'Cheminée', n => `${n} bûche${pl(n)} noircie${pl(n)} sont empilée${pl(n)} dans l'âtre.`], ['🪜', 'Escalier brisé', n => `Il manque ${n} marche${pl(n)} à l'escalier.`], ['🦇', 'Vitrail', n => `Le vitrail représente ${n} chauve-souris.`]],
    },
    word: {
      name: 'La bibliothèque', icon: '📚', intro: "Des milliers de livres poussiéreux. Un pupitre exige un mot de passe pour libérer l'accès à la cave.", prompt: 'Tapez le mot de passe de {n} lettres.', done: "Le pupitre s'ouvre : une trappe s'enfonce dans le sol.", mode: 'letters',
      words: [['FANTOME', 'Ce que vous craignez de croiser ici'], ['SPECTRE', 'Un autre mot pour un esprit qui hante'], ['VAMPIRE', "Il craint l'ail, la croix et le soleil"], ['SORCIERE', 'Elle vole sur un balai'], ['CRYPTE', "Un caveau sous l'église"], ['MOMIE', 'Enveloppée de bandelettes'], ['GRIMOIRE', 'Un livre de formules magiques']],
      flav: [['📕', 'Livre rouge'], ['📗', 'Livre vert'], ['📘', 'Livre bleu'], ['📙', 'Livre orange'], ['📓', 'Grimoire noir']],
    },
    seq: {
      name: 'La cave aux chandelles', icon: '🕯️', intro: "Des chandelles s'alignent sur un autel. Il faut les allumer dans le bon ordre, ou la cave s'éteint pour toujours.", prompt: 'Allumez les {n} chandelles dans le bon ordre.', done: 'Les flammes dansent… un mur coulisse et révèle un escalier.', style: 'rules', itemName: 'Rituel', itemIcon: '📜',
      opts: [['bleu', '🔵', 'Chandelle bleue'], ['violet', '🟣', 'Chandelle violette'], ['jaune', '🟡', 'Chandelle jaune'], ['rouge', '🔴', 'Chandelle rouge'], ['vert', '🟢', 'Chandelle verte'], ['blanc', '⚪', 'Chandelle blanche']],
    },
    dial: {
      name: 'La chambre du comte', icon: '🛏️', intro: 'Un lit à baldaquin, un miroir fendu. Le coffret du comte est fermé par un cadenas à molettes de symboles.', prompt: 'Tournez les {n} molettes pour former la bonne combinaison.', done: 'Le coffret s\'ouvre sur une carte : « La sortie est au grenier. »',
      flav: [['🛏️', 'Oreiller brodé'], ['💌', "Lettre d'amour"], ['🪞', 'Miroir fendu'], ['🃏', 'Carte à jouer'], ['🖼️', 'Tableau']],
      syms: [['☀️', ["Un disque d'or qui brille de jour sur une tapisserie", 'Le symbole du jour, brodé sur un rideau']], ['🌙', ["Un croissant de lune brodé au fil d'argent", 'Ce qui éclaire la nuit, gravé sur un médaillon']], ['⭐', ['Une étoile à cinq branches griffonnée au mur', 'Une étoile qui scintille sur un vieux vitrail']], ['❤️', ["Un symbole d'amour peint en rouge", 'Un cœur gravé dans le bois du lit']], ['♣️', ['Un trèfle à trois feuilles dessiné à la craie', "Le trèfle d'une carte à jouer"]], ['💀', ['Une tête de mort tracée dans la poussière du miroir', 'Un crâne sculpté sur le pied de la table']]],
    },
    combine: {
      puzzles: [
        { intro: 'La clé de la lucarne est tombée entre deux lames du parquet, hors de portée des doigts. Il faut la repêcher !', prompt: 'Choisissez {n} objets à combiner pour récupérer la clé coincée.', hint: "La clé est en métal. Quel objet attire le métal ? Et comment l'approcher sans la main ?", done: "Cliquetis… la clé tourne dans la lucarne. L'air frais de la nuit vous saute au visage.",
          objs: [['🧵', 'Bobine de ficelle', 'Une longue ficelle solide et bien enroulée.', 1], ['🧲', 'Aimant en fer à cheval', "Étonnamment puissant pour un jouet de poupée.", 1], ['🖼️', 'Cadre doré', 'Un cadre vide, lourd et encombrant.'], ['✂️', 'Paire de ciseaux', 'Rouillés, mais ils coupent encore.'], ['🕯️', 'Bout de bougie', 'Il reste un peu de cire. Pas de flamme.'], ['🥄', 'Cuillère rouillée', 'Trop large pour passer entre les lames.']] },
        { intro: "L'escalier secret du grenier est plongé dans le noir complet. Impossible d'y descendre sans lumière.", prompt: 'Choisissez {n} objets à combiner pour vous éclairer.', hint: 'Il faut un contenant, un combustible et de quoi faire du feu.', done: "La lanterne éclaire des marches de pierre. Vous dévalez l'escalier vers la liberté !",
          objs: [['🏮', 'Lanterne vide', 'Une lanterne en fer, propre mais sans rien dedans.', 1], ['🛢️', "Bidon d'huile", "De l'huile à lampe, encore à moitié pleine.", 1], ['🔥', 'Boîte d\'allumettes', 'Quelques allumettes sèches et un grattoir.', 1], ['🪆', 'Poupée cassée', 'Elle te fixe. Il vaut mieux ne pas la toucher.'], ['🔔', 'Clochette rouillée', 'Elle tinte toute seule de temps en temps.'], ['🧶', 'Pelote de laine', 'Très douce. Très inflammable aussi, mais pas utile ici.']] },
      ],
    },
  },

  labo: {
    id: 'labo', name: 'Le Laboratoire', icon: '🧪', tag: 'Une expérience a mal tourné. Le sas se referme…',
    intro: 'Le Dr Nova a disparu, laissant derrière elle une expérience instable. Les alarmes hurlent et le laboratoire est en confinement total.',
    outro: "Le dernier sas s'ouvre en sifflant. Dehors, le soleil : vous avez battu le protocole de confinement !",
    decoys: [['🥽', 'Lunettes de protection', 'Rayées, mais le style est intact.'], ['🧤', 'Gants en latex', "Un seul gant. L'autre a fondu."], ['☣️', 'Bidon « NE PAS TOUCHER »', 'Quelqu\'un a ajouté : « Je vous l\'avais dit ».'], ['🖱️', 'Souris collante', 'Elle a bu du café. Beaucoup de café.'], ['🧯', 'Alarme incendie', 'Elle clignote par habitude, sans conviction.'], ['🌡️', 'Thermomètre cassé', 'Il affiche 37,2 °C. Normal pour un humain, inquiétant pour un frigo.']],
    digits: {
      name: "Le sas d'entrée", icon: '🔐', intro: 'Le sas de confinement est verrouillé. Un clavier attend un code.', prompt: 'Entrez le code à {n} chiffres du sas.', done: "Le sas s'ouvre en sifflant, une odeur de produit chimique vous prend à la gorge.",
      rel: ['📋', 'Fiche de protocole'],
      objs: [['🧪', 'Éprouvette verte', n => `Elle contient exactement ${n} ml de liquide vert.`], ['🧫', 'Boîte de Pétri', n => `${n} colonie${pl(n)} de bactéries y ont poussé.`], ['🔬', 'Microscope', n => `On y compte ${n} cellule${pl(n)} en division.`], ['🌡️', 'Thermomètre', n => `Il affiche ${n} degré${pl(n)} au-dessus de zéro.`], ['⚗️', 'Ballon de verre', n => `Il est gradué jusqu'au trait ${n}.`], ['💡', 'Tableau de voyants', n => `${n} voyant${pl(n)} vert${pl(n)} sont allumé${pl(n)}.`]],
    },
    word: {
      name: 'Le terminal', icon: '💻', intro: "Un ordinateur a survécu à l'incident. Il demande un mot de passe scientifique.", prompt: 'Tapez le mot de {n} lettres demandé par le terminal.', done: 'Accès autorisé. Une porte blindée se déverrouille.', mode: 'letters',
      words: [['OXYDE', 'Ce que la rouille fait au fer'], ['MOLECULE', "Un assemblage d'atomes"], ['NEURONE', 'Une cellule du cerveau'], ['ACIDE', 'Il pique : son pH est inférieur à 7'], ['ATOME', 'La plus petite brique de matière'], ['PROTON', 'Une particule de charge positive'], ['ENZYME', 'Elle accélère les réactions du corps']],
      flav: [['⚛️', "Affiche d'élément"], ['➗', 'Tableau noir'], ['📈', 'Graphique'], ['📝', 'Cahier de notes'], ['🧾', 'Étiquette']],
    },
    seq: {
      name: 'La salle des flacons', icon: '⚗️', intro: 'Des flacons à verser dans le bécher central. Une notice dit : « dans le bon ordre de volume, sinon explosion ».', prompt: 'Versez les {n} flacons {dir}.', done: 'Le bécher fume, puis se calme. Un panneau mural s\'ouvre sur la salle suivante.', style: 'value', unit: 'ml', itemIcon: '🧪',
      opts: [['rouge', '🔴', 'Flacon rouge'], ['jaune', '🟡', 'Flacon jaune'], ['vert', '🟢', 'Flacon vert'], ['bleu', '🔵', 'Flacon bleu'], ['violet', '🟣', 'Flacon violet'], ['orange', '🟠', 'Flacon orange']],
    },
    dial: {
      name: 'La chambre froide', icon: '❄️', intro: 'Un congélateur géant renferme la clé de la sortie. Son cadenas moléculaire a des molettes de pictogrammes.', prompt: 'Alignez les {n} pictogrammes dans le bon ordre.', done: 'Un nuage de givre, puis le cadenas cède. La clé du réacteur est à vous.',
      flav: [['🧊', 'Étiquette du congélateur'], ['🧬', 'Panneau jaune et noir'], ['🔌', 'Boîtier électrique'], ['📦', 'Caisse en plomb'], ['📋', 'Registre de sécurité']],
      syms: [['⚛️', ['Un atome et ses électrons en orbite', 'Le symbole de la science atomique']], ['☢️', ['Le trèfle rond jaune et noir : danger radioactif', 'Un trèfle de danger collé sur une boîte en plomb']], ['☣️', ['Trois croissants noirs : danger biologique', 'Un pictogramme de danger biologique']], ['⚡', ['Un éclair : danger électrique', 'Un éclair jaune sur un boîtier']], ['🔥', ['Une flamme : produit inflammable', 'Une flamme rouge sur un bidon']], ['❄️', ['Un flocon : zone de froid polaire', 'Un flocon de neige collé au congélateur']]],
    },
    combine: {
      puzzles: [
        { intro: "Le réacteur de secours est à plat. Pour ouvrir la dernière porte, il faut l'alimenter avec une pile de fortune.", prompt: 'Choisissez {n} objets à combiner pour fabriquer une pile de fortune.', hint: "Une pile a besoin de deux métaux différents et d'un liquide acide.", done: 'Le courant revient ! La lourde porte s\'ouvre sur la lumière du jour.',
          objs: [['🍋', 'Citron', 'Plein de jus acide, légèrement ratatiné.', 1], ['🔩', 'Clou galvanisé (zinc)', 'Recouvert d\'une couche de zinc brillante.', 1], ['🪙', 'Pièce en cuivre', 'Un vieux centime tout vert aux bords.', 1], ['📎', 'Trombone en plastique', 'Il ne conduit rien du tout.'], ['🥽', 'Lunettes de protection', 'Toujours utiles quand ça fait des étincelles.'], ['🧴', "Flacon d'huile", 'De l\'huile minérale. Isolante.']] },
        { intro: "Une fuite d'acide ronge le sol devant la sortie. Il faut la neutraliser avant de passer !", prompt: 'Choisissez {n} objets à combiner pour neutraliser l\'acide.', hint: 'Un acide se neutralise avec une base, diluée dans un liquide.', done: "La flaque cesse de fumer. Le passage est libre, le soleil vous attend !",
          objs: [['🧂', 'Bicarbonate de soude', 'Une base douce, en poudre blanche.', 1], ['💧', "Bouteille d'eau", 'De quoi dissoudre la poudre.', 1], ['🍾', 'Vinaigre blanc', 'Un acide : pas une très bonne idée ici.'], ['🧽', 'Éponge', 'Elle absorberait… et se ferait ronger.'], ['🧤', 'Gants épais', 'Bien utiles, mais pas pour neutraliser.'], ['🪣', 'Seau vide', 'Un seau percé. Dommage.']] },
      ],
    },
  },

  navette: {
    id: 'navette', name: 'La Navette spatiale', icon: '🚀', tag: "Panne en orbite. L'oxygène s'épuise…",
    intro: "La navette Odyssée dérive au-dessus de la Terre. Une pluie de météorites a coupé les systèmes : relancez-les avant la fin de l'oxygène.",
    outro: 'Les moteurs rugissent, la navette s\'arrache à l\'orbite. Houston : « Odyssée, vous êtes de retour ! »',
    decoys: [['🍱', 'Repas lyophilisé', "Goût « poulet-vanille ». Personne n'a osé vérifier."], ['🧦', 'Chaussette flottante', 'Elle flotte au plafond depuis le décollage.'], ['🧑‍🚀', "Casque d'astronaute", 'Il sent le fond de gourde. Mieux vaut ne pas le porter.'], ['🔋', 'Batterie de secours', 'À moitié chargée, optimiste.'], ['🎧', 'Casque audio', 'Il crache un grésillement très doux. Presque une berceuse.'], ['🔭', 'Télescope miniature', 'On a déjà trop d\'étoiles par le hublot.']],
    digits: {
      name: 'Le sas', icon: '🚪', intro: 'Le sas du poste de pilotage est verrouillé. Un pavé numérique attend un code.', prompt: 'Entrez le code à {n} chiffres du sas.', done: "Le sas s'ouvre dans un souffle. Vous flottez jusqu'aux commandes.",
      rel: ['📟', 'Post-it collant'],
      objs: [['👨‍🚀', 'Journal de bord', n => `« Il reste ${n} hublot${pl(n)} intact${pl(n)}. »`], ['🛰️', 'Radar', n => `${n} satellite${pl(n)} repéré${pl(n)} en orbite.`], ['🪐', 'Carte du ciel', n => `${n} planète${pl(n)} entourée${pl(n)} en rouge.`], ['🔋', 'Batterie', n => `${n} barre${pl(n)} de charge restante${pl(n)}.`], ['🧯', 'Extincteur', n => `Son numéro de série se termine par ${n}.`], ['📺', 'Écran de contrôle', n => `Il clignote ${n} fois puis s'éteint.`]],
    },
    word: {
      name: 'La console radio', icon: '📡', intro: 'Houston a envoyé un message chiffré avec la procédure à suivre. Il faut le décoder pour répondre.', prompt: 'Tapez le mot de {n} lettres du message décodé.', done: 'Message reçu. Les antennes se déploient et se calent sur la Terre.', mode: 'cipher',
      words: [['ORBITE', 'La trajectoire autour de la Terre'], ['COMETE', 'Une boule de glace à longue queue'], ['GALAXIE', "Des milliards d'étoiles"], ['METEORE', 'Un caillou qui traverse le ciel'], ['PLANETE', 'Mars ou Vénus en sont'], ['NAVETTE', 'Votre vaisseau']],
      flav: [['📻', 'Message'], ['📻', 'Transmission'], ['📻', 'Signal']],
    },
    seq: {
      name: 'Le poste de commandes', icon: '🎛️', intro: 'Des interrupteurs, une procédure de redémarrage dans le bon ordre. Un faux pas et tout se remet à zéro.', prompt: 'Activez les {n} systèmes dans l\'ordre de la procédure.', done: 'Les écrans s\'allument les uns après les autres. Les systèmes reviennent !', style: 'rules', itemName: 'Procédure', itemIcon: '📘',
      opts: [['moteur', '🔥', 'Moteur'], ['oxygene', '💨', 'Oxygène'], ['gravite', '⬇️', 'Gravité'], ['radio', '📡', 'Radio'], ['bouclier', '🛡️', 'Bouclier'], ['ecrans', '🖥️', 'Écrans']],
    },
    dial: {
      name: 'Le cockpit', icon: '🧭', intro: "L'ordinateur de navigation demande de reproduire la séquence d'astres qui a servi à la calibration.", prompt: 'Alignez les {n} astres sur les molettes du cockpit.', done: "La carte stellaire s'affiche. Le plus dur est derrière vous.",
      flav: [['📖', 'Manuel (page 1)'], ['📖', 'Manuel (page 2)'], ['📖', 'Manuel (page 3)'], ['📖', 'Manuel (page 4)']],
      syms: [['🌙', ['Le seul astre naturel qui tourne autour de la Terre', 'Il met environ 28 jours pour faire le tour de la Terre']], ['☀️', ["L'étoile au centre du système solaire", 'Une boule de feu bien plus large que la Terre']], ['⭐', ['Un point scintillant très lointain, une étoile', 'Un astre lointain qui scintille dans la nuit noire']], ['🪐', ['Une géante entourée de magnifiques anneaux', 'Une planète aux anneaux de glace']], ['☄️', ['Une boule de glace qui traîne une longue queue lumineuse', 'Un caillou de glace à longue chevelure']], ['🛰️', ["Un engin fabriqué par l'homme qui tourne autour de la Terre", 'Une machine à panneaux solaires qui fait le tour de la planète']]],
    },
    combine: {
      puzzles: [
        { intro: "Une fissure dans le hublot laisse filer l'air. Il faut la colmater avant le lancement des moteurs !", prompt: 'Choisissez {n} objets à combiner pour boucher la fuite.', hint: 'Il faut un matériau étanche qui couvre la fissure, et de quoi le coller dessus.', done: 'Étanche ! Les moteurs s\'allument, la Terre grossit dans le hublot.',
          objs: [['🩹', 'Rouleau de ruban adhésif', 'Un gros ruban toilé, très collant, spécial réparations.', 1], ['🧴', 'Feuille de plastique souple', 'Un film transparent, étanche à l\'air.', 1], ['🧑‍🚀', 'Combinaison spatiale', 'Trop grande pour tout le monde.'], ['🪛', 'Tournevis', 'Pratique, mais pas pour une fuite.'], ['🔦', 'Lampe torche', 'Elle éclaire la fissure, c\'est déjà ça.'], ['🥪', 'Sandwich lyophilisé', 'On pourrait presque en faire un mastic. Presque.']] },
        { intro: "Tous les éclairages sont morts et les moteurs refusent de démarrer dans le noir. Il faut fabriquer une lampe de secours.", prompt: 'Choisissez {n} objets à combiner pour fabriquer une lampe de secours.', hint: 'Une lampe a besoin de lumière, de courant et d\'un moyen de relier les deux.', done: 'Une lueur jaune inonde le cockpit. Les moteurs ronronnent à nouveau.',
          objs: [['💡', 'Ampoule', 'Une petite ampoule intacte, sans douille.', 1], ['🔋', 'Batterie de secours', 'Elle est chargée à bloc.', 1], ['🧵', 'Fil de cuivre', 'Un long fil conducteur dénudé aux deux bouts.', 1], ['🥪', 'Sandwich lyophilisé', 'Il flotte au-dessus des commandes.'], ['🪛', 'Tournevis', 'Un tournevis cruciforme.'], ['🧤', 'Gants de manœuvre', 'Isolants, mais pas pour éclairer.']] },
      ],
    },
  },

  solo: {
    id: 'solo', name: 'Le Casse du siècle', icon: '🏦', tag: 'Seul face à la banque la mieux gardée du monde.', solo: true,
    intro: "Vous avez réussi à entrer, mais l'alarme silencieuse est lancée : la police arrive. Seul, avec tous les indices sous les yeux, il faut ouvrir chaque protection avant leur arrivée.",
    outro: "Vous ressortez par le toit avec le butin, juste avant les gyrophares. Casse parfait !",
    decoys: [['🥤', 'Gobelet de café', 'Encore tiède. Le gardien est tout près !'], ['🎟️', 'Ticket de parking', 'Pas très utile pour un casse.'], ['🔦', 'Lampe de poche', 'Elle éclaire le plafond, rien de plus.'], ['📰', 'Journal du matin', 'Gros titre : « Cambriolage évité de justesse ». Quelle ironie.']],
    digits: {
      name: 'Le hall des guichets', icon: '🏛️', intro: 'Un clavier protège la porte du couloir des coffres. Tout est devant vous : à vous de trouver le code.', prompt: 'Entrez le code à {n} chiffres de la porte.', done: 'La porte du couloir des coffres coulisse sans un bruit.',
      rel: ['📝', 'Note du directeur'],
      objs: [['🖼️', 'Tableau de maître', n => `Il montre ${n} personnage${pl(n)}.`], ['🗝️', 'Trousseau', n => `Le trousseau porte ${n} clé${pl(n)}.`], ['🔔', 'Alarme', n => `Elle a sonné ${n} fois avant de se taire.`], ['💎', 'Vitrine des bijoux', n => `${n} diamant${pl(n)} manquent à la vitrine.`]],
    },
    word: {
      name: 'Le bureau du directeur', icon: '🗄️', intro: "L'ordinateur du directeur garde le plan des coffres. Il faut deviner son mot de passe.", prompt: 'Tapez le mot de passe de {n} lettres.', done: "Le plan des coffres s'affiche à l'écran.", mode: 'letters',
      words: [['COFFRE', 'Il garde les trésors'], ['DIAMANT', 'La pierre la plus dure'], ['TRESOR', 'Ce que cherchent les pirates'], ['LINGOT', "Une barre d'or"], ['ALARME', 'Elle sonne quand on la déclenche'], ['VITRINE', 'Elle protège les bijoux']],
      flav: [['📒', 'Agenda'], ['📌', 'Post-it'], ['🖼️', 'Cadre photo'], ['🗂️', 'Dossier']],
    },
    seq: {
      name: 'La salle de contrôle', icon: '🖥️', intro: 'Les protections doivent être désactivées dans le bon ordre. Une erreur et la sirène retentit.', prompt: 'Désactivez les {n} protections dans le bon ordre.', done: 'Les écrans de contrôle passent au vert, un à un.', style: 'rules', itemName: 'Procédure de sécurité', itemIcon: '📋',
      opts: [['alarme', '🚨', 'Alarme'], ['camera', '📹', 'Caméras'], ['laser', '🔴', 'Lasers'], ['verrou', '🔒', 'Verrou'], ['vitre', '🪟', 'Vitre blindée']],
    },
    dial: {
      name: 'La chambre forte', icon: '🔐', intro: 'La porte de la chambre forte a un cadenas à molettes de symboles. Les clés du puzzle sont dans la pièce.', prompt: 'Alignez les {n} symboles de la chambre forte.', done: 'Un grondement de métal : la chambre forte s\'ouvre sur le butin.',
      flav: [['📜', 'Plan du coffre'], ['🗒️', 'Mémo secret'], ['🧾', 'Reçu'], ['📃', 'Fiche technique']],
      syms: [['💎', ['Une pierre précieuse très dure et brillante', 'Le bijou qui coûte le plus cher']], ['👑', ['Un bijou de roi', 'Un objet à pointes posé sur la tête des rois']], ['🔑', ['Un petit objet métallique qui ouvre les serrures', 'Il tourne dans une serrure']], ['💰', ['Un sac rempli de pièces', 'Un sac marqué d\'un symbole dollar']], ['🏆', ['Une coupe dorée de champion', 'Un trophée à deux anses']], ['📿', ['Un collier de perles', 'Un bijou qu\'on enfile autour du cou']]],
    },
    combine: {
      puzzles: [
        { intro: 'La dernière serrure est trop fine pour une clé : il faut la crocheter avec ce que vous trouvez dans la pièce.', prompt: 'Choisissez {n} objets à combiner pour crocheter la serrure.', hint: 'Un crochet de serrurier se fait avec un fil de métal et un levier.', done: 'La serrure cède. Il ne reste que le toit à franchir !',
          objs: [['📎', 'Trombone', 'Un fil de métal fin et souple.', 1], ['🪛', 'Tournevis plat', 'Parfait comme levier pour tendre la serrure.', 1], ['🥤', 'Gobelet en carton', 'Mou et inutile.'], ['🍬', 'Chewing-gum', 'Collant, mais pas assez.'], ['🔦', 'Lampe de poche', 'Elle éclaire, c\'est tout.'], ['🧻', 'Rouleau de papier', 'Pas très solide.']] },
        { intro: "Un dernier fil d'alarme barre le toit. Il faut le couper sans déclencher la sirène.", prompt: 'Choisissez {n} objets à combiner pour couper l\'alarme sans danger.', hint: 'Il faut de quoi couper, de quoi se protéger du courant et de quoi voir dans le noir.', done: 'Le fil cède sans bruit. Le toit est à vous !',
          objs: [['🧤', 'Gants isolants', 'Épais, en caoutchouc : ils protègent du courant.', 1], ['✂️', 'Pince coupante', 'Une pince solide aux manches isolés.', 1], ['🔦', 'Lampe frontale', 'Elle éclaire vos mains dans le noir.', 1], ['🎒', 'Sac à dos', 'Pour le butin, pas pour la coupe.'], ['☕', 'Thermos de café', 'Utile pour rester éveillé !'], ['🗺️', 'Carte du quartier', 'Pas utile ici.']] },
      ],
    },
  },
};
const MULTI_IDS = ['manoir', 'labo', 'navette'];

/* ------------------------------------------------------------------ outils ------------------------------------------------------------------ */
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const rint = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const pickOne = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/** Mémoire anti-répétition : config._seen (objet partagé par le hub) si fourni, sinon rien (rng seul). */
function memo(cfg) {
  const s = cfg && cfg._seen;
  if (s && typeof s === 'object') { if (!Array.isArray(s.escape)) s.escape = []; return s.escape; }
  return null;
}
function fresh(list, idFn, seen, rng, tag) {
  let pool = list.filter(x => !seen || !seen.includes(tag + ':' + idFn(x)));
  if (!pool.length) {
    pool = list;
    if (seen) for (let i = seen.length - 1; i >= 0; i--) if (seen[i].startsWith(tag + ':')) seen.splice(i, 1);
  }
  const x = pool[Math.floor(rng() * pool.length)];
  if (seen) { seen.push(tag + ':' + idFn(x)); if (seen.length > 300) seen.splice(0, seen.length - 300); }
  return x;
}

const fill = (txt, n) => txt.replace('{n}', n);
function base(sc, kind, n) {
  const f = sc[kind];
  return { name: f.name, icon: f.icon, kind, intro: f.intro, prompt: fill(f.prompt, n), done: f.done };
}
function decoysFor(sc, rng, k) { return shuffle(sc.decoys, rng).slice(0, k).map(d => ({ i: d[0], t: d[1], x: d[2] })); }

/* ---------- générateurs d'énigmes (solution tirée au sort à chaque partie) ---------- */
function genDigits(sc, rng) {
  const f = sc.digits, len = sc.solo ? 3 : rint(rng, 3, 4), nd = len - 1;
  const d = [];
  for (let i = 0; i < nd; i++) d.push(rint(rng, 1, 9));
  const rels = [];
  rels.push([Math.min(...d), 'le plus petit des chiffres précédents']);
  rels.push([Math.max(...d), 'le plus grand des chiffres précédents']);
  if (d[0] + d[1] <= 9) rels.push([d[0] + d[1], 'la somme du 1er et du 2e chiffre']);
  if (d[0] !== d[1]) rels.push([Math.abs(d[0] - d[1]), 'la différence entre le 1er et le 2e chiffre (le grand moins le petit)']);
  if (d[0] * 2 <= 9) rels.push([d[0] * 2, 'le double du 1er chiffre']);
  if (d[0] + 3 <= 9) rels.push([d[0] + 3, 'le 1er chiffre plus 3']);
  const [last, relTxt] = pickOne(rels, rng);
  const objs = shuffle(f.objs, rng);
  const items = d.map((n, i) => ({ i: objs[i][0], t: objs[i][1], x: `${objs[i][2](n)} Une étiquette : « ${ordm(i + 1)} chiffre du code ».` }));
  items.push({ i: f.rel[0], t: f.rel[1], x: `Écrit à la main : « Le ${ordm(len)} chiffre est ${relTxt}. »` });
  const r = base(sc, 'digits', len);
  r.sol = d.join('') + last;
  r.items = shuffle(items, rng);
  r.decoys = decoysFor(sc, rng, 2);
  r.hints = ['Chaque objet donne un chiffre à une place précise. Le dernier se calcule à partir des autres.', `Les ${nd} premiers chiffres sont ${d.join(' - ')}. Le dernier : ${relTxt}.`];
  return r;
}

function genWord(sc, rng, seen) {
  const f = sc.word;
  const [W, theme] = fresh(f.words, w => w[0], seen, rng, sc.id + 'w');
  const flav = shuffle(f.flav, rng);
  const items = [];
  if (f.mode === 'cipher') {
    items.push({ i: '🔢', t: 'Table de chiffrement', x: "A = 1, B = 2, C = 3, … , Z = 26. (Chaque nombre correspond à une lettre de l'alphabet.)" });
    const nums = W.split('').map(c => c.charCodeAt(0) - 64);
    const parts = Math.ceil(W.length / 3);
    for (let k = 0; k < parts; k++) {
      const fl = flav[k % flav.length];
      items.push({ i: fl[0], t: `${fl[1]}, partie ${k + 1}`, x: `Nombres reçus : ${nums.slice(k * 3, k * 3 + 3).join(' – ')}.` });
    }
    items.push({ i: '📝', t: 'Consigne de Houston', x: '« Décodez chaque nombre en lettre. Le mot se lit en suivant l\'ordre des parties : partie 1, puis partie 2, etc. »' });
  } else {
    let p = 0, g = 0;
    while (p < W.length) {
      const size = Math.min(W.length - p, rint(rng, 1, 2)), txt = [];
      for (let k = 0; k < size; k++, p++) {
        const L = W[p];
        if (p > 0 && L !== 'A' && rng() < 0.3) txt.push(`${ordl(p + 1)} lettre : celle qui suit la lettre ${String.fromCharCode(L.charCodeAt(0) - 1)} dans l'alphabet`);
        else txt.push(`un ${L} (${ordl(p + 1)} lettre du mot)`);
      }
      const fl = flav[g % flav.length];
      items.push({ i: fl[0], t: fl[1], x: txt.join(' ; ') + '.' });
      g++;
    }
  }
  const r = base(sc, 'word', W.length);
  r.sol = W;
  r.items = shuffle(items, rng);
  r.decoys = decoysFor(sc, rng, 2);
  r.hints = [`Un mot de ${W.length} lettres. Indice : ${theme.toLowerCase()}.`, `${W[0]} ${'_ '.repeat(W.length - 2)}${W[W.length - 1]}`];
  return r;
}

function countSolutions(n, cons) {
  let cnt = 0;
  const perm = [], used = new Array(n).fill(false);
  (function rec() {
    if (perm.length === n) {
      const pos = {};
      perm.forEach((o, i) => { pos[o] = i; });
      if (cons.every(c => c.ok(pos))) cnt++;
      return;
    }
    for (let o = 0; o < n; o++) if (!used[o]) { used[o] = true; perm.push(o); rec(); perm.pop(); used[o] = false; }
  })();
  return cnt;
}

function genSeq(sc, rng) {
  const f = sc.seq;
  const n = Math.min(f.opts.length, rint(rng, 4, 5));
  const chosen = shuffle(f.opts, rng).slice(0, n); // ordre = solution
  const r = base(sc, 'seq', n);
  r.opts = shuffle(chosen, rng);
  r.sol = chosen.map(o => o[0]);
  const lab = i => chosen[i][2];
  if (f.style === 'value') {
    const vals = shuffle([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75], rng).slice(0, n);
    const asc = rng() < 0.5;
    const sorted = vals.slice().sort((a, b) => (asc ? a - b : b - a));
    // chosen[i] reçoit sorted[i] : le plus petit/grand en premier
    r.prompt = fill(f.prompt, n).replace('{dir}', asc ? 'du plus petit au plus grand volume' : 'du plus grand au plus petit volume');
    r.items = shuffle(chosen.map((o, i) => ({ i: o[1], t: o[2], x: `Étiquette : ${sorted[i]} ${f.unit}.` })), rng);
    r.hints = ['Chaque flacon indique son volume : comparez ce que chacun voit à voix haute.', `Ordre à suivre : ${chosen.map(o => o[2]).join(', ')}.`];
  } else {
    const cands = [];
    for (let i = 0; i < n; i++) {
      cands.push({ ok: p => p[i] === 0, t: `« ${lab(i)} : en toute première position. »` });
      cands.push({ ok: p => p[i] === n - 1, t: `« ${lab(i)} : en toute dernière position. »` });
      cands.push({ ok: p => p[i] === i, t: `« ${lab(i)} se place en ${ordl(i + 1)} position. »` });
      if (i < n - 1) cands.push({ ok: p => p[i + 1] === p[i] + 1, t: `« ${lab(i + 1)} se place juste après ${lab(i)}, sans rien entre les deux. »` });
      for (let j = i + 2; j < n; j++) cands.push({ ok: p => p[i] < p[j], t: `« ${lab(i)} passe avant ${lab(j)}. »` });
    }
    // contraintes vraies pour la solution (identité) : on les tire jusqu'à l'unicité
    const ident = {};
    chosen.forEach((o, i) => { ident[i] = i; });
    const pool = shuffle(cands.filter(c => c.ok(ident)), rng);
    const picked = [];
    for (const c of pool) {
      picked.push(c);
      if (countSolutions(n, picked) === 1) break;
    }
    // retire les indices redondants
    for (let k = picked.length - 1; k >= 0; k--) {
      const test = picked.filter((_, idx) => idx !== k);
      if (picked.length > 3 && countSolutions(n, test) === 1) picked.splice(k, 1);
    }
    for (const c of pool) { if (picked.length >= 3) break; if (!picked.includes(c)) picked.push(c); }
    r.items = shuffle(picked.map((c, k) => ({ i: f.itemIcon, t: `${f.itemName} (${k + 1})`, x: c.t })), rng);
    r.hints = [`Chaque règle place un élément par rapport aux autres. Recoupez-les toutes.`, `Ordre : ${chosen.map(o => o[2]).join(', ')}.`];
  }
  r.decoys = decoysFor(sc, rng, 2);
  return r;
}

function genDial(sc, rng) {
  const f = sc.dial, w = sc.solo ? 3 : rint(rng, 3, 4);
  const syms = shuffle(f.syms, rng);
  const wheel = syms.map(s => s[0]);
  let sol;
  do { sol = Array.from({ length: w }, () => rint(rng, 0, wheel.length - 1)); } while (sol.every(x => x === 0) || new Set(sol).size < Math.min(w, 2));
  const flav = shuffle(f.flav, rng);
  const r = base(sc, 'dial', w);
  r.wheels = Array.from({ length: w }, () => wheel.slice());
  r.sol = sol;
  r.items = shuffle(sol.map((si, k) => ({ i: flav[k % flav.length][0], t: flav[k % flav.length][1], x: `Molette ${k + 1} : ${pickOne(syms[si][1], rng)}.` })), rng);
  r.decoys = decoysFor(sc, rng, 2);
  r.hints = ['Chaque objet décrit un symbole pour une molette numérotée. Comparez avec les symboles de la molette.', `Dans l'ordre des molettes : ${sol.map(i => wheel[i]).join('  ')}`];
  return r;
}

function genCombine(sc, rng, seen) {
  const f = sc.combine;
  const p = fresh(f.puzzles, q => q.objs[0][1], seen, rng, sc.id + 'c');
  const objs = shuffle(p.objs, rng);
  const items = objs.map((o, i) => ({ n: i + 1, i: o[0], t: o[1], x: o[2] }));
  const sol = objs.map((o, i) => (o[3] ? i + 1 : 0)).filter(Boolean);
  return {
    name: sc.id === 'manoir' ? 'Le grenier' : sc.id === 'labo' ? 'Le réacteur' : sc.id === 'navette' ? 'Le hublot' : 'Le toit', icon: { manoir: '🪟', labo: '⚡', navette: '🛠️', solo: '🚁' }[sc.id], kind: 'combine',
    intro: p.intro, prompt: fill(p.prompt, sol.length), done: p.done, slots: objs.length, sol, items, decoys: [],
    hints: [p.hint, `Objets n° ${sol.join(', ')} : ${sol.map(n => items[n - 1].t.toLowerCase()).join(', ')}.`],
  };
}

function buildRooms(sc, rng, seen) {
  const gens = { digits: genDigits, word: genWord, seq: genSeq, dial: genDial };
  let kinds = shuffle(Object.keys(gens), rng);
  if (sc.solo) kinds = kinds.slice(0, 3);
  const rooms = kinds.map(k => gens[k](sc, rng, seen));
  rooms.push(genCombine(sc, rng, seen));
  return rooms;
}

/* ------------------------------------------------------------------ état ------------------------------------------------------------------ */
const needLen = r => (r.kind === 'dial' ? r.wheels.length : r.sol.length);
const room = st => st.rooms[st.idx];
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function freshEntry(st) {
  const r = room(st);
  if (r.kind === 'dial') return { pos: r.wheels.map(() => 0) };
  if (r.kind === 'combine') return { sel: [] };
  if (r.kind === 'seq') return { seq: [] };
  return { txt: '' };
}

/** Répartit les indices de la salle entre les joueurs connectés (recalculé dynamiquement : rien ne se perd). */
function holdings(st) {
  const r = room(st);
  let ids = st.order.filter(id => st.connected[id] !== false);
  if (!ids.length) ids = st.order.slice();
  const rot = ids.map((_, i) => ids[(i + st.idx) % ids.length]);
  const map = {};
  rot.forEach(id => { map[id] = []; });
  r.items.forEach((it, i) => map[rot[i % rot.length]].push(it));
  if (!st.solo) {
    r.decoys.forEach(d => {
      let best = rot[0];
      for (const id of rot) if (map[id].length < map[best].length) best = id;
      map[best].push(d);
    });
    for (const id of rot) if (!map[id].length) map[id].push({ i: CALM[0], t: CALM[1], x: CALM[2] });
  }
  return map;
}

function finish(st, win, now) {
  if (st.over) return;
  st.over = true;
  st.win = win;
  st.phase = 'over';
  st.finishedAt = now;
  st.left = Math.max(0, st.endsAt - now);
  st.event = { seq: st.event.seq + 1, type: win ? 'win' : 'lose' };
}

function startRoom(st) {
  st.entry = freshEntry(st);
  st.roomHints = 0;
  st.hintTexts = [];
  st.lockUntil = 0;
}

const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

function check(st) {
  const r = room(st), e = st.entry;
  if (r.kind === 'digits' || r.kind === 'word') return e.txt === r.sol;
  if (r.kind === 'seq') return e.seq.length === r.sol.length && e.seq.every((x, i) => x === r.sol[i]);
  if (r.kind === 'dial') return e.pos.every((p, i) => p === r.sol[i]);
  return sameSet(e.sel, r.sol);
}
function filled(st) {
  const r = room(st), e = st.entry;
  if (r.kind === 'digits' || r.kind === 'word') return e.txt.length;
  if (r.kind === 'seq') return e.seq.length;
  if (r.kind === 'combine') return e.sel.length;
  return r.wheels.length;
}

const OK_ACTIONS = new Set(['digit', 'letter', 'seq', 'dial', 'tog', 'del', 'clear', 'submit', 'hint']);

/* ------------------------------------------------------------------ module ------------------------------------------------------------------ */
module.exports = {
  id: 'escape',
  min: 1,
  max: 8,
  modes: ['coop', 'solo'],
  needsTeams: 0,
  defaultConfig: { scenario: 'hasard', duration: 20, hints: 3 },
  SCENARIOS,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const scenario = cfg.scenario === 'hasard' || MULTI_IDS.includes(cfg.scenario) ? cfg.scenario : 'hasard';
    const d = Number(cfg.duration), h = Number(cfg.hints);
    const out = { scenario, duration: DURATIONS.includes(d) ? d : 20, hints: [0, 3, 5].includes(h) ? h : 3 };
    if (cfg._seen && typeof cfg._seen === 'object') out._seen = cfg._seen;
    return out;
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config || {}));
    const solo = players.length === 1 || (config && config.mode === 'solo');
    cfg.mode = solo ? 'solo' : 'coop';
    const seen = memo(config);
    let sid = 'solo';
    if (!solo) sid = cfg.scenario === 'hasard' ? fresh(MULTI_IDS, x => x, seen, rng, 'sc') : cfg.scenario;
    const sc = SCENARIOS[sid];
    const rooms = buildRooms(sc, rng, seen);
    const list = players.map(p => ({ id: p.id, name: p.name }));
    const dur = (solo ? Math.round(cfg.duration * 0.75) : cfg.duration) * 60000;
    const st = {
      cfg: { scenario: cfg.scenario, duration: cfg.duration, hints: cfg.hints, mode: cfg.mode },
      sid, sc, rooms, solo,
      players: list,
      byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      order: shuffle(list.map(p => p.id), rng),
      optOrder: null,
      idx: 0, phase: 'play',
      startedAt: now, dur, endsAt: now + dur,
      transUntil: 0, transStart: 0,
      hintsUsed: 0, errors: 0, penalty: 0, roomHints: 0, hintTexts: [], lockUntil: 0,
      solvedAt: [],
      event: { seq: 0, type: null },
      over: false, win: null, left: 0,
    };
    startRoom(st);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    if (!st.byId[pid]) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || !OK_ACTIONS.has(action.a)) return { error: 'Action inconnue.' };
    if (st.phase !== 'play') return { error: 'Patience : la salle suivante arrive…' };
    st.connected[pid] = true;
    const r = room(st), e = st.entry, a = action.a;

    if (a === 'hint') {
      if (st.cfg.hints <= 0) return { error: 'Les indices sont désactivés pour cette partie.' };
      if (st.hintsUsed >= st.cfg.hints) return { error: 'Plus aucun indice disponible.' };
      if (st.roomHints >= MAX_HINTS_PER_ROOM || st.roomHints >= r.hints.length) return { error: 'Tous les indices de cette salle sont déjà donnés.' };
      if (st.endsAt - now <= HINT_PENALTY + 10000) return { error: 'Pas assez de temps pour un indice (il coûte 1 minute).' };
      st.hintTexts.push(r.hints[st.roomHints]);
      st.roomHints += 1;
      st.hintsUsed += 1;
      st.endsAt -= HINT_PENALTY;
      st.penalty += HINT_PENALTY;
      st.event = { seq: st.event.seq + 1, type: 'hint' };
      return undefined;
    }
    if (now < st.lockUntil && a === 'submit') return { error: 'Attends un instant avant de réessayer.' };

    if (a === 'digit') {
      if (r.kind !== 'digits') return { error: 'Cette énigme ne se résout pas avec des chiffres.' };
      const d = String(action.d == null ? '' : action.d);
      if (!/^[0-9]$/.test(d)) return { error: 'Chiffre invalide.' };
      if (e.txt.length >= r.sol.length) return { error: 'Le code est complet : valide-le ou efface.' };
      e.txt += d;
      return undefined;
    }
    if (a === 'letter') {
      if (r.kind !== 'word') return { error: 'Cette énigme ne se résout pas avec des lettres.' };
      const l = String(action.l == null ? '' : action.l).toUpperCase();
      if (!/^[A-Z]$/.test(l)) return { error: 'Lettre invalide.' };
      if (e.txt.length >= r.sol.length) return { error: 'Le mot est complet : valide-le ou efface.' };
      e.txt += l;
      return undefined;
    }
    if (a === 'seq') {
      if (r.kind !== 'seq') return { error: 'Cette énigme ne se joue pas en séquence.' };
      const s = String(action.s == null ? '' : action.s);
      if (!r.opts.some(o => o[0] === s)) return { error: 'Élément inconnu.' };
      if (e.seq.includes(s)) return { error: 'Déjà placé : utilise « Retirer » pour corriger.' };
      if (e.seq.length >= r.sol.length) return { error: 'La séquence est complète : valide-la.' };
      e.seq.push(s);
      return undefined;
    }
    if (a === 'dial') {
      if (r.kind !== 'dial') return { error: "Il n'y a pas de molette ici." };
      const w = Number(action.w), dir = Number(action.dir);
      if (!Number.isInteger(w) || w < 0 || w >= r.wheels.length) return { error: 'Molette inconnue.' };
      if (dir !== 1 && dir !== -1) return { error: 'Sens invalide.' };
      const n = r.wheels[w].length;
      e.pos[w] = (e.pos[w] + dir + n) % n;
      return undefined;
    }
    if (a === 'tog') {
      if (r.kind !== 'combine') return { error: "Il n'y a pas d'objets à combiner ici." };
      const n = Number(action.n);
      if (!Number.isInteger(n) || n < 1 || n > r.slots) return { error: 'Objet inconnu.' };
      const k = e.sel.indexOf(n);
      if (k >= 0) e.sel.splice(k, 1);
      else if (e.sel.length >= r.sol.length) return { error: `Pas plus de ${r.sol.length} objets : retire-en un d'abord.` };
      else e.sel.push(n);
      return undefined;
    }
    if (a === 'del') {
      if (r.kind === 'digits' || r.kind === 'word') e.txt = e.txt.slice(0, -1);
      else if (r.kind === 'seq') e.seq.pop();
      else if (r.kind === 'combine') e.sel.pop();
      else return { error: 'Rien à effacer.' };
      return undefined;
    }
    if (a === 'clear') { st.entry = freshEntry(st); return undefined; }

    // submit
    if (r.kind !== 'dial' && filled(st) < needLen(r)) return { error: 'Il manque encore des éléments avant de valider.' };
    if (check(st)) {
      st.solvedAt.push(now);
      st.event = { seq: st.event.seq + 1, type: 'room' };
      if (st.idx >= st.rooms.length - 1) finish(st, true, now);
      else { st.phase = 'transition'; st.transStart = now; st.transUntil = now + TRANS_MS; }
    } else {
      st.errors += 1;
      st.endsAt -= WRONG_PENALTY;
      st.penalty += WRONG_PENALTY;
      st.lockUntil = now + LOCK_MS;
      st.event = { seq: st.event.seq + 1, type: 'bad' };
      st.entry = freshEntry(st);
      if (st.endsAt <= now) finish(st, false, now);
    }
    return undefined;
  },

  tick(st, now) {
    if (st.over) return false;
    if (st.phase === 'transition') {
      if (now < st.transUntil) return false;
      st.endsAt += Math.max(0, now - st.transStart); // chrono en pause pendant la transition
      st.idx += 1;
      st.phase = 'play';
      startRoom(st);
      return true;
    }
    if (now >= st.endsAt) { finish(st, false, now); return true; }
    return false;
  },

  presence(st, pid, connected) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const r = room(st);
    const solved = st.solvedAt.length;
    const v = {
      phase: st.phase,
      over: st.over,
      key: `${st.idx}-${st.phase}-${st.over ? 1 : 0}`,
      solo: st.solo,
      scen: { id: st.sc.id, name: st.sc.name, icon: st.sc.icon, tag: st.sc.tag, intro: st.sc.intro },
      total: st.rooms.length,
      idx: st.idx,
      solved,
      progress: st.rooms.map((x, i) => ({
        n: i + 1,
        state: i < solved ? 'done' : i === st.idx && !st.over ? 'cur' : 'todo',
        icon: i <= st.idx || i < solved ? x.icon : '❔',
        name: i < solved || i === st.idx ? x.name : null,
      })),
      room: { name: r.name, icon: r.icon, kind: r.kind, intro: r.intro, prompt: r.prompt, len: needLen(r) },
      endsAt: st.over || st.phase === 'transition' ? 0 : st.endsAt,
      leftMs: st.phase === 'transition' ? Math.max(0, st.endsAt - st.transStart) : 0,
      dur: st.dur,
      hintsUsed: st.hintsUsed,
      hintsMax: st.cfg.hints,
      errors: st.errors,
      event: { seq: st.event.seq, type: st.event.type },
      filled: st.phase === 'play' ? filled(st) : 0,
      players: st.players.map(p => ({ id: p.id, connected: st.connected[p.id] !== false })),
    };
    if (st.phase === 'transition') v.done = r.done;
    if (pid != null && st.byId[pid] && !st.over) {
      const e = st.entry;
      v.hintTexts = st.hintTexts.slice();
      v.hintLeft = Math.max(0, Math.min(st.cfg.hints - st.hintsUsed, MAX_HINTS_PER_ROOM - st.roomHints, r.hints.length - st.roomHints));
      v.items = (holdings(st)[pid] || []).map(it => (it.n ? { i: it.i, t: it.t, x: it.x, n: it.n } : { i: it.i, t: it.t, x: it.x }));
      if (st.phase === 'play') {
        v.entry = r.kind === 'dial' ? { pos: e.pos.slice() } : r.kind === 'combine' ? { sel: e.sel.slice() } : r.kind === 'seq' ? { seq: e.seq.slice() } : { txt: e.txt };
        if (r.kind === 'seq') v.opts = r.opts.map(o => ({ id: o[0], i: o[1], l: o[2] }));
        if (r.kind === 'dial') v.wheels = r.wheels.map(w => w.slice());
        if (r.kind === 'combine') v.slots = r.slots;
      }
    }
    if (st.over) {
      const used = st.finishedAt - st.startedAt;
      const ratio = st.left / st.dur;
      const stars = st.win ? (ratio >= 0.35 ? 3 : ratio >= 0.12 ? 2 : 1) : 0;
      v.result = {
        win: !!st.win,
        title: st.win ? (st.solo ? 'Casse réussi !' : 'Évadés !') : 'Le temps est écoulé…',
        subtitle: st.win
          ? `${st.sc.outro} (${mmss(st.dur - st.left)} sur ${Math.round(st.dur / 60000)} min)`
          : `${solved}/${st.rooms.length} salles franchies dans « ${st.sc.name} ». ${st.solo ? 'Tu es resté piégé…' : 'Vous êtes restés piégés…'}`,
        ranking: [],
        stats: [
          { label: 'Salles franchies', value: `${solved}/${st.rooms.length}` },
          { label: st.win ? 'Temps restant' : 'Temps écoulé', value: st.win ? mmss(st.left) : mmss(used) },
          { label: 'Indices utilisés', value: `${st.hintsUsed}/${st.cfg.hints}` },
          { label: 'Mauvaises tentatives', value: st.errors },
          { label: 'Note', value: st.win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆' },
        ],
      };
      v.stars = stars;
    }
    return v;
  },
};

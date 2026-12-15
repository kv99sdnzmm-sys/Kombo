'use strict';
/**
 * QUIZ ÉCLAIR — questions à choix multiples en français (7 catégories, 185 questions).
 * Multi : solo (chacun pour soi) ou équipes ; points selon la difficulté, la vitesse et les séries ; joker 50/50.
 * 1 joueur : parcours « survie » (3 vies, difficulté croissante, record dans config._seen.quizBest).
 * La bonne réponse (index) n'est jamais dans la vue tant que la question n'est pas révélée.
 * Actions : {a:'answer', c:0..3}  {a:'joker'}
 */
// [question, bonne réponse, mauvaise 1, mauvaise 2, mauvaise 3, difficulté 1-3]
const CATS = {
  culture: { name: 'Culture générale', icon: '🎓' },
  cine: { name: 'Cinéma & séries', icon: '🎬' },
  sport: { name: 'Sport', icon: '⚽' },
  sciences: { name: 'Sciences', icon: '🔬' },
  geo: { name: 'Géographie', icon: '🌍' },
  musique: { name: 'Musique', icon: '🎵' },
  famille: { name: 'Famille & quotidien', icon: '🏠' },
};
const BANK = {
  culture: [
    ['Qui a peint la Joconde ?', 'Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli', 1],
    ['En quelle année a eu lieu la prise de la Bastille ?', '1789', '1769', '1799', '1815', 1],
    ['Combien de jours compte une année bissextile ?', '366', '365', '364', '367', 1],
    ["Qui a créé le personnage d'Harry Potter ?", 'J. K. Rowling', 'Roald Dahl', 'J. R. R. Tolkien', 'C. S. Lewis', 1],
    ['Qui a écrit « Les Misérables » ?', 'Victor Hugo', 'Émile Zola', 'Honoré de Balzac', 'Alexandre Dumas', 1],
    ['Quel est le plus long fleuve de France ?', 'La Loire', 'La Seine', 'Le Rhône', 'La Garonne', 2],
    ['Quel roi de France était surnommé le Roi-Soleil ?', 'Louis XIV', 'Louis XVI', 'Henri IV', 'Charlemagne', 1],
    ['Quel peuple a construit les pyramides de Gizeh ?', 'Les Égyptiens', 'Les Mayas', 'Les Romains', 'Les Grecs', 1],
    ["En quelle année l'homme a-t-il marché sur la Lune pour la première fois ?", '1969', '1959', '1972', '1965', 1],
    ['Quelle langue parle-t-on principalement au Brésil ?', 'Le portugais', "L'espagnol", 'Le brésilien', "L'anglais", 1],
    ['Qui a sculpté « Le Penseur » ?', 'Auguste Rodin', 'Camille Claudel', 'Michel-Ange', 'Donatello', 2],
    ["Quel explorateur a atteint l'Amérique en 1492 ?", 'Christophe Colomb', 'Magellan', 'Vasco de Gama', 'Marco Polo', 1],
    ['Quel dieu grec est le roi des dieux ?', 'Zeus', 'Apollon', 'Poséidon', 'Hadès', 1],
    ['Sur quelle île Napoléon est-il mort en exil ?', 'Sainte-Hélène', "L'île d'Elbe", 'La Corse', 'Malte', 2],
    ['Qui a écrit « Le Petit Prince » ?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Albert Camus', 'Marcel Pagnol', 1],
    ['Quelle est la monnaie du Japon ?', 'Le yen', 'Le won', 'Le yuan', 'Le baht', 2],
    ['Quel mouvement artistique est associé à Claude Monet ?', "L'impressionnisme", 'Le cubisme', 'Le surréalisme', 'Le baroque', 2],
    ['Quelle guerre s’est terminée en 1918 ?', 'La Première Guerre mondiale', 'La guerre de Cent Ans', 'La Seconde Guerre mondiale', 'La guerre de Crimée', 1],
    ["Combien de couleurs compte l'arc-en-ciel traditionnel ?", '7', '5', '6', '8', 1],
    ['Qui a écrit « Roméo et Juliette » ?', 'William Shakespeare', 'Molière', 'Dante', 'Cervantes', 1],
    ['Quel château fut la résidence de Louis XIV ?', 'Versailles', 'Chambord', 'Fontainebleau', 'Chenonceau', 2],
    ['Quelle est la devise de la République française ?', 'Liberté, Égalité, Fraternité', 'Travail, Famille, Patrie', 'Honneur et Patrie', 'Union et Progrès', 1],
    ['Qui a formulé la théorie de la relativité ?', 'Albert Einstein', 'Isaac Newton', 'Niels Bohr', 'Galilée', 1],
    ['Qui était Cléopâtre ?', "Une reine d'Égypte", 'Une déesse grecque', 'Une impératrice romaine', 'Une reine de Perse', 2],
    ['Qui est l’auteur des « Trois Mousquetaires » ?', 'Alexandre Dumas', 'Victor Hugo', 'Stendhal', 'Jules Verne', 2],
    ['Qui a peint « La Nuit étoilée » ?', 'Vincent van Gogh', 'Claude Monet', 'Paul Cézanne', 'Pablo Picasso', 2],
    ['En quelle année la Seconde Guerre mondiale s’est-elle terminée ?', '1945', '1939', '1944', '1950', 1],
    ["Quel philosophe grec fut le maître d'Alexandre le Grand ?", 'Aristote', 'Platon', 'Socrate', 'Épicure', 3],
    ['Quelle bataille marque la défaite finale de Napoléon en 1815 ?', 'Waterloo', 'Austerlitz', 'Trafalgar', 'Verdun', 2],
    ['Quelle civilisation a bâti le Machu Picchu ?', 'Les Incas', 'Les Aztèques', 'Les Mayas', 'Les Olmèques', 2],
  ],
  cine: [
    ['Quel animal est Nemo dans « Le Monde de Nemo » ?', 'Un poisson-clown', 'Un requin', 'Une raie', 'Un poisson-lune', 1],
    ['Comment s’appelle le bonhomme de neige de « La Reine des neiges » ?', 'Olaf', 'Sven', 'Kristoff', 'Hans', 1],
    ['Quel acteur joue Jack dans « Titanic » ?', 'Leonardo DiCaprio', 'Brad Pitt', 'Johnny Depp', 'Tom Cruise', 1],
    ['Quel magicien dit « Vous ne passerez pas ! » dans « Le Seigneur des anneaux » ?', 'Gandalf', 'Dumbledore', 'Merlin', 'Rincevent', 1],
    ['Dans « Star Wars », qui est le père de Luke Skywalker ?', 'Dark Vador', 'Obi-Wan Kenobi', 'Yoda', 'Han Solo', 1],
    ['Quel studio a produit « Toy Story » ?', 'Pixar', 'DreamWorks', 'Illumination', 'Blue Sky', 2],
    ['Dans « Harry Potter », dans quelle maison est Harry ?', 'Gryffondor', 'Serdaigle', 'Poufsouffle', 'Serpentard', 1],
    ['Quelle série suit des rescapés d’un crash d’avion sur une île mystérieuse ?', 'Lost', 'Prison Break', 'Heroes', '24', 2],
    ['Comment s’appelle le lionceau héros du « Roi Lion » ?', 'Simba', 'Mufasa', 'Scar', 'Nala', 1],
    ['Qui a réalisé « Jurassic Park » ?', 'Steven Spielberg', 'James Cameron', 'George Lucas', 'Ridley Scott', 2],
    ['Comment s’appelle le père dans « Les Simpson » ?', 'Homer', 'Bart', 'Ned', 'Moe', 1],
    ['Quelle série met en scène Walter White, professeur de chimie ?', 'Breaking Bad', 'The Wire', 'Narcos', 'Mad Men', 2],
    ['Quel acteur incarne Jack Sparrow dans « Pirates des Caraïbes » ?', 'Johnny Depp', 'Orlando Bloom', 'Geoffrey Rush', 'Brad Pitt', 1],
    ['Quel film raconte l’amitié entre Philippe et Driss ?', 'Intouchables', 'Taxi', 'Les Visiteurs', 'Bienvenue chez les Ch’tis', 2],
    ['Comment s’appelle le café de la série « Friends » ?', 'Central Perk', 'Cheers', 'Monk’s', 'Café Nero', 2],
    ['Quelle princesse devient ogresse dans « Shrek » ?', 'Fiona', 'Cendrillon', 'Blanche-Neige', 'Raiponce', 1],
    ['Quel super-héros a pour identité Peter Parker ?', 'Spider-Man', 'Batman', 'Iron Man', 'Superman', 1],
    ['Qui a réalisé « Le Fabuleux Destin d’Amélie Poulain » ?', 'Jean-Pierre Jeunet', 'Luc Besson', 'Michel Gondry', 'François Ozon', 3],
    ['Dans « Game of Thrones », quelle maison a pour emblème le loup ?', 'Stark', 'Lannister', 'Targaryen', 'Baratheon', 2],
    ['Dans « Le Parrain », quel est le nom de la famille mafieuse ?', 'Corleone', 'Soprano', 'Gambino', 'Barzini', 2],
    ['Quel film du studio Ghibli met en scène un chat-bus ?', 'Mon voisin Totoro', 'Princesse Mononoké', 'Ponyo sur la falaise', 'Kiki la petite sorcière', 2],
    ['Quel film a remporté 11 Oscars en 1998 ?', 'Titanic', 'Avatar', 'Gladiator', 'Forrest Gump', 2],
    ['Dans « Stranger Things », quel est le prénom de la fille aux pouvoirs télékinétiques ?', 'Onze', 'Max', 'Nancy', 'Joyce', 2],
    ['Quel acteur joue dans « Forrest Gump » le rôle-titre ?', 'Tom Hanks', 'Tom Cruise', 'Robin Williams', 'Kevin Costner', 2],
    ['Dans « La Casa de Papel », quel surnom porte le chef de la bande ?', 'Le Professeur', 'Berlin', 'Tokyo', 'Nairobi', 2],
    ['Dans quel film entend-on « Hakuna Matata » ?', 'Le Roi Lion', 'Aladdin', 'Le Livre de la jungle', 'Tarzan', 1],
    ['Quel studio a créé Mickey Mouse ?', 'Disney', 'Warner Bros', 'Pixar', 'Universal', 1],
    ['Comment s’appelle la planète du film « Avatar » ?', 'Pandora', 'Naboo', 'Krypton', 'Arrakis', 3],
    ['Qui a réalisé « Inception » ?', 'Christopher Nolan', 'Denis Villeneuve', 'David Fincher', 'Quentin Tarantino', 3],
  ],
  sport: [
    ['Combien de joueurs une équipe de football aligne-t-elle sur le terrain ?', '11', '9', '10', '12', 1],
    ['Dans quel sport utilise-t-on un volant ?', 'Le badminton', 'Le squash', 'Le tennis', 'Le ping-pong', 1],
    ['Quel pays a gagné la Coupe du monde de football en 2018 ?', 'La France', 'La Croatie', 'Le Brésil', "L'Allemagne", 1],
    ['Combien vaut un panier lointain au basket ?', '3 points', '2 points', '4 points', '5 points', 1],
    ['Quel tournoi de tennis se joue sur terre battue à Paris ?', 'Roland-Garros', 'Wimbledon', 'US Open', "Open d'Australie", 1],
    ['Quelle distance fait un marathon ?', '42,195 km', '21,097 km', '40 km', '50 km', 2],
    ['Quel sport pratique-t-on avec un palet ?', 'Le hockey sur glace', 'Le golf', 'Le polo', 'Le baseball', 1],
    ["Combien d'anneaux compte le symbole olympique ?", '5', '4', '6', '7', 1],
    ["Quelle ville a accueilli les Jeux olympiques d'été de 2024 ?", 'Paris', 'Londres', 'Tokyo', 'Los Angeles', 1],
    ['Quel footballeur est surnommé « La Pulga » ?', 'Lionel Messi', 'Neymar', 'Cristiano Ronaldo', 'Kylian Mbappé', 2],
    ['Dans quel sport pratique-t-on le slalom géant ?', 'Le ski alpin', 'Le ski de fond', 'Le saut à ski', 'Le biathlon', 2],
    ['Combien de joueurs une équipe de volley-ball a-t-elle sur le terrain ?', '6', '5', '7', '8', 2],
    ['Quel sport pratique Teddy Riner ?', 'Le judo', 'Le karaté', 'La lutte', 'Le taekwondo', 2],
    ['Quelle course automobile célèbre dure 24 heures ?', 'Les 24 Heures du Mans', 'Le Grand Prix de Monaco', 'Le Paris-Dakar', "Les 500 miles d'Indianapolis", 2],
    ['Quel pays est le berceau du rugby moderne ?', "L'Angleterre", 'La France', "L'Australie", 'La Nouvelle-Zélande', 2],
    ["Quelle couleur de carton signifie l'expulsion au football ?", 'Rouge', 'Jaune', 'Bleu', 'Noir', 1],
    ['Quel nageur a remporté 23 médailles d’or olympiques ?', 'Michael Phelps', 'Ian Thorpe', 'Mark Spitz', 'Ryan Lochte', 3],
    ['Quelle est la couleur du maillot du leader du Tour de France ?', 'Jaune', 'Vert', 'Rouge', 'À pois', 1],
    ['Au bowling, comment appelle-t-on dix quilles abattues en un seul lancer ?', 'Un strike', 'Un spare', 'Un birdie', 'Un ace', 2],
    ['Quel pays a gagné le plus de Coupes du monde de football ?', 'Le Brésil', "L'Allemagne", "L'Italie", "L'Argentine", 2],
    ['Dans quel sport marque-t-on un « essai » ?', 'Le rugby', 'Le football', 'Le handball', 'Le hockey', 1],
    ['Sur quel terrain se joue le golf ?', 'Un green avec des trous', 'Un court en terre battue', 'Une piste en tartan', 'Un praticable', 1],
    ['Combien de minutes dure un match de football (hors prolongations) ?', '90', '80', '100', '120', 1],
    ["Quel est le surnom de l'équipe de France de football ?", 'Les Bleus', 'Les Lions', 'Les Aigles', 'Les Diables', 1],
    ['Quel pays a inventé le judo ?', 'Le Japon', 'La Chine', 'La Corée', 'La Thaïlande', 2],
  ],
  sciences: [
    ['Quelle planète est la plus proche du Soleil ?', 'Mercure', 'Vénus', 'Mars', 'La Terre', 1],
    ['Quel gaz respirons-nous pour vivre ?', "L'oxygène", "L'azote", 'Le dioxyde de carbone', "L'hélium", 1],
    ['Combien de planètes compte le système solaire ?', '8', '7', '9', '10', 1],
    ["Quelle est la formule chimique de l'eau ?", 'H2O', 'CO2', 'O2', 'NaCl', 1],
    ['Quel organe pompe le sang ?', 'Le cœur', 'Le foie', 'Les poumons', 'Le cerveau', 1],
    ['Quelle planète est surnommée la planète rouge ?', 'Mars', 'Jupiter', 'Vénus', 'Saturne', 1],
    ["À quelle température l'eau bout-elle au niveau de la mer ?", '100 °C', '90 °C', '110 °C', '120 °C', 1],
    ["Quel savant est célèbre pour avoir compris la gravité avec une pomme ?", 'Isaac Newton', 'Galilée', 'Albert Einstein', 'Archimède', 1],
    ['Quel est le plus grand animal du monde ?', 'La baleine bleue', "L'éléphant d'Afrique", 'Le requin-baleine', 'La girafe', 1],
    ['De quoi le Soleil est-il principalement composé ?', "D'hydrogène et d'hélium", 'De roche en fusion', 'De feu pur', "D'oxygène et d'azote", 2],
    ['Quel métal est liquide à température ambiante ?', 'Le mercure', 'Le plomb', "L'étain", "L'aluminium", 2],
    ['Comment s’appelle le processus par lequel les plantes fabriquent leur énergie avec la lumière ?', 'La photosynthèse', 'La respiration', 'La digestion', 'La fermentation', 2],
    ['Quelle est, environ, la vitesse de la lumière ?', '300 000 km/s', '30 000 km/s', '3 000 km/s', '3 millions de km/s', 3],
    ['Quel est le plus grand organe du corps humain ?', 'La peau', 'Le foie', "L'intestin", 'Le cœur', 2],
    ['Combien de dents compte un adulte (dents de sagesse comprises) ?', '32', '28', '30', '36', 2],
    ['Quelle scientifique, deux fois prix Nobel, a découvert le radium avec son mari Pierre ?', 'Marie Curie', 'Rosalind Franklin', 'Ada Lovelace', 'Dian Fossey', 2],
    ["Quel élément chimique a pour symbole Au ?", "L'or", "L'argent", "L'aluminium", 'Le cuivre', 2],
    ['Comment s’appelle le satellite naturel de la Terre ?', 'La Lune', 'Phobos', 'Titan', 'Europe', 1],
    ["Combien de cœurs a une pieuvre ?", '3', '1', '2', '8', 3],
    ['Quelle planète est célèbre pour ses anneaux spectaculaires ?', 'Saturne', 'Jupiter', 'Mars', 'Vénus', 1],
    ['Lequel de ces animaux est un mammifère ?', 'Le dauphin', 'Le requin', 'Le thon', 'La raie', 1],
    ['Comment s’appelle la science qui étudie les étoiles ?', "L'astronomie", 'La géologie', 'La météorologie', 'La botanique', 1],
    ['Quel est le plus long os du corps humain ?', 'Le fémur', 'Le tibia', "L'humérus", 'Le radius', 2],
    ['Quel est le pH de l’eau pure ?', '7', '0', '5', '14', 3],
    ["Comment appelle-t-on le passage de l'état liquide à l'état gazeux ?", "L'évaporation", 'La fusion', 'La condensation', 'La solidification', 2],
  ],
  geo: [
    ["Quelle est la capitale de l'Australie ?", 'Canberra', 'Sydney', 'Melbourne', 'Perth', 2],
    ["Quel est le plus long fleuve d'Afrique ?", 'Le Nil', 'Le Congo', 'Le Niger', 'Le Zambèze', 1],
    ['Quelle est la capitale du Canada ?', 'Ottawa', 'Toronto', 'Montréal', 'Vancouver', 2],
    ['Quel est le plus grand océan du monde ?', "L'océan Pacifique", "L'océan Atlantique", "L'océan Indien", "L'océan Arctique", 1],
    ['Dans quel pays se trouve le Colisée ?', "L'Italie", 'La Grèce', "L'Espagne", 'La Turquie', 1],
    ["Quelle est la capitale de l'Espagne ?", 'Madrid', 'Barcelone', 'Séville', 'Valence', 1],
    ['Quel est le plus haut sommet du monde ?', "L'Everest", 'Le K2', 'Le Mont Blanc', 'Le Kilimandjaro', 1],
    ['Quel est le plus petit pays du monde ?', 'Le Vatican', 'Monaco', 'Malte', 'Saint-Marin', 2],
    ["Quel détroit sépare l'Europe de l'Afrique à l'entrée de la Méditerranée ?", 'Le détroit de Gibraltar', 'Le Bosphore', 'Le détroit de Messine', 'Le canal de Suez', 3],
    ['Quel pays a pour capitale Tokyo ?', 'Le Japon', 'La Corée du Sud', 'La Chine', 'La Thaïlande', 1],
    ['Quelle est la capitale du Brésil ?', 'Brasilia', 'Rio de Janeiro', 'São Paulo', 'Salvador', 2],
    ['Quel est le plus grand pays du monde par sa superficie ?', 'La Russie', 'Le Canada', 'La Chine', 'Les États-Unis', 1],
    ['Quel est le plus grand désert chaud du monde ?', 'Le Sahara', 'Le Gobi', 'Le Kalahari', "L'Atacama", 2],
    ['Quel fleuve traverse Paris ?', 'La Seine', 'La Loire', 'Le Rhône', 'La Marne', 1],
    ['Quel continent est surnommé le « continent blanc » ?', "L'Antarctique", "L'Arctique", "L'Europe", "L'Asie", 2],
    ['Quelle est la plus grande île du monde (hors continents) ?', 'Le Groenland', 'Madagascar', 'Bornéo', "L'Islande", 3],
    ["Quelle est la capitale de l'Allemagne ?", 'Berlin', 'Munich', 'Hambourg', 'Francfort', 1],
    ['Quel pays a la forme d’une botte ?', "L'Italie", 'Le Portugal', 'La Grèce', 'Le Chili', 1],
    ['Quel volcan italien a enseveli Pompéi ?', 'Le Vésuve', "L'Etna", 'Le Stromboli', 'Le Krakatoa', 2],
    ['Quelle est la capitale de la Suisse ?', 'Berne', 'Zurich', 'Genève', 'Bâle', 2],
    ['Quelle chaîne de montagnes sépare la France et l’Espagne ?', 'Les Pyrénées', 'Les Alpes', 'Le Jura', 'Les Vosges', 1],
    ['Quel pays a pour emblème la feuille d’érable ?', 'Le Canada', 'Les États-Unis', 'La Suède', "L'Irlande", 1],
    ['Quelle est la capitale du Maroc ?', 'Rabat', 'Casablanca', 'Marrakech', 'Fès', 2],
    ['Où se trouve la Grande Barrière de corail ?', 'En Australie', 'Au Mexique', 'Aux Philippines', 'Au Brésil', 2],
    ["Quel pays d'Afrique est le plus peuplé ?", 'Le Nigeria', "L'Égypte", "L'Éthiopie", "L'Afrique du Sud", 3],
    ['Quelle ville est surnommée « la Grosse Pomme » ?', 'New York', 'Los Angeles', 'Chicago', 'Boston', 1],
  ],
  musique: [
    ['Combien de cordes a une guitare classique ?', '6', '4', '5', '7', 1],
    ['Quel groupe a chanté « Bohemian Rhapsody » ?', 'Queen', 'Les Beatles', 'Led Zeppelin', 'ABBA', 1],
    ['Quel compositeur, devenu sourd, a écrit la Neuvième Symphonie ?', 'Beethoven', 'Mozart', 'Bach', 'Chopin', 2],
    ['Quel instrument a des touches noires et blanches ?', 'Le piano', 'Le violon', 'La flûte', 'La trompette', 1],
    ['Qui chante « Alors on danse » ?', 'Stromae', 'Soprano', 'Maître Gims', 'Orelsan', 1],
    ['Quel chanteur est surnommé « le King » ?', 'Elvis Presley', 'Michael Jackson', 'Johnny Hallyday', 'Frank Sinatra', 1],
    ['Quelle chanteuse a sorti le tube « Hello » en 2015 ?', 'Adele', 'Beyoncé', 'Rihanna', 'Dua Lipa', 2],
    ['Combien de musiciens compte un quatuor ?', '4', '3', '5', '6', 1],
    ['Quel duo français a sorti « Around the World » ?', 'Daft Punk', 'Justice', 'Air', 'Phoenix', 2],
    ['De quel instrument jouait Yehudi Menuhin ?', 'Le violon', 'Le violoncelle', 'La harpe', 'Le piano', 2],
    ['Quel est le tube de Pharrell Williams sorti en 2013 ?', 'Happy', 'Uptown Funk', 'Get Lucky', 'Blurred Lines', 1],
    ['Quel compositeur a écrit « Les Quatre Saisons » ?', 'Vivaldi', 'Bach', 'Haendel', 'Verdi', 2],
    ['Quel chanteur français est célèbre pour « Que je t’aime » ?', 'Johnny Hallyday', 'Claude François', 'Michel Sardou', 'Eddy Mitchell', 2],
    ['Quelle note vient juste après « mi » ?', 'Fa', 'Ré', 'Sol', 'La', 1],
    ['Quel groupe a chanté « Hey Jude » ?', 'Les Beatles', 'Les Rolling Stones', 'Pink Floyd', 'The Who', 1],
    ['Quel chanteur a popularisé le moonwalk ?', 'Michael Jackson', 'Prince', 'James Brown', 'Usher', 1],
    ['Quelle chanteuse québécoise a chanté « My Heart Will Go On » ?', 'Céline Dion', 'Diane Tell', 'Shania Twain', 'Avril Lavigne', 1],
    ['De quel pays vient le groupe ABBA ?', 'La Suède', 'La Norvège', 'Le Danemark', 'La Finlande', 2],
    ['Quel instrument à vent est typique de l’Écosse ?', 'La cornemuse', 'Le saxophone', 'Le hautbois', "L'accordéon", 1],
    ['Qui a composé « La Flûte enchantée » ?', 'Mozart', 'Wagner', 'Bach', 'Haydn', 2],
    ['Quel instrument joue-t-on avec un archet ?', 'Le violon', 'La guitare', 'Le piano', 'La batterie', 1],
    ['Quelle est la voix masculine la plus grave ?', 'La basse', 'Le ténor', 'Le baryton', 'Le contre-ténor', 3],
    ['Dans « Frère Jacques », que demande-t-on à Jacques de faire ?', 'Sonner les matines', 'Dormir', 'Chanter', 'Manger', 1],
    ['Quelle chanteuse a sorti « Chandelier » en 2014 ?', 'Sia', 'Rihanna', 'Lady Gaga', 'Katy Perry', 3],
    ['Quel groupe de rock a pour chanteur Mick Jagger ?', 'The Rolling Stones', 'Queen', 'The Who', 'Oasis', 2],
  ],
  famille: [
    ['Quel ingrédient fait lever le pain ?', 'La levure', 'Le sucre', 'Le sel', 'Le beurre', 1],
    ['Quelle est la température normale du corps humain ?', '37 °C', '35 °C', '39 °C', '42 °C', 1],
    ["Combien d'œufs y a-t-il dans une douzaine ?", '12', '10', '6', '24', 1],
    ['Quel est le fruit du chêne ?', 'Le gland', 'La noix', 'La châtaigne', 'La faîne', 2],
    ['Quel animal fait « miaou » ?', 'Le chat', 'Le chien', 'Le lapin', 'Le hibou', 1],
    ["Que fait-on avant de traverser la route ?", 'On regarde des deux côtés', 'On court', 'On ferme les yeux', 'On siffle', 1],
    ['Quelle couleur du feu tricolore signifie « stop » ?', 'Rouge', 'Orange', 'Vert', 'Bleu', 1],
    ['Quel appareil sert à laver la vaisselle ?', 'Le lave-vaisselle', 'Le sèche-linge', 'Le four', 'Le mixeur', 1],
    ['Dans quel pays est née la pizza ?', "L'Italie", 'La Grèce', 'La France', "L'Espagne", 1],
    ["Quel est l'ingrédient principal du guacamole ?", "L'avocat", 'La tomate', 'Le concombre', 'Le poivron', 1],
    ["Que fabrique l'abeille ?", 'Du miel', 'Du lait', 'Du sucre', 'De la confiture', 1],
    ['Quel jour fête-t-on Noël ?', 'Le 25 décembre', 'Le 1er janvier', 'Le 6 janvier', 'Le 31 décembre', 1],
    ['Quel fromage met-on sur une pizza Margherita ?', 'La mozzarella', 'Le camembert', 'Le roquefort', 'Le comté', 1],
    ["Combien de pattes a une araignée ?", '8', '6', '10', '12', 1],
    ['Que met-on dans un croque-monsieur ?', 'Du jambon et du fromage', 'Du thon et de la mayonnaise', 'Du chocolat et des bananes', 'Du saumon et des œufs', 1],
    ['Quelle boisson est préparée avec des grains moulus et de l’eau chaude ?', 'Le café', 'Le thé', "Le jus d'orange", 'La tisane', 1],
    ['Que fait-on le 1er avril ?', "Des poissons d'avril", 'Une chasse aux œufs', 'Une galette', "Un feu d'artifice", 1],
    ['Combien de mois de l’année comptent 31 jours ?', '7', '5', '6', '8', 3],
    ['Quel légume fait pleurer quand on le coupe ?', "L'oignon", 'La carotte', 'La courgette', 'Le radis', 1],
    ["Quel gâteau mange-t-on pour l'Épiphanie ?", 'La galette des rois', 'La bûche', "Le gâteau d'anniversaire", 'Les crêpes', 1],
    ['À quelle fête mange-t-on traditionnellement des crêpes en France ?', 'La Chandeleur', 'Pâques', 'La Toussaint', 'Le 14 juillet', 2],
    ['Quel numéro compose-t-on en France pour appeler les pompiers ?', '18', '15', '17', '19', 2],
    ['Quel dessert italien est fait de café, de mascarpone et de biscuits ?', 'Le tiramisu', 'La panna cotta', 'Les cannoli', 'La tarte tatin', 2],
    ['De quel pays vient le sushi ?', 'Le Japon', 'La Chine', 'La Thaïlande', 'La Corée', 1],
    ["À quoi sert un minuteur de cuisine ?", 'À mesurer le temps de cuisson', 'À peser les ingrédients', 'À mesurer la température', "À couper les légumes", 1],
  ],
};

/* ------------------------------------------------------------------ moteur ------------------------------------------------------------------ */
const CAT_IDS = Object.keys(CATS);
const DIFFS = ['facile', 'moyen', 'difficile', 'mixte'];
const ROUNDS = [10, 15, 20, 30];
const QTIME = 15000;
const REVEAL_MS = 4500;
const JOKER_FACTOR = 0.6;
const SURVIVAL_LIVES = 3;
const BASE_PTS = [0, 100, 150, 200];

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ALL = [];
for (const c of CAT_IDS) BANK[c].forEach((q, i) => ALL.push({ id: c + i, cat: c, q: q[0], good: q[1], bad: q.slice(2, 5), diff: q[5] }));

function parseCats(v) {
  let arr = [];
  if (Array.isArray(v)) arr = v;
  else if (typeof v === 'string') arr = v.split(',');
  arr = arr.map(x => String(x).trim()).filter(x => CAT_IDS.includes(x));
  arr = Array.from(new Set(arr));
  return arr.length ? arr : CAT_IDS.slice();
}

function qTime(st) { return st.survival ? Math.max(8000, QTIME - 1000 * Math.floor(st.n / 4)) : QTIME; }

function targetDiff(st) {
  if (st.survival) return st.n < 4 ? 1 : st.n < 9 ? 2 : 3;
  const d = st.cfg.difficulty;
  if (d === 'facile') return 1;
  if (d === 'moyen') return 2;
  if (d === 'difficile') return 3;
  const r = st.n / Math.max(1, st.cfg.rounds);
  return r < 0.4 ? 1 : r < 0.8 ? 2 : 3;
}

/** Choisit la prochaine question : difficulté visée, catégories équilibrées, jamais deux fois la même. */
function drawQuestion(st) {
  const target = targetDiff(st);
  let best = null, bestScore = Infinity;
  st.pool.forEach((e, rank) => {
    if (st.used.has(e.id)) return;
    const score = (st.old.has(e.id) ? 5000 : 0) + Math.abs(e.diff - target) * 1000 + (st.catCount[e.cat] || 0) * 100 + rank * 0.01;
    if (score < bestScore) { bestScore = score; best = e; }
  });
  return best;
}

function startQuestion(st, now) {
  const e = drawQuestion(st);
  if (!e) return false;
  st.used.add(e.id);
  st.catCount[e.cat] = (st.catCount[e.cat] || 0) + 1;
  if (st.seenArr) { st.seenArr.push(e.id); if (st.seenArr.length > 400) st.seenArr.splice(0, st.seenArr.length - 400); }
  const choices = shuffle([e.good].concat(e.bad), st._rng);
  const dur = qTime(st);
  st.q = { id: e.id, cat: e.cat, diff: e.diff, text: e.q, choices, correct: choices.indexOf(e.good), startedAt: now, endsAt: now + dur, dur, answers: {}, hidden: {} };
  st.phase = 'question';
  st.revealUntil = 0;
  return true;
}

const connectedIds = st => st.players.filter(p => st.connected[p.id] !== false).map(p => p.id);

function resolveQuestion(st, now) {
  const q = st.q;
  q.results = {};
  let anyCorrect = false, lostLife = false;
  for (const p of st.players) {
    const a = q.answers[p.id];
    const ok = !!a && a.c === q.correct;
    let pts = 0;
    st.stats[p.id].asked += 1;
    if (ok) {
      const remain = Math.max(0, q.endsAt - a.t);
      const speed = Math.round(100 * remain / q.dur);
      const mult = 1 + Math.min(0.5, 0.1 * st.streak[p.id]);
      pts = Math.round((BASE_PTS[q.diff] + speed) * mult * (a.joker ? JOKER_FACTOR : 1));
      st.streak[p.id] += 1;
      st.stats[p.id].good += 1;
      st.stats[p.id].best = Math.max(st.stats[p.id].best, st.streak[p.id]);
      st.scores[p.id] += pts;
      anyCorrect = true;
    } else {
      st.streak[p.id] = 0;
    }
    q.results[p.id] = { c: a ? a.c : null, ok, pts };
  }
  if (st.survival) {
    const r = q.results[st.players[0].id];
    if (!r.ok) { st.lives -= 1; lostLife = true; }
  }
  q.anyCorrect = anyCorrect;
  q.lostLife = lostLife;
  st.phase = 'reveal';
  st.revealUntil = now + (st.survival ? 3500 : REVEAL_MS);
  st.event = { seq: st.event.seq + 1, type: st.survival ? (lostLife ? 'wrong' : 'right') : 'reveal' };
}

function ranking(st) {
  const arr = st.players.map((p, idx) => ({ id: p.id, score: st.scores[p.id], team: p.team, idx }));
  arr.sort((a, b) => b.score - a.score || a.idx - b.idx);
  let rank = 0;
  return arr.map((e, i) => { if (i === 0 || e.score !== arr[i - 1].score) rank = i + 1; return { id: e.id, score: e.score, rank, team: e.team }; });
}
function teamScores(st) {
  const t = [0, 0];
  for (const p of st.players) if (p.team === 0 || p.team === 1) t[p.team] += st.scores[p.id];
  return t;
}

function finish(st, now, win) {
  st.over = true;
  st.phase = 'over';
  st.win = win;
  st.finishedAt = now;
  if (st.survival && st.cfg._seen && typeof st.cfg._seen === 'object') {
    const s = st.cfg._seen;
    st.prevBest = Number(s.quizBest) || 0;
    if (st.scores[st.players[0].id] > st.prevBest) s.quizBest = st.scores[st.players[0].id];
  }
}

function afterReveal(st, now) {
  if (st.survival) {
    if (st.lives <= 0) return finish(st, now, false);
    st.n += 1;
    if (!startQuestion(st, now)) return finish(st, now, true); // toutes les questions épuisées : parcours complet
    return undefined;
  }
  st.n += 1;
  if (st.n >= st.cfg.rounds) return finish(st, now, null);
  if (!startQuestion(st, now)) return finish(st, now, null);
  return undefined;
}

function checkAllAnswered(st, now) {
  if (st.phase !== 'question') return;
  const ids = connectedIds(st);
  if (ids.length && ids.every(id => st.q.answers[id])) resolveQuestion(st, now);
}

module.exports = {
  id: 'quiz',
  min: 1,
  max: 12,
  modes: ['solo', 'teams'],
  needsTeams: 0,
  defaultConfig: { cats: CAT_IDS.slice(), difficulty: 'mixte', rounds: 15 },
  BANK, CATS,

  sanitizeConfig(cfg) {
    cfg = cfg || {};
    const r = Number(cfg.rounds);
    const out = {
      cats: parseCats(cfg.cats !== undefined ? cfg.cats : cfg.cat),
      difficulty: DIFFS.includes(cfg.difficulty) ? cfg.difficulty : 'mixte',
      rounds: ROUNDS.includes(r) ? r : 15,
    };
    if (cfg._seen && typeof cfg._seen === 'object') out._seen = cfg._seen;
    return out;
  },

  create(players, config, now, rng) {
    rng = rng || Math.random;
    const cfg = Object.assign({}, this.defaultConfig, this.sanitizeConfig(config || {}));
    const survival = players.length === 1;
    const teamsMode = !survival && !!(config && config.mode === 'teams');
    const list = players.map((p, i) => ({ id: p.id, name: p.name, team: teamsMode ? (p.team === 0 || p.team === 1 ? p.team : i % 2) : null }));
    const seenArr = cfg._seen && typeof cfg._seen === 'object' ? (Array.isArray(cfg._seen.quiz) ? cfg._seen.quiz : (cfg._seen.quiz = [])) : null;
    // réserve : catégories choisies ; on complète avec les autres si elle est trop petite
    let pool = ALL.filter(e => cfg.cats.includes(e.cat));
    const need = survival ? 20 : cfg.rounds;
    if (pool.length < need) pool = pool.concat(shuffle(ALL.filter(e => !cfg.cats.includes(e.cat)), rng).slice(0, need - pool.length));
    pool = shuffle(pool, rng);
    if (seenArr) { // les questions déjà vues passent en fin de file
      const fresh = pool.filter(e => !seenArr.includes(e.id)), old = pool.filter(e => seenArr.includes(e.id));
      pool = fresh.concat(old);
      if (!fresh.length) seenArr.length = 0; // tout a été vu : on repart de zéro
    }
    const st = {
      cfg: { cats: cfg.cats, difficulty: cfg.difficulty, rounds: cfg.rounds, mode: survival ? 'solo' : (teamsMode ? 'teams' : 'solo'), _seen: cfg._seen },
      survival, teamsMode,
      players: list,
      byId: Object.fromEntries(list.map(p => [p.id, p])),
      connected: Object.fromEntries(list.map(p => [p.id, true])),
      scores: Object.fromEntries(list.map(p => [p.id, 0])),
      streak: Object.fromEntries(list.map(p => [p.id, 0])),
      jokers: Object.fromEntries(list.map(p => [p.id, survival ? 2 : 1])),
      stats: Object.fromEntries(list.map(p => [p.id, { asked: 0, good: 0, best: 0 }])),
      pool, old: new Set(seenArr ? seenArr : []), used: new Set(), catCount: {}, seenArr,
      n: 0, lives: SURVIVAL_LIVES,
      q: null, phase: 'question', revealUntil: 0,
      event: { seq: 0, type: null },
      over: false, win: null, prevBest: 0, startedAt: now,
      _rng: rng,
    };
    startQuestion(st, now);
    return st;
  },

  act(st, pid, action, now) {
    if (st.over) return { error: 'La partie est terminée.' };
    const p = st.byId[pid];
    if (!p) return { error: 'Tu ne fais pas partie de cette partie.' };
    if (!action || (action.a !== 'answer' && action.a !== 'joker')) return { error: 'Action inconnue.' };
    if (st.phase !== 'question') return { error: 'La question est terminée.' };
    if (now >= st.q.endsAt) return { error: 'Temps écoulé !' };
    const q = st.q;
    st.connected[pid] = true;
    if (q.answers[pid]) return { error: 'Tu as déjà répondu.' };
    if (action.a === 'joker') {
      if (st.jokers[pid] <= 0) return { error: 'Plus de joker 50/50.' };
      if (q.hidden[pid]) return { error: 'Joker déjà utilisé sur cette question.' };
      const wrong = [0, 1, 2, 3].filter(i => i !== q.correct);
      q.hidden[pid] = shuffle(wrong, st._rng).slice(0, 2).sort();
      st.jokers[pid] -= 1;
      return undefined;
    }
    const c = Number(action.c);
    if (!Number.isInteger(c) || c < 0 || c > 3) return { error: 'Réponse invalide.' };
    if (q.hidden[pid] && q.hidden[pid].includes(c)) return { error: 'Cette réponse est éliminée.' };
    q.answers[pid] = { c, t: now, joker: !!q.hidden[pid] };
    checkAllAnswered(st, now);
    return undefined;
  },

  tick(st, now) {
    if (st.over) return false;
    if (st.phase === 'question') {
      if (now < st.q.endsAt) return false;
      resolveQuestion(st, now);
      return true;
    }
    if (st.phase === 'reveal') {
      if (now < st.revealUntil) return false;
      afterReveal(st, now);
      return true;
    }
    return false;
  },

  presence(st, pid, connected, now) {
    if (!st.byId[pid]) return;
    st.connected[pid] = !!connected;
    checkAllAnswered(st, now);
  },

  isOver(st) { return !!st.over; },

  view(st, pid, now) {
    const q = st.q;
    const cat = CATS[q.cat];
    const v = {
      phase: st.phase,
      over: st.over,
      key: `${st.n}-${st.phase === 'over' ? 'over' : 'q'}`,
      survival: st.survival,
      teamsMode: st.teamsMode,
      n: st.n + 1,
      total: st.survival ? null : st.cfg.rounds,
      lives: st.survival ? st.lives : null,
      maxLives: st.survival ? SURVIVAL_LIVES : null,
      cat: { id: q.cat, name: cat.name, icon: cat.icon },
      diff: q.diff,
      text: q.text,
      choices: q.choices.slice(),
      endsAt: st.phase === 'question' ? q.endsAt : 0,
      dur: q.dur,
      answered: { count: connectedIds(st).filter(id => q.answers[id]).length, total: connectedIds(st).length },
      who: st.players.map(p => ({ id: p.id, done: !!q.answers[p.id], connected: st.connected[p.id] !== false })),
      board: ranking(st),
      event: { seq: st.event.seq, type: st.event.type },
    };
    if (st.teamsMode) v.teams = teamScores(st).map((score, team) => ({ team, score }));
    if (st.survival) v.streak = st.streak[st.players[0].id];
    if (st.survival) v.best = Math.max(st.prevBest, Number(st.cfg._seen && st.cfg._seen.quizBest) || 0);
    if (st.phase === 'reveal' || st.over) {
      v.correct = q.correct;
      v.results = q.results;
      const counts = [0, 0, 0, 0];
      for (const id in q.results) if (q.results[id].c != null) counts[q.results[id].c] += 1;
      v.counts = counts;
      v.revealUntil = st.revealUntil;
    }
    if (pid != null && st.byId[pid]) {
      const a = q.answers[pid];
      v.me = {
        mine: a ? a.c : null,
        hidden: q.hidden[pid] || [],
        jokers: st.jokers[pid],
        streak: st.streak[pid],
        score: st.scores[pid],
        team: st.byId[pid].team,
      };
    }
    if (st.over) {
      const rk = ranking(st);
      const tot = st.players.reduce((s, p) => s + st.stats[p.id].asked, 0) || 1;
      const good = st.players.reduce((s, p) => s + st.stats[p.id].good, 0);
      const bestStreak = Math.max(0, ...st.players.map(p => st.stats[p.id].best));
      if (st.survival) {
        const me = st.players[0].id, sc = st.scores[me];
        const rec = sc > st.prevBest;
        v.result = {
          win: st.win === true ? true : false,
          title: st.win ? 'Parcours complet !' : 'Fin du parcours',
          subtitle: rec && st.prevBest > 0 ? `Nouveau record : ${sc} points !` : `${st.stats[me].good} bonne${st.stats[me].good > 1 ? 's' : ''} réponse${st.stats[me].good > 1 ? 's' : ''} d'affilée ou presque : ${sc} points.`,
          ranking: rk,
          stats: [
            { label: 'Score', value: sc },
            { label: 'Bonnes réponses', value: `${st.stats[me].good}/${st.stats[me].asked}` },
            { label: 'Meilleure série', value: st.stats[me].best },
            { label: 'Record à battre', value: st.prevBest || '—' },
          ],
        };
      } else {
        const ts = st.teamsMode ? teamScores(st) : null;
        let title = 'Fin du quiz', sub;
        if (st.teamsMode) {
          title = ts[0] === ts[1] ? 'Égalité parfaite !' : `L'équipe ${ts[0] > ts[1] ? 1 : 2} l'emporte !`;
          sub = `${ts[0]} points contre ${ts[1]}.`;
        } else {
          const top = rk[0];
          sub = `Victoire avec ${top.score} points.`;
        }
        v.result = {
          win: null, title, subtitle: sub, ranking: rk,
          stats: [
            { label: 'Questions', value: st.n },
            { label: 'Bonnes réponses', value: `${Math.round(100 * good / tot)} %` },
            { label: 'Meilleure série', value: bestStreak },
          ],
        };
        if (ts) v.result.teams = [{ team: 0, score: ts[0] }, { team: 1, score: ts[1] }];
      }
    }
    return v;
  },
};

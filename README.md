# mh-proxy 🛡️

Reverse proxy devant le jeu **MountyHall** (`games.mountyhall.com`), pour y jouer depuis n'importe quel appareil
avec une **surcouche perso** (CSS/JS) sans rien installer sur le poste.

- **URL** : https://mh2.nas.percolouco.com (mêmes chemins que MH, ex. `/mountyhall/MH_Play/PlayStart2.php`)
- **Stack** : nginx (conteneur `mh-proxy`) derrière Traefik, certificat Let's Encrypt

## Fonctionnement

- Relaie toutes les requêtes vers `https://games.mountyhall.com` (en-tête `Host` d'origine).
- Réécrit les redirections (`Location`), les cookies (domaine) et les liens absolus vers MH.
- **Mobile** : MH redirige les smartphones vers `smartphone.mountyhall.com` d'après le User-Agent. Le proxy présente un User-Agent « bureau » à MH quand le client est mobile/tablette (`map $http_user_agent` dans `nginx.conf`) : le jeu complet (avec la surcouche) s'affiche donc aussi sur téléphone.
- Désactive la compression amont pour pouvoir modifier le HTML, et injecte avant `</head>` de chaque page :
  `/_mhx/custom.css` et `/_mhx/custom.js` (fichiers du dossier `custom/`, servis sans cache).
- `custom.js` est protégé par `window.__mhx` contre une double exécution.
- `custom.js` ajoute un bouton **IT** dans le menu de gauche (sous « Ma vue ») qui ouvre `https://mh.percolouco.com/tactique/tactique.php` dans le cadre de contenu ; images `custom/img/interfaceit.jpg` (normal) et `interfaceit2.jpg` (survol), style dans `custom.css`.
- `custom.js` intègre aussi les fonctions des userscripts **MHD** (Firefox/Chrome), sans rien installer : un seul code pour tous les navigateurs (pas de `GM_*`). Depuis la 2.0.0, ces appels passent par le **relais** du proxy `/_mhx/api/...` (voir « Sécurité »), plus en direct vers `mh.percolouco.com`. Lecture de la page affichée uniquement, jamais d'action dans le jeu :
  - pages **Gestion des Étapes / Récompenses / Équipe** d'une mission : envoi automatique à `mission/includes/update/update_mission.php` (pastille verte/rouge en haut à droite) ;
  - **TurnStart.php** : envoi de la ligne troll à `tactique/includes/sp_mh/parser_handler.php` ;
  - **TurnStart.php** : encart rouge quand un familier a 10 PV ou moins (lecture de la page Suivants, option `turnstart_familiers`) ;
  - **profil d'un monstre** (`MonsterView.php`) : encart « Analyse Tactique » (DLA estimée, prochain tour/cumul).
- Les pages `frameset` n'ont pas de `</head>` : seule leur contenu (cadres) est injecté, c'est voulu.

## Sécurité (2.0.0)

- **Porte de connexion** (`mh_gate.js`, côté serveur) : seuls les trolls du groupe peuvent se connecter via le proxy.
  Le formulaire est lu strictement (un seul champ `as_Login`, nom non encodé, format formulaire classique) et toute URL
  `fichier.php/suite` est refusée (403). Le mot de passe n'est jamais lu ni journalisé. Les boutons qui « s'enfuient »
  de `custom.js` ne sont qu'un easter egg côté navigateur.
- **Badge** : quand MH accepte la connexion (302 vers une page du jeu), le proxy pose le cookie `mhx_badge`
  (numéro du troll + expiration 30 jours, signé HMAC-SHA256 avec `MHX_BADGE_SECRET`). Sans badge valide, toute page
  du jeu renvoie vers la page de connexion (sauf accueil, connexion, mot de passe perdu et fichiers statiques).
  Déconnexion MH = badge retiré. Le badge n'est jamais transmis à MH.
- **Relais `/_mhx/api/<chemin>`** vers le site mh (conteneur `mh`, réseau Docker) : badge obligatoire (sinon 401),
  ajoute `X-MHX-Key` (`MHX_API_KEY`) et `X-MHX-Troll` (numéro du badge), ne transmet aucun cookie. Chemins relayés :
  `notif/*.php`, `gowap/*.php`, `evenements/api.php`, `enchantements/includes/update/sync-commandes.php`,
  `mission/includes/update/update_mission.php`, `tactique/includes/sp_mh/parser_handler.php`.
  Le site n'accepte plus ces appels en direct (voir `SECURITE.md` du dépôt mh).
- Aucune adresse de joueur n'est transmise à MH (`X-Forwarded-*`, `X-Real-IP` retirés). DNS : uniquement celui de Docker.
- En-têtes `Referrer-Policy: same-origin` et `X-Frame-Options: SAMEORIGIN`.
- Cookie de session MH en `HttpOnly; Secure; SameSite=Lax` (`proxy_cookie_flags` dans `mh_proxy.inc`).
- Secrets (`MHX_BADGE_SECRET`, `MHX_API_KEY`) : `/opt/container/mh-proxy/.env` (chmod 600, hors Git), déclarés par
  `env` dans `deploy/nginx.main.conf`.

## Fichiers

```
mh-proxy/
├── nginx.conf                  # proxy + injection de la surcouche + badge + relais /_mhx/api/
├── mh_gate.js                  # porte de connexion, badge signé (njs)
├── mh_proxy.inc                # directives communes vers MH
├── custom/custom.css|js        # surcouche perso (à éditer, pas de rebuild)
├── custom/img/                 # images de la surcouche (bouton IT)
├── deploy/docker-compose.yml   # copié dans /opt/container/mh-proxy/
└── README.md
```

## Déploiement

```bash
cp deploy/docker-compose.yml /opt/container/mh-proxy/ && cd /opt/container/mh-proxy && docker compose up -d
# secrets : /opt/container/mh-proxy/.env (MHX_BADGE_SECRET, MHX_API_KEY = même valeur que dans /opt/container/mh/.env)
# après modification de nginx.conf : docker compose restart   (pas un simple reload, le fichier est monté)
```

Modifier `custom/custom.css|js` ne demande aucune action : rechargez la page.

## Limites / règles

- Aucun mot de passe ni formulaire n'est loggé. Affichage et lecture uniquement : **jamais d'action automatique dans le jeu** (non autorisé par MH).
- Peut casser si MH change son site (liens absolus, nouveaux domaines).
- Un filtre réseau (travail) peut bloquer le domaine.

## Versioning

| Version | Date | Notes |
|---|---|---|
| 0.1.0 | 2026-10-23 | Reverse proxy minimal + injection CSS/JS, testé (login, frames, accents) |
| 0.2.0 | 2026-10-23 | Bouton « IT » dans le menu → page tactique de mh.percolouco.com |
| 0.3.0 | 2026-10-23 | Plus de redirection vers smartphone.mountyhall.com sur mobile (User-Agent bureau) |
| 0.3.1 | 2026-10-23 | Bouton IT avec les images fournies (normal + survol) |
| 0.3.2 | 2026-10-23 | Bouton IT placé entre « Mon profil » et « Ma vue » |
| 0.3.3 | 2026-10-23 | Bouton IT sous « Ma vue », sans `font-size: 0` |
| 0.4.0 | 2026-10-23 | Page Suivants : DLA de chaque suivant affichée dans son encart (lue dans le `data-json`, aucune requête en plus) |
| 0.5.0 | 2026-10-23 | Fonctions des userscripts MHD intégrées (envoi mission/équipe, infos troll au début de tour, analyse DLA monstre) |
| 0.5.1 | 2026-10-23 | Page Suivants : « poids porté : X minutes / Y minutes restantes » (Y = moitié de la durée du tour moins X) |
| 0.5.3 | 2026-10-23 | Page Suivants : gowaps en couleur via une liste commune (mh.percolouco.com/gowap/gowap_perks.php), couleur au choix, encart de gestion en bas de page, « Ramasse les Trésors » ajouté en vert depuis la page profil du suivant |
| 0.5.4 | 2026-10-23 | Analyse monstre : durée du tour = CDM en priorité (historique seulement sans CDM), début = dernier événement du monstre (« un… »), peut rejouer = début + durée, cumul = peut rejouer + durée |
| 0.5.5 | 2026-10-23 | custom.js : caractères accentués échappés (la page monstre est en ISO-8859-1, le script plantait) |
| 0.6.0 | 2026-10-24 | Résultat du sortilège Téléportation : le portail créé (qui, où, destination, erreur de calcul) est signalé dans le groupe WhatsApp via le serveur MH (notif/portail_whatsapp.php, WAHA) |
| 0.6.1 | 2026-10-24 | Portail WhatsApp : numéro du troll lu uniquement dans la page / les cadres de la session en cours |
| 0.7.0 | 2026-10-24 | Page Ma vue : PV des monstres sur leur ligne, lus dans le popup CDM de Mountyzilla (clic sur le niveau, ouvert masqué puis refermé) ; « xxx-yyy PV » ; ✓ si la CDM a une ligne Blessure (fiable) ; « ~valeur PV » + ⚠ si l’intervalle de confiance jaune est présent (pas encore viable) ; rien pour les Gowap Apprivoisés et les monstres flous |
| 0.7.1 | 2026-10-24 | Page Ma vue : la coche « CDM fiable » est en vert |
| 0.7.2 | 2026-10-24 | Page Ma vue : PV en vert (CDM fiable ✓), orange (CDM simple), rouge (estimation ~ pas encore viable) |
| 0.8.0 | 2026-10-24 | Page Ma vue : colonne « PV » (80 px) entre « Niv. » et « Réf. » (PV lus dans le popup CDM de Mountyzilla ; vert ✓ fiable, orange simple, rouge ~ estimation ⚠) ; rien pour les Familiers (Gowap Apprivoisé, famille « Familier ») |
| 0.8.1 | 2026-10-24 | Page Ma vue : colonne PV en police 12px |
| 0.8.2 | 2026-10-24 | Page Ma vue : colonne PV sans sigles (couleur et ~ seulement), en-tête PV au style des autres en-têtes |
| 0.9.0 | 2026-10-24 | Page Ma vue : colonnes PA (après Actions) et PV (avant Réf.) des trolls, lues dans le récap tactique du serveur MH (endpoint `notif/trolls_etat.php`) |
| 0.9.1 | 2026-10-24 | Page Ma vue : colonne PV des trolls réduite (66 px) |
| 0.9.2 | 2026-10-24 | Page Ma vue : colonne « DLA dans... » (temps restant avant la prochaine DLA, ex. 4h00) |
| 0.9.3 | 2026-10-24 | Page Ma vue : « DLA dans... » aussi pour les trolls dont la DLA enregistrée est dépassée (estimation avec la durée du tour, affichée avec ~) |
| 0.9.4 | 2026-10-24 | Page Ma vue : colonne « DLA à... » (heure de la prochaine DLA, temps restant au survol) |
| 0.9.5 | 2026-10-24 | Page Ma vue : colonnes PA (20 px) et DLA à... (50 px) plus étroites |
| 0.10.0 | 2026-10-24 | Page Ma vue : les trolls admin visibles dans IT absents de la vue sont ajoutés (données du serveur MH, actions vides, distance calculée) |
| 0.11.0 | 2026-10-24 | Résultat d'un Lancer de Créatures (saisie + lancer, dégâts cumulés, morts) envoyé dans le groupe WhatsApp (`notif/lancer_whatsapp.php`) |
| 0.12.0 | 2026-10-24 | Attaque réussie sur un monstre (sortilège ou compétence) envoyée dans le groupe WhatsApp : dégâts, PV perdus, mort, butin |
| 0.12.1 | 2026-10-24 | Message d'attaque : nom du sortilège ou de la compétence lu dans le titre de l'écran de résultat |
| 0.12.2 | 2026-10-24 | Message d'attaque : ligne XP au-dessus de 2 PX, ligne butin retirée |
| 0.12.3 | 2026-10-25 | Page Ma vue : trolls hors vue ajoutés en style léger (estompés, italique) |
| 0.13.0 | 2026-10-25 | Compétence Baroufle (symphonie, effets, durée, lieu) envoyée dans le groupe WhatsApp |
| 0.13.1 | 2026-10-26 | Attaque : monstre interposé pris en compte (dégâts sur le bon monstre, cible visée indiquée) et jet d'esquive affiché si > 0 |
| 0.13.2 | 2026-10-26 | Sortilèges sans dégâts (Hypnotisme) envoyés dans le groupe WhatsApp (cible, effet, état) |
| 0.13.3 | 2026-10-26 | Correctif : script invalide sur les pages du jeu (accents non échappés, introduits en 0.13.2) qui masquait les PV monstres et infos trolls de Ma vue |
| 0.13.4 | 2026-10-26 | Ma vue : pas de PV pour les Familiers (comme pour les Gowap Apprivoisés) |
| 0.14.0 | 2026-10-26 | Ma vue : les gowaps de la liste commune sont colorés (couleur choisie sur la page Suivants) |
| 0.15.0 | 2026-10-26 | Menu : image des points cardinaux (pistage) au début de la div #favoris |
| 0.15.1 | 2026-10-26 | Image pistage : marges 14 px (CSS demandé) |
| 0.16.0 | 2026-10-26 | Ma vue : clic sur la colonne PV d'un troll -> popup de confirmation -> « Demande de sacro » dans le groupe WhatsApp (`notif/sacro_whatsapp.php`) |
| 0.16.1 | 2026-10-26 | Popup sacro : design de l'interface MH (parchemin, bandeau, boutons du jeu) et bouton × pour fermer (adapté au mobile) |
| 0.16.2 | 2026-10-26 | Popup sacro : sans numéro de troll |
| 0.17.0 | 2026-10-26 | Ma vue : survol de « DLA à... » = temps restant + heure approximative du cumul d'après (DLA + durée du tour) |
| 0.17.1 | 2026-10-26 | Infobulle DLA : libellé « Cumul » |
| 0.18.0 | 2026-10-26 | Sortilège Flash Aveuglant : cibles mémorisées sur le serveur MH, picto 💫 à côté du nom des monstres touchés dans Ma vue (durée approximative) et résumé dans le groupe WhatsApp |
| 0.18.1 | 2026-10-26 | Correctif : picto Flash Aveuglant affiché correctement (emoji mal encodé) |
| 0.19.0 | 2026-10-26 | Picto 🙈 pour Flash Aveuglant ; compétence Hurlement Effrayant (😱 fuit / 😡 plus énervé) mémorisée, picto dans Ma vue et message WhatsApp |
| 0.19.1 | 2026-10-26 | Pictos d'effets légèrement agrandis |
| 0.19.2 | 2026-10-26 | Demande de sacro : « Régen : ~N PV » (moyenne) dans le popup et le message ; PV max retiré |
| 0.21.0 | 2026-10-26 | Page de connexion : bonus/malus en cours et pas encore actifs envoyés au serveur MH (`notif/bonus_malus.php`, remplacement sans doublon) |
| 0.21.1 | 2026-10-26 | Demande de sacro : ligne « Malus PV : N (suivant : M) » (popup et message) d'après les bonus/malus enregistrés |
| 0.21.2 | 2026-10-26 | Image pistage placée tout en bas de la div #favoris |
| 0.21.3 | 2026-10-26 | Popup sacro : malus PV sur sa propre ligne, titre du bandeau retiré (× conservé) |
| 0.22.0 | 2026-10-26 | Ma vue, Trésors : boutons de filtre Parchemin / Composant / Gigots de Gob (additionnables, bouton Tout) |
| 0.22.1 | 2026-10-26 | Filtres Trésors placés sur la même ligne que Filtre / Copier |
| 0.22.2 | 2026-10-26 | Filtres Trésors : bouton « Tout » retiré |
| 0.23.0 | 2026-10-26 | Ma vue : interrupteur ON / OFF de toutes les améliorations du script, mémorisé par troll (navigateur) |
| 0.23.1 | 2026-10-26 | Interrupteur de Ma vue : réglage stocké par troll sur le serveur MH (`notif/prefs_vue.php`), bouton déplacé dans l'encart d'informations sous le titre |
| 0.24.0 | 2026-10-26 | Ma vue : interrupteurs plus fins (16 px) ; option « Blocs ouverts à l'ouverture » (Monstres, Trôlls, Trésors... ouverts ou fermés), mémorisée par troll sur le serveur |
| 0.24.1 | 2026-10-26 | Ma vue : les deux interrupteurs sur la même ligne |
| 0.25.0 | 2026-10-26 | Kiki Meter : essais de sorts / compétences comptés par troll sur le serveur MH (ratés, effets réduits, dégât max) et tableau des 5 trolls dans Mon Profil (meilleur vert, pire rouge) |
| 0.26.0 | 2026-10-26 | Filtres Trésors : boutons « Sans gowap » / « Sans troll » avec distance réglable (même case, 1, 2 ou 3 cases) |
| 0.26.1 | 2026-10-26 | Filtres Trésors : « Sans gowap » et « Sans troll » fusionnés en un seul bouton « Personne sur la case » |
| 0.27.0 | 2026-10-26 | Trésors : 2e ligne « Plus grosses piles » (liste des N plus grosses piles de la plus grosse à la plus petite, N = 3 / 5 / 10 / 20, clic pour repérer la pile dans le tableau) |
| 0.28.0 | 2026-10-26 | Menu : liens vers les 4 écuyers (Retak, Coucouze, Roxxor, Xouz) sous l'image de pistage, ouverts dans un nouvel onglet |
| 0.29.0 | 2026-10-26 | Aggro : page du monstre = encart « dernière cible visée » (coups portés ou tentés) (envoyée au serveur MH) ; Ma vue = colonne « Aggro » entre PV et Réf. des monstres |
| 0.29.2 | 2026-10-26 | Aggro : le troll est mémorisé (localStorage) pour que la page d’un monstre ouverte hors du jeu envoie quand même la cible |
| 0.30.0 | 2026-10-26 | Aggro : vérification en arrière-plan (lecture seule, une page à la fois, 1 à 10 s entre deux) des monstres à distance 0-2 hors gowaps/familiers : d’abord sans info, puis dernier check > 6 h ; un check sans coup est enregistré (aggro vide) |
| 0.30.1 | 2026-10-26 | Aggro : colonne bien placée entre PV et Réf. (attend la colonne PV) ; vérifié en réel (Voir le Monde Souterrain) |
| 0.30.2 | 2026-10-26 | Aggro : la vérification en arrière-plan lit les événements dans les données de la page (le tableau est rempli par JavaScript, donc vide dans la page récupérée) ; corrige les faux « aucun coup » |
| 0.31.0 | 2026-10-26 | Trésors de Ma vue envoyés au serveur (par troll, remplacés à chaque affichage) et réaffichés sur Équipement > Suivants > Ordres, au-dessus de la carte du trajet : recherche par nom, filtres Parchemin/Composant/Gigots, piles, clic = copie des coordonnées |
| 0.31.1 | 2026-10-26 | Page Ordres : 2e bloc « même affichage que Ma vue » (Dist., Actions avec icône, Réf., Nom, X, Y, N, tri au clic sur l’en-tête) sous le bloc de recherche |
| 0.31.2 | 2026-10-26 | Page Ordres : le 2e bloc reprend la présentation de la partie Trésors de Ma vue (styles du jeu, colonnes, icônes) avec Plus grosses piles et filtres Parchemin / Composant / Gigots de Gob / Personne sur la case (positions des gowaps et trolls mémorisées avec la vue) |
| 0.32.0 | 2026-10-26 | Page Ordres : distances calculées depuis la position du suivant ; clic sur un trésor = étape « Se déplacer vers » pré-remplie (X/Y/N) dans le planificateur de trajet (rien n’est validé : l’ordre reste à enregistrer par le joueur) |
| 0.33.0 | 2026-10-26 | Suivants : la portée de vue du suivant (page Profil, « Vue : 6 Cases +0 ») est mémorisée et affichée à côté de son nom sur la page Ordres, « (Vue : 6 cases) » ; lue en arrière-plan si elle manque ou date de plus de 6 h |
| 0.34.0 | 2026-10-26 | Ordres : clic sur un trésor dans la vue du suivant (Dist. ≤ Vue) = ordre « Aller chercher » (choix de l’ordre, sélection du trésor dans la fenêtre Action, clic sur Action ; sans PA, à la demande de Perco) ; sinon étape « Se déplacer vers » pré-remplie |
| 0.34.1 | 2026-10-26 | Aller chercher : le formulaire est posté en arrière-plan puis la page Ordres est rechargée (les blocs Trésors ne disparaissent plus) ; fenêtre Action fermée |
| 0.35.0 | 2026-10-26 | Aller chercher : séquence complète en arrière-plan (ordre « Se secouer à terre dans ma caverne » créé et remonté en 1er, pause 1 s, ordre « Aller chercher » du trésor créé et remonté en 1er) puis rechargement de la page Ordres ; plus de fenêtre Action |
| 0.35.1 | 2026-10-26 | Page Ordres : le 1er bloc Trésors (recherche / piles compactes) est retiré, seul reste le bloc « même affichage que Ma vue » avec la date de la vue |
| 0.36.0 | 2026-10-26 | Page Ordres : bouton « Dans la vue du suivant (≤ N) » dans le bloc Trésors, limite la liste aux trésors à portée de vue du suivant |
| 0.37.0 | 2026-10-26 | Trésors : la vue enregistrée n’est plus écrasée. Les trésors sont fusionnés (conservés 24 h) ; un trésor n’est retiré que s’il a disparu dans la zone couverte par la vue envoyée, donc une petite vue ne détruit pas une grande ; envoi seulement quand le tableau est stable ; ancienneté affichée sur la page Ordres |
| 0.37.1 | 2026-10-26 | Page Ordres : « Dans la vue du suivant » et « Aller chercher » tiennent compte de la portée verticale = moitié de la Vue (6 -> N ±3, 5 -> N ±2) |
| 0.37.2 | 2026-10-26 | Aggro : la colonne ne dépend plus de la colonne PV (elle-même liée à la colonne Niv. ajoutée par MZ) : si PV n’apparaît pas au bout de 6 s, Aggro se place avant Réf. |
| 0.38.0 | 2026-10-26 | Monstres : colonnes PV et Aggro placées juste avant « Réf. » (plus de dépendance à la colonne Niv. de MZ) ; sans MZ, PV n’affiche que les valeurs déjà mémorisées |
| 0.39.0 | 2026-10-27 | Ordres : clic sur un trésor hors de la vue du suivant = ordres « Arrêt » puis « Se déplacer vers » (X/Y/N du trésor) créés via le menu déroulant des ordres du jeu, en arrière-plan, déplacement en 1er ; dans la vue, « Aller chercher » inchangé |
| 0.40.0 | 2026-10-27 | Ordres : clic sur des « Gigots de Gob » = « Se secouer » sur leur case (X/Y/N), puis « Aller chercher » (dans la vue) ou « Se déplacer vers » (hors vue), puis « Arrêt » ; créés en arrière-plan via le menu déroulant des ordres |
| 0.40.2 | 2026-10-27 | Gigots de Gob hors de la vue : « Se secouer » sur leur case puis « Arrêt » suffisent (plus de « Se déplacer vers ») ; dans la vue inchangé |
| 0.41.0 | 2026-10-27 | Mes gowaps : case à cocher par gowap dans la liste commune (page Suivants), rattaché au troll connecté (un seul propriétaire, serveur MH `gowap/gowap_mine.php`) ; encart « Mes gowaps » sur TurnStart.php au-dessus de « Votre Equipement utilisé » (PV, PA, DLA, position, vue, dernier décès, objets portés) |
| 0.42.0 | 2026-10-27 | Connexion : lecture en arrière-plan (simple GET de Play_e_follo.php, au plus 1 fois / 5 min) de la page Équipement > Suivants ; pour chaque gowap de la liste commune, DLA, PA, PV, vue, position, poids et ordres sont envoyés au serveur MH (`gowap/gowap_infos.php`) et affichés dans « Mes gowaps » (prioritaires sur les infos du cron SP) |
| 0.42.1 | 2026-10-27 | Mes gowaps : ligne « Infos du … » retirée |
| 0.42.2 | 2026-10-27 | Mes gowaps : PV, PA, DLA, position et vue sur une seule ligne |
| 0.43.0 | 2026-10-27 | Mes gowaps : objets lus à la connexion dans les tableaux repliables « [+] » de la page Suivants (n°, nom, détail, état, poids, y compris les objets non identifiés), groupés par type dans un bloc « Objets (N) » repliable |
| 0.43.1 | 2026-10-27 | Mes gowaps : les objets avec une mention « Autre » (ex. [En gueule]) sont listés directement (« Objet : nom • [En gueule] »), le reste reste dans le bloc repliable « Tous les objets » |
| 0.44.0 | 2026-10-27 | Mes gowaps : fond rouge (rgba(218, 11, 11, 0.6)) quand le 1er ordre du gowap est « Arrêt » |
| 0.45.0 | 2026-10-27 | Mes gowaps : fond orange (rgba(218, 137, 11, 0.6)) quand le 1er ordre est « Se secouer » sur une case à portée de vue du gowap (X et Y ≤ Vue, N ≤ Vue / 2) |
| 0.45.1 | 2026-10-27 | Mes gowaps : infos relues à chaque ouverture de TurnStart (10 s mini entre deux lectures) puis toutes les 60 s tant que la page reste ouverte (avant : 5 min) |
| 0.46.0 | 2026-10-27 | Mes gowaps : bouton « MAJ » à côté du titre, relit tout de suite les infos des gowaps (sans attendre les 10 s / 60 s) et rafraîchit l’encart |
| 0.46.1 | 2026-10-27 | Mes gowaps : un gowap sans aucun objet écrase désormais l'ancienne liste (liste vide envoyée) ; le repli sur la liste du serveur (cron SP) n'a lieu que si aucune info n'a été lue dans le jeu |
| 0.47.0 | 2026-10-27 | Marques « trésor en cours de récupération » : après l'envoi des ordres à un gowap pour un trésor, sa ligne est colorée en bleu pour tous les joueurs (page Ordres et Ma vue), enregistrée sur le serveur MH (`gowap/tresor_marks.php`, 24 h max) ; croix « ✕ » sur la page Ordres pour la retirer, réservée à celui qui l'a posée |
| 0.48.0 | 2026-10-27 | Page « Mes commandes » du jeu : une case par commande « Synchroniser avec le suivi des enchantements ». Case cochée : la commande est ajoutée / mise à jour dans le suivi du site MH (composants changés remplacés, ancienne ligne réactivée) ; une commande suivie qui disparaît du jeu passe en « à annuler », sans suppression. Non cochée : rien nest envoyé. |
| 0.49.0 | 2026-10-27 | Page « Mes commandes » : chaque composant est coloré comme sur le suivi des enchantements (vert = qualité exacte en stock, bleu = qualité supérieure, rouge = non disponible) avec le lieu où il se trouve (GT Basse / Haute, gowap et son propriétaire). |
| 0.50.0 | 2026-10-27 | Ma vue : les gowaps (hors liste commune) de toute la vue sont lus en arrière-plan (lecture seule, 1 à 10 s entre deux pages, résultat gardé 6 h dans le navigateur) ; au moins 3 « s'est ébroué » et 3 « a ramassé un trésor » : le nom du gowap est souligné en rose (infobulle avec les nombres). |
| 0.50.1 | 2026-10-27 | Gowaps soulignés en rose : toute la vue est lue (plus seulement les 0-2 cases), les plus proches d'abord. |
| 0.51.0 | 2026-10-27 | Gowaps roses : les lectures d'événements sont stockées sur le serveur MH (gowap/gowap_events.php, 7 jours) et partagées entre joueurs ; un gowap lu depuis moins de 6 h n'est relu par personne. |
| 0.51.1 | 2026-10-27 | Gowaps roses : les lectures déjà faites dans le navigateur avant le partage (0.50.x) sont envoyées au serveur à la 1re ouverture de Ma vue. |
| 0.51.2 | 2026-10-27 | Gowaps roses : la file de lecture est reconstruite toutes les 5 s (grosses vues dont le tableau arrive après le chargement : rien n'était lu). |
| 0.52.0 | 2026-10-27 | Ma vue : bouton « Lancer la recherche des gowaps » au-dessus du tableau des monstres ; les lectures (gowaps hors liste commune, les plus proches d'abord, 1 à 10 s entre deux) ne démarrent plus seules, avec compteur et bouton « Arrêter la recherche ». Le rose et les lectures partagées s'affichent sans lancer la recherche. |
| 0.52.1 | 2026-10-28 | Gowaps à 3 ébrouements + 3 trésors : toute la ligne du tableau passe en rose (comme la ligne du trésor en bleu), en plus du nom souligné. |
| 0.53.0 | 2026-10-28 | Ma vue : destination des Portails de Téléportation connus affichée après le nom du portail (« → X= Y= N= », infobulle : erreur de calcul, créateur, ancienneté). Source : résultat du sortilège lu par le proxy, stocké sur le serveur MH (notif/portails.php, 30 jours). |
| 0.54.0 | 2026-10-28 | Ma vue : nom réel des trésors identifiés affiché après le nom générique (« Potion → Elixir de Longue-Vue », effets en infobulle), tiré des mails d'identification analysés par le serveur MH (evenements/api.php). |
| 0.55.0 | 2026-10-28 | Pages monstre / troll : les lignes COMBAT du tableau des événements reçoivent le détail tiré des mails (type d'attaque, jets d'attaque / esquive / résistance, résultat, dégâts, PV gagnés, mortel, troll ayant reçu le mail), via evenements/api.php?combats=. |
| 0.56.0 | 2026-10-28 | Événements des pages monstre / troll : la phrase du jeu des lignes COMBAT est réécrite à partir du mail (comme SCIZ : « X a attaqué Y — type : jet d'attaque…, touché, … dégâts »), avec une icône ⇄ pour revenir à la phrase d'origine (choix mémorisé dans le navigateur). Remplace l'ajout sous la phrase de 0.55.0. |
| 0.57.0 | 2026-10-28 | Événements : phrase réécrite au format exact de SCIZ (sciz_format.yaml) : « [MORT - ]Type [esquivé(e) [parfaitement]] [critique] [résisté(e)] de ATTAQUANT sur DÉFENSEUR : -NPV soin +N (reste NPV) (att A esq E deg D arm M resi R sr S (px +N)) », esquivé / critique / résisté déduits des jets comme SCIZ, noms cliquables (monstre / troll), ⇄ pour revenir à la phrase du jeu. |
| 0.58.0 | 2026-10-28 | Événements : les lignes MONSTRE « a utilisé un pouvoir sur X » sont aussi réécrites au format SCIZ à partir du mail POUVOIR (« Maladie résisté(e) de MONSTRE sur TROLL : (Maladie ; REDUIT : Dégâts : -7 | Régénération : -6 pour 3T) (resi 31 sr 90) »), idem balayage (destab / stab) et ronflements. |
| 0.59.0 | 2026-10-28 | Événements : pour une attaque subie, les PV perdus sont ceux de la phrase « Votre Armure vous protège et vous ne perdrez que N points de vie » (et non les dégâts infligés) ; PV restants affichés ; plus de deg / arm dans la phrase. |
| 0.60.0 | 2026-10-28 | Page événements d'un troll (PJView_Events.php) : mêmes phrases SCIZ que sur la page monstre (combats, pouvoirs), et aussi les lignes SORTILEGE / COMPETENCE (« Hurlement Effrayant de X sur Y (px +1) »), reliées au mail par la date (± 2 s) et les numéros. |
| 0.61.0 | 2026-10-28 | Ma vue : bouton « Filtrer sur les gowaps ramasseurs » à côté de « Lancer la recherche des gowaps », qui ne garde que les lignes roses du tableau des monstres (même design que les boutons Parchemin / Composant / Gigots de Gob, état mémorisé). |
| 0.62.0 | 2026-10-28 | Événements : sorts de soin / Sacrifice (soin de la cible, PV perdus, PV restants, receveur du mail = cible) : « Sacrifice de TeleKom sur Taotd : -26PV soin +19 (reste 84PV) (px +1) ». |
| 0.63.0 | 2026-10-28 | Sortilège Sacrifice réussi : message WhatsApp détaillé (lanceur, cible soignée, PV perdus, PV restants / max) envoyé au groupe via le serveur MH (notif/sacrifice_whatsapp.php), lu dans la page de résultat ; un seul envoi par résultat. |
| 0.64.0 | 2026-10-28 | Page Options du jeu : bloc « Améliorations du proxy MH » avec une case par fonctionnalité (22), par troll, enregistré sur le serveur MH (notif/prefs_features.php) donc identique d'un navigateur à l'autre ; copie locale pour un démarrage immédiat, appliqué à l'ouverture des pages suivantes ; boutons Tout activer / Tout désactiver. Par défaut tout est actif. Les envois (WhatsApp, données vers le serveur) ne sont pas concernés. |
| 0.65.0 | 2026-10-28 | Page Ordres d'un gowap : bloc « Parcours de récolte » (V1). Répartit les trésors de la dernière vue (Gigots de Gob, Parchemin, Composant ou tous) entre les gowaps du même troll (cases « Mes gowaps », positions lues sur leur page) : filtrage par portée (séparée cases / niveaux ou coût unique) autour de ta position (lue sur Ma vue, modifiable), puis un parcours ouvert par gowap qui minimise le temps du plus lent puis la somme (coût 1,5 × dn + max(0, max(dx, dy) − dn), 2-opt, déplacements et échanges, graine fixe). Sortie : filtrage, tableaux Pas / Cumul, ordres d'ID à copier, récapitulatif, bouton Copier. Option « Parcours de récolte » dans le bloc Options. |
| 0.66.0 | 2026-10-29 | Potion ou Parchemin utilisé : message WhatsApp (lanceur, trésor et son numéro, effet, durée, effet immédiat, coût en PA) envoyé au groupe via le serveur MH (notif/tresor_whatsapp.php), lu dans la page « Utiliser une Potion ou un Parchemin » ; un seul envoi par trésor. |
| 0.67.0 | 2026-10-29 | Page Transbahuter (destination « ses suivants… ») : chaque gowap reprend la couleur de la liste commune et affiche « poids porté : X minutes / Y minutes restantes » (lu sur la page Suivants, simple GET). Les gowaps des autres trolls du groupe utilisent la dernière valeur enregistrée sur le serveur MH (date du relevé indiquée). Option « Couleur et poids porté des gowaps (page Transbahuter) » dans Options. |
| 0.68.0 | 2026-10-29 | Page Ordres : l'infobulle d'un trésor indique aussi le temps pendant lequel il reste visible (24 h après la dernière vue). |
| 0.69.0 | 2026-10-30 | Ma vue : la ligne « Sortie de Portail » qui correspond à l'arrivée d'un TP du groupe est colorée en vert (« Sortie de TP fait par le groupe »). Une sortie de portail à 5 cases ou moins qui ne correspond à aucun TP du groupe est colorée en rouge, avec une alerte sur la page de connexion (« Bienvenue »). Le portail du groupe garde son « → X Y N ». Affichage uniquement. |
| 0.70.0 | 2026-10-30 | Ma vue : un monstre hypnotisé (Hypnotisme lu par le proxy, stocké via notif/hypno.php) a sa ligne en violet avec 😴 après son nom. À chaque ouverture de la vue (puis toutes les 5 min), sa page est relue en arrière-plan (lecture seule, comme l'aggro) : dès qu'il a un événement de sa part après l'hypno (il a rejoué), la couleur disparaît. Activé avec l'option « effets ». |
| 0.71.0 | 2026-10-30 | Page Suivants : « (Vue : N cases) » après le nom de chaque suivant (comme sur Ordres) et picto 🚫 quand le gowap est hors de la vue de son troll (position et portée « Ma vue porte actuellement à N cases horizontalement et M verticalement » du troll relevées sur Ma vue, mémorisées dans le navigateur ; infobulle : écarts en X/Y/N). |
| 0.72.0 | 2026-10-30 | Page Ordres (testé sur la vraie page, gowap 5452835) : sur chaque ligne « Déplacement vers X=.. \| Y=.. \| N=.. », ajout de « — ~51 PA ≈ 9 DLA » (trajet depuis la position du gowap puis ordre par ordre, cumul en DLA à partir du 2e ; coût d'un pas = 1,5 × dN + max(0, max(dX,dY) − dN) ; 6 PA par DLA ; estimation). Page de connexion (Bienvenue), encart « Mes gowaps » : alerte rouge « ⚠ SURCHARGÉ / IMMOBILISÉ » quand le poids porté dépasse la moitié de la durée du tour. |
| 0.73.0 | 2026-10-30 | Page Options du jeu : 6 nouvelles cases pour les dernières fonctions (sorties de portail vert/rouge + alerte, hypno violet, portée de vue des suivants, picto hors vue, alerte gowap surchargé, PA/DLA des ordres). Toutes actives par défaut, désactivables par troll. L'hypno n'est plus liée à la case « effets ». |
| 0.74.0 | 2026-10-30 | Ma vue : encart « Gestion de la chasse » (replié par défaut) au-dessus de la liste des monstres, partagé par tout le groupe via le serveur MH (notif/chasse.php). **Cibles** : 5 max, ajout par ID, retrait manuel, ligne orange + 🎯 dans la vue de chaque membre, retrait automatique à la mort (résultat d'attaque « TUÉ » ou page du monstre « n'existe pas ou a été Tué », relue en arrière-plan au plus toutes les 10 min). **Positions de chasse** : 3 max, X/Y/N, monstres à 10 cases ou moins (hors gowaps/familiers) pris dans les vues de l'IT puis remplacés par la dernière observation quand la vue d'un membre couvre toute la zone ; dépliables, supprimables, ⭐ pour mettre un monstre en avant, lien « Ouvrir dans l'IT » (coordonnées préremplies, portée 10). Option « vue_chasse ». |
| 0.75.0 | 2026-10-30 | Harmonisation du design (custom.css) : palette commune en variables (`--mhx-brun` #a47e3c des tableaux du jeu, bordeaux, vert / rouge clair / violet / hypno / cible), police du jeu (Trebuchet MS 12 px) partout, cadre unique pour tous les encarts (Mes gowaps, Trésors et Parcours des Ordres, Gestion de la chasse, analyse monstre : bordure brune, coins 7 px, parchemin translucide), bandeau de la chasse au look des titres du jeu, alertes (sortie de TP, gowap surchargé) au même style, pictos de même taille, vert/rouge des sorties de portail alignés sur ceux du jeu. Aucune fonction modifiée. |
| 0.76.0 | 2026-10-31 | Compétence Insultes : le résultat (monstre énervé qui ne vise plus que le lanceur, effet réduit ou non) est signalé dans le groupe WhatsApp comme les autres actions. |
| 0.77.0 | 2026-10-31 | Compétence Connaissance des Monstres : la fiche du monstre est signalée dans le groupe WhatsApp, format court « 🔍 CdM » : nom (n°) puis une info par ligne avec la fourchette seule (niveau, PV, blessure, dés d'attaque, d'esquive et de dégât, armures, résistance magique). |
| 0.77.1 | 2026-10-31 | Détail des événements COMBAT (pages monstre / troll) : deux lignes à la même seconde entre les mêmes protagonistes affichent chacune leur propre combat (la ligne du haut est la plus récente : moins de PV restants), au lieu du même détail répété. |
| 0.77.2 | 2026-11-02 | Message WhatsApp CdM : la ligne « Points de Vie restants » (ajoutée par Mountyzilla) n’est plus avalée dans la valeur de Blessure, qui disparaissait du message. |
| 0.78.0 | 2026-11-02 | Pages monstre / troll : les lignes COMPETENCE (Connaissance des Monstres) affichent la fiche de la CdM correspondante (même troll, même seconde). |
| 0.79.0 | 2026-11-03 | Page Suivants : la DLA de chaque gowap s'affichait « 002/11 » (zéro en trop) → « 02/11 13:53 » ; les PA disponibles sont repris juste après la DLA (« DLA : 02/11 13:53 · 6 PA »). Affichage uniquement. |
| 0.80.0 | 2026-11-03 | Gestion de la chasse (Ma vue) : les cibles prioritaires affichent leur dernière position connue et la date de l'observation (« vu le 03/11 11:19 », « maintenant » si le monstre est dans ma vue, « position inconnue » sinon) ; les monstres d'une position de chasse sont présentés en tableau (⭐, N°, Nom, X, Y, N, Dist.) aux colonnes alignées ; sélecteur de rayon 5 / 10 cases par position (mémorisé dans le navigateur). Affichage uniquement. |
| 0.81.0 | 2026-11-03 | Fiche d'un monstre : bouton « Calculer les PV restants » (suivi des PV et aide aux finisseurs). PV de départ = dernière CdM (PV restants, sinon PV max et blessure), dégâts cumulés des frappes publiées depuis (mails de combat, comptées une fois), PV restants estimés (signalés « estimation » si la CdM a plus de 12 h ou si les PV viennent de la blessure), état de la cible (encore résistante / bientôt finissable / finissable / morte), et pour TeleKom et Flak Flak les dégâts min / moyens / max de leurs frappes passées par type d'attaque, la chance de toucher d'après l'esquive du monstre (jets observés sur lui, sinon dés d'esquive de la CdM) et la possibilité de finition. Calcul fait par le serveur MH (notif/pv_monstre.php), affichage uniquement. |
| 0.82.0 | 2026-11-03 | Parcours de récolte (page Ordres) : réglage « Personne sur la case » (même, ≤ 1, ≤ 2, ≤ 3 cases) avant de lancer le calcul : les trésors d'une case occupée par un troll ou un gowap apprivois (positions de la dernière vue, comme dans la liste des trésors) sont ignorés et listés dans le résultat. Réglage mémorisé dans le navigateur. Affichage / calcul uniquement. |
| 0.82.1 | 2026-11-03 | Correctif d'affichage (accents et emojis illisibles) du bloc « Suivi des PV et finisseurs » : les pages du jeu étant en ISO-8859-1, tous les caractères non ASCII du script sont écrits en \uXXXX. |
| 0.83.0 | 2026-11-03 | Formulaire du sortilège Téléportation : sous les champs X / Y / N, aide à la préparation — distance, erreur maximale selon les règles du jeu (déviation par tranches de 10 cases en X/Y et de 5 niveaux en N, puis dispersion au passage), zone d'arrivée possible, zone probable d'après les TP du groupe, et alerte si un trou de Météorite se trouve à 6 cases ou moins de la destination visée (ou, plus discrètement, dans la zone d'arrivée possible). Position du lanceur déduite de la plage autorisée de chaque champ. Calcul fait par le serveur MH (notif/tp_info.php) ; le bouton Action n'est jamais touché. |
| 0.83.1 | 2026-11-03 | Préparation du TP : l'aide s'affiche désormais dans une pop-in flottante (dans la fenêtre principale du jeu, sinon le cadre Contenu) et non plus sous les champs, le bandeau d'action étant trop bas ; bouton ✖ pour la masquer, retirée à la sortie du bandeau. |
| 0.83.2 | 2026-11-03 | Préparation du TP : la pop-in se place dans la page principale (cadre Contenu, main.play), juste au-dessus du bandeau d'action, son coin bas-droit à l'angle haut-droit de div.action. Les cadres du jeu sont cherchés récursivement depuis la fenêtre du haut. |
| 0.84.0 | 2026-11-03 | Préparation du TP : l'erreur et la zone d'arrivée sont calculées avec les **moyennes de dés** (moyenneDes du projet : tranches × 1D3 en X/Y, tranches × (1D2-1) en N, dispersion 1D3-1 / 1D2-1) ; le maximum n'est plus qu'une ligne « Pire cas » discrète ; la liste des trous de Météorite « dans la zone » porte sur la zone moyenne. |
| 0.85.0 | 2026-11-03 | Parcours de récolte (page Ordres) : le parcours calculé est **enregistré sur le serveur MH et partagé** par tout le groupe (notif/parcours.php, 7 jours) et réaffiché à chaque ouverture ; devant **chaque case** un bouton « → ordres » envoie au gowap « Se déplacer vers la case » puis « Arrêt » (même séquence que « Aller chercher », sans PA, un clic = une case) ; « Tout envoyer à ce gowap » (après confirmation) envoie toutes les cases dans l'ordre du parcours ; « Réinitialiser le parcours » (après confirmation) efface le parcours enregistré de tous les gowaps. Aucun envoi sans clic. |
| 0.86.0 | 2026-11-03 | Préparation du TP : l'aide **apprend des TP réels du groupe** (143 TP dédoublonnés issus des mails d'événements ; cible = destination − erreur, règle des tranches « entamée = comptée » vérifiée sur 143 / 143). Affichage court : tranches, déviation observée (80 % des TP de distance proche), dispersion (règle du jeu), **« À saisir »** = position voulue corrigée du biais quand il est net (aujourd'hui seulement en N : ≈ +0,04 niveau d'erreur par niveau parcouru), « Arrivée attendue » (voulu ± déviation et dispersion composées). Valeurs arrondies à l'entier supérieur ; alerte trou de Météorite uniquement s'il y en a un à 6 cases ou moins ou dans la zone d'arrivée. Le modèle se réapprend à chaque nouveau TP du groupe. |
| 0.86.1 | 2026-11-03 | Préparation du TP : ligne « Distance » retirée ; « Arrivée attendue » devient « Arrivée probable » au format « X -103/-93 \| Y 93/103 \| N -60/-50 ». |
| 0.87.0 | 2026-11-04 | Options (désactivation par joueur) : audit — toutes les fonctionnalités du script (33) ont leur ligne dans « Options » ; deux lignes ajoutées : « PA à côté de la DLA des suivants » (suivants_pa) et « Parcours de récolte partagé : boutons → ordres, Tout envoyer, réinitialisation » (ordres_parcours_partage) ; le libellé du parcours mentionne le filtre « Personne sur la case ». |
| 0.87.1 | 2026-11-05 | Suivi PV / finisseurs : « PV max supérieurs à N » n'affiche plus « à null » ; le serveur ne retient plus que la dernière CdM : il prend la meilleure borne basse de toutes les CdM (« au moins N PV »), l'état passe à « encore résistante » si ce minimum dépasse les dégâts max d'un finisseur. |
| 0.88.0 | 2026-11-05 | Bonus / Malus : à la connexion, lecture de « Effet total » et « Effet total suivant » sur la page Bonus / Malus du jeu (décumul déjà calculé par le jeu) et envoi au serveur ; la demande de sacro affiche le malus PV du prochain tour d'après ces totaux. |
| 0.88.1 | 2026-11-05 | Demande de sacro : la régénération affichée est celle du prochain tour (REG du jeu, physique + magique, décumul compris), l'actuelle entre parenthèses. |
| 0.88.2 | 2026-11-06 | Potion / Parchemin utilisé : la cible (« X (n°) a été influencé ») est lue à part et affichée sur une ligne « 🎯 Cible » du message WhatsApp, au lieu d'être collée à l'effet. |
| 0.89.0 | 2026-11-06 | Page de connexion du jeu : si le numéro ou le nom saisi n'est pas dans la liste des 7 trolls autorisés, les boutons « Jouer son Trõll » et « Voir le Monde Souterrain » s'enfuient (easter egg) et la touche Entrée est bloquée. Seul le champ numéro/nom est lu, jamais le mot de passe. Contrôle côté navigateur uniquement. |
| 0.89.1 | 2026-11-06 | Kiki Meter : détection de l'effet réduit alignée sur celle du message WhatsApp (accents / casse). Cause exacte du réduit manquant de Flak Flak non confirmée. |
| 0.89.2 | 2026-11-06 | Gestion de la chasse : le lien vers la vue pointe vers Outils > Vue 2D (la vue du troll a quitté la page Tactique). |
| 0.90.0 | 2026-11-08 | Ma vue : mise à jour de la vue du troll dans l'IT (table `mh_sp_vue2`) à l'ouverture de la page, via `notif/vue_maj.php` (lecture seule). Rien n'est jamais supprimé parce qu'il n'est pas affiché : seules les catégories dont le tableau est chargé sont envoyées ; ajout / mise à jour de chaque ligne vue ; suppression uniquement des lignes de la même catégorie, dans le carré affiché (limite de vue) et absentes de la page ; si un filtre est actif (MZ, filtres du proxy, « avec filtre », « Mais n'affiche pas » non vide, lignes masquées) la catégorie est en « ajout seulement ». Option « Mise à jour de ta vue dans l'IT » (vue_maj_it). |
| 0.91.0 | 2026-11-08 | Sortilège Faiblesse Passagère : cible, durée, seuil et jet de résistance, effet (FULL / réduit) et effet théorique (DEG…) lus dans la page de résultat et envoyés dans le groupe WhatsApp (`notif/lancer_whatsapp.php`, type `faiblesse`). |
| 0.91.1 | 2026-11-08 | Attaques (sortilège ou compétence) envoyées sur WhatsApp : « FULL » quand la cible subit pleinement l'effet (en plus de « Réduit »), et « Critique » à côté du nom de l'attaque (coup critique indiqué par le jeu, ou jet d'Attaque au moins double du jet d'Esquive). |
| 0.92.0 | 2026-11-09 | Ma vue, colonne PV des monstres : quand le monstre a subi des frappes de notre groupe depuis sa dernière CdM, affichage « PV actuels / PV max » (comme les trolls, sans le mot PV, même code couleur) calculé par le serveur (`notif/pv_monstres.php` : CdM + frappes publiées + régénération des tours rejoués, bornée aux PV max) ; sans frappe, affichage inchangé (« xx-yy PV » ou « ~xx PV »). Infobulle : dégâts, frappes, régénération, réserves. |
| 0.92.1 | 2026-11-09 | PV des monstres sans CdM de notre groupe : le serveur utilise l'estimation Mountyzilla lue dans le popup CDM (PV max, dés de régénération), envoyée par le proxy (cache `mhx-pv-monstres-4`), moins les frappes publiées (même interposées) plus la régénération des tours rejoués ; la fiche du monstre (« Suivi des PV ») fait de même. |
| 0.92.2 | 2026-11-09 | Suivi des PV (fiche du monstre) : l'estimation Mountyzilla (PV max, régénération) est lue sur la page du monstre elle-même (tableau « CDM de … », lignes « Points de Vie » et « Régénération ») au clic sur « Calculer les PV restants », et mémorisée pour la colonne PV de Ma vue ; plus besoin d'être passé par Ma vue. Régénération calculée avec la moyenne MZ des dés. |
| 0.92.3 | 2026-11-09 | Suivi des PV : lecture de l'estimation Mountyzilla corrigée d'après le vrai HTML de la page (tableau `mh_tdtitre` ; l'intervalle jaune à 80 % est placé AVANT la valeur dans la cellule et se collait à elle : « 200-440200-470 »). |
| 0.93.0 | 2026-11-09 | Messages WhatsApp de frappe (attaque, lancer / saisie de créature) : ligne finale « ❤️ PV restants : xx / yy PV » calculée par le serveur (CdM de groupe ou estimation Mountyzilla mémorisée par le proxy, frappes publiées + frappe en cours, régénération) ; « ~ » si fourchette, « inconnus » sans CdM ni estimation. L'empreinte anti-doublon ignore cette ligne. |
| 0.93.1 | 2026-11-09 | Page Ordres des suivants : PA et DLA estimés aussi sur les ordres « Se secouer » (s'ébrouer) qui indiquent une position (X, Y, N), avec le même calcul et le même affichage que « Déplacement vers » ; chaque estimation part de la position de l'ordre précédent. |
| 0.94.0 | 2026-11-09 | Equipement > Commandes : un petit cadenas à côté du lieu du composant quand un composant satisfaisant la commande (nom + qualité demandée ou supérieure) est en GT et réservé au nom du troll (`reserve_troll`) ; infobulle avec la qualité et la GT. Info calculée par `enchantements/includes/update/sync-commandes.php` (clé `res`). |
| 0.95.0 | 2026-11-09 | Suivi des PV et finisseurs, plan de finition couches 1 et 2 : pour TeleKom et Flak Flak, disponibilité (PA, DLA) et, par attaque, coût en PA (4 supposé), chance de réussite (SP), chance de toucher (jet d'attaque > esquive du monstre), part de dégâts pleins pour un sort (seuil de résistance : RM ≥ MM → 100 − MM/RM×50, sinon RM/MM×50, borné 10-90 %), dégâts nets d'armure et dégâts attendus par tentative. Le proxy envoie aussi esquive, RM et armures lues sur la page / le popup Mountyzilla (`notif/plan_finition_lib.php`). |
| 0.95.1 | 2026-11-09 | Demande de sacro : le Need est affiché dans la pop-up et il tient compte de la régénération MINIMALE du prochain tour (dés de régénération × 1 + bonus/malus, jamais la moyenne) : Need = PV manquants − régén mini (≥ 0). Même calcul dans le message WhatsApp (`notif/sacro_whatsapp.php`). |
| 0.96.0 | 2026-11-09 | Plan de finition couche 3 : optimiseur d'enchaînement (TeleKom / Flak Flak, 4 PA par attaque) : simulation Monte-Carlo, cible = borne haute des PV restants, seuil 95 % ; plan économique (moins de PA, puis moins de trolls), au plus tôt et maintenant ; envoie au serveur le prochain tour estimé du monstre (`fin_ms`). Hypnotisme et envoi WhatsApp du plan : à venir. |
| 0.96.1 | 2026-11-09 | Demande de sacro : la régénération minimale n'est utilisée que dans le calcul du Need (« manque X, régén mini Y ») ; la ligne « Régen » redevient la moyenne (avec « actuellement » et le malus PV), comme avant. |
| 0.97.0 | 2026-11-09 | Plan de finition simplifié : une attaque préférée par troll (Vampirisme pour TeleKom, Coup de Butoir pour Flak Flak ; repli sur la plus forte si inutilisable), toutes les forces en présence utilisées dans l'ordre chronologique avec la chance de tuer cumulée à chaque frappe (95 % atteint à la frappe n) ; le détail des attaques de chaque finisseur n'est plus affiché. Suivi des PV : avec la CDM Mountyzilla seule et aucune frappe, PV restants = PV max Mountyzilla (avant : « inconnus »). Sacro : libellés « Reg ». |
| 0.98.0 | 2026-11-09 | Plan de finition réaliste : tient compte de la position des trolls et du monstre (dernière vue enregistrée), des déplacements (profondeur : X/Y 1 PA, N 2 PA ; surface), de la Charge (PV/10 + dés de Reg − fatigue/5, plafonnée par la Vue) et du Projectile Magique de Taotd (portée selon la Vue, même niveau), du cumul des DLA (fenêtres de PA) et de la fuite (tout avant le prochain tour du monstre, frappe groupée à un instant T). Finisseurs (TeleKom, Flak Flak) d'abord, gros (Perco Vampirisme, Taotd PM) en renfort si < 95 %, Hypnotisme de Killdray simulé (avec / sans). Calcul : `notif/plan_finition_v2.php`. |
| 0.98.1 | 2026-11-09 | Plan de finition : affichage en sections (cible, synchronisation, mise en place, ordre des frappes, hypnotisme, chances de tuer au max / médiane / min des PV, non utilisés) ; case de départ occupée = 1er pas à 2 PA ; cumul de DLA (un troll dont la DLA tombe au moment T frappe avec les PA de son tour qui finit puis avec ses 6 PA). |
| 0.98.2 | 2026-11-09 | Plan de finition condensé : plus de section Cible / synchronisation / hypnotisme absent ; deux plans lisibles (maintenant, meilleur moment) classés par ordre de frappe avec une seule chance de tuer (monstre supposé à son maximum de PV sans CDM ni frappes récentes) ; renforts ajoutés un par un jusqu'à 95 %. |
| 0.98.3 | 2026-11-09 | Fiche du monstre : un seul cadre « Analyse tactique » (colonnes « Tour du monstre » et « Infos générales », plan de finition pleine largeur dessous) ; durée du tour lue dans la cellule de la CDM Mountyzilla (l'intervalle jaune collé aux chiffres donnait 55 h au lieu de 8 h). |
| 0.98.4 | 2026-11-09 | Analyse tactique du monstre : PV restants et plan de finition calculés dès l'ouverture de la fiche (bouton « Recalculer » conservé) ; colonne « Infos générales » à gauche et « Tour du monstre » à droite ; les sections du plan (maintenant / meilleur moment / non utilisés) s'affichent côte à côte. |
| 0.98.5 | 2026-11-09 | Analyse tactique : phrasé réduit (PV max / Dégâts / PV restants / État sur 4 lignes, avertissement en infobulle) ; plan : « Vampi. », « AM (≈ 19 PV) », « (+ DE 2PA) ». |
| 0.99.0 | 2026-11-09 | Analyse tactique du monstre : nouveau design en carte sombre (en-tête avec « Recalculer », colonne gauche Infos monstre + Chronomètre en lignes libellé/valeur, colonne droite plan de finition en cartes vertes / rouges / grises). |
| 0.99.1 | 2026-11-09 | Analyse tactique : retour à la charte graphique du jeu (parchemin, bordure brune, Trebuchet 12 px, titres bordeaux) en gardant la mise en page deux colonnes + cartes ; caractères spéciaux corrigés (script entièrement en \\uXXXX, plus d'accents cassés)). |
| 0.99.2 | 2026-11-09 | Analyse tactique : bloc « Chronomètre » renommé « Infos DLA monstre ». |
| 0.99.3 | 2026-11-09 | Analyse tactique : bouton « 📲 WhatsApp » (avec confirmation) qui envoie le plan de finition dans le groupe ; le message est recalculé côté serveur (notif/plan_whatsapp.php). |
| 0.99.4 | 2026-11-09 | Bouton WhatsApp du plan : numéro du troll lu aussi dans la mémoire du navigateur (la fiche d'un monstre ne le contient pas toujours). |
| 1.0.0 | 2026-11-09 | Plan de finition : interrupteur « Ignorer % de réussite et résistance » (2 plans calculés) ; frappes cliquables (retirer / ajouter, ordre = ordre des clics, AM automatique) avec chance de tuer recalculée par le serveur ; le message WhatsApp suit exactement la sélection et le mode choisis. |
| 1.0.1 | 2026-11-09 | Plan de finition : plan « parfait » par défaut (sorts réussis, jamais résistés) ; la case à cocher active la prise en compte des % de réussite et du seuil de résistance ; Hypnotisme proposé comme frappe cliquable quand Killdray est en place. |
| 1.0.2 | 2026-11-09 | Plan de finition : dégâts moyens subis par le monstre après armure affichés à côté de chaque frappe (« Vampi. ≈105 ») dans les deux modes ; armure retirée = magique pour un sort, physique + magique pour une compétence. |
| 1.0.3 | 2026-11-09 | Faiblesse Passagère : correction de la lecture de la cible (le nom pouvait inclure le menu de la page, ex. « tyhall - Accueil Refresh… » ) ; l’article doit désormais être un mot entier. |
| 1.1.0 | 2026-11-10 | Compétence Lancer de Potions : potion, jets (compétence et lancer), cible touchée, effet et durée, PA lus dans la page de résultat et envoyés dans le groupe WhatsApp (type `potion`). |
| 1.1.1 | 2026-11-10 | Plan de finition : « trop loin » exprimé en cases / niveaux (au lieu de « pas »). |
| 1.1.2 | 2026-11-10 | Fiche monstre : l'Aggro (dernière cible visée par le monstre, lue dans ses événements) est affichée tout en bas de « Infos monstre » de l'Analyse tactique, quand elle est connue (plus de boîte séparée). |
| 1.1.3 | 2026-11-12 | Fiche monstre : suppression de l'encadré « ⚔️ Aggro » (la donnée reste dans « Infos monstre » de l'Analyse tactique). |
| 1.1.4 | 2026-11-13 | Plan de finition « parfait » : avec l’Hypnotisme en place, toutes les frappes sont critiques ; sans Hypnotisme, si un finisseur a plus de 60 % de chances de critique, seuls les dégâts critiques sont comptés (mention dans l’info-bulle et la note du plan). |
| 1.2.0 | 2026-11-13 | Ma vue : bouton « 📲 Cumuls du groupe » (option « vue_cumuls ») : aperçu puis, après confirmation, envoi WhatsApp des heures de cumul des trolls du groupe ToD (cumul = DLA si au moins 4 PA avant la DLA, sinon DLA + durée du tour ; DLA passée : DLA suivante), avec en option un troll « trigger » : PA de chacun à l’heure de son cumul, « +AM » pour un Kastar. Serveur : `notif/cumuls_whatsapp.php`. |
| 1.2.1 | 2026-11-13 | Bouton « 📲 Cumuls » : placé dans le titre du bloc Trolls (à côté de Filtre / Envoyer... / Copier) et plus compact ; texte du bouton et de la fenêtre en séquences \\uXXXX (le « 📲 » s’affichait en caractères illisibles) ; le clic ne replie plus le bloc. |
| 1.2.2 | 2026-11-13 | Plan de finition : quand l’Hypnotisme fait partie du plan, les dégâts « ≈ » affichés sur chaque frappe sont ceux calculés AVEC l’Hypnotisme (en plan parfait : critiques) au lieu de ceux sans Hypnotisme ; la liste « Ajouter » et les info-bulles suivent. |
| 1.3.0 | 2026-11-16 | Passage de niveau en s'entraînant (« Vous êtes de plus passé au niveau X », mouche apprivoisée comprise) lu sur la page de résultat et envoyé dans le groupe WhatsApp (`notif/niveau_whatsapp.php`, option « notif_whatsapp »). Les entraînements sans passage de niveau ne déclenchent rien. |
| 2.0.0 | 2026-11-18 | Sécurité : porte de connexion non contournable (URL `PlayStart2.php/…`, `as_Login` en double ou encodé refusés), badge signé posé à la connexion et exigé sur toutes les pages du jeu, relais `/_mhx/api/` vers le site mh (la surcouche n'appelle plus mh.percolouco.com en direct, le troll vient du badge), plus aucune adresse de joueur transmise à MH, plus de DNS 8.8.8.8, en-têtes Referrer-Policy / X-Frame-Options. **À revert avec le commit du même jour du dépôt mh.** |
| 2.1.0 | 2026-11-18 | Cookie de session MH (`PHPSESSID`) passé en HttpOnly / Secure / SameSite=Lax (`proxy_cookie_flags`) : illisible par JavaScript ; image nginx 1.27 (avril 2025) -> **nginx:1.30-alpine** (stable, njs 1.0). |
| 2.2.0 | 2026-11-19 | Page Événements perso du troll (Play.php) : mêmes phrases détaillées que sur la page monstre (combats, sorts, compétences, pouvoirs), pour le troll connecté, avec ⇄ pour revenir à la phrase du jeu. Les PV d'une attaque portée sont les PV réellement perdus après armure (« il ne perdra que N points de vie »). |
| 2.2.1 | 2026-11-19 | Événements (pages monstre / troll / Événements perso) : les lignes MORT affichent le détail de l'attaque mortelle tiré du mail (jets, dégâts, PV soin, mention « interposé » quand un autre monstre a pris le coup). |
| 2.2.2 | 2026-11-20 | Compétence Frénésie : les 2 frappes (« Votre première / seconde Attaque ») sont lues et envoyées dans le groupe WhatsApp (dégâts, PV perdus après armure, esquive de chaque frappe, une seule ligne « PV restants » cumulée). |
| 2.3.0 | 2026-11-20 | Page Ordres, bloc Trésors : si la vue de l'IT (mise à jour par l'IT ou par Ma vue) est plus récente que la dernière vue de Ma vue, la liste (et les positions des gowaps / trolls du filtre « Personne sur la case ») vient de l'IT, sans bouton ; nom réel et icône de Ma vue gardés pour les trésors connus, trésors hors zone de l'IT conservés. Le bandeau indique « vue de l'IT du … ». |
| 2.3.1 | 2026-11-20 | Ma vue, Gestion de la chasse : les dates « vu le » / « observé le » (UTC côté serveur) sont affichées en heure locale (décalage d’une heure corrigé). |
| 2.3.2 | 2026-11-21 | Plan de finition : avertissement « cumul perdu … décaler sa DLA à la main » affiché sous la ligne du troll concerné. |
| 2.3.3 | 2026-11-21 | Plan de finition : plan « possible » (75 à 90 %) et « meilleur essai » (< 75 %) signalés dans le titre de la carte ; plan « Maintenant » masqué sous 10 %. |
| 2.3.4 | 2026-11-21 | Plan de finition : carte « Plan possible (75 à 90 %) » ajoutée avant le « Meilleur moment » quand un plan faisable existe plus tard. |
| 2.3.5 | 2026-11-21 | Plan de finition : « Coup de Butoir » abrégé en CDB ; pas de bouton « Ajouter » pour une frappe à moins de 10 % de chances de toucher ou moins de 5 dégâts (hypnotisme compris). |
| 2.4.0 | 2026-11-30 | Kiki Meter : ligne « Critiques / attaque » (attaques critiques sur le total des attaques faites, reprise de tout l'historique des mails de combat depuis janvier  ; chaque troll compté séparément). |
| 2.4.1 | 2026-11-30 | Kiki Meter : ligne « Esquivées / attaque » (attaques esquivées par la cible, esquives parfaites comprises, sur tout l'historique des mails de combat). |
| 2.5.0 | 2026-12-03 | Hypnotisme : fin automatique du statut. Le prochain tour estimé du monstre (durée de la CDM si la fiche a été ouverte, sinon historique) est stocké sur le serveur ; à ± 30 min de ce tour la ligne passe en violet clair (il a peut-être déjà réactivé son tour), au-delà le statut disparaît sans attendre que le monstre rejoue. |
| 2.5.1 | 2026-12-03 | Toutes les heures affichées sont en heure de Paris (heure d’été comprise), quel que soit le fuseau du navigateur : DLA des suivants et du monstre (Infos DLA, Rejoue, Cumul), prochaine DLA et cumul des trolls, « vu le » de la chasse, « relevé le » du poids porté, vue des trésors. Les dates serveur (UTC) sont converties, la date de la CdM du plan de finition est renvoyée en heure de Paris par le serveur. |
| 2.5.2 | 2026-12-03 | Message bot « RotoBaffe » : les deux attaques sont lues (« Votre deuxième Attaque » reconnu comme la seconde de Frénésie) ; nom de la compétence tiré de « VOTRE ROTOBAFFE EST MAINTENANT TERMINÉE » si le titre manque. |
| 2.6.0 | 2026-12-08 | Proxy du forum MH (`mh2.forum.nas.percolouco.com` -> `www.mountyhall.com`, liens du jeu réécrits) ; le troll qui joue est lu dans le lien du menu (`PJView.php?ai_IDPJ=`) et non plus le numéro de connexion ; encart rouge « familier à 10 PV ou moins » à la connexion. |
| 2.7.0 | 2026-12-08 | Page Événements de l'interface de jeu (`Play_evenement.php`) : mêmes détails de frappes, sorts et CdM que sur `PJView_Events.php` (troll joueur pris dans le menu). |
| 2.7.1 | 2026-12-08 | Troll qui joue : lu d'abord dans le `<span id="id" data-id>` de la nav de `Play.php`, puis le lien `PJView.php?ai_IDPJ=` du menu, puis le numéro de connexion (`data-idtroll`) ; badge rouge si aucun troll n'est trouvé (plus d'abandon silencieux). |
| 2.8.0 | 2026-12-09 | Venin Virulent (« provoque un Venin Virulent de N PV pour ses X prochains tours ») : lu dans le message bot, signalé dans le message WhatsApp, compté dans les PV restants du monstre et affiché dans ses événements. |
| 2.8.1 | 2026-12-09 | Venin Virulent : « pour son prochain tour » (1 tour) reconnu ; le venin n'est plus retiré à la frappe mais à chaque tour rejoué du monstre (PV restants, côté serveur MH), avec le décumul officiel (-33 % 2e, -60 % 3e, -75 % 4e, -85 % 5e, -90 % suivants). |
| 2.9.0 | 2026-12-09 | Plan de finition (fiche du monstre) : chaque plan a une case « Envoyer sur WhatsApp » ; seuls les plans cochés partent (par défaut le plan principal), le bouton indique le nombre de plans choisis et la confirmation les liste. |
| 2.9.1 | 2026-12-10 | Messages WhatsApp d'attaque par sortilège : ligne « 🛡️ Jet de résistance : J/N% ». |
| 2.9.2 | 2026-12-10 | Page d'accueil (TurnStart.php) et Ma vue : le troll qui joue est lu dans le titre « Bienvenue, Nom, sur… » (trolls du groupe) avant le numéro de connexion ; le profil (PV, PA, DLA, fatigue, bonus/malus) est enregistré pour le bon troll de la maisonnée (avant : pour le troll de connexion). |
| 2.10.0 | 2026-12-11 | **Suivi du forum MH** (affiché sur la page d'accueil et dans le cadre « Contenu » de Play.php, aux couleurs du jeu) : bouton « 🔔 Forum » dans le jeu (réponses reçues sur les sujets suivis par le groupe, liste des sujets, ajout par lien, retrait) ; option « Suivi du forum MH » dans Options. Côté relais forum (`mh2.forum…`) : `forum.js` injecté **uniquement** sur les pages de sujet et de rédaction (jamais sur les pages de connexion), bouton « 🔔 Suivre ce sujet » + suivi automatique quand on poste ; il ne lit aucun champ de formulaire (seuls ForumID/TopicID sont envoyés) ; relais `/_mhx/api/forum/suivre` limité à 30 requêtes/min. Le serveur relève les sujets toutes les 3 h ; seules les réponses de personnes hors du groupe alertent. |

# Rempart — Les Phares de Verdaille

Jeu **original** de tactique au tour par tour sur grille isométrique, jouable dans le navigateur sur ordinateur **et** sur mobile (tactile).

> L’archipel de Verdaille s’est éteint. La Rouille, une corruption mécanique, anime des golems de cuivre vert-de-gris au cœur de braise violette. Menez la **Compagnie de la Lanterne** à travers 10 missions pour rallumer les phares.

**Jouer :** https://yankamkevin.github.io/kevbastion/

## Le jeu

- **5 héros** aux rôles distincts, 3 compétences chacun (15 compétences au total) :
  Brune la Bastion (tank, repousse, provoque), Isko l’Éclaireur (tir à distance, zone), Maëlle l’Arcaniste des marées (magie, repousse, étourdit), Tobias l’Herboriste (soins, inspiration), Sacha la Lame-vent (mobilité, exécution).
- **La Rouille** : 6 types d’ennemis + objets (Rouillard, Arbalétrier, Chaudron, Sentinelle, Essaim volant, Colosse de Rouille en boss) avec une IA qui évalue chaque déplacement × compétence × cible.
- **10 missions** sur 5 îles avec des objectifs variés : anéantir, protéger le phare, atteindre le sommet, survivre, briser des noyaux, abattre le boss. Renforts, dialogues illustrés, 3 étoiles par mission.
- **Tactique lisible** : dégâts déterministes avec aperçu exact avant de confirmer, bonus de hauteur, encerclement, couvert de forêt, poussées contre les obstacles (choc + étourdissement), zone de menace de chaque ennemi.
- **Progression** : expérience et niveaux, améliorations au campement (vigueur, force, armure) payées en éclats, composition de l’escouade.
- 3 difficultés, vitesses d’animation, annulation du déplacement, reprise d’un combat en cours.
- **Accessible au clavier, à la manette et au doigt** : combat entièrement jouable au clavier grâce au curseur du plateau (flèches pour le promener, Entrée pour agir sur sa case : sélectionner, déplacer, viser, confirmer ; 1-3 compétences, Espace attendre, F fin du tour, Tab / Maj+Tab héros suivant / précédent, Z annuler le déplacement, Échap annuler ou ouvrir le menu). **Manette** (disposition standard) : croix ou stick = curseur, A agir, B annuler, X compétence suivante, Y attendre, Select fin du tour, gâchettes héros précédent / suivant, Start pause ; dans les menus la croix passe d’un bouton à l’autre (gauche / droite règlent volumes et listes), A valide, B revient en arrière comme le bouton retour d’Android (sans jamais quitter). Sur téléphone, toutes les actions du héros (compétences, Attendre, Annuler) restent visibles sans défiler, de 320 px de large au paysage ; fenêtres qui gardent le focus (Tab bouclé, Échap pour fermer, focus rendu), dialogues avançables à Entrée / Espace, contour de focus visible, cibles tactiles d’au moins 44 px (48 px pour les oriflammes des menus). Le menu de pause arrête vraiment la Rouille.
- **Revoir le combat** : depuis l’écran de bilan, le combat qui vient de se terminer est rejoué à l’identique, action par action, avec ses animations (sans rien changer à la campagne).

## Prise en main (grille top 10 du mobile)

- **Accueil à une seule oriflamme**, sous le pouce (centrée à 75 % de la hauteur, 56 px de haut) : « Tenir le rempart » la première fois, puis « Reprendre le combat » ou « Mission N ». Nouvelle partie, carte et options passent en fanions discrets.
- **Deux touchers avant de jouer** : « Tenir le rempart » lance directement la mission 1 (elle sert de tutoriel), « Passer » saute son dialogue.
- **Premier geste guidé** : une main fantôme désigne un héros puis la case où l’avancer ; le reste du plateau s’assombrit. On touche à travers la main. Une fois le premier geste fait, elle ne revient plus (drapeau `seenTutorial` de la sauvegarde). Les conseils (règles et touches du clavier) sont dans le menu de pause.
- **Couleurs** : chaque couleur qui porte une règle a aussi une forme (anneau de la Rouille en tirets, étoiles à gagner en creux) et reste distincte pour les trois daltonismes (ΔE ≥ 10, `tests/palette.test.ts`) ; textes à 4,5:1 au moins.
- **Bilan** : 8 titres de victoire qui varient, une phrase qui nomme la performance (« 3 ennemis abattus en 5 tours, sans perdre un héros. »), les éléments arrivent en file toutes les 300 ms (d’un coup en mouvement réduit), la prochaine récompense en dernier. La défaite dit pourquoi (héros à terre, phare tombé, temps écoulé) et « Réessayer » est le bouton principal.

## Appli Android

APK installable (Capacitor), plein écran, icône et écran de démarrage : Brune la Bastion devant le phare au coucher du soleil (illustrations du jeu). L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevbastion/releases/latest/download/kevbastion.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour, comme Échap : une fenêtre se ferme, un dialogue passe, en combat il annule la sélection puis ouvre la pause ; campement → carte → titre ; au titre, il quitte l’appli. Sur le bilan il ne fait rien (ses boutons décident de la suite).
- Quand l’appli passe derrière, la partie est enregistrée, le son se coupe et le combat attend en pause au retour.
- Tout est embarqué, polices comprises : l’appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : options, carte, campement, mission 1, Brune déplacée sur le plateau, pause, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevbastion` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Technique

| Sujet | Choix |
| --- | --- |
| Langage | TypeScript strict (`strict`, `noUncheckedIndexedAccess`), aucun `any` |
| Architecture | `core/` moteur pur sans DOM (grille, compétences, combat, phases, IA, progression, sauvegarde) · `data/` héros, ennemis, missions · `render/` rendu canvas isométrique · `battle/` contrôleur et animations · `ui/` écrans DOM · `platform/` stockage, gestes, crochet de test |
| Rendu | Canvas 2D isométrique, textures de cases pré-rendues, fond (illustration + vignettage) mis en cache hors écran, tri par profondeur, particules plafonnées, DPR limité à 2 avec budget de pixels, plein régime seulement pendant les animations (30 i/s au repos), boucle arrêtée quand l’onglet est caché |
| Sons | Synthèse WebAudio (aucun fichier audio à télécharger), musique générative par biome |
| Sauvegarde | Enveloppe versionnée `{game, version, savedAt, checksum, data}`, migrations successives (v1 → v2), assainissement champ par champ, copie de secours automatique, repli mémoire si `localStorage` est indisponible, sauvegarde du combat en cours à chaque tour |
| Mobile | Gestes unifiés (toucher, glisser, pincer), interface adaptée portrait/paysage, zones sûres, images WebP légères, rendu suspendu quand l’onglet est caché |
| Tests | Vitest : 340 tests unitaires avec **seuils de couverture bloquants** (moteur ≥ 97 % des lignes) (moteur, règles, IA, objectifs, sauvegarde du combat en cours, données des missions, aperçu, boucle d’affichage) dont un **bot qui termine toute la campagne** en facile et normal et un **rejeu déterministe** des 10 missions (journal d’actions → même état final, y compris après sauvegarde/reprise à mi-combat) · Playwright : parcours joués au doigt (mobile) et à la souris (bureau), **rejeu « Revoir le combat »** vérifié contre le combat original, **mesure automatisée du rendu** (coût du dessin et images par seconde en combat animé, processeur ralenti ×4 sur mobile, `perf.json` en artefact de CI) + **parcours complet des 10 missions par le bot à travers les vrais écrans** · **clavier et fenêtres** (focus, Échap, vraie pause) · **mission 1 gagnée au clavier seul** (curseur) · **manette simulée** (menus, options, combat, pause, retour) · **barre d’actions sur 7 tailles de téléphone** · **cibles tactiles ≥ 44 px** (portrait et paysage) · **grille top 10 du mobile** (`e2e/grille.spec.ts` : bouton d’accueil, touchers avant de jouer, premier geste guidé en moins de 10 s, contrastes, cibles, bilan en file) · **identité** (`e2e/identite.spec.ts` : verbe et entrées de l’accueil, police embarquée, oriflammes accessibles, HUD cousu, Rouille qui avance, mouvement réduit) · **captures de référence** de 10 écrans en bureau et mobile (`e2e/captures/`, tolérance 1 %) |
| CI | GitHub Actions bloquante : types → lint → tests + couverture → build → e2e → publication Pages |

```bash
npm install
npm run dev        # serveur de développement
npm run check      # types + lint + tests avec couverture + build
npm run e2e        # tests de bout en bout (Playwright ; PORT=5xxx pour changer de port)
npm run e2e -- visual --update-snapshots   # régénérer les captures de référence (puis relire les images)
```

## Décisions en attente

- **Export / import du journal de combat** (partager un rejeu entre appareils) : non fait, à décider (format, où le proposer dans l’interface).
- **Correspondance des boutons de la manette** (X compétences, Y attendre, Select fin du tour) et **touche F** pour finir le tour au clavier : choix par défaut, à confirmer.
- **Indication des commandes de la manette à l’écran** : rien n’est affiché aujourd’hui (les conseils du menu de pause ne parlent que du clavier sur ordinateur).

## Identité : tapisserie et bannières

L’interface est fabriquée avec ce dont parle le jeu : des étoffes et des bannières, que la Rouille ronge.

| Choix | Réalisation |
| --- | --- |
| Matière | Lin tissé (tentures, fiches, étiquettes), laine verte (galons, bannières de la Compagnie), laine rouille (ce qui touche à l’ennemi), coutures au fil brun. Trames en petits motifs SVG, aucune image ajoutée. |
| Lettrage | **Grenze Gotisch** (variable, latin et latin étendu, woff2 embarqués dans `src/fonts/`, licence OFL dans `src/fonts/GrenzeGotisch-OFL.txt`) pour les titres ; Nunito pour le texte courant. |
| Bouton | L’**oriflamme** : étoffe tenue par sa hampe, queue fendue. Sa petite sœur verticale, le **fanion**, pour les entrées discrètes et les compétences ; boutons à icône en écusson, portraits et missions en **écus** (`src/ui/habillage/ecu.ts`). |
| Verbe | « **Tenir le rempart** » à la place de « Jouer » (`src/core/title-menu.ts`). |
| Mouvement | La queue de l’oriflamme flotte, les franges se balancent, un pli de lumière traverse la tenture, et **la Rouille ronge les bords de l’écran** : son cadre s’avance pendant sa phase et gagne à chaque tour (`src/core/corrosion.ts`, `src/ui/habillage/rouille.ts`). Uniquement `transform` et `opacity`, aucune boucle par-dessus le plateau de combat ; tout est coupé en mouvement réduit, et aucun bouton ne bouge sous le doigt. |

Palette : vert tapisserie `#4E6B5A`, rouille `#B4532A`, lin `#E7DEC8`, brun noir `#2A2620` (plus une teinte foncée du vert et de la rouille pour porter du texte à 4,5:1). Feuilles de style : un fichier par composant dans `src/styles/`.

## Direction artistique

Illustrations peintes générées pour le jeu avec un « ADN » de style verrouillé (palette nuit / prune / or lanterne / ivoire / garance / sarcelle pour les héros, cuivre vert-de-gris et braise violette pour la Rouille). Les invites sont dans `art/`. `npm run art -- <dossier_png>` les détoure, recadre et convertit en WebP.

Œuvre originale : aucun personnage, nom ou élément visuel n’est repris d’un jeu existant.

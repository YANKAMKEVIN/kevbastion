#!/usr/bin/env bash
cd "$(dirname "$0")"; mkdir -p prompts; cd prompts
T="Fond avec une VRAIE TRANSPARENCE (canal alpha), aucun décor, aucun sol, aucune ombre portée au sol, aucun texte."
S="Format carré. L'élément SEUL, entièrement visible de la tête aux pieds avec une petite marge, centré. $T"
P="Format carré, portrait en buste, cadrage épaules et tête, regard vers le spectateur légèrement de trois quarts. Fond uni dégradé sombre bleu nuit (#141A2E) vers prune, avec une légère lueur de couleur derrière le personnage. Aucun texte."
cat > _ADN.txt <<EOF
PROJET : « Kevbastion », jeu ORIGINAL de tactique au tour par tour sur grille isométrique. Dans l'archipel de Verdaille, des îles de ruines moussues et de forêts dorées, la Rouille, une corruption mécanique, anime des golems de cuivre oxydé vert-de-gris dont le cœur est une braise violette. La Compagnie de la Lanterne, une petite escouade de héros, part rallumer les cinq phares de l'archipel. Œuvre ORIGINALE : ne reprends aucun personnage, logo, style signature ni élément d'un jeu, film ou dessin animé existant.

STYLE VERROUILLÉ (identique pour toutes les images du jeu) : illustration numérique peinte de jeu tactique premium, formes très lisibles et silhouettes fortes, contours nets légèrement sombres, aplats peints avec dégradés doux et fine texture de gouache, proportions héroïques stylisées (ni chibi ni réaliste, environ 6 têtes de haut), lumière chaude de fin d'après-midi. Palette : bleu nuit (#141A2E), prune (#3A2547), or lanterne (#F2B544), ivoire (#F4E8CF), rouge garance (#B8402F), sarcelle (#2E8C88). Les héros sont chauds (cuir, laiton, tissus garance et ivoire, éclats or). La Rouille est froide et corrodée : cuivre vert-de-gris (#5FA38A), bronze sombre, rivets, fissures luisantes violet braise (#B04BFF). Aucun texte, aucune lettre, aucun logo, aucune signature, aucun filigrane.
EOF
cat > titre.txt <<EOF
ILLUSTRATION D'ÉCRAN TITRE, format PAYSAGE 16:9, épique et accueillante. Au premier plan sur un promontoire de ruines moussues, la Compagnie de la Lanterne vue de dos et de trois quarts : une chevalière au grand bouclier, un archer encapuchonné, une mage aux rubans d'eau sarcelle, un herboriste avec une lanterne, une duelliste à deux lames. Ils regardent un archipel d'îles dorées au coucher du soleil, avec au loin un grand phare éteint. Dans la vallée en contrebas, des silhouettes de golems de cuivre vert-de-gris aux yeux violets. Ciel or et prune. Laisser le TIERS SUPÉRIEUR CENTRAL calme (ciel) pour poser le titre plus tard. Aucun texte.
EOF
cat > carte.txt <<EOF
CARTE DU MONDE illustrée, format PAYSAGE 16:9, vue de dessus légèrement inclinée, style carte peinte de jeu de stratégie premium : l'archipel de Verdaille sur une mer bleu-sarcelle, cinq îles distinctes : une île de forêt dorée et de ruines (ouest), une île de côte et de falaises blanches avec un village de pêcheurs (sud), une île de marais brumeux (centre), une île de forges corrodées vert-de-gris fumantes (est), une île haute et sombre avec une grande citadelle de cuivre rongée par la Rouille (nord). Sur chaque île un petit phare. Bordure décorative discrète de parchemin, rose des vents sans lettres. AUCUN texte, aucun nom écrit.
EOF
cat > camp.txt <<EOF
DÉCOR DE FOND format PAYSAGE 16:9 : le campement de la Compagnie la nuit dans une clairière de ruines : un feu de camp central, des tentes de toile garance et ivoire, une carte dépliée sur une caisse, des lanternes or suspendues, une forge portative, des étoiles et des lucioles. Composition calme, centre un peu dégagé (des panneaux d'interface seront posés dessus). Aucun personnage, aucun texte.
EOF
for b in "foret|une forêt dorée d'automne avec des arches de ruines moussues, des feuilles qui tombent et de la lumière dorée en rayons" "cote|une côte de falaises blanches, une mer sarcelle scintillante, des voiles au loin et un village de pêcheurs" "marais|un marais brumeux vert-bleu, des saules, des lanternes flottantes, des ruines englouties et une brume douce" "forge|des forges corrodées vert-de-gris, des cheminées fumantes, des tuyaux de cuivre, des lueurs violettes de braise sous un ciel orangé" "citadelle|une citadelle de cuivre rongée par la Rouille au sommet d'une île sombre, ciel d'orage prune traversé d'éclairs violets"; do
  id="${b%%|*}"; d="${b#*|}"
  cat > "fond_$id.txt" <<EOF
DÉCOR D'ARRIÈRE-PLAN DE COMBAT, format PAYSAGE 16:9, panorama lointain et un peu flou (profondeur de champ) : $d. Le CENTRE et le BAS de l'image sont plus sombres et peu détaillés car un plateau de jeu sera posé par-dessus ; l'intérêt visuel est sur les bords et le haut. Aucun personnage, aucun texte.
EOF
done
hero(){ # id | description
cat > "sprite_$1.txt" <<EOF
PERSONNAGE JOUABLE vu de TROIS QUARTS FACE, tourné vers la DROITE, debout en pose de combat prête, pieds visibles : $2 $S
EOF
cat > "portrait_$1.txt" <<EOF
PORTRAIT DE PERSONNAGE : $2 $P
EOF
}
hero brune "Brune, la Rempart : chevalière robuste d'une trentaine d'années, peau mate, cheveux auburn tressés courts, armure de plates de laiton et cuir sur tabard garance, grand bouclier rond de laiton orné d'une lanterne gravée, épée courte."
hero isko "Isko, l'Éclaireur : jeune archer élancé, cape à capuche sarcelle, gilet de cuir, carquois de flèches à empennage or, grand arc de bois clair, foulard ivoire, regard vif."
hero maelle "Maëlle, l'Arcaniste des marées : jeune mage à la peau sombre, longs cheveux bouclés noirs ornés de perles, robe ivoire et sarcelle, rubans d'eau lumineuse sarcelle qui tourbillonnent autour de ses mains, bâton de bois flotté à coquillage."
hero tobias "Tobias, l'Herboriste : homme âgé jovial à barbe grise, tablier de cuir couvert de fioles, sacoches d'herbes, grande lanterne or au bout d'un bâton noueux, chapeau de paille usé, manteau vert mousse."
hero sacha "Sacha, la Lame-vent : duelliste agile aux cheveux blancs courts, foulard garance qui flotte, veste légère ivoire et noire, deux lames courbes de laiton, posture basse et rapide."
foe(){ cat > "ennemi_$1.txt" <<EOF
ENNEMI de la Rouille vu de TROIS QUARTS FACE, tourné vers la GAUCHE, en pose menaçante, pieds ou base visibles : $2 $S
EOF
}
foe rouillard "le Rouillard, golem humanoïde trapu de cuivre oxydé vert-de-gris, gros poings de bronze rivetés, mousse et rouille sur les épaules, fissures et yeux luisants violet braise."
foe arbaletrier "l'Arbalétrier de cuivre, automate élancé et voûté de bronze vert-de-gris, une arbalète mécanique intégrée au bras droit, carreaux luisant violet, tête en forme de casque fendu avec un œil violet."
foe chaudron "le Chaudron, golem ventru en forme de marmite de cuivre corrodé sur trois pattes, gueule ouverte remplie de braise violette bouillonnante, cheminée qui fume."
foe sentinelle "la Sentinelle, grand golem massif de cuivre vert-de-gris en forme de tour avec un énorme bouclier-porte riveté, un seul œil violet, très lourd."
foe essaim "l'Essaim, trois petites créatures mécaniques volantes en forme de scarabées de cuivre vert-de-gris aux ailes de métal fin et yeux violets, groupées."
foe colosse "le Colosse de Rouille, boss gigantesque : golem colossal de cuivre et de bronze corrodés, couronne de tuyaux, cœur de braise violette béant dans la poitrine, chaînes, bras-marteau énorme, très impressionnant."
cat > portrait_colosse.txt <<EOF
PORTRAIT DE BOSS : le Colosse de Rouille, golem colossal de cuivre vert-de-gris et bronze, couronne de tuyaux, visage de masque riveté fendu, deux yeux violet braise, cœur de braise visible. $P
EOF
prop(){ cat > "deco_$1.txt" <<EOF
ÉLÉMENT DE DÉCOR pour plateau de jeu isométrique, vu de TROIS QUARTS DE DESSUS (vue isométrique à environ 30 degrés), qui tient sur UNE case : $2 $S
EOF
}
prop arbre "un arbre au feuillage doré d'automne, tronc tortueux, compact et rond, base de racines."
prop pin "un sapin sombre vert bleuté, compact, avec quelques pommes de pin."
prop rocher "un groupe de rochers gris clair moussus."
prop pilier "une colonne de ruine antique brisée en pierre ivoire avec du lierre."
prop caisse "une pile de deux caisses en bois et un tonneau cerclé de laiton."
prop cristal "un amas de cristaux violets de Rouille qui luisent, sur un socle de cuivre corrodé."
prop brasero "un brasero de laiton sur pied avec des flammes or."
prop tuyau "un enchevêtrement de tuyaux de cuivre vert-de-gris avec une vanne et de la vapeur."
prop phare "un petit phare de pierre ivoire et de laiton avec une lanterne or allumée au sommet."

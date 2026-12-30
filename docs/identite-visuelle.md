# Identité visuelle

> Piste « Ciel d'encre, verre poli » (#65, D105). Appliquée par #66, en clair et en sombre (le sombre suit le réglage du téléphone) ; #67 ajoute le choix du thème dans les Paramètres, qui l'emporte sur le téléphone (D107). Maquettes : `maquettes/identite-visuelle.html` (source, à ouvrir dans un navigateur), capture ci-dessous.

![Maquettes de l'accueil, d'une question et des statistiques, en clair puis en sombre](maquettes/identite-visuelle.png)

## Principes

- Fonds bleu ciel, très clairs, portant trois taches de couleur floues ; tuiles en verre translucide posées dessus, sans flou (D126).
- L'indigo de l'icône (D33) reste la couleur d'accent : boutons principaux, icônes, barres des graphiques.
- Dégradés et taches seulement sur le fond de l'écran ; jamais sur un bouton ni sur du texte (pas de texte en dégradé).
- Une palette sombre dédiée, pas une inversion : bleu nuit, verre fumé, accent bleu glacier.
- Effets discrets : ombres douces, transitions courtes, rien sous `prefers-reduced-motion`.
- Contraste du texte ≥ 4,5:1 (WCAG AA) dans les deux thèmes, sur chaque fond possible (voir « Contrastes »). Bordures des champs ≥ 3:1 (WCAG 1.4.11).

## Palette

Jetons du `@theme` Tailwind (`src/ui/style.css`). Les noms existants sont gardés ; les nouveaux sont marqués « nouveau ». Valeurs sombres écrites deux fois, à garder identiques : sous `prefers-color-scheme: dark` et pour le sombre choisi dans les Paramètres (`:root[data-theme='dark']`, D107).

| Jeton | Clair | Sombre | Rôle |
| --- | --- | --- | --- |
| `--color-surface` | `#f2f6fc` | `#0f1420` | Fond de l'écran, sous les taches |
| `--color-glow-sky` (nouveau) | `#c9defa` | `#19294a` | Tache bleu ciel |
| `--color-glow-lavender` (nouveau) | `#e2d6f8` | `#251d44` | Tache lavande |
| `--color-glow-teal` (nouveau) | `#d3eef4` | `#102e37` | Tache turquoise pâle |
| `--color-tile` (nouveau) | `rgb(255 255 255 / 0.55)` | `rgb(150 180 255 / 0.11)` | Fond translucide d'une tuile ; en sombre, un bleu froid au lieu du blanc à 7 %, qui remplace la saturation du flou retiré (D126) |
| `--color-tile-edge` (nouveau) | `rgb(255 255 255 / 0.8)` | `rgb(255 255 255 / 0.12)` | Liseré de 1 px d'une tuile |
| `--color-tile-solid` (nouveau) | `#f7f9fd` | `#1b2234` | Tuile opaque, quand la transparence est réduite |
| `--color-field` (nouveau) | `#ffffff` | `#182031` | Fond des champs et des boutons secondaires, opaque |
| `--color-ink` | `#172033` | `#e9eef7` | Texte |
| `--color-muted` | `#4b5770` | `#b4bfd2` | Texte secondaire (compteur, dates, légendes) |
| `--color-accent` | `#1e3a5f` | `#a9c8f0` | Bouton principal, icônes, barres, liens |
| `--color-on-accent` | `#ffffff` | `#0f2038` | Texte sur l'accent et sur les rubans (couleurs des facettes) |
| `--color-shadow` (nouveau) | `rgb(30 58 95 / 0.12)` | `rgb(0 0 0 / 0.5)` | Couleur de `--shadow-soft` : le thème sombre ne redéfinit que la couleur |
| `--color-border` | `#6b7a95` | `#8593ae` | Bordure des champs et des boutons secondaires, barre à zéro ; à 50 % d'opacité, lignes de repère des graphiques (D112) |
| `--color-selected` | `#dce6f3` | `#24314a` | Icône de l'écran ouvert |
| `--color-success` | `#155c33` | `#8fd6a6` | Verdict juste |
| `--color-error` | `#a3261b` | `#ffaca2` | Verdict faux, messages d'erreur, champ invalide |
| `--color-facet-meaning` (nouveau, D125) | `#e11d48` | `#fb7185` | Sens des kanji (framboise) : anneau « Kanji » de la complétion par type, ruban d'un kanji |
| `--color-facet-fr-jp` (nouveau, D125) | `#0369a1` | `#38bdf8` | Mot du français vers le japonais (bleu ciel) : anneau « FR → JP », ruban d'une carte `fr_jp` |
| `--color-facet-reading` (nouveau, D125) | `#1d4ed8` | `#60a5fa` | Lecture d'un mot (bleu) : anneau « Lecture », ruban d'une carte `reading` |
| `--color-facet-jp-fr` (nouveau, D125) | `#4338ca` | `#a5b4fc` | Mot du japonais vers le français (indigo) : anneau « JP → FR », ruban d'une carte `jp_fr` (et des fiches de la recherche) |
| `--color-new-ribbon` (nouveau, D130) | `#b8860b` | `#f2c230` | Ruban « Nouveau » d'une carte nouvelle, coin haut gauche (or sombre en clair, or vif en sombre) |
| `--color-on-new-ribbon` (nouveau, D130) | `#172033` | `#0f2038` | Texte du ruban « Nouveau » (l'encre du thème, pas le blanc) |
| `--color-jlpt-n5` (nouveau, D119) | `#1f8a4c` | `#4cc27a` | Anneau N5 de la complétion JLPT (vert) |
| `--color-jlpt-n4` (nouveau, D119) | `#2563c9` | `#6aa5ff` | Anneau N4 (bleu) |
| `--color-jlpt-n3` (nouveau, D119) | `#a87a00` | `#f2c230` | Anneau N3 (ambre en clair, le jaune pur y est illisible ; jaune en sombre) |
| `--color-jlpt-n2` (nouveau, D119) | `#d0590c` | `#ff9447` | Anneau N2 (orange) |
| `--color-jlpt-n1` (nouveau, D119) | `#c62828` | `#ff6b6b` | Anneau N1 (rouge) |
| `--color-jlpt-extra` (nouveau, D119) | `#1f2533` | `#c9d1e0` | Anneau « Extra », kanji sans niveau (noir en clair, argent en sombre : le noir y disparaît) |
| `--color-on-jlpt-n5` … `--color-on-jlpt-extra` (nouveau, D133) | N5 `#000`, N4 `#fff`, N3 `#000`, N2 `#000`, N1 `#fff`, Extra `#fff` | `#000` | Texte d'un carré de la grille JLPT sur la couleur pleine du niveau (kanji assimilé) |
| `--color-on-jlpt-75` (nouveau, D133) | `#000` | `#000` | Texte d'un carré à 75 % (kanji connu), N5 à N1 |
| `--color-on-jlpt-extra-75` (nouveau, D133) | `#fff` | `#000` | Texte d'un carré « Extra » à 75 % |
| `--color-on-jlpt-50` (nouveau, D133) | `#000` | `#fff` | Texte d'un carré à 50 % (kanji en cours), N5 à N1 |
| `--color-on-jlpt-extra-50` (nouveau, D133) | `#000` | `#000` | Texte d'un carré « Extra » à 50 % |
| `--color-on-facet-75` (nouveau, D142) | `#000` | `#000` | Texte d'un bouton de la grille d'un type à 75 % (élément connu) |
| `--color-on-facet-50` (nouveau, D142) | `#000` | `#fff` | Texte d'un bouton de la grille d'un type à 50 % (élément en cours) |

## Fond et taches

Le fond de l'écran est `--color-surface` avec trois dégradés radiaux, chacun d'une tache vers le transparent :

```css
radial-gradient(circle at 15% 62%, var(--color-glow-sky) 0, transparent 42%),
radial-gradient(circle at 90% 85%, var(--color-glow-lavender) 0, transparent 48%),
radial-gradient(circle at 80% 15%, var(--color-glow-teal) 0, transparent 40%),
var(--color-surface)
```

Les taches sont fixes par rapport à l'écran (un pseudo-élément `position: fixed` derrière le contenu ; pas de `background-attachment: fixed`, ignoré sur mobile) : le contenu qui défile passe dessus, et les taches glissent sous les tuiles translucides.

## Tuiles en verre

Une tuile (« Dernière note » et « Moyenne » de l'accueil et des statistiques, D109, D111, complétion JLPT et par type, graphiques, fiches des plus ratés, correction, haut de la question, groupes des Paramètres, D113) :

- fond `--color-tile`, liseré `1px solid var(--color-tile-edge)` ;
- pas de `backdrop-filter` (D126) : les taches se voient à travers la tuile et glissent sous elle au défilement, par simple composition ;
- rayon `--radius-tile`, ombre `--shadow-soft`.

Repli opaque (`--color-tile-solid`) sous `prefers-reduced-transparency: reduce` (variante Tailwind `transparency-reduce`). Sans flou, la tuile translucide est le cas par défaut : plus de condition `supports-backdrop-filter` (D126).

Code : le composant `AppTile` (`src/ui/shared/AppTile.vue`), une `section` par défaut ; `as` en change la balise ou le composant (lien `RouterLink` de la tuile « Les plus ratés », `ItemDetail` d'une fiche des plus ratés, dont le ruban reste ainsi dans le coin de la tuile ; de même pour la correction ; `fieldset` d'un groupe des Paramètres, sa `legend` flottante pour rester dans la tuile, D113). Sur la question, le ruban (`ItemRibbon`) est dans le coin de la tuile et le compteur « n / total » au centre. Le ruban dit « Kanji » ou « Vocabulaire » sur la couleur de la facette de l'élément (D125) : un kanji sur `--color-facet-meaning`, un mot sur celle de la facette posée ou montrée (une fiche de la recherche montre la carte `jp_fr`).

Une carte nouvelle (statut `new`) porte aussi un ruban or « Nouveau » dans le coin haut gauche de sa tuile, le miroir exact du ruban du type (même carré de 80 px, même rotation en sens inverse, `rounded-tl-tile`), `--color-new-ribbon` sous `--color-on-new-ribbon` (D130). Il est dans `ItemRibbon`, donc sur la question, la correction et les fiches de la recherche et des nouvelles cartes du jour ; le compteur « n / total » reste au centre. Les deux rubans ont des tailles fixes en px, texte de 12 px compris (`--text-ribbon`) : ils ne grandissent pas avec la taille du texte du téléphone, sans quoi ils se rejoignent à 200 % sur 320 px (D144).

Les champs et les boutons secondaires ne sont pas en verre : fond opaque `--color-field`, pour garder un contraste fixe sous le texte saisi.

## Formes et ombres

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--radius-control` (nouveau) | `0.75rem` | Boutons, champs, icônes de l'en-tête |
| `--radius-tile` (nouveau) | `1.25rem` | Tuiles |
| `--shadow-soft` (nouveau), clair | `0 4px 18px rgb(30 58 95 / 0.12)` | Tuiles, boutons |
| `--shadow-soft` (nouveau), sombre | `0 4px 18px rgb(0 0 0 / 0.5)` | Tuiles, boutons |

Boutons unis, sans dégradé : principal en `--color-accent` ; secondaire en `--color-field` avec une bordure `--color-border` de 2 px.

## Typographie

Inchangée : polices du système (`--font-sans: system-ui, sans-serif`) et pile japonaise `--font-ja` (Noto Sans CJK JP, Hiragino, Yu Gothic, Meiryo). Échelle de texte actuelle gardée. Titres d'écran en gras ; chiffres alignés en `tabular-nums` dans les scores et les statistiques.

## Effets

- Transitions de 150 ms (`ease-out`) sur le fond, la bordure et l'ombre des boutons et des icônes de l'en-tête.
- Bouton pressé : `scale(0.98)`.
- Changement d'écran : fondu de 150 ms (`animate-fade-in`), posé sur `main` pendant la pause de 350 ms de D43 (classe `settling`) : il démarre à chaque changement d'écran ou d'étape de la session, sans remonter le composant.
- Sous `prefers-reduced-motion: reduce` : aucune transition, aucun fondu, aucun `scale`.

## Icônes

- Icône de l'appli : inchangée (D33), le kanji 単 en blanc sur l'indigo `#1e3a5f`. `theme_color` du manifeste : `#1e3a5f` ; `background_color` (écran de démarrage) : `#f2f6fc`.
- Barre du navigateur : `<meta name="theme-color">` dans `index.html`, une par thème (`media`), à la couleur du fond : `#f2f6fc` en clair, `#0f1420` en sombre. Un thème choisi dans les Paramètres pointe leur `media` sur lui (D107). Elle prime sur le `theme_color` du manifeste une fois l'appli ouverte : la barre se fond dans l'écran au lieu d'un bandeau indigo.
- Icônes de l'interface : SVG dessinés pour Tango (D84), trait de 2 px, extrémités et angles arrondis, `currentColor` en `--color-accent`. Pas de remplissage, pas de police ni de bibliothèque d'icônes.
- Icônes de l'en-tête (D84 amendée, #109) : dessin de 28 px dans une cible de 48 px, tailles fixes en px (seul le texte grandit avec la taille du texte), trait de 1,5 sur 24 aux extrémités arrondies : le même poids que la maison devant « Tango » (2 sur 24 dessinée à 20 px). Statistiques : trois barres arrondies, sans axes (`M5 20V10M12 20V4M19 20v-7`). Recherche (D120) : une loupe, cercle de rayon 6,5 centré en (10,5 ; 10,5) et manche `M15.25 15.25L20 20`, la même dans le bouton « Rechercher » du champ (dessin de 28 px sur l'accent).
- Les graphiques SVG (D99) prennent leurs couleurs dans les jetons : ils suivent le thème sans code de plus.
- Anneaux de la complétion JLPT (D119, D124) : un anneau par niveau, de la couleur de son jeton `--color-jlpt-*`, rempli depuis midi en trois teintes de cette couleur : kanji assimilés à 100 % d'opacité, connus à 75 %, en cours à 50 % ; le reste de l'anneau, non rempli, de la même couleur à 16 % d'opacité. Légende d'une ligne (passe à la ligne entre deux niveaux si le texte est agrandi) : pastille ronde de la couleur, niveau en `--color-muted`, taille `text-axis`.
- Anneaux de la complétion par type (D125) : le même dessin (`CompletionRings`, mêmes teintes, même trou de rayon 24, même écart de 3, même rayon extérieur de 135 sur 280), quatre anneaux de 25,5 d'épaisseur (au lieu de 16 pour les six niveaux JLPT) autour du centre vide, « Kanji », « FR → JP », « Lecture », « JP → FR », chacun de la couleur de son jeton `--color-facet-*`. Les deux tuiles toujours l'une sous l'autre, leurs dessins de même taille. Écart minimal entre deux entrées de légende : 4 px (`gap-x-1`), pour que « Kanji FR → JP Lecture JP → FR » tienne sur une ligne à 320 px.
- Pourcentage total au centre des anneaux (D141) : dans le trou des deux dessins, le nombre seul, sans `%`, en gras, couleur `--color-ink`, taille 20 en unités du `viewBox` de 280 (il suit la taille du dessin ; « 100 » tient dans le trou de 48). Contraste contre `--color-tile-solid` : 15,4:1 en clair, 13,6:1 en sombre.
- Lignes de repère des graphiques (D112) : trait de 1 px en `--color-border` à 50 % d'opacité, derrière les barres, pleines à 100 % et 50 % de la hauteur, pointillées (4 px, 3 px d'écart) à 25 % et 75 %, pleine à la base (D114) ; leurs valeurs en `--color-muted`, taille `text-axis`, à gauche du dessin.

## Contrastes

Deux vérifications.

1. Par calcul (formule WCAG, #65, refait avec les valeurs de #66), contre chaque fond possible : `--color-surface`, chaque tache pure, une tuile (55 % de blanc en clair ; 11 % de `rgb(150 180 255)` en sombre, D126, au lieu de 7 % de blanc) posée sur chacun de ces fonds, `--color-tile-solid` et `--color-field`. Minimum relevé :

| Couple | Clair | Sombre |
| --- | --- | --- |
| Texte | 11,8:1 | 9,8:1 |
| Texte secondaire | 5,2:1 | 6,2:1 |
| Accent comme texte | 8,3:1 | 6,7:1 |
| Erreur | 5,3:1 | 6,4:1 |
| Succès | 5,8:1 | 6,7:1 |
| Texte du bouton principal | 11,5:1 | 9,5:1 |
| Texte des rubans (D125) : sens / FR → JP / lecture / JP → FR | 4,7:1 / 5,9:1 / 6,7:1 / 7,9:1 | 6,1:1 / 7,6:1 / 6,4:1 / 8,2:1 |
| Texte du ruban « Nouveau » (D130) | 5,0:1 | 9,8:1 |
| Ruban « Nouveau » sur la tuile (1.4.11) | 2,8:1 | 6,9:1 |
| Bordure des champs (1.4.11) | 3,1:1 | 3,2:1 |
| Ligne de repère (bordure à 50 %) sur la tuile, D112 | 1,7:1 | 2,2:1 |
| Barre (accent / erreur) sur une ligne de repère, D112 | 5,0:1 / 3,8:1 | 3,8:1 / 3,6:1 |

Les lignes de repère restent volontairement pâles, sous 3:1 : elles aident à lire les barres sans s'y confondre ; leurs valeurs écrites (texte secondaire) et les sous-écrans portent l'information (D110, D112).

2. Sur le rendu (#66, refait par #126) : captures Playwright à 390 px de large (Chrome), pixels du fond lus dans les zones sans texte (marge intérieure des tuiles des statistiques et des plus ratés, fond de l'accueil et de la question), puis contraste de chaque couleur de texte contre le pixel le plus clair et le plus sombre relevé. Le flou et `saturate(140%)` éclaircissaient une tuile sombre posée sur une tache plus que le calcul ne le prévoyait : avec les premières taches sombres (`#1e3358`, `#2d2352`, `#143a44`), le texte secondaire tombait à 4,1:1. Les taches sombres ont été foncées d'environ 20 % et l'erreur sombre éclaircie (`#ff9b8f` → `#ffaca2`). Minimum mesuré ensuite (ligne « Tuiles, sombre » refaite par #126) :

| Fond | Texte | Secondaire | Accent | Erreur |
| --- | --- | --- | --- | --- |
| Tuiles, clair (statistiques, plus ratés, question, correction) | 11,4:1 | 5,1:1 | 8,1:1 | 5,2:1 |
| Fond de l'écran, clair | 11,9:1 | 5,3:1 | 8,4:1 | 5,4:1 |
| Tuiles, sombre (mêmes écrans, #126) | 10,0:1 | 6,3:1 | 6,8:1 | 6,5:1 |
| Fond de l'écran, sombre | 12,4:1 | 7,8:1 | 8,4:1 | 7,1:1 |

Tuile sans flou (#126, D126) : la ligne « Tuiles, sombre » vient d'un nouveau relevé, en clair et en sombre à 390 et 320 px (accueil, statistiques défilées sur toute leur hauteur, plus ratés, question et correction). Le même relevé sur `main` avant le retrait du flou donnait 10,2 / 6,4 / 6,9 / 6,6:1 : la tuile sans flou perd au plus 0,2. L'ancien minimum de #66 (7,5 / 4,7 / 5,1 / 4,9:1) comptait des pixels plus clairs, sans doute le liseré ou le halo du flou au bord, que ce relevé ne lit pas : il reste à au moins 4 px du bord, là où le texte ne va jamais. Le clair et le fond de l'écran n'ont pas changé (même rendu ; le relevé de #126 y est égal ou plus haut, les lignes de #66 sont gardées).

Anneaux de la complétion JLPT (#91, D119), mêmes captures à 390 et 320 px : pixels de la tuile « Complétion JLPT » lus dans sa marge intérieure à gauche et à droite et dans les coins du dessin, hors des anneaux ; contraste de chaque couleur d'anneau contre le pixel le plus clair et le plus sombre (WCAG 1.4.11, au moins 3:1). Contre la piste pâle du même anneau (sa couleur à 16 % sur ces pixels, calculée), la partie remplie se lit aussi, sans seuil exigé : l'ordre des anneaux et la légende nomment les niveaux, le sous-écran porte les valeurs. Minimum :

| Anneau | Clair, sur la tuile | Clair, sur sa piste | Sombre, sur la tuile | Sombre, sur sa piste |
| --- | --- | --- | --- | --- |
| N5 | 3,9:1 | 3,2:1 | 5,3:1 | 4,0:1 |
| N4 | 5,0:1 | 4,0:1 | 4,8:1 | 3,7:1 |
| N3 | 3,4:1 | 2,9:1 | 7,1:1 | 5,1:1 |
| N2 | 3,6:1 | 3,0:1 | 5,5:1 | 4,3:1 |
| N1 | 5,0:1 | 3,9:1 | 4,3:1 | 3,6:1 |
| Extra | 13,5:1 | 9,9:1 | 7,8:1 | 5,3:1 |

Teintes des anneaux (#122, D124), mêmes captures à 390 et 320 px et mêmes pixels de la tuile : couleur de l'anneau à 75 % (connus) et à 50 % (en cours) composée sur le pixel le plus clair et le plus sombre, contraste contre ce pixel ; valeurs recoupées par les pixels lus au milieu de chaque teinte (égaux ou un peu plus élevés). Écart entre deux teintes voisines (75 % contre 100 %, 50 % contre 75 %), lu sur le rendu : de 1,3:1 à 1,5:1 (Extra en clair : 1,9:1). Minimum :

| Anneau | Clair, 75 % | Clair, 50 % | Sombre, 75 % | Sombre, 50 % |
| --- | --- | --- | --- | --- |
| N5 | 2,7:1 | 1,9:1 | 3,7:1 | 2,5:1 |
| N4 | 3,2:1 | 2,1:1 | 3,4:1 | 2,3:1 |
| N3 | 2,5:1 | 1,8:1 | 4,7:1 | 2,9:1 |
| N2 | 2,7:1 | 1,9:1 | 3,7:1 | 2,4:1 |
| N1 | 3,6:1 | 2,3:1 | 3,0:1 | 2,0:1 |
| Extra | 6,4:1 | 3,0:1 | 5,1:1 | 3,2:1 |

Sous 3:1, couleurs inchangées : le dessin est masqué aux lecteurs d'écran, et le tableau du sous-écran porte le détail de chaque teinte (complétés, dont assimilés ; en cours) : l'alternative textuelle est complète ; la teinte pleine garde au moins 3:1 (D124).

Anneaux de la complétion par type (#124, D125), même méthode : captures à 390 et 320 px, en clair et en sombre, données réalistes (en cours, connus et assimilés sur chaque facette) ; pixels de la tuile « Complétion par type » lus dans sa marge intérieure à gauche et à droite et dans les coins du dessin ; contraste de la couleur pleine, et de la couleur à 75 % et 50 % composée sur ces pixels, contre le pixel le plus clair et le plus sombre ; piste calculée (16 %). Écart entre deux teintes voisines : de 1,3:1 à 1,7:1. Valeurs de l'issue gardées, aucune retouche de clarté. Minimum :

| Anneau | Clair, sur la tuile | Clair, sur sa piste | Clair, 75 % | Clair, 50 % | Sombre, sur la tuile | Sombre, sur sa piste | Sombre, 75 % | Sombre, 50 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kanji | 4,0:1 | 3,2:1 | 3,1:1 | 2,1:1 | 4,3:1 | 3,6:1 | 3,0:1 | 2,0:1 |
| FR → JP | 5,1:1 | 4,1:1 | 3,3:1 | 2,1:1 | 5,4:1 | 4,0:1 | 3,8:1 | 2,5:1 |
| Lecture | 5,8:1 | 4,6:1 | 3,6:1 | 2,2:1 | 4,6:1 | 3,5:1 | 3,3:1 | 2,3:1 |
| JP → FR | 6,8:1 | 5,3:1 | 4,0:1 | 2,3:1 | 5,8:1 | 4,3:1 | 4,0:1 | 2,6:1 |

Texte du ruban (`--color-on-accent`) sur chaque couleur, fond opaque, calculé : au moins 4,7:1 (framboise en clair), voir le tableau du calcul ci-dessus. Teintes à 50 % sous 3:1 : comme pour JLPT, le tableau du sous-écran porte tout (D124).

Tuile sans flou (#126, D126) : les trois tableaux des anneaux ont été refaits sur le rendu de la tuile teintée, même méthode, mêmes écrans ; colonnes sombres mises à jour (au plus 0,1 de moins qu'avant), colonnes claires inchangées (même rendu). Toute couleur pleine garde au moins 3:1 sur la tuile (minimum en sombre : N1 et Kanji, 4,3:1 ; en clair : N3, 3,4:1). Le texte des rubans est posé sur leur couleur opaque : il ne dépend pas de la tuile.

Ruban « Nouveau » (#138, D130), mêmes captures à 390 et 320 px en clair et en sombre (question, correction, fiche des nouvelles cartes du jour, recherche) : couleur de fond du ruban et pixel le plus sombre de son texte lus sur le rendu, puis contraste du fond du ruban contre trois pixels de la tuile à son coin. Texte : 5,0:1 en clair (valeur du calcul, rendu identique), au moins 11,1:1 en sombre sur le rendu (le calcul, 9,8:1, reste la valeur garantie : les pixels du texte lissé sont un peu plus sombres que le jeton). Ruban contre la tuile : de 3,1:1 à 3,2:1 en clair sur le rendu (2,8:1 à 3,1:1 au calcul, sur la tuile posée sur chaque tache pure), de 8,3:1 à 9,1:1 en sombre. L'or clair `#b8860b` est donc juste à 3:1 contre la tuile : accepté par l'utilisateur sur captures, parce que le mot « Nouveau » porte l'information et que le ruban n'est qu'un repère de plus (WCAG 1.4.11 ne vise que les composants qui seuls portent l'information). Un or plus clair (`#c8960f`) gagne en lisibilité du texte mais perd ce contraste ; l'ambre N3 (`#a87a00`) ne donne que 4,2:1 sous le texte. Pas de collision avec le ruban ni avec le compteur « n / total » (testés avec un compteur « 199 / 200 » et une longue traduction sur la question, et le mot インターネット sur une fiche, à 320 px).

Carrés de la grille JLPT (#142, D133), par calcul : chaque carré est posé sur `--color-tile-solid`, opaque, puis peint de la couleur du niveau à 100, 75, 50 ou 16 % ; contraste de son texte contre ce mélange. Sur la tuile translucide, le fond dépendrait de la tache dessous et N3 à 50 % en sombre n'atteint 4,5:1 avec aucun texte (noir : 4,47:1 au pire) ; d'où le fond opaque. Le texte vient des jetons `--color-on-jlpt-*` (noir ou blanc, le mieux placé), `--color-ink` à 16 %. Minimum (toujours au moins 4,5:1) :

| Niveau | Clair 100 % | Clair 75 % | Clair 50 % | Clair 16 % | Sombre 100 % | Sombre 75 % | Sombre 50 % | Sombre 16 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| N5 | 4,8:1 | 7,1:1 | 10,3:1 | 12,7:1 | 9,3:1 | 6,0:1 | 5,7:1 | 10,1:1 |
| N4 | 5,7:1 | 6,0:1 | 9,3:1 | 12,3:1 | 8,4:1 | 5,6:1 | 6,0:1 | 10,2:1 |
| N3 | 5,4:1 | 7,8:1 | 11,0:1 | 12,9:1 | 12,5:1 | 7,8:1 | 4,7:1 | 9,6:1 |
| N2 | 5,1:1 | 7,2:1 | 10,3:1 | 12,6:1 | 9,6:1 | 6,1:1 | 5,7:1 | 10,2:1 |
| N1 | 5,6:1 | 5,4:1 | 8,6:1 | 12,0:1 | 7,6:1 | 5,0:1 | 6,7:1 | 10,8:1 |
| Extra | 15,3:1 | 6,9:1 | 6,5:1 | 11,3:1 | 13,7:1 | 8,5:1 | 4,8:1 | 9,2:1 |

Pas de relevé sur le rendu : le fond des carrés est opaque, le calcul est exact (captures à 390 et 320 px, clair et sombre, vérifiées à l'œil).

Boutons de la grille d'un type (#167, D142), même calcul sur `--color-tile-solid` avec la couleur de la facette. Texte : `--color-on-accent` sur la couleur pleine (blanc en clair, `#0f2038` en sombre), `--color-on-facet-75`, `--color-on-facet-50`, `--color-ink` à 16 %. Minimum (toujours au moins 4,5:1) :

| Facette | Clair 100 % | Clair 75 % | Clair 50 % | Clair 16 % | Sombre 100 % | Sombre 75 % | Sombre 50 % | Sombre 16 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kanji | 4,7:1 | 5,9:1 | 8,8:1 | 12,0:1 | 6,1:1 | 5,1:1 | 6,5:1 | 10,7:1 |
| FR → JP | 5,9:1 | 5,7:1 | 9,1:1 | 12,2:1 | 7,6:1 | 6,3:1 | 5,5:1 | 10,0:1 |
| Lecture | 6,7:1 | 5,2:1 | 8,6:1 | 12,1:1 | 6,4:1 | 5,5:1 | 6,1:1 | 10,3:1 |
| JP → FR | 7,9:1 | 4,7:1 | 8,1:1 | 11,9:1 | 8,2:1 | 6,8:1 | 5,2:1 | 9,7:1 |

Une nouvelle couleur de texte ou de tache, ou un nouveau fond de tuile, refait les deux vérifications.

## Écarté

- Pistes Sakura (rose et prune) et Matcha (vert thé) : l'indigo de l'icône (D33) donne déjà l'identité ; Ciel d'encre le garde.
- Dégradé linéaire visible sur le fond et les tuiles (piste C1) : choix de l'utilisateur pour le verre poli.
- Dégradés sur les boutons, texte en dégradé, lueurs ou néons.
- Une police web (Noto Sans JP, environ 1 Mo à précacher) : les polices du système suffisent et s'affichent sans attente.
- Une palette sombre obtenue par inversion.
- Champs en verre : le contraste du texte saisi dépendrait du fond.
- Flou d'arrière-plan des tuiles (`backdrop-filter`, retiré par #126, D126) : à peine visible sur des taches douces, recalculé à chaque image du défilement.
- Animations longues (plus de 200 ms), parallaxe, effets au défilement.

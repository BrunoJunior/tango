# Identité visuelle

> Piste « Ciel d'encre, verre poli » (#65, D105). Appliquée par #66, en clair et en sombre (le sombre suit le réglage du téléphone) ; #67 ajoute le choix du thème dans les Paramètres. Maquettes : `maquettes/identite-visuelle.html` (source, à ouvrir dans un navigateur), capture ci-dessous.

![Maquettes de l'accueil, d'une question et des statistiques, en clair puis en sombre](maquettes/identite-visuelle.png)

## Principes

- Fonds bleu ciel, très clairs, portant trois taches de couleur floues ; tuiles en verre dépoli posées dessus.
- L'indigo de l'icône (D33) reste la couleur d'accent : boutons principaux, icônes, barres des graphiques.
- Dégradés et taches seulement sur le fond de l'écran ; jamais sur un bouton ni sur du texte (pas de texte en dégradé).
- Une palette sombre dédiée, pas une inversion : bleu nuit, verre fumé, accent bleu glacier.
- Effets discrets : ombres douces, transitions courtes, rien sous `prefers-reduced-motion`.
- Contraste du texte ≥ 4,5:1 (WCAG AA) dans les deux thèmes, sur chaque fond possible (voir « Contrastes »). Bordures des champs ≥ 3:1 (WCAG 1.4.11).

## Palette

Jetons du `@theme` Tailwind (`src/ui/style.css`). Les noms existants sont gardés ; les nouveaux sont marqués « nouveau ».

| Jeton | Clair | Sombre | Rôle |
| --- | --- | --- | --- |
| `--color-surface` | `#f2f6fc` | `#0f1420` | Fond de l'écran, sous les taches |
| `--color-glow-sky` (nouveau) | `#c9defa` | `#1e3358` | Tache bleu ciel |
| `--color-glow-lavender` (nouveau) | `#e2d6f8` | `#2d2352` | Tache lavande |
| `--color-glow-teal` (nouveau) | `#d3eef4` | `#143a44` | Tache turquoise pâle |
| `--color-tile` (nouveau) | `rgb(255 255 255 / 0.55)` | `rgb(255 255 255 / 0.07)` | Fond translucide d'une tuile |
| `--color-tile-edge` (nouveau) | `rgb(255 255 255 / 0.8)` | `rgb(255 255 255 / 0.12)` | Liseré de 1 px d'une tuile |
| `--color-tile-solid` (nouveau) | `#f7f9fd` | `#1b2234` | Tuile opaque, quand la transparence est réduite ou que le flou n'existe pas |
| `--color-field` (nouveau) | `#ffffff` | `#182031` | Fond des champs et des boutons secondaires, opaque |
| `--color-ink` | `#172033` | `#e9eef7` | Texte |
| `--color-muted` | `#4b5770` | `#b4bfd2` | Texte secondaire (compteur, dates, légendes) |
| `--color-accent` | `#1e3a5f` | `#a9c8f0` | Bouton principal, icônes, barres, liens |
| `--color-on-accent` | `#ffffff` | `#0f2038` | Texte sur l'accent et sur les rubans |
| `--color-border` | `#6b7a95` | `#8593ae` | Bordure des champs et des boutons secondaires, barre à zéro |
| `--color-selected` | `#dce6f3` | `#24314a` | Icône de l'écran ouvert, piste des barres de progression |
| `--color-success` | `#155c33` | `#8fd6a6` | Verdict juste |
| `--color-error` | `#a3261b` | `#ff9b8f` | Verdict faux, messages d'erreur, champ invalide |
| `--color-ribbon-kanji` | `#5b3a8c` | `#cdb8f2` | Ruban « Kanji » (D98) |
| `--color-ribbon-word` | `#0f5f66` | `#8fd3d9` | Ruban « Vocabulaire » (D98) |

## Fond et taches

Le fond de l'écran est `--color-surface` avec trois dégradés radiaux, chacun d'une tache vers le transparent :

```css
radial-gradient(circle at 15% 62%, var(--color-glow-sky) 0, transparent 42%),
radial-gradient(circle at 90% 85%, var(--color-glow-lavender) 0, transparent 48%),
radial-gradient(circle at 80% 15%, var(--color-glow-teal) 0, transparent 40%),
var(--color-surface)
```

Les taches sont fixes par rapport à l'écran (un pseudo-élément `position: fixed` derrière le contenu ; pas de `background-attachment: fixed`, ignoré sur mobile) : le contenu qui défile passe dessus, ce qui rend le flou des tuiles visible.

## Tuiles en verre

Une tuile (score de l'accueil, niveaux JLPT, graphiques, fiches des plus ratés) :

- fond `--color-tile`, liseré `1px solid var(--color-tile-edge)` ;
- `backdrop-filter: blur(14px) saturate(140%)` ;
- rayon `--radius-tile`, ombre `--shadow-soft`.

Repli opaque (`--color-tile-solid`, sans flou) sous `prefers-reduced-transparency: reduce` et quand `backdrop-filter` n'est pas pris en charge (`@supports not`).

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
- Changement d'écran : fondu de 150 ms, compris dans la pause de 350 ms de D43.
- Sous `prefers-reduced-motion: reduce` : aucune transition, aucun fondu, aucun `scale`.

## Icônes

- Icône de l'appli : inchangée (D33), le kanji 単 en blanc sur l'indigo `#1e3a5f`. `theme_color` du manifeste : `#1e3a5f` ; `background_color` (écran de démarrage) : `#f2f6fc`.
- Icônes de l'interface : SVG dessinés pour Tango (D84), trait de 2 px, extrémités et angles arrondis, `currentColor` en `--color-accent`. Pas de remplissage, pas de police ni de bibliothèque d'icônes.
- Les graphiques SVG (D99) prennent leurs couleurs dans les jetons : ils suivent le thème sans code de plus.

## Contrastes

Vérifiés par calcul (formule WCAG) contre chaque fond possible : `--color-surface`, chaque tache pure, une tuile à 55 % (clair) ou 7 % (sombre) de blanc posée sur chacun de ces fonds, `--color-tile-solid` et `--color-field`. Minimum relevé :

| Couple | Clair | Sombre |
| --- | --- | --- |
| Texte | 11,8:1 | 8,5:1 |
| Texte secondaire | 5,2:1 | 5,3:1 |
| Accent comme texte | 8,3:1 | 5,8:1 |
| Erreur | 5,3:1 | 4,9:1 |
| Succès | 5,8:1 | 5,8:1 |
| Texte du bouton principal | 11,5:1 | 9,5:1 |
| Texte des rubans kanji / mot | 8,6:1 / 7,4:1 | 9,1:1 / 9,7:1 |
| Bordure des champs (1.4.11) | 3,1:1 | 3,2:1 |

Limite : le calcul suppose la tuile sur une couleur unie ; le flou mélange les taches, ce qui donne un fond entre deux valeurs déjà vérifiées. #66 le confirme sur les captures (axe ou contrôle manuel documenté).

## Écarté

- Pistes Sakura (rose et prune) et Matcha (vert thé) : l'indigo de l'icône (D33) donne déjà l'identité ; Ciel d'encre le garde.
- Dégradé linéaire visible sur le fond et les tuiles (piste C1) : choix de l'utilisateur pour le verre poli.
- Dégradés sur les boutons, texte en dégradé, lueurs ou néons.
- Une police web (Noto Sans JP, environ 1 Mo à précacher) : les polices du système suffisent et s'affichent sans attente.
- Une palette sombre obtenue par inversion.
- Champs en verre : le contraste du texte saisi dépendrait du fond.
- Animations longues (plus de 200 ms), parallaxe, effets au défilement.

# Réunion Armelle × Stéphanie : budget

11/12/2026. Stéphanie (cheffe de projet) arbitre les propositions d'Armelle (`02-propositions-armelle.md`) selon le temps de Bruno et le coût en tokens des agents.

**Verdict** : un lot de consolidation de 2 j (2,5 j au plus, ~750 k tokens), en 4 issues. Avec des agents, S ≈ 1-2 h et non ½ j.

## Chiffrage revu

Tokens Marcel + Rachid, en ordres de grandeur.

| ID | Armelle | Stéphanie | Tokens | Remarque |
| --- | --- | --- | --- | --- |
| SAUV-RAPPEL | S | 0,5 j | ~250 k | N en constante, sans réglage |
| DEPLOY-GARDE | S | 0,25 j | ~100 k | Moitié de #117 |
| LINT-COUCHES | S | 0,25 j | ~100 k | |
| CONTRAT-REF | S | 0,25 j | ~100 k | |
| BUILD-SHA | S | 0,25 j | ~100 k | |
| DOCS-CARTE | S/M | 0,5 j | ~200 k | Le gain vient surtout du grep sur Dxx dans `CLAUDE.md` (15 min) |
| DOCS-DECISIONS | M/L | 1-1,5 j | > 600 k | Risque de perdre des « pourquoi » |
| MAJ-BANDEAU | S | 0,5 j | | Touche le SW (D32) ; gain non mesuré |
| SAUV-FORMAT | M | 0,5 j, ~0 avec un réglage | | Avec le prochain réglage seulement |
| A11Y-115 / A11Y-114 | M / M | 1 j chacune | ~500 k | Déjà au sprint 9 |
| SECU-117 (reste) | S/M | 0,5 j | ~200 k | La CSP peut casser le SW ou Dexie : test e2e |
| PRONON-61 | S/M | 0,5 j | ~250 k | Pas de la consolidation |
| CI | S | 0,25 j | ~100 k | Redondant avec DEPLOY-GARDE |
| SESSION-DECOUPE | S | 0,25 j | ~100 k | En passant |
| FSRS-OPTIM | L | 3 j+ | > 1 M | |

## Lot retenu

| Ordre | Issue | Contenu | Effort |
| --- | --- | --- | --- |
| A | Docs : coût des agents | `CLAUDE.md` : grep sur Dxx, puis `technique.md` en carte | 0,5 j |
| B | Garde-fous de livraison | DEPLOY-GARDE + LINT-COUCHES + CONTRAT-REF, une PR | 0,75 j |
| C | Indicateur de build | SHA dans Paramètres | 0,25 j |
| D | Rappel de sauvegarde | N constant | 0,5 j |

- Total 2 j, marge 0,5 j.
- Marcel seul pour A, C et D ; Armelle d'abord pour B (forme des règles) ; Rachid relit tout.
- B sans `import type` depuis `domain/` ; D sans réglage ni notification.

## Reporté ou refusé

| ID | Sort | Raison |
| --- | --- | --- |
| DOCS-DECISIONS | Reporté | Le grep sur Dxx donne l'essentiel du gain |
| SAUV-FORMAT | Reporté | Avec le prochain réglage ; abandon des v1-v3 selon Bruno |
| MAJ-BANDEAU | Reporté | Après usage du SHA ; amende D32 |
| CI | Reporté | Redondant avec DEPLOY-GARDE pour un seul développeur |
| SESSION-DECOUPE | En passant | |
| PRONON-61 | Plus tard | Confort |
| FSRS-OPTIM | Reporté | L ; défauts corrects |
| CARDKEY, PREVISION, JS-SPLIT | Refusé | Pas de bug ; charge bornée par D127 ; gain marginal |

## Insertion dans le plan

- Ordre : A, B, C, D, puis #114, #115, reste de #117. Si le temps manque, D passe après #115.
- B protège les livraisons des issues d'accessibilité, A réduit leur coût, D protège les données.
- #117 scindée : sa partie « deploy » part dans B (commentaire sur #117, sans rien clore).
- Le lot rejoint le sprint 9 comme « ajouté en cours de sprint ».

## Décisions pour Bruno

1. Budget : 2 à 2,5 j avant #114 et #115 ? Sinon B et C seulement (1 j).
2. Fréquence du rappel de sauvegarde : 7, 14 ou 30 jours (Stéphanie propose 14).
3. Des exports en v1-v3 ? Sinon, suppression de ce code au prochain réglage (irréversible).
4. `decisions.md` : remanié plus tard, dans un sprint calme, ou jamais ?

# Propositions d'Armelle, après la réunion avec Rachid

11/12/2026. Liste à présenter à Stéphanie. S ≈ ½ j, M ≈ 1-2 j, L > 3 j (travail assisté par les agents).

Vérifications d'Armelle : le test de contrat manque bien (`parseKanjiList` et `parseWords` ne sont testés que sur des exemples) ; `frequencyRank` ne sert qu'au build (`kanji.ts:41`).

| ID | Quoi | Valeur | Effort | Risque si on ne fait rien | Priorité |
| --- | --- | --- | --- | --- | --- |
| SAUV-RAPPEL | Date du dernier export (`localStorage`), rappel sur l'accueil après N jours | Protège la seule copie de la progression | S | Téléphone perdu : tout est perdu | P1 |
| DEPLOY-GARDE | `deploy.sh` lance `npm test` et le lint ; refuse `main` ≠ `origin/main` (partie de #117) | Plus de publication avec des tests rouges | S | Régression en production | P1 |
| LINT-COUCHES | ESLint `no-restricted-imports` par couche | Les agents ne cassent plus l'architecture en silence | S | Dérive vue seulement en revue | P1 |
| DOCS-CARTE | `technique.md` en carte ; `CLAUDE.md` : grep sur `Dxx` au lieu de tout lire | ~110 000 tokens de moins par agent | S/M | Coût élevé, doc qui dérive | P1 |
| DOCS-DECISIONS | `decisions.md` réécrit à l'état courant (phrase, pourquoi, écarté) | Lisible en quelques minutes | M/L | Grossit à chaque issue | P2 |
| BUILD-SHA | SHA du build dans Paramètres | Savoir quelle version tourne | S | Diagnostic à l'aveugle | P2 |
| CONTRAT-REF | Test : `generated/*.json` passe dans les parseurs | Écart build / exécution repéré avant publication | S | Appli inutilisable après un déploiement | P2 |
| SAUV-FORMAT | Réglages tolérants aux clés absentes ; bump seulement pour une table ; abandon v1-v3 | Moins de versions et de code | M | Cascade qui s'allonge | P2, avec le prochain réglage |
| A11Y-115 | Focus, titre, annonces (#115) | Utilisable au lecteur d'écran | M | Sprint 9 non tenu | P2 |
| A11Y-114 | Grand texte sur 320 px (#114) | Lisible avec texte agrandi | M | Écrans cassés | P2 |
| SECU-117 | Taille max de sauvegarde, CSP (reste de #117) | Import durci | S/M | Onglet planté (peu probable) | P2 |
| PRONON-61 | Prononciation `speechSynthesis` (#61) | Entendre le mot, sans dépendance | S/M | Confort en moins | P2 |
| MAJ-BANDEAU | Bandeau « Nouvelle version » sur l'accueil (amende D32) | Plus de version périmée | S | Vieille version pendant des jours | P3, après BUILD-SHA |
| CI | GitHub Actions lint, typage, Vitest (amende D35) | Filet indépendant du poste | S | Rare après DEPLOY-GARDE | P3 |
| SESSION-DECOUPE | Découper `domain/session/session.ts` | Contexte plus petit | S | Gêne légère | P3, en passant |
| FSRS-OPTIM | Paramètres FSRS optimisés sur l'historique | Intervalles adaptés | L | Défauts corrects | P3 |
| CARDKEY | Type `CardKey` | Aucun bug réel | M | Aucun | Non |
| PREVISION | Prévision de charge | Déjà bornée par D127 | S/M | Aucun | Non |
| JS-SPLIT | JS par route, retrait de `frequencyRank`, validateurs communs | Gain marginal | S | Aucun | Non |

## Ralliements et réserves d'Armelle

- Chaîne de migrations : ralliée à Rachid. « Tolérant » = clé de réglage absente acceptée, clé inconnue toujours refusée.
- Abandon des v1-v3 : d'accord si Bruno confirme n'avoir aucun fichier dans ces versions (irréversible).
- `decisions.md` : réécriture à l'état courant, en gardant « écarté : … » dans chaque ligne.
- Prévision de charge, bandeau après mesure, découpage de `session.ts` en passant : d'accord.

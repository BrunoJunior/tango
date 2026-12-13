# Réunion Armelle × Rachid : le pourquoi des choix

11/12/2026. Armelle (architecte) pose ses questions ; Rachid (reviewer) répond à partir des Dxx et du code. Rien n'a été exécuté : lecture du code et des docs seulement.

## Questions d'Armelle

| # | Sujet | Pourquoi c'est ainsi | Avis de Rachid |
| --- | --- | --- | --- |
| 1 | `application/` ré-exporte le domaine | `regles-codage.md` §6 : l'UI n'appelle que `application/`. Choix tacite, sans Dxx. A protégé l'UI lors du regroupement par fonctionnalité (#70) | Tient, avec réserve : on pourrait autoriser `import type` depuis `domain/` si ESLint vérifie la règle |
| 2 | Couches non vérifiées par ESLint | Oubli, pas un choix. Zéro violation aujourd'hui ; la revue humaine remplace l'outil | À revoir : à faire |
| 3 | Version périmée (D32), `versionchange` | D32 : aucun rechargement forcé en session. Péremption non bornée en arrière-plan ; une livraison arrive au plus tôt au 2e lancement à froid. Dexie ferme et rouvre par défaut ; le SW en attente empêche deux versions de coexister | Tient. Manque : on ne sait pas quelle version tourne |
| 4 | Pas de CI (D35) | Garanties : pre-commit, revue, typage au build. Failles : `--no-verify`, merge GitHub, `deploy.sh` ne lance pas Vitest | Tient, avec réserve : ajouter `npm test` dans `deploy.sh` (1 ligne) |
| 5 | Cascade de versions de sauvegarde | Une version par issue, ancien format toujours restaurable. 4 des 9 versions n'ajoutent qu'un réglage | Cascade à revoir ; chaîne de migrations : contre. Mieux : réglages tolérants aux clés manquantes, bump seulement pour une nouvelle table, abandon des v1-v3 |
| 6 | Revalidation du référentiel à l'exécution | Frontière stricte : le SW peut servir autre chose (HTML de repli, cache mélangé). La sortie du build n'est jamais passée dans les parseurs | Tient, avec réserve : ajouter un test de contrat sur `generated/*.json` |
| 7 | `technique.md` : spec ou carte ? | La règle « tout reporter dans `docs/` » fait grossir le fichier à chaque issue. Docs ≈ 425 Ko, ~110 000 tokens | Carte. `CLAUDE.md` : ne plus faire lire `decisions.md` en entier, grep sur `Dxx` à la demande |
| 8 | `cardKey: string`, reconstruction du référentiel | Pas de Dxx. Une `Map` de ~8 000 entrées, de l'ordre de la ms | Tient : pas de type dédié sans bug réel |

## Avis de Rachid sur les pistes d'Armelle

| Piste | Avis | En une ligne |
| --- | --- | --- |
| a. Rappel de sauvegarde | Pour | Seule copie des données ; date du dernier export en `localStorage`, hors format de sauvegarde |
| b. `no-restricted-imports` | Pour | Quelques lignes, zéro violation aujourd'hui |
| c. Docs allégées | Pour, avec réserve | `technique.md` en carte ; `decisions.md` réécrit à l'état courant, une phrase + le pourquoi ; l'historique reste dans Git |
| d. Chaîne de migrations | Contre | Perdrait la validation stricte par version |
| e. Bandeau nouvelle version | Pour, faible priorité | Mesurer d'abord (indicateur de build) |
| f. CI minimale | Pour | Moins prioritaire que `npm test` dans `deploy.sh` |
| g. Découper `session.ts` | Réserve | Pas de douleur ; à faire en passant |
| h. `CardKey` typé | Contre | Pas de bug réel |
| i. Prévision de charge | Contre | Hors besoin ; la limite quotidienne (D127) borne déjà la charge |
| j. JS par route, `frequencyRank`, validateurs | Contre / contre / réserve | JS 310 Ko contre 1,6 Mo de JSON ; `frequencyRank` sert à l'ordre d'introduction |

## Ce qu'Armelle n'avait pas vu

1. Les bumps de sauvegarde viennent surtout de nouveaux réglages.
2. `deploy.sh` ne lance ni `npm test` ni le lint : on peut publier avec des tests rouges.
3. Aucun indicateur du build qui tourne sur le téléphone : afficher le SHA dans Paramètres.

Non vérifié : durée réelle de péremption sur Android, réouverture de Dexie avec un ancien schéma.

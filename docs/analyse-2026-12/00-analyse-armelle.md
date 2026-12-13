# Analyse globale de Tango : notes d'Armelle (étape 1)

11/12/2026. Matière brute avant les réunions avec Rachid et Stéphanie.

## Chiffres clés

| Mesure | Valeur |
| --- | --- |
| Code / tests (lignes) | domain 2 465 / 4 758 ; application 549 / 617 ; infrastructure 525 / 1 109 ; ui 3 589 (39 `.vue`) / 0 ; scripts 413 / 438 ; e2e 3 549 |
| Tests unitaires | 30 fichiers, 739 tests en 4,1 s, tous verts |
| Tests e2e | 14 fichiers, ~84 tests Playwright sur le build de prod, 2 workers (D108) |
| Dépendances d'exécution | 4 (`vue`, `vue-router`, `dexie`, `ts-fsrs`) |
| Build | 1 paquet JS de 310 Ko, CSS 28 Ko ; `kanji.json` 773 Ko, `words.json` 850 Ko |
| Formats | base Dexie v8, sauvegarde v9 |
| Décisions | D1 à D133 ; `decisions.md` 250 Ko |
| Docs | ~430 Ko à lire « avant de coder » |
| Rythme | 97 commits en 13 jours (29/11 → 11/12) |
| Backlog | 4 issues ouvertes (#61, #114, #115, #117) |
| Écrans | 18 routes |

## Architecture

- `ui/` → `application/` seulement (vérifié) ; `application/` → `domain/` + `infrastructure/` ; `infrastructure/` → `domain/` ; `scripts/` → `domain/reference/`.
- Domaine : `session | backup | stats | settings | search` → `card` → `reference`.
- Stockage : IndexedDB `tango` v8 (`cards`, `reviews`, `notes`, `sessions`, `settings`, `studyList`).
- Flux : build des données de référence → démarrage (`persist`, thème) → accueil (composition de session) → session (une transaction par réponse, ts-fsrs) → stats (lecture) → sauvegarde (export/import strict, tout ou rien) → recherche.

## Points forts

- Domaine pur : ni Vue, ni Dexie, ni `new Date()` ; `now` et `random` injectés.
- ts-fsrs isolé dans un module (D47, D48).
- Unions discriminées et `Record` exhaustifs : une nouvelle facette casse la compilation au bon endroit.
- Analyse stricte aux frontières (sauvegarde, référentiel, sources : D69, D72, D129).
- Écritures atomiques (`saveReview`, `replaceUserData`, `finishSession`).
- Migrations Dexie versionnées et commentées.
- Robustesse d'usage : réponse enregistrée tout de suite (D42), reprise de session (D78-D80), gardes contre le double tap.
- Tests rapides et denses ; e2e sur le build, hors ligne compris.
- Sobriété : 4 dépendances, référentiel chargé une fois, précache haché (D122).
- TS strict + `noUncheckedIndexedAccess`.
- Déploiement du build testé, garde-fous dans `deploy.sh` (D35).
- Traçabilité : chaque « pourquoi » renvoie à un Dxx.

## Faiblesses, par gravité

| Gravité | Point |
| --- | --- |
| Élevée | Perte de toute la progression : données seulement sur le téléphone, export manuel, aucun rappel |
| Élevée | Docs : ~100 000 tokens par agent, `technique.md` dérive déjà |
| Moyenne | Couches non vérifiées par un outil (pas de `no-restricted-imports`) |
| Moyenne | Versions de sauvegarde en cascade (9 versions en 12 jours) |
| Moyenne | Service worker sans invite de mise à jour ; pas de `versionchange` Dexie |
| Moyenne | Pas de CI ; hook contournable ; e2e seulement au déploiement |
| Moyenne | Durcissement : import sans limite de taille, pas de CSP, #117, accessibilité #114 #115 |
| Faible | Ré-exports dans `application/` ; `session.ts` fourre-tout (491 lignes) ; `cardKey: string` ; 3 jeux de validateurs ; un seul paquet JS ; libellés FR dans le domaine |

## Pistes (S ≈ ½ j, M ≈ 1-2 j, L > 3 j)

1. Rappel de sauvegarde (S/M)
2. `no-restricted-imports` par couche (S)
3. Docs allégées pour les agents (M)
4. Chaîne de migrations de la sauvegarde (M)
5. Bandeau « Nouvelle version disponible » (S)
6. CI minimale sur les PR (S)
7. Finir #117, #115, #114 (S, M, M)
8. Découper `domain/session/session.ts` (S)
9. `CardKey` typé (M, optionnel)
10. Prévision de charge 7-30 jours (S/M)
11. Optimiser FSRS sur son propre historique (L, plus tard)
12. Basse priorité : JS par route, retrait de `frequencyRank`, validateurs communs (S chacune)

Non vérifié : e2e non lancés (D108) ; `regles.md`, `glossaire.md`, composants Vue lus partiellement.

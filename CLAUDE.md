# Tango : PWA de révision du japonais

Discuter en français, tutoiement. Code, commentaires, commits et PR en anglais.
Challenger les choix de l'utilisateur ; décisions pragmatiques.

## Références (à lire avant de coder)

- `docs/besoin.md` : contexte, objectif, contraintes
- `docs/regles.md` : règles métier
- `docs/decisions.md` : décisions et leur pourquoi
- `docs/technique.md` : pile, modèle de données, architecture
- `docs/regles-codage.md` : règles de codage (obligatoires)
- `docs/glossaire.md` : termes FR et noms dans le code
- `docs/plan.md` : sprints

## Méthode

- Backlog dans les GitHub Issues (`gh`). Une issue = une branche = une PR.
- TDD pour `src/domain/`.
- Toute nouvelle décision ou règle validée est reportée dans `docs/`.

## Commandes

Node 24 (`.nvmrc`). Si `npm` n'est pas dans le PATH : `export PATH=~/.nvm/versions/node/v24.15.0/bin:$PATH`.

| Commande                 | Rôle                                                                          |
| ------------------------ | ----------------------------------------------------------------------------- |
| `npm install`            | Installe les dépendances et le hook de pre-commit                             |
| `npm run dev`            | Serveur de développement                                                      |
| `npm test`               | Tests (Vitest, une passe) ; `npm run test:watch` en continu                   |
| `npm run test:e2e`       | Tests de bout en bout Playwright sur le build (Chrome système)                |
| `npm run lint`           | ESLint avec correction                                                        |
| `npm run format`         | Prettier sur tout le dépôt                                                    |
| `npm run type-check`     | Vérification des types (`vue-tsc`)                                            |
| `npm run build`          | Données de référence, typage puis build dans `dist/`                          |
| `npm run reference-data` | Génère `public/data/*.json` depuis les sources (aussi avant `dev` et `build`) |
| `npm run deploy`         | Tests e2e puis publication de `dist/` sur `gh-pages`                          |

Tests : `<module>.spec.ts` dans un dossier `__tests__/` à côté du module testé (D31).
Pre-commit : `lint-staged`, puis typage et tests sur tout le projet.

## Déploiement

Depuis `main` à jour et propre (`git switch main && git pull`) : `npm run deploy`. Le script refuse une copie de travail modifiée, lance `npm run test:e2e` (qui builde `dist/`), puis pousse `dist/` en un seul commit forcé sur la branche `gh-pages` d'`origin` (D35). L'appli est servie sur https://tango.bdesprez.com/.

Réglages GitHub Pages, une seule fois (Settings > Pages) : source « Deploy from a branch », branche `gh-pages`, dossier `/ (root)` ; domaine personnalisé `tango.bdesprez.com` ; cocher « Enforce HTTPS » une fois le certificat émis.

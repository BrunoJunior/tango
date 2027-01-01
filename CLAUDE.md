# Tango : PWA de révision du japonais

Discuter en français, tutoiement. Code, commentaires, commits et PR en anglais.
Challenger les choix de l'utilisateur ; décisions pragmatiques.

## Références (à lire avant de coder)

- `docs/besoin.md` : contexte, objectif, contraintes
- `docs/regles.md` : règles métier
- `docs/decisions.md` : décisions et leur pourquoi ; ne pas le lire en entier, chercher le `Dxx` cité par le code ou une doc (`grep -n "| Dxx " docs/decisions.md`)
- `docs/technique.md` : carte du code (pile, modèle de données, sauvegarde, couches, écrans)
- `docs/regles-codage.md` : règles de codage (obligatoires)
- `docs/glossaire.md` : termes FR et noms dans le code
- `docs/identite-visuelle.md` : couleurs, formes, effets, icônes (D105)
- `docs/plan.md` : sprints

## Méthode

- Backlog dans les GitHub Issues (`gh`). Une issue = une branche = une PR.
- TDD pour `src/domain/`.
- Lire et chercher avec Read, Grep et Glob plutôt qu'en Bash. Commandes Bash simples : une par appel, sans `cd` (la session est déjà dans le dépôt), sans boucle, variable, `xargs` ni `$(...)`. Sinon le blocage de lecture hors du dépôt (`blockReadsOutsideWorkingDirectories`) demande une confirmation.
- Équipe d'agents (prompts dans `.claude/agents/`) :

| Nom | Rôle | Réglage |
| --- | --- | --- |
| Pauline | Planificatrice : la session principale, en mode plan | Opus 5.5 high (`/model`, `/effort high`, Shift+Tab) |
| Marcel | Dev (`marcel`) : une issue, une branche, un commit local | Opus 5.5 medium |
| Rachid | Reviewer (`rachid`) : relit la branche, ne modifie rien | Sonnet 5.5 high |
| Armelle | Architecte (`armelle`) : conseil d'architecture TypeScript à la demande, ne modifie rien | Opus 5.5 high |
| Stéphanie | Cheffe de projet (`stephanie`) : cadre une issue ou revoit le backlog, ne modifie rien | Sonnet 5.5 medium |
| Kimiko | Traductrice FR↔JP (`kimiko`) : vérifie et corrige les traductions des données de référence, par lot, une branche, un commit local | Opus 5.5 high |

  « Demande à Marcel » = lancer l'agent `marcel` ; de même `rachid`, `armelle`, `stephanie`, `kimiko`.
- Toute nouvelle décision ou règle validée est reportée dans `docs/`.

## Commandes

Node 24 (`.nvmrc`), déjà dans le PATH des sessions Claude : lancer `npm`/`npx` sans préfixe `PATH=…` ni `env`.

| Commande | Rôle |
| --- | --- |
| `npm install` | Installe les dépendances et le hook de pre-commit |
| `npm run dev` | Serveur de développement |
| `npm test` | Tests (Vitest, une passe) ; `npm run test:watch` en continu |
| `npm run test:e2e` | Tests de bout en bout Playwright sur le build (Chrome système) |
| `npm run lint` | ESLint avec correction |
| `npm run format` | Prettier sur tout le dépôt, sauf le Markdown |
| `npm run type-check` | Vérification des types (`vue-tsc`) |
| `npm run build` | Données de référence, typage puis build dans `dist/` |
| `npm run reference-data` | Génère `generated/*.json` depuis les sources (aussi avant `dev` et `build`) |
| `npm run deploy` | Tests e2e puis publication de `dist/` sur `gh-pages` |

Tests : `<module>.spec.ts` dans un dossier `__tests__/` à côté du module testé (D31).
Pre-commit : `lint-staged`, puis typage et tests sur tout le projet.

## Déploiement

Depuis `main` à jour et propre (`git switch main && git pull`) : `npm run deploy`. Le script refuse une copie de travail modifiée ou un `main` différent d'`origin/main`, lance `eslint`, `npm test` puis `npm run test:e2e` (qui builde `dist/`), puis pousse `dist/` en un seul commit forcé sur la branche `gh-pages` d'`origin` (D35). L'appli est servie sur https://tango.bdesprez.com/.

Réglages GitHub Pages, une seule fois (Settings > Pages) : source « Deploy from a branch », branche `gh-pages`, dossier `/ (root)` ; domaine personnalisé `tango.bdesprez.com` ; cocher « Enforce HTTPS » une fois le certificat émis.

# Choix techniques

> Statuts : **Validé**, **Proposé**.

## 1. Pile technique (validé)

| Élément                               | Choix                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| Langage                               | TypeScript                                                                        |
| Interface                             | Vue 3                                                                             |
| Build                                 | Vite                                                                              |
| PWA (service worker, manifeste)       | `vite-plugin-pwa` : service worker généré, mise à jour au lancement suivant (D32) |
| Base locale                           | IndexedDB via Dexie                                                               |
| Répétition espacée                    | `ts-fsrs`                                                                         |
| Hébergement                           | GitHub Pages, domaine `tango.bdesprez.com`, HTTPS automatique                     |
| Langue du code et de sa documentation | Anglais                                                                           |

## 2. Données de référence (validé)

Fichiers JSON statiques, générés à partir des fichiers sources par un script de build, livrés avec l'appli, en lecture seule.

- **Kanji** (depuis `joyo-kanji.jsonl`) : caractère, sens FR (sinon EN), on-yomi, kun-yomi, nombre de traits, JLPT, rang de fréquence, composants (`parts`), rang d'introduction calculé.
- **Mots** (depuis le CSV) : rang, forme kanji, lecture, catégorie, traduction, exemple JP + FR, remarque, indicateur « écrit en kana », liste des kanji.
- L'attribution CC-BY-SA (KANJIDIC2 / EDRDG) est affichée dans l'appli.

## 3. Données utilisateur (validé)

Base IndexedDB (Dexie). Tables :

| Table      | Contenu                                                                                                                                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cards`    | Une carte FSRS par élément et par facette, clé `cardKey` (`kanji:言:meaning`, `word:25:jp_fr`, `word:25:fr_jp` ; 25 = rang figé du mot dans le CSV, D30) : état FSRS, date de prochaine révision, nombre d'oublis |
| `reviews`  | Chaque réponse : `cardKey`, `sessionId`, date, chemin (`L+`, `L-`, `Q+`, `Q-`, `?`), note FSRS, réponse saisie                                                                                                    |
| `sessions` | Date de début et de fin, type (normale ou plus ratés), note sur 20                                                                                                                                                |
| `notes`    | Notes d'erreurs par carte (importées de l'existant)                                                                                                                                                               |
| `settings` | Quotas du jour, taille maximale de session (50 par défaut), rétention cible                                                                                                                                       |

Export / import : un fichier JSON contenant ces tables.

Les tables sont créées au fil des sprints, quand un besoin les utilise (YAGNI). Sprint 1 : `reviews` uniquement.

## 4. Tests (validé)

Vitest, sur la logique uniquement : composition de session, règles de déblocage, import de l'existant, note sur 20, script des données de référence. Le stockage Dexie est testé directement avec `fake-indexeddb`. Pas de tests unitaires de composants Vue.

Playwright, pour quelques tests de bout en bout (fumée) sur le build de production : PWA hors ligne, puis un parcours nominal du quiz. Chrome du système (`channel: 'chrome'`), aucun navigateur téléchargé. Hors du hook de pre-commit ; lancés avant chaque déploiement (D34).

## 5. Dépôt et déploiement (validé)

- Dépôt GitHub public. Code sous MIT. Données kanji sous CC-BY-SA 4.0 (attribution KANJIDIC2 / EDRDG).
- Hébergement : GitHub Pages, servi depuis la branche `gh-pages`.
- Domaine : `tango.bdesprez.com`, via un enregistrement CNAME chez Ionos vers `brunojunior.github.io`, plus un fichier `CNAME` dans le build. HTTPS forcé dans les réglages Pages.
- Déploiement manuel, sans CI, depuis `main` à jour : `npm run deploy` (`scripts/deploy.sh`) refuse une copie de travail modifiée ou une autre branche que `main`, lance les tests e2e (qui buildent `dist/`), puis pousse `dist/` en un seul commit forcé sur la branche `gh-pages` (D35).
- `public/CNAME` et `public/.nojekyll` sont copiés dans le build ; `.nojekyll` désactive le traitement Jekyll de Pages.
- Pas de routeur en mode « history » : GitHub Pages ne sait pas renvoyer `index.html` pour une URL inconnue.

## 6. Architecture (validé)

Architecture hexagonale **légère**, avec le langage commun (« ubiquitous language ») du DDD. Pas de DDD tactique complet (pas d'événements de domaine, pas de CQRS).

```
src/
  domain/           # TypeScript pur, testé en TDD : aucune dépendance à Vue, Dexie ou au navigateur
    reference/      # Kanji, Word : référentiel en lecture seule
    learning/       # Card, Review, Session, déblocage, composition de session, note sur 20, statuts
  application/      # Cas d'usage, sous forme de fonctions : startSession, answerQuestion,
                    # importLegacyProgress, exportBackup, getStats
  infrastructure/   # Dexie (stockage), chargement des JSON de référence
  ui/               # Vue 3 : écrans, appelle uniquement les cas d'usage
```

Règles :

- Le domaine ne dépend ni de Vue, ni de Dexie, ni du navigateur. Il peut utiliser une bibliothèque de calcul pur : `ts-fsrs` est encapsulé dans un seul module du domaine, qui traduit nos notes (Good, Hard, Again) et applique la configuration (D27).
- Les dépendances pointent vers l'intérieur : `ui` → `application` → `domain` ; `application` → `infrastructure`.
- **Pas de port par principe** : une interface n'est créée que lorsqu'un 2e adaptateur existe vraiment.
- L'heure courante est un simple paramètre `now: Date` des fonctions du domaine, ce qui rend les tests de dates déterministes.
- Termes du domaine : voir `glossaire.md`.

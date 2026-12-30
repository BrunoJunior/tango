# Choix techniques

Carte du code : pile, modèle de données, sauvegarde, couches et écrans, tests et déploiement. Le détail des fonctions est dans le code et ses commentaires ; le pourquoi d'un choix est dans `decisions.md`, cherché par son `Dxx` (grep).

## 1. Pile technique

| Élément | Choix |
| --- | --- |
| Langage | TypeScript |
| Interface | Vue 3 |
| Build | Vite |
| Styles | Tailwind CSS 4 (`@tailwindcss/vite`), jetons dans `@theme` de `src/ui/style.css` (D94) |
| PWA | `vite-plugin-pwa` : service worker généré, mise à jour au lancement suivant (D32) ; commit du build affiché dans Paramètres (`__BUILD_SHA__`, D136) |
| Navigation | `vue-router` 4, mode hash (D81) |
| Base locale | IndexedDB via Dexie |
| Répétition espacée | `ts-fsrs` 5 (FSRS-6, D47), encapsulé dans `src/domain/card/card.ts` (D48) : pas de pas courts (D27), rétention cible des réglages (D89), pas de fuzz |
| Hébergement | GitHub Pages, domaine `tango.bdesprez.com`, HTTPS |
| Langue du code et de sa documentation | Anglais |

## 2. Données de référence

JSON statiques en lecture seule, générés au build et livrés avec l'appli (D20).

- **Kanji** (`Kanji`, `src/domain/reference/kanji.ts`), depuis `joyo-kanji.jsonl` (KANJIDIC2), sens français de `kanji-meanings-fr.json` (D69), composants de `radicals-fr.json` (D129).
- **Mots** (`Word`, `src/domain/reference/word.ts`), depuis le CSV ; le rang est l'identifiant figé (D30) ; notes des particules de `particle-notes.json` (D71, D72).
- `npm run reference-data` (avant `dev` et `build`, `scripts/generate-reference-data.ts`, `scripts/reference-sources.ts`) écrit `generated/kanji.json` et `generated/words.json`, hors du dépôt. Sources validées strictement : la moindre anomalie arrête le build. Règles d'ordre, de prérequis et de furigana dans `src/domain/reference/` (D36 à D38, D60, D61). Un test construit les données depuis les vraies sources (`scripts/__tests__/reference-sources.spec.ts`, D66, D71).
- Format des fichiers (D149), écrit et lu dans un seul module, `src/infrastructure/reference-format.ts` (`toKanjiFile`, `toWordsFile` pour le build ; `parseKanjiList`, `parseWords` pour l'appli et les tests e2e) : un tableau par champ, noms de champ lisibles ; kanji `{ parts, kanji: { character, meanings, onReadings, kunReadings, strokeCount, jlpt, partIndexes } }`, chaque composant une fois, désigné par son indice ; mots `{ rows: { kanjiForm, reading, category, translation, example, exampleTranslation, remark }, particleNotes }`, les lignes du CSV. Le rang (d'introduction, du mot) est la position plus un ; les drapeaux, prérequis et furigana des mots sont recalculés au chargement par `buildWords`, avec les kanji du fichier des kanji comme liste jōyō.
- Livraison : importés comme URL (`?url`), nom haché, précachés par le service worker (D122).
- Chargement : `src/infrastructure/reference-data.ts` (`loadKanji`, `loadWords`, ce dernier après `loadKanji`) valide strictement (D44), une fois par lancement, réessaie après un échec (D122).
- Attribution CC-BY-SA (KANJIDIC2 / EDRDG) affichée dans l'appli (D70).

## 3. Données utilisateur

Base IndexedDB `tango` (`src/infrastructure/database.ts`), version 9.

| Table | Clé et index | Contenu |
| --- | --- | --- |
| `cards` | `cardKey` ; index `due` (pas lu, D49) | Une carte FSRS par élément et par facette (`kanji:言:meaning`, `word:25:jp_fr`, `word:25:fr_jp`, `word:25:reading`, D30) |
| `reviews` | `++id` ; index `studyDay` (D39, D99), `sessionId`, `cardKey` (D139) | Chaque réponse |
| `notes` | `++id` ; index `cardKey` | Notes d'une carte : personnelle ou historique, reconnue au préfixe « Historique : » (D115) |
| `sessions` | `id` (`crypto.randomUUID()`) ; index `startedAt` (D79) | Une session, ses questions tant qu'elle n'est pas terminée (D78) |
| `settings` | clé hors ligne `'settings'`, un seul enregistrement | Réglages (D88) ; absent : `DEFAULT_SETTINGS` (D90) |
| `studyList` | `cardKey` | « Ma liste » (D131), sans effet sur FSRS |

Champs :

- `cards` (forme propre, traduite vers `ts-fsrs`, D48) : `cardKey`, `state` (`new`, `learning`, `review`, `relearning`), `due`, `stability`, `difficulty`, `scheduledDays`, `learningSteps` (toujours 0, D27), `reps`, `lapses`, `lastReview`, `lastRating` (D58). `due` = date de la réponse plus `scheduledDays` jours calendaires à la même heure locale, pour ne pas décaler d'une heure au changement d'heure.
- `reviews` : `id`, `cardKey`, `sessionId`, `answeredAt`, `studyDay` (`YYYY-MM-DD`), `path` (`L+`, `L-`, `Q+`, `Q-`, `?`), `rating` (`Again`, `Hard`, `Good`, `regles.md` §4), `typedAnswer` facultatif.
- `sessions` : `id`, `type` (`normal` ou `mostFailed`, D97), `startedAt`, `questions` (`{ cardKey, multipleChoice }`, D78), `endedAt` et `score` (sur 20, D76) ensemble ou absents (session interrompue).
- `notes` : `id` (ordre d'affichage), `cardKey`, `text`.
- `settings` (`Settings`, `src/domain/settings/settings.ts`) : `dailyNewKanji`, `dailyNewWords`, `dailyNewFrJp`, `dailyNewReading`, `maxSessionQuestions`, `dailyMaxReviews` (D127), `targetRetention`, `theme` (D107). Un réglage absent de l'enregistrement prend sa valeur par défaut à la lecture, sans réécriture (`withDefaults`, D104), sauf `dailyNewReading`, qui prend `dailyNewWords` (D117).
- `studyList` : `cardKey`, `addedAt`.

Versions de la base :

| Version | Changement |
| --- | --- |
| 1 | `reviews` |
| 2 | `cards` ; vide `reviews`, sans état FSRS (D29) |
| 3 | `notes` |
| 4 | Même schéma ; `lastRating` ajouté aux cartes (`restoreLastRating`, D52, D58) |
| 5 | `sessions`, index `sessionId` sur `reviews` ; sessions passées non reconstruites (D75) |
| 6 | Index `startedAt` sur `sessions` (D80) |
| 7 | `settings` (D90) |
| 8 | `studyList` (D131) |
| 9 | Index `cardKey` sur `reviews`, sans changement des données (D139) |

Écritures :

- Une réponse (`saveReview`) écrit la carte et la révision dans une seule transaction : l'une n'est jamais enregistrée sans l'autre. Une réponse datée avant `lastReview` est programmée depuis `lastReview` (D57). Chaque réponse est enregistrée dès que son chemin est connu (D42).
- Fin de session (`finishSession`) : `get` puis `put`, pas `update` (D75).
- Stockage persistant demandé au démarrage (D40).

### Sauvegarde

Code : `src/domain/backup/` (`serializeBackup`, `parseBackup`, `validation.ts`), `src/application/backup.ts` (`exportBackup`, `importBackup`), `src/infrastructure/database.ts` (`loadUserData`, `replaceUserData`), `src/infrastructure/gzip.ts` (`gzip`, `readMaybeGzippedText`). Règles : `regles.md` §15, D56.

- Fichier `tango-backup-<jour d'étude>.json.gz`, le JSON compressé en gzip par `CompressionStream` (D146 amendée, #178), jamais les données de référence (D20). Restauration : gzip reconnu à ses octets `1f 8b`, sinon JSON brut (anciennes sauvegardes `.json`).
- Format, version 9 (D131) : `{ "version": 9, "exportedAt", "cards", "reviews", "notes", "sessions", "studyList", "settings" }`. Champs des tables ci-dessus, sans `id` ni `studyDay` pour les révisions et les notes (régénérés à l'import) ; sessions sans `questions` (D80). Dates au format ISO de `JSON.stringify`.
- Rappel sur l'accueil (D137) : date du dernier export dans `localStorage` (`tango.lastExport`, `src/infrastructure/last-export.ts`), hors base et hors format ; `isBackupDue` (`src/domain/backup/backup-reminder.ts`), `loadBackupReminder` et `recordExport` (`application/backup.ts`).
- Versions 1 à 8 encore restaurables : chaque version précédente n'a pas le champ ou la table ajoutée par la suivante (`lastRating` en 2, `sessions` en 3, `settings` en 4, `dailyNewFrJp` en 5, `theme` en 6, `dailyNewReading` en 7, `dailyMaxReviews` en 8, `studyList` en 9) ; un réglage absent garde la valeur enregistrée, une liste absente est vidée (D91, D104, D107, D117, D127, D131).
- Import : tout le fichier est validé avant toute question ou écriture, aucune clé inconnue. Une date doit être exactement au format ISO de l'export et redevient un `Date` avant l'écriture : une chaîne fausserait le tri par `due` sans erreur. Puis confirmation (D45), et une seule transaction ; toute erreur n'écrit rien. Fichier de plus de `BACKUP_MAX_BYTES` (20 Mo) refusé avant lecture, contenu gzip de plus de 20 Mo refusé pendant la décompression, avant d'être assemblé ; note personnelle limitée à `NOTE_MAX_LENGTH` (D146).

## 4. Tests

- Vitest, sur la logique uniquement : domaine, application, stockage Dexie (avec `fake-indexeddb`), scripts. Pas de tests unitaires de composants Vue. Fichiers `__tests__/<module>.spec.ts` (D31).
- Playwright (`e2e/`), parcours de bout en bout sur le build de production, avec le Chrome du système (`channel: 'chrome'`, aucun navigateur téléchargé). Hors du hook de pre-commit, lancés avant chaque déploiement (D34) ; deux workers au plus (D108).

## 5. Dépôt et déploiement

- Dépôt GitHub public. Code sous MIT. Données kanji sous CC-BY-SA 4.0, nos traductions (`kanji-meanings-fr.json`, `radicals-fr.json`) comprises (D70).
- `npm run deploy` (`scripts/deploy.sh`) depuis `main` propre et identique à `origin/main` : `eslint` sans correction, Vitest, tests e2e (qui buildent `dist/`), puis `dist/` en un seul commit forcé sur `gh-pages` (D35). Pas de CI.
- Domaine : CNAME chez Ionos vers `brunojunior.github.io` et `public/CNAME` ; `public/.nojekyll` désactive le traitement Jekyll de Pages.
- Mode hash : GitHub Pages ne sait pas renvoyer `index.html` pour une URL inconnue (D81).
- CSP en `meta` dans `index.html` (Pages n'envoie pas d'en-têtes) : aucun script en ligne, service worker enregistré par `registerSW.js` ; `e2e/csp.spec.ts` la vérifie sur chaque écran (D146).

## 6. Architecture

Hexagonale **légère** avec le langage commun du DDD (`glossaire.md`), sans DDD tactique complet (D25).

```
src/
  main.ts             # monte App.vue et le routeur
  domain/             # TypeScript pur, testé en TDD : ni Vue, ni Dexie, ni navigateur
    reference/        # kanji, word, furigana, reading, question-form
    card/             # answer-success, card (FSRS), card-key, card-note, review, status,
                      # study-day
    session/          # session (composition, plus ratés, ma liste), session-record, multiple-choice,
                      # typed-answer, seen-words, unlock
    backup/           # backup, validation
    settings/         # settings
    stats/            # completion, daily-activity, average-score, chart-scale
    search/           # search (D120)
  application/        # cas d'usage, fonctions : session, backup, imported-file, settings, stats, search
  infrastructure/     # database (Dexie), reference-data, last-export (localStorage), gzip (sauvegarde compressée)
  ui/                 # Vue 3, n'appelle que application/ : App.vue, router.ts, style.css
    shared/           # AppButton, AppTile, AverageScoreTile, BarChart, FuriganaText, HeaderIconLink,
                      # HeaderScreen, ItemDetail, ItemRibbon, ItemSheet, ItemSheets, LastScoreTile,
                      # PersonalNoteTile, SheetStrip, TileChevron, ValuesTable,
                      # apply-theme.ts, status-labels.ts, tones.ts
    home/             # HomeScreen, ReviewTile, CountsTile, BackupReminderTile, KindLines, NewItemsScreen, StudyListScreen
    session/          # SessionScreen, QuestionScreen, CorrectionScreen, use-session.ts
    stats/            # StatsScreen, CompletionRings, JlptScreen, ItemSheetScreen, FacetScreen, FacetGridScreen,
                      # CompletionGrid (grille fenêtrée, D148), grid-rows.ts,
                      # MostFailedScreen, DailyValuesScreen, ScoresScreen, AverageScreen
    search/           # SearchScreen, SearchResultsScreen, use-search.ts
    backup/           # BackupScreen
    settings/         # SettingsScreen
scripts/              # génération des données de référence, deploy.sh
e2e/                  # tests Playwright
```

Règles :

- Dépendances vers l'intérieur : `ui` → `application` → `domain` ; `application` → `infrastructure`. `ui` n'importe jamais `domain/` directement : `application/` réexporte les types et fonctions utiles à l'interface.
- `src/domain/` et `src/ui/` sont groupés par fonctionnalité (#70) ; `application/` et `infrastructure/` restent à plat. Dans le domaine : `session`, `backup`, `stats`, `settings`, `search` → `card` → `reference`. Un groupe peut en utiliser un autre sans cycle (aujourd'hui `session` → `settings`, `backup` → `session` et `settings`, `search` → `session`, `stats` → `session` pour `splitMeanings`, D142) ; `card` et `reference` n'importent jamais un groupe de fonctionnalité.
- Ces règles de couches (domaine pur, `card`/`reference` sous les groupes, `ui` sans `domain/`, `infrastructure/` ni `dexie`) sont vérifiées par ESLint (`no-restricted-imports`, D135).
- Le domaine peut utiliser une bibliothèque de calcul pur, encapsulée dans un seul module : `ts-fsrs` n'est importé que par `src/domain/card/card.ts` (D27, D48).
- Pas de port par principe : une interface n'est créée que lorsqu'un 2e adaptateur existe vraiment (D25).
- L'heure courante est un paramètre `now: Date` des fonctions du domaine, pour des tests de dates déterministes.
- Un échec de chargement ou d'enregistrement affiche un message à la place de l'écran (D43).

### Écrans et navigation (D81 à D84)

`src/ui/router.ts`, mode hash. `App.vue` est la coquille : en-tête, `RouterView`, pied de page (attribution), message d'erreur (effacé au changement de route), pause de 350 ms à chaque changement d'écran (D43).

| Route | Nom | Composant | Ouvert depuis |
| --- | --- | --- | --- |
| `/` | `home` | `home/HomeScreen.vue` | Racine |
| `/session` | `session` | `session/SessionScreen.vue` | Accueil, plus ratés |
| `/search` | `search` | `search/SearchScreen.vue` | En-tête (D120) |
| `/search/results` | `searchResults` | `search/SearchResultsScreen.vue` | Recherche (D120) |
| `/stats` | `stats` | `stats/StatsScreen.vue` | En-tête (D95) |
| `/stats/most-failed` | `mostFailed` | `stats/MostFailedScreen.vue` | Statistiques (D98) |
| `/stats/jlpt` | `jlpt` | `stats/JlptScreen.vue` | Statistiques (D119, D124) |
| `/stats/jlpt/:character` | `jlptKanji` | `stats/ItemSheetScreen.vue` | Grille JLPT (D133) |
| `/stats/facets` | `facets` | `stats/FacetScreen.vue` | Statistiques (D125) |
| `/stats/facets/:facet` | `facetGrid` | `stats/FacetGridScreen.vue` | Complétion par type (D142) |
| `/stats/facets/:facet/:cardKey` | `facetItem` | `stats/ItemSheetScreen.vue` | Grille d'un type (D142) |
| `/stats/answers`, `/stats/error-rate` | `dailyAnswers`, `dailyErrors` | `stats/DailyValuesScreen.vue` | Statistiques (D110) |
| `/scores` | `scores` | `stats/ScoresScreen.vue` | Accueil, Statistiques (D109) |
| `/average` | `average` | `stats/AverageScreen.vue` | Accueil, Statistiques (D111) |
| `/new-items` | `newItems` | `home/NewItemsScreen.vue` | Accueil (D128) |
| `/study-list` | `studyList` | `home/StudyListScreen.vue` | Accueil (D131, D132) |
| `/settings` | `settings` | `settings/SettingsScreen.vue` | En-tête |
| `/backup` | `backup` | `backup/BackupScreen.vue` | Paramètres (D84 amendée, D86) |

Une route inconnue mène à l'accueil. `/session` et `/search/results` sans état en mémoire (rechargement) mènent à l'accueil et à la recherche (gardes `beforeEnter`).

Retour arrière (D82) : un sous-écran est ouvert par `push` et y revient (D98) ; l'accueil quitte l'appli ; une session revient à l'accueil, qui propose la reprise (D42, D78) ; l'historique ne garde jamais une session derrière l'accueil (`goHome()`, `openAboveHome()`, `subScreenState()`, D84, D97, D98).

État partagé (D83) : `useSession()` (`ui/session/use-session.ts`) et `useSearch()` (`ui/search/use-search.ts`), à état de module ; tout autre état reste local à son écran (D85).

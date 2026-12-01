# Choix techniques

> Statuts : **Validé**, **Proposé**.

## 1. Pile technique (validé)

| Élément | Choix |
| --- | --- |
| Langage | TypeScript |
| Interface | Vue 3 |
| Build | Vite |
| Styles | Tailwind CSS 4 (`@tailwindcss/vite`), jetons dans `@theme` de `src/ui/style.css` (D94) |
| PWA (service worker, manifeste) | `vite-plugin-pwa` : service worker généré, mise à jour au lancement suivant (D32) |
| Navigation | `vue-router` 4, mode hash (D81) |
| Base locale | IndexedDB via Dexie |
| Répétition espacée | `ts-fsrs` 5 (modèle FSRS-6, D47) |
| Hébergement | GitHub Pages, domaine `tango.bdesprez.com`, HTTPS automatique |
| Langue du code et de sa documentation | Anglais |

## 2. Données de référence (validé)

Fichiers JSON statiques, générés à partir des fichiers sources par un script de build, livrés avec l'appli, en lecture seule.

- **Kanji** (`Kanji`, depuis `joyo-kanji.jsonl`) : caractère (`character`), sens FR (`meanings`, D69), on-yomi (`onReadings`), kun-yomi (`kunReadings`), nombre de traits (`strokeCount`), JLPT (`jlpt` : `N5` à `N1`, ou `null`), rang de fréquence (`frequencyRank`, ou `null`), composants (`parts`), rang d'introduction calculé (`introductionRank`, de 1 à 2136).
- **Mots** (`Word`, depuis le CSV) : rang (`rank`, identifiant figé, D30), forme kanji (`kanjiForm`, ou `null`), lecture (`reading`), catégorie (`category`), traduction (`translation`), exemple JP + FR (`example`, `exampleTranslation`), remarque (`remark`, ou `null`), indicateur « écrit en kana » (`kanaUsual`), indicateur homographe (`homograph`), kanji prérequis (`prerequisiteKanji`), furigana (`furigana` : segments `{ text, reading }`, `reading` absent sur les kana ; `null` sans forme kanji), indicateur « mot hors jōyō » (`nonJoyo`), note de particule (`particleNote` : `rank`, `particle`, `role`, `examples` de 2 ou 3 phrases `{ japanese, french }` ; `null` hors particule, D71, D72).
- Génération : `npm run reference-data` (lancé avant `build` et `dev`) écrit `public/data/kanji.json` (trié par rang d'introduction) et `public/data/words.json` (trié par rang). Les sources sont validées strictement : la moindre anomalie arrête le build. Les sens français des 149 kanji que KANJIDIC2 ne donne qu'en anglais viennent de nos traductions, `kanji-meanings-fr.json` (`{ "<kanji>": ["<sens>", ...] }`), fusionnées par `addFrenchMeanings` ; les sens anglais de la source ne sont pas lus ; un kanji sans sens français arrête le build (D69). Les notes des particules viennent de `particle-notes.json` (tableau `[{ "rank", "particle", "role", "examples": [{ "japanese", "french" }] }]`), lu strictement par `parseParticleNotes` (champ inconnu, texte vide ou entouré d'espaces, moins de 2 ou plus de 3 exemples = erreur) et rattaché aux mots par `buildWords` : une particule sans note, une note sur un rang inconnu ou un mot qui n'est pas une particule, deux notes pour un rang, ou une particule qui n'est pas la lecture du mot arrêtent le build (D72). Les règles (ordre d'introduction, kanji prérequis, `kanaUsual`, `homograph`, furigana avec `splitFurigana()`, `nonJoyo`) sont dans `src/domain/reference/` (D36 à D38, D60, D61). Un mot impossible à découper en furigana, ou mêlant kanji jōyō et hors jōyō, arrête le build ; un test construit les mots depuis les vraies sources (`scripts/__tests__/reference-sources.spec.ts`) et vérifie que chaque kanji et chaque mot obtient 4 choix de QCM distincts (D66) et que les 40 particules ont leur note (D71).
- Affichage des furigana : composant `src/ui/shared/FuriganaText.vue` (prop `segments`), en `<ruby>` / `<rt>` (D60).
- Chargement dans l'appli (`src/infrastructure/reference-data.ts`) : `loadKanji()` lit `data/kanji.json` par `fetch` (servi hors ligne par le service worker) et valide strictement les champs utilisés par le quiz (D44), dont `jlpt` et `parts` pour les mauvaises réponses du QCM (D66). `loadWords()` lit et valide de même tous les champs de `data/words.json` (quiz des mots et import de l'existant).
- L'attribution CC-BY-SA (KANJIDIC2 / EDRDG) est affichée dans l'appli, avec la mention de nos traductions françaises (D70).

## 3. Données utilisateur (validé)

Base IndexedDB (Dexie). Tables :

| Table | Contenu |
| --- | --- |
| `cards` | Une carte FSRS par élément et par facette, clé `cardKey` (`kanji:言:meaning`, `word:25:jp_fr`, `word:25:fr_jp`, `word:25:reading` ; 25 = rang figé du mot dans le CSV, D30) : état FSRS, date de prochaine révision, nombre d'oublis |
| `reviews` | Chaque réponse : `cardKey`, `sessionId`, date, chemin (`L+`, `L-`, `Q+`, `Q-`, `?`), note FSRS, réponse saisie |
| `sessions` | Date de début et de fin, type (normale ou plus ratés, D97), note sur 20 ; questions tant qu'elle n'est pas terminée (reprise) |
| `notes` | Notes d'erreurs par carte (importées de l'existant) |
| `settings` | Un seul enregistrement : quotas du jour, taille maximale de session, rétention cible (D88) |

Export / import : un fichier JSON contenant les tables utilisateur (`cards`, `reviews`, `notes`, `sessions`, `settings`), voir « Sauvegarde » plus bas.

Les tables sont créées au fil des sprints, quand un besoin les utilise (YAGNI) : `cards` au sprint 2 (#13), `notes` avec l'import (#15), `sessions` au sprint 3 (note sur 20), `settings` avec l'écran de paramètres (sprint 4, #44).

Base actuelle (`src/infrastructure/database.ts`) : base `tango`, version 7, tables `cards`, `reviews`, `notes`, `sessions` et `settings`. La montée de la version 1 à la version 2 vide `reviews` : les révisions du sprint 1 n'ont pas d'état FSRS, elles sont jetées, pas migrées (D29). La version 3 ajoute `notes` sans toucher aux autres tables. La version 4 ne change pas le schéma : elle ajoute `lastRating` à chaque carte existante (`restoreLastRating(cards, reviews)`, D58) : note de la dernière révision de la carte dans `reviews` (ordre des `id`), sinon déduite de l'intervalle (`scheduledDays` = 1 donne `Again`, sinon `Good`), cas des cartes importées de l'existant, qui n'ont pas de révision (D52). La version 5 ajoute `sessions` et un index `sessionId` sur `reviews`, sans toucher aux données ; les sessions passées ne sont pas reconstruites depuis `reviews` (D75). La version 6 ajoute un index `startedAt` sur `sessions` (dernière session, pour la reprise), sans toucher aux données ; les sessions enregistrées avant elle n'ont pas de questions et ne sont jamais reprises (D80). La version 7 ajoute `settings`, sans toucher aux données ; tant que rien n'y est enregistré, les réglages valent `DEFAULT_SETTINGS` (D90).

`cards` : clé `cardKey`, index sur `due`. Champs dans notre propre forme, traduits depuis et vers `ts-fsrs` par `src/domain/card/card.ts` (D48).

| Champ | Contenu |
| --- | --- |
| `cardKey` | Clé de la carte |
| `state` | État FSRS (`CardState`) : `new`, `learning`, `review` ou `relearning` |
| `due` | Date et heure de la prochaine révision, indexée : date de la réponse plus `scheduledDays` jours calendaires, à la même heure locale (pas de décalage d'une heure au changement d'heure) |
| `stability` | Stabilité FSRS (en jours) |
| `difficulty` | Difficulté FSRS |
| `scheduledDays` | Intervalle programmé à la dernière révision (en jours) |
| `learningSteps` | Pas d'apprentissage courant (toujours 0 : pas de pas courts, D27) |
| `reps` | Nombre de révisions |
| `lapses` | Nombre d'oublis |
| `lastReview` | Date et heure de la dernière révision |
| `lastRating` | Note FSRS de la dernière révision (`Again`, `Hard` ou `Good`), posée par `reviewCard` ; donne le statut `seen` (D58) |

`reviews` :

| Champ | Contenu |
| --- | --- |
| `id` | Clé auto-incrémentée |
| `cardKey` | Clé de la carte |
| `sessionId` | Identifiant de la session |
| `answeredAt` | Date et heure de la réponse |
| `studyDay` | Jour d'étude de la réponse (`YYYY-MM-DD`), calculé à l'enregistrement, indexé (D39) ; lu par intervalle pour les graphiques par jour (D99) |
| `path` | Chemin de réponse : `L+`, `L-`, `Q+`, `Q-` ou `?` |
| `rating` | Note FSRS déduite du chemin (`regles.md` §4) : `Again`, `Hard` ou `Good` |
| `typedAnswer` | Réponse saisie, absente si rien n'a été tapé |

`sessions` (version 5, index `startedAt` en version 6, D75, D80) :

| Champ | Contenu |
| --- | --- |
| `id` | Identifiant de la session (`crypto.randomUUID()`), clé ; le `sessionId` de ses révisions |
| `type` | `normal`, ou `mostFailed` pour une session plus ratés (D97) |
| `startedAt` | Date et heure du lancement, indexée (dernière session, D79) |
| `questions` | Questions dans l'ordre posé, chacune `{ cardKey, multipleChoice: { choices, answer } }` (D78) ; retirées quand la session se termine, absentes des sessions d'avant la version 6 et des sessions restaurées |
| `endedAt` | Date et heure de la dernière réponse ; absent pour une session interrompue |
| `score` | Note sur 20 exacte (`sessionScore`, D76) ; absente pour une session interrompue |

`settings` (version 7, D88, D90) : un seul enregistrement, clé hors ligne `settings` (`db.settings.put(settings, 'settings')`), de type `Settings` (`src/domain/settings/settings.ts`). Absent : `loadSettings()` rend `DEFAULT_SETTINGS`. Un réglage ajouté depuis le dernier enregistrement (`dailyNewFrJp`, #57 ; `theme`, #67) prend sa valeur par défaut : `loadSettings()` rend `withDefaults(enregistré)` (`src/domain/settings/settings.ts`), soit `{ ...DEFAULT_SETTINGS, ...enregistré }`, rien n'est réécrit (D104) ; sauf `dailyNewReading` (#92), qui prend le `dailyNewWords` enregistré (D117).

| Champ | Contenu |
| --- | --- |
| `dailyNewKanji` | Nouveaux kanji par jour d'étude, entier de 0 à 100 (20 par défaut) |
| `dailyNewWords` | Nouveaux mots par jour d'étude, entier de 0 à 100 (10 par défaut) |
| `dailyNewFrJp` | Nouveaux mots français → japonais par jour d'étude, entier de 0 à 100 (10 par défaut) |
| `dailyNewReading` | Nouvelles lectures par jour d'étude, entier de 0 à 100 (10 par défaut, D117) |
| `maxSessionQuestions` | Taille maximale de session, entier de 10 à 200 (50 par défaut) |
| `targetRetention` | Rétention cible FSRS en pour cent, entier de 70 à 97 (90 par défaut) |

`notes` (version 3) :

| Champ | Contenu |
| --- | --- |
| `id` | Clé auto-incrémentée (ordre d'affichage) |
| `cardKey` | Clé de la carte, indexée (lecture des notes d'une session) |
| `text` | Texte de la note : note personnelle (saisie sur la correction ou note du fichier) ou historique (« Historique : … », `regles.md` §8), reconnu à ce préfixe (D115) |

Écriture : `saveReview(review)` lit la carte et les réglages, la crée à la première réponse ou la reprogramme (`reviewCard(card, review, targetRetention)`), puis enregistre la révision, dans une seule transaction Dexie en lecture-écriture sur `cards` et `reviews` (lecture de `settings`) : l'une n'est jamais enregistrée sans l'autre. Configuration FSRS : `enable_short_term: false`, rétention cible des réglages (`request_retention` = `targetRetention` / 100, 90 % par défaut, D89), pas de fuzz. Changer la rétention ne reprogramme aucune carte : elle vaut pour les réponses suivantes. Une réponse datée avant la dernière révision de la carte (horloge reculée, sauvegarde venue d'un appareil en avance) est programmée à partir de `lastReview` ; la révision enregistrée garde sa vraie date (D57).

Lecture : toutes les cartes (`loadCards()`), filtrées par la composition de session dans le domaine (D49). Une carte est due si `due` est antérieure à la fin du jour d'étude (`isDue(card, now)` : `due < studyDayEnd(now)`, prochaine bascule de 4 h, heure locale). L'index sur `cards.due` n'est pas lu pour l'instant (D49) ; celui sur `reviews.studyDay` l'est par les graphiques par jour (`loadReviewsOn(days)`, D99). Stockage persistant demandé au démarrage (D40).

Composition d'une session (#14, #23, `regles.md` §9) : `composeSession(kanji, words, cards, settings, now)` (`src/domain/session/session.ts`) ne retient que les cartes `kanji:<caractère>:meaning`, `word:<rang>:jp_fr`, `word:<rang>:fr_jp` et `word:<rang>:reading` d'éléments du référentiel (la dernière seulement pour un mot qui a la facette, `hasReadingFacet`, D117), et rend des éléments de session (`SessionItem` : `kind` `kanji` ou `word`, `cardKey`, le kanji ou le mot ; pour un mot, sa facette `facet`, `jp_fr`, `fr_jp` ou `reading`, type `WordFacet`) :

1. les révisions dues (`isDue`) de kanji et de mots ensemble, `fr_jp` et `reading` comprises, les plus en retard d'abord (tri par `due` croissant ; à égalité, les kanji dans l'ordre d'introduction puis les mots `jp_fr`, puis `fr_jp`, puis `reading`, dans l'ordre du CSV, D62), au plus `settings.maxSessionQuestions` (50 par défaut, D88). Jamais deux facettes d'un mot : si plusieurs de ses cartes sont dues, seule celle dont `lastReview` est le plus ancien est offerte, à égalité la `fr_jp`, puis la `reading`, puis la `jp_fr` (`TIE_ORDER`, D117) ; une facette nouvelle n'est pas offerte pendant qu'une autre est due (`oneFacetPerWord`, appliqué avant le tri et la coupe, D103) ; aucune facette n'est offerte, due ou nouvelle, le jour d'étude où une autre facette du mot a été révisée (`lastReview` sur le jour courant, `reviewedToday`, D116) ;
2. les nouveaux kanji : sans carte, dans l'ordre d'introduction, dans la limite du reste du quota du jour (`settings.dailyNewKanji`, 20 par défaut, moins les kanji répondus pour la première fois le jour d'étude courant : carte avec `reps = 1` et `lastReview` ce jour-là, D49) ;
3. les nouveaux mots : sans carte, disponibles (`isWordAvailable` sur les cartes reçues, donc les statuts au lancement de la session, D63), dans l'ordre du CSV, dans la limite du reste de `settings.dailyNewWords` (10 par défaut), compté de la même façon (D64) ; un reste n'est jamais négatif, même si le quota a été abaissé dans la journée (D90) ;
4. les nouveaux `fr_jp` : mots sans carte `fr_jp` dont la carte `jp_fr` est `connu` ou mieux (`isFrJpUnlocked`), ni due ni révisée le jour d'étude courant (`oneFacetPerWord`, D116), dans l'ordre du CSV, dans la limite du reste de `settings.dailyNewFrJp` (10 par défaut), compté de la même façon sur les cartes `fr_jp` (D102) ;
5. les nouvelles lectures : mots qui ont la facette (`hasReadingFacet`), une carte `jp_fr` et pas de carte `reading`, ni une autre facette due ou révisée le jour d'étude courant (`oneFacetPerWord`), ni un nouveau `fr_jp` retenu à l'étape 4, dans l'ordre du CSV, dans la limite du reste de `settings.dailyNewReading` (10 par défaut), compté de la même façon sur les cartes `reading` (D117) ;
6. la place laissée par les révisions dues est partagée entre nouveaux kanji, nouveaux mots, nouveaux `fr_jp` et nouvelles lectures au prorata de leur nombre : le premier prend sa part arrondie au plus proche, les suivants se partagent le reste de la même façon (`shareRoom`, D62).

`startSession` lit le référentiel (`loadKanji()`, `loadWords()`), les cartes et les réglages (`loadSettings()`) en une fois, compose et mélange la session, puis lit les notes des cartes retenues (`loadNotes(cardKeys)`, index `cardKey`) : la session est une liste de `QuizItem` (élément de session et ses notes : `notes`, les historiques, et `personalNote`, la note personnelle ou une chaîne vide, D115). Pour un kanji, `QuizItem` porte aussi ses mots vus (`seenWords`, vide pour un mot), choisis au lancement par `seenWordsWithKanji` (`src/domain/session/seen-words.ts`) sur les cartes lues pour la session (D73) ; la correction les affiche avec leurs furigana et met en forme les lectures du kanji avec `formatReading` (`src/domain/reference/reading.ts`, D74). Chaque `QuizItem` porte aussi son QCM (`multipleChoice` : 4 `choices` et la bonne réponse `answer`), tiré au lancement par `kanjiChoices`, `wordChoices`, pour un mot `fr_jp`, `japaneseChoices` (`src/domain/session/multiple-choice.ts`, choix écrits par `writtenForm`, D101), ou, pour une lecture, `readingChoices` (D117) avec `Math.random`, sur tout le référentiel (D66, D67, D68). `answerQuestion` enregistre la réponse sur la `cardKey` de l'élément ; l'auto-évaluation `{ claim: 'unsure', wasRight }` donne `Q+` ou `Q-`. Écrans : `QuestionScreen.vue` et `CorrectionScreen.vue` affichent un kanji ou un mot selon `kind` (règles d'affichage d'un mot : D65). Après « Pas sûr », `QuestionScreen.vue` remplace la saisie et les boutons par les 4 choix (écran `choices` de `SessionScreen.vue`) ; la correction affiche le verdict et « Ton choix » (D68). Avec « Je sais », `useSession().onClaim` appelle `typedAnswerMatches(item, typed)` (`application/session.ts`), qui compare la saisie aux sens du kanji ou à la traduction du mot par `matchesMeanings` (`src/domain/session/typed-answer.ts`, découpe `splitMeanings` partagée avec le QCM), ou, pour un mot `fr_jp`, à sa forme kanji et à sa lecture par `matchesJapanese` (D101), ou, pour une lecture, à la lecture seule (D117) : reconnue, la réponse est enregistrée en `L+` avant la correction, qui affiche « Bonne réponse ! » et « Suivant » (`matched`) ; sinon, « J'avais juste » ou « J'avais faux ». Entrée dans le champ de `QuestionScreen.vue` émet « Je sais », sauf champ vide, `busy`, conversion d'un clavier japonais ou garde `settling` (D100). Question `fr_jp` (#56, D101) : `detailedItems` ajoute à chaque élément `frenchQuestion` (`null` sauf pour un mot `fr_jp`), rendu par `frenchQuestion(word, words)` (`src/domain/reference/question-form.ts`) : la traduction sans ses précisions en japonais, la catégorie et les autres mots de même traduction et de même catégorie (`otherWords`, écrits par `writtenForm`) ; `QuestionScreen.vue` l'affiche sous « Français → japonais », et la saisie et les choix portent `lang="ja"`. `ItemDetail.vue` ajoute la ligne « Question : Français → japonais » à un mot `fr_jp`, sur la correction comme sur la fiche des plus ratés. Question de lecture (#92, D117) : `QuestionScreen.vue` appelle `readingQuestion(word)` (`question-form.ts`) : « Lecture », la forme kanji sans furigana, la traduction d'un homographe, la catégorie ; saisie « Lecture (facultatif) » et choix en `lang="ja"` ; `ItemDetail.vue` ajoute la ligne « Question : Lecture ». `FuriganaText.vue` reçoit le type `FuriganaSegment` réexporté par `application/session.ts`, comme les autres écrans.

Note personnelle (#60, `regles.md` §13, D115) : `CorrectionScreen.vue` montre sous la tuile de l'élément une tuile `details` (`AppTile as="details"`, ouverte au montage si `item.personalNote` n'est pas vide ; résumé « Ajouter une note » ou « Modifier la note ») qui contient le formulaire « Ta note (500 caractères au plus) » (`textarea`, `maxlength` = `NOTE_MAX_LENGTH`, `field-sizing: content`), pré-rempli de `item.personalNote` ; `ItemDetail.vue` reçoit `hidePersonalNote` pour ne pas la répéter (ailleurs, elle ouvre la liste « Notes », avant les historiques). « Enregistrer la note » : `personalNoteText(texte)` (`src/domain/card/card-note.ts`) valide et retire les espaces de bord, puis `savePersonalNote(cardKey, texte)` (`infrastructure/database.ts`) supprime dans une transaction les notes de la carte qui ne sont pas des historiques (`isHistoryNote`) et ajoute la nouvelle si elle n'est pas vide. L'état du champ (saisi, enregistré, écriture en cours, message) est local à l'écran : il n'entre ni dans `useSession()` ni dans la session en mémoire, relue de la base à la reprise (D78). Refus de `personalNoteText` : `aria-invalid` et focus sur le champ (`NOTE_FIELD_ID`), effacés à la saisie (D92). « Suivant », « J'avais juste » et « J'avais faux » passent par `leave()`, qui enregistre d'abord une note modifiée (comparée sans espaces de bord des deux côtés). Aucune montée de version de la base ni de la sauvegarde : une note reste `{ cardKey, text }`.

Import de l'existant (#15, `regles.md` §8) : `importLegacyProgress(contenu, confirmOverwrite)` (`src/application/legacy-import.ts`) charge les kanji et les mots du référentiel (`loadWords()`) et la rétention cible, puis `parseLegacyProgress(data, reference, targetRetention)` (`src/domain/backup/legacy-progress.ts`) valide tout le fichier et rejoue chaque historique avec `reviewCard` (`legacy-history.ts` lit les jetons et donne les dates des quiz). Un écart lève `InvalidFileError` (`src/application/imported-file.ts`, commun à l'import de l'existant et à la sauvegarde), dont le message en français nomme l'entrée fautive ; l'écran Sauvegarde l'affiche (`role="alert"`). Base non vide (`hasUserData()`) : `confirm()` natif (D45, D55). Écriture : `replaceUserData({ cards, reviews, notes, sessions })` vide `cards`, `reviews`, `notes` et `sessions` puis écrit les cartes et les notes (aucune révision ni session, D52), dans une seule transaction ; sans `settings`, les réglages restent tels quels (D91).

Sauvegarde (#16, `regles.md` §15, D56) :

- Export : `exportBackup(now)` (`src/application/backup.ts`) lit toutes les tables utilisateur dans une transaction en lecture (`loadUserData()`, révisions et notes dans l'ordre d'insertion, sans `id` ni `studyDay`, réglages enregistrés ou par défaut), puis `serializeBackup(userData, now)` (`src/domain/backup/backup.ts`) écrit le JSON. L'écran Sauvegarde le télécharge (`Blob` et lien `<a download>`) sous le nom `tango-backup-<jour d'étude>.json`. Les données de référence n'y sont jamais (D20).
- Format (version 7, D117) : `{ "version": 7, "exportedAt", "cards": [...], "reviews": [...], "notes": [...], "sessions": [...], "settings": {...} }`. `settings` : les sept champs de la table `settings`. La version 6 (D107, avant #92) est la même sans `dailyNewReading` dans `settings` : elle restaure ses six réglages et garde le quota de lectures enregistré ; les versions 4 et 5 le gardent aussi. La version 5 (D104, avant #67) est la même sans `theme` dans `settings` : elle restaure ses cinq réglages et garde le thème enregistré. La version 4 (D91, avant #57) est la version 5 sans `dailyNewFrJp` dans `settings` : elle restaure ses quatre réglages et garde le quota `fr_jp` et le thème enregistrés (`RestoredData.settings` est un `Partial<Settings>`, `replaceUserData` le fusionne avec les réglages enregistrés). La version 3 (avant D91) est la même sans `settings` ; comme les versions 1 et 2, elle se restaure sans toucher aux réglages enregistrés (`parseBackup` rend alors des données sans `settings`, type `RestoredData`). Champs d'une carte, d'une révision, d'une note et d'une session : ceux des tables ci-dessus, sans `id` ni `studyDay` pour les révisions et les notes (régénérés à l'import) ; les sessions gardent leur `id`, triées par début. Dates au format ISO de `JSON.stringify` (UTC, à la milliseconde). Les `questions` d'une session ne sont pas exportées (D80). La version 2 (avant D77) est la même sans `sessions` ; la version 1 (avant D58) est la version 2 sans `lastRating` dans les cartes. Les deux restent restaurables, sans session ; pour la version 1, `lastRating` est restauré comme à la montée en version 4 de la base, depuis les révisions du fichier (dans l'ordre du fichier, celui d'insertion).
- Import : `importBackup(contenu, confirmOverwrite)` ; `parseBackup(data)` valide tout le fichier avant toute question : version 1 à 7, aucune clé inconnue (racine, entrées et réglages ; `lastRating` exigé à partir de la version 2, refusé en version 1 ; `sessions` exigé à partir de la version 3, refusé avant ; `settings` exigé à partir de la version 4, refusé avant, chaque réglage dans ses bornes par `checkSettings`, D88 ; `dailyNewFrJp` exigé à partir de la version 5, refusé en version 4, D104 ; `theme` exigé à partir de la version 6, refusé avant, D107 ; `dailyNewReading` exigé en version 7, refusé avant, D117), session complète ou interrompue (`endedAt` et `score` ensemble ou absents, `score` de 0 à 20, `type` `normal` ou `mostFailed`, D97 ; un fichier en version 4 peut donc contenir les deux, le format ne change pas), session en double refusée, clé de carte bien formée (`isCardKey`), `state`, `path`, `rating` et `lastRating` parmi leurs valeurs, nombres positifs ou nuls (entiers pour `scheduledDays`, `learningSteps`, `reps`, `lapses`), textes non vides, `typedAnswer` facultatif, carte en double refusée. Une date doit être exactement au format ISO écrit par l'export ; elle redevient un `Date` avant toute écriture (une chaîne fausserait le tri par `due` et rendrait `isDue` faux sans erreur). Puis D45, et `replaceUserData` écrit les tables dans une seule transaction (les réglages seulement en version 4 à 7), `studyDay` recalculé par `studyDay(answeredAt)` comme à l'enregistrement (D39). Toute erreur n'écrit rien.

Statuts et déblocage (#21, `regles.md` §5 et §11) :

- `cardStatus(card)` (`src/domain/card/status.ts`) : `new` sans carte, `seen` si `lastRating` vaut `Again`, puis selon `stability` : `inProgress` sous 7 jours, `known` de 7 inclus à 21 exclu, `mastered` à partir de 21. `isKnownOrBetter(status)` : `known` ou `mastered`.
- `isWordAvailable(word, cardsByKey)` (`src/domain/session/unlock.ts`) : vrai si le mot a déjà une carte `word:<rang>:jp_fr` (il reste actif), sinon si chacun de ses `prerequisiteKanji` est `known` ou mieux d'après sa carte `kanji:<caractère>:meaning`. Un mot en kana n'a aucun kanji prérequis : il est toujours disponible (D59). Utilisé par la composition de session (#23).

Complétion JLPT (#53, `regles.md` §11, D95) : `jlptCompletion(kanji, cards)` (`src/domain/stats/completion.ts`) rend une `LevelCompletion` (`{ level, completed, total }`) par niveau, N5 à N1 puis `null` (« Hors JLPT »), même vide : `total` = kanji du référentiel à ce niveau, `completed` = ceux dont la carte `kanji:<caractère>:meaning` est `known` ou mieux (`cardStatus`, `isKnownOrBetter`). Les cartes de mots et les cartes de kanji absents du référentiel ne comptent pas. `completionPercentText(completed, total)` donne le pourcentage à afficher, arrondi à l'entier inférieur, « < 1 % » si au moins un kanji est complété mais moins de 1 %, « 0 % » sans kanji complété ou si `total` vaut 0. `loadJlptCompletion()` (`src/application/stats.ts`) lit le référentiel des kanji et les cartes, sans rien écrire.

Graphiques par jour (#64, `regles.md` §11, D99) : `chartDays(now)` (`src/domain/stats/daily-activity.ts`) donne les `CHART_DAYS` (30) derniers jours d'étude, du plus ancien au jour en cours ; `dailyActivity(reviews, now)` rend une `DailyActivity` (`{ day, answers, errors, errorRate }`) par jour, `errors` = réponses notées Again d'après leur chemin (`rating(path)`), `errorRate` = `errors / answers`, `null` sans réponse ; une réponse compte pour `studyDay(answeredAt)`, hors fenêtre elle est ignorée. `loadDailyActivity(now)` (`src/application/stats.ts`) lit les révisions de ces jours par `loadReviewsOn(days)` (index `studyDay`, un seul intervalle `between`), sans rien écrire. `BarChart.vue` (`src/ui/shared/`, partagé avec la tuile « Dernière note », D109) dessine une barre par jour en SVG (une valeur 0 : un trait ; `null` : rien), masqué aux lecteurs d'écran, avec des lignes de repère à chaque quart de la hauteur (D112 : `referenceLines(max, unit)`, `src/domain/stats/chart-scale.ts`, valeurs en HTML à gauche du SVG, lignes en `vector-effect: non-scaling-stroke`), et le premier et le dernier jour quand `days` est donné (la tuile « Dernière note » n'en donne pas) ; l'échelle des réponses est `countChartMax` du plus grand nombre de réponses (multiple de 4 supérieur, au moins 4), celle du taux de 0 à 1 (prop `percent`). Chaque graphique est une tuile, `RouterLink` vers son sous-écran (`dailyAnswers`, `dailyErrors`, état `subScreenState()`) ; `DailyValuesScreen.vue` (`src/ui/stats/`, prop `chart` : `answers` ou `errors`, donnée par la route) relit `loadDailyActivity(now)` et en affiche le tableau par `ValuesTable.vue` (`src/ui/shared/`, D110), comme `ScoresScreen.vue`.

Tuile « Dernière note » (#55, `regles.md` §11, D109) : `isFinished(session)` (`src/domain/session/session-record.ts`) dit si une session est terminée (elle a une note) et en fait une `FinishedSession` ; `scoreText(score)` donne « 16,7 / 20 » (tuile, sous-écran et écran de fin). `loadFinishedSessions(count)` (`infrastructure/database.ts`) parcourt l'index `startedAt` à rebours, saute les sessions interrompues et s'arrête aux `count` premières terminées ; `loadLatestScores()` (`src/application/stats.ts`) en lit `SCORE_CHART_SESSIONS` (7) et les rend de la plus ancienne à la plus récente, sans rien écrire. `LastScoreTile.vue` (`src/ui/shared/`) reçoit ces sessions et dessine la tuile : dernière note, date, `BarChart` (sept valeurs, des `null` en tête quand il y a moins de sept sessions, échelle de 0 à 20, sans jours ni tableau), `TileChevron`, le tout dans un `RouterLink` vers `scores` (état `subScreenState()`). `HomeScreen.vue` lance `loadLatestScores()` à chaque relecture, juste après `settleLatestSession` et en parallèle de `nextSessionSize`, avec son propre compteur, et affiche la tuile (`h2`) une fois le bouton affiché ; `StatsScreen.vue` la lit avec ses autres statistiques et l'affiche (`h3`) après « Les plus ratés » ; `ScoresScreen.vue` la relit et affiche le tableau. Aucune session terminée : aucune tuile.

Tuile « Moyenne » (#86, `regles.md` §11, D111) : `loadWeightedScores()` (`infrastructure/database.ts`) lit les sessions, garde les terminées et compte les révisions de chacune par l'index `sessionId`, sans lire les révisions (une `WeightedScore` : `{ endedAt, score, answers }`). `averageScore(sessions, now)` (`src/domain/stats/average-score.ts`) en fait une `AverageScore` : `overall`, Σ(note × réponses) / Σ réponses, et `months`, une `MonthlyAverage` (`{ month, score, sessions }`) par mois de `averageMonths(now)` (les `AVERAGE_MONTHS`, 12, du plus ancien au mois du jour d'étude courant), une session comptant pour le mois de `studyDay(endedAt)` ; une session sans réponse ne pèse rien ; `null` sans réponse du tout. `loadAverageScore(now)` (`src/application/stats.ts`) enchaîne les deux, sans rien écrire. `AverageScoreTile.vue` (`src/ui/shared/`) dessine la tuile (moyenne, `BarChart` de 12 valeurs, `null` un mois sans session, échelle de 0 à 20, `TileChevron`) dans un `RouterLink` vers `average` (état `subScreenState()`) ; `HomeScreen.vue` la lit avec `loadLatestScores()`, sous le même compteur, et l'affiche (`h2`) après « Dernière note » une fois le bouton affiché ; `StatsScreen.vue` la lit avec ses autres statistiques et l'affiche (`h3`) après « Dernière note » ; `AverageScreen.vue` la relit et affiche le tableau des mois par `ValuesTable.vue`. Aucune session terminée : aucune tuile.

Plus ratés (#54, `regles.md` §11, D96 à D98) : `mostFailedItems(kanji, words, cards, max, now)` (`src/domain/session/session.ts`) rend les éléments de session (`FailedItem` : `SessionItem` plus `lapses` et `status`, par `cardStatus`) dont la carte `meaning`, `jp_fr`, `fr_jp` ou `reading` a au moins un oubli, triés par `lapses` décroissant, puis `due` croissant, puis kanji (ordre d'introduction) avant mots (ordre du CSV, `jp_fr`, `fr_jp` puis `reading`), une seule facette par mot : celle qui a le plus d'oublis, puis celle dont `lastReview` est le plus ancien, puis la `fr_jp`, la `reading` et la `jp_fr` (`oneFacetPerWord`, avant le tri, D103, D117), et aucune dont une autre facette du mot a été révisée le jour d'étude de `now` (D116), au plus `max`. `loadMostFailed(now)` (`application/session.ts`) l'appelle avec `settings.maxSessionQuestions` et ajoute à chaque élément ses notes et ses mots vus (`MostFailedItem`, même calcul que pour une question : `detailedItems`), sans rien écrire. `StatsScreen.vue` n'en affiche que le nombre, sur une tuile (`RouterLink` vers `mostFailed`, un simple bloc quand il n'y en a aucun) ; `MostFailedScreen.vue` affiche une fiche par élément et « Réviser les plus ratés (N) ». `startMostFailedSession(now)` (`application/session.ts`) compose la même suite, sans mélange, et la donne à `beginSession(type, items, …)`, partagé avec `startSession`, qui lève `SessionInProgressError` si une session peut être reprise (`settleLatestSession`, D79, D97) ; sinon : QCM tirés, notes et mots vus lus, session enregistrée avec son type et ses questions. La note, la fin, la reprise et l'abandon ne dépendent pas du type. Le compte de l'accueil (`nextSessionSize`) n'en tient pas compte.

Une carte répondue aujourd'hui est due un jour d'étude suivant (D27) : elle ne revient pas dans la session suivante du même jour, ni les autres facettes du mot (D116). `startSession` mélange ensuite révisions et nouveautés (`shuffle(items, Math.random)`, D50). Session vide (rien de dû, quota atteint) : l'accueil l'indique au lieu de démarrer une session (D51). Taille de session (#43, D87) : `sessionSize(kanji, words, cards, settings, now)` (`src/domain/session/session.ts`) rend `{ questions, available }` : `questions` est la longueur de ce que `composeSession` composerait, `available` le nombre de révisions dues (sans limite) plus les nouveaux kanji, mots, `fr_jp` et lectures dans le reste de leur quota. Les deux fonctions partagent `onOffer` (ce qui est offert, avant la limite) et `capped` (la taille maximale, D62). `nextSessionSize(now)` (`application/session.ts`) lit le référentiel, les cartes et les réglages, comme `startSession`, sans rien écrire. `HomeScreen.vue` l'appelle à chaque affichage et à chaque retour au premier plan (`visibilitychange`, écouteur posé au montage, retiré au démontage), après `settleLatestSession` et seulement sans session à reprendre ; les deux résultats s'affichent ensemble, une relecture dépassée par une plus récente est ignorée. Le bouton affiche « Réviser (N) », ou « Réviser (N / total) » si N < total, « Réviser » sans nombre si le compte échoue, ou désactivé si N = 0 (avec « Rien à réviser », relié par `aria-describedby`, D51). Identifiant de session : `crypto.randomUUID()`. Chaque réponse est enregistrée dès que son chemin est connu (D42).

Sessions et note sur 20 (#27, D75, D76) : `startSession` enregistre la session composée, si elle a au moins une question (`addSession({ id, type: 'normal', startedAt })` ; `type: 'mostFailed'` pour une session plus ratés, D97). Quand la réponse enregistrée est celle de la dernière question, `useSession()` (`src/ui/session/use-session.ts`) appelle `finishSession(id, now)` (`src/infrastructure/database.ts`, réexporté par `application/session.ts`) : une transaction lit les révisions de la session (index `sessionId`), calcule `sessionScore(paths)` (`src/domain/session/session-record.ts`) et réécrit la session avec `endedAt` et `score` (`get` puis `put`, pas `update`, D75). L'écran de fin affiche la note rendue, arrondie à une décimale. `hasUserData()` compte aussi les sessions.

Reprise d'une session interrompue (#45, D78 à D80) : `startSession` enregistre aussi les questions de la session (`questions` : clé de carte et QCM tiré, dans l'ordre posé). À chaque affichage de l'accueil, `HomeScreen.vue` appelle `settleLatestSession(now)` (`application/session.ts`) : `loadLatestSession()` (index `startedAt`) puis `loadSessionReviews(id)` (index `sessionId`), et `interruptedSession(session, answers, now)` (`src/domain/session/session-record.ts`) rend `resumable` (`{ id, questions, position }`, première question sans réponse), `answered` (date de la dernière réponse : `settleLatestSession` appelle `finishSession` à cette date) ou `null` (terminée, sans questions, jour d'étude précédent). Tant que la lecture n'est pas finie, l'accueil n'affiche aucun des deux boutons ; un échec est journalisé et affiche « Réviser ». « Reprendre la session (position + 1 / total) » relit la dernière session (`settleLatestSession`, l'accueil a pu rester ouvert après 4 h) puis appelle `resumeSession(resumable)` : référentiel et cartes relus, `resumedItems(questions, kanji, words)` (`src/domain/session/session.ts`) rend les éléments avec leurs choix stockés, notes et mots vus relus (même calcul que `startSession`) ; l'accueil ouvre la session à `position`. Une clé de carte absente du référentiel : `resumeSession` journalise l'erreur, appelle `abandonSession(id)` (la ligne perd `questions`) et rend `null`, l'accueil affiche alors « Réviser (N) ». `finishSession` note toutes les révisions de la session et réécrit la ligne sans `questions`.

## 4. Tests (validé)

Vitest, sur la logique uniquement : composition de session, règles de déblocage, import de l'existant, note sur 20, script des données de référence. Le stockage Dexie est testé directement avec `fake-indexeddb`. Pas de tests unitaires de composants Vue.

Playwright, pour quelques tests de bout en bout (fumée) sur le build de production : PWA hors ligne, parcours nominal du quiz, retour arrière (`page.goBack()`, D82). Chrome du système (`channel: 'chrome'`), aucun navigateur téléchargé. Hors du hook de pre-commit ; lancés avant chaque déploiement (D34).

## 5. Dépôt et déploiement (validé)

- Dépôt GitHub public. Code sous MIT. Données kanji sous CC-BY-SA 4.0 (attribution KANJIDIC2 / EDRDG), nos traductions des sens (`kanji-meanings-fr.json`) comprises : œuvre dérivée, même licence (D70).
- Hébergement : GitHub Pages, servi depuis la branche `gh-pages`.
- Domaine : `tango.bdesprez.com`, via un enregistrement CNAME chez Ionos vers `brunojunior.github.io`, plus un fichier `CNAME` dans le build. HTTPS forcé dans les réglages Pages.
- Déploiement manuel, sans CI, depuis `main` à jour : `npm run deploy` (`scripts/deploy.sh`) refuse une copie de travail modifiée ou une autre branche que `main`, lance les tests e2e (qui buildent `dist/`), puis pousse `dist/` en un seul commit forcé sur la branche `gh-pages` (D35).
- `public/CNAME` et `public/.nojekyll` sont copiés dans le build ; `.nojekyll` désactive le traitement Jekyll de Pages.
- Routeur en mode hash : GitHub Pages ne sait pas renvoyer `index.html` pour une URL inconnue, une URL `/#/…` n'en a pas besoin (D81).

## 6. Architecture (validé)

Architecture hexagonale **légère**, avec le langage commun (« ubiquitous language ») du DDD. Pas de DDD tactique complet (pas d'événements de domaine, pas de CQRS).

```
src/
  domain/           # TypeScript pur, testé en TDD : aucune dépendance à Vue, Dexie ou au navigateur
    reference/      # Kanji, Word : référentiel en lecture seule
    card/           # Card, CardKey, CardNote, Review, statuts, jour d'étude
    session/        # composition de session, plus ratés, QCM, vérification de la saisie, mots vus, déblocage, SessionRecord et note sur 20
    backup/         # sauvegarde, import de l'ancien suivi, validation des fichiers
    settings/       # Settings
    stats/          # complétion JLPT, activité par jour, moyenne
  application/      # Cas d'usage, sous forme de fonctions : startSession, answerQuestion,
                    # importLegacyProgress, exportBackup, importBackup, loadJlptCompletion,
                    # loadDailyActivity, loadLatestScores, loadAverageScore
  infrastructure/   # Dexie (stockage), chargement des JSON de référence
  ui/               # Vue 3 : appelle uniquement les cas d'usage. App.vue, router.ts, style.css
    shared/         # composants partagés : AppButton, AppTile, AverageScoreTile, BarChart, HeaderIconLink, HeaderScreen, FuriganaText, ItemDetail, LastScoreTile, TileChevron, ValuesTable
    home/           # HomeScreen
    session/        # SessionScreen, QuestionScreen, CorrectionScreen, use-session.ts
    stats/          # StatsScreen, MostFailedScreen (parcours des plus ratés), ScoresScreen (dernières notes),
                    # DailyValuesScreen (valeurs d'un graphique par jour), AverageScreen (moyenne par mois)
    backup/         # BackupScreen
    settings/       # SettingsScreen
```

Règles :

- Le domaine ne dépend ni de Vue, ni de Dexie, ni du navigateur. Il peut utiliser une bibliothèque de calcul pur : `ts-fsrs` est encapsulé dans un seul module du domaine (`src/domain/card/card.ts`), qui traduit nos notes (Good, Hard, Again) et nos cartes, et applique la configuration (D27, D48).
- Les dépendances pointent vers l'intérieur : `ui` → `application` → `domain` ; `application` → `infrastructure`.
- `src/domain/` et `src/ui/` sont groupés par fonctionnalité (#70) ; `src/application/` et `src/infrastructure/` restent à plat. Dans le domaine, les dépendances vont dans un seul sens : `session`, `backup`, `stats`, `settings` → `card` → `reference`. Un groupe de fonctionnalité peut en utiliser un autre sans cycle (aujourd'hui `session` → `settings`, `backup` → `session` et `settings`) ; `card` et `reference` n'importent jamais un groupe de fonctionnalité.
- **Pas de port par principe** : une interface n'est créée que lorsqu'un 2e adaptateur existe vraiment.
- L'heure courante est un simple paramètre `now: Date` des fonctions du domaine, ce qui rend les tests de dates déterministes.
- Interface : voir « Écrans et navigation » ; un échec de chargement ou d'enregistrement affiche un message (D43).

### Écrans et navigation (validé, D81 à D84)

`vue-router` en mode hash (`src/ui/router.ts`), monté par `src/main.ts`. `App.vue` est la coquille : en-tête, `RouterView`, pied de page (attribution), message d'erreur à la place de l'écran (effacé quand la route change) et pause de 350 ms à chaque changement d'écran (D43). Styles en utilitaires Tailwind dans les gabarits, jetons et styles de base dans `src/ui/style.css` (D94). Composants partagés, dans `src/ui/shared/` : `AppButton.vue` (boutons), `ItemDetail.vue` (tout ce que montre la correction d'un kanji ou d'un mot, avec son bandeau « Kanji » ou « Vocabulaire », D98 : correction et fiches des plus ratés), `HeaderIconLink.vue` (icônes de l'en-tête), `HeaderScreen.vue` (écrans de l'en-tête, Statistiques, Sauvegarde et Paramètres : titre puis contenu en haut, D93).

| Route | Nom | Composant (`src/ui/<fonctionnalité>/`) | Contenu |
| --- | --- | --- | --- |
| `/` | `home` | `HomeScreen.vue` | « Reprendre la session (n / total) » ou « Réviser (N) » / « Réviser (N / total) » (D87), « Rien à réviser » ; dessous, la tuile « Dernière note », qui ouvre `/scores` (D109), puis la tuile « Moyenne », qui ouvre `/average` (D111) |
| `/session` | `session` | `SessionScreen.vue` | Question, QCM, correction (`QuestionScreen.vue`, `CorrectionScreen.vue`), fin et note ; aucune entrée d'historique par question |
| `/stats` | `stats` | `StatsScreen.vue` | Une `section` par statistique sous son `h3` (D95) : « Complétion JLPT », une ligne par niveau (N5 à N1, « Hors JLPT ») avec « completed / total (n %) » et une barre `<progress>` nommée par le niveau ; « Les plus ratés », une tuile avec leur nombre qui ouvre `/stats/most-failed`, ou « Aucun élément oublié pour l'instant. » (D96) ; « Réponses par jour » et « Taux d'erreur par jour », deux graphiques en barres sur 30 jours d'étude, chacun une tuile qui ouvre le tableau de ses valeurs, `/stats/answers` ou `/stats/error-rate` (D99, D110) ; entre « Les plus ratés » et ces graphiques, la tuile « Dernière note », qui ouvre `/scores` (D109), puis la tuile « Moyenne », qui ouvre `/average` (D111) |
| `/stats/most-failed` | `mostFailed` | `MostFailedScreen.vue` | Sous-écran de Statistiques (D98) : « Réviser les plus ratés (N) », « Précédent », position, « Suivant », puis une bande à défilement horizontal (`scroll-snap`), une fiche `ItemDetail` par élément avec « Oublis » et « Statut » |
| `/stats/answers`, `/stats/error-rate` | `dailyAnswers`, `dailyErrors` | `DailyValuesScreen.vue` | Sous-écrans de Statistiques, ouverts par la tuile de chaque graphique par jour (D110) : « Réponses par jour » ou « Taux d'erreur par jour », tableau des 30 jours d'étude (« Jour », « Réponses » ou « Taux d'erreur »), le plus récent en bas |
| `/scores` | `scores` | `ScoresScreen.vue` | Sous-écran de l'accueil ou de Statistiques, ouvert par la tuile « Dernière note » (D109) : « Dernières notes », tableau des 7 dernières sessions terminées au plus (« Session », « Note »), la plus récente en bas, ou « Aucune session terminée pour l'instant. » |
| `/average` | `average` | `AverageScreen.vue` | Sous-écran de l'accueil ou de Statistiques, ouvert par la tuile « Moyenne » (D111) : « Moyenne par mois », tableau des 12 derniers mois (« Mois », « Moyenne » avec le nombre de sessions), le plus récent en bas, ou « Aucune session terminée pour l'instant. » |
| `/backup` | `backup` | `BackupScreen.vue` | Export, restauration et import de l'ancien suivi, avec leur message de résultat ; on ne le quitte pas pendant l'une de ces opérations (garde `onBeforeRouteLeave`, D86) |
| `/settings` | `settings` | `SettingsScreen.vue` | Formulaire des six réglages numériques et du thème (radios, D107), en trois tuiles `fieldset` titrées (« Nouveautés par jour (0 à 100) », dont les champs n'ont pas de bornes, D118 ; « Révisions » ; « Thème », D113), « Enregistrer » et son message, effacé à la saisie ; champ refusé marqué (`aria-invalid`, `aria-describedby`), focalisé, son message dessous (D92) ; pas de garde de sortie |

Une route inconnue mène à l'accueil. `/session` sans session en mémoire (rechargement) mène à l'accueil (garde `beforeEnter`), qui propose la reprise.

En-tête : « Tango », puis, hors session, trois liens-icônes en SVG, dans cet ordre (graphique en barres « Statistiques », disquette « Sauvegarde », roue dentée « Paramètres », `aria-label`, D84 amendée) ; l'écran ouvert porte `aria-current="page"`. Hors session, « Tango » est un lien vers l'accueil (maison en SVG, nom accessible « Tango, accueil ») : `goHome()` fait `router.back()` si l'accueil est juste derrière, sinon `replace` (ouverture directe), sans jamais ajouter d'entrée (D84).

Retour arrière (Android ou navigateur, D82) :

| Écran | Retour |
| --- | --- |
| Accueil | Quitte l'appli |
| Statistiques, Sauvegarde, Paramètres | Accueil : depuis un autre écran que l'accueil, les icônes de l'en-tête remplacent l'entrée courante (D82) ; depuis un sous-écran, l'icône de l'écran juste derrière revient en arrière (D98). Exception : Sauvegarde ou Paramètres ouvert depuis un sous-écran de Statistiques le remplace, Statistiques reste derrière : le retour mène à Statistiques (D82 amendée) |
| Parcours des plus ratés, valeurs d'un graphique par jour | Statistiques (sous-écran, ouvert par `push`, D98, D110) |
| Session : question, QCM, correction | Accueil ; les réponses déjà enregistrées le restent (D42), « Reprendre la session (n / total) ». Une session plus ratés s'ouvre aussi juste au-dessus de l'accueil (`openSessionAboveHome`, D97) ; si l'accueil n'est pas derrière (ouverture directe, rechargement), elle remplace le parcours et le retour mène à l'écran d'avant, ou quitte l'appli |
| Session : fin | Accueil (session terminée : « Réviser (N) », relu) |
| Erreur | Accueil |

« Retour à l'accueil » (fin, erreur pendant la session) fait `goHome()` une seule fois : une entrée en arrière si l'accueil est juste derrière, deux depuis un sous-écran marqué `twoAboveHome` (`subScreenState()`, D98), sinon `replace` ; l'historique ne garde jamais une session derrière l'accueil. Une session lancée depuis l'accueil ou le parcours des plus ratés ne s'ouvre que si cet écran est encore affiché à la fin du chargement (#42, D97).

État partagé (D83) : `useSession()` (`src/ui/session/use-session.ts`), composable à état de module, porte la session en cours (session, position, premier choix, choix du QCM, saisie, note, `busy`, erreur) et les actions de réponse. Quitter `/session` vide la session en mémoire. L'état propre à l'accueil reste dans `HomeScreen.vue` ; celui de l'écran Sauvegarde (occupé, message de résultat) dans `BackupScreen.vue` (D85) ; celui de l'écran Paramètres (valeurs saisies, message) dans `SettingsScreen.vue`, qui passe par `src/application/settings.ts` (`loadSettings`, `checkSettings`, `saveSettings`) ; celui de l'écran Statistiques (complétion et nombre de plus ratés lus, erreur) dans `StatsScreen.vue`, qui passe par `src/application/stats.ts` et `loadMostFailed` ; celui du parcours (éléments, position) dans `MostFailedScreen.vue`, qui lance la session plus ratés par `startMostFailedSession` et `useSession()`.
- Termes du domaine : voir `glossaire.md`.

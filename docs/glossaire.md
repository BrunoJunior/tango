# Glossaire (langage commun)

> Les docs de cadrage sont en français, le code en anglais. Ce tableau fait le lien.

| Français | Code | Définition |
| --- | --- | --- |
| Kanji | `Kanji` | Caractère du référentiel jōyō |
| Mot | `Word` | Entrée du CSV, identifiée par son rang |
| Élément | `Item` | Un kanji ou un mot |
| Facette | `Facet` | Ce qu'on teste sur un élément : `meaning` (sens d'un kanji), `jp_fr`, `fr_jp`, `reading` (lecture d'un mot) |
| Carte | `Card` | Un élément + une facette, avec son état FSRS |
| Révision | `Review` | Une réponse donnée sur une carte. Ne pas confondre avec la tuile « Révisions » des Paramètres |
| Nouveautés par jour (tuile) | `NEW_ITEMS`, `GROUP_OF` (`SettingsScreen.vue`) | Tuile des Paramètres : les quatre quotas du jour, « Kanji », « Vocabulaire Jp - Fr », « Vocabulaire Fr - Jp » et « Lectures », bornes dans le titre (D113, D118) |
| Révisions (tuile) | `GROUP_OF` (`SettingsScreen.vue`) | Tuile des Paramètres : taille maximale de session et rétention cible (D113) |
| Chemin de réponse | `AnswerPath` | `L+`, `L-`, `Q+`, `Q-`, `?` |
| Premier choix | `Claim` | Ce que l'utilisateur choisit sur la question : Je sais (`know`), Pas sûr (`unsure`) ou Je ne sais pas (`dontKnow`) |
| Auto-évaluation | `SelfAssessment` | Ce que l'utilisateur déclare : Je sais (`know`) puis juste ou faux, Pas sûr (`unsure`) puis bon ou mauvais choix (`wasRight`), ou Je ne sais pas (`dontKnow`). Donne le chemin de réponse |
| QCM | `MultipleChoice`, `kanjiChoices()`, `wordChoices()`, `japaneseChoices()`, `readingChoices()` | Les 4 choix proposés après « Pas sûr » (`choices`, dans l'ordre d'affichage) et la bonne réponse (`answer`), tirés au lancement de la session (D66 à D68) |
| Mauvaise réponse (QCM) | — | Choix faux du QCM : sens d'un autre kanji ou traduction d'un autre mot, sans sens commun avec les autres choix (D67) ; pour une lecture, la lecture d'un autre mot, jamais identique à la bonne (D117) |
| Note FSRS | `Rating` | `Again`, `Hard`, `Good` |
| État FSRS | `CardState` | `new`, `learning`, `review`, `relearning` : état d'une carte dans FSRS. Ne pas confondre avec le statut, calculé à partir de lui |
| Statut | `Status`, `cardStatus()` | `new` (nouveau), `seen` (vu), `inProgress` (en_cours), `known` (connu), `mastered` (assimile). Calculé depuis la carte (`regles.md` §11) ; un élément sans carte est `new`. `learning` est évité : il entre en conflit avec `State.Learning` de ts-fsrs. |
| Connu ou mieux | `isKnownOrBetter()` | Statut `known` ou `mastered` : condition du déblocage d'un mot, et d'un kanji complété |
| Complétion JLPT | `jlptCompletion()`, `LevelCompletion`, `completionPercent()`, `completionPercentText()`, `JlptRings`, `JlptScreen`, `jlpt` (route) | Par niveau JLPT (N5 à N1, puis « Extra », `level: null`) : kanji complétés (`completed`, statut connu ou mieux) sur kanji du référentiel (`total`) ; pourcentage arrondi à l'entier inférieur, « < 1 % » sous 1 % mais pas à 0 (D95). Kanji seulement. Dessinée en anneaux concentriques sur Statistiques ; tableau sur le sous-écran « Complétion JLPT » (D119) |
| Extra | `jlptLevelName()`, `level: null` | Groupe des kanji sans niveau JLPT, anneau extérieur de la complétion JLPT ; remplace « Hors JLPT » (D119) |
| Activité par jour | `dailyActivity()`, `DailyActivity`, `chartDays()`, `CHART_DAYS`, `loadDailyActivity()`, `BarChart` | Pour chacun des 30 derniers jours d'étude : nombre de réponses (`answers`), d'erreurs (`errors`, notées Again : `L-`, `Q-`, `?`) et taux d'erreur (`errorRate`, `null` un jour sans réponse) ; les deux graphiques de l'écran Statistiques (D99) et leurs sous-écrans |
| Plus ratés | `mostFailedItems()`, `FailedItem`, `MostFailedItem`, `loadMostFailed()`, `startMostFailedSession()` | Éléments oubliés au moins une fois (`lapses` > 0), les plus oubliés d'abord, au plus la taille maximale de session : le nombre de la tuile de l'écran Statistiques, les fiches du parcours et la session plus ratés (type `mostFailed`), sans nouveauté (D96) |
| Parcours des plus ratés | `MostFailedScreen`, `mostFailed` (route) | Sous-écran de Statistiques : une fiche par élément le plus raté, à faire défiler (D98) |
| Recherche | `search()`, `searchItems()`, `SearchScreen`, `search` (route), `useSearch()` | Écran ouvert par la loupe de l'en-tête : cherche un kanji ou un mot dans tout le référentiel, par sens, traduction, lecture, caractère ou forme (D120) |
| Fiches de la recherche | `SearchResultsScreen`, `searchResults` (route), `FoundItem`, `SEARCH_RESULT_CAP` | Sous-écran de Recherche : au plus 50 fiches trouvées, parcourues une à une, note personnelle modifiable (D120) |
| Fiche | `ItemDetail`, `SheetStrip` | Tout ce que la correction montre d'un élément ; les fiches des plus ratés et de la recherche se parcourent une à une dans une bande (D98) |
| Ligne de repère | `referenceLines()`, `ReferenceLine`, `countChartMax()` | Ligne horizontale d'un graphique en barres à 100, 75, 50 et 25 % de sa hauteur, valuée à gauche du dessin ; l'échelle des réponses est arrondie au multiple de 4 supérieur pour que chaque valeur soit entière (D112) |
| Valeurs d'un graphique par jour | `DailyValuesScreen`, `dailyAnswers`, `dailyErrors` (routes) | Sous-écrans de Statistiques ouverts par la tuile de chaque graphique par jour : le tableau de ses 30 valeurs, son alternative textuelle (D110) |
| Tableau des valeurs | `ValuesTable` | Tableau à deux colonnes (libellé, valeur) d'un sous-écran : les valeurs d'un graphique, une ligne chacune (D110) |
| Thème | `Theme`, `theme`, `THEME_LABELS`, `applyTheme()`, `data-theme` | Clair ou sombre : celui du téléphone (« Système », `system`, par défaut) ou celui choisi dans les Paramètres (« Clair », `light` ; « Sombre », `dark`), qui l'emporte (D107) |
| Tuile | `AppTile` | Bloc en verre dépoli posé sur le fond (statistiques, plus ratés, question, correction, « Complétion JLPT », « Dernière note », « Moyenne », groupes des Paramètres), opaque si la transparence est réduite (D105, D106) |
| Détail d'un élément | `ItemDetail`, `DetailedItem` | Tout ce que montre la correction d'un kanji ou d'un mot (sens, lectures, exemple, notes, mots vus…), avec son bandeau « Kanji » ou « Vocabulaire » ; repris par les fiches des plus ratés (D98) |
| Sous-écran | `subScreenState()`, `twoAboveHome` | Écran ouvert depuis un écran de l'en-tête ou depuis l'accueil, empilé une fois au-dessus de lui (D82 amendée, D98, D109, D111) |
| Oubli | `lapses` | Nombre de fois où une carte révisée a été notée Again (compté par FSRS) |
| Dernière note (carte) | `lastRating` | Note FSRS de la dernière révision d'une carte, enregistrée sur la carte (D58) : donne le statut `seen`. Ne pas confondre avec la tuile « Dernière note » |
| Dernière note (tuile) | `LastScoreTile` | Tuile de l'accueil et de l'écran Statistiques : note sur 20 de la dernière session terminée, sa date et le graphique des dernières notes ; ouvre le sous-écran « Dernières notes » (D109) |
| Session | `Session` | Une série de questions : normale (`startSession`) ou plus ratés (`startMostFailedSession`, D96) |
| Quota du jour | `dailyNewKanji`, `dailyNewWords`, `dailyNewFrJp`, `dailyNewReading` | Nombre maximal de nouveautés par jour : 20 kanji, 10 mots, 10 mots `fr_jp`, 10 lectures par défaut, réglables de 0 à 100 (D88, D102, D117). Une nouveauté le consomme à sa première réponse enregistrée |
| Nouveauté | `newKanji`, `newWords`, `newFrJp`, `newReading` | Élément encore sans carte, donc jamais répondu. Un nouveau `fr_jp` est un mot dont la carte `jp_fr` est `connu` ou mieux, sans carte `fr_jp` (D102) ; une nouvelle lecture, un mot écrit en kanji qui a une carte `jp_fr`, sans carte `reading` (D117) |
| Élément de session | `SessionItem`, `QuizItem` | Une question de la session : un kanji (carte `meaning`) ou un mot (carte `jp_fr`, `fr_jp` ou `reading`, `facet`), avec sa clé de carte (`kind` : `kanji` ou `word`). `QuizItem` y ajoute les notes de la carte, son QCM, pour un kanji ses mots vus, pour un mot `fr_jp` sa question française |
| Facette d'un mot | `WordFacet`, `facet`, `TIE_ORDER` | Ce qui est demandé d'un mot : `jp_fr` (japonais vers français), `fr_jp` (français vers japonais) ou `reading` (sa lecture, D117) ; jamais deux d'un même mot dans une session (D101) ; plusieurs facettes dues : celle révisée le moins récemment, à égalité la `fr_jp`, puis la `reading`, puis la `jp_fr` (D103, D117) ; jamais deux le même jour d'étude (D116) |
| Lecture (facette) | `reading`, `hasReadingFacet()`, `wordReadingCardKey()` | Facette d'un mot écrit en kanji jōyō, ni en kana ni hors jōyō (les mots qui ont des kanji prérequis) : sa forme kanji, sa lecture en kana attendue (D117) |
| Question de lecture | `readingQuestion()`, `ReadingQuestion` | Ce que la question `reading` montre d'un mot : sa forme kanji sans furigana, sa catégorie et, pour un homographe, sa traduction (D117) |
| Question française | `frenchQuestion()`, `FrenchQuestion` | Ce que la question `fr_jp` montre d'un mot : sa traduction sans précisions en japonais, sa catégorie et les autres mots de même traduction et catégorie (« Autre mot que 子 », `otherWords`) (D101) |
| Forme écrite | `writtenForm()` | Un mot écrit comme le montrent les choix `fr_jp` : forme kanji, ou kana d'un mot en kana, lecture entre parenthèses pour un homographe ou un mot hors jōyō (D101) |
| Mots vus (d'un kanji) | `seenWords`, `seenWordsWithKanji()`, `MAX_SEEN_WORDS_SHOWN` | Au plus 3 mots qui ont le kanji parmi leurs kanji prérequis et déjà une carte `jp_fr` au début de la session (statut `seen` ou mieux), par rang du CSV : affichés dans la correction du kanji (D73) |
| Okurigana | — | Kana qui suivent le kanji dans l'écriture d'un mot (言**う**). KANJIDIC les sépare de la lecture par un point (い.う) ; la correction les met entre parenthèses (`formatReading()`, D74) |
| Taille maximale de session | `maxSessionQuestions` | Nombre maximal de questions d'une session (50 par défaut, réglable de 10 à 200, D88), les révisions dues passant en premier |
| Rétention cible | `targetRetention` | Part des cartes, en pour cent, que FSRS vise à faire retrouver à leur date de révision (`request_retention`) : 90 par défaut, réglable de 70 à 97 ; ne vaut que pour les réponses suivantes (D89) |
| Paramètres | `Settings`, `DEFAULT_SETTINGS`, `SETTING_BOUNDS`, `checkSettings()`, `InvalidSettingError`, `withDefaults()`, `loadSettings()`, `saveSettings()` | Les sept réglages de l'utilisateur (quotas du jour, taille maximale de session, rétention cible, thème), un seul enregistrement de la table `settings` ; leurs bornes et leur validation (D88) |
| Taille de session | `SessionSize`, `sessionSize()`, `nextSessionSize()` | Nombre de questions de la session qui démarrerait maintenant (`questions`) et ce parmi quoi elle est choisie (`available` : toutes les révisions dues plus les nouveautés encore permises aujourd'hui), affichés sur le bouton de l'accueil : « Réviser (N) » ou « Réviser (N / total) » (D87) |
| Déblocage | `isWordAvailable()` | Un mot devient disponible quand tous ses kanji sont `known` ou mieux ; un mot en kana l'est toujours, un mot déjà introduit (il a une carte) le reste (D59) |
| Session enregistrée | `SessionRecord`, `SessionType` | Ligne de la table `sessions` : `id`, `type` (`normal` ou `mostFailed`, D97), `startedAt`, `questions` tant qu'elle n'est pas terminée, puis `endedAt` et `score` quand la dernière réponse est enregistrée. Une session interrompue n'a ni fin ni note (D75) |
| Question stockée | `SessionQuestion` | Une question d'une session, telle qu'enregistrée à son lancement : clé de carte et QCM tiré (D78) |
| Reprise de session | `ResumableSession`, `InterruptedSession`, `interruptedSession()`, `settleLatestSession()`, `resumeSession()`, `SessionInProgressError` | Une session interrompue reprise à sa première question sans réponse (`position`) : seulement la dernière lancée, le jour d'étude courant, une seule à la fois ; entièrement répondue, elle est terminée à l'accueil (D79) |
| Session abandonnée | `abandonSession()` | Session interrompue qui ne peut pas être reconstruite : ses questions sont retirées, elle n'est plus jamais proposée (D79) |
| Note sur 20 | `score`, `sessionScore()`, `scoreText()` | Résultat d'une session terminée : (`L+` + 0,5 × `Q+`) × 20 / nombre de réponses, stocké exact, affiché à une décimale : « 16,7 / 20 » (D76) |
| Session terminée | `FinishedSession`, `isFinished()`, `loadFinishedSessions()` | Session enregistrée qui a sa fin et sa note ; une session interrompue n'en est pas une (D75) |
| Dernières notes | `loadLatestScores()`, `SCORE_CHART_SESSIONS`, `ScoresScreen`, `scores` (route) | Notes des 7 dernières sessions terminées au plus, de la plus ancienne à la plus récente : graphique de la tuile « Dernière note » (accueil et Statistiques) et tableau du sous-écran « Dernières notes » qu'elle ouvre (D109) |
| Moyenne (tuile) | `AverageScoreTile`, `averageScore()`, `AverageScore`, `WeightedScore`, `loadWeightedScores()`, `loadAverageScore()` | Tuile de l'accueil et de l'écran Statistiques : moyenne des notes de toutes les sessions terminées, pondérée par leur nombre de réponses (la note de toutes leurs réponses réunies), et graphique de la moyenne de chacun des 12 derniers mois ; ouvre le sous-écran « Moyenne par mois » (D111) |
| Moyenne par mois | `MonthlyAverage`, `averageMonths()`, `AVERAGE_MONTHS`, `AverageScreen`, `average` (route) | Moyenne pondérée des sessions terminées dont le jour d'étude de fin tombe dans le mois (`YYYY-MM`), et leur nombre, pour le mois en cours et les 11 précédents ; `null` sans session : graphique de la tuile « Moyenne » et tableau de son sous-écran (D111) |
| Écran | `HomeScreen`, `SessionScreen`, `StatsScreen`, `MostFailedScreen`, `DailyValuesScreen`, `ScoresScreen`, `AverageScreen`, `BackupScreen`, `SettingsScreen` | Page de l'appli derrière une route : accueil (`home`), session (`session`), statistiques (`stats`), parcours des plus ratés (`mostFailed`), valeurs d'un graphique par jour (`dailyAnswers`, `dailyErrors`), dernières notes (`scores`), moyenne par mois (`average`), sauvegarde (`backup`), paramètres (`settings`) (D81) |
| Session en cours | `useSession()` | Session affichée par l'écran de session, en mémoire : position, premier choix, saisie, note (D83) |
| En-tête | — | Haut de l'écran : « Tango » et, hors session, les icônes Statistiques et Paramètres, « Tango » menant alors à l'accueil (D84) |
| Saisie | `TypedAnswer` | Réponse tapée par l'utilisateur (facultative) |
| Saisie reconnue | `matchesMeanings()`, `typedAnswerMatches()`, `matched` | Saisie dont chaque sens est un sens du kanji ou de la traduction du mot, sans casse, accents ni ponctuation autour : « Je sais » l'enregistre en `L+` sans auto-évaluation (D100) |
| Sens d'un texte | `splitMeanings()` | Les sens d'une liste de sens, d'une traduction ou d'une saisie : précisions entre parenthèses retirées, coupe sur « ; », « , » et « : » (D67, D100) |
| Saisie japonaise reconnue | `matchesJapanese()` | Saisie égale à la forme kanji ou à la lecture d'un mot, hiragana et katakana confondus : pour `fr_jp` (D100, D101) ; à la lecture seule pour `reading` (D117) |
| Mot en kana | `kanaUsual` | Mot habituellement écrit sans kanji : aucun prérequis |
| Kanji prérequis | `prerequisiteKanji` | Kanji jōyō d'un mot à connaître avant son déblocage. Jamais 々 ni un kanji hors jōyō ; aucun pour un mot en kana |
| Rang d'introduction | `introductionRank` | Position d'un kanji dans l'ordre d'apprentissage (`regles.md` §6), à partir de 1 |
| Catégorie | `category` | Catégorie grammaticale du mot (particule, nom, verbe…), colonne du CSV |
| Homographe | `homograph` | Mot dont la forme kanji apparaît plusieurs fois dans le CSV : la question affiche la lecture |
| Forme de la question | `questionForm()` | Ce que la question `jp_fr` montre d'un mot : la lecture (mot en kana), la forme kanji avec furigana (mot hors jōyō) ou la forme kanji seule, plus la lecture d'un homographe (D65) |
| Furigana | `furigana` | Lecture affichée au-dessus des kanji d'un mot : segments (`FuriganaSegment`) calculés au build par `splitFurigana()`, un groupe de kanji avec sa lecture ou des kana sans lecture (D60) |
| Mot hors jōyō | `nonJoyo` | Mot écrit en kanji dont tous les kanji sont hors jōyō (8 mots) : sa question affiche les furigana (D61) |
| Jour d'étude | `studyDay()` | Jour local avec bascule à 4 h du matin, au format `YYYY-MM-DD` |
| Fin du jour d'étude | `studyDayEnd()` | Prochaine bascule de 4 h du matin, heure locale, exclue. Une carte est due si sa date de révision la précède (`isDue()`) |
| Clé de carte | `cardKey` | Identifiant d'une carte : `kanji:<caractère>:meaning`, `word:<rang>:<facette>` |
| Particule | `isParticle()`, `PARTICLE_CATEGORY` | Mot dont la catégorie est exactement « particule » (40 mots, D71) |
| Note de particule | `ParticleNote`, `particleNote` | Rôle d'une particule et 2 ou 3 exemples d'emploi (`ExampleSentence` : `japanese`, `french`), tirés de `particle-notes.json` et affichés dans la correction (D72) |
| Note de carte | `CardNote` | Note d'erreur rattachée à une carte (`cardKey`, `text`), affichée avec la correction : la note personnelle ou un historique de l'import |
| Note personnelle | `personalNote`, `personalNoteText()`, `savePersonalNote()`, `NOTE_MAX_LENGTH` | Note de carte saisie dans le champ « Ta note » de la correction (500 caractères au plus) ou venue du fichier de l'ancien suivi (import retiré, D121) ; au plus une par carte, toute note de la carte qui n'est pas un historique (D115) |
| Note d'historique | `isHistoryNote()`, `HISTORY_NOTE_PREFIX` | Note de carte « Historique : … » écrite par l'import de l'existant (D54, import retiré, D121) ; jamais modifiable (D115) |
| Ancien suivi | — | Progression suivie sur Claude.ai (`suivi_japonais.json`), importée une fois (`regles.md` §8) ; import retiré, `LegacyProgress` supprimé (D121) |
| Ancien quiz | — | Quiz de l'existant : `1`, `2`, `3`, `3b`, `4`, `5` (`regles.md` §8) ; `LegacyQuiz` et `legacyQuizDate()` supprimés avec l'import (D121) |
| Données utilisateur | `UserData` | Tables personnelles : cartes, révisions, notes de carte, sessions, paramètres. Les données de référence n'en font pas partie (D20) |
| Sauvegarde | `Backup` | Fichier JSON de toutes les données utilisateur, exporté (`exportBackup()`) puis restauré (`importBackup()`) depuis l'écran Sauvegarde (`regles.md` §15, D56, D85) |

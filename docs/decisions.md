# Décisions

> Chaque décision indique son « pourquoi ». Statuts : **Validé**, **Proposé**, **Rejeté**, **Ouvert**.

## Décisions

| # | Décision | Pourquoi | Statut |
|---|----------|----------|--------|
| D1 | Application web, pas d'application native | Usage personnel sur téléphone, le web suffit | Validé |
| D2 | TypeScript compilé en JS, exécuté dans le navigateur | Pas de serveur, contrairement à PHP. | Validé |
| D3 | Pas de backend : base de données dans le navigateur | Contrainte C3 | Validé |
| D4 | V1 sans IA : sélection par algorithme, correction par auto-évaluation | Le choix des éléments est déterministe (répétition espacée). La correction du rappel libre est faite par l'utilisateur. Zéro coût, fonctionne hors ligne. | Validé |
| D5 | Cible : Android, téléphone uniquement | Pas de PC, donc pas de synchronisation entre appareils | Validé |
| D6 | Intervalles de révision en jours (et non en numéros de quiz) | Plus juste si le rythme des quiz est irrégulier | Validé |
| D7 | Export/import des données (fichier JSON) dès la V1 | Les données locales du navigateur peuvent être effacées. L'export sert de sauvegarde. | Validé |
| D8 | Un mot écrit habituellement en kanji n'est proposé que quand tous ses kanji sont `connu` ou mieux. Un mot écrit habituellement en kana peut être proposé sans prérequis. | Exemple : する (為る) ne doit pas attendre 為 | Validé |
| D9 | IA (correction du rappel libre, aide) : reportée après la V1 | Coût et clé API à évaluer le moment venu | Validé |
| D10 | Distribution : PWA statique sur **GitHub Pages**, domaine personnalisé `tango.bdesprez.com` | Dépôt public, donc gratuit. HTTPS automatique, ni script SSH ni `.htaccess`. Écartés : VPS Ionos (trop de configuration), puis mutualisé Ionos (plus de pièces que GitHub Pages). | Validé |
| D11 | Déroulé d'une question : voir `regles.md`, section 3 | Le QCM ne doit jamais suivre l'affichage de la réponse : il ne servirait plus à rien | Validé |
| D12 | Algorithme de révision : FSRS, via la bibliothèque `ts-fsrs` | Voir « Algorithme de révision » ci-dessous | Validé |
| D13 | Ordre des kanji : ordre strict de première apparition dans le CSV. Les kanji sautés dans l'existant (一, 俺, 様, 数, 第) sont réintégrés. | Aucune raison connue de les avoir sautés | Validé |
| D14 | Langues : discussions et documents de cadrage (`docs/`) en français ; code, commentaires et documentation du code en anglais | Préférence de l'utilisateur ; l'anglais est la norme pour le code | Validé |
| D15 | Nouveautés limitées par jour (20 kanji + 10 mots), pas par session | Plusieurs sessions par jour ne doivent pas multiplier les nouveautés ni faire exploser les révisions | Validé |
| D16 | `fr_jp` = carte FSRS distincte, créée quand le `jp_fr` du mot atteint `connu` | Facette plus difficile, introduite une fois le sens acquis | Validé |
| D17 | Pas de quiz sur les lectures seules des kanji. Les lectures s'apprennent via le vocabulaire, avec furigana. | Les lectures hors contexte coûtent du temps et de l'énergie pour peu de résultat | Validé |
| D18 | Saisie de la réponse à la 1re étape de la question, stockée en base | Garder une trace des erreurs ; base pour une future correction par IA | Validé |
| D19 | Interface en Vue 3 ; Vite + TypeScript + `vite-plugin-pwa` ; Dexie pour IndexedDB | Préférence de l'utilisateur pour Vue. Dexie évite la verbosité d'IndexedDB ; SQLite WASM est surdimensionné. Détails dans `technique.md`. | Validé |
| D20 | Données de référence (kanji, mots) en JSON statique livré avec l'appli ; seules les données utilisateur vont en base | Export limité aux données personnelles ; corriger une traduction ne demande aucune migration | Validé |
| D21 | Dépôt GitHub **public**. Code sous licence MIT ; données kanji dérivées de KANJIDIC2 sous CC-BY-SA 4.0, avec attribution. | Compte existant ; d'autres peuvent utiliser l'appli. Le CSV des mots a été généré par Claude. | Validé |
| D22 | Pas de protection par mot de passe | Aucune donnée sensible côté serveur ; l'utilisateur accepte que d'autres utilisent l'appli | Validé |
| D23 | Domaine : `tango.bdesprez.com` (単語 = vocabulaire). L'utilisateur crée, dans l'interface Ionos, un enregistrement CNAME vers `brunojunior.github.io`. | | Validé |
| D24 | Organisation en sprints définis par leur objectif (pas de durée fixe) ; backlog dans les GitHub Issues | Rythme de projet perso irrégulier ; les Issues sont liées aux commits et pilotables avec `gh` | Validé |
| D25 | Architecture hexagonale « légère » + langage commun DDD (glossaire). Couches séparées, mais un port n'est créé que lorsqu'un 2e adaptateur existe vraiment. Pas de DDD tactique complet. | Éviter le code spaghetti sans code en double. Voir `technique.md`, section 6. | Validé |
| D26 | Règles de codage dans `regles-codage.md` ; `CLAUDE.md` à la racine renvoie vers `docs/` | Règles appliquées à chaque session sans rappel | Validé |
| D27 | FSRS sans pas d'apprentissage court (`enable_short_term: false`) ; jour local avec bascule à 4 h | Une carte ratée ne doit pas revenir dans la même session ; une session tardive compte pour la veille | Validé |
| D28 | Catégorie grammaticale affichée sur la carte ; particules apprises comme le reste, avec une note de rôle et des exemples | Les particules sont essentielles ; la catégorie lève des ambiguïtés | Validé |
| D29 | Les données saisies pendant le sprint 1 sont jetables : purge au sprint 2, avant l'import de l'existant | Pas de FSRS au sprint 1 ; évite tout conflit avec l'import | Validé |
| D30 | Identifiant d'un mot = son rang dans le CSV, figé | Le CSV est une source figée du dépôt ; une régénération casserait les cartes | Validé |

## Distribution (D10)

Contrainte : pas d'hébergement à gérer, pas d'application native, simple à lancer sur Android.

| Option | Principe | Pour | Contre |
|--------|----------|------|--------|
| A. PWA sur hébergement statique gratuit (GitHub Pages, Cloudflare Pages) | On publie des fichiers statiques. Le téléphone installe l'appli depuis Chrome, qui marche ensuite hors ligne. | Le plus simple à installer et à mettre à jour. Rien à faire tourner. Stockage persistant pour une PWA installée. Même code TS. | Les fichiers de l'appli sont publics (pas les données, qui restent sur le téléphone). Attribution CC-BY-SA des kanji à afficher. |
| B. Fichier HTML unique ouvert en local (`file://`) | Un seul fichier copié sur le téléphone par USB | Aucun hébergement | Chrome Android limite fortement `file://`. Le stockage local y est peu fiable : gros risque de perte de données. |
| C. Capacitor (APK) | Le même code web est emballé dans un APK, installé par USB (`adb install`) | Pas d'hébergement. Même code TS. Stockage fiable. | Il faut le SDK Android pour compiler. Techniquement, c'est une appli native (une coquille autour du web). |
| D. React Native | Réécriture de l'interface en composants natifs | Vraie appli | Réécriture et outillage lourds. Contredit D1. |

Recommandation : **A**. Repli : **C** si on refuse toute publication en ligne. **B** et **D** sont écartées.

Décision : **A**, sur GitHub Pages (le VPS puis le mutualisé Ionos ont été écartés).

## Algorithme de révision (D12)

| Algorithme | Principe | Verdict |
|------------|----------|---------|
| Leitner (boîtes) | Des intervalles fixes par boîte. Réussite : boîte suivante. Échec : retour à la première boîte. | Simple, mais ne s'adapte pas à la difficulté propre de chaque élément |
| SM-2 | L'algorithme historique d'Anki (1987). Un facteur de facilité par élément. | Connu, mais dépassé par FSRS |
| HLR (Duolingo) | Conçu pour le vocabulaire. Il faut un modèle entraîné sur beaucoup de données. | Inadapté à un usage personnel |
| FSRS | Modélise la difficulté, la stabilité et la probabilité de rappel de chaque élément. Algorithme par défaut d'Anki depuis la version 23.10. | **Recommandé** |

Pourquoi FSRS :
- Ses tests de performance reposent surtout sur des révisions Anki, donc majoritairement sur de l'apprentissage de langues.
- On règle un taux de rétention cible (par exemple 90 %). Les intervalles en découlent.
- Ses paramètres par défaut fonctionnent sans entraînement. On peut les optimiser plus tard avec son propre historique.
- Il existe une implémentation TypeScript (`ts-fsrs`) : on ne réécrit pas un algorithme non trivial.

Conséquence : les statuts (`vu`, `en_cours`, `connu`, `assimile`) ne pilotent plus les révisions. Ils deviennent des libellés calculés à partir de l'état FSRS, pour l'affichage et les statistiques.

## Questions en cours

Aucune : cadrage V1 terminé (2026-11-29).

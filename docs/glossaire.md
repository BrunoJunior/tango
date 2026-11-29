# Glossaire (langage commun)

> Les docs de cadrage sont en français, le code en anglais. Ce tableau fait le lien.

| Français | Code | Définition |
|----------|------|------------|
| Kanji | `Kanji` | Caractère du référentiel jōyō |
| Mot | `Word` | Entrée du CSV, identifiée par son rang |
| Élément | `Item` | Un kanji ou un mot |
| Facette | `Facet` | Ce qu'on teste sur un élément : `meaning` (sens d'un kanji), `jp_fr`, `fr_jp` |
| Carte | `Card` | Un élément + une facette, avec son état FSRS |
| Révision | `Review` | Une réponse donnée sur une carte |
| Chemin de réponse | `AnswerPath` | `L+`, `L-`, `Q+`, `Q-`, `?` |
| Note FSRS | `Rating` | `Again`, `Hard`, `Good` |
| Statut | `Status` | `new` (nouveau), `seen` (vu), `inProgress` (en_cours), `known` (connu), `mastered` (assimile). Calculé depuis l'état FSRS. `learning` est évité : il entre en conflit avec `State.Learning` de ts-fsrs. |
| Session | `Session` | Une série de questions : normale ou plus ratés |
| Quota du jour | `DailyQuota` | Nombre maximal de nouveautés par jour (20 kanji, 10 mots) |
| Déblocage | `Unlock` | Un mot devient disponible quand tous ses kanji sont `known` ou mieux |
| Note sur 20 | `Score` | Résultat d'une session |
| Saisie | `TypedAnswer` | Réponse tapée par l'utilisateur (facultative) |
| Mot en kana | `kanaUsual` | Mot habituellement écrit sans kanji : aucun prérequis |
| Catégorie | `category` | Catégorie grammaticale du mot (particule, nom, verbe…), colonne du CSV |
| Homographe | `homograph` | Mot dont la forme kanji apparaît plusieurs fois dans le CSV : la question affiche la lecture |
| Jour | `StudyDay` | Jour local avec bascule à 4 h du matin |
| Clé de carte | `cardKey` | Identifiant d'une carte : `kanji:<caractère>:meaning`, `word:<rang>:<facette>` |

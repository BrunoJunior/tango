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
| Statut | `Status` | `new`, `seen`, `learning`, `known`, `mastered` (calculé depuis l'état FSRS) |
| Session | `Session` | Une série de questions : normale ou plus ratés |
| Quota du jour | `DailyQuota` | Nombre maximal de nouveautés par jour (20 kanji, 10 mots) |
| Déblocage | `Unlock` | Un mot devient disponible quand tous ses kanji sont `known` ou mieux |
| Note sur 20 | `Score` | Résultat d'une session |
| Saisie | `TypedAnswer` | Réponse tapée par l'utilisateur (facultative) |
| Mot en kana | `kanaUsual` | Mot habituellement écrit sans kanji : aucun prérequis |

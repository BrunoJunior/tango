# Règles métier

> Les sections marquées **(existant)** décrivent le fonctionnement actuel sur Claude.ai, déduit de `suivi_japonais.json`.
> Les sections marquées **(V1)** décrivent la nouvelle application.

## 1. Éléments révisés (existant)

| Type | Clé | Facettes testées |
|------|-----|------------------|
| Kanji | le caractère | `sens` uniquement (pas encore les lectures) |
| Vocabulaire | rang dans le CSV | `jp_fr` (japonais vers français) ; `fr_jp` (français vers japonais) pas encore introduit |

- Règle `fr_jp` : on ne teste jamais `jp_fr` et `fr_jp` d'un même mot dans le même quiz. `fr_jp` remplace `jp_fr` lors d'une révision.

## 2. Composition d'un quiz (existant)

- 20 kanji + 10 mots nouveaux par quiz, plus les révisions dues.
- Un quiz « annexe » peut exister (noté `3b` = annexe du quiz 3).

## 3. Déroulé d'une question (V1, validé)

Pas d'IA. L'utilisateur s'auto-évalue.

Règle clé : **le QCM n'est jamais proposé après l'affichage de la réponse**, sinon il ne sert à rien.

1. L'appli affiche l'élément (kanji ou mot).
2. L'utilisateur choisit : **Je sais** / **Pas sûr** / **Je ne sais pas**.
3. Selon le choix :
   - **Je sais** : la réponse s'affiche. L'utilisateur choisit **J'avais juste** ou **J'avais faux**. S'il avait faux, c'est un excès de confiance : pas de QCM.
   - **Pas sûr** : un QCM à 4 choix est proposé directement, sans afficher la réponse. La bonne réponse est l'un des 4 choix.
   - **Je ne sais pas** : la réponse s'affiche, pour apprendre. Pas de QCM.

| Parcours | Code |
|----------|------|
| Je sais, puis J'avais juste | `L+` |
| Je sais, puis J'avais faux | `L-` |
| Pas sûr, puis QCM réussi | `Q+` |
| Pas sûr, puis QCM raté | `Q-` |
| Je ne sais pas | `?` |

Les codes `L~` (partiel) et `Q?` disparaissent en V1. Le QCM n'a pas de choix « je ne sais pas ».

Mauvaises réponses du QCM (validé) :
- Kanji : sens de kanji qui partagent un composant avec le kanji testé (champ `parts`). Ce sont les confusions réelles observées (持 / 寺, 聞 / 耳).
- Mot : traductions de mots de la même catégorie grammaticale.

Codes existants (pour l'import de l'historique) :

| Code | Signification |
|------|---------------|
| `L+` | Rappel libre réussi |
| `L-` | Rappel libre faux |
| `L~` | Rappel libre partiel |
| `?`  | Non su (rappel libre) |
| `Q+` | QCM réussi |
| `Q-` | QCM raté |
| `Q?` | QCM « je ne sais pas » |

## 4. Statuts et intervalles de révision

Statuts : `nouveau` → `vu` → `en_cours` → `connu` → `assimile`.

**Existant** : intervalles comptés en numéros de quiz.

| Statut | Condition observée | Prochaine révision |
|--------|--------------------|--------------------|
| `vu` | Rappel libre et QCM ratés | quiz + 1 |
| `en_cours` | Rappel libre raté ou partiel, QCM réussi | quiz + 2 |
| `connu` | Rappel libre réussi (1re fois) | quiz + 4 |
| `assimile` | Rappel libre réussi une 2e fois | quiz + 8 |

**V1** : intervalles en jours (décision D6), calculés par FSRS (D12). Les statuts deviennent des libellés calculés à partir de l'état FSRS.

Correspondance entre parcours et notes FSRS (validé) :

| Parcours | Note FSRS |
|----------|-----------|
| `L+` (Je sais, juste) | Good |
| `Q+` (Pas sûr, QCM réussi) | Hard |
| `L-` (Je sais, faux) | Again |
| `Q-` (Pas sûr, QCM raté) | Again |
| `?` (Je ne sais pas) | Again |

La note Easy n'est pas utilisée.

## 5. Lien mot / kanji (V1)

- Un mot écrit habituellement en kanji n'est proposé que lorsque tous ses kanji ont déjà été vus.
- Un mot écrit habituellement en kana (colonne Remarque du CSV, ex. « Écrit surtout en kana ») peut être proposé sans prérequis.

## 6. Ordre d'apprentissage des kanji (existant, vérifié)

- Les kanji sont introduits dans l'ordre de leur **première apparition** dans les mots du CSV (trié par rang de fréquence), en ignorant les mots écrits habituellement en kana.
- Vérification : les 55 kanji du suivi suivent cet ordre, par lots de 20.
- Écarts constatés : 一, 俺, 様, 数 et 第 ont été sautés, sans raison connue. Dans un lot, l'ordre est mélangé.

**V1 (validé)** :
- Ordre strict de première apparition dans le CSV. Les kanji sautés sont réintégrés.
- Le CSV ne couvre que 954 des 2136 kanji jōyō. Les 1182 autres viennent ensuite, triés par JLPT (N5 vers N1) puis par rang de fréquence.
- 8 mots contiennent des kanji hors jōyō (叩 喧 嘘 嘩 噂 噛 嬉 揃 舐). Ces kanji ne sont pas dans la base : on ne les exige pas comme prérequis.

## 7. Correction (existant)

- Une réponse hors de la liste officielle de sens peut être acceptée si elle est juste (ex. « bien » pour 良). La décision est notée.
- Les erreurs significatives sont notées : confusion avec un autre kanji (持 / 寺), avec un homophone (よる), avec un autre mot (ずっと / とても).

## 8. Import de l'existant (proposé)

Dates des quiz (premier quiz il y a 4 jours, quiz 4 et 5 le même jour, matin et soir) :

| Quiz | Date |
|------|------|
| 1 | 2026-11-25 |
| 2 | 2026-11-26 |
| 3 et 3b | 2026-11-27 |
| 4 | 2026-11-28 (matin) |
| 5 | 2026-11-28 (soir) |

L'historique est rejoué dans FSRS, une révision par élément et par quiz. Correspondance des anciens codes :

| Codes d'un même quiz | Note FSRS |
|----------------------|-----------|
| `L+` | Good |
| `L~` puis `Q+` | Hard |
| `L-` ou `?` (quel que soit le QCM) | Again |
| `Q-` ou `Q?` | Again |

## 9. Composition d'une session (V1, validé)

- Une session = les révisions dues + les nouveautés du jour.
- Nouveautés limitées **par jour** : 20 kanji + 10 mots. Une 2e session dans la journée ne contient que les révisions dues, plus le reste du quota du jour s'il en reste.
- Facette `fr_jp` : carte FSRS distincte, créée quand le `jp_fr` du mot atteint le statut `connu`.
- On ne teste jamais `jp_fr` et `fr_jp` d'un même mot dans la même session.
- Taille maximale d'une session : **50 questions par défaut**, réglable. Les révisions dues passent en premier, les plus en retard d'abord. Les nouveautés ne sont ajoutées que s'il reste de la place.
- Ordre : révisions et nouveautés **mélangées**.
- Un mot écrit en kanji n'entre en session que si **tous ses kanji ont le statut `connu` ou mieux**. Un kanji vu pour la première fois dans la session ne débloque jamais un mot de cette même session.
- Les nouveaux mots sont pris dans l'ordre du CSV, parmi les mots débloqués (mots en kana ou mots dont tous les kanji sont connus).
- Les nouveaux éléments sont testés à froid, sans présentation préalable.
- Après un QCM, la correction complète s'affiche (furigana, exemple, notes).
- Chaque réponse est enregistrée immédiatement. Une session interrompue ne perd rien : la suivante reprend ce qui reste dû.
- Notes d'erreurs de l'existant : importées et affichées avec la correction. Pas de saisie de notes dans l'appli en V1.

## 10. Lectures et furigana (V1)

- Validé : pas de quiz sur les lectures seules des kanji. Les lectures s'apprennent via le vocabulaire.
- Validé : dans la question `jp_fr`, le mot s'affiche **sans** furigana. La correction affiche les furigana, la lecture, la traduction et l'exemple.
- Validé : les furigana couvrent la partie kanji du mot. L'okurigana commun est retiré de la lecture (見える + みえる donne 見(み)える). Pour un composé (日本 + にっぽん), les furigana couvrent tout le composé, sans alignement kanji par kanji.

## 11. Statistiques (V1)

Validé :
- **Note sur 20** de chaque session.
- **Taux de complétion par niveau JLPT** (kanji uniquement : le CSV ne donne pas de niveau JLPT pour les mots).
- **Éléments les plus ratés**, pour les réviser.

Validé :
- Note sur 20 = (nombre de `L+` + 0,5 × nombre de `Q+`) / nombre de questions × 20.
- Un kanji compte comme « complété » à partir du statut `connu`.
- Statuts calculés depuis l'état FSRS :

| Statut | Condition |
|--------|-----------|
| `nouveau` | Jamais révisé |
| `vu` | Dernière révision notée Again |
| `en_cours` | Stabilité < 7 jours |
| `connu` | Stabilité de 7 à 21 jours |
| `assimile` | Stabilité ≥ 21 jours |

- « Plus ratés » = tri par nombre d'oublis (`lapses` dans FSRS).
- L'écran des plus ratés affiche la liste et un bouton qui lance une session sur ces éléments. Les révisions de cette session mettent FSRS à jour normalement.

## 12. Saisie de la réponse (V1)

- Validé : à la 1re étape de la question, l'utilisateur saisit sa réponse, puis choisit Je sais / Pas sûr / Je ne sais pas.
- Validé : en cas de mauvaise réponse, la réponse saisie est stockée en base.
- Validé : saisie facultative. La réponse saisie est stockée à chaque fois, juste ou fausse (utile pour une future correction par IA).
- En `fr_jp`, la saisie se fait avec le clavier japonais du téléphone.

## 13. Contenu de la correction (V1, validé)

**Kanji** :
- Sens en français (en anglais si KANJIDIC2 n'a pas de sens français, soit 149 kanji).
- Lectures on et kun, pour information (pas de quiz dessus).
- Nombre de traits.
- 2 ou 3 mots déjà connus qui utilisent ce kanji, avec furigana.

**Mot** :
- Furigana, lecture, traduction, exemple JP + FR, remarque du CSV.

**Les deux** : notes d'erreurs éventuelles.

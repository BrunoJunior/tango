# Règles métier

> Les sections marquées **(existant)** décrivent le fonctionnement actuel sur Claude.ai, déduit de `suivi_japonais.json`.
> Les sections marquées **(V1)** décrivent la nouvelle application.

## 1. Éléments révisés (existant)

| Type | Clé | Facettes testées |
| --- | --- | --- |
| Kanji | le caractère | `sens` uniquement (pas encore les lectures) |
| Vocabulaire | rang dans le CSV | `jp_fr` (japonais vers français) ; `fr_jp` (français vers japonais, D101, D102) ; `reading` (lecture, mot écrit en kanji, D117) |

- Règle `fr_jp` : on ne teste jamais `jp_fr` et `fr_jp` d'un même mot dans le même quiz. Validé (D103) : les deux facettes alternent (voir ci-dessous). Amendé (D116) : ni le même jour d'étude (voir ci-dessous).
- Validé (D101, V1) : la question `fr_jp` (#56) montre la traduction du mot, sous « Français → japonais », et sa catégorie ; le mot japonais est attendu. Elle est posée pour une carte `word:<rang>:fr_jp` due, comme toute révision, ou pour un nouveau `fr_jp` (§9, D102).
- Validé (D103, V1) : un mot qui a ses deux cartes garde les deux facettes, chacune programmée par FSRS. Dans une session, une seule facette par mot : si une seule est due, elle est posée ; si les deux sont dues, celle révisée le moins récemment ; à égalité, la `fr_jp`. La facette écartée reste due et passe en priorité le jour d'étude suivant (D116). La priorité change donc après chaque présentation ; quand seule la facette non prioritaire est due, elle est posée et la priorité ne change pas.
- Validé (D117, V1) : la question de lecture montre la forme kanji d'un mot, sans furigana, sous « Lecture », et sa catégorie ; sa lecture en kana est attendue. Seulement pour un mot écrit en kanji jōyō : ni un mot en kana, ni un mot hors jōyō (leur question `jp_fr` montre déjà la lecture, §10), ni un mot sans forme kanji. Un homographe montre aussi sa traduction (人 « personne, être humain, gens » : ひと). Elle est posée pour une carte `word:<rang>:reading` due, ou pour une nouvelle lecture (§9).
- Amendé (D117) : trois facettes pour un mot écrit en kanji. Si plusieurs sont dues, celle révisée le moins récemment ; à égalité, la `fr_jp`, puis la lecture, puis la `jp_fr`.
- Validé (D116, V1) : jamais deux facettes d'un mot le même jour d'étude (bascule à 4 h). Une facette n'est pas proposée (révision due, nouveau `fr_jp`, plus ratés) si une autre facette du même mot a été révisée ce jour-là, dans n'importe quelle session ; elle reste due et passe le jour d'étude suivant.

## 2. Composition d'un quiz (existant)

- 20 kanji + 10 mots nouveaux par quiz, plus les révisions dues.
- Un quiz « annexe » peut exister (noté `3b` = annexe du quiz 3).

## 3. Déroulé d'une question (V1, validé)

Pas d'IA. L'utilisateur s'auto-évalue, sauf quand sa saisie est reconnue comme une bonne réponse (§12, D100).

Règle clé : **le QCM n'est jamais proposé après l'affichage de la réponse**, sinon il ne sert à rien.

1. L'appli affiche l'élément (kanji ou mot).
2. L'utilisateur choisit : **Je sais** / **Pas sûr** / **Je ne sais pas**.
3. Selon le choix :
   - **Je sais** : si la saisie est reconnue (§12), la correction affiche « Bonne réponse ! » et la réponse compte comme un rappel libre réussi, sans auto-évaluation. Sinon (saisie vide ou non reconnue), la réponse s'affiche avec la saisie, et l'utilisateur choisit **J'avais juste** ou **J'avais faux**. S'il avait faux, c'est un excès de confiance : pas de QCM.
   - **Pas sûr** : un QCM à 4 choix est proposé directement, sans afficher la réponse. La bonne réponse est l'un des 4 choix.
   - **Je ne sais pas** : la réponse s'affiche, pour apprendre. Pas de QCM.

| Parcours | Code |
| --- | --- |
| Je sais, saisie reconnue | `L+` |
| Je sais, puis J'avais juste | `L+` |
| Je sais, puis J'avais faux | `L-` |
| Pas sûr, puis QCM réussi | `Q+` |
| Pas sûr, puis QCM raté | `Q-` |
| Je ne sais pas | `?` |

Les codes `L~` (partiel) et `Q?` disparaissent en V1. Le QCM n'a pas de choix « je ne sais pas ».

Mauvaises réponses du QCM (validé) :

- Vivier : tous les éléments du référentiel, pas seulement ceux déjà vus.
- Kanji : en priorité, sens de kanji qui partagent un composant avec le kanji testé (champ `parts`). Ce sont les confusions réelles observées (持 / 寺, 聞 / 耳). Repli : kanji de même niveau JLPT, puis n'importe quel kanji.
- Mot (`jp_fr`) : en priorité, traductions de mots de la même catégorie grammaticale. Repli : n'importe quel mot (certaines catégories ont moins de 4 mots).
- Mot (`fr_jp`) : mêmes règles, les choix sont des mots japonais.
- Validé (D101) : en `fr_jp`, un choix est le mot écrit comme dans la question `jp_fr`, sans furigana : forme kanji, kana d'un mot écrit en kana ; la lecture suit entre parenthèses pour un homographe ou un mot hors jōyō (« 方（かた） », « 嘘（うそ） »). Le recoupement se fait sur les traductions (D67) : un mot qui partage un sens avec le mot demandé n'est jamais proposé, il serait aussi une bonne réponse (子供 n'est pas proposé pour 子, « enfant »). Deux choix ne s'écrivent jamais pareil.
- Exclusion : un choix dont un sens recoupe un sens de la bonne réponse est écarté (pas de synonyme piège).
- Validé (D66) : les kanji qui partagent le plus de composants passent en premier, puis ceux du même niveau JLPT (les kanji sans niveau forment un niveau), puis les autres ; les 3 mauvaises réponses sont tirées au hasard parmi les 10 premiers candidats valides, pour qu'elles varient d'une fois à l'autre. Tous les sens et toutes les traductions sont en français (D69) : pas de règle de langue.
- Validé (D67) : un choix de kanji montre tous ses sens, comme la correction ; un choix de mot montre sa traduction. Deux sens se recoupent s'ils sont égaux, à la casse près, une fois retirées les précisions entre parenthèses ; une traduction se découpe en sens sur « ; », « , » et « : » (« copule : être » donne « copule » et « être »). Deux choix n'ont jamais de sens commun, même deux mauvaises réponses.
- Validé (D68) : un choix enregistre aussitôt la réponse (`Q+` ou `Q-`), puis la correction complète s'affiche avec « Bonne réponse ! » ou « Mauvaise réponse. » et le choix fait. Les choix sont tirés au lancement de la session.

Codes existants (pour l'import de l'historique) :

| Code | Signification |
| --- | --- |
| `L+` | Rappel libre réussi |
| `L-` | Rappel libre faux |
| `L~` | Rappel libre partiel |
| `?` | Non su (rappel libre) |
| `Q+` | QCM réussi |
| `Q-` | QCM raté |
| `Q?` | QCM « je ne sais pas » |

## 4. Statuts et intervalles de révision

Statuts : `nouveau` → `vu` → `en_cours` → `connu` → `assimile`.

**Existant** : intervalles comptés en numéros de quiz.

| Statut | Condition observée | Prochaine révision |
| --- | --- | --- |
| `vu` | Rappel libre et QCM ratés | quiz + 1 |
| `en_cours` | Rappel libre raté ou partiel, QCM réussi | quiz + 2 |
| `connu` | Rappel libre réussi (1re fois) | quiz + 4 |
| `assimile` | Rappel libre réussi une 2e fois | quiz + 8 |

**V1** : intervalles en jours (décision D6), calculés par FSRS (D12). Les statuts deviennent des libellés calculés à partir de l'état FSRS.

Correspondance entre parcours et notes FSRS (validé) :

| Parcours | Note FSRS |
| --- | --- |
| `L+` (Je sais, juste) | Good |
| `Q+` (Pas sûr, QCM réussi) | Hard |
| `L-` (Je sais, faux) | Again |
| `Q-` (Pas sûr, QCM raté) | Again |
| `?` (Je ne sais pas) | Again |

La note Easy n'est pas utilisée.

Configuration FSRS (validé) :

- `enable_short_term: false` : pas de pas d'apprentissage en minutes. Une carte ratée revient au plus tôt le lendemain.
- **Jour** = jour local de l'appareil, avec bascule à **4 h du matin** (une session à 1 h compte pour la veille).
- Une carte est **due** si sa date de révision est ≤ la fin du jour courant.

## 5. Lien mot / kanji (V1)

- Un mot écrit habituellement en kanji n'est proposé que lorsque tous ses kanji ont le statut `connu` ou mieux.
- Un mot déjà introduit reste actif, même si l'un de ses kanji redescend sous `connu`.
- Un mot écrit habituellement en kana peut être proposé sans prérequis. Détection : la colonne Remarque vaut exactement « Écrit surtout en kana » (128 mots).
- Le caractère 々 (répétition) et les kanji hors jōyō ne sont jamais des prérequis.
- Affichage d'un mot écrit en kana : la question montre les kana, la correction montre aussi la forme kanji.
- Validé : les **mots hors jōyō** sont les mots écrits en kanji dont tous les kanji sont hors jōyō (々 ignoré). Il y en a 8 : 嬉しい (446), 嘘 (499), 噂 (1655), 喧嘩 (1836), 叩く (1951), 噛む (1957), 揃う (1960), 舐める (1985). Ils gardent leur place dans l'ordre du CSV et leur forme kanji : ce ne sont pas des mots en kana. Sans kanji prérequis, ils sont disponibles dès le début. Leur question montre les furigana (section 10).
- Validé : un mot écrit en kanji qui mélange kanji jōyō et hors jōyō fait échouer le build (aucun aujourd'hui). Les mots en kana ne sont pas concernés : 勿論, 綺麗 ou 烏賊 mélangent les deux, mais leur question montre les kana (D61).

## 6. Ordre d'apprentissage des kanji (existant, vérifié)

- Les kanji sont introduits dans l'ordre de leur **première apparition** dans les mots du CSV (trié par rang de fréquence), en ignorant les mots écrits habituellement en kana.
- Vérification : les 55 kanji du suivi suivent cet ordre, par lots de 20.
- Écarts constatés : 一, 俺, 様, 数 et 第 ont été sautés, sans raison connue. Dans un lot, l'ordre est mélangé.

**V1 (validé)** :

- Ordre strict de première apparition dans le CSV. Les kanji sautés sont réintégrés.
- Le CSV ne couvre que 954 des 2136 kanji jōyō. Les 1182 autres viennent ensuite, triés par JLPT (N5 vers N1) puis par rang de fréquence.
- 8 mots contiennent des kanji hors jōyō (叩 喧 嘘 嘩 噂 噛 嬉 揃 舐). Ces kanji ne sont pas dans la base : on ne les exige pas comme prérequis.
- Kanji sans niveau JLPT (150 parmi les 1182 hors CSV, 172 au total) : placés après N1. Kanji sans rang de fréquence (98 hors CSV, 99 au total) : placés en dernier dans leur niveau. Égalité finale : tri par caractère.

## 7. Correction (existant)

- Une réponse hors de la liste officielle de sens peut être acceptée si elle est juste (ex. « bien » pour 良). La décision est notée.
- Les erreurs significatives sont notées : confusion avec un autre kanji (持 / 寺), avec un homophone (よる), avec un autre mot (ずっと / とても).

## 8. Import de l'existant (retiré, D121)

Retiré (#110, D121) : l'ancien suivi a été importé une fois pour toutes ; l'écran Sauvegarde ne propose plus « Importer l'ancien suivi (`suivi_japonais.json`) ». L'export et la restauration d'une sauvegarde suffisent (§15). Les règles ci-dessous restent pour comprendre les données importées, qui vivent dans la base et dans les sauvegardes : cartes sans révision dont la dernière note est déduite de l'intervalle (D52, D58), notes « Historique : … » jamais modifiables (D54, D115).

Dates des quiz (premier quiz il y a 4 jours, quiz 4 et 5 le même jour, matin et soir) :

| Quiz | Date |
| --- | --- |
| 1 | 2026-11-25 |
| 2 | 2026-11-26 |
| 3 et 3b | 2026-11-27 |
| 4 | 2026-11-28, 09:00 |
| 5 | 2026-11-28, 19:00 |

3b est rejoué juste après 3, le même jour.

L'historique est rejoué dans FSRS, une révision par élément et par quiz. Correspondance des anciens codes :

| Codes d'un même quiz | Note FSRS |
| --- | --- |
| `L+` | Good |
| `L~` puis `Q+` | Hard |
| `L-` ou `?` (quel que soit le QCM) | Again |
| `Q-` ou `Q?` | Again |

Format du fichier (`suivi_japonais.json`, vérifié) :

- Racine : `version` (5), `kanji`, `vocab`, `notes`. Les autres champs (`maj`, `quizz_courant`, `prochain_quizz`, `legende`, `profil`, `decisions`) sont informatifs et ignorés.
- `kanji` : `{ "<caractère>": [statut, dernier quiz, prochaine révision, historique] }`. Seul l'historique (4e valeur, texte) est rejoué ; FSRS recalcule le reste. Le kanji doit exister dans le référentiel.
- `vocab` : `{ "<rang>": { "m": "<mot affiché>", "jp_fr": [même tableau] } }`. Le rang doit exister dans le CSV et `m` doit être sa forme kanji ou sa lecture (garde-fou contre un décalage de rang). La clé `fr_jp` est absente tant que la facette n'a pas été testée : sa présence fait échouer l'import. De même une clé `reading` (D117) : l'ancien suivi n'a jamais testé les lectures.
- `notes` : `{ "kanji:<caractère>" | "vocab:<rang>" | "fr_jp": texte }`. Une note doit viser un élément présent dans le fichier.
- Historique : jetons `<quiz>:<code>` séparés par des espaces, mêlés de texte libre (ex. `3:L- 3:Q+ sens 3:Q? lecture 4:? 4:Q+`). Un `?` seul est du texte libre.

Lecture de l'historique (format réel, vérifié) :

- On extrait les jetons `<quiz>:<code>` (ex. `3b:L-`, `4:Q+`). Le texte libre autour (`sens`, `lecture (にち)`…) est ignoré pour le rejeu ; l'historique entier est alors conservé tel quel dans une note de la carte (« Historique : … », D54).
- Dans un quiz, le code de rappel libre vient en premier, puis les codes de QCM. Toute combinaison absente du tableau ci-dessus (`L~` seul, `L+` suivi d'un QCM…) fait échouer l'import (D54).
- Heures des quiz 1 à 3 : 09:00 ; 3b : 10:00 (D53).
- Seules les cartes et les notes sont écrites, pas de révisions dans `reviews` (D52).
- Les notes du fichier (`kanji:持`, `vocab:398`…) deviennent des notes de carte. La note globale `fr_jp` est ignorée : elle est remplacée par la règle D16.
- Le fichier contient 55 kanji et 55 mots.
- Tout autre écart de format fait échouer l'import avec un message clair, sans rien écrire en base.
- Si la base contient déjà des données, l'appli demande : « Données déjà existantes, êtes-vous sûr de vouloir les écraser ? ». Oui : tout est remplacé. Non : rien ne change (D45).

## 9. Composition d'une session (V1, validé)

- Une session = les révisions dues + les nouveautés du jour.
- Une nouveauté consomme le quota à sa **première réponse enregistrée**, sur le jour courant (voir section 4). Une nouveauté affichée mais pas répondue ne compte pas.
- Amendé (D102) : les nouveaux `fr_jp` ont leur propre quota du jour (10 par défaut, §16) ; ils ne comptent ni dans le quota des kanji ni dans celui des mots. Une révision `fr_jp` due reste hors quota, comme toute révision.
- Validé (D117) : une nouvelle lecture est un mot écrit en kanji (§1) qui a une carte `jp_fr`, quel que soit son statut, et pas encore de carte `reading`. Ordre du CSV, quota du jour à part (« Lectures », §16), égal par défaut au quota des mots. Pas le jour d'étude de la réponse `jp_fr`, ni pendant qu'une autre facette du mot est due (D116). Un mot qui serait à la fois un nouveau `fr_jp` et une nouvelle lecture n'est que le nouveau `fr_jp` ce jour-là ; sa lecture vient le jour d'étude suivant, et sa place dans le quota des lectures va au mot suivant.
- La session « plus ratés » ne contient aucune nouveauté, donc ne consomme aucun quota (§11, D96).
- Nouveautés limitées **par jour** : 20 kanji + 10 mots + 10 mots `fr_jp` + 10 lectures par défaut, réglables (§16). Une 2e session dans la journée ne contient que les révisions dues, plus le reste du quota du jour s'il en reste.
- Facette `fr_jp` : carte FSRS distincte. Validé (D102) : un mot devient un nouveau `fr_jp` quand sa carte `jp_fr` atteint le statut `connu` ou mieux (statuts au lancement de la session) ; comme toute nouveauté, sa carte `fr_jp` est créée à sa première réponse enregistrée. Les nouveaux `fr_jp` sont pris dans l'ordre du CSV (ordre d'apprentissage des mots), dans la limite du quota : les mots déjà `connu` au déploiement arrivent 10 par jour, pas tous d'un coup. Un mot dont la carte `jp_fr` est due n'est pas proposé en `fr_jp` ce jour-là : la session poserait les deux facettes ; il le sera le jour d'étude qui suit la révision de la `jp_fr`, si elle reste `connu` (D116). Un nouveau `fr_jp` ainsi écarté ne consomme pas de quota : le mot suivant prend sa place.
- On ne teste jamais `jp_fr` et `fr_jp` d'un même mot dans la même session. Amendé (D116) : ni le même jour d'étude, même dans deux sessions ; le bouton de l'accueil ne compte pas la facette écartée.
- Validé (D101) : une carte `fr_jp` due est une révision due comme une autre (elle compte dans le bouton de l'accueil, D87), hors quota. Validé (D103) : si les deux cartes d'un mot sont dues, seule celle révisée le moins récemment entre en session (§1) ; ce choix se fait avant la taille maximale : la coupe ne peut pas écarter un mot à cause de son autre facette. L'autre reste due pour le jour d'étude suivant (D116).
- Taille maximale d'une session : **50 questions par défaut**, réglable dans l'écran de paramètres (§16, D46). Les révisions dues passent en premier, les plus en retard d'abord. Les nouveautés ne sont ajoutées que s'il reste de la place.
- Validé (D62) : révisions dues de kanji et de mots triées ensemble ; à date égale, les kanji avant les mots. La place restante est partagée entre nouveaux kanji, nouveaux mots, nouveaux `fr_jp` et nouvelles lectures au prorata de ce que chacun offre (reste du quota, parmi les éléments disponibles) : 15 places pour 20 kanji et 10 mots donnent 10 kanji et 5 mots ; 20 places pour 20 kanji, 10 mots et 10 `fr_jp` donnent 10 kanji, 5 mots et 5 `fr_jp` (D102) ; 20 places pour 20 kanji, 10 mots, 10 `fr_jp` et 10 lectures donnent 8, 4, 4 et 4 (D117). Amendé (D127) : chaque sorte prend sa part arrondie à l'inférieur, les places restantes vont aux plus forts restes, à égalité dans l'ordre kanji, mots, `fr_jp`, lectures : 10 places pour 10 kanji, 10 mots et 10 `fr_jp` donnent 4, 3 et 3. Amendé (D138) : quand la place manque, les nouveaux mots, `fr_jp` et lectures la prennent d'abord, partagés entre eux de la même façon (à égalité : mots, `fr_jp`, lectures) ; les nouveaux kanji prennent ce qui reste. 15 places pour 20 kanji et 10 mots donnent 5 kanji et 10 mots ; 20 places pour 20 kanji, 5 mots et 5 `fr_jp` donnent 10 kanji, 5 et 5 ; 20 places pour 20 kanji, 10 mots, 10 `fr_jp` et 10 lectures donnent 0 kanji, 7 mots, 7 `fr_jp` et 6 lectures. Accepté : les kanji peuvent rester à 0 nouveauté tant que la place manque.
- Validé (D127) : au plus **150 réponses par jour d'étude** par défaut dans les sessions normales (« Révisions par jour », réglable de 100 à 500, §16). Les réponses déjà enregistrées ce jour-là dans des sessions normales l'entament ; celles des sessions « plus ratés » ne comptent pas, et ces sessions ne sont pas limitées. La place du jour va d'abord aux révisions dues, les plus en retard d'abord : au-delà, les moins en retard attendent un jour suivant. Si les révisions dues la remplissent, aucune nouveauté ce jour-là (voulu). Sinon, la place restante va aux nouveautés selon la règle de D62, amendée par D138 : mots, `fr_jp` et lectures d'abord, au prorata (à égalité, une place va aux mots, puis aux `fr_jp`, aux lectures), les kanji ensuite. Limite atteinte : « Rien à réviser… ». Avec la taille maximale de session, la plus petite des deux places compte : les nouveautés se partagent une seule fois.
- Validé (D63) : le déblocage se calcule sur les cartes lues au lancement de la session.
- Validé (D87) : le bouton de l'accueil donne la taille de la session qui démarrerait maintenant : « Réviser (N) ». Si la taille maximale de session (50 par défaut, §16) coupe : « Réviser (50 / 112) », 112 étant toutes les révisions dues plus les nouveautés encore permises aujourd'hui (reste de chaque quota, kanji, mots, `fr_jp` et lectures, parmi les éléments disponibles), dans la limite de révisions par jour (D127). Le total s'affiche dès que la limite coupe, même si elle ne coupe que des nouveautés (40 dues et 30 nouveautés : « Réviser (50 / 70) »). Rien à réviser : « Rien à réviser… Reviens demain ! » s'affiche dès l'accueil ; le bouton reste visible, sans nombre, mais désactivé. Amendé (D128) : le bouton devient la tuile « Réviser », aux couleurs du bouton principal : le nombre en grand (« 30 » ou « 50 / 112 »), puis une ligne par type non nul des questions de cette session, dues et nouvelles (« Kanji », « Mots », « Français → japonais », « Lectures ») ; un tap lance la session. Rien à réviser : la tuile, qui ne lance rien, dit « Rien à réviser aujourd’hui, reviens demain ! ». Le nombre est recalculé à chaque retour à l'accueil et à chaque retour de l'appli au premier plan.
- Validé (D128) : avant la tuile « Réviser » de l'accueil, la tuile « Nouvelles cartes du jour » donne le nombre de nouveautés que les sessions du jour proposeront, puis une ligne par type non nul (« Kanji », « Mots », « Français → japonais », « Lectures »). C'est le reste de chaque quota, parmi les éléments disponibles, dans la place que la limite de révisions par jour laisse après les révisions dues, partagée comme en session ; la taille maximale de session ne les coupe pas. Le compte est lu avec le nombre du bouton, même quand une session est à reprendre ; il peut changer dans la journée, une révision pouvant débloquer des mots (§5). Toute la tuile ouvre le sous-écran « Nouvelles cartes du jour » : ces éléments dans l'ordre de priorité (mots, `fr_jp`, lectures, kanji, D138), en fiches comme les résultats de recherche, avec leur statut et leur note personnelle modifiable. Aucune nouveauté : la tuile, qui n'ouvre rien, et le sous-écran disent « Pas de nouveauté aujourd’hui, reviens demain ! ».
- Ordre : révisions et nouveautés **mélangées**.
- Un mot écrit en kanji n'entre en session que si **tous ses kanji ont le statut `connu` ou mieux**. Un kanji vu pour la première fois dans la session ne débloque jamais un mot de cette même session.
- Les nouveaux mots sont pris dans l'ordre du CSV, parmi les mots débloqués (mots en kana ou mots dont tous les kanji sont connus).
- Les nouveaux éléments sont testés à froid, sans présentation préalable.
- Après un QCM, la correction complète s'affiche (furigana, exemple, notes).
- Chaque réponse est enregistrée immédiatement. Une session interrompue ne perd rien : elle peut être reprise le même jour d'étude (§11), sinon la suivante reprend ce qui reste dû.
- Notes d'erreurs de l'existant : importées et affichées avec la correction. Amendé (#60, D115) : la note personnelle d'une carte se saisit sur la correction (§13).

## 10. Lectures et furigana (V1)

- Validé : pas de quiz sur les lectures seules des kanji. Les lectures s'apprennent via le vocabulaire.
- Validé (D117) : la lecture d'un mot écrit en kanji est une facette à part (`reading`, §1) : la question montre la forme kanji sans furigana, la réponse est la lecture.
- Validé : dans la question `jp_fr`, le mot s'affiche **sans** furigana. La correction affiche les furigana, la lecture, la traduction et l'exemple.
- Exception, les **homographes** : une même forme kanji présente plusieurs fois dans le CSV (21 formes, ex. 人 ひと / にん, 方, 開く). Pour ces mots, la question affiche la lecture, sinon la question est ambiguë.
- Validé : les furigana couvrent la partie kanji du mot. L'okurigana commun est retiré de la lecture (見える + みえる donne 見(み)える). Pour un composé (日本 + にっぽん), les furigana couvrent tout le composé, sans alignement kanji par kanji.
- Validé : exception, les **mots hors jōyō** (section 5) : la question `jp_fr` affiche le mot **avec** furigana. Leur kanji n'est jamais enseigné : sans furigana, la question serait illisible.
- Validé (D60) : un mot où des kana séparent plusieurs groupes de kanji reçoit des furigana sur chaque groupe (思い出す donne 思(おも)い出(だ)す, 女の子 donne 女(おんな)の子(こ)). Un préfixe en kana reste sans furigana (お前 donne お前(まえ)). 々 et ヶ font partie du groupe de kanji (ヶ月 donne ヶ月(かげつ)).
- Validé (D60) : un mot sans forme kanji n'a pas de furigana. Un mot en kana a des furigana sur sa forme kanji, pour la correction. Un mot que la règle ne sait pas découper (aucun découpage possible, ou plusieurs) fait échouer le build : les 1672 formes kanji du CSV sont toutes découpées.

## 11. Statistiques (V1)

Validé :

- **Note sur 20** de chaque session.
- **Taux de complétion par niveau JLPT** (kanji uniquement : le CSV ne donne pas de niveau JLPT pour les mots). Un groupe « Extra » regroupe les kanji sans niveau (ex-« hors JLPT », D119).
- **Taux de complétion par type** (D125) : sens des kanji, mots du français vers le japonais, lecture des mots, mots du japonais vers le français.
- **Éléments les plus ratés**, pour les réviser.

Validé :

- Note sur 20 = (nombre de `L+` + 0,5 × nombre de `Q+`) / nombre de questions × 20.
- Validé (D75, D76) : la session est enregistrée à son lancement (début, type `normal`). Sa dernière réponse la termine : date de fin (celle de la réponse) et note. L'écran de fin affiche « Session terminée. » puis « Note : 16,7 / 20 » : note arrondie à une décimale à l'affichage, stockée exacte.
- Validé (D75) : une session interrompue (appli fermée ou rechargée avant la dernière réponse) n'a ni fin ni note. Ses réponses restent enregistrées.
- Validé (D78, D79) : une seule session à la fois. Si la dernière session lancée est interrompue, date du jour d'étude courant et a encore des questions sans réponse, l'accueil n'affiche qu'un bouton : « Reprendre la session (n / total) », n étant la première question sans réponse ; on ne peut pas en lancer une autre. La reprise pose les questions restantes dans le même ordre, avec les mêmes choix de QCM ; les réponses déjà données ne sont pas redemandées et la note de fin les compte toutes. Si toutes ses questions ont une réponse (appli fermée avant la note), l'accueil la termine, notée sur toutes ses réponses, puis affiche « Réviser (N) ». Si elle ne peut pas être reconstruite (une question n'existe plus dans les données de référence), elle est abandonnée : elle reste interrompue et l'accueil affiche « Réviser (N) ». Une session d'un jour d'étude précédent reste interrompue : « Réviser (N) » recompose ce qui reste dû (§9).
- Les sessions faites avant l'enregistrement des sessions n'ont pas de note : elles ne sont pas reconstruites (D75).
- Validé (D109) : sous le bouton de l'accueil, et sur l'écran Statistiques après « Les plus ratés », la tuile « Dernière note » affiche la note de la dernière session terminée (« 16,7 / 20 », une décimale au plus) et sa date, puis un graphique en barres des notes des 7 dernières sessions terminées au plus, la plus récente à droite. Toute la tuile ouvre le sous-écran « Dernières notes » : le tableau de ces mêmes sessions, date et heure de fin, note. Les sessions interrompues (sans note) sont ignorées ; normales et plus ratés comptent. Sans session terminée, pas de tuile. Sur l'accueil, les notes sont relues comme le nombre du bouton (§9), sans retarder le bouton.
- Validé (D111) : juste après « Dernière note », sur l'accueil et sur Statistiques, la tuile « Moyenne » affiche la moyenne de toutes les sessions terminées (« 12,9 / 20 »), pondérée par leur nombre de réponses : c'est la note sur 20 de toutes leurs réponses réunies. Puis un graphique en barres de la moyenne de chacun des 12 derniers mois (mois du jour d'étude de la fin de session ; le mois en cours et les 11 précédents), le mois en cours à droite ; un mois sans session terminée n'a pas de barre. Les sessions interrompues et l'historique importé (sans session) ne comptent pas ; normales et plus ratés comptent. Toute la tuile ouvre le sous-écran « Moyenne par mois » : un tableau des 12 mois, « Mois » et « Moyenne » avec le nombre de sessions (« 18,3 / 20 (2 sessions) », « aucune session »). Sans session terminée, pas de tuile ; le sous-écran ouvert directement dit « Aucune session terminée pour l'instant. ». Sur l'accueil, la moyenne est relue avec les notes, sans retarder le bouton.
- Un kanji compte comme « complété » à partir du statut `connu`.
- Validé (D95) : par niveau (N5 à N1, puis « Extra »), « complétés / total (n %) » ; le pourcentage est arrondi à l'entier inférieur, 100 % seulement quand tout le niveau est complété ; un niveau commencé sous 1 % affiche « < 1 % » (« 3 / 367 (< 1 %) »), un niveau sans kanji complété « 0 % ». Le total compte les kanji du référentiel, avec ou sans carte. Validé (D124) : la cellule ajoute les kanji `assimile` parmi les complétés, puis les kanji `en_cours` : « 62 / 79 (78 %), dont 45 assimilés ; 10 en cours » ; une partie à 0 est omise (« 0 / 79 (0 %) » seul), « 1 assimilé » au singulier.
- Validé (D119) : sur l'écran Statistiques, la tuile « Complétion JLPT » montre six anneaux concentriques, N5 au centre, puis N4, N3, N2, N1 et « Extra » à l'extérieur, et une légende d'une ligne (couleur et niveau, sans nombre). Chaque anneau est rempli dans le sens horaire depuis midi jusqu'à sa complétion arrondie au pour cent inférieur (82,3 % donne 82 %) ; le reste de l'anneau est de la même couleur, très pâle : un anneau à 0 % reste visible ; sous 1 %, rien n'est rempli. Toute la tuile ouvre le sous-écran « Complétion JLPT » : le tableau des niveaux, « complétés / total (n %) » ci-dessus (remplacé par un bloc par niveau, D133) ; le retour arrière ramène à Statistiques. Validé (D124) : chaque anneau se remplit en trois teintes de sa couleur, depuis midi : les kanji `assimile` en couleur pleine, puis les `connu`, puis les `en_cours`, de plus en plus effacés ; la fin des `connu` tombe exactement sur le pourcentage du tableau. Le sous-écran l'explique : « Sur les anneaux, du plus vif au plus effacé : kanji assimilés, connus, en cours. »
- Validé (D133) : le sous-écran « Complétion JLPT » remplace son tableau par un bloc par niveau, dans l'ordre des anneaux (N5, N4, N3, N2, N1, « Extra ») : le nom du niveau, puis sa cellule (« 62 / 79 (78 %), dont 45 assimilés ; 10 en cours »), puis un carré par kanji du niveau. Ordre des carrés : `assimile`, puis `connu`, puis `en_cours`, puis tous les autres (`nouveau` et `vu` mêlés) ; dans chaque groupe, par ordre d'apprentissage (§6). Fond d'un carré : la couleur du niveau à l'opacité de la teinte de l'anneau (100 %, 75 %, 50 %), les autres à celle de la piste pâle (16 %). Le carré montre le kanji à la taille du texte ; son nom accessible est « 日, connu ». Un carré ouvre la fiche du kanji, seule (détail, statut, note personnelle modifiable, ruban « Nouveau » s'il est nouveau ; ni bande, ni « Précédent » / « Suivant »), empilée au-dessus de « Complétion JLPT » ; le retour arrière y ramène, le focus sur le carré du kanji ouvert. Un caractère inconnu affiche un message d'erreur. Le sous-écran reste l'alternative textuelle des anneaux.
- Validé (D125) : juste après « Complétion JLPT », la tuile « Complétion par type » montre le même dessin, quatre anneaux du centre vers l'extérieur : « Kanji » (le sens des kanji), « JP → FR », « FR → JP », « Lecture », avec les mêmes trois teintes, et une légende d'une ligne à 320 px. Les deux tuiles sont toujours l'une sous l'autre. Le total de chaque type compte tout ce que 100 % voudrait dire, carte créée ou non : tous les kanji du référentiel ; tous les mots pour FR → JP (même s'il ne se débloque qu'après le JP → FR) et JP → FR ; les mots écrits en kanji jōyō, ni en kana ni hors jōyō, pour la lecture (D117). Un élément compte d'après le statut de sa carte de ce type ; les cartes d'éléments absents du référentiel sont ignorées. Toute la tuile ouvre le sous-écran « Complétion par type » : la définition, la phrase des teintes (« éléments assimilés, connus, en cours »), puis une tuile par type (D142) ; le retour arrière ramène à Statistiques. Chaque type a sa couleur, la même sur les anneaux et sur le bandeau d'un élément (D98).
- Validé (D142) : le sous-écran « Complétion par type » remplace son tableau par une tuile par type, dans l'ordre des anneaux (« Kanji », « JP → FR », « FR → JP », « Lecture ») : le nom du type et sa cellule. Une tuile ouvre l'écran du type, titré à son nom : sa cellule, puis un bouton par élément qui peut avoir le type, dans l'ordre de la grille JLPT (D133) : `assimile`, `connu`, `en_cours`, puis les autres mêlés, chaque groupe par ordre d'apprentissage (rang d'introduction des kanji, rang CSV des mots). Kanji : les carrés de la grille JLPT. JP → FR et Lecture : le mot écrit comme dans les choix FR → JP (lecture entre parenthèses d'un homographe ou d'un mot hors jōyō). FR → JP : le premier sens de la traduction. Les boutons de mots sont larges comme leur texte et passent à la ligne. Fond : la couleur du type à 100 / 75 / 50 / 16 %, comme les anneaux ; nom accessible « texte, statut ». Un bouton ouvre la fiche seule de la carte de ce type, empilée au-dessus de l'écran du type ; le retour arrière y ramène, le focus sur le bouton ouvert ; la maison ramène à l'accueil. Un type inconnu affiche un message d'erreur.
- Validé (D141) : au centre des deux dessins de complétion, le pourcentage de complétion de tous leurs éléments ensemble (somme des complétés sur somme des totaux, « Extra » compris pour JLPT), arrondi à l'inférieur, le nombre seul, en gras, sans « % » : 0 sans rien de complété, 100 seulement quand tout l'est.
- Validé (D99) : l'écran Statistiques montre ensuite deux graphiques en barres sur les 30 derniers jours d'étude, aujourd'hui compris (bascule de 4 h) : « Réponses par jour » (nombre de réponses) et « Taux d'erreur par jour » (part des réponses notées Again : `L-`, `Q-` et `?` ; `Q+` n'est pas une erreur), de 0 à 100 %. Un jour sans réponse compte 0 réponse et n'a pas de taux : pas de barre, plutôt qu'un 0 % trompeur ; un vrai 0 se dessine par un trait sur la ligne de base. Toute la tuile d'un graphique ouvre son sous-écran (D110) : « Réponses par jour » ou « Taux d'erreur par jour », un tableau jour par jour dans l'ordre du graphique, le plus récent en bas (« 3 », « 67 % (2 / 3) », « aucune réponse »), lisible par un lecteur d'écran ; le retour arrière ramène à Statistiques.
- Validé (D112) : chaque graphique en barres (« Dernière note », « Moyenne », « Réponses par jour », « Taux d'erreur par jour ») porte des lignes horizontales derrière les barres, pleines à 100 % et 50 % de sa hauteur, pointillées à 25 % et 75 %, chacune valuée à gauche (« 20 », « 15 », « 10 », « 5 » ; « 100 % », « 75 % », « 50 % », « 25 % »). L'échelle des réponses va jusqu'au plus grand nombre de réponses des 30 jours arrondi au multiple de 4 supérieur, au moins 4 (51 donne 52 : lignes à 52, 39, 26, 13), pour que chaque ligne tombe sur un entier. Validé (D114) : une ligne pleine de plus à la base, sans valeur ; le taux d'erreur monte au plus grand taux des 30 jours arrondi au multiple de 20 % supérieur, au moins 20 % (67 % donne 80 % : lignes à 80, 60, 40, 20 %).
- Statuts calculés depuis l'état FSRS, conditions évaluées **de haut en bas** (la première qui s'applique gagne) :

| Statut | Condition |
| --- | --- |
| `nouveau` | Jamais révisé |
| `vu` | Dernière révision notée Again |
| `en_cours` | Stabilité < 7 jours |
| `connu` | Stabilité de 7 à 21 jours |
| `assimile` | Stabilité ≥ 21 jours |

- La dernière note de la carte (`lastRating`) est enregistrée sur la carte. Pour une carte importée de l'existant sans révision enregistrée, elle est déduite de l'intervalle : un intervalle d'un jour signifie Again (D58).
- « Plus ratés » = tri par taux d'oubli : nombre d'oublis (`lapses` dans FSRS) sur nombre de révisions de la carte, en pour cent arrondi à l'entier inférieur (D123).
- L'écran des plus ratés montre ces éléments et un bouton qui lance une session sur eux. Les révisions de cette session mettent FSRS à jour normalement.
- Validé (D96) : l'écran Statistiques a une tuile « Les plus ratés » avec leur nombre (« 14 éléments »). Ce sont les kanji et les mots oubliés au moins une fois, le plus fort taux d'oubli d'abord ; à égalité, le plus d'oublis, puis la date de révision la plus proche d'abord, puis les kanji avant les mots ; au plus la taille maximale de session (50 par défaut, §16). Aucun élément oublié : « Aucun élément à revoir pour l'instant. », la tuile n'ouvre rien. Validé (D123) : un élément réussi le jour d'étude courant (dernière réponse autre que Again) quitte la suite jusqu'au jour d'étude suivant ; raté, il reste : relancer la session ne pose que les échecs, jusqu'à ce que tout soit réussi.
- Validé (D101) : une carte `fr_jp` oubliée est un élément le plus raté comme une autre ; sa fiche porte la ligne « Question : Français → japonais ». De même une carte `reading` oubliée, sa fiche avec « Question : Lecture » (D117) ; à égalité de taux d'oubli, d'oublis et de date, `fr_jp`, puis lecture, puis `jp_fr`. Validé (D103) : un mot n'y figure qu'une fois, par la facette au plus fort taux d'oubli, puis au plus d'oublis (D123) ; à égalité, celle révisée le moins récemment, puis la `fr_jp`. Validé (D116) : pas de facette d'un mot dont une autre facette a été révisée le jour même ; celle révisée y reste.
- Validé (D98) : la tuile ouvre l'écran de parcours, une fiche à la fois, dans cet ordre : glisser vers la gauche pour la suivante, vers la droite pour la précédente, ou « Précédent » / « Suivant », avec la position (« 3 / 14 »). La fiche montre ce que montre la correction, plus le taux d'oubli (« Taux d'oubli » « 50 % (2 / 4) » : oublis sur révisions, D123) et le statut. Un bandeau dans le coin dit « Kanji » ou « Vocabulaire », sur la fiche comme sur la correction. Validé (D125) : il prend la couleur du type de l'élément : un kanji celle du sens, un mot celle de la facette posée ou montrée (une fiche de la recherche montre la carte `jp_fr` du mot, D120). Depuis D106, il est aussi sur la question, et la position « n / total » de la question passe au centre. Validé (D130) : une carte nouvelle (statut `new`) porte en plus un ruban or « Nouveau » dans le coin haut gauche, sur la question, la correction, les fiches de la recherche et celles des nouvelles cartes du jour, jamais sur les plus ratés ; à la correction, c'est le statut d'avant la réponse, figé au lancement de la session, qui compte : le ruban ne disparaît pas dès la réponse. Le retour arrière ramène à Statistiques.
- Validé (D139) : la fiche d'une carte déjà répondue ajoute, après le contenu de la correction et avant les lignes propres à l'écran (taux d'oubli, statut), « À revoir » : sa date de révision (« sam. 5 déc. 2026 »), ou « aujourd’hui » si elle est due ce jour d'étude ou en retard (bascule de 4 h) ; puis « Réussite » : la part de ses réponses données dans Tango qui ne sont pas notées Again, l'inverse du taux d'erreur par jour (`L+` et `Q+` justes ; `L-`, `Q-` et `?` fausses), « 67 % (2 / 3) », arrondie à l'entier le plus proche. Une carte jamais répondue (sans carte, statut `new`) n'a aucune des deux lignes ; une carte importée sans réponse dans Tango (§8) n'a que « À revoir ». Sur toutes les fiches (recherche, nouvelles cartes du jour, Ma liste, fiche d'un kanji de la complétion JLPT, plus ratés), jamais sur la correction, dont les détails sont lus au lancement de la session, avant la réponse. La fiche d'un mot montre sa carte `jp_fr` (D120), celle des plus ratés la facette montrée.
- Validé (D96, D97) : le bouton « Réviser les plus ratés (N) » de l'écran de parcours lance une session sur exactement ces éléments, dans cet ordre, sans nouveauté. Les cartes ne sont pas forcément dues : elles sont révisées en avance. La session est enregistrée avec le type `mostFailed`, notée sur 20, et reprise depuis l'accueil comme une session normale (une seule session à la fois). Elle s'ouvre juste au-dessus de l'accueil : le retour arrière pendant la session mène à l'accueil. Tant qu'une session peut être reprise, aucune autre ne démarre : l'écran de parcours affiche « Une session est en cours : reprends-la depuis l'accueil. » à la place du bouton. Le nombre du bouton de l'accueil (D87) ne compte que la session normale.

## 12. Saisie de la réponse (V1)

- Validé : à la 1re étape de la question, l'utilisateur saisit sa réponse, puis choisit Je sais / Pas sûr / Je ne sais pas.
- Validé : en cas de mauvaise réponse, la réponse saisie est stockée en base.
- Validé : saisie facultative. La réponse saisie est stockée à chaque fois, juste ou fausse (utile pour une future correction par IA).
- Validé (D68) : avec « Pas sûr », la saisie faite avant est stockée avec la réponse du QCM ; elle disparaît quand les choix s'affichent.
- En `fr_jp`, la saisie se fait avec le clavier japonais du téléphone.
- Validé (D100) : vérification automatique. Avec « Je sais », une saisie non vide est comparée aux bonnes réponses : les sens du kanji, ou la traduction du mot `jp_fr`, découpés en sens comme pour le QCM (D67 : précisions entre parenthèses retirées, coupe sur « ; », « , » et « : »). Elle est reconnue si chacun de ses sens, découpés de la même façon (sens vides ignorés), est l'un d'eux : « voir, regarder » est reconnu pour 見, « voir, entendre » ne l'est pas. Comparaison sans la casse, ni les accents, ni les espaces de bord et répétés, ni la ponctuation et les guillemets autour d'un sens ; « œ » vaut « oe », « ’ » vaut « ' », « … » vaut « ... ». Jamais une partie d'un sens : « temps » n'est pas « temps libre ». Les marques de voisement des kana sont gardées (が n'est pas か).
- Validé (D100, D101) : en `fr_jp`, la saisie est reconnue si elle est la forme kanji ou la lecture du mot, hiragana et katakana confondus, pleine et demi-largeur confondues (« コドモ » est reconnu pour 子供, こども). Un autre mot de même sens n'est pas reconnu (« 子 » pour 子供) : l'utilisateur s'auto-évalue, comme pour toute saisie non reconnue.
- Validé (D143) : « Je sais » (bouton ou Entrée) ne valide pas une saisie dans la mauvaise écriture : rien n'est enregistré, la question reste affichée et un message sous le champ dit ce qui est attendu ; il disparaît dès que la saisie change. Seules les lettres comptent (pleine largeur comprise) ; chiffres, espaces et ponctuation sont ignorés ; kana : hiragana, katakana et « ー ». Lecture : refusée si elle n'a que des lettres latines, ou une lettre ni kana ni latine (kanji), « Lecture attendue ». `fr_jp` : refusée si elle n'a que des lettres latines, « Traduction en japonais attendue » ; une saisie qui mêle kana et latin (Tシャツ) est comparée comme toute saisie. `jp_fr` : refusée si elle a un kana ou un kanji, « Traduction en français attendue ». Sens d'un kanji : de même, « Sens en français attendu ». Saisie vide, « Pas sûr » et « Je ne sais pas » : inchangés.
- Validé (D101) : la question `fr_jp` ne montre jamais le japonais : ni furigana, ni exemple (il contient le mot), et les précisions en japonais de la traduction sont retirées (« regarde (voir ごらん) » devient « regarde »). Elle montre toute la traduction (tous les sens du mot) et la catégorie, qui distinguent la plupart des mots de sens proche. Quand un autre mot a exactement la même traduction et la même catégorie (13 paires, ex. 子 et 子供 : « enfant », nom), la question l'écarte : « Autre mot que 子 ».
- Validé (D117) : pour une lecture, la saisie est reconnue si elle est la lecture du mot, hiragana et katakana confondus, pleine et demi-largeur confondues (« コドモ » est reconnu pour 子供) ; la forme kanji, affichée, ne l'est pas. « Pas sûr » propose 4 lectures : celles de même longueur d'abord, pour que la bonne ne se devine pas à sa longueur, et parmi elles celles de mots qui partagent le plus de kanji avec lui ; jamais une lecture identique à la bonne.
- Validé (D100) : dans le champ de saisie, Entrée vaut « Je sais » (le clavier Android montre une touche de validation). Champ vide : Entrée ne fait rien. Pendant une conversion du clavier japonais (kana en kanji), Entrée ne fait que valider la conversion. Entrée est ignorée pendant les 350 ms de garde d'un nouvel écran (D43), comme un tap.

## 13. Contenu de la correction (V1, validé)

**Kanji** :

- Sens en français (pour les 149 kanji que KANJIDIC2 ne donne qu'en anglais, nos traductions, D69).
- Lectures on et kun, pour information (pas de quiz dessus). Validé (D74) : les okurigana d'une lecture kun sont entre parenthèses (い.う s'affiche い（う）) ; le tiret d'un préfixe ou d'un suffixe devient 〜 (-り : 〜り, なに- : なに〜), en on comme en kun.
- Nombre de traits.
- Validé (D129) : les **clés** du kanji (ses composants KRADFILE : 241 composants distincts, dont une vingtaine hors des 214 clés Kangxi), chacune avec sa forme réelle et son sens en français (`亻 homme · 匕 cuillère`), sur la ligne « Clés » après « Traits ». Aucun composant : pas de ligne. Affichage seul : les quiz utilisent toujours les composants pour choisir les mauvaises réponses (D66).
- 2 ou 3 mots déjà vus qui utilisent ce kanji, avec furigana. Validé (D73) : au plus 3 mots qui ont ce kanji parmi leurs kanji prérequis (donc pas les mots en kana) et qui ont déjà une carte `jp_fr` au début de la session (statut `vu` ou mieux, tout sauf `nouveau`), les plus fréquents d'abord (rang du CSV). Aucun mot vu : la ligne « Mots vus » n'apparaît pas. Affichage seul : aucun effet sur les quiz.

**Mot** :

- Furigana, lecture, traduction, exemple JP + FR, remarque du CSV.
- Particules : une note explique leur rôle, avec plusieurs exemples d'emploi (voir section 14).

**Les deux** : notes d'erreurs éventuelles. Validé (D115) : la note personnelle de la carte (au plus une, éventuellement venue du fichier de l'ancien suivi, §8) s'ajoute, se modifie ou s'efface dans le champ « Ta note (500 caractères au plus) » sous la correction, dans une tuile repliée sous « Ajouter une note » si la carte n'a pas encore de note (ouverte, « Modifier la note », si elle en a une), par « Enregistrer la note », sans quitter la session ni changer la réponse enregistrée. Espaces de bord retirés ; vide, la note est supprimée ; plus de 500 caractères, ou un début « Historique : », refusés, le champ marqué et focalisé. « Suivant » (ou « J'avais juste », « J'avais faux ») enregistre d'abord une note modifiée et non enregistrée ; si elle ne peut pas l'être, on reste sur la correction, le texte gardé. Les notes « Historique : … » importées de l'ancien suivi (§8) restent affichées, jamais modifiables. La note revient aux corrections suivantes de la carte, sur la fiche des plus ratés et sur celle de la recherche, où elle se modifie aussi (§17), et dans la sauvegarde (§15).

**Mot en `fr_jp`** (D101) : même correction qu'en `jp_fr`, plus la ligne « Question : Français → japonais » ; le bandeau reste « Vocabulaire ».

**Lecture d'un mot** (D117) : même correction qu'en `jp_fr`, plus la ligne « Question : Lecture » ; le bandeau reste « Vocabulaire ».

## 14. Type de mot et particules (V1, validé)

- La **catégorie grammaticale** du mot (colonne Catégorie du CSV : particule, nom, verbe (godan), compteur…) est affichée sur la carte, dans la question et dans la correction.
- Les particules sont apprises comme le reste du vocabulaire (aucune exclusion). Les premiers jours, beaucoup de nouveaux mots seront des particules : c'est voulu.
- Une particule est un mot de catégorie exactement « particule » : 40 mots du CSV (D71).
- Chaque particule a une note de référence : son rôle et 2 ou 3 exemples d'emploi (JP + FR). Ces notes sont un fichier de données du dépôt (`particle-notes.json`), rédigé une fois par Claude puis relu par l'utilisateur. La correction d'une particule l'affiche en entier, sous l'exemple du CSV, avec le titre « Rôle de la particule » (D72).

## 15. Sauvegarde (V1, validé)

- L'écran Sauvegarde (tuile « Sauvegarde » de l'écran Paramètres, D84, D85) propose « Exporter une sauvegarde », et « Restaurer une sauvegarde » ; l'import de l'existant (§8) est retiré (D121). L'accueil ne garde que ce qui lance une révision (tuile « Réviser » ou « Reprendre la session »), la tuile « Nouvelles cartes du jour » (§9, D128), la tuile « Ma liste » (§18, D131), le rappel « Sauvegarde à faire » (ci-dessous, D137) et les tuiles « Dernière note » et « Moyenne » (§11, D109, D111). Pendant une de ces opérations, on ne quitte pas l'écran (icônes et titre de l'en-tête, retour arrière) : le message de résultat reste visible (D86). Exception : après un rechargement ou une ouverture directe de l'écran Sauvegarde, le retour arrière d'Android quitte l'appli et le message est perdu ; l'opération, elle, est faite en entier ou pas du tout.
- « Exporter une sauvegarde » : un fichier JSON compressé en gzip (`.json.gz`, D146) avec toutes les données personnelles (cartes, révisions, notes de carte, sessions, « Ma liste », paramètres), jamais les données de référence (D20). Format : `technique.md` §3.
- Validé (D137) : avec des données personnelles, l'accueil montre la tuile « Sauvegarde à faire », lien vers l'écran Sauvegarde, tant qu'aucun export n'a été fait, puis à partir du 7e jour d'étude après le dernier export (ou si sa date est dans le futur). Elle donne la date du dernier export, ou « Jamais sauvegardé ». Seul un export la fait disparaître, pas une restauration. Stockage du navigateur bloqué : pas de tuile.
- « Restaurer une sauvegarde » lit un tel fichier, compressé ou non (une ancienne sauvegarde `.json` reste restaurable). Il est vérifié en entier avant toute question ; le moindre écart affiche la raison, sans rien demander ni écrire (D56). Validé (D146) : un fichier de plus de 20 Mo est refusé sans être lu (« Fichier trop volumineux : 20 Mo au plus. Rien n’a été importé. »), de même un fichier gzip dont le contenu dépasse 20 Mo une fois décompressé (#178) ; une note personnelle de plus de 500 caractères est un écart (pas une note « Historique : … »).
- Une sauvegarde exportée avant l'enregistrement de la dernière note de la carte (`lastRating`, format version 1) reste restaurable : la dernière note de chaque carte est retrouvée comme à la montée de version de la base (D58).
- Validé (D77) : une sauvegarde exportée avant l'enregistrement des sessions (format version 1 ou 2) reste restaurable, sans session : les sessions déjà en base sont remplacées par aucune, comme le reste.
- Validé (D131) : le format passe en version 9 et porte « Ma liste » (§18). Une sauvegarde en version 1 à 8, exportée avant elle, reste restaurable et **vide** la liste, comme D77 pour les sessions. Le message de restauration compte ses cartes : « Sauvegarde restaurée : 1 carte, 1 révision, 0 note, 1 session, 2 cartes dans ta liste et les paramètres. » Une liste seule compte comme donnée existante (question « Données déjà existantes »).
- Validé (D80) : la liste des questions d'une session interrompue n'est pas sauvegardée ; une session restaurée n'est donc pas reprise.
- Validé (D91) : la restauration d'une sauvegarde au format version 4 à 9 remplace aussi les paramètres, et son message le dit : « Sauvegarde restaurée : 1 carte, 1 révision, 0 note, 1 session, 0 carte dans ta liste et les paramètres. » Une sauvegarde exportée avant les paramètres (format version 1 à 3) les laisse tels quels. Une sauvegarde en version 4, exportée avant le quota `fr_jp`, remplace les quatre autres et garde le quota `fr_jp` actuel (D104). Une sauvegarde en version 4 ou 5, exportée avant le choix du thème, garde le thème actuel (D107). Une sauvegarde en version 4 à 6, exportée avant le quota de lectures, garde le quota de lectures actuel, ou, sans quota de lectures enregistré, prend le quota de mots (de la sauvegarde) (D117). Une sauvegarde en version 4 à 7, exportée avant la limite de révisions par jour, garde la limite actuelle (D127). Des paramètres seuls ne déclenchent pas la question « Données déjà existantes ».
- Base non vide : question « Données déjà existantes, êtes-vous sûr de vouloir les écraser ? ». Oui : tout est remplacé par le contenu du fichier. Non : rien ne change (D45).
- Une réponse datée avant la dernière révision de sa carte (horloge du téléphone reculée, sauvegarde venue d'un appareil en avance) ne fait jamais échouer l'enregistrement : la carte est reprogrammée comme si la réponse avait eu lieu à sa dernière révision. La révision garde sa vraie date (D57).

## 16. Paramètres (V1, validé)

- L'écran Paramètres (icône roue dentée de l'en-tête, D84) règle sept valeurs et le thème. Défauts inchangés depuis la V1 (D46). Bornes comprises, nombres entiers seulement (D88) :

| Réglage | Défaut | Bornes |
| --- | --- | --- |
| Nouveautés par jour : Kanji | 20 | 0 à 100 (0 : pas de nouveau kanji) |
| Nouveautés par jour : Vocabulaire Jp - Fr | 10 | 0 à 100 (0 : pas de nouveau mot) |
| Nouveautés par jour : Vocabulaire Fr - Jp | 10 | 0 à 100 (0 : pas de nouveau `fr_jp`, D102) |
| Nouveautés par jour : Lectures | 10 ; avant ce réglage, la valeur enregistrée de « Vocabulaire Jp - Fr » | 0 à 100 (0 : pas de nouvelle lecture, D117) |
| Taille maximale de session | 50 | 10 à 200 |
| Révisions par jour | 150 | 100 à 500 (réponses des sessions normales, D127) |
| Rétention cible | 90 % | 70 à 97 % |

- Validé (D107) : « Thème » propose « Système » (par défaut : le réglage clair ou sombre du téléphone), « Clair » ou « Sombre ». Un thème choisi l'emporte sur celui du téléphone, couleur de la barre du navigateur comprise, dès l'enregistrement et à chaque ouverture de l'appli.
- Validé (D113) : les champs sont rangés en trois tuiles titrées : « Nouveautés » (les quotas du jour), « Révisions » (taille maximale de session, révisions par jour, D127, rétention cible), « Thème ». Amendé (D118) : la première tuile s'appelle « Nouveautés par jour (0 à 100) » ; ses champs, « Kanji », « Vocabulaire Jp - Fr », « Vocabulaire Fr - Jp » et « Lectures », ne répètent pas les bornes. Un refus les nomme avec leur contexte : « Lectures (nouveautés par jour) : nombre entier de 0 à 100 attendu. Rien n'a été enregistré. »
- Un bouton « Enregistrer » enregistre les sept valeurs et le thème ensemble : « Paramètres enregistrés. » Une valeur hors bornes, vide ou décimale est refusée avec un message qui la nomme (« Taille maximale de session : nombre entier de 10 à 200 attendu. Rien n'a été enregistré. ») ; rien n'est enregistré, et le champ fautif est signalé, reçoit le focus et a le message juste en dessous. « Paramètres enregistrés. » disparaît dès qu'on modifie un champ. Quitter l'écran sans enregistrer abandonne les changements (D92).
- Les quotas, la limite de révisions par jour et la taille s'appliquent dès la session suivante, et au nombre du bouton de l'accueil, toujours égal à la taille de la session qui démarrerait (D87).
- En cours de journée : un quota abaissé sous les nouveautés déjà vues aujourd'hui donne 0 nouveauté (jamais moins) ; une session interrompue reprise garde ses questions, même au-delà de la nouvelle taille (D90).
- La rétention cible est la part des cartes que FSRS vise à faire retrouver à leur date de révision : plus basse, des intervalles plus longs ; plus haute, plus courts. Un changement ne vaut que pour les réponses suivantes : les dates de révision déjà calculées ne bougent pas (D89).
- Les paramètres font partie de la sauvegarde (§15). Une sauvegarde d'avant les paramètres ne les change pas (D91).

## 17. Recherche (V1, validé)

Validé (D120, #105) :

- La loupe de l'en-tête, avant Statistiques, ouvre l'écran « Recherche » : un champ vide, qui prend le focus, et, à sa droite, un bouton loupe ; Entrée cherche aussi.
- On cherche dans tout le référentiel, kanji et mots, vus ou non.
- En alphabet latin : dans les sens des kanji et les traductions des mots, sans casse ni accents. Les précisions entre parenthèses comptent aussi, mais seulement comme « contient » : une correspondance hors parenthèses passe devant. Pas de conversion romaji vers kana.
- Avec un kana ou un kanji : dans les lectures et formes kanji des mots, le caractère des kanji et leurs lectures on et kun ; hiragana et katakana confondus, points d'okurigana et 〜 ignorés. Une saisie mixte (食べる) ne cherche que dans les mots.
- Ordre : un kanji tapé seul donne sa fiche en premier ; puis les correspondances exactes, puis celles qui commencent par la saisie, puis celles qui la contiennent ; à rang égal, les mots (du plus fréquent au moins fréquent), puis les kanji (ordre d'introduction, §6).
- Au plus 50 fiches ; au-delà, « 50 premiers résultats sur N ». Aucune : « Aucun résultat pour « … » », sous le champ.
- Les fiches se parcourent une à une, comme les plus ratés (§11) : contenu de la correction (§13) et statut, puis la note personnelle, modifiable comme sur la correction ; « Précédent » et « Suivant » l'enregistrent d'abord si elle a changé (refusée, on reste sur la fiche). Un mot n'a qu'une fiche : sa note modifiable est celle de sa carte `jp_fr` ; les notes de ses cartes `fr_jp` et lecture s'affichent, en lecture seule, précédées de leur facette. Une note posée sur un élément jamais vu s'affiche à sa première correction.
- Retour depuis les fiches : le champ, la saisie gardée ; encore un retour : l'accueil.

## 18. Ma liste (V1, validé)

Validé (D131, D132, D150, #140, #191) :

- Une liste personnelle de cartes à revoir à la main. Elle n'a **aucun effet** sur FSRS, la composition des sessions (§9), les quotas, ni les compteurs de l'accueil : une carte listée est révisée, ou non, exactement comme sans la liste. Pas de retrait automatique quand la carte devient connue, pas de taille maximale.
- Ajout : sur la correction, un bouton « Ajouter à ma liste » sous la tuile de note, seulement si la réponse n'est pas déjà juste (mauvais QCM, « Je ne sais pas », « Je sais » pas encore reconnu avant l'auto-évaluation). Aucun bouton si la carte est déjà dans la liste. Après l'ajout : « Carte ajoutée à ta liste. » Ajouter une carte déjà listée garde sa première date.
- Accueil : la tuile « Ma liste », juste sous « Réviser » (ou « Reprendre la session »), donne le nombre de cartes en grand, puis une ligne par type non nul (comme « Nouvelles cartes du jour », §9). Liste vide : « Aucun élément dans ta liste », la tuile n'ouvre rien.
- Écran « Ma liste » : les fiches comme les résultats de recherche (§17), la carte ajoutée en dernier d'abord, avec « Retirer de ma liste » sous la note. Le retrait enregistre d'abord la note tapée ; la carte suivante prend la place, la précédente si c'était la dernière ; la dernière carte retirée ramène à l'accueil. Message « Carte retirée de ta liste. » Le retrait se fait ici seulement, pas depuis la correction.
- Entraînement (D150) : au-dessus des fiches, le bouton « Réviser ma liste (N) », N le nombre de cartes montrées, puis la ligne « Un entraînement : aucune réponse n’est enregistrée. » Il pose toutes les cartes de la liste, mélangées, sans taille maximale, même deux faces d'un mot ou une carte déjà révisée le jour même, avec les écrans d'une session (question, QCM, correction). Les réponses sont vérifiées et corrigées mais jamais enregistrées : ni révision, ni FSRS, ni session, ni quota, ni limite du jour. Fin : « Entraînement terminé. », la note sur 20 calculée comme en session (§11) mais gardée en mémoire seulement (ni « Dernière note » ni « Moyenne »), puis « Rien n’a été enregistré. » Rien n'est stocké : il n'est pas reprenable (quitter le perd), n'est pas bloqué par une session à reprendre et n'en bloque aucune. La note personnelle de la correction marche comme en session ; « Ajouter à ma liste » n'apparaît jamais, toute carte de l'entraînement étant déjà dans la liste.
- Une carte de la liste absente du référentiel (donnée corrigée) n'est ni comptée ni montrée, mais reste en base.

# Plan de la V1

> Statut : **Validé**. Organisation en sprints, chacun terminé quand son objectif est atteint (pas de durée fixe). Le détail de chaque sprint vit dans les GitHub Issues. Chaque sprint se termine par une version utilisable, déployée sur `tango.bdesprez.com`.

| Sprint                 | Objectif                         | Contenu                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Squelette           | L'appli tourne sur le téléphone  | Vite + Vue 3 + TS + PWA, architecture hexagonale vide, déploiement GitHub Pages dès que la PWA est prête (page minimale). Puis : script des JSON de référence, table Dexie `reviews`, quiz minimal sur les kanji (Je sais / Je ne sais pas, correction, réponse enregistrée). Attribution visible. Données jetables (D29). |
| 2. Remplacer Claude.ai | Abandonner les quiz dans le chat | Purge des données du sprint 1. FSRS (D27), composition de session (révisions + quota du jour, limite de 50 en dur, D46), import de `suivi_japonais.json`, export/import de sauvegarde.                                                                                                                                     |
| 3. Vocabulaire         | Le quiz complet                  | Mots `jp_fr`, règles de déblocage, catégorie, homographes, furigana, notes des particules, « Pas sûr » + QCM, statuts calculés (déblocage), table `sessions` et note sur 20 en fin de session.                                                                                                                             |
| 4. Stats               | Suivre sa progression            | Complétion JLPT (avec « hors JLPT »), éléments les plus ratés, session dédiée, facette `fr_jp`. Écran de paramètres (icône roue dentée, D46).                                                                                                                                                                              |

Ordre du sprint 1 : #1 scaffold → #2 PWA → #6 déploiement (page minimale) → #3 données de référence → #4 Dexie → #5 quiz.

Ordre du sprint 2 : #13 cartes FSRS → #14 session (révisions + quota) → #15 import de l'existant → #16 sauvegarde.

Ordre du sprint 3 : #21 statuts et déblocage → #22 furigana → #23 quiz des mots → #24 Pas sûr + QCM → #25 notes des particules → #26 correction des kanji → #27 sessions et note sur 20.

Pourquoi cet ordre :

- Le déploiement arrive dès que la PWA existe : les risques (GitHub Pages, domaine, installation Android) sont levés tôt.
- L'export arrive dans le même sprint que l'import : dès que de vraies données vivent dans l'appli, on peut les sauvegarder.
- Le TDD du domaine s'applique dès le sprint 1.

# Plan de la V1

> Statut : **Validé**. Organisation en sprints, chacun terminé quand son objectif est atteint (pas de durée fixe). Le détail de chaque sprint vit dans les GitHub Issues. Chaque sprint se termine par une version utilisable, déployée sur `tango.bdesprez.com`.

| Sprint | Objectif | Contenu |
|--------|----------|---------|
| 1. Squelette | L'appli tourne sur le téléphone | Vite + Vue 3 + TS + PWA, architecture hexagonale vide, script des JSON de référence, Dexie. Quiz minimal sur les kanji : Je sais / Je ne sais pas, correction, réponse enregistrée. Déploiement sur Ionos, `.htaccess`, attribution. Suppression de `composer.json`. |
| 2. Remplacer Claude.ai | Abandonner les quiz dans le chat | FSRS, composition de session (révisions + quota du jour, limite de 50), import de `suivi_japonais.json`, export/import de sauvegarde. Tests Vitest du moteur. |
| 3. Vocabulaire | Le quiz complet | Mots `jp_fr`, règles de déblocage, furigana, « Pas sûr » + QCM, note sur 20 en fin de session. |
| 4. Stats | Suivre sa progression | Complétion JLPT, éléments les plus ratés, session dédiée, facette `fr_jp`. |

Pourquoi cet ordre :
- Le déploiement arrive dès le sprint 1 : les risques (Ionos, PWA, Android) sont levés tôt.
- L'export arrive dans le même sprint que l'import : dès que de vraies données vivent dans l'appli, on peut les sauvegarder.

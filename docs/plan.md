# Plan de la V1

> Statut : **Validé**. Organisation en sprints, chacun terminé quand son objectif est atteint (pas de durée fixe). Le détail de chaque sprint vit dans les GitHub Issues. Chaque sprint se termine par une version utilisable, déployée sur `tango.bdesprez.com`.

| Sprint | Objectif | Contenu |
| --- | --- | --- |
| 1. Squelette | L'appli tourne sur le téléphone | Vite + Vue 3 + TS + PWA, architecture hexagonale vide, déploiement GitHub Pages dès que la PWA est prête (page minimale). Puis : script des JSON de référence, table Dexie `reviews`, quiz minimal sur les kanji (Je sais / Je ne sais pas, correction, réponse enregistrée). Attribution visible. Données jetables (D29). |
| 2. Remplacer Claude.ai | Abandonner les quiz dans le chat | Purge des données du sprint 1. FSRS (D27), composition de session (révisions + quota du jour, limite de 50 en dur, D46), import de `suivi_japonais.json`, export/import de sauvegarde. |
| 3. Vocabulaire | Le quiz complet | Mots `jp_fr`, règles de déblocage, catégorie, homographes, furigana, notes des particules, « Pas sûr » + QCM, statuts calculés (déblocage), table `sessions` et note sur 20 en fin de session. |
| 4. Navigation | Des écrans dédiés, le retour arrière qui ne quitte pas l'appli | Reprise d'une session interrompue (rechargement, appli fermée) : « Reprendre la session (n / total) » sur l'accueil. Routes (vue-router ; Pinia n'est pas un routeur et reste exclu, `regles-codage.md` §6). Retour arrière d'Android : revient à l'écran précédent, pendant une session ramène à l'accueil. Icônes dans l'en-tête plutôt qu'un menu burger, tant qu'il y a peu d'écrans. Écran Sauvegarde (export, import de l'existant, restauration, sortis de l'accueil). Écran de paramètres (icône roue dentée, D46). Bouton de l'accueil avec le nombre de questions de la session, et le total dû quand la limite coupe (« Réviser (50 / 112) »). |
| 5. Stats | Suivre sa progression | Complétion JLPT (avec « hors JLPT »), éléments les plus ratés, session dédiée, facette `fr_jp`. Écran Stats. À discuter avant le sprint : tuiles de l'accueil (note de la dernière session, graphique des dernières notes). |

Ordre du sprint 1 : #1 scaffold → #2 PWA → #6 déploiement (page minimale) → #3 données de référence → #4 Dexie → #5 quiz.

Ordre du sprint 2 : #13 cartes FSRS → #14 session (révisions + quota) → #15 import de l'existant → #16 sauvegarde.

Ordre du sprint 3 : #21 statuts et déblocage → #22 furigana → #23 quiz des mots → #24 Pas sûr + QCM → #25 notes des particules → #26 correction des kanji → #27 sessions et note sur 20.

Sprints 1 à 3 terminés.

Ordre du sprint 4 : #45 reprise de session → #41 routes et en-tête → #42 écran Sauvegarde → #43 taille de session sur le bouton → #50 titre vers l'accueil → #44 réglages.

Pourquoi cet ordre :

- Le déploiement arrive dès que la PWA existe : les risques (GitHub Pages, domaine, installation Android) sont levés tôt.
- L'export arrive dans le même sprint que l'import : dès que de vraies données vivent dans l'appli, on peut les sauvegarder.
- Le TDD du domaine s'applique dès le sprint 1.

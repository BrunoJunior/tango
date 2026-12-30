# Plan de la V1

> Statut : **Validé**. Organisation en sprints, chacun terminé quand son objectif est atteint (pas de durée fixe). Le détail de chaque sprint vit dans les GitHub Issues. Chaque sprint se termine par une version utilisable, déployée sur `tango.bdesprez.com`.

| Sprint | Objectif | Contenu |
| --- | --- | --- |
| 1. Squelette | L'appli tourne sur le téléphone | Vite + Vue 3 + TS + PWA, architecture hexagonale vide, déploiement GitHub Pages dès que la PWA est prête (page minimale). Puis : script des JSON de référence, table Dexie `reviews`, quiz minimal sur les kanji (Je sais / Je ne sais pas, correction, réponse enregistrée). Attribution visible. Données jetables (D29). |
| 2. Remplacer Claude.ai | Abandonner les quiz dans le chat | Purge des données du sprint 1. FSRS (D27), composition de session (révisions + quota du jour, limite de 50 en dur, D46), import de `suivi_japonais.json`, export/import de sauvegarde. |
| 3. Vocabulaire | Le quiz complet | Mots `jp_fr`, règles de déblocage, catégorie, homographes, furigana, notes des particules, « Pas sûr » + QCM, statuts calculés (déblocage), table `sessions` et note sur 20 en fin de session. |
| 4. Navigation | Des écrans dédiés, le retour arrière qui ne quitte pas l'appli | Reprise d'une session interrompue (rechargement, appli fermée) : « Reprendre la session (n / total) » sur l'accueil. Routes (vue-router ; Pinia n'est pas un routeur et reste exclu, `regles-codage.md` §6). Retour arrière d'Android : revient à l'écran précédent, pendant une session ramène à l'accueil. Icônes dans l'en-tête plutôt qu'un menu burger, tant qu'il y a peu d'écrans. Écran Sauvegarde (export, import de l'existant, restauration, sortis de l'accueil). Écran de paramètres (icône roue dentée, D46). Bouton de l'accueil avec le nombre de questions de la session, et le total dû quand la limite coupe (« Réviser (50 / 112) »). |
| 5. Stats | Suivre sa progression | Disposition commune des écrans de l'en-tête, Tailwind CSS (sans changement de rendu). Écran Stats : complétion JLPT (avec « hors JLPT »), éléments les plus ratés et leur session dédiée, graphiques par jour. Vérification automatique de la réponse saisie. Facette `fr_jp` (question, cartes et quota du jour). |
| 6. Identité visuelle | Une appli qui a son style | Identité visuelle (documentée, puis appliquée), mode sombre et choix du thème, tuiles « Dernière note » et « Moyenne » (accueil et Stats) avec leur sous-écran de détail, détails des graphiques en sous-écrans, lignes de repère et base des graphiques, Paramètres en tuiles. Tests e2e plus légers. |
| 7. Confort | Annoter ses cartes depuis l'appli | Modification des notes d'une carte ; erreur des Paramètres visible près du champ refusé ; jamais les deux facettes d'un mot le même jour ; facette lecture des mots ; lectures longues des kanji qui ne débordent plus. |
| 8. JLPT & Recherche | Voir sa progression JLPT d'un coup d'œil, retrouver n'importe quel élément | Complétion JLPT en anneaux concentriques (N5 au centre, « Extra », ex-hors JLPT, à l'extérieur). Écran de recherche (icône loupe de l'en-tête) : sens et traductions en alphabet latin, lectures, kanji et formes en kana ou kanji ; fiches complètes parcourues une à une, note modifiable. En-tête allégé (Sauvegarde sous Paramètres). Retrait de l'import de l'ancien suivi. |
| 9. Accessibilité & sobriété | Une appli utilisable à grand texte et au lecteur d'écran, qui ne gaspille ni données ni batterie | Corrections des audits du 2 décembre 2026 : pas de débordement à grand texte sur 320 px ; focus, titre de page et annonces à chaque écran ; référentiel chargé une fois, seules les fiches voisines rendues, données téléchargées une fois ; taille maximale d'une sauvegarde, CSP, vérification du déploiement. Ajoutés en cours de sprint : plus ratés triés par taux d'oubli et masqués une fois réussis dans la journée, nuances des anneaux JLPT (assimilés, connus, en cours) ; complétion par type (kanji, FR → JP, lecture, JP → FR) en anneaux, couleur des rubans selon la facette ; tuiles sans flou d'arrière-plan ; nouvelles cartes du jour sur l'accueil. |
| 10. Performance & taille | Une note EcoIndex excellente en usage normal, un premier chargement raisonnable | Mesure EcoIndex de chaque écran (première visite et depuis le cache) et plafonds de taille du build ; référentiel plus léger ; grilles de complétion plus légères si la mesure le demande ; JS découpé par écran seulement si la mesure le justifie ; sauvegarde compressée ; focus gardé pendant un enregistrement. Seuils : EcoIndex A sur chaque écran depuis le cache, au moins B en première visite, premier chargement sous 350 Ko gzip (~460 Ko au 2026-12-30). |

Ordre du sprint 1 : #1 scaffold → #2 PWA → #6 déploiement (page minimale) → #3 données de référence → #4 Dexie → #5 quiz.

Ordre du sprint 2 : #13 cartes FSRS → #14 session (révisions + quota) → #15 import de l'existant → #16 sauvegarde.

Ordre du sprint 3 : #21 statuts et déblocage → #22 furigana → #23 quiz des mots → #24 Pas sûr + QCM → #25 notes des particules → #26 correction des kanji → #27 sessions et note sur 20.

Ordre du sprint 4 : #45 reprise de session → #41 routes et en-tête → #42 écran Sauvegarde → #43 taille de session sur le bouton → #50 titre vers l'accueil → #44 réglages.

Ordre du sprint 5 : #58 disposition des écrans de l'en-tête → #63 Tailwind CSS → #53 écran Stats et complétion JLPT → #70 regroupement de `ui` et du domaine par fonctionnalité → #54 plus ratés et leur session → #64 graphiques par jour → #59 vérification automatique de la saisie → #56 question `fr_jp` → #57 cartes `fr_jp` et leur quota.

Ordre du sprint 6 : #65 identité visuelle (doc) → #66 application de l'identité, clair et sombre → #67 choix du thème → #82 tests e2e plus légers → #55 tuile « Dernière note » → #85 détails des graphiques en sous-écrans → #86 tuile « Moyenne » → #89 lignes de repère des graphiques → #90 Paramètres en tuiles → #96 base des graphiques et échelle du taux d'erreur.

Ordre du sprint 7 : #60 modification des notes → #94 erreur des Paramètres visible → #77 une seule facette par mot et par jour → #92 facette lecture des mots (#77 d'abord : la nouvelle facette entre dans la règle d'une facette par mot et par jour) → #103 lectures longues des kanji.

Sprints 1 à 10 terminés.

Ordre du sprint 8 : #91 anneaux JLPT → #109 en-tête allégé, Sauvegarde sous Paramètres → #105 recherche → #110 retrait de l'import de l'ancien suivi.

Ordre du sprint 9 : #116 référentiel chargé une fois, fiches voisines seulement → #114 grand texte sans débordement → #115 focus, titre et annonces → #117 taille de sauvegarde, CSP et déploiement. #116 d'abord, choix de l'utilisateur : il allège la bande des fiches que #114 et #115 retouchent ensuite.

Ajoutés en cours de sprint 9, livrés le 2026-12-04 : #122 revue de #120 et #121 (plus ratés par taux d'oubli, nuances des anneaux JLPT) → #124 complétion par type → #126 tuiles sans flou → #130 limite de révisions par jour. Puis #132 nouvelles cartes du jour sur l'accueil, #140 « Ma liste » de cartes à revoir à la main. #123 (disque au centre des anneaux) abandonnée après maquette.

Ajouté en cours de sprint 9 (D134, analyse d'architecture du 2026-12-11) : lot de consolidation, avant le reste du sprint. #144 docs allégées → #145 garde-fous de livraison (reprend le point « deploy » de #117) → #146 SHA du build dans Paramètres → #147 rappel de sauvegarde après 7 jours. Puis #114 → #115 → reste de #117.

Ajoutés en cours de sprint 9, livrés du 2026-12-12 au 2026-12-29 : #157 nouveaux mots et lectures avant les nouveaux kanji quand la place manque, #159 test des nouvelles cartes non répondues, #161 prochaine révision et taux de réussite sur les fiches, #163 arcs des anneaux de complétion, #165 pourcentage total au centre des anneaux, #167 détail de la complétion par facette, #169 alerte quand la réponse saisie est dans la mauvaise écriture, #152 test e2e instable de « Ma liste ». Revue des traductions par Kimiko (#153, rangs 1-50 du CSV).

Périmètre gelé le 2026-12-30 : plus aucune issue n'entre dans le sprint 9 ; les nouvelles idées vont au sprint 10. Reste, dans l'ordre : #114 grand texte sans débordement → #115 focus, titre et annonces → #117 taille de sauvegarde et CSP (la vérification du déploiement est livrée par #145). Une issue après l'autre : #114 et #115 retouchent `SheetStrip.vue` et l'en-tête, #115 et #117 `BackupScreen.vue`, et la suite e2e ne tourne pas en parallèle (D108).

Sprint 9 terminé et déployé le 2026-12-30 : #114 → #115 → #117 dans cet ordre, plus #175, régression de #114 vue au test sur téléphone (position de la bande des fiches recentrée). TalkBack et CSP vérifiés sur téléphone par l'utilisateur, sauf une session en mode avion.

Ordre du sprint 10 : #181 mesure EcoIndex et plafonds de taille → #182 référentiel plus léger → #183 grilles plus légères (si la mesure le demande) → #178 sauvegarde compressée (environ 1 Mo au 2026-12-30, exportée chaque jour) → #179 focus gardé pendant un enregistrement (suite de #115). #181 d'abord : les suivantes partent de ses chiffres, et le sprint se termine quand ses seuils sont tenus. #184 (JS découpé par écran) fermée sans suite : la mesure ne le demandait pas, l'accueil était déjà en A.

Sprint 10 terminé et déployé le 2026-12-30 : #181 → #183 → #182 → #178 → #179 (#183 avant #182, choix de l'utilisateur). Seuils tenus : les 23 écrans en EcoIndex A en première visite (82 à 93) comme depuis le cache (87 à 98) ; premier chargement 343 Ko gzip (464 avant), sous les 350 ; sauvegarde réelle de 1 Mo à 120 Ko, vérifiée sur téléphone.

Idée pour plus tard, hors sprint : #61 prononciation des mots.

Pourquoi cet ordre :

- Le déploiement arrive dès que la PWA existe : les risques (GitHub Pages, domaine, installation Android) sont levés tôt.
- L'export arrive dans le même sprint que l'import : dès que de vraies données vivent dans l'appli, on peut les sauvegarder.
- Le TDD du domaine s'applique dès le sprint 1.

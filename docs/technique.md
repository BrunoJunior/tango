# Choix techniques

> Statuts : **Validé**, **Proposé**.

## 1. Pile technique (validé)

| Élément | Choix |
|---------|-------|
| Langage | TypeScript |
| Interface | Vue 3 |
| Build | Vite |
| PWA (service worker, manifeste) | `vite-plugin-pwa` |
| Base locale | IndexedDB via Dexie |
| Répétition espacée | `ts-fsrs` |
| Hébergement | Fichiers statiques sur l'hébergement mutualisé Ionos, sous-domaine de bdesprez.com, en HTTPS |
| Langue du code et de sa documentation | Anglais |

## 2. Données de référence (validé)

Fichiers JSON statiques, générés à partir des fichiers sources par un script de build, livrés avec l'appli, en lecture seule.

- **Kanji** (depuis `joyo-kanji.jsonl`) : caractère, sens FR (sinon EN), on-yomi, kun-yomi, nombre de traits, JLPT, rang de fréquence, composants (`parts`), rang d'introduction calculé.
- **Mots** (depuis le CSV) : rang, forme kanji, lecture, catégorie, traduction, exemple JP + FR, remarque, indicateur « écrit en kana », liste des kanji.
- L'attribution CC-BY-SA (KANJIDIC2 / EDRDG) est affichée dans l'appli.

## 3. Données utilisateur (validé)

Base IndexedDB (Dexie). Tables :

| Table | Contenu |
|-------|---------|
| `cards` | Une carte FSRS par élément et par facette (`kanji:言:meaning`, `word:25:jp_fr`, `word:25:fr_jp`) : état FSRS, date de prochaine révision, nombre d'oublis |
| `reviews` | Chaque réponse : carte, session, date, chemin (`L+`, `L-`, `Q+`, `Q-`, `?`), note FSRS, réponse saisie |
| `sessions` | Date de début et de fin, type (normale ou plus ratés), note sur 20 |
| `notes` | Notes d'erreurs par carte (importées de l'existant) |
| `settings` | Quotas du jour, taille maximale de session (50 par défaut), rétention cible |

Export / import : un fichier JSON contenant ces tables.

## 4. Tests (validé)

Vitest, sur la logique uniquement : composition de session, règles de déblocage, import de l'existant, note sur 20. Pas de tests d'interface en V1.

## 5. Dépôt et déploiement (validé)

- Dépôt GitHub public. Code sous MIT. Données kanji sous CC-BY-SA 4.0 (attribution KANJIDIC2 / EDRDG).
- Hébergement mutualisé Ionos (offre Basic) : HTTPS sur tous les sous-domaines, accès SFTP/SSH.
- Déploiement manuel, sans CI : `npm run deploy` lance le build, puis envoie `dist/` par SSH (`rsync` s'il est disponible chez Ionos, sinon SFTP).
- Serveur web probablement Apache : un `.htaccess` fixera le type MIME du manifeste et empêchera la mise en cache de `sw.js`, sinon les mises à jour de l'appli ne seraient pas détectées. À vérifier au lot de déploiement.
- Sous-domaine : `tango.bdesprez.com`.

## 6. Architecture (validé)

Architecture hexagonale, avec le langage commun (« ubiquitous language ») du DDD. Pas de DDD tactique complet (pas d'événements de domaine, pas de CQRS) : surdimensionné pour une appli client de cette taille.

```
src/
  domain/           # TypeScript pur : aucune dépendance à Vue, Dexie ou au navigateur
    reference/      # Kanji, Word : référentiel en lecture seule
    learning/       # Card, Review, Session, règles de déblocage, composition de session, note sur 20
  application/      # Cas d'usage : StartSession, AnswerQuestion, ImportLegacyProgress, ExportBackup, GetStats
                    # Ports (interfaces) : CardRepository, ReviewRepository, SessionRepository,
                    #                      ReferenceCatalog, Scheduler, Clock
  infrastructure/   # Adaptateurs : Dexie (repositories), JSON statique (catalogue), ts-fsrs (Scheduler), horloge système
  ui/               # Vue 3 : écrans, appelle uniquement les cas d'usage
```

Règles :
- Le domaine ne dépend de rien. Les dépendances pointent vers l'intérieur.
- `ts-fsrs` est caché derrière le port `Scheduler` : le domaine ne manipule que ses propres notes (Good, Hard, Again).
- Le port `Clock` rend les tests de dates déterministes.
- Les tests Vitest portent sur `domain/` et `application/`, avec des adaptateurs en mémoire.
- Termes du domaine : voir `glossaire.md`.

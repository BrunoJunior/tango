# Besoin : application de révision du japonais

> Document de cadrage, mis à jour au fil des échanges.
> Statuts : **Validé** (décidé), **Proposé** (à confirmer), **Ouvert** (question en suspens).

## 1. Contexte

- Aujourd'hui, les quiz se font dans des conversations Claude.ai.
- Le suivi est tenu dans `suivi_japonais.json` (version 5, quiz n°5 passé, prochain = n°6).
- Problème : chaque question renvoie tout le contexte au modèle. C'est coûteux en tokens pour des tâches qu'un programme sait faire (afficher, valider, sauvegarder).

## 2. Objectif

Une application qui génère des quiz de révision (kanji + vocabulaire), les fait passer, les corrige, sauvegarde la progression et garde l'historique de chaque session pour faire des statistiques.

## 3. Contraintes

| #   | Contrainte                                                                                               | Statut       |
| --- | -------------------------------------------------------------------------------------------------------- | ------------ |
| C1  | Utilisable sur téléphone                                                                                 | Validé       |
| C2  | Application web, pas d'application native                                                                | Validé       |
| C3  | Aucun serveur applicatif à faire tourner (pas de backend)                                                | Validé       |
| C4  | Langage : TypeScript, compilé en JS pour le navigateur                                                   | Validé       |
| C5  | Base de données locale, dans le navigateur                                                               | Validé       |
| C6  | V1 sans IA. L'IA viendra plus tard, uniquement là où un programme ne suffit pas.                         | Validé       |
| C7  | Android, téléphone uniquement                                                                            | Validé       |
| C8  | Simple à lancer sur le téléphone : PWA statique sur GitHub Pages, domaine `tango.bdesprez.com`, en HTTPS | Validé (D10) |

## 4. Données existantes (racine du projet)

| Fichier                            | Contenu                                                                                                                                   | Remarques                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `japonais_2000_mots_frequents.csv` | 2000 mots classés par fréquence : mot (kanji), lecture (kana), catégorie, traduction FR, exemple JP + FR, remarque, fréquence par million | 1672 mots ont une forme kanji. Certains sont « écrits surtout en kana » (ex. する / 為る).  |
| `joyo-kanji.jsonl`                 | 2136 kanji jōyō (KANJIDIC2) : sens FR/EN, on/kun-yomi, JLPT, grade, rang de fréquence presse, composants                                  | Licence CC-BY-SA 4.0 : attribution obligatoire si le projet est diffusé.                    |
| `suivi_japonais.json`              | Progression actuelle : 55 kanji, 55 mots, historique par quiz, notes d'erreurs, profil                                                    | À importer dans la nouvelle base. Les règles qu'il contient sont décrites dans `regles.md`. |

## 5. Pistes fonctionnelles évoquées

- Stocker les kanji, le vocabulaire et le suivi en base locale.
- Relier chaque mot aux kanji qui le composent, avec un niveau de difficulté. Objectif : obtenir un ordre d'apprentissage initial déterministe.
- Sauvegarder chaque session de quiz pour les statistiques.
- ~~Utiliser l'IA pour choisir le contenu du prochain quiz~~ : abandonné. Un algorithme de répétition espacée suffit (D4). L'IA servira plutôt à corriger le rappel libre, après la V1 (D9).

## 6. Questions ouvertes

Voir la section « Questions en cours » dans `decisions.md`.

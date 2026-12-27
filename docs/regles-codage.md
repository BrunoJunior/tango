# Règles de codage

> Statut : **Validé**. Rédigé en français ; le code, ses commentaires et les messages de commit sont en anglais (D14).
> Principe : tout ce qu'un outil peut vérifier est automatisé. Ce fichier ne contient que ce qui demande du jugement.

## 1. Principes

- **YAGNI** : on ne code que ce qu'une issue demande. Pas d'option, de paramètre ou d'abstraction « pour plus tard ».
- **KISS** : entre deux solutions qui marchent, la plus simple à lire gagne.
- **Clean code** : noms explicites tirés du glossaire (`glossaire.md`), pas de code mort ni de code commenté.
- **Lisibilité par le nommage** : une fonction fait une seule chose et son nom dit ce qu'elle fait. Pas de limite chiffrée de taille. L'utilisateur peut demander à découper une fonction pour qu'elle se lise comme une suite d'étapes nommées.
- **Commentaires** : uniquement le _pourquoi_ que le code ne peut pas montrer.
- **Dépendances** : toute nouvelle dépendance npm doit être justifiée. Jamais une dépendance pour quelques lignes.

## 2. Architecture

- Hexagonale légère (voir `technique.md`, section 6). Le domaine ne dépend ni de Vue, ni de Dexie, ni du navigateur.
- `src/domain/` et `src/ui/` sont groupés par fonctionnalité (#70). Un nouveau module du domaine va dans le groupe de la fonctionnalité qui l'utilise (`domain/<groupe>/`) : `reference/` (référentiel), `card/` (carte, révision, statut, jour d'étude), `session/`, `backup/`, `settings/`, `stats/`, `search/` ; une nouvelle fonctionnalité crée son groupe. Un nouvel écran va dans `ui/<fonctionnalité>/` avec ses sous-composants et son composable ; un composant utilisé par plusieurs écrans va dans `ui/shared/`. `App.vue`, `router.ts` et `style.css` restent à la racine de `ui/`.
- Dépendances du domaine dans un seul sens : groupes de fonctionnalité (`session`, `backup`, `stats`, `settings`, `search`) → `card` → `reference`. `card` et `reference` n'importent jamais un groupe de fonctionnalité. Un groupe de fonctionnalité peut en importer un autre, sans cycle.
- Pas d'interface (port) par principe : on en crée une seulement quand un 2e adaptateur existe vraiment.
- L'heure courante est passée en paramètre (`now: Date`), jamais lue directement dans le domaine.
- **Domaine** : types immuables (`readonly`) et fonctions pures (`review(card, rating): Card`). Pas de classes.
- **Infrastructure** (stockage Dexie, etc.) : classes ou modules simples. Ils n'implémentent une interface que si un port existe.

## 3. Erreurs

- Exceptions classiques. Pas de type `Result`.
- Validation stricte aux frontières : import de fichiers (suivi, sauvegarde), lecture des données de référence.

## 4. Outillage

- TypeScript en mode `strict`.
- ESLint + Prettier. Prettier ne formate pas le Markdown (`.prettierignore`) : les docs sont lues brutes par les personnes et les agents IA, et des tableaux alignés coûtent des tokens et gonflent les diffs. Tableaux compacts : `| a | b |`, séparateur `| --- | --- |`.
- Hook de pre-commit rapide : `lint-staged` (ESLint + Prettier sur les fichiers modifiés), puis `vue-tsc --build` et `vitest run` sur tout le projet. Le typage ne peut pas se limiter aux fichiers modifiés.

## 5. Tests

- Vitest. Un test unitaire vit dans `__tests__/` à côté du module testé : `src/domain/card/__tests__/study-day.spec.ts` teste `src/domain/card/study-day.ts` (D31).
- **TDD pour le domaine** : le test est écrit avant le code.
- Ailleurs, tests écrits avec le code quand la logique le justifie. Pas de tests unitaires de composants Vue.
- Tests de bout en bout : quelques tests de fumée Playwright dans `e2e/`, lancés sur le build par `npm run test:e2e`, hors du hook de pre-commit, et avant chaque déploiement (D34).
- Pas de seuil de couverture.

## 6. Vue

- Vue 3, Composition API avec `<script setup>`.
- Pas de Pinia en V1 : des composables suffisent. Un état partagé entre écrans vit dans un composable à état de module (`src/ui/session/use-session.ts`, D83).
- Navigation : `vue-router`, mode hash (D81). Une entrée d'historique par écran, jamais par étape d'un écran, un écran de l'en-tête juste au-dessus de l'accueil, et au plus un sous-écran au-dessus de lui ou de l'accueil (D82, D98, D109) ; seules exceptions, la fiche d'un kanji de la grille JLPT, empilée au-dessus du sous-écran « Complétion JLPT » (D133), et la grille d'un type empilée au-dessus de « Complétion par type », sa fiche au-dessus d'elle (D142).
- Les composants n'appellent que les cas d'usage de `application/`, jamais Dexie directement.

## 7. Styles

- Tailwind CSS v4 (D94) : des utilitaires dans le gabarit, pas de bloc `<style>`, pas de CSS hors de `src/ui/style.css`.
- Couleurs, polices et tailles de texte : uniquement les jetons de `@theme` (`text-accent`, `border-border`, `text-xl`). Un besoin nouveau ajoute un jeton, jamais une valeur en dur (`text-[#123456]`). Une valeur arbitraire de mise en page reste possible si l'échelle n'a pas la valeur (`grid-cols-[max-content_1fr]`).
- Un élément stylé pareil sur plusieurs écrans devient un composant (`AppButton`, `AppTile`, `HeaderScreen`, `HeaderIconLink`), pas une classe `@apply`. `@apply` seulement dans `@layer base`, pour un élément HTML identique partout (`input`).
- Un nouvel écran de l'en-tête (Statistiques) s'écrit dans `HeaderScreen` ; ses boutons sont des `AppButton`.
- Classes utilisées par les tests e2e (`.choices`, `.particle-note`, `.seen-words`) : gardées comme crochets. Les tests visent d'abord rôles, libellés et textes.
- Un changement censé ne pas toucher au rendu se vérifie par captures avant et après (D94).
- Couleurs : identité visuelle et contrastes dans `identite-visuelle.md` (D105, D106). Une nouvelle couleur reçoit sa valeur claire et sa valeur sombre.

## 8. Git

- Une issue = une branche = une PR, même seul. La PR ferme l'issue (`Closes #n`).
- Messages en Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`), en anglais.
- Nom de branche : `<type>/<n°-issue>-<description-courte>` (ex. `feat/12-session-composer`).

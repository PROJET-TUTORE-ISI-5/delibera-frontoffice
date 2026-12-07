# 0005 – Vitest au lieu de Jest

- **Date** : 27 novembre 2026
- **Statut** : acceptée

## Contexte

Le cahier de conception (tableau 3) cite Jest et React Testing Library pour les tests de l'interface. Les dépendances du client (Radix UI, lucide-react, sonner, TanStack Query) sont publiées en modules ES, que Jest ne charge qu'avec une configuration de transformation supplémentaire. La documentation de Next.js 16 décrit Vitest et Jest de la même façon.

## Décision

Les tests unitaires et de composants utilisent **Vitest** avec **React Testing Library** et jsdom (`vitest.config.mts`). L'API d'écriture des tests (`describe`, `it`, `expect`) est celle de Jest.

## Conséquences

- Aucune transformation à configurer pour les modules ES ; démarrage et mode « en continu » rapides.
- Le cahier de conception (tableau 3, ligne « Tests ») est à mettre à jour : « Vitest, React Testing Library ».
- Comme avec Jest, les Server Components asynchrones ne se testent pas unitairement : leur logique est isolée dans des fonctions testables, et le pipeline fait un test de fumée de l'image.

## Mise à jour du 8 décembre 2026 : deux projets Vitest

jsdom était créé pour chaque fichier de test, y compris pour les tests de fonctions qui n'utilisent aucune API du navigateur. Cette création prenait 62 % de la durée des tests (`pnpm test` : 217 s pour 30 fichiers). Sur un poste à 6 Go de mémoire, un worker s'arrêtait parfois au milieu d'un fichier (code 134).

`vitest.config.mts` déclare maintenant deux projets :

| Projet | Fichiers | Environnement | Préparation |
| --- | --- | --- | --- |
| `unitaires` | `src/**/*.test.ts` | Node | `src/test/setup-node.ts` (neutralise `server-only`) |
| `composants` | `src/**/*.test.tsx` | jsdom | `src/test/setup.ts` (Testing Library, jest-dom) |

`maxWorkers` est limité à 2. Résultat : 87 s, sans arrêt de worker.

Conséquence : un test `.test.ts` qui a besoin du navigateur (`window`, `document`) doit le déclarer en tête de fichier avec `// @vitest-environment jsdom`, ou devenir un `.test.tsx`.

## Alternatives écartées

- **Jest avec `next/jest`** : possible, mais demande de lister les paquets ES à transformer, et reste plus lent.
- **`pool: "vmThreads"`** (un seul jsdom par worker) : Vitest signale que ce mode peut retenir de la mémoire, ce que les postes à 6 Go ne supportent pas.

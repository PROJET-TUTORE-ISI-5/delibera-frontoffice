# 0008 – Graphiques avec le `Chart` du design system, donc `recharts`

- **Date** : 8 décembre 2026
- **Statut** : proposée (à valider avec la demande de fusion des lots 2 et 3 de M2)

## Contexte

Le tableau de bord de la console de la plateforme (M2, CU15, maquette « Console – tableau de bord ») montre les connexions réussies par mois et par école en barres empilées. Le design system `delibera-ui` fournit pour cela le composant `Chart` (`ChartContainer`, `ChartTooltip`, `ChartLegend`), construit sur la bibliothèque **`recharts`**. C'est le premier graphique du client : la dépendance n'était pas encore installée. Les statistiques (M10) en auront besoin aussi.

## Décision

- Installation du composant `chart` par la CLI du design system (`pnpm ds:ajouter chart`), qui ajoute la dépendance **`recharts`** (3.10.1) ; composant et dépendance dans le même commit (AGENT.md, section 5).
- Le graphique est rendu dans un composant client (`tableau-de-bord-plateforme.tsx`). Ses couleurs viennent des jetons du design system (`--color-brand-blue`, `--color-badge-*`, `--color-chart-2` pour une école suspendue), jamais de couleurs en dur.
- Le graphique est masqué aux lecteurs d'écran (`aria-hidden`) et doublé d'un tableau `sr-only` qui donne les mêmes chiffres.

## Conséquences

- `recharts` (et ses dépendances) part dans le code envoyé au navigateur, seulement pour les pages qui affichent un graphique.
- Les tests de composants simulent `ResizeObserver` (jsdom n'en a pas) ; le graphique y a une taille nulle, les chiffres sont vérifiés dans le tableau `sr-only`.
- Une mise à jour du composant se fait dans `delibera-ui`, puis par `pnpm ds:ajouter chart --overwrite`.

## Alternatives écartées

- **Barres dessinées à la main en SVG ou en CSS** : à écrire, à rendre accessible et à maintenir hors du design system, alors que celui-ci fournit le composant.
- **Tableau seul, sans graphique** : s'écarte de la maquette ; la tendance par mois se lit mal dans un tableau.
- **Autre bibliothèque de graphiques** : le `Chart` du design system est lié à `recharts`.

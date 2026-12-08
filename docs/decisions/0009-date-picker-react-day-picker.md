# 0009 – `DatePicker` du design system, donc `react-day-picker`

- **Date** : 8 décembre 2026
- **Statut** : acceptée par l'équipe le 8 décembre 2026 (intégration de M4)

## Contexte

Les écrans de M4 (éditeur de règle de passage, maquette 4) demandent un `DatePicker` pour la date d'effet d'une règle (cahier de conception, tableau 8). Jusqu'ici, le client saisissait les dates avec `DateField` (jj/mm/aaaa) : le `DatePicker` du design system repose sur le composant `Calendar`, construit sur la bibliothèque **`react-day-picker`**, que le projet n'avait pas (écart noté dans les README de `securite` et de `referentiel`).

## Décision

- Installation de `date-picker` (avec `calendar`) par la CLI du design system (`pnpm ds:ajouter date-picker`), qui ajoute **`react-day-picker`** (9.14.0). Composant et dépendance dans le même commit (AGENT.md, section 5).
- `settings-panel` et `slider`, prévus par le SPEC.md de M4, sont installés dans le même commit ; ils n'ajoutent aucune dépendance (`radix-ui` est déjà là).
- Les écrans déjà livrés (utilisateurs, référentiel) gardent `DateField` : on ne les migre pas dans cette branche.

## Conséquences

- `react-day-picker` part dans le code envoyé au navigateur, seulement pour les pages qui affichent un `DatePicker`.
- Le calendrier est en français (`react-day-picker/locale`). La date reste une date locale sans heure, convertie en `aaaa-mm-jj` pour l'API (`securite/utilisateurs/dates.ts`).
- Une mise à jour du composant se fait dans `delibera-ui`, puis par `pnpm ds:ajouter date-picker --overwrite`.

## Alternatives écartées

- **`DateField` seul** : s'écarte de la maquette 4 et du tableau 8.
- **`<input type="date">` natif** : rendu différent d'un navigateur à l'autre, hors du design system.

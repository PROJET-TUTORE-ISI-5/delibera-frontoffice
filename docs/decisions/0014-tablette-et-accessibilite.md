# 0014 – Adaptation tablette et accessibilité (WCAG 2.2 AA) : report de la revue de la maquette

- **Date** : 23/12/2026
- **Module** : coquille de l'espace (`src/components/espace`), composants partagés (`src/components/ui`), Suivi et Rattrapage (`src/modules/deliberation`)
- **Statut** : acceptée (lot E de la revue des écarts du 22/12/2026)

## Contexte

La maquette a une section « Revue d'accessibilité et adaptation tablette » (Figma, nœud 259-43077) :

- une revue WCAG 2.2 AA des écrans, corrigée dans Figma le 04/12/2026, avec ce qu'il faut reporter dans le code ;
- les règles de mise en page tablette (décision du 04/12/2026) : le poste de bureau reste la cible principale ; la tablette en paysage est prise en charge sans parcours propre ; le portrait reste une règle de mise en page, sans maquette.

La bibliothèque delibera-ui avait déjà reçu les corrections WCAG (PR #3) ; les copies du client n'avaient pas suivi.

## Ce qui est fait

**Accessibilité**

- Repris de delibera-ui : bouton destructif `#DC2626` (survol `#B91C1C`) et son anneau de focus plein ; textes d'exemple des champs en `fg-tertiary` (4,8:1) au lieu de `#A1A1A9` (2,5:1) ; rôle sous le nom dans la barre supérieure à 80 % (4,9:1). Les jetons `fg-on-marketing-muted`, `badge-green` et `shadow-focus` étaient déjà là.
- Textes encore en `fg-quaternary` passés en `fg-tertiary` : version sous le menu, robustesse du mot de passe.
- Sélecteur de délibération : anneau de focus `shadow-focus` (l'ancien, bleu à 10 %, ne contrastait pas).
- Cibles (2.5.8) : toute la cellule d'une case à cocher de tableau est cliquable (`DataGrid`).
- Focus (2.4.7) : le champ de fichier n'a plus qu'un arrêt de tabulation, la zone de dépôt, qui montre le focus (l'`input` masqué en recevait un invisible) ; le bouton « Retirer » d'un fichier montre le focus.
- Noms (4.1.2) : la colonne d'action des réclamations a un nom (« Action », masqué) et n'est plus triable.

**Tablette**

| Largeur | Client |
| --- | --- |
| ≥ 1 280 px | Inchangé : barre latérale de 236 px |
| 1 024 à 1 279 px | Barre réduite à ses icônes (64 px), cibles de 40 × 40 px, séparateurs entre les groupes, nom de chaque icône en infobulle et pour les lecteurs d'écran ; sélecteur de délibération réduit à une icône (même liste au clic) ; colonne « Cumulés » du Suivi masquée ; indicateurs sur une ligne |
| 768 à 1 023 px | Bouton « Menu » dans la barre supérieure, qui ouvre le menu complet dans un tiroir (fermé quand on suit un lien) ; indicateurs du Suivi et du Rattrapage sur deux colonnes ; tableau du Suivi à défilement horizontal, colonne « Nom et prénom » figée |

Le dossier étudiant était déjà conforme : deux colonnes dès 1 024 px (situation à gauche, décision collante à droite), une colonne en dessous avec la décision en bas.

La réduction de la barre est faite en CSS (variante `barre-reduite` de `globals.css`, limitée à la barre marquée `data-barre="reductible"`, pour que le tiroir garde ses libellés) ; les infobulles ne sont montées qu'en mode réduit (`useBarreReduite`).

## Écarts avec la maquette

| Maquette | Client | Raison |
| --- | --- | --- |
| Barre réduite : pas de sélecteur de délibération | Sélecteur réduit à une icône, en tête | Sans lui, on ne pourrait pas changer de délibération sur tablette |
| Barre réduite : entrées « Dossiers étudiants », « Rattrapage » | Entrées du sélecteur existantes (fiche 0013) | Même écart que sur bureau |
| Tiroir « Menu » sans maquette | Menu complet, mêmes groupes que la barre | La revue n'en donne que la règle |
| Cibles de 44 × 44 px recommandées sur tablette (AAA) | 40 × 40 px dans la barre réduite, 24 px au moins ailleurs | Niveau visé : AA (2.5.8) ; la maquette dessine des éléments de 40 px |

## À reporter dans delibera-ui

`DataGrid` (cellule de case cliquable) et `FileField` (un seul arrêt de tabulation, focus du bouton « Retirer ») ont été corrigés dans le client : la même correction est à faire dans la bibliothèque. Le badge « Bloqué pour dette » violet de delibera-ui n'est pas repris : il ne relève pas de l'accessibilité.

## Vérifications

- Noms accessibles : contrôle dans le navigateur (session fictive) des champs, boutons, liens, cases, onglets de 30 écrans ; un seul défaut trouvé, corrigé (colonne d'action des réclamations).
- Focus visible : contrôle des éléments focalisables du Suivi, du dossier, du Rattrapage, des règles, de l'import, des utilisateurs et de l'onglet « École » ; un défaut trouvé, corrigé (champ de fichier). Les conteneurs d'onglets et de groupes à bascule renvoient le focus sur leur élément actif.
- Mise en page : captures à 1 100 et 900 px de la liste des délibérations, du Suivi et d'un dossier étudiant.

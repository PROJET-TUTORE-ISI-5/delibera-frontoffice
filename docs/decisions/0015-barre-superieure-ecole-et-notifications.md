# 0015 – Barre supérieure : école à gauche, cloche de notifications visuelle

- **Date** : 24/12/2026
- **Module** : coquille de l'espace (`src/components/espace`)
- **Statut** : acceptée ; partie « Notifications » remplacée par la décision 0016 (cloche branchée sur M10)

## Contexte

Le composant Topbar maître du fichier Figma « Delibera Plateform » a été mis à jour : l'école se regroupe avec le logo Delibera à gauche (sigle au lieu du nom complet centré), et une cloche de notifications apparaît à droite, avant l'utilisateur, chaque groupe étant séparé par un filet vertical.

M10 (notifications) n'a ni route d'API ni écran propre (AGENT.md §4).

## Décision

- **École** : `VignetteEcole` affiche le logo de l'école et son sigle à côté du logo Delibera, après un filet vertical. Le nom complet reste accessible : infobulle (`title`) et texte réservé aux lecteurs d'écran. Un compte sans école (plateforme) n'affiche plus de vignette : le logo Delibera suffit.
- **Notifications** : `BoutonNotifications` est affiché à droite, avant l'utilisateur, avec un filet vertical entre les deux, pour suivre la maquette. Faute de route M10, il reste purement visuel : un clic ne fait rien et aucune pastille ne s'affiche (prop `aNonLu` à faux). C'est un choix assumé, différent de l'application mobile, où la cloche est masquée.

## Conséquences

Le jour où M10 expose une route (nombre de non lues, liste), on branche `aNonLu` sur le nombre de non lues et on donne une action au bouton (liste des notifications). D'ici là, la cloche est une commande sans effet : à signaler en recette si elle prête à confusion.

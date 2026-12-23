# 0015 – Barre supérieure : école à gauche, cloche de notifications non affichée

- **Date** : 24/12/2026
- **Module** : coquille de l'espace (`src/components/espace`)
- **Statut** : acceptée

## Contexte

Le composant Topbar maître du fichier Figma « Delibera Plateform » a été mis à jour : l'école se regroupe avec le logo Delibera à gauche (sigle au lieu du nom complet centré), et une cloche de notifications apparaît à droite, avant l'utilisateur, chaque groupe étant séparé par un filet vertical.

M10 (notifications) n'a ni route d'API ni écran propre (AGENT.md §4).

## Décision

- **École** : `VignetteEcole` affiche le logo de l'école et son sigle à côté du logo Delibera, après un filet vertical. Le nom complet reste accessible : infobulle (`title`) et texte réservé aux lecteurs d'écran. Un compte sans école (plateforme) n'affiche plus de vignette : le logo Delibera suffit.
- **Notifications** : le composant `BoutonNotifications` existe (avec la prop `aNonLu` pour la pastille), mais il n'est pas monté dans la barre. Un bouton qui annonce « Notifications » sans rien faire serait une commande inerte. C'est le même choix que l'application mobile (cloche masquée).

## Conséquences

Le jour où M10 expose une route (nombre de non lues, liste), on monte `BoutonNotifications` dans `CoquilleEspace` (groupe de droite, avec un filet vertical avant l'utilisateur) et on branche `aNonLu`.

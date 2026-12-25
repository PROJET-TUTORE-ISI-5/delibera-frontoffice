# 0016 – Cloche de notifications branchée sur M10

- **Date** : 25/12/2026
- **Module** : coquille de l'espace (`src/components/espace`), `src/modules/notifications`
- **Statut** : acceptée
- **Remplace** : la partie « Notifications » de la décision 0015 (cloche visuelle, sans effet)

## Contexte

L'API expose désormais les notifications de la cloche (décision 0039 de l'API) : jury, réclamations et résultats publiés, conservées 15 jours, chacun ne lisant que les siennes.

## Décision

- **`ClocheNotifications`** (composant client) remplace `<BoutonNotifications />` dans la barre supérieure. Le bouton reste le même visuel (maquette) ; il reçoit le nombre de non lues, la pastille et un intitulé « Notifications, 2 non lues ».
- **Nombre de non lues** relu au chargement, toutes les 60 s et au retour sur l'onglet, par la Server Function `compterNonLues`. Une erreur garde le dernier nombre connu : la barre supérieure ne casse jamais.
- **Panneau** (popover aligné à droite) ouvert au clic : les 20 notifications les plus récentes, non lues en gras avec une puce bleue, date relative (« il y a 5 min », « hier », puis la date). « Tout marquer comme lu » quand il en reste.
- **Clic sur une notification** : marquée comme lue, puis ouverture du suivi de la délibération concernée (`/deliberations/{id}`).
- **Compte de la plateforme** (sans école) : la cloche reste visible mais désactivée ; l'API lui répond 403.
- **Session fictive** : trois notifications inventées, en mémoire.
- **Écart à la maquette** : la maquette ne dessine pas le panneau ; il suit les composants existants (popover, état vide).

## Conséquences

- Pas de temps réel : une notification apparaît au plus 60 s après l'événement, ou à l'ouverture du panneau.

# 0013 – Sélecteur de délibération, délibérations précédentes et composition des jurys : écarts avec la maquette

- **Date** : 22/12/2026
- **Module** : M7 Délibération (`src/modules/deliberation`, `src/components/espace`)
- **Statut** : acceptée (choix de l'équipe du 22/12/2026)

## Contexte

La fiche 0011 reportait après M8 trois éléments de la maquette : le sélecteur de délibération du menu latéral, l'écran « Délibérations précédentes » et la liste « Composition des jurys ». L'API ne leur ajoute aucune route : tout vient de `GET /deliberations` (délibérations visibles, avec leur jury) et, pour les chiffres, de `GET /statistiques`.

## Décisions de l'équipe

- Un seul lot, une demande de fusion.
- **Sélecteur** : la délibération choisie est celle de la page ouverte (`/deliberations/[id]/…`) ; rien n'est mémorisé. La liste est groupée par année, avec le statut et « vous présidez le jury » ou « vous siégez au jury », et une recherche. Sous le sélecteur, les liens de la délibération : suivi, procès-verbaux (hors préparation), réclamations (clôturée ou rouverte), jury (`JURY_CONSTITUER`). Changer de délibération garde la page des procès-verbaux, des réclamations ou du jury ; depuis un dossier, on arrive au tableau de bord de l'autre délibération.
- **Délibérations précédentes** (`/deliberations/precedentes`) : délibérations clôturées, groupées par année (repliables), filtres année, cycle, président, recherche. « Consulter » ouvre le tableau de bord existant, en lecture seule après la clôture. Délibérés et admis viennent de `GET /statistiques` (`STATS_CONSULTER` ou jury), sinon « — ».
- **Composition des jurys** (`/jurys`, `JURY_CONSTITUER`) : état déduit de la liste (à constituer, « N compte(s) inactif(s) » avec l'action « Corriger », sans président, sans membre, complet, complet · figé à la clôture), onglets, filtre d'année, recherche ; l'action (Constituer, Compléter, Modifier, Voir) ouvre `/deliberations/[id]/jury`.

## Écarts avec la maquette

| Maquette | Client | Raison |
| --- | --- | --- |
| Sélecteur : entrées « Dossiers étudiants (12) », « Rattrapage » | Suivi, Procès-verbaux, Réclamations, Jury | Les dossiers sont dans le tableau de bord ; pas d'écran de rattrapage dans le client ; le nombre de dossiers demanderait un appel par délibération |
| Sélecteur : « Ing 2 à Ing 5 · 4 délibérations clôturées » regroupées | Une ligne par délibération | Pas de règle de regroupement dans l'API |
| Délibérations précédentes : colonne « PV » (version) | Colonne « Publication » (date ou « non publiée ») | La version du PV demande un appel par délibération ; la date de publication est dans la liste |
| Délibérations précédentes : filtre « Niveau » | Filtre « Cycle » et recherche par niveau | Un seul filtre de niveau suffit avec la recherche |
| Délibérations précédentes : années archivées repliées par défaut | Toutes les années dépliées, repliables | L'état de l'année (ouverte, clôturée, archivée) n'est pas dans la liste |
| Page de consultation à onglets (décisions et motifs, PV et listes, historique) | Tableau de bord existant | Choix de l'équipe ; l'historique n'a pas de route dédiée |
| Composition des jurys : filtre « Statut » et tri | Onglets par état du jury, filtre d'année | Peu de délibérations par année |

## Conséquences

- Réglé par la décision 0030 de l'API (22/12/2026) : `GET /deliberations` et `GET /deliberations/{id}` acceptent aussi `JURY_CONSTITUER`, donc un compte qui n'a que cette permission voit ses délibérations dans « Composition des jurys » (sans accès aux dossiers). Chaque membre du jury porte `compteActif` : un compte désactivé depuis la désignation donne l'état « N compte(s) inactif(s) », action « Corriger », tant que la délibération n'est pas clôturée.
- Le menu latéral lit `GET /deliberations` à chaque page ; une erreur de l'API vide le sélecteur sans bloquer la page.

# 0011 – Délibérations : écarts avec la maquette Figma et choix du client

- **Date** : 21/12/2026
- **Module** : M7 Délibération et jury (`src/modules/deliberation`)
- **Statut** : acceptée (choix de l'équipe du 21/12/2026)

## Contexte

Les maquettes « Suivi de la délibération » et « Dossiers étudiants » ont été dessinées avant l'API. M7 est maintenant codé dans l'API (décisions 0019 à 0024 de l'API). Le client affiche ce que l'API renvoie, sans inventer de règle (AGENT.md, section 2).

## Décisions de l'équipe

- Quatre lots, une demande de fusion chacun : 1) liste, création, pré-délibération, tableau de bord, ouverture de la séance ; 2) dossier de l'étudiant, décision, décision en lot, relèvement, recalcul ; 3) jury, synthèse, validation, publication ; 4) réclamations et réouverture.
- Dossier de l'étudiant : **page dédiée** `/deliberations/[id]/dossiers/[situationId]`, et non panneau latéral (question ouverte 5 du SPEC).
- Sélecteur de délibération dans la barre latérale et écran « Délibérations précédentes » : **reportés** après M8.
- Lot 3 (décidé le 21/12/2026) :
  - comptes proposés pour le jury lus dans `GET /utilisateurs`, faute de route « comptes désignables » dans l'API ; cette lecture exige `UTILISATEUR_GERER` (le rôle « Administrateur d'école » a les deux permissions) ; sinon, un message l'explique ;
  - composition du jury sur une **page par délibération** `/deliberations/[id]/jury` ; la liste « Composition des jurys » de la maquette viendra avec le sélecteur de délibération, après M8 ;
  - publication : date de publication seule, sans la fin du délai de réclamation (le délai est dans le jeu de paramètres figé, que `GET /deliberations/{id}` ne renvoie pas) ;
  - boutons « Générer le PV » et « Télécharger le PV » : masqués jusqu'au front M8.
- Données de la séance : rechargées au retour sur l'onglet et après chaque action, sans rafraîchissement périodique ; les conflits passent par le verrou (409 `MODIFICATION_CONCURRENTE`).

## Écarts avec la maquette du tableau de bord

| Maquette | Client | Raison |
| --- | --- | --- |
| Bandeau « Seuil 45 crédits · Seuil limite 42 crédits » | Règles figées (code et version), jeu de paramètres figé, jury | `GET /deliberations/{id}` ne donne pas les seuils des conditions ; l'explication de chaque proposition les porte |
| Filtres Cycle et Niveau | Filtres Filière et État, recherche | Une délibération couvre un seul niveau (décision 0019 de l'API) |
| Quatre indicateurs | Cinq : Admis (dont après rattrapage), À délibérer, Sous condition, Ajourné, Bloqué pour dette | `SOUS_CONDITION` est un résultat possible après décision du jury |
| Pagination de l'API (« 1-50 sur 138 ») | Pagination à l'écran, par 50 | `GET /deliberations/{id}/situations` rend la liste entière |
| « Générer le PV », « Valider et clôturer » | Lot 3 (et M8 pour le PV) | Hors du lot 1 |
| Colonne « Action » (Statuer, Voir) | Clic sur la ligne : page du dossier | Page dédiée plutôt que panneau latéral (décision de l'équipe ci-dessus) |
| Dossier en panneau latéral (`Sheet`) sur la liste | Page dédiée, colonne de décision collante à droite | Idem ; lien partageable et historique du navigateur |
| Versions en `ToggleGroup` | Liste de liens vers chaque version, l'ancienne en lecture seule | Chaque version a son `situationId` (`GET /situations/{id}`) ; un relèvement ou un recalcul ouvre la nouvelle version |
| UE exigées en `MultiSelect` | Cases à cocher, UE prioritaires (A7) d'abord | Six UE au plus par niveau : toutes visibles d'un coup |
| — | Décision en lot : cases du tableau de bord et motif commun, seulement pour le jury en séance | `POST /deliberations/{id}/decisions` (décision 0019 de l'API) ; jamais un dossier à délibérer ou déjà décidé |

## Écarts avec les maquettes du jury et de la clôture

| Maquette | Client | Raison |
| --- | --- | --- |
| Page « Composition des jurys » (Administration), liste de toutes les délibérations | Lien « Constituer », « Modifier » ou « Voir » dans le bandeau du tableau de bord | Décision de l'équipe ci-dessus |
| Ligne « désignée le … · enseignante » | Adresse e-mail et date de désignation | `GET /utilisateurs` ne donne pas la fonction de la personne |
| « Séance prévue le … » | Statut et dates connues (pré-délibération, séance ouverte) | L'API n'a pas de date de séance prévue |
| Clôture : « PV généré (version 1) » | « Propositions sans décision : elles valent décision » | Le PV relève de M8 ; la règle vient de la décision 0019 de l'API |
| Publication : « Fin du délai de réclamation : 20/07 (7 jours) », « PV signé le … » | Phrase sur le délai fixé par les paramètres | Délai et signature du PV absents de `GET /deliberations/{id}` |
| Clôturée : « Demander une réouverture » | Lot 4 | Réclamations et réouverture |

## Conséquences

- Si l'API expose plus tard les seuils figés, le bandeau de la maquette pourra être repris.
- Une route de l'API « comptes désignables » (permission `JURY_CONSTITUER`) lèverait l'exigence de `UTILISATEUR_GERER` pour composer un jury.

# 0011 – Délibérations : écarts avec la maquette Figma et choix du client

- **Date** : 21/12/2026
- **Module** : M7 Délibération et jury (`src/modules/deliberation`)
- **Statut** : acceptée (choix de l'équipe du 21/12/2026)

## Contexte

Les maquettes « Suivi de la délibération » et « Dossiers étudiants » ont été dessinées avant l'API. M7 est maintenant codé dans l'API (décisions 0019 à 0024 de l'API). Le client affiche ce que l'API renvoie, sans inventer de règle (AGENT.md, section 2).

## Décisions de l'équipe

- Quatre lots, une demande de fusion chacun : 1) liste, création, pré-délibération, tableau de bord, ouverture de la séance ; 2) dossier de l'étudiant, décision, décision en lot, relèvement, recalcul ; 3) jury, synthèse, validation, publication ; 4) réclamations et réouverture.
- Dossier de l'étudiant : **page dédiée** `/deliberations/[id]/dossiers/[situationId]`, et non panneau latéral (question ouverte 5 du SPEC).
- Sélecteur de délibération dans la barre latérale et écran « Délibérations précédentes » : **reportés** après M8, puis faits (fiche 0013).
- Lot 3 (décidé le 21/12/2026) :
  - comptes proposés pour le jury lus dans `GET /utilisateurs`, faute de route « comptes désignables » dans l'API ; cette lecture exige `UTILISATEUR_GERER` (le rôle « Administrateur d'école » a les deux permissions) ; sinon, un message l'explique. Remplacé le 22/12/2026 par `GET /deliberations/{id}/comptes-designables` (`JURY_CONSTITUER`, décision 0030 de l'API) ;
  - composition du jury sur une **page par délibération** `/deliberations/[id]/jury` ; la liste « Composition des jurys » de la maquette viendra avec le sélecteur de délibération, après M8 ;
  - publication : date de publication seule, sans la fin du délai de réclamation (le délai est dans le jeu de paramètres figé, que `GET /deliberations/{id}` ne renvoie pas) ;
  - boutons « Générer le PV » et « Télécharger le PV » : masqués jusqu'au front M8.
- Lot 4 (décidé le 22/12/2026, sans question ouverte : routes et règles de la décision 0023 de l'API) :
  - un seul écran `/deliberations/[id]/reclamations` : liste, fiche de la réclamation en panneau latéral (`Sheet`), où se font la demande de réouverture, son autorisation et la clôture ;
  - l'étudiant se choisit parmi les situations de la délibération, l'EC contesté parmi ceux de sa situation en vigueur (ou « Décision du jury ») ;
  - « Acceptée » n'est proposée qu'après une réouverture suivie d'une nouvelle clôture, comme l'exige l'API.
- Cas critiques et coupure réseau (22/12/2026, revue des écarts avec la maquette) :
  - onglets « Tous », « Cas critiques », « Non statués » au-dessus du tableau, avec leurs nombres. Cas critique : proposition « À délibérer » (CU05), qui le reste après la décision du jury ; non statué : pas de décision du jury sur la version en vigueur. Les onglets se combinent avec les indicateurs, la filière, l'état et la recherche ;
  - colonne « Alerte » : « Cas critique », « Notes manquantes » ; colonne « Décision du jury » : « Non statué » à la place du tiret ;
  - décision et relèvement survivent à une coupure : la saisie reste en place, verrouillée, et repart seule après 5, 10, 20 puis 30 s, ou dès le retour du réseau (événement `online`). « Réessayer maintenant » et « Modifier la saisie » (abandon de l'envoi, saisie gardée). Fermer l'onglet demande confirmation. Si le renvoi tombe sur un conflit (409), un message dit que la saisie a peut-être déjà été enregistrée avant la coupure ;
  - après une décision enregistrée, le choix du formulaire est vidé (il restait coché) ;
- Données de la séance : rechargées au retour sur l'onglet et après chaque action, sans rafraîchissement périodique ; les conflits passent par le verrou (409 `MODIFICATION_CONCURRENTE`).

## Écarts avec la maquette du tableau de bord

| Maquette | Client | Raison |
| --- | --- | --- |
| Bandeau « Seuil 45 crédits · Seuil limite 42 crédits » | Règles figées (code et version), jeu de paramètres figé, jury | `GET /deliberations/{id}` ne donne pas les seuils des conditions ; l'explication de chaque proposition les porte |
| Filtres Cycle et Niveau | Filtres Filière et État, recherche | Une délibération couvre un seul niveau (décision 0019 de l'API) |
| Quatre indicateurs | Cinq : Admis (dont après rattrapage), À délibérer, Sous condition, Ajourné, Bloqué pour dette | `SOUS_CONDITION` est un résultat possible après décision du jury |
| Pagination de l'API (« 1-50 sur 138 ») | Pagination à l'écran, par 50 | `GET /deliberations/{id}/situations` rend la liste entière |
| « Générer le PV », « Valider et clôturer » | Lot 3 (et M8 pour le PV) | Hors du lot 1 |
| Alerte « 1 note à relever », « 2 notes à relever » | « Cas critique », « Notes manquantes » | Le nombre d'options de relèvement est dans le dossier (`GET /situations/{id}`), pas dans la liste |
| Onglets en `ToggleGroup` sur fond gris | `ToggleGroup` du design system, à gauche des filtres | Même composant que le journal d'audit |
| Connexion perdue : dossier en panneau latéral | Bandeau dans le formulaire de la page du dossier, et dans la fenêtre du relèvement | Page dédiée plutôt que panneau latéral |
| Colonne « Action » (Statuer, Voir) | Clic sur la ligne : page du dossier | Page dédiée plutôt que panneau latéral (décision de l'équipe ci-dessus) |
| Dossier en panneau latéral (`Sheet`) sur la liste | Page dédiée, colonne de décision collante à droite | Idem ; lien partageable et historique du navigateur |
| Versions en `ToggleGroup` | Liste de liens vers chaque version, l'ancienne en lecture seule | Chaque version a son `situationId` (`GET /situations/{id}`) ; un relèvement ou un recalcul ouvre la nouvelle version |
| UE exigées en `MultiSelect` | Cases à cocher, UE prioritaires (A7) d'abord | Six UE au plus par niveau : toutes visibles d'un coup |
| — | Décision en lot : cases du tableau de bord et motif commun, seulement pour le jury en séance | `POST /deliberations/{id}/decisions` (décision 0019 de l'API) ; jamais un dossier à délibérer ou déjà décidé |

## Écarts avec les maquettes du jury et de la clôture

| Maquette | Client | Raison |
| --- | --- | --- |
| Page « Composition des jurys » (Administration), liste de toutes les délibérations | Lien « Constituer », « Modifier » ou « Voir » dans le bandeau du tableau de bord | Décision de l'équipe ci-dessus |
| Ligne « désignée le … · enseignante » | Adresse e-mail et date de désignation | L'API ne donne pas la fonction de la personne |
| « Séance prévue le … » | Statut et dates connues (pré-délibération, séance ouverte) | L'API n'a pas de date de séance prévue |
| Clôture : « PV généré (version 1) » | « Propositions sans décision : elles valent décision » | Le PV relève de M8 ; la règle vient de la décision 0019 de l'API |
| Publication : « Fin du délai de réclamation : 20/07 (7 jours) », « PV signé le … » | Phrase sur le délai fixé par les paramètres | Délai et signature du PV absents de `GET /deliberations/{id}` |
| Clôturée : « Demander une réouverture » | Dans la fiche de la réclamation, lien « Voir les réclamations » dans le bandeau | Toute réouverture part d'une réclamation reçue (décision 0023 de l'API) |

## Écarts avec les maquettes des réclamations et de la réouverture

| Maquette | Client | Raison |
| --- | --- | --- |
| « Délai ouvert jusqu'au 20/07 à 23:59 · 3 jours restants » | Date de publication et phrase sur le délai | `delaiReclamationJours` n'est pas dans `GET /deliberations/{id}` ; l'API classe elle-même une réclamation hors délai |
| Quatre indicateurs | Les mêmes ; « Rejetées » compte aussi les hors délai (signalés en sous-titre) | `HORS_DELAI` est un cinquième statut |
| Demande de réouverture : « Dossiers concernés » (plusieurs) | La réclamation seule, qui porte un étudiant | `POST /reclamations/{id}/demande-reouverture` ne prend qu'un motif |
| Dialogues de demande et d'autorisation sur le tableau de bord | Formulaires dans la fiche de la réclamation ; bandeau « Réouverture demandée » pour le président sur l'écran des réclamations | Le président voit la demande à côté de la réclamation |
| « Refuser la demande » (président) | Absent | L'API n'a pas de refus ; le gestionnaire clôt la réclamation rejetée |
| Délibération rouverte : « seul le dossier SJI24-0157 peut être modifié » | Bandeau général « rouverte sur réclamation » | `DeliberationVue` ne porte ni la réclamation ni les dossiers concernés |
| « PV version 2 », « Télécharger le PV » | Masqués | Front M8 |

## Écarts avec les maquettes du rattrapage (lot B, 22/12/2026)

Écran « Résultats de rattrapage », sur la décision 0032 de l'API (notes attendues déduites du calcul, notes signalées à confirmer ou exclure, saisie au tableau, gestionnaire qui saisit et jury qui lit).

| Maquette | Client | Raison |
| --- | --- | --- |
| « liste des convoqués établie par l'école : 38 étudiants » | Nombre d'étudiants et de notes attendues, déduits du calcul | La liste des convoqués est hors plateforme (CU07) |
| Statuts « Saisie », « À saisir », « Note hors 0 à 20 », « Absent », « EC déjà validé » | Les mêmes, plus « Confirmée » (note signalée gardée) et « Non enregistrée » (saisie en cours) | L'API garde la confirmation (décision 0032) ; la maquette n'a pas d'état pour une saisie en attente |
| Onglet « Signalées » : Confirmer et Exclure sur chaque ligne | Les mêmes dans la colonne Statut ; une note confirmée garde « Exclure » | L'API permet d'exclure une note confirmée avant la séance |
| « Relancer la pré-délibération » toujours affiché | Seulement avec `PREDELIB_LANCER`, des notes saisies après le calcul et aucune saisie en cours | La relance recalcule tout ; une saisie non enregistrée serait ignorée |
| Lecture seule « en séance depuis… » | Idem ; après la clôture, « La séance de délibération a eu lieu » ; « Lecture seule » pour le jury avant la séance | Même refus de l'API (`RATTRAPAGE_CLOS`) |
| Pré-délibération non lancée : absent de la maquette | Invitation à la lancer depuis le suivi | Les notes attendues se déduisent de la session normale |

## Conséquences

- Si l'API expose le délai de réclamation figé (et la réclamation qui a rouvert la délibération), le bandeau de la maquette (« jusqu'au …, N jours restants ») pourra être repris.
- Si l'API expose plus tard les seuils figés, le bandeau de la maquette pourra être repris.
- Fait (22/12/2026) : la route « comptes désignables » de l'API (`JURY_CONSTITUER`, décision 0030) lève l'exigence de `UTILISATEUR_GERER` pour composer un jury.

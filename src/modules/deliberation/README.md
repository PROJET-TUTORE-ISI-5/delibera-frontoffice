# M7 – Délibération et jury – client web

Spécifications : [SPEC.md](SPEC.md). Choix et écarts avec Figma : [fiche 0011](../../../docs/decisions/0011-deliberations-ecarts-maquette.md).

## Écrans

| Écran | Adresse | Accès (confort ; l'API décide, A8) | État |
| --- | --- | --- | --- |
| Liste des délibérations | `/deliberations` | `DOSSIER_CONSULTER`, `PREDELIB_LANCER`, `JURY_CONSTITUER` ou membre d'un jury | lot 1, fait |
| Nouvelle délibération | `/deliberations/nouvelle` | `PREDELIB_LANCER` | lot 1, fait |
| Tableau de bord | `/deliberations/[id]` | idem liste ; lancer : `PREDELIB_LANCER` ; ouvrir la séance : `PREDELIB_LANCER` ou président (`DELIB_VALIDER`) | lot 1, fait |
| Dossier de l'étudiant | `/deliberations/[id]/dossiers/[situationId]` | `DOSSIER_CONSULTER` ; statuer, relever, décider en lot : membre du jury de cette délibération, séance ouverte ou rouverte ; recalculer : jury ou `PREDELIB_LANCER`, réouverture | lot 2, fait |
| Composition du jury | `/deliberations/[id]/jury` | `JURY_CONSTITUER` | lot 3, fait ; comptes désignables (décision 0030 de l'API) |
| Validation, clôture, publication | dialogues du tableau de bord | valider : président (`DELIB_VALIDER`) ; publier : `PV_GENERER` | lot 3, fait |
| Sélecteur de délibération | menu latéral, groupe « Délibération » | qui voit la liste ; liens selon les droits et le statut | après M8, fait |
| Délibérations précédentes | `/deliberations/precedentes` | `DOSSIER_CONSULTER` ou membre d'un jury ; chiffres avec `STATS_CONSULTER` ou jury | après M8, fait |
| Composition des jurys | `/jurys` | `JURY_CONSTITUER` | après M8, fait |
| Résultats de rattrapage | `/deliberations/[id]/rattrapage` | lire : `RATTRAPAGE_SAISIR`, `DOSSIER_CONSULTER` ou membre d'un jury ; saisir, confirmer, exclure : `RATTRAPAGE_SAISIR`, avant la séance ; relancer : `PREDELIB_LANCER` | écarts maquette lot B, fait (décision 0032 de l'API) |
| Réclamations et réouverture | `/deliberations/[id]/reclamations` | enregistrer, demander la réouverture, clore : `RECLAMATION_TRAITER` ; autoriser la réouverture : président (`REOUVERTURE_AUTORISER`) | lot 4, fait |

## Appels (lot 1)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/deliberations` | `serveur.ts` | — |
| GET | `/deliberations/{id}` | `serveur.ts` | 403, 404 : page introuvable |
| GET | `/deliberations/{id}/situations` | `serveur.ts` (première lecture), `hooks/use-situations.ts` (TanStack Query, retour sur l'onglet) | — |
| POST | `/deliberations` | `actions.ts` | 409 `DELIBERATION_EXISTANTE`, 422 `ANNEE_NON_OUVERTE` |
| POST | `/deliberations/{id}/pre-deliberation` | `actions.ts` | 422 `AUCUN_PARAMETRE_ACTIF`, `TRANSITION_INTERDITE`, `DELIBERATION_NON_MODIFIABLE` |
| POST | `/deliberations/{id}/seance` | `actions.ts` | 422 `JURY_INVALIDE`, `TRANSITION_INTERDITE` |

## Appels (lot 2)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/situations/{id}` | `serveur.ts` | 403, 404 : page introuvable |
| POST | `/propositions/{id}/decision` | `actions-dossier.ts` | 409 `MODIFICATION_CONCURRENTE` (rechargement, motif conservé) ; 422 `MOTIF_OBLIGATOIRE`, `UE_EXIGEES_INCOHERENTES`, `DECISION_INVALIDE`, `TRANSITION_INTERDITE`, `DELIBERATION_NON_MODIFIABLE` |
| POST | `/deliberations/{id}/decisions` | `actions-dossier.ts` | 422 `DECISION_INVALIDE` (liste refusée), `MOTIF_OBLIGATOIRE` ; 409 |
| POST | `/resultats-ec/{id}/relevement` | `actions-dossier.ts` | 422 `RELEVEMENT_INVALIDE`, `MOTIF_OBLIGATOIRE` ; 409 ; succès : ouverture de la nouvelle version |
| POST | `/situations/{id}/recalcul` | `actions-dossier.ts` | 422 `TRANSITION_INTERDITE` ; 409 ; succès : ouverture de la nouvelle version |

## Appels (lot 3)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/deliberations/{id}/comptes-designables` (comptes actifs) | `serveur.ts` | 403 (niveau hors périmètre) : message, pas de formulaire |
| PUT | `/deliberations/{id}/jury` | `actions-cloture.ts` | 422 `JURY_INVALIDE` (détail de l'API), `DELIBERATION_NON_MODIFIABLE` |
| GET | `/deliberations/{id}/synthese` | `actions-cloture.ts` (à l'ouverture du dialogue) | — |
| POST | `/deliberations/{id}/validation` | `actions-cloture.ts` | 422 `DOSSIERS_EN_ATTENTE` (synthèse relue), `TRANSITION_INTERDITE` |
| POST | `/deliberations/{id}/publication` | `actions-cloture.ts` | 422 `TRANSITION_INTERDITE` |

## Appels (lot 4)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/deliberations/{id}/reclamations` | `serveur.ts` | 403 : message à la place de la liste |
| GET | `/situations/{id}` | `actions-reclamations.ts` (EC contestables de l'étudiant choisi) | — |
| POST | `/deliberations/{id}/reclamations` | `actions-reclamations.ts` | 422 `RECLAMATION_INVALIDE` (détail de l'API) ; statut `HORS_DELAI` : avertissement |
| POST | `/reclamations/{id}/demande-reouverture` | `actions-reclamations.ts` | 422 `MOTIF_OBLIGATOIRE`, `RECLAMATION_INVALIDE`, `TRANSITION_INTERDITE` |
| POST | `/deliberations/{id}/reouverture` | `actions-reclamations.ts` | idem |
| POST | `/reclamations/{id}/cloture` | `actions-reclamations.ts` | 422 `MOTIF_OBLIGATOIRE` (issue), `RECLAMATION_INVALIDE` |

## Appels (rattrapage, décision 0032 de l'API)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/deliberations/{id}/rattrapage` | `serveur.ts` | 403 : message à la place du tableau |
| POST | `/deliberations/{id}/rattrapage/notes` (toutes ou aucune) | `actions-rattrapage.ts` | 422 `NOTE_INVALIDE`, `RATTRAPAGE_CLOS`, `RATTRAPAGE_NON_PREVU`, `SESSION_ABSENTE`, `ANNEE_NON_OUVERTE` (détail de l'API) ; coupure réseau : envoi repris (`useEnvoiRepris`) |
| POST | `/deliberations/{id}/rattrapage/notes/{noteId}/confirmation`, `.../exclusion` | `actions-rattrapage.ts` | 422 `NOTE_NON_SIGNALEE`, `RATTRAPAGE_CLOS` |
| POST | `/deliberations/{id}/pre-deliberation` | `actions.ts` (« Relancer la pré-délibération ») | comme le tableau de bord |

`rattrapage.ts` lit les saisies (« 11,5 », « 11.50 », « ABS »), compte comme la maquette (les absences et les signalées à part des saisies), filtre par onglet et prépare les notes changées. « Importer le fichier RAT » ouvre `/import?type=NOTES_RATTRAPAGE`.

## Contrôles avant la clôture (décision 0046 de l'API)

| Méthode | Route | Où | Remarque |
|---|---|---|---|
| GET | `/deliberations/{id}/controles` | `serveur.ts` (`lireControles`), page du tableau de bord | `null` sur 403 |

`CarteControles` affiche « Prêt à ouvrir la séance / à clôturer / à publier ? ».
- Un contrôle bloquant non satisfait est en rouge, un avertissement en orange.
- Les refus `NOTES_SIGNALEES`, `JURY_INACTIF` et `PV_NON_SIGNE` ont leur message traduit.
- En session fictive, `fictif-controles.ts` reproduit les contrôles. Il refuse aussi l'ouverture et la publication comme l'API.

## Simulation et comparaison N-1 (décision 0047 de l'API)

| Méthode | Route | Où | Remarque |
|---|---|---|---|
| GET | `/deliberations/{id}/simulation` | `actions-simulation.ts` (`chargerSimulation`) | Règles figées et propositions actuelles |
| POST | `/deliberations/{id}/simulation` | `actions-simulation.ts` (`simulerSeuils`) | Seuils modifiés seulement ; rien n'est enregistré |

- **Simulation :** `SimulationSeuils` est un bouton du tableau de bord. Il apparaît pendant la séance, pour DOSSIER_CONSULTER ou le jury.
- **Comparaison N-1 :** `ComparaisonAnneePrecedente` s'affiche dans le dialogue de validation. Il lit le champ `anneePrecedente` de la synthèse et montre la part de chaque résultat, avec l'écart en points.
- **Session fictive :** `fictif-simulation.ts` déduit les propositions simulées des crédits annuels.

## Repères (lot C, décision 0033 de l'API)

`GET /deliberations/{id}` donne les conditions des règles figées, `delaiReclamationJours`, `finDelaiReclamation` et `reouverture`. `reperes.ts` en tire :
- les seuils (« seuil 45 crédits, seuil limite 42 », par filière s'ils diffèrent), dans la description du suivi et dans le bandeau des cas critiques ;
- l'état du délai, compté dans le fuseau de l'école, dans le bandeau de publication et sur l'écran des réclamations ;
- le dernier PV signé, lu par `GET /deliberations/{id}/proces-verbaux` (M8) après la clôture, et masqué sur un 403.

Le bandeau d'une délibération rouverte nomme la réclamation d'origine, sans limiter la correction à son dossier.

## Navigation (après M8, fiche 0013)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/deliberations` | menu latéral (`coquille-espace.tsx`), `/jurys` | menu : erreur = sélecteur vide, la page reste utilisable |
| GET | `/deliberations?statut=CLOTUREE` | `/deliberations/precedentes` | — |
| GET | `/statistiques` | `/deliberations/precedentes` | 403 : délibérés et admis « — » |

`navigation.ts` lit la délibération dans l'adresse, garde la page au changement (rattrapage, procès-verbaux, réclamations, jury) et choisit les liens ; `precedentes.ts` et `jurys.ts` préparent les deux listes.

## Session fictive

`fictif.ts` (serveur) joue l'API en mémoire : Ing 1 2026-2027 pré-délibérée (48 dossiers inventés, jury dont l'utilisateur fictif est président), Ing 2 en préparation, Ing 1 2025-2026 clôturée ; le détail porte les repères de la décision 0033 (seuil 45, seuil limite 42, délai de 7 jours, réclamation de réouverture). `fictif-dossier.ts` y ajoute les dossiers : six UE de 10 crédits (EC de 4, 3 et 3), options de relèvement et UE prioritaires, décisions, décision en lot, relèvement et recalcul en nouvelle version. Ouvrir la séance d'Ing 1 avant de statuer. `fictif-cloture.ts` joue le jury (comptes de `securite/utilisateurs/fictif.ts`), la synthèse, la validation et la publication. `fictif-reclamations.ts` joue les réclamations (délai fictif de 7 jours) et la réouverture : Ing 1 2025-2026 est publiée depuis deux jours, avec une réclamation reçue et une rejetée ; l'utilisateur fictif préside aussi son jury. `fictif-rattrapage.ts` joue les résultats de rattrapage : notes attendues déduites des crédits fictifs, une sur deux saisie, quelques absences, cinq notes après la pré-délibération et deux notes signalées par délibération calculée. Le hook de situations n'interroge pas le relais en session fictive : la lecture du serveur, renouvelée par `router.refresh()`, fait foi.

## Tests

| Fichier | Vérifie |
| --- | --- |
| `actions.test.ts` | routes et corps envoyés ; messages (délibération existante, aucun paramètre actif, séance déjà ouverte, jury non constitué) |
| `fictif.test.ts` | cycle création → pré-délibération → séance ; unicité ; année non ouverte ; relance en nouvelle version ; T03 (42 crédits à délibérer) |
| `dossiers.test.ts` | cas critique gardé après décision ; non statués ; alertes |
| `hooks/use-envoi-repris.test.tsx` | délais 5-10-20-30 s ; renvoi de la même saisie après le compte à rebours ou au retour du réseau ; abandon ; réponse sans coupure transmise telle quelle |
| `composants/tableau-de-bord.test.tsx` | filtre par indicateur ; onglets cas critiques et non statués, alertes ; ouverture de séance confirmée ; aucune action en séance ou sans permission ; invitation à lancer |
| `actions-dossier.test.ts` | routes et corps ; motif et UE exigés avant l'appel ; conflit 409 ; note au-delà de 20 refusée |
| `fictif-dossier.test.ts` | T03 (options), T07 (dette, aucune option), T04 (relèvement → nouvelle version ADMIS, l'ancienne consultable), séance fermée, verrou périmé, décision en lot |
| `composants/dossier-etudiant.test.tsx` | options affichées ; rien à modifier hors jury ou après clôture ; UE et motif exigés ; envoi avec le verrou ; conflit : rechargement, motif conservé ; coupure : saisie gardée et verrouillée, renvoi identique, conflit après coupure signalé |
| `actions-cloture.test.ts` | jury (corps, président et membre exigés, détail de `JURY_INVALIDE`) ; synthèse, validation, publication ; dossiers en attente |
| `fictif-cloture.test.ts` | jury : dates de désignation gardées, compte inactif, doublon ; validation refusée avec dossiers en attente ou hors séance ; clôture puis publication unique ; jury figé |
| `composants/composition-jury.test.tsx` | contrôles ; membre ou président au compte inactif (`compteActif`) à remplacer ; ajout et enregistrement ; lecture seule après clôture |
| `composants/cloture-deliberation.test.tsx` | dossiers en attente listés avec lien ; synthèse puis validation ; rien sans être président ; publication et bandeau ; fin du délai et PV signé, délai clos ; réclamation de réouverture |
| `actions-reclamations.test.ts` | routes et corps ; étudiant, objet, motif et issue exigés avant l'appel ; `MOTIF_OBLIGATOIRE` sur le champ ; détail de l'API |
| `fictif-reclamations.test.ts` | enregistrement sur la décision ou un EC ; avant publication refusé ; hors délai ; demande → autorisation → nouvelle clôture → acceptation ; rejet ; autre délibération |
| `composants/ecran-reclamations.test.tsx` | compteurs et filtre ; demande avec motif obligatoire ; « Acceptée » fermée sans correction ; autorisation par le président |
| `reperes.test.ts` | seuil commun ou par filière ; aucun seuil sans condition ; jours restants, dernier jour, délai clos ; date du jour dans le fuseau de l'école ; dernier PV signé |
| `fictif-reperes.test.ts` | seuils, délai et fin du délai de la délibération fictive ; liste sans repères ; réclamation de réouverture |
| `rattrapage.test.ts` | lecture des saisies (virgule, ABS, hors 0 à 20) ; notes changées seulement ; compteurs et onglets ; recherche sans accents ; badges |
| `fictif-rattrapage.test.ts` | rien avant la pré-délibération ; états des lignes ; toutes ou aucune ; confirmation puis exclusion, note non signalée refusée ; relance et séance |
| `composants/ecran-rattrapage.test.tsx` | compteurs, bandeaux, onglets ; note hors 0 à 20 bloquante, envoi des notes changées ; annulation ; confirmation ; erreur de l'API ; lecture seule en séance ; relance ; invitation à lancer |
| `navigation.test.ts` | délibération lue dans l'adresse ; page gardée au changement ; jurys de l'utilisateur, groupes par année ; liens selon statut et droits |
| `precedentes.test.ts` | clôturées seulement ; président et chiffres ; filtres ; groupes par année |
| `jurys.test.ts` | état du jury selon composition et statut ; action et onglet |
| `composants/ecran-deliberations-precedentes.test.tsx` | groupes, chiffres, publication, lien « Consulter » ; année repliée ; recherche ; liste vide |
| `composants/ecran-jurys.test.tsx` | état et action par délibération ; onglets, recherche |
| `../../components/espace/selecteur-deliberation.test.tsx` | délibération de la page et ses liens ; changement en gardant la page ; hors délibération ; liste vide |

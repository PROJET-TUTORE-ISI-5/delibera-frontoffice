# M7 – Délibération et jury – client web

Spécifications : [SPEC.md](SPEC.md). Choix et écarts avec Figma : [fiche 0011](../../../docs/decisions/0011-deliberations-ecarts-maquette.md).

## Écrans

| Écran | Adresse | Accès (confort ; l'API décide, A8) | État |
| --- | --- | --- | --- |
| Liste des délibérations | `/deliberations` | `DOSSIER_CONSULTER`, `PREDELIB_LANCER`, `JURY_CONSTITUER` ou membre d'un jury | lot 1, fait |
| Nouvelle délibération | `/deliberations/nouvelle` | `PREDELIB_LANCER` | lot 1, fait |
| Tableau de bord | `/deliberations/[id]` | idem liste ; lancer : `PREDELIB_LANCER` ; ouvrir la séance : `PREDELIB_LANCER` ou président (`DELIB_VALIDER`) | lot 1, fait |
| Dossier de l'étudiant | `/deliberations/[id]/dossiers/[situationId]` | `DOSSIER_CONSULTER` ; statuer, relever, décider en lot : membre du jury de cette délibération, séance ouverte ou rouverte ; recalculer : jury ou `PREDELIB_LANCER`, réouverture | lot 2, fait |
| Jury, synthèse, validation, publication | `/deliberations/[id]/…` | `JURY_CONSTITUER`, `DELIB_VALIDER`, `PV_GENERER` | lot 3 |
| Réclamations | `/deliberations/[id]/reclamations` | `RECLAMATION_TRAITER`, `REOUVERTURE_AUTORISER` | lot 4 |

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

## Session fictive

`fictif.ts` (serveur) joue l'API en mémoire : Ing 1 2026-2027 pré-délibérée (48 dossiers inventés, jury dont l'utilisateur fictif est président), Ing 2 en préparation, Ing 1 2025-2026 clôturée. `fictif-dossier.ts` y ajoute les dossiers : six UE de 10 crédits (EC de 4, 3 et 3), options de relèvement et UE prioritaires, décisions, décision en lot, relèvement et recalcul en nouvelle version. Ouvrir la séance d'Ing 1 avant de statuer. Le hook de situations n'interroge pas le relais en session fictive : la lecture du serveur, renouvelée par `router.refresh()`, fait foi.

## Tests

| Fichier | Vérifie |
| --- | --- |
| `actions.test.ts` | routes et corps envoyés ; messages (délibération existante, aucun paramètre actif, séance déjà ouverte, jury non constitué) |
| `fictif.test.ts` | cycle création → pré-délibération → séance ; unicité ; année non ouverte ; relance en nouvelle version ; T03 (42 crédits à délibérer) |
| `composants/tableau-de-bord.test.tsx` | filtre par indicateur ; ouverture de séance confirmée ; aucune action en séance ou sans permission ; invitation à lancer |
| `actions-dossier.test.ts` | routes et corps ; motif et UE exigés avant l'appel ; conflit 409 ; note au-delà de 20 refusée |
| `fictif-dossier.test.ts` | T03 (options), T07 (dette, aucune option), T04 (relèvement → nouvelle version ADMIS, l'ancienne consultable), séance fermée, verrou périmé, décision en lot |
| `composants/dossier-etudiant.test.tsx` | options affichées ; rien à modifier hors jury ou après clôture ; UE et motif exigés ; envoi avec le verrou ; conflit : rechargement, motif conservé |

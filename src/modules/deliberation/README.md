# M7 – Délibération et jury – client web

Spécifications : [SPEC.md](SPEC.md). Choix et écarts avec Figma : [fiche 0011](../../../docs/decisions/0011-deliberations-ecarts-maquette.md).

## Écrans

| Écran | Adresse | Accès (confort ; l'API décide, A8) | État |
| --- | --- | --- | --- |
| Liste des délibérations | `/deliberations` | `DOSSIER_CONSULTER`, `PREDELIB_LANCER`, `JURY_CONSTITUER` ou membre d'un jury | lot 1, fait |
| Nouvelle délibération | `/deliberations/nouvelle` | `PREDELIB_LANCER` | lot 1, fait |
| Tableau de bord | `/deliberations/[id]` | idem liste ; lancer : `PREDELIB_LANCER` ; ouvrir la séance : `PREDELIB_LANCER` ou président (`DELIB_VALIDER`) | lot 1, fait |
| Dossier de l'étudiant | `/deliberations/[id]/dossiers/[situationId]` | `DOSSIER_CONSULTER` ; statuer : `DOSSIER_STATUER` du jury | lot 2 |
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

## Session fictive

`fictif.ts` (serveur) joue l'API en mémoire : Ing 1 2026-2027 pré-délibérée (48 dossiers inventés, jury dont l'utilisateur fictif est président), Ing 2 en préparation, Ing 1 2025-2026 clôturée. Le hook de situations n'interroge pas le relais en session fictive : la lecture du serveur, renouvelée par `router.refresh()`, fait foi.

## Tests

| Fichier | Vérifie |
| --- | --- |
| `actions.test.ts` | routes et corps envoyés ; messages (délibération existante, aucun paramètre actif, séance déjà ouverte, jury non constitué) |
| `fictif.test.ts` | cycle création → pré-délibération → séance ; unicité ; année non ouverte ; relance en nouvelle version ; T03 (42 crédits à délibérer) |
| `composants/tableau-de-bord.test.tsx` | filtre par indicateur ; ouverture de séance confirmée ; aucune action en séance ou sans permission ; invitation à lancer |

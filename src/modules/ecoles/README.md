# M2 – Écoles clientes – client web

Spécifications : [SPEC.md](SPEC.md).

## Écrans

| Écran | Route | Cas d'utilisation | État | Branche |
| --- | --- | --- | --- | --- |
| Écoles clientes : liste filtrable, création en deux étapes, suspension avec motif, réactivation | `/plateforme/ecoles` | CU15 | fait, branché sur l'API (lot 1) | `feature/ecoles-console` |
| Champ Logo de la création | `/plateforme/ecoles` | CU15 | affiché désactivé, en attente de M8 | — |
| Fiche d'une école, tableau de bord de la console | `/plateforme/ecoles/[id]`, `/plateforme` | CU15 | lot 2, routes livrées par l'API | — |
| Onglet « École » des paramètres | `/parametres/ecole` | Paramétrer son école | lot 3, routes livrées par l'API | — |

## Appels à l'API

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/ecoles?size=500&sort=code` | `serveur.ts` (`lireEcoles`) | 401 (session), 403 et autres : `error.tsx` de l'espace |
| POST | `/ecoles` | `actions.ts` (`creerEcole`) | `CODE_ECOLE_DEJA_UTILISE` sous le code, `SIGLE_INVALIDE` sous le sigle, `FUSEAU_HORAIRE_INVALIDE` sous le fuseau (retour à l'étape 1) ; `EMAIL_DEJA_UTILISE` sous l'e-mail |
| POST | `/ecoles/{id}/suspension` | `actions.ts` (`suspendreEcole`) | `MOTIF_OBLIGATOIRE` sous le motif, `RESSOURCE_INTROUVABLE` |
| POST | `/ecoles/{id}/reactivation` | `actions.ts` (`reactiverEcole`) | `RESSOURCE_INTROUVABLE` |

L'API ne filtre pas la liste : le filtre par statut et la recherche (code, sigle, nom, sans casse ni accents) se font à l'écran (`libelles.ts`). En session fictive, `fictif.ts` tient en mémoire trois écoles inventées, dont une suspendue, et imite les refus de l'API.

## Composants

- `composants/ecran-ecoles` : en-tête, filtre `ToggleGroup` (toutes, actives, suspendues) et recherche, `DataGrid` avec la colonne « Comptes » (`comptes.total`, détail par état en infobulle, « — » si l'API ne le fournit pas encore), menu d'actions par ligne, confirmation de réactivation (`AlertDialog`).
- `composants/dialogue-nouvelle-ecole` : `Stepper` en deux étapes (école, puis administrateur), fuseau `Combobox` (`Africa/Douala` par défaut), double authentification `Switch`, logo `FileField` désactivé.
- `composants/dialogue-suspension` : motif obligatoire (`Textarea`), bouton `destructive`.

Design system installé pour cet écran : `ToggleGroup` (et `Toggle`), `FileField`. Aucune nouvelle dépendance npm.

## Tests

`schemas.test.ts`, `libelles.test.ts`, `actions.test.ts` (corps envoyés et codes d'erreur de l'API), `composants/dialogue-nouvelle-ecole.test.tsx` (étape 2 seulement après une étape 1 valide, retour à l'étape 1 sur un code pris, logo désactivé), `composants/ecran-ecoles.test.tsx` (colonne « Comptes », filtre, motif obligatoire, réactivation seule pour une école suspendue).

# M3 – Référentiel et maquettes – client web

Spécifications : [SPEC.md](SPEC.md). Plan d'intégration : [docs/integration-m3-referentiel.md](../../../docs/integration-m3-referentiel.md).

## Écrans

| Écran | Route | Cas d'utilisation | État | Branche |
| --- | --- | --- | --- | --- |
| Référentiel, onglet « Structure » : cycles, niveaux, chaîne des niveaux suivants | `/referentiel?cycle=<id>` | CU01 | fait, branché sur l'API (lot A) | `feature/referentiel-structure` |
| Onglets Années, Classes, Catalogue UE et EC, Maquettes | `/referentiel` | CU01 | affichés désactivés, en attente des routes de l'API (lot B) | — |

## Appels à l'API

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/cycles?size=500&sort=code` | `serveur.ts` (`lireCycles`) | 401 (session), 403 et autres : `error.tsx` de l'espace |
| GET | `/niveaux?size=500&sort=numero` | `serveur.ts` (`lireNiveaux`) | idem |
| POST, PUT | `/cycles`, `/cycles/{id}` | `actions.ts` (`enregistrerCycle`) | `CODE_CYCLE_DEJA_UTILISE` sous le code, `RESSOURCE_INTROUVABLE`, violations par champ |
| POST, PUT | `/niveaux`, `/niveaux/{id}` | `actions.ts` (`enregistrerNiveau`) | `CODE_NIVEAU_DEJA_UTILISE` sous le code ; `NIVEAU_DEJA_PRECEDE`, `CHAINE_NIVEAUX_EN_BOUCLE` sous le niveau suivant ; `RESSOURCE_INTROUVABLE` ; violations par champ |

En session fictive, `fictif.ts` tient en mémoire trois cycles inventés (Ingénieur, Licence dont le L3 mène au Master, Master) et imite les refus de l'API.

## Composants

- `composants/ecran-referentiel` : en-tête, onglets, ouverture des formulaires, cycle ouvert dans `?cycle=`.
- `composants/onglet-structure` : liste des cycles, niveaux du cycle (`DataGrid`), parcours tirés de la chaîne des niveaux suivants.
- `composants/dialogue-cycle`, `composants/dialogue-niveau` : formulaires react-hook-form + zod.

Design system installé pour cet écran : `Tabs`, `Combobox` (et `Command`), `Switch`. Déjà présents : `DataGrid`, `Dialog`, `Form`, `Select`, `Badge`, `Card`, `EmptyState`, `PageHeader`, `Breadcrumb`, `Toast`.

## Tests

| Fichier | Couvre |
| --- | --- |
| `schemas.test.ts` | champs obligatoires, longueurs de l'API (20, 150), numéro entier, corps de requête |
| `libelles.test.ts` | niveaux d'un cycle, parcours (niveau d'un autre cycle, pas de boucle infinie), options du niveau suivant, libellé du suivant |
| `actions.test.ts` | Server Functions face à l'API simulée : POST/PUT, jeton, revalidation, codes d'erreur sur les champs, 400, 404 |
| `composants/dialogue-niveau.test.tsx` | niveaux des autres cycles proposés, « diplômant » non coché d'office, formulaire invalide, refus de l'API sous le niveau suivant |

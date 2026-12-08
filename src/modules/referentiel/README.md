# M3 – Référentiel et maquettes – client web

Spécifications : [SPEC.md](SPEC.md) (contrat réel de l'API au § 4). Plan d'intégration : [docs/integration-m3-referentiel.md](../../../docs/integration-m3-referentiel.md).

## Écrans

Un seul écran à onglets, `/referentiel`, réservé à `REFERENTIEL_GERER` (CU01). L'onglet, le cycle, l'année et le niveau sont dans l'adresse ; seul le changement d'année recharge des données.

| Onglet | Adresse | Contenu | État | Branche |
| --- | --- | --- | --- | --- |
| Structure | `/referentiel?cycle=<id>` | cycles, niveaux, chaîne des niveaux suivants (lot A) ; filières du cycle, niveaux couverts, spécialités (lot B) | branché sur l'API | `feature/referentiel-structure`, `feature/referentiel-academique` |
| Années | `?onglet=annees&annee=<id>` | années, statut et transitions (ouvrir, clôturer, archiver), semestres, sessions d'évaluation | branché sur l'API | `feature/referentiel-academique` |
| Classes | `?onglet=classes&annee=<id>&niveau=<id>` | classes de l'année, par niveau | branché sur l'API | idem |
| Catalogue UE et EC | `?onglet=catalogue` | UE et EC de l'école | branché sur l'API | idem |
| Maquettes | `?onglet=maquettes&annee=<id>&niveau=<id>` | UE programmées d'un niveau, semestre par semestre : filières, spécialités, enseignements, types d'évaluation | branché sur l'API | idem |

Sans `?annee=`, l'écran ouvre l'année `OUVERTE`, sinon la plus récente. Une année `CLOTUREE` ou `ARCHIVEE` n'offre plus aucune action d'écriture (semestres, sessions, classes, maquettes).

## Appels à l'API

Lectures (`serveur.ts`, Server Components) : toutes en parallèle à l'affichage de la page, puis les quatre lectures de l'année affichée.

| Route de l'API | Fonction | Remarque |
| --- | --- | --- |
| `GET /cycles?size=500&sort=code` | `lireCycles` | lot A |
| `GET /niveaux?size=500&sort=numero` | `lireNiveaux` | lot A |
| `GET /annees-academiques?size=500&sort=dateDebut,desc` | `lireAnnees` | |
| `GET /annees-academiques/{id}/semestres` | `lireSemestres` | liste |
| `GET /annees-academiques/{id}/sessions-evaluation` | `lireSessions` | liste |
| `GET /filieres?size=500&sort=code`, `GET /specialites?size=500&sort=code` | `lireFilieres`, `lireSpecialites` | |
| `GET /classes?size=500&anneeId=` | `lireClasses` | triées à l'écran (§ 4 du SPEC) |
| `GET /ues?size=500`, `GET /ecs?size=500` | `lireCatalogue` | triées à l'écran : l'API n'accepte pas `sort=code` sur ces entités (500) |
| `GET /maquettes?anneeId=` | `lireMaquettes` | liste complète, enseignements compris |

Écritures (`actions.ts`, Server Functions) : validation zod, appel, `revalidatePath("/referentiel")`.

| Verbe et route | Fonction | Erreurs affichées sous un champ | En message général (avec le `detail` de l'API) |
| --- | --- | --- | --- |
| `POST`, `PUT /cycles` | `enregistrerCycle` | `CODE_CYCLE_DEJA_UTILISE` (code) | |
| `POST`, `PUT /niveaux` | `enregistrerNiveau` | `CODE_NIVEAU_DEJA_UTILISE` (code) ; `NIVEAU_DEJA_PRECEDE`, `CHAINE_NIVEAUX_EN_BOUCLE` (niveau suivant) | |
| `POST /annees-academiques` | `creerAnnee` | `CODE_ANNEE_DEJA_UTILISE` (code), `DATES_INVALIDES` (fin) | |
| `POST /annees-academiques/{id}/ouverture`, `/cloture`, `/archivage` | `changerStatutAnnee` | | `TRANSITION_ANNEE_INVALIDE` |
| `POST /annees-academiques/{id}/semestres` | `ajouterSemestre` | `RANG_SEMESTRE_DEJA_UTILISE`, `RANG_INVALIDE` (rang) | `ANNEE_NON_MODIFIABLE` |
| `POST /annees-academiques/{id}/sessions-evaluation` | `ajouterSession` | `SESSION_DEJA_DEFINIE` (type), `DATES_INVALIDES` | `ANNEE_NON_MODIFIABLE` |
| `POST /filieres` ; `PUT /filieres/{id}` puis `PUT /filieres/{id}/niveaux` | `enregistrerFiliere` | `CODE_FILIERE_DEJA_UTILISE` (code) ; `NIVEAUX_OBLIGATOIRES`, `NIVEAU_HORS_CYCLE`, `NIVEAU_UTILISE` (niveaux couverts) | |
| `POST`, `PUT /specialites` | `enregistrerSpecialite` | `CODE_SPECIALITE_DEJA_UTILISE` (code) | |
| `POST`, `PUT /classes` | `enregistrerClasse` | `LIBELLE_CLASSE_DEJA_UTILISE` (libellé), `FILIERE_NE_COUVRE_PAS_NIVEAU` (filière), `SPECIALITE_HORS_FILIERE` (spécialité) | `ANNEE_NON_MODIFIABLE` |
| `POST`, `PUT /ues`, `/ecs` | `enregistrerElementCatalogue` | `CODE_UE_DEJA_UTILISE`, `CODE_EC_DEJA_UTILISE` (code) | |
| `POST`, `PUT /maquettes` | `enregistrerMaquette` | `MAQUETTE_DEJA_DEFINIE` (UE), `FILIERES_OBLIGATOIRES` et `FILIERE_NE_COUVRE_PAS_NIVEAU` (filières), `SPECIALITE_HORS_FILIERE` (spécialités) | `ENSEIGNEMENTS_OBLIGATOIRES`, `EC_EN_DOUBLE`, `CREDITS_INVALIDES`, `TYPES_EVALUATION_OBLIGATOIRES`, `LIBELLE_EVALUATION_EN_DOUBLE`, `POURCENTAGE_INVALIDE`, `POURCENTAGES_INVALIDES`, `ANNEE_NON_MODIFIABLE` |
| `DELETE /maquettes/{id}` | `supprimerMaquette` | | `ANNEE_NON_MODIFIABLE` |

Pour toutes : `RESSOURCE_INTROUVABLE` (404) donne « … n'existe plus » et recharge l'écran ; un 400 de Spring (sans `code`) donne « Certaines informations sont invalides. » ; 401 et 403 suivent le cas général de l'espace.

En session fictive, `fictif.ts` tient en mémoire une école inventée (cycles Ingénieur, Licence et Master ; années 2025-2026 clôturée et 2026-2027 ouverte ; filières Tronc commun, ISI, SRT ; classes, UE, EC et maquettes) et lève les mêmes `ErreurApi` que l'API, avec les mêmes codes.

## Composants

- `ecran-referentiel` : en-tête, onglets, adresse (`history.replaceState` pour l'onglet, le cycle et le niveau ; `router.replace` pour l'année, qui recharge ses données), ouverture des formulaires.
- `onglet-structure` + `filieres-du-cycle` : cycles, niveaux et parcours ; filières du cycle avec leurs niveaux couverts et leurs spécialités.
- `onglet-annees` : années, statut, transitions (`ConfirmButton` pour clôturer et archiver), semestres, sessions.
- `onglet-classes`, `onglet-catalogue`, `onglet-maquettes`, avec `filtres-annee-niveau` (année et niveau des classes et des maquettes).
- Formulaires (react-hook-form + zod, valeurs en chaînes converties par `schemas.ts`) : `dialogue-cycle`, `dialogue-niveau`, `dialogue-annee`, `dialogue-semestre`, `dialogue-session`, `dialogue-filiere`, `dialogue-specialite`, `dialogue-classe`, `dialogue-element-catalogue`, `editeur-maquette` (`Sheet` : enseignements et types d'évaluation).
- `cases-a-cocher` : groupe de `Checkbox` pour les niveaux couverts, les filières et les spécialités.

Design system : `Tabs`, `Combobox`, `Switch`, `DataGrid`, `Dialog`, `Sheet`, `Form`, `Select`, `Checkbox`, `DateField`, `ConfirmButton`, `Badge`, `Alert`, `Card`, `EmptyState`, `PageHeader`, `Breadcrumb`, `Toast`. Aucun composant ajouté ni modifié dans `src/components/ui`.

## Écarts et choix

- Le design system n'a ni `DatePicker`, ni `MultiSelect`, ni `Tree` : dates avec `DateField` (conversions de `securite/utilisateurs/dates.ts`, réutilisées), choix multiples avec `cases-a-cocher`, structure en cartes et `DataGrid`.
- Aucune règle métier recalculée : les crédits d'une UE sont ceux de l'API ; la somme des pourcentages hors rattrapage est seulement **signalée** (`totalHorsRattrapage`), l'API la refuse (`POURCENTAGES_INVALIDES`). Les listes de choix (niveaux du cycle, filières qui couvrent le niveau, spécialités des filières) ne font que filtrer ce que l'API renvoie.
- Les codes et dates d'une année, le cycle d'une filière et la filière d'une spécialité ne se modifient pas (pas de route) : les formulaires les figent.

## Tests

| Fichier | Couvre |
| --- | --- |
| `schemas.test.ts` | champs obligatoires et longueurs de l'API ; dates d'année ; rang ; niveaux couverts ; classe sans spécialité ; pourcentages décimaux (« 33,33 ») ; somme hors rattrapage ; corps de la maquette |
| `libelles.test.ts` | parcours des niveaux ; année par défaut ; année modifiable ; transitions confirmées ; filières d'un cycle et filières qui couvrent un niveau (Ing 1 sans ISI) ; tri des classes ; maquette par semestre ; paramètres de l'adresse |
| `actions.test.ts` | Server Functions face à l'API simulée : routes, verbes, corps, jeton, revalidation, codes d'erreur sous les champs ou en message, 400, 404, transitions et catalogues inconnus refusés sans appel |
| `composants/dialogue-niveau.test.tsx` | niveaux des autres cycles proposés, « diplômant » non coché d'office, refus de l'API sous le niveau suivant |
| `composants/dialogue-filiere.test.tsx` | seuls les niveaux du cycle sont proposés ; au moins un niveau ; cycle figé en modification |
| `composants/onglet-annees.test.tsx` | clôturer demande une confirmation, ouvrir non ; année clôturée sans ajout |
| `composants/editeur-maquette.test.tsx` | Ing 1 ne propose pas ISI ; pourcentages ≠ 100 signalés sans bloquer l'envoi ; refus de l'API sous les filières |
| `composants/onglet-maquettes.test.tsx` | crédits de l'API affichés tels quels ; semestres vides présentés ; année clôturée sans action |

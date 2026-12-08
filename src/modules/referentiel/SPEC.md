# M3 – Référentiel et maquettes : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU01, BF01 à BF03, contraintes §4.2.7), cahier de conception (version en ligne de fin novembre 2026 : §6.1.2), `SPEC.md` et `README.md` du module `referentiel` de `delibera-core-api` (contrat livré le 08/12/2026).
> **Maquettes Figma** : [Écrans – Référentiel académique (CU01)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=163-31094).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.
> **Plan d'intégration** (état de l'API, lots, fichiers à créer) : [`docs/integration-m3-referentiel.md`](../../../docs/integration-m3-referentiel.md).

## 1. Rôle

Permettre à l'administrateur d'école de décrire l'organisation académique **de son école** : années, semestres et sessions ; cycles, niveaux et chaîne des niveaux suivants ; filières et niveaux qu'elles couvrent ; spécialités ; classes ; catalogue des UE et des EC ; maquette de chaque année. Le référentiel alimente aussi les listes de choix des autres espaces (filtres, portées des règles, périmètres des rôles).

Le cahier d'analyse ne détaille pas CU01 : les écrans ci-dessous sont une **[Proposition]**, déduite de BF01 à BF03 et du modèle.

## 2. Écrans

| Écran | Route du client | Accès | Composants du design system |
| --- | --- | --- | --- |
| Référentiel (onglets) | `/referentiel?onglet=<onglet>` | `REFERENTIEL_GERER` | `Tabs`, `DataGrid`, `Dialog`, `Combobox`, `Form`, `ConfirmButton` |
| Années académiques | onglet « Années » (`?onglet=annees&annee=<id>`) | Idem | `DataGrid`, `Badge` (statut), `DateField` |
| Cycles, niveaux, filières, spécialités | onglet « Structure » (`?cycle=<id>`) | Idem | `DataGrid`, `Checkbox` (niveaux couverts) |
| Classes | onglet « Classes » (`?onglet=classes&annee=<id>&niveau=<id>`) | Idem | `DataGrid`, `Select` |
| UE et EC | onglet « Catalogue » (`?onglet=catalogue`) | Idem | `DataGrid` |
| Maquette de l'année | onglet « Maquettes » (`?onglet=maquettes&annee=<id>&niveau=<id>`) | Idem | `DataGrid`, `Sheet` (enseignements et types d'évaluation), `Switch`, `Checkbox` |

Le design system installé n'a ni `DatePicker`, ni `MultiSelect`, ni `Tree` : les dates se saisissent avec `DateField` (comme dans l'écran « Utilisateurs », `securite/README.md`), les niveaux couverts et les filières avec des `Checkbox`, la structure avec des cartes et des `DataGrid`.

L'année choisie (`?annee=`) vaut pour les onglets Années, Classes et Maquettes. Sans choix, l'écran ouvre l'année `OUVERTE`, sinon la plus récente.

## 3. Comportement attendu

- **Années** : création (code `2026-2027`, dates), puis transitions `EN_PREPARATION` → `OUVERTE` → `CLOTUREE` → `ARCHIVEE` par des actions explicites (`ConfirmButton` pour clôturer et archiver). Le code et les dates ne se modifient pas après la création (l'API n'a pas de `PUT`). Les imports (M5) exigent une année ouverte : le rappeler.
- **Semestres et sessions** : ajoutés à une année qui se prépare ou se déroule ; ni modifiés, ni supprimés. Une année clôturée ou archivée ne change plus : l'écran masque les actions d'écriture (semestres, sessions, classes, maquettes), l'API refuse de toute façon (`ANNEE_NON_MODIFIABLE`).
- **Structure** : une filière ne couvre que des niveaux de son cycle (exemple de SJI : Tronc commun couvre Ing 1 et Ing 2 ; ISI, SRT, GC et GELEC couvrent Ing 3 à Ing 5), au moins un. Le choix des niveaux couverts se limite aux niveaux du cycle. Le cycle d'une filière et la filière d'une spécialité ne changent pas après la création. Niveau : numéro, libellé, diplômant (indépendant du niveau suivant), niveau suivant (éventuellement dans un autre cycle, L3 → M1).
- **Classes** : libellé unique dans l'année, niveau, filière qui couvre ce niveau, spécialité éventuelle de cette filière. L'année d'une classe ne change pas.
- **Maquette** : pour chaque UE ouverte, niveau, semestre (donc année), filières (et spécialités), caractère obligatoire ; ses enseignements (EC, crédits) ; pour chaque enseignement, ses types d'évaluation (`CC`, `TP`, `SN`, `RAT`) et leurs pourcentages. Les filières proposées sont celles qui couvrent le niveau ; sans spécialité, l'UE vaut pour toutes les spécialités de ses filières. Les crédits d'une UE sont **affichés tels que l'API les calcule** (somme des enseignements), jamais recalculés par le client. Les pourcentages hors RAT doivent faire 100 : le client le signale, l'API le vérifie.
- Une maquette est propre à une année : modifier l'année courante ne touche pas les années passées.

## 4. Contrat de l'API

Routes livrées par l'API : lot A le 07/12/2026 (`feature/referentiel-cycles-niveaux`, décision 0002 de l'API), lot B le 08/12/2026 (`feature/referentiel-academique`, demande de fusion n° 17 de `delibera-core-api`). Sources : `README.md` du module `referentiel` de l'API, records `RequetesReferentiel` et `VuesReferentiel`, contrôleurs. **Le Swagger prime.**

Conventions communes :
- lecture : tout utilisateur authentifié de l'école ; écriture : `REFERENTIEL_GERER` (403 `ACCES_REFUSE` sinon) ;
- listes paginées (`Page` de Spring Data, paramètres `page`, `size` et `sort`, 20 éléments par défaut) : le client lit `content` avec `size=500`. Le tri porte sur les propriétés des entités ; une propriété inconnue fait échouer la requête (500). Le client ne trie donc par l'API que sur des propriétés sûres (`code`, `numero`, `dateDebut`) et trie à l'écran les classes, les UE et les EC (les entités nomment leurs codes `codeUE` et `codeEC`) ;
- `POST` renvoie 201 avec l'en-tête `Location` et la ressource créée ; `PUT` remplace et renvoie la ressource ; aucun `DELETE`, sauf pour les maquettes ;
- erreurs au format RFC 9457 avec un `code` stable ; `RESSOURCE_INTROUVABLE` (404) pour tout identifiant inconnu dans l'école ;
- aucun identifiant d'école dans les corps (BNF12). Dates au format ISO `aaaa-mm-jj` ;
- aucun verrou (`version`) : la dernière écriture l'emporte ;
- un 400 de validation (`@Valid`) arrive sans `code` ni `violations` (proposition G du 07/12/2026 non retenue à ce jour) : le client affiche un message général.

### 4.1. Lot A : cycles et niveaux (intégré)

`GET /cycles`, `GET /cycles/{id}`, `POST /cycles`, `PUT /cycles/{id}`, `GET /niveaux[?cycleId=]`, `GET /niveaux/{id}`, `POST /niveaux`, `PUT /niveaux/{id}`. Pas de suppression. Corps et réponses : `types.ts` (`Cycle`, `Niveau`, `DonneesCycle`, `DonneesNiveau`).

### 4.2. Lot B : contrat livré le 08/12/2026

Les types du client reprennent les noms des records de l'API (`types.ts`).

#### A. Années, semestres, sessions d'évaluation

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/annees-academiques` | — | page de `AnneeVue` (pas de tri par défaut : le client demande `sort=dateDebut,desc`) |
| GET | `/annees-academiques/{id}` | — | `AnneeVue` |
| POST | `/annees-academiques` | `CreerAnneeRequete` | 201, `AnneeVue` (statut `EN_PREPARATION`) |
| POST | `/annees-academiques/{id}/ouverture`, `/cloture`, `/archivage` | — | 200, `AnneeVue` |
| GET, POST | `/annees-academiques/{id}/semestres` | `SemestreRequete` | liste (non paginée) de `SemestreVue` / 201, `SemestreVue` |
| GET, POST | `/annees-academiques/{id}/sessions-evaluation` | `SessionRequete` | liste (non paginée) de `SessionVue` / 201, `SessionVue` |

```ts
type StatutAnnee = "EN_PREPARATION" | "OUVERTE" | "CLOTUREE" | "ARCHIVEE";
type AnneeVue = { id: number; code: string; dateDebut: string; dateFin: string; statut: StatutAnnee };
type CreerAnneeRequete = { code: string; dateDebut: string; dateFin: string }; // code : 20 caractères au plus

type SemestreVue = { id: number; anneeId: number; libelle: string; rang: number };
type SemestreRequete = { libelle: string; rang: number }; // libellé : 100 caractères au plus ; rang ≥ 1

type TypeSession = "NORMALE" | "RATTRAPAGE";
type SessionVue = { id: number; anneeId: number; type: TypeSession; dateDebut: string; dateFin: string };
type SessionRequete = { type: TypeSession; dateDebut: string; dateFin: string };
```

| Code | Statut | Situation |
| --- | --- | --- |
| `CODE_ANNEE_DEJA_UTILISE` | 409 | Code d'année déjà pris dans l'école |
| `DATES_INVALIDES` | 422 | `dateDebut` ne précède pas `dateFin` (année ou session) |
| `TRANSITION_ANNEE_INVALIDE` | 422 | Transition hors de `EN_PREPARATION` → `OUVERTE` → `CLOTUREE` → `ARCHIVEE` ; `detail` donne le statut actuel |
| `ANNEE_NON_MODIFIABLE` | 422 | Ajout d'un semestre ou d'une session à une année `CLOTUREE` ou `ARCHIVEE` |
| `RANG_SEMESTRE_DEJA_UTILISE` | 409 | Deux semestres de même rang dans l'année |
| `RANG_INVALIDE` | 422 | Rang inférieur à 1 |
| `SESSION_DEJA_DEFINIE` | 409 | Deuxième session du même type dans l'année |

#### B. Filières et spécialités

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/filieres?cycleId=` | — | page de `FiliereVue` |
| GET | `/filieres/{id}` | — | `FiliereVue` |
| POST | `/filieres` | `CreerFiliereRequete` | 201, `FiliereVue` |
| PUT | `/filieres/{id}` | `CodeLibelleRequete` | 200, `FiliereVue` (le cycle ne change pas) |
| PUT | `/filieres/{id}/niveaux` | `NiveauxRequete` | 200, `FiliereVue` |
| GET | `/specialites?filiereId=` | — | page de `SpecialiteVue` |
| GET | `/specialites/{id}` | — | `SpecialiteVue` |
| POST | `/specialites` | `CreerSpecialiteRequete` | 201, `SpecialiteVue` |
| PUT | `/specialites/{id}` | `CodeLibelleRequete` | 200, `SpecialiteVue` (la filière ne change pas) |

```ts
type Reference = { id: number; code: string; libelle: string };
type FiliereVue = { id: number; code: string; libelle: string; cycle: Reference; niveaux: Reference[] }; // niveaux par numéro
type CodeLibelleRequete = { code: string; libelle: string }; // code ≤ 20, libellé ≤ 150
type CreerFiliereRequete = { code: string; libelle: string; cycleId: number; niveauIds: number[] }; // au moins un niveau
type NiveauxRequete = { niveauIds: number[] }; // remplace toute la liste, au moins un niveau

type SpecialiteVue = { id: number; code: string; libelle: string; filiere: Reference };
type CreerSpecialiteRequete = { filiereId: number; code: string; libelle: string };
```

| Code | Statut | Situation |
| --- | --- | --- |
| `CODE_FILIERE_DEJA_UTILISE` | 409 | Code de filière déjà pris dans l'école |
| `CODE_SPECIALITE_DEJA_UTILISE` | 409 | Code de spécialité déjà pris dans l'école |
| `NIVEAUX_OBLIGATOIRES` | 422 | Filière sans niveau couvert |
| `NIVEAU_HORS_CYCLE` | 422 | Niveau couvert qui n'appartient pas au cycle de la filière ; `detail` le nomme |
| `NIVEAU_UTILISE` | 409 | Retrait d'un niveau encore relié à la filière par une classe ou une maquette |

#### C. Classes

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/classes?anneeId=&niveauId=` | — | page de `ClasseVue` (filtres facultatifs) |
| GET | `/classes/{id}` | — | `ClasseVue` |
| POST, PUT | `/classes`, `/classes/{id}` | `DonneesClasse` | 201 / 200, `ClasseVue` |

```ts
type ClasseVue = {
  id: number; libelle: string; anneeId: number; anneeCode: string;
  niveau: Reference; filiere: Reference; specialite: Reference | null;
};
type DonneesClasse = {
  anneeId: number; // ignoré par PUT : l'année d'une classe ne change pas
  libelle: string; niveauId: number; filiereId: number; specialiteId: number | null;
};
```

| Code | Statut | Situation |
| --- | --- | --- |
| `LIBELLE_CLASSE_DEJA_UTILISE` | 409 | Même libellé de classe dans la même année |
| `FILIERE_NE_COUVRE_PAS_NIVEAU` | 422 | La filière ne couvre pas le niveau de la classe |
| `SPECIALITE_HORS_FILIERE` | 422 | La spécialité n'appartient pas à la filière |
| `ANNEE_NON_MODIFIABLE` | 422 | Année `CLOTUREE` ou `ARCHIVEE` |

#### D. Catalogue des UE et des EC

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/ues`, `/ecs` | — | page de `ElementCatalogueVue` |
| GET | `/ues/{id}`, `/ecs/{id}` | — | `ElementCatalogueVue` |
| POST, PUT | `/ues`, `/ues/{id}`, `/ecs`, `/ecs/{id}` | `CodeLibelleRequete` | 201 / 200, `ElementCatalogueVue` |

```ts
// Les entités nomment les codes codeUE et codeEC ; dans le JSON, `code`.
type ElementCatalogueVue = { id: number; code: string; libelle: string };
```

| Code | Statut | Situation |
| --- | --- | --- |
| `CODE_UE_DEJA_UTILISE`, `CODE_EC_DEJA_UTILISE` | 409 | Code déjà pris dans l'école |

#### E. Maquettes

Une UE de la maquette (`MaquetteUE`) est envoyée **entière**, avec ses enseignements et leurs types d'évaluation : `PUT` remplace le tout, en gardant les identifiants de l'enseignement du même EC et du type d'évaluation du même libellé. Les crédits de l'UE sont **calculés par l'API** (somme des enseignements, non stockée) ; le client ne les envoie jamais.

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/maquettes?anneeId=&niveauId=` | — | liste (non paginée) de `MaquetteVue`, complètes, par rang de semestre puis code d'UE (filtres facultatifs) |
| GET | `/maquettes/{id}` | — | `MaquetteVue` |
| POST, PUT | `/maquettes`, `/maquettes/{id}` | `DonneesMaquette` | 201 / 200, `MaquetteVue` |
| DELETE | `/maquettes/{id}` | — | 204 |

```ts
type NatureEvaluation = "CC" | "TP" | "SN" | "RAT";
type SemestreReference = { id: number; libelle: string; rang: number; anneeId: number; anneeCode: string };
type TypeEvaluationVue = { id: number; nature: NatureEvaluation; libelle: string; pourcentage: number }; // décimal
type EnseignementVue = { id: number; ec: Reference; credits: number; typesEvaluation: TypeEvaluationVue[] };
type MaquetteVue = {
  id: number; ue: Reference; niveau: Reference; semestre: SemestreReference;
  obligatoire: boolean;
  credits: number; // calculé par l'API
  filieres: Reference[];
  specialites: Reference[]; // vide : toutes les spécialités des filières
  enseignements: EnseignementVue[];
};
type DonneesMaquette = {
  ueId: number; niveauId: number; semestreId: number; obligatoire: boolean;
  filiereIds: number[]; // au moins une
  specialiteIds: number[];
  enseignements: { // au moins un
    ecId: number; credits: number; // entier > 0
    typesEvaluation: { nature: NatureEvaluation; libelle: string; pourcentage: number }[]; // au moins un ; libellé ≤ 100 ; 0 < pourcentage ≤ 100
  }[];
};
```

| Code | Statut | Situation |
| --- | --- | --- |
| `MAQUETTE_DEJA_DEFINIE` | 409 | La même UE est déjà programmée à ce niveau et à ce semestre |
| `FILIERES_OBLIGATOIRES` | 422 | Aucune filière |
| `FILIERE_NE_COUVRE_PAS_NIVEAU` | 422 | Une filière ne couvre pas le niveau de la maquette |
| `SPECIALITE_HORS_FILIERE` | 422 | Une spécialité n'appartient à aucune des filières |
| `ENSEIGNEMENTS_OBLIGATOIRES` | 422 | Aucun enseignement |
| `EC_EN_DOUBLE` | 422 | Le même EC apparaît deux fois dans la maquette |
| `CREDITS_INVALIDES` | 422 | Crédits d'un enseignement nuls ou négatifs |
| `TYPES_EVALUATION_OBLIGATOIRES` | 422 | Enseignement sans type d'évaluation |
| `LIBELLE_EVALUATION_EN_DOUBLE` | 422 | Deux types d'évaluation de même libellé dans un enseignement |
| `POURCENTAGE_INVALIDE` | 422 | Pourcentage hors de ]0, 100] |
| `POURCENTAGES_INVALIDES` | 422 | CC + TP + SN d'un enseignement ne font pas 100 ; `detail` nomme l'EC |
| `ANNEE_NON_MODIFIABLE` | 422 | Année `CLOTUREE` ou `ARCHIVEE` (création, remplacement, suppression) |

#### F. Écarts avec les contrats proposés le 07/12/2026

| Proposition | Contrat livré |
| --- | --- |
| `PUT` d'une année, d'un semestre, d'une session | Absents : une année ne se modifie pas après sa création ; semestres et sessions s'ajoutent seulement |
| `GET /annees-academiques` triée par `dateDebut` décroissante | Pas de tri par défaut : le client passe `sort=dateDebut,desc` |
| `AnneeResponse`, `EnregistrerAnneeRequest` | `AnneeVue` (mêmes champs), `CreerAnneeRequete` |
| `DATES_INCOHERENTES`, `TRANSITION_ANNEE_INTERDITE` | `DATES_INVALIDES`, `TRANSITION_ANNEE_INVALIDE` ; en plus `RANG_INVALIDE` |
| `FiliereResponse` à plat (`cycleId`, `cycleCode`, `cycleLibelle`) | `FiliereVue` avec `cycle: Reference` et `niveaux: Reference[]` |
| `EnregistrerFiliereRequest` pour `POST` et `PUT` | `POST` : `CreerFiliereRequete`, niveaux couverts compris (au moins un) ; `PUT` : code et libellé seulement |
| `NIVEAU_COUVERT_UTILISE`, propriété `niveauIds` de `NIVEAU_HORS_CYCLE` | `NIVEAU_UTILISE` ; pas de propriété, `detail` nomme le niveau ; en plus `NIVEAUX_OBLIGATOIRES` |
| `SpecialiteResponse` à plat (`filiereId`…) | `SpecialiteVue` avec `filiere: Reference` ; `PUT` : code et libellé seulement |
| `GET /classes?anneeId=&niveauId=&filiereId=` | Pas de filtre `filiereId` |
| `ClasseResponse` à plat (`niveauId`, `niveauLibelle`…) | `ClasseVue` avec `niveau`, `filiere`, `specialite` en `Reference` |
| `GET /maquettes` paginé, `MaquetteResume`, `anneeId` obligatoire, filtres `semestreId` et `filiereId` | Liste complète de `MaquetteVue` (enseignements compris), filtres `anneeId` et `niveauId` facultatifs |
| `MaquetteResume.anneeId`, `semestre { id, libelle, rang }` | `semestre: SemestreReference` (avec `anneeId` et `anneeCode`) |
| Crédits décimaux | Crédits entiers (`int`) ; pourcentages décimaux (`numeric(5, 2)`) |
| `POURCENTAGES_INCORRECTS` avec l'indice `enseignement` | `POURCENTAGES_INVALIDES`, `detail` nomme l'EC ; en plus `FILIERES_OBLIGATOIRES`, `ENSEIGNEMENTS_OBLIGATOIRES`, `CREDITS_INVALIDES`, `TYPES_EVALUATION_OBLIGATOIRES`, `LIBELLE_EVALUATION_EN_DOUBLE`, `POURCENTAGE_INVALIDE` |
| `MAQUETTE_UTILISEE` (suppression s'il existe des inscriptions) | Pas encore : viendra avec M6 ; aujourd'hui, seule une année clôturée ou archivée empêche la suppression (`ANNEE_NON_MODIFIABLE`) |
| `GET /referentiel/perimetres` (F) | Absente : le client construit les périmètres depuis `/cycles` et `/niveaux` (décision du 08/12/2026) |
| `violations` dans les 400 (G) | Non retenue : 400 sans `code` ni `violations` |
| `Evaluation` | Reportée à M5 ou M6 ; `TypeEvaluation` et `SessionEvaluation` restent dans M3 |

#### G. Réponses aux questions du 07/12/2026

1. **Une année se modifie-t-elle après son ouverture ?** Non, ni avant : code et dates sont fixés à la création. L'année reste « modifiable » (semestres, sessions, classes, maquettes) tant qu'elle est `EN_PREPARATION` ou `OUVERTE`, et se fige une fois `CLOTUREE`.
2. **Semestres et sessions créés avec l'année ou à part ?** À part (`POST …/semestres`, `POST …/sessions-evaluation`).
3. **Suppression d'un semestre ou d'une session ?** Non : ni suppression, ni modification.
4. **Changer le cycle d'une filière ?** Non : seuls le code, le libellé et les niveaux couverts changent. De même, la filière d'une spécialité ne change pas.
5. **Code de classe ?** Non : le libellé, unique dans l'année, suffit.
6. **Maquette sans spécialité ?** Oui : elle vaut pour toutes les spécialités de ses filières.
7. **Pourcentage entier ou décimal ?** Décimal (`BigDecimal`, deux décimales), entre 0 exclu et 100.
8. **Verrou sur les maquettes ?** Non : pas de `version`, la dernière écriture l'emporte.

## 5. Erreurs à gérer

- Lot A : `CODE_CYCLE_DEJA_UTILISE` et `CODE_NIVEAU_DEJA_UTILISE` (409) sous le code ; `NIVEAU_DEJA_PRECEDE` (409) et `CHAINE_NIVEAUX_EN_BOUCLE` (422) sous le niveau suivant, avec le `detail` de l'API ; `RESSOURCE_INTROUVABLE` (404) en message.
- Lot B : codes du § 4.2. Les codes « déjà utilisé » s'affichent sous le champ en cause (code, libellé, rang, type, UE) ; les règles de la filière sous les niveaux couverts, celles de la classe et de la maquette sous la filière ou la spécialité ; les autres (transition, année figée, règles des enseignements) en message général, avec le `detail` de l'API, qui nomme l'année ou l'EC.
- 400 sans `violations` : message général « Certaines informations sont invalides. » ; les erreurs par champ s'affichent si l'API les ajoute un jour.
- 404 : message « … n'existe plus », puis rechargement. 403 : `AccesRefuse`.

## 6. Tests d'acceptation (interface)

- Le choix des niveaux couverts par une filière ne propose que les niveaux de son cycle.
- Une maquette d'Ing 1 ne propose pas la filière ISI.
- Les crédits d'une UE affichés sont ceux renvoyés par l'API.
- Clôturer une année demande une confirmation.
- Lot A : le choix du niveau suivant propose les niveaux des autres cycles (L3 → M1), sans le niveau édité ; « diplômant » n'est jamais coché d'office ; une boucle ou un niveau déjà précédé, refusés par l'API, s'affichent sous le niveau suivant.
- Lot B : une année clôturée n'offre plus d'ajout de semestre, de session, de classe ni de maquette ; les pourcentages hors rattrapage qui ne font pas 100 sont signalés sans bloquer l'envoi (l'API juge).

## 7. Questions ouvertes

1. Déroulé de CU01 à valider (question 1 de l'API), donc l'organisation des onglets.
2. ~~Un niveau peut-il mener à deux niveaux différents ?~~ Tranché le 08/12/2026 par l'API : un seul niveau suivant.
3. Une erreur de saisie sur le code ou les dates d'une année ne peut plus être corrigée (pas de `PUT`) : faut-il une modification tant que l'année est `EN_PREPARATION` ?
4. Erreurs de validation champ par champ (`violations` dans les 400, ancienne proposition G) : toujours attendues côté API.
5. Suppression d'une maquette quand des inscriptions existent (`MAQUETTE_UTILISEE`) : à brancher avec M6.

# M3 – Référentiel et maquettes : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU01, BF01 à BF03, contraintes §4.2.7), cahier de conception (version en ligne de fin novembre 2026 : §6.1.2), `SPEC.md` du module `referentiel` de `delibera-core-api`.
> **Maquettes Figma** : [Écrans – Référentiel académique (CU01)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=163-31094).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.
> **Plan d'intégration** (état de l'API, lots, fichiers à créer) : [`docs/integration-m3-referentiel.md`](../../../docs/integration-m3-referentiel.md).

## 1. Rôle

Permettre à l'administrateur d'école de décrire l'organisation académique **de son école** : années, semestres et sessions ; cycles, niveaux et chaîne des niveaux suivants ; filières et niveaux qu'elles couvrent ; spécialités ; classes ; catalogue des UE et des EC ; maquette de chaque année. Le référentiel alimente aussi les listes de choix des autres espaces (filtres, portées des règles, périmètres des rôles).

Le cahier d'analyse ne détaille pas CU01 : les écrans ci-dessous sont une **[Proposition]**, déduite de BF01 à BF03 et du modèle.

## 2. Écrans

| Écran | Route du client [Proposition] | Accès | Composants du design system |
| --- | --- | --- | --- |
| Référentiel (onglets) | `/referentiel` | `REFERENTIEL_GERER` | `Tabs`, `DataGrid`, `Dialog`, `Combobox`, `Field`, `ConfirmButton` |
| Années académiques | onglet « Années » | Idem | `DataGrid`, `Badge` (statut), `DatePicker` |
| Cycles, niveaux, filières, spécialités | onglet « Structure » | Idem | `Tree` ou `DataGrid`, `MultiSelect` (niveaux couverts) |
| Classes | onglet « Classes » | Idem | `DataGrid` |
| UE et EC | onglet « Catalogue » | Idem | `DataGrid` |
| Maquette de l'année | onglet « Maquette » ou `/referentiel/maquettes/[anneeId]` | Idem | `DataGrid`, `Sheet` (enseignements et types d'évaluation) |

## 3. Comportement attendu

- **Années** : création (code `2026-2027`, dates), puis transitions `EN_PREPARATION` → `OUVERTE` → `CLOTUREE` → `ARCHIVEE` par des actions explicites (`ConfirmButton` pour clôturer et archiver). Les imports (M5) exigent une année ouverte : le rappeler.
- **Structure** : une filière ne couvre que des niveaux de son cycle (exemple de SJI : Tronc commun couvre Ing 1 et Ing 2 ; ISI, SRT, GC et GELEC couvrent Ing 3 à Ing 5). Le choix des niveaux couverts se limite aux niveaux du cycle. Niveau : numéro, libellé, diplômant (indépendant du niveau suivant), niveau suivant (éventuellement dans un autre cycle, L3 → M1).
- **Maquette** : pour chaque UE ouverte, niveau, semestre, filières (et spécialités), caractère obligatoire ; ses enseignements (EC, crédits) ; pour chaque enseignement, ses types d'évaluation (`CC`, `TP`, `SN`, `RAT`) et leurs pourcentages. Les crédits d'une UE sont **affichés tels que l'API les calcule** (somme des enseignements), jamais recalculés par le client. Les pourcentages hors RAT doivent faire 100 : le client le signale, l'API le vérifie.
- Une maquette est propre à une année : modifier l'année courante ne touche pas les années passées.

## 4. Contrat de l'API

| Verbe | Route | Usage |
| --- | --- | --- |
| GET, POST | `/annees-academiques` | Années |
| POST | `/annees-academiques/{id}/ouverture`, `/cloture`, `/archivage` | Transitions |
| GET, POST | `/annees-academiques/{id}/semestres`, `/sessions-evaluation` | Semestres, sessions |
| GET, POST, PUT | `/cycles`, `/niveaux`, `/filieres`, `/specialites`, `/classes`, `/ues`, `/ecs` | Structure et catalogue |
| PUT | `/filieres/{id}/niveaux` | Niveaux couverts |
| GET, POST, PUT, DELETE | `/maquettes` | Maquette (suppression refusée s'il existe des inscriptions) |

Lecture : tout utilisateur de l'école **[Proposition]** (listes de choix des autres espaces) ; écriture : `REFERENTIEL_GERER`. Toutes **[Proposition]** tant qu'elles ne sont pas dans le Swagger.

**Livré par l'API et intégré (lot A, décision 0002 de l'API)** : `GET /cycles`, `GET /cycles/{id}`, `POST /cycles`, `PUT /cycles/{id}`, `GET /niveaux[?cycleId=]`, `GET /niveaux/{id}`, `POST /niveaux`, `PUT /niveaux/{id}`. Lecture : authentifié ; écriture : `REFERENTIEL_GERER`. Listes paginées (Spring Data) : le client lit `content` avec `size=500`. Pas de suppression. Corps et réponses : `src/modules/referentiel/types.ts`.

### 4.1. Contrats proposés pour le lot B **[Proposition]**

Rédigés le 07/12/2026 pour que l'équipe backend les valide ou les corrige **avant** que le client code les onglets du lot B. Ils prolongent les conventions des routes déjà livrées :
- listes paginées (`Page` de Spring Data, paramètres `page`, `size` et `sort`), lecture ouverte à tout utilisateur authentifié de l'école ;
- `POST` renvoie 201 avec l'en-tête `Location` et la ressource créée ; `PUT` remplace toute la ressource et la renvoie ;
- écriture protégée par `REFERENTIEL_GERER` ;
- erreurs au format RFC 9457 avec un `code` stable ; `RESSOURCE_INTROUVABLE` (404) pour tout identifiant inconnu dans l'école ;
- aucun identifiant d'école dans les corps (BNF12). Dates au format ISO `aaaa-mm-jj`.

Tant qu'une route n'est pas dans le Swagger, le client ne la branche pas : il la simule dans `fictif.ts`.

#### A. Années, semestres, sessions d'évaluation

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/annees-academiques` | — | page de `AnneeResponse`, triée par `dateDebut` décroissante |
| GET | `/annees-academiques/{id}` | — | `AnneeResponse` |
| POST | `/annees-academiques` | `EnregistrerAnneeRequest` | 201, `AnneeResponse` (statut `EN_PREPARATION`) |
| PUT | `/annees-academiques/{id}` | `EnregistrerAnneeRequest` | 200, `AnneeResponse` |
| POST | `/annees-academiques/{id}/ouverture`, `/cloture`, `/archivage` | — | 200, `AnneeResponse` |
| GET, POST | `/annees-academiques/{id}/semestres` | `EnregistrerSemestreRequest` | liste (non paginée) / 201, `SemestreResponse` |
| PUT | `/annees-academiques/{id}/semestres/{semestreId}` | `EnregistrerSemestreRequest` | 200, `SemestreResponse` |
| GET, POST | `/annees-academiques/{id}/sessions-evaluation` | `EnregistrerSessionRequest` | liste (non paginée) / 201, `SessionResponse` |
| PUT | `/annees-academiques/{id}/sessions-evaluation/{sessionId}` | `EnregistrerSessionRequest` | 200, `SessionResponse` |

```ts
type StatutAnnee = "EN_PREPARATION" | "OUVERTE" | "CLOTUREE" | "ARCHIVEE";
type AnneeResponse = { id: number; code: string; dateDebut: string; dateFin: string; statut: StatutAnnee };
type EnregistrerAnneeRequest = { code: string; dateDebut: string; dateFin: string };

type SemestreResponse = { id: number; anneeId: number; libelle: string; rang: number };
type EnregistrerSemestreRequest = { libelle: string; rang: number };

type TypeSession = "NORMALE" | "RATTRAPAGE";
type SessionResponse = { id: number; anneeId: number; type: TypeSession; dateDebut: string; dateFin: string };
type EnregistrerSessionRequest = { type: TypeSession; dateDebut: string; dateFin: string };
```

| Code | Statut | Situation |
| --- | --- | --- |
| `CODE_ANNEE_DEJA_UTILISE` | 409 | Code d'année déjà pris dans l'école |
| `DATES_INCOHERENTES` | 422 | `dateDebut` n'est pas avant `dateFin` (année ou session) |
| `TRANSITION_ANNEE_INTERDITE` | 422 | Transition hors de `EN_PREPARATION` → `OUVERTE` → `CLOTUREE` → `ARCHIVEE` ; `detail` donne le statut actuel |
| `ANNEE_NON_MODIFIABLE` | 422 | Modification d'une année `CLOTUREE` ou `ARCHIVEE`, ou de ses semestres et sessions |
| `RANG_SEMESTRE_DEJA_UTILISE` | 409 | Deux semestres de même rang dans l'année |
| `SESSION_DEJA_DEFINIE` | 409 | Deuxième session du même type dans l'année |

#### B. Filières et spécialités

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/filieres?cycleId=` | — | page de `FiliereResponse` |
| GET | `/filieres/{id}` | — | `FiliereResponse` |
| POST, PUT | `/filieres`, `/filieres/{id}` | `EnregistrerFiliereRequest` | 201 / 200, `FiliereResponse` |
| PUT | `/filieres/{id}/niveaux` | `NiveauxCouvertsRequest` | 200, `FiliereResponse` |
| GET | `/specialites?filiereId=` | — | page de `SpecialiteResponse` |
| POST, PUT | `/specialites`, `/specialites/{id}` | `EnregistrerSpecialiteRequest` | 201 / 200, `SpecialiteResponse` |

```ts
type NiveauResume = { id: number; code: string; libelle: string };
type FiliereResponse = {
  id: number; code: string; libelle: string;
  cycleId: number; cycleCode: string; cycleLibelle: string;
  niveaux: NiveauResume[];        // niveaux couverts, par numéro
};
type EnregistrerFiliereRequest = { code: string; libelle: string; cycleId: number };
type NiveauxCouvertsRequest = { niveauIds: number[] };   // remplace toute la liste

type SpecialiteResponse = {
  id: number; code: string; libelle: string;
  filiereId: number; filiereCode: string; filiereLibelle: string;
};
type EnregistrerSpecialiteRequest = { code: string; libelle: string; filiereId: number };
```

| Code | Statut | Situation |
| --- | --- | --- |
| `CODE_FILIERE_DEJA_UTILISE` | 409 | Code de filière déjà pris dans l'école |
| `CODE_SPECIALITE_DEJA_UTILISE` | 409 | Code de spécialité déjà pris dans l'école |
| `NIVEAU_HORS_CYCLE` | 422 | Niveau couvert qui n'appartient pas au cycle de la filière ; `niveauIds` en propriété du problème |
| `NIVEAU_COUVERT_UTILISE` | 409 | Retrait d'un niveau couvert encore utilisé par une classe ou une maquette |

#### C. Classes

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/classes?anneeId=&niveauId=&filiereId=` | — | page de `ClasseResponse` |
| POST, PUT | `/classes`, `/classes/{id}` | `EnregistrerClasseRequest` | 201 / 200, `ClasseResponse` |

```ts
type ClasseResponse = {
  id: number; libelle: string;
  anneeId: number; anneeCode: string;
  niveauId: number; niveauLibelle: string;
  filiereId: number; filiereLibelle: string;
  specialiteId: number | null; specialiteLibelle: string | null;
};
type EnregistrerClasseRequest = {
  libelle: string; anneeId: number; niveauId: number; filiereId: number; specialiteId: number | null;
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
| GET | `/ues`, `/ecs` | — | page de `UeResponse` / `EcResponse` |
| POST, PUT | `/ues`, `/ues/{id}`, `/ecs`, `/ecs/{id}` | `EnregistrerUeRequest` / `EnregistrerEcRequest` | 201 / 200 |

```ts
// Le modèle nomme les codes codeUE et codeEC ; dans le JSON, `code`, comme pour les cycles.
type UeResponse = { id: number; code: string; libelle: string };
type EcResponse = { id: number; code: string; libelle: string };
type EnregistrerUeRequest = { code: string; libelle: string };
type EnregistrerEcRequest = { code: string; libelle: string };
```

| Code | Statut | Situation |
| --- | --- | --- |
| `CODE_UE_DEJA_UTILISE`, `CODE_EC_DEJA_UTILISE` | 409 | Code déjà pris dans l'école |

#### E. Maquettes

Une maquette d'UE (`MaquetteUE`) est envoyée **entière**, avec ses enseignements et leurs types d'évaluation : `PUT` remplace le tout. Les crédits de l'UE sont **calculés par l'API** (somme des enseignements) et renvoyés ; le client ne les envoie jamais.

| Verbe | Route | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/maquettes?anneeId=&niveauId=&semestreId=&filiereId=` | — | page de `MaquetteResume` (`anneeId` obligatoire) |
| GET | `/maquettes/{id}` | — | `MaquetteResponse` |
| POST, PUT | `/maquettes`, `/maquettes/{id}` | `EnregistrerMaquetteRequest` | 201 / 200, `MaquetteResponse` |
| DELETE | `/maquettes/{id}` | — | 204 |

```ts
type NatureEvaluation = "CC" | "TP" | "SN" | "RAT";
type Reference = { id: number; code: string; libelle: string };

type MaquetteResume = {
  id: number;
  ue: Reference;
  niveau: Reference;
  semestre: { id: number; libelle: string; rang: number };
  anneeId: number;
  obligatoire: boolean;
  credits: number;                 // calculé par l'API
  filieres: Reference[];
  specialites: Reference[];        // vide : toutes les spécialités des filières
};
type MaquetteResponse = MaquetteResume & {
  enseignements: {
    id: number;
    ec: Reference;
    credits: number;
    typesEvaluation: { id: number; nature: NatureEvaluation; libelle: string; pourcentage: number }[];
  }[];
};
type EnregistrerMaquetteRequest = {
  ueId: number; niveauId: number; semestreId: number; obligatoire: boolean;
  filiereIds: number[]; specialiteIds: number[];
  enseignements: {
    ecId: number; credits: number;
    typesEvaluation: { nature: NatureEvaluation; libelle: string; pourcentage: number }[];
  }[];
};
```

| Code | Statut | Situation |
| --- | --- | --- |
| `MAQUETTE_DEJA_DEFINIE` | 409 | La même UE a déjà une maquette pour ce niveau et ce semestre |
| `FILIERE_NE_COUVRE_PAS_NIVEAU` | 422 | Une filière ne couvre pas le niveau de la maquette |
| `SPECIALITE_HORS_FILIERE` | 422 | Une spécialité n'appartient à aucune des filières |
| `EC_EN_DOUBLE` | 422 | Le même EC apparaît deux fois dans la maquette |
| `POURCENTAGES_INCORRECTS` | 422 | Les pourcentages hors `RAT` d'un enseignement ne font pas 100 ; `enseignement` (indice) en propriété du problème |
| `MAQUETTE_UTILISEE` | 409 | Suppression d'une maquette dont l'année a des inscriptions |
| `ANNEE_NON_MODIFIABLE` | 422 | Année `CLOTUREE` ou `ARCHIVEE` |

#### F. Périmètres des rôles (pour M1)

L'écran « Utilisateurs » appelle déjà cette route, absente de l'API (voir `docs/integration-m3-referentiel.md`, § 7).

| Verbe | Route | Réponse |
| --- | --- | --- |
| GET | `/referentiel/perimetres` | liste (non paginée) de `{ id: number; type: "CYCLE" \| "NIVEAU"; libelle: string }`, cycles puis niveaux |

À défaut, le client construira cette liste à partir de `/cycles` et `/niveaux`.

#### G. Erreurs de validation (400), pour toutes les routes, lot A compris

Aujourd'hui, `GestionnaireErreurs` de l'API laisse Spring produire les 400 de `@Valid` : le corps ne dit pas quel champ est fautif, et le client ne peut afficher qu'un message général. Proposition : ajouter au problème une propriété `violations`, que le client lit déjà (`src/lib/api/probleme.ts`).

```json
{ "status": 400, "code": "DONNEES_INVALIDES", "title": "Données invalides",
  "violations": [ { "champ": "libelle", "message": "Le libellé est obligatoire." },
                  { "champ": "enseignements.0.typesEvaluation.1.pourcentage", "message": "…" } ] }
```

Le chemin des champs imbriqués utilise des points et des indices (`enseignements.0.credits`), comme React Hook Form : l'erreur s'affiche alors sous le bon champ sans conversion.

#### H. Questions à trancher avec l'équipe backend

1. Une année se modifie-t-elle (code, dates) après son ouverture, ou seulement en `EN_PREPARATION` ?
2. Les semestres et les sessions sont-ils créés avec l'année (corps imbriqué) ou à part, comme ci-dessus ?
3. Un semestre ou une session peut-il être supprimé tant que l'année est en préparation ?
4. Peut-on changer le cycle d'une filière qui couvre déjà des niveaux ?
5. Une classe a-t-elle un code (clé d'import) en plus de son libellé ?
6. Une `MaquetteUE` sans spécialité vaut-elle pour toutes les spécialités de ses filières ?
7. Le pourcentage est-il un entier ou un décimal (`BigDecimal` dans le modèle) ? Ci-dessus : un nombre décimal.
8. Faut-il un verrou (`version`) sur les maquettes, modifiables par plusieurs gestionnaires ?

## 5. Erreurs à gérer

Lot A (codes de l'API) : `CODE_CYCLE_DEJA_UTILISE` et `CODE_NIVEAU_DEJA_UTILISE` (409) sous le code ; `NIVEAU_DEJA_PRECEDE` (409) et `CHAINE_NIVEAUX_EN_BOUCLE` (422) sous le niveau suivant, avec le `detail` de l'API ; `RESSOURCE_INTROUVABLE` (404) en message. Lot B : codes proposés au § 4.1 (409 pour les codes déjà utilisés, 422 pour les contraintes du modèle), affichés avec le `detail` de l'API, sur le champ quand c'est possible (`violations`, § 4.1 G).

## 6. Tests d'acceptation (interface)

- Le choix des niveaux couverts par une filière ne propose que les niveaux de son cycle.
- Une maquette d'Ing 1 ne propose pas la filière ISI.
- Les crédits d'une UE affichés sont ceux renvoyés par l'API.
- Clôturer une année demande une confirmation.
- Lot A : le choix du niveau suivant propose les niveaux des autres cycles (L3 → M1), sans le niveau édité ; « diplômant » n'est jamais coché d'office ; une boucle ou un niveau déjà précédé, refusés par l'API, s'affichent sous le niveau suivant.

## 7. Questions ouvertes

1. Déroulé de CU01 à valider (question 1 de l'API), donc l'organisation des onglets.
2. Un niveau peut-il mener à deux niveaux différents (question 2 de l'API) ?

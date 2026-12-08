# M4 – Règles et paramètres : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU02, CU13), cahier de conception (version en ligne de fin novembre 2026 : tableau 8 « Éditeur de règle de passage » et « Paramètres de délibération », maquette 4, algorithme A2), `SPEC.md` du module `regles` de `delibera-core-api`, Project Scope (§6, §11).
> **Maquettes Figma** : [Règles de passage (section « Procès-verbaux, réclamations et règles de passage »)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=142-25515) · [Écrans – Paramètres de délibération (CU13)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=163-28354).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Saisir sans code les **règles de passage** (qui passe) et les **jeux de paramètres de délibération** (comment on calcule). Aucune valeur n'est écrite dans le client (BNF02) : le client édite des données, l'API les vérifie et les versionne.

## 2. Écrans

| Écran | Route du client [Proposition] | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Règles de passage | `/regles` | CU02 | `REGLE_GERER` (lecture aussi avec `DOSSIER_CONSULTER`) | `DataGrid`, `Badge` (version, active) |
| Éditeur de règle (maquette 4) | `/regles/nouvelle`, `/regles/[id]` (une version) | CU02 | `REGLE_GERER` (lecture seule avec `DOSSIER_CONSULTER`) | `Combobox` (portée), `ToggleGroup` (ET / OU), `Select` (variable, opérateur), `Switch` (dérogeable), `Button` `dashed` (ajouter une condition), `Card` (lecture en clair), `Badge` (version) |
| Paramètres de délibération | `/parametres` | CU13 | `PARAM_GERER` | `DataGrid`, `ToggleGroup`, `Select` (année) |
| Jeu de paramètres | `/parametres/nouveau`, `/parametres/[id]` (une version) | CU13 | `PARAM_GERER` | `SettingsPanel`, `Switch`, `Select`, `Input`, `Timeline` (versions) |

Les écrans de « Règles et paramètres » partagent trois onglets : « Règles de passage », « Paramètres de délibération » et « École » (réglages de l'école, module `ecoles`, `PARAM_GERER`) **[Proposition]**. Un onglet n'apparaît que si l'utilisateur détient sa permission.

## 3. Comportement attendu

### 3.1. Éditeur de règle (maquette 4, CU02)
- **Portée** : niveau de départ (obligatoire), filière ou spécialité (facultatives) ; le niveau d'arrivée est affiché (niveau suivant du référentiel), non saisi. Date d'effet.
- **Conditions** (au moins une), chacune sur une ligne : variable (`CREDITS_ANNUELS`, `CREDITS_CUMULES`, `DETTE_NIVEAU`, `UE_VALIDEE`, `MOYENNE_ANNUELLE`), opérateur (`≥`, `>`, `≤`, `<`, `=`, `≠`), valeur ; niveau visé pour `DETTE_NIVEAU`, UE visée pour `UE_VALIDEE` ; ordre ; **dérogeable** ; pour une condition dérogeable, son **seuil limite** (fourni par le président du jury).
- **Combinaison** ET ou OU (pas de parenthèses).
- **Lecture en clair** mise à jour en direct, par exemple : « De Ing 1 vers Ing 2 : crédits annuels ≥ 45 (dérogeable jusqu'à 42) ». Le texte est construit à partir des données saisies, sans aucune valeur par défaut.
- Contrôles locaux (confort) : seuil limite seulement si dérogeable ; seuil limite qui n'atteint pas la valeur ; champ manquant signalé. L'API refait tous les contrôles.
- Enregistrer une règle active existante crée une **nouvelle version** : le client l'annonce avant l'enregistrement ; l'historique des versions reste consultable.

### 3.2. Paramètres (CU13)
- Portée : école entière, un cycle ou un niveau ; année.
- Champs : crédits de l'année, note de validation, note éliminatoire (sur 20, `< note de validation`), capitalisation des EC, mode de rattrapage, mode de moyenne, combinaison des CC, traitement des absences, délai de réclamation (jours), profondeur d'historique (années).
- Le jeu applicable à un étudiant est le plus précis (niveau, puis cycle, puis école) : l'écran indique lequel s'applique.
- Jeu déjà utilisé par une délibération clôturée : nouvelle version (annoncée).

## 4. Contrat de l'API **[Proposition]**

L'API n'expose encore aucune route de M4. Le client suit le contrat ci-dessous, servi par des données fictives (`fictif.ts`) en session fictive ; il est à faire valider par l'équipe de l'API. L'école vient du jeton : aucune requête ne porte d'`ecoleId` (BNF12).

| Verbe | Route | Usage | Fonction |
| --- | --- | --- | --- |
| GET | `/regles-passage?size=500&sort=code` | Toutes les versions de toutes les règles | `lireRegles` |
| POST | `/regles-passage` | Créer un brouillon (version 1) | `enregistrerRegle` |
| PUT | `/regles-passage/{id}` | Modifier un brouillon | idem |
| POST | `/regles-passage/{id}/nouvelle-version` | Brouillon de la version suivante (sans code ni portée) | idem |
| POST | `/regles-passage/{id}/activation` | Activer ; archive la règle active de même portée | idem |
| GET | `/parametres-deliberation?size=500` | Tous les jeux, toutes années | `lireJeuxParametres` |
| POST, PUT | `/parametres-deliberation`, `/parametres-deliberation/{id}` | Créer, modifier (brouillon, ou jeu actif sans délibération) | `enregistrerJeuParametres` |
| POST | `/parametres-deliberation/{id}/nouvelle-version` | Version suivante d'un jeu figé (sans année ni portée) | idem |
| POST | `/parametres-deliberation/{id}/activation` | Activer ; remplace le jeu actif de même portée | idem |

**Statut d'une version** **[Proposition]** : `BROUILLON`, `ACTIVE`, `ARCHIVEE`. Une version porte aussi `modifiable` (décidé par l'API) et `deliberations` (nombre de délibérations qui l'ont figée). Un jeu de paramètres expose `niveauxAppliques` : les niveaux auxquels il s'applique réellement, une fois retirés ceux couverts par un jeu plus précis (algorithme A2, calculé par l'API).

Une condition `UE_VALIDEE` porte `operateur = EGAL` et `valeur` 1 (validée) ou 0 (non validée) **[Proposition]**.

Listes de choix (années, cycles, niveaux, filières, spécialités, UE) : routes du référentiel (M3).

La route `/parametres-deliberation/applicable` du cahier n'est pas appelée : la liste montre `niveauxAppliques` de chaque jeu.

## 5. Erreurs à gérer

Erreurs de validation (400) affichées sur le champ concerné (`erreursParChamp`, `conditions[0].seuilLimite` devient `conditions.0.seuilLimite`) ; incohérences métier affichées avec le `detail` de l'API, sous le champ quand il est connu. Codes attendus **[Proposition]** :

| Code | Statut | Champ |
| --- | --- | --- |
| `CODE_REGLE_DEJA_UTILISE` | 409 | `code` |
| `CONDITIONS_OBLIGATOIRES`, `CONDITION_INCOMPLETE` | 422 | `conditions` |
| `SEUIL_LIMITE_SANS_DEROGATION`, `SEUIL_LIMITE_INVALIDE` | 422 | `conditions` |
| `FILIERE_NE_COUVRE_PAS_NIVEAU`, `SPECIALITE_HORS_FILIERE` | 422 | `filiereId` |
| `REGLE_NON_MODIFIABLE`, `BROUILLON_EXISTANT`, `REGLE_NON_ACTIVABLE` | 409 | — |
| `NOTE_ELIMINATOIRE_INVALIDE` | 422 | `noteEliminatoire` |
| `PORTEE_INVALIDE` | 422 | `portee` |
| `PORTEE_DEJA_COUVERTE` | 409 | — |
| `PARAMETRES_NON_MODIFIABLES`, `PARAMETRES_NON_ACTIVABLES` | 409 | — |

Quand le brouillon est enregistré mais que l'activation est refusée, l'écran le dit (« Le brouillon est enregistré, mais … ») et les envois suivants modifient ce brouillon.

## 6. Tests d'acceptation (interface)

- Le champ « seuil limite » n'apparaît que pour une condition dérogeable.
- `DETTE_NIVEAU` exige un niveau, `UE_VALIDEE` une UE.
- La lecture en clair reflète la saisie, ET ou OU compris.
- Modifier une règle active annonce la création d'une version 2.
- Aucun nombre (45, 120, 10, 7…) n'est prérempli dans les formulaires.

## 7. Questions ouvertes

1. Valeurs de `modeMoyenne`, `combinaisonCC` et `traitementAbsence` retenues par SJI et SJM (question 1 de l'API) : libellés à afficher.
2. Une condition `MOYENNE_ANNUELLE` peut-elle être dérogeable ? (question 4 de l'API)
3. Contrat du § 4 (routes, statut à trois valeurs, `modifiable`, `deliberations`, `niveauxAppliques`, codes d'erreur du § 5) : à valider par l'équipe de l'API.
4. La maquette enregistre un brouillon incomplet ; le client exige des conditions complètes, même pour un brouillon. L'API acceptera-t-elle un brouillon incomplet ?
5. Le sélecteur « École » des maquettes est omis : l'école vient du jeton (BNF12).

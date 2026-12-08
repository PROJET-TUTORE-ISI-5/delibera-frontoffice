# Intégrer le module M3 – Référentiel et maquettes

Ce document liste ce qu'il faut pour intégrer M3 dans le client web : ce que l'API fournit déjà, ce qui manque encore, les fichiers à créer et dans quel ordre.

Il a été établi le 07/12/2026 à partir de :
- `src/modules/referentiel/SPEC.md` (client) ;
- `delibera-core-api/src/main/java/com/delibera/referentiel/` (`SPEC.md`, `README.md`, contrôleurs et DTO présents sur `origin/main` et `origin/develop`) ;
- `AGENT.md` ;
- le code existant du module `securite`, qui sert de modèle.

> Avant de coder, relisez le `SPEC.md` du module et le Swagger (`/swagger-ui.html`). **Le Swagger prime** sur tout ce qui est écrit ici.

---

## 1. État des lieux

| Côté | Ce qui existe | Ce qui manque |
| --- | --- | --- |
| **API** (`delibera-core-api`) | **Cycles et niveaux** : modèle, routes lecture et écriture, contrôle des boucles. Livré par `feature/referentiel-cycles-niveaux`, qui suit la décision 0002 de l'API. | Années, semestres, sessions, filières, spécialités, classes, UE, EC, maquettes (« À faire » dans le README de l'API). Pas de route `/referentiel/perimetres` : le client s'en passe (§ 7). |
| **Client** (ce dépôt) | `SPEC.md` du module ; route `ROUTES.referentiel` (`/referentiel`) ; entrée de menu (permission `REFERENTIEL_GERER`) ; page `src/app/(espace)/referentiel/page.tsx`, qui n'affiche que le cadre (`EspaceAVenir`). | Tout le reste : types, lectures, Server Functions, écrans, données fictives, tests. |
| **Maquettes** | Figma : [Écrans – Référentiel académique (CU01)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=163-31094) | Le déroulé de CU01 n'est pas validé (question ouverte 1). |

**Conséquence : l'intégration se fait en deux lots.**

- **Lot A (maintenant)** : onglet « Structure », limité aux cycles et aux niveaux. Il est branché sur la vraie API.
- **Lot B** : années, filières et spécialités, classes, catalogue des UE et des EC, maquette. Routes livrées par l'API le 08/12/2026 et branchées (§ 5).

---

## 2. Prérequis

1. `delibera-core-api` lancé en local sur `http://localhost:8080`, avec une version qui contient `CycleController` et `NiveauController`.
2. Dans `.env.local` : `DELIBERA_API_URL=http://localhost:8080`, ou `DELIBERA_SESSION_FICTIVE=true` pour travailler sans l'API.
3. Un compte d'école dont un rôle porte `REFERENTIEL_GERER`, par exemple l'administrateur d'école.
4. Le dépôt `delibera-ui` cloné à côté de celui-ci, pour la commande `pnpm ds:ajouter`.
5. Une branche `feature/referentiel-structure` créée depuis `develop`.

### Composants du design system à installer

Ces composants manquent dans `src/components/ui/` et existent dans le registre de `delibera-ui` :

```bash
pnpm ds:ajouter tabs combobox switch        # lot A
```

Lot B : rien à installer. Faute de `MultiSelect`, `DatePicker` et `Tree` dans le design system, le lot B utilise ce qui est déjà là : `Checkbox` (niveaux couverts, filières, spécialités), `DateField` (dates d'année et de session), cartes et `DataGrid` (structure).

Ceux-ci sont déjà installés : `data-grid`, `dialog`, `field`, `input-field`, `select`, `confirm-button`, `alert-dialog`, `badge`, `empty-state`, `sheet`, `toast`, `page-header`, `skeleton`.

Ne modifiez jamais `src/components/ui/` à la main.

---

## 3. Contrat de l'API disponible (lot A)

Toutes les routes sont préfixées par `/api/v1`. Le client les appelle sans ce préfixe : `lireApi("/cycles")`.

### 3.1 Routes

| Verbe | Route | Permission | Réponse | Erreurs |
| --- | --- | --- | --- | --- |
| GET | `/cycles` | authentifié | 200, page de `CycleResponse` | 401, 403 |
| GET | `/cycles/{id}` | authentifié | 200, `CycleResponse` | 401, 403, 404 |
| POST | `/cycles` | `REFERENTIEL_GERER` | 201 + `Location`, `CycleResponse` | 400, 401, 403, 409 |
| PUT | `/cycles/{id}` | `REFERENTIEL_GERER` | 200, `CycleResponse` | 400, 401, 403, 404, 409 |
| GET | `/niveaux?cycleId=` | authentifié | 200, page de `NiveauResponse` | 401, 403 |
| GET | `/niveaux/{id}` | authentifié | 200, `NiveauResponse` | 401, 403, 404 |
| POST | `/niveaux` | `REFERENTIEL_GERER` | 201 + `Location`, `NiveauResponse` | 400, 401, 403, 404, 409, 422 |
| PUT | `/niveaux/{id}` | `REFERENTIEL_GERER` | 200, `NiveauResponse` | 400, 401, 403, 404, 409, 422 |

Il n'existe **pas de `DELETE`** pour les cycles et les niveaux. N'affichez donc pas d'action « Supprimer ».

### 3.2 Types TypeScript à écrire (`src/modules/referentiel/types.ts`)

Ils reprennent exactement les records Java :

```ts
/** CycleResponse (API) */
export type Cycle = { id: number; code: string; libelle: string };

/** NiveauResponse (API) */
export type Niveau = {
  id: number;
  code: string;
  numero: number;
  libelle: string;
  diplomant: boolean;
  cycleId: number;
  cycleCode: string;
  cycleLibelle: string;
  niveauSuivantId: number | null; // null : sortie de parcours
  niveauSuivantCode: string | null;
};

/** EnregistrerCycleRequest */
export type DonneesCycle = { code: string; libelle: string };

/** EnregistrerNiveauRequest */
export type DonneesNiveau = {
  code: string;
  numero: number;
  libelle: string;
  diplomant: boolean;
  cycleId: number;
  niveauSuivantId: number | null;
};
```

Les contraintes de validation de l'API sont à reproduire dans les schémas zod (`schemas.ts`) :
- `code` : obligatoire, 20 caractères au plus ;
- `libelle` : obligatoire, 150 caractères au plus ;
- `numero`, `diplomant` et `cycleId` : obligatoires.

### 3.3 Pagination : point à vérifier

Les listes renvoient un `Page<T>` de Spring Data et prennent les paramètres `page`, `size` et `sort`. Par défaut, la taille est de **20 éléments**.

- Pour charger toute la structure d'une école, appelez `lireApi<Page<Niveau>>("/niveaux", { parametres: { size: 200, sort: "numero" } })`. Une école compte au plus quelques dizaines de cycles et de niveaux.
- Le type `Page<T>` de `src/lib/api/client.ts` attend la forme `{ content, page: { size, number, totalElements, totalPages } }`. **Vérifiez dans le Swagger** que l'API (Spring Boot 4.1) renvoie bien cette forme et non l'ancienne forme « directe » (`totalElements` à la racine, `pageable`…). Si ce n'est pas le cas, corrigez-le d'abord dans l'API (`spring.data.web.pageable.serialization-mode`) plutôt que dans le client.

### 3.4 Codes d'erreur à traiter

| Code | Statut | Où l'afficher | Message (proposé) |
| --- | --- | --- | --- |
| `CODE_CYCLE_DEJA_UTILISE` | 409 | champ `code` du formulaire de cycle | « Ce code est déjà utilisé par un autre cycle. » |
| `CODE_NIVEAU_DEJA_UTILISE` | 409 | champ `code` du formulaire de niveau | « Ce code est déjà utilisé par un autre niveau. » |
| `NIVEAU_DEJA_PRECEDE` | 409 | champ `niveauSuivantId` | `detail` de l'API |
| `CHAINE_NIVEAUX_EN_BOUCLE` | 422 | champ `niveauSuivantId` | `detail` de l'API |
| `RESSOURCE_INTROUVABLE` | 404 | notification, puis rechargement | « Ce cycle ou ce niveau n'existe plus. » |
| violations (400) | 400 | sur chaque champ (`erreur.erreursParChamp`) | messages de l'API |
| `ACCES_REFUSE` | 403 | `AccesRefuse` (déjà géré par `ExigerPermission` / `error.tsx`) | — |

Pour les autres erreurs, procédez comme dans `securite/utilisateurs/actions.ts` (fonction `echec`) : affichez `erreur.messageUtilisateur`.

---

## 4. Fichiers à créer (lot A)

On suit la même organisation que `src/modules/securite/utilisateurs/`.

```
src/modules/referentiel/
├── SPEC.md                      (existe : mettre à jour la section 4 « Contrat de l'API »)
├── README.md                    écrans, appels, composants, tests (modèle : securite/README.md)
├── types.ts                     § 3.2
├── schemas.ts                   zod : schemaCycle, schemaNiveau
├── schemas.test.ts
├── serveur.ts                   "server-only" : lireCycles(), lireNiveaux(cycleId?)
├── actions.ts                   "use server" : enregistrerCycle(id|null, v), enregistrerNiveau(id|null, v)
├── actions.test.ts              API simulée : succès, 409 sur le champ, 422 boucle, 400
├── fictif.ts                    données en mémoire pour DELIBERA_SESSION_FICTIVE (SJI, SJM)
└── composants/
    ├── ecran-referentiel.tsx    PageHeader + Tabs (lot A : seul l'onglet « Structure » est actif)
    ├── onglet-structure.tsx     cycles à gauche, niveaux du cycle choisi à droite (DataGrid)
    ├── dialogue-cycle.tsx       Dialog + react-hook-form + zodResolver(schemaCycle)
    ├── dialogue-niveau.tsx      Dialog : code, numéro, libellé, Switch « diplômant », cycle, Combobox « niveau suivant »
    ├── dialogue-niveau.test.tsx
    └── chaine-niveaux.tsx       affichage Ing 1 → Ing 2 → … → Ing 5 (diplômant), données de l'API telles quelles
```

À modifier :

| Fichier | Changement |
| --- | --- |
| `src/app/(espace)/referentiel/page.tsx` | Remplacer `EspaceAVenir` par `ExigerPermission permissions={["REFERENTIEL_GERER"]}` sous `<Suspense>`, sur le modèle de `src/app/(espace)/roles/page.tsx`. L'onglet actif est lu dans `?onglet=` et le cycle ouvert dans `?cycle=<id>`, avec `valeurParametre`. |
| `src/modules/securite/utilisateurs/serveur.ts` | Voir § 7 (périmètres). |
| `README.md` (racine) | Ligne « Ce qui est en place ». |

### 4.1 Règles de mise en œuvre

Ces règles viennent d'`AGENT.md` et du `SPEC.md`.

- **Lecture** : Server Components `async` sous `<Suspense>`, qui appellent `lireCycles` et `lireNiveaux` (`lireApi`). Le navigateur n'appelle jamais `/api/v1` directement.
- **Écriture** : Server Functions (`appelerApi`), revalidées par zod, suivies de `revalidatePath(ROUTES.referentiel)`. Le résultat suit `{ ok: true } | { ok: false; message; erreurs? }`, comme `ResultatAction`.
- **Session fictive** : chaque fonction de `serveur.ts` et `actions.ts` commence par `if (config.sessionFictive) …`, sur le modèle de `utilisateurs/fictif.ts`, avec une mémoire stockée dans `globalThis`.
- **Aucune règle métier dans le client.**
  - Le choix du « niveau suivant » propose tous les niveaux de l'école, **y compris ceux d'autres cycles** (L3 → M1).
  - Le client ne cherche pas lui-même les boucles : c'est l'API qui renvoie `CHAINE_NIVEAUX_EN_BOUCLE`.
  - Le client peut retirer le niveau en cours d'édition de la liste (confort), mais rien de plus.
- **« Diplômant » est indépendant du niveau suivant.** Ne cochez rien automatiquement quand le niveau suivant est vide.
- **Pas d'`ecoleId`** dans les appels : l'école vient de la session.
- **Données fictives** : SJI (cycle `ING`, niveaux `ING1` à `ING5`, `ING5` diplômant), SJM (Licence → Master, `L3` diplômant avec `M1` comme suivant). Aucune donnée réelle.
- **Bouton « Nouveau »** : visible seulement avec `REFERENTIEL_GERER`. La lecture des routes est ouverte à tous, mais l'**écran** reste réservé à cette permission (menu et `ExigerPermission`).

### 4.2 Tests attendus (Vitest et Testing Library)

| Test | Vérifie |
| --- | --- |
| `schemas.test.ts` | code et libellé obligatoires, longueurs maximales (20 et 150), numéro entier |
| `actions.test.ts` | appel `POST /cycles` puis `PUT /cycles/{id}` ; `CODE_*_DEJA_UTILISE` renvoyé sur le champ `code` ; `CHAINE_NIVEAUX_EN_BOUCLE` sur `niveauSuivantId` ; 400 mappé par champ |
| `dialogue-niveau.test.tsx` | le Combobox « niveau suivant » propose les niveaux des autres cycles ; « diplômant » n'est pas coché d'office ; bouton désactivé tant que le formulaire est invalide |
| page (facultatif) | sans `REFERENTIEL_GERER` : écran « Accès non autorisé » |

Avant chaque push : `pnpm verifier`.

---

## 5. Lot B : années, filières, classes, catalogue, maquettes

**Livré par l'API le 08/12/2026** (`feature/referentiel-academique`, demande de fusion n° 17 de `delibera-core-api`, sur `develop`) et **branché** dans le client par `feature/referentiel-academique`. Le contrat réel (corps, réponses, codes d'erreur), ses écarts avec les propositions du 07/12/2026 et les réponses aux questions H sont dans `src/modules/referentiel/SPEC.md`, § 4.2 ; les appels et les erreurs traitées, dans le `README.md` du module.

| Onglet | Routes de l'API | Ce que fait le client |
| --- | --- | --- |
| **Années** | `GET/POST /annees-academiques`, `POST …/{id}/ouverture`, `/cloture`, `/archivage`, `GET/POST …/{id}/semestres`, `…/sessions-evaluation` | `Badge` de statut ; **`ConfirmButton`** pour clôturer et archiver ; rappel que l'import (M5) exige une année `OUVERTE` ; `DateField` pour les dates. Ni modification d'année, ni suppression de semestre ou de session : l'API n'en a pas. |
| **Structure** (suite) | `/filieres`, `PUT /filieres/{id}/niveaux`, `/specialites` | Niveaux couverts en cases à cocher, **limités aux niveaux du cycle de la filière** ; cycle d'une filière et filière d'une spécialité figés après la création. |
| **Classes** | `/classes?anneeId=` | Niveau, filière qui couvre ce niveau, spécialité éventuelle de cette filière ; année figée. |
| **Catalogue** | `/ues`, `/ecs` | `DataGrid` : code et libellé, triés à l'écran. |
| **Maquette** | `/maquettes?anneeId=` (GET, POST, PUT, DELETE) | Filières proposées = celles qui couvrent le niveau (**une maquette d'Ing 1 ne propose pas ISI**) ; crédits de l'UE **affichés tels que l'API les renvoie** ; pourcentages hors `RAT` **signalés** s'ils ne font pas 100, l'API refuse (`POURCENTAGES_INVALIDES`) ; `Sheet` pour les enseignements. `MAQUETTE_UTILISEE` (inscriptions) viendra avec M6. |

---

## 6. Tests d'acceptation du SPEC, par lot

| Test d'acceptation (SPEC client § 6) | Lot | Test automatisé |
| --- | --- | --- |
| Le choix des niveaux couverts par une filière ne propose que les niveaux de son cycle | B | `composants/dialogue-filiere.test.tsx` |
| Une maquette d'Ing 1 ne propose pas la filière ISI | B | `composants/editeur-maquette.test.tsx`, `libelles.test.ts` |
| Les crédits d'une UE affichés sont ceux renvoyés par l'API | B | `composants/onglet-maquettes.test.tsx` |
| Clôturer une année demande une confirmation | B | `composants/onglet-annees.test.tsx` |
| Une année clôturée n'offre plus d'ajout ; les pourcentages ≠ 100 sont signalés sans bloquer | B | `onglet-annees.test.tsx`, `onglet-maquettes.test.tsx`, `editeur-maquette.test.tsx` |

Le lot A n'a pas de test d'acceptation dans le SPEC. Ajoutez-y ceux du § 4.2 et mettez à jour le SPEC en conséquence.

---

## 7. Dépendance avec M1 : `/referentiel/perimetres`

L'écran « Utilisateurs » (`src/modules/securite/utilisateurs/serveur.ts`, `lireOptionsAffectation`) appelle `GET /referentiel/perimetres`. **Cette route n'existe pas dans l'API** : aucun contrôleur ne l'expose. Hors session fictive, l'écran « Utilisateurs » échoue donc.

Deux solutions, à trancher avec l'équipe backend :
1. l'API ajoute `GET /referentiel/perimetres`, qui renvoie cycles et niveaux sous la forme `PerimetreAttribuable` (le client ne change pas) ;
2. **[Proposition]** le client construit les périmètres à partir de `GET /cycles` et `GET /niveaux`, déjà livrés, en réutilisant `lireCycles` et `lireNiveaux` du module `referentiel`.

L'option 2 débloque M1 tout de suite. Elle est cohérente avec la décision 0002 de l'API (« cycles et niveaux pour alimenter les périmètres de M1 »).

**Décision (08/12/2026) : option 2.** `lireOptionsAffectation` appelle `lireCycles` et `lireNiveaux`, puis `versPerimetres` (`securite/utilisateurs/libelles.ts`) donne les cycles, puis les niveaux regroupés par cycle. Un niveau est nommé « niveau · cycle », comme le `perimetreLibelle` des affectations renvoyées par l'API. Si l'API ajoute un jour une route dédiée, seul `lireOptionsAffectation` change.

---

## 8. Questions ouvertes à poser avant de coder

1. **Déroulé de CU01 et organisation des onglets** (SPEC client, question 1) : les maquettes Figma tranchent-elles ?
2. **Un niveau peut-il mener à deux niveaux ?** (question 2) Le modèle actuel n'en permet qu'un (0..1). Le formulaire suit l'API : un seul niveau suivant.
3. **Forme JSON des pages** (§ 3.3).
4. ~~**`/referentiel/perimetres`** (§ 7).~~ Tranché le 08/12/2026 : le client construit la liste (option 2).
5. **Messages des codes 409 et 422** : les textes du § 3.4 sont des propositions.

Notez chaque réponse dans la section « Questions ouvertes » de `src/modules/referentiel/SPEC.md`.

---

## 9. Liste de contrôle

**Lot A : cycles et niveaux** (état au 07/12/2026)
- [x] Branche `feature/referentiel-structure` depuis `develop`
- [x] `tabs`, `combobox` (+ `command`, dépendance `cmdk`), `switch` installés depuis la registry locale de `delibera-ui` (la CLI plantait faute de mémoire)
- [x] Forme des pages : le client ne lit que `content`, présent dans les deux sérialisations de Spring Data ; plus de blocage (§ 3.3)
- [x] `types.ts`, `schemas.ts` (+ tests). Le formulaire garde des chaînes ; `versDonneesNiveau` produit le corps de la requête (le `FormField` du design system n'accepte pas de schéma qui transforme les types)
- [x] `fictif.ts` (une école inventée : Cycle Ingénieur, Licence dont le L3 mène au Master, Master)
- [x] `serveur.ts` (`lireCycles`, `lireNiveaux`)
- [x] `actions.ts` (`enregistrerCycle`, `enregistrerNiveau`) + `actions.test.ts`
- [x] Composants : écran à onglets, onglet Structure (parcours affichés dans la carte du cycle), dialogues cycle et niveau
- [x] `src/app/(espace)/referentiel/page.tsx` branché (`ExigerPermission`, `Suspense`)
- [ ] Testé dans le navigateur avec la session fictive **et** avec l'API locale (création, modification, code en double, boucle) : pas encore fait, le poste de développement manquait de mémoire
- [x] Décision prise pour `/referentiel/perimetres` (§ 7) : option 2, `lireOptionsAffectation` adapté (`fix/securite-perimetres`)
- [x] `SPEC.md` (contrat réel), `README.md` du module, `README.md` racine mis à jour
- [x] Types, lint, Prettier et tests (218) au vert
- [ ] PR vers `develop`

**Lot B : années, filières, classes, catalogue, maquettes** (état au 08/12/2026, branche `feature/referentiel-academique` depuis `origin/develop`)
- [x] Contrat réel relevé dans l'API (PR n° 17) et reporté dans `SPEC.md` § 4.2 (écarts, réponses aux questions H)
- [x] `types.ts`, `schemas.ts`, `serveur.ts`, `actions.ts`, `fictif.ts`, `libelles.ts` étendus (+ tests)
- [x] Années : création, transitions, semestres, sessions
- [x] Filières et spécialités (onglet Structure)
- [x] Classes
- [x] Catalogue UE et EC
- [x] Maquette (éditeur en `Sheet`, suppression)
- [x] Types, lint, Prettier et tests au vert
- [ ] Testé dans le navigateur avec la session fictive **et** avec l'API locale
- [ ] PR vers `develop`

# M6 et M7 – Délibération et jury : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU04 à CU08, CU14, CU17), cahier de conception (version en ligne de fin novembre 2026 : §6.3, tableau 8 « Tableau de bord de la délibération » et « Dossier étudiant et décision », maquettes 1 et 2, algorithmes A6 et A7), `SPEC.md` des modules `deliberation` et `calcul` de `delibera-core-api`, Project Scope (états, T01 à T10).
> **Maquettes Figma** : [Écrans – Suivi de la délibération](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=26-2) · [Écrans – Dossiers étudiants](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=116-9665) · [Écrans – Préparation et clôture de la délibération](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=131-17412) · [Écrans – Composition des jurys (CU17)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=163-29647) · [Réclamations (section « Procès-verbaux, réclamations et règles de passage »)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=138-24000) · [Écrans – Délibérations précédentes](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=200-33948) · [Écrans – Sélecteur de délibération](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=215-40903).
> **Prototype Figma** : [suivi → dossier → décision → clôture → PV](https://www.figma.com/proto/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=26-3&starting-point-node-id=26%3A3).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

C'est l'espace central de la plateforme : créer une délibération et lancer la pré-délibération, composer le jury, présenter les propositions et les cas critiques, recueillir les décisions et les relèvements du jury, valider et clôturer, traiter les réclamations. **La plateforme propose, le jury décide.** M6 (calcul) n'a pas d'écran : ses résultats (situations, options de relèvement, UE prioritaires) s'affichent ici.

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Liste des délibérations | `/deliberations` | CU04 | `DOSSIER_CONSULTER`, `PREDELIB_LANCER`, `JURY_CONSTITUER` ou membre d'un jury | `PageHeader`, `DataGrid`, `Badge` (statut), `Button` |
| Sélecteur de délibération [Proposition] | barre latérale de l'espace (`AppShell`), groupe « Délibération » | CU04 (consultation) | même accès que la liste | `Combobox` (recherche, groupes par année), `Badge` (statut), `EmptyState`, `Skeleton` |
| Nouvelle délibération | `/deliberations/nouvelle` | CU04 | `PREDELIB_LANCER` | `Combobox` (année, niveau), `Card` (paramètres et règles actifs) |
| Tableau de bord (maquette 1) | `/deliberations/[id]` | CU04, CU05, CU08 | `DOSSIER_CONSULTER` ou jury de cette délibération | `AppShell`, `PageHeader` + `Breadcrumb`, `Filter`, `SelectMenu`, `StatCard` par état, `DataGrid` + `DecisionBadge`, `PageActions`, `ConfirmButton` |
| Dossier étudiant et décision (maquette 2) | `/deliberations/[id]/dossiers/[situationId]` (page dédiée, décidé le 21/12/2026) | CU05, CU06 | consulter : `DOSSIER_CONSULTER` ; statuer : `DOSSIER_STATUER` sur cette délibération | `Sheet`, `CreditGauge`, `Collapsible`, `Alert` (options de relèvement), `DecisionRadioGroup`, `MultiSelect`, `Field` + `Textarea` (motif) |
| Composition du jury | `/deliberations/[id]/jury` | CU17 | `JURY_CONSTITUER` | `DataGrid`, `Combobox`, `Dialog` |
| Saisie des rattrapages et réclamations | `/deliberations/[id]/reclamations` | CU14 | `RECLAMATION_TRAITER` ; réouverture : président | `DataGrid`, `Sheet`, `Textarea`, `Timeline` |
| Délibérations précédentes | `/deliberations-precedentes` | Consultation | `DOSSIER_CONSULTER` (droits de jury seuls : ses délibérations) | `Select`, `Combobox`, `FilterSearch`, `Alert`, `DataGrid` groupé par année, `Badge` |
| Délibération précédente | `/deliberations-precedentes/[id]` | Consultation | Idem | `StatCard`, `Tabs` (décisions et motifs, procès-verbaux et listes, historique), `DataGrid` + `DecisionBadge`, `Sheet` (dossier), `ToggleGroup` (versions), `Timeline` |

Maquettes : Figma, sections « Écrans – Délibérations précédentes » et « Sélecteur de délibération ».

## 3. Comportement attendu

### 3.1. Liste et création (CU04)
- Une ligne par délibération : année, niveau, statut (`EN_PREPARATION`, `PRE_DELIBEREE`, `EN_SEANCE`, `CLOTUREE`, `ROUVERTE`), date, qualité de l'utilisateur dans le jury s'il y siège.
- Un membre de jury ne voit que les délibérations de ses jurys (filtrage par l'API).
- Création : année et niveau ; le système affiche **les paramètres et les règles actifs** (versions, seuils limites des conditions dérogeables) et le nombre d'inscrits avant le lancement.
- « Lancer la pré-délibération » : action longue (jusqu'à 30 s pour 500 étudiants, BNF06) avec indicateur de progression ; relance possible (nouvelle version des situations).
- Erreurs : `AUCUN_PARAMETRE_ACTIF` ; dossiers bloqués faute de règle ; dossiers « incomplets ».

### 3.2. Tableau de bord (maquette 1, CU05)
- Fil d'Ariane : école › année › délibération.
- Indicateurs par état (`StatCard` cliquables, qui filtrent le tableau) : ADMIS, ADMIS APRÈS RATTRAPAGE, À DÉLIBÉRER, SOUS CONDITION, AJOURNÉ, BLOQUÉ POUR DETTE.
- Filtres : filière, état, matricule ; tri par écart au seuil.
- Tableau des propositions : matricule, nom, filière, crédits annuels et cumulés, règle appliquée, seuil, seuil limite, écart, proposition, décision du jury s'il y en a une (`DecisionBadge`). Pagination par 50.
- **Le seuil limite s'affiche, il ne se saisit pas** : il appartient à la condition de la règle de passage, figée sur la délibération. La maquette 1 de la copie v1.2 (« seuil limite fixé par le président ») est **dépassée**.
- Décision en lot (BF12) : sélection multiple des propositions `ADMIS` à confirmer **[Proposition : route de décision en lot, question ouverte 3 de l'API]**.
- Actions principales en bas à droite : « Ouvrir la séance » **[Proposition]**, « Valider et clôturer » (président, `ConfirmButton` qui rappelle que la délibération devient non modifiable).

### 3.3. Dossier étudiant et décision (maquette 2, CU05 et CU06)
- Situation : crédits annuels et cumulés, dettes, `CreditGauge` (seuil et seuil limite de la règle), règle appliquée avec la condition en échec.
- EC non validés (`Collapsible`) : note retenue (« 8,50 »), crédits.
- **Options de relèvement** (algorithme A6, calculées par l'API) : EC, note actuelle, note cible, points ajoutés, crédits obtenus ; classées. Aucune option : le dossier est signalé.
- **UE prioritaires** pour le rattrapage (algorithme A7).
- Décision (`DecisionRadioGroup`) : `ADMIS`, `AJOURNE`, `SOUS_CONDITION` ; aucune présélection, jamais `SOUS_CONDITION` par défaut.
  - `SOUS_CONDITION` : sélection obligatoire des **UE exigées** parmi les UE non validées (`MultiSelect`), UE prioritaires proposées en premier.
  - Avec relèvement : choix d'une option, puis recalcul (nouvelle version de la situation) ; l'ancienne version reste consultable.
  - **Motif obligatoire** (astérisque), pour toute décision et tout relèvement.
- Le `verrou` de la situation est renvoyé avec la décision. **409 `MODIFICATION_CONCURRENTE`** : message « Le dossier a été modifié par quelqu'un d'autre », rechargement du dossier, saisie du motif conservée si possible.
- Délibération clôturée : dossier en lecture seule.

### 3.4. Composition du jury (CU17)
- Exactement **un président** et **au moins un membre**, parmi les comptes actifs de l'école. Refus `JURY_INVALIDE`.
- Composition figée après clôture (sauf réouverture).

### 3.5. Validation et clôture (CU08)
- Si des dossiers `A_DELIBERER` restent sans décision : l'API répond `DOSSIERS_EN_ATTENTE` avec la liste ; le client les affiche et permet d'y aller.
- Après clôture : génération du PV et des listes (M8), lien vers les documents.

### 3.6. Réclamations et réouverture (CU14)
- Enregistrement : étudiant, EC ou décision contestée, objet, motif ; délai vérifié par l'API (`RECLAMATION_HORS_DELAI`).
- Réouverture demandée par le gestionnaire, **autorisée par le président** (`REOUVERTURE_AUTORISER`), avec motif ; historique en `Timeline`.

### 3.7. Délibérations précédentes (lecture seule) [Proposition]
- Liste des délibérations clôturées, groupées par année (année ouverte, clôturée, archivée ; une année archivée est repliée). Colonnes : délibération, clôture, président du jury, délibérés, admis, version du PV, statut. Filtres : année, cycle, niveau, président ; recherche. Pas de filtre par session : une délibération couvre la session normale et le rattrapage.
- Consultation : rappel de lecture seule (et de la dernière réouverture s'il y en a eu une), indicateurs par décision ; onglet « Décisions et motifs » (proposition, décision du jury, motif, version de la situation) ; onglet « Procès-verbaux et listes » (PV en vigueur, versions antérieures conservées, listes et relevés) ; onglet « Historique ».
- Dossier (`Sheet`) : choix de la version de la situation (`ToggleGroup`), situation de la version choisie, changement depuis la version précédente, historique des versions et des décisions ; relevé de situation en PDF.
- Aucune action de modification : une correction passe par une réclamation et une réouverture de la délibération (section 3.6).

### 3.8. Sélecteur de délibération (barre latérale) [Proposition]
- En haut du groupe « Délibération » de la barre latérale : la délibération courante (« Ing 1 · 2025-2026 »). C'est celle de l'adresse (`/deliberations/[id]/…`) ; ailleurs, la dernière ouverte par l'utilisateur, sinon la plus récente de ses délibérations en cours.
- Liste ouverte : délibérations des années ouvertes et clôturées, groupées par année (« 2025-2026 · année ouverte », « 2024-2025 · année clôturée »), la plus récente d'abord. Chaque option donne le niveau et le cycle, le statut (`Badge`) et la qualité de l'utilisateur dans le jury (« vous présidez le jury ») ; la délibération courante est cochée. Les délibérations clôturées d'une année clôturée peuvent être repliées en une ligne (« Ing 2 à Ing 5 · 4 délibérations clôturées »).
- Pied de liste : une délibération couvre la session normale et le rattrapage (pas de regroupement par session) ; les années archivées sont dans « Délibérations précédentes ».
- Recherche (« Rechercher une délibération ») sur le niveau, le cycle et l'année, dans la liste déjà chargée, avec le nombre de résultats ; navigation au clavier (flèches, Entrée).
- Aucune délibération : le sélecteur affiche « Aucune délibération » ; la liste, « Aucune délibération disponible » et ce qu'on y verra (délibérations du périmètre et des jurys où l'on est désigné). L'accueil de l'espace montre un `EmptyState` avec, selon les permissions, « Créer une délibération » (`PREDELIB_LANCER`) et « Importer des notes » (`DONNEES_IMPORTER`).
- Changement de délibération : le même écran (suivi, dossiers, rattrapage…) s'ouvre pour la délibération choisie, avec ses filtres par défaut ; `Skeleton` pendant le chargement, compteurs du menu masqués jusqu'à la réponse.

## 4. Contrat de l'API

Routes codées dans l'API (`DeliberationController`, `DossierController`, `ClotureController`, `ReclamationController`). La liste des situations n'est ni paginée ni filtrée par filière : filtres et pagination se font à l'écran. Le tableau ci-dessous date d'avant l'API ; le README du module tient la liste des routes effectivement appelées.

| Verbe | Route | Usage |
| --- | --- | --- |
| GET, POST | `/deliberations` | Liste, création |
| GET | `/deliberations/{id}` | En-tête, statut, paramètres et règles figés |
| PUT | `/deliberations/{id}/jury` | Composition du jury |
| POST | `/deliberations/{id}/pre-deliberation` | Lancer le calcul (A1) |
| POST | `/deliberations/{id}/seance` | Ouvrir la séance (permission à préciser) |
| GET | `/deliberations/{id}/situations?etat=&filiere=&ecart=` | Tableau de bord (paginé) |
| GET | `/deliberations/{id}/cas-critiques` | Dossiers `A_DELIBERER` |
| GET | `/situations/{id}` | Dossier, versions, options de relèvement, UE prioritaires |
| GET | `/situations/{id}/versions/{numero}` | Version antérieure d'une situation (lecture seule) |
| GET | `/deliberations?statut=CLOTUREE&anneeId=&cycleId=&niveauId=&presidentId=` | Délibérations précédentes |
| GET | `/deliberations?anneeStatut=OUVERTE,CLOTUREE` | Sélecteur de délibération |
| GET | `/deliberations/{id}/proces-verbaux` | PV et versions (module `documents`) |
| POST | `/propositions/{id}/decision` | Décision, avec `verrou` |
| POST | `/resultats-ec/{id}/relevement` | Relèvement, avec `verrou` de la situation |
| POST | `/deliberations/{id}/validation` | Valider et clôturer |
| POST | `/deliberations/{id}/publication` | Publier (permission à préciser) |
| GET, POST | `/deliberations/{id}/reclamations` | Réclamations |
| POST | `/reclamations/{id}/cloture` | Clore une réclamation |
| POST | `/deliberations/{id}/reouverture` | Réouverture (président) |

Lectures au chargement : `serveur.ts` ; tableau de bord et dossier (données vivantes en séance) : `hooks/` avec TanStack Query (`staleTime` court, rafraîchissement au retour sur l'onglet), clés `["deliberation", id, …]`, invalidées après chaque décision.

## 5. Erreurs à gérer

| Code | Statut | Affichage |
| --- | --- | --- |
| `MODIFICATION_CONCURRENTE` | 409 | Message, rechargement du dossier |
| `MOTIF_OBLIGATOIRE` | 422 | Erreur sur le champ motif |
| `UE_EXIGEES_INCOHERENTES` | 422 | Erreur sur les UE exigées |
| `DELIBERATION_NON_MODIFIABLE` | 422 | Passage en lecture seule |
| `DOSSIERS_EN_ATTENTE` | 422 | Liste des dossiers à trancher |
| `JURY_INVALIDE` | 422 | Erreur sur la composition |
| `AUCUN_PARAMETRE_ACTIF` | 422 | Message avec lien vers les paramètres (M4) |
| `RECLAMATION_HORS_DELAI` | 422 | Message, réclamation enregistrée close |

## 6. Tests d'acceptation (interface)

Données fictives tirées des scénarios du Project Scope :
- T03 : un dossier à 42 crédits pour un seuil de 45 et un seuil limite de 42 apparaît « À DÉLIBÉRER », avec l'écart de 3 crédits et ses options de relèvement.
- T04 : après un relèvement, le dossier affiche la nouvelle version « ADMIS » et l'ancienne reste consultable.
- T07 : un dossier « BLOQUÉ POUR DETTE » n'offre aucune option de relèvement et affiche la condition non dérogeable.
- Le bouton « Statuer » n'existe que pour un membre du jury de **cette** délibération.
- `SOUS_CONDITION` sans UE exigées ou sans motif : envoi impossible, erreur sur le champ.
- Une réponse 409 recharge le dossier et affiche le message de conflit.
- Une délibération clôturée n'offre plus aucune action de modification.
- « Valider et clôturer » n'apparaît que pour le président et demande une confirmation.
- Délibérations précédentes : aucune action de modification ; un membre de jury ne voit que ses délibérations ; changer de version dans le dossier affiche la situation de cette version.
- Sélecteur de délibération : un membre de jury n'y voit que les délibérations de ses jurys ; aucune délibération d'une année archivée ; changer de délibération rouvre le même écran pour la délibération choisie.

## 7. Questions ouvertes

1. ~~Qui ouvre la séance ?~~ Le président du jury (`DELIB_VALIDER`) ou le gestionnaire (`PREDELIB_LANCER`), décision 0019 de l'API.
2. ~~Qui publie les résultats ?~~ `PV_GENERER`, décision 0019 de l'API.
3. ~~Décision en lot~~ : `POST /deliberations/{id}/decisions`, propositions confirmées avec un motif commun, jamais `A_DELIBERER` (décision 0019 de l'API).
4. ~~Plusieurs délibérations par niveau et par année ?~~ Une seule (décision 0019 de l'API).
5. ~~Dossier étudiant : page ou panneau ?~~ Page dédiée (21/12/2026, fiche 0011).
6. Sélecteur de délibération (§ 3.8) et délibérations précédentes (§ 3.7) : reportés après M8 (21/12/2026).

# M8 – Documents et statistiques : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU09, CU10, BF13, BF14), cahier de conception (version en ligne de fin novembre 2026 : tableau 8, « Console » et statistiques), `SPEC.md` du module `documents` de `delibera-core-api`, maquettes Figma (section « Modèles des documents générés (PDF A4 et XLSX) »).
> **Maquettes Figma** : [Procès-verbaux (section « Procès-verbaux, réclamations et règles de passage »)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=137-23086) · [Écrans – Statistiques](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=75-2798) · [Modèles des documents générés (PDF A4 et XLSX)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=222-43459).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Donner accès aux documents produits par l'API (procès-verbaux au modèle de chaque école, listes par décision, relevés de situation) et aux statistiques. Le client **ne génère aucun document** : il les demande à l'API et les télécharge.

## 2. Écrans

| Écran | Route du client [Proposition] | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Documents d'une délibération | onglet de `/deliberations/[id]` (« PV et listes ») | CU09 | `PV_GENERER` (président : sa délibération) ou `DOSSIER_CONSULTER` (lecture) | `DataGrid`, `Button`, `ConfirmButton` (signature) |
| Relevé de situation | bouton du dossier étudiant (M7) | CU09 | `DOSSIER_CONSULTER` | `Button` |
| Statistiques | `/statistiques` | CU10 | `STATS_CONSULTER` | `StatCard`, `Chart`, `DataGrid`, `SelectMenu` (année, niveau, filière) |

## 3. Comportement attendu

- **PV** : liste des PV d'une délibération (numéro, version, date, signé ou non, signataire, empreinte du fichier) ; l'ancien PV reste visible après une réouverture, sous le même numéro avec sa version **[Proposition]**. Téléchargement par un lien (`api.url("/proces-verbaux/{id}/fichier")`). « Enregistrer la signature » : président de la délibération, après signature sur place, avec confirmation.
- **Listes** par décision (`ADMIS`, `ADMIS_APRES_RATTRAPAGE`, `SOUS_CONDITION`, `AJOURNE`, `BLOQUE_POUR_DETTE`), en PDF et XLSX, dès la clôture. La liste des admis réunit `ADMIS` et `ADMIS_APRES_RATTRAPAGE` **[Proposition]**.
- **Relevé de situation** : PDF de la version de la situation affichée dans le dossier (`?version=` pour une version antérieure) **[Proposition]**.
- **Statistiques** : taux d'admission et répartition des résultats retenus par niveau, filière et année, avec filtres ; export XLSX des filtres en cours (feuilles « Synthèse », « Par niveau », « Par filière », et « Décisions du jury » avec `DOSSIER_CONSULTER`) **[Proposition]**. Sur une délibération en cours, la mention **« provisoire »** est affichée.
- **Contenu des documents** : décrit dans le `SPEC.md` de l'API (section « Modèles des documents ») et maquetté dans Figma ; le client n'en fait aucune mise en page.
- Graphiques : composant `Chart` du design system, couleurs des états identiques à `DecisionBadge` ; chaque graphique a aussi sa lecture en tableau (accessibilité).

## 4. Contrat de l'API

| Verbe | Route | Usage |
| --- | --- | --- |
| POST, GET | `/deliberations/{id}/proces-verbaux` | Générer, lister |
| GET | `/proces-verbaux/{id}/fichier` | PDF |
| POST | `/proces-verbaux/{id}/signature` | Signature (président) |
| GET | `/deliberations/{id}/listes?etat=&format=pdf\|xlsx` | Listes |
| GET | `/situations/{id}/releve?version=` | Relevé PDF |
| GET | `/statistiques?anneeId=&niveauId=&filiereId=` | Statistiques |
| GET | `/statistiques/export?anneeId=&niveauId=&filiereId=` | Export XLSX |

Toutes **[Proposition]** tant qu'elles ne sont pas dans le Swagger. Les fichiers passent par le relais en flux, avec `content-disposition`.

## 5. Tests d'acceptation (interface)

- Les liens de téléchargement pointent vers `/app/api/v1/…` (relais), jamais vers `/api/v1` directement.
- « Enregistrer la signature » n'apparaît que pour le président de cette délibération.
- Les statistiques d'une délibération en cours portent la mention « provisoire ».

## 6. Questions ouvertes

1. Déroulés de CU09 et CU10 à valider (le cahier d'analyse ne les détaille pas).
2. Modèles officiels de PV de SJI et de SJM (R7) ; en attendant, les maquettes Figma servent de modèle par défaut.
3. Format du numéro de PV, et signalement des admissions par décision du jury sur la liste des admis : questions 2 et 5 du `SPEC.md` de l'API.

# M8 – Documents et statistiques – client web

Voir `SPEC.md` et la fiche `docs/decisions/0012-documents-ecarts-maquette.md`.

## Écrans

| Écran | Adresse | Accès (confort ; l'API décide, A8) | État |
| --- | --- | --- | --- |
| Procès-verbaux | `/deliberations/[id]/proces-verbaux` | consulter : `PV_GENERER`, `DOSSIER_CONSULTER` ou jury ; générer et listes : `PV_GENERER` ; signer : président du jury | lot 1, fait |
| Relevé de situation | bouton « Relevé (PDF) » du dossier (M7) | `DOSSIER_CONSULTER` ou jury | lot 1, fait |
| Statistiques (vue d'ensemble) | `/statistiques?anneeId=&niveauId=&filiereId=` | `STATS_CONSULTER` ou jury | lot 2, fait |
| Statistiques : UE et rattrapage, décisions du jury | `/statistiques?vue=rattrapage`, `/statistiques?vue=jury` (mêmes filtres) | `STATS_CONSULTER` ou jury | fait (décision 0031 de l'API) |

## Appels (lot 1)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/deliberations/{id}/proces-verbaux` | `serveur.ts` | 403 : message à la place de l'écran |
| POST | `/deliberations/{id}/proces-verbaux` | `actions.ts` | 422 `PV_DEJA_SIGNE`, `TRANSITION_INTERDITE` (détail de l'API) ; 409 `PV_EN_COURS` |
| POST | `/proces-verbaux/{id}/signature` | `actions.ts` | 422 `PV_NON_SIGNABLE` (détail) ; 409 `PV_ALTERE`, `MODIFICATION_CONCURRENTE` |
| GET | `/proces-verbaux/{id}/fichier` | lien et aperçu (relais) | réponse vide : aperçu remplacé par un message |
| GET | `/deliberations/{id}/listes?etat=&format=` | liens (relais) | — |
| GET | `/situations/{id}/releve?version=` | lien du dossier (relais) | — |

## Appels (lot 2)

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/statistiques?anneeId=&niveauId=&filiereId=` | `serveur.ts` | 403 (aucune délibération accessible) : message à la place de l'écran |
| GET | `/statistiques/rattrapage?…`, `/statistiques/jury?…` | `serveur.ts` | 403 : même message que la vue d'ensemble |
| GET | `/statistiques/export?…` | lien « Exporter (XLSX) » (relais) | — |

Les filtres s'appuient sur les lectures du référentiel (`/annees-academiques`, `/niveaux`, `/filieres`). `statistiques.ts` lit les filtres de l'adresse et regroupe les lignes par année et par filière.

## Session fictive

`fictif.ts` joue les PV en mémoire (Ing 1 2025-2026 : version 1 signée ; projet hors séance ; signature de la dernière version si les résultats n'ont pas changé) et sert, par le relais, des fichiers d'exemple écrits par `formats-fictifs.ts` (PDF texte d'une page aux colonnes alignées, dont la dernière ligne signale ce qui ne tient pas ; XLSX sans compression), marqués « Document fictif ». `fictif-statistiques.ts` calcule les statistiques comme l'API sur les délibérations fictives lancées et sert l'export XLSX ; pour l'onglet « UE et rattrapage », le rattrapage y est simulé (admis après rattrapage et une inscription sur quatre, dans leur première UE non validée).

## Tests

| Fichier | Vérifie |
| --- | --- |
| `fictif.test.ts` | PV signé initial ; refus avant pré-délibération ; projet non signable ; signature de la dernière version seulement, refusée si les résultats ont changé ; réouverture ; fichiers PDF/XLSX du relais, listes indisponibles avant la clôture ; colonnes du PDF et coupure signalée |
| `actions.test.ts` | routes ; détail de `PV_DEJA_SIGNE` et `PV_NON_SIGNABLE` ; `PV_EN_COURS` ; identifiant invalide |
| `statistiques.test.ts` | taux à une décimale ; filtres et onglet de l'adresse ; regroupements par année et par filière |
| `fictif-statistiques.test.ts` | délibérations lancées seulement ; dossiers à délibérer hors délibérés ; filtres ; export XLSX par le relais ; onglets rattrapage et jury |
| `composants/ecran-statistiques.test.tsx` | indicateurs, répartition, synthèse par filière ; export et filtres dans l'adresse ; onglets qui gardent les filtres ; chiffres provisoires, plusieurs années ; refus et sélection vide |
| `composants/vues-statistiques.test.tsx` | UE et rattrapage : indicateurs, issue, avant/après, dix UE, situations non renseignées ; décisions du jury : cas, nature des modifications, seuils |
| `composants/ecran-proces-verbaux.test.tsx` | liens par le relais ; signature réservée au président, confirmée ; projet non signable ; listes après la clôture ; consultation seule |

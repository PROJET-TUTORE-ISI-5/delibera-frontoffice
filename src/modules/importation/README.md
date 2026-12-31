# M5 – Import des données – client web

Spécifications : [SPEC.md](SPEC.md). Écarts avec la maquette Figma : [fiche 0010](../../../docs/decisions/0010-import-ecarts-maquette.md).

## Écrans

| Écran | Adresse | Accès | Contenu | État | Branche |
| --- | --- | --- | --- | --- | --- |
| Import en quatre étapes | `/import` (`?type=NOTES_RATTRAPAGE` pour le rattrapage) | `DONNEES_IMPORTER` ; `RATTRAPAGE_SAISIR` pour les notes de rattrapage | type et année ouverte ; fichier ; contrôle (synthèse, anomalies, premières lignes, correspondance des colonnes) ; validation ; rapport. Panneau « Derniers imports » | fait, branché sur l'API | `feature/importation-assistant` |
| Historique des imports | `/import/historique?page=` | `DONNEES_IMPORTER` ou `RATTRAPAGE_SAISIR` | imports des types permis, les plus récents d'abord | fait, branché sur l'API | idem |
| Saisie ou correction d'une note | dossier de l'étudiant (M7) | `NOTE_SAISIR` | — | à faire avec M7 | — |

## Appels

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| POST | `/imports` (multipart `fichier`, `type`, `anneeId`) | `api.ts` (`api.televerser`, relais en flux) | 413, 422 `ANNEE_NON_OUVERTE`, `FORMAT_NON_RECONNU`, `FICHIER_ILLISIBLE`, `FICHIER_VIDE`, `ENTETES_INVALIDES`, 502 |
| POST | `/imports/{id}/validation` (`correspondance`, `lignesExclues`) | `api.ts` | 404 (aperçu expiré : téléverser à nouveau, en gardant type et année), 409 `IMPORT_DEJA_VALIDE`, 422 |
| GET | `/imports?page=&size=&sort=dateImport,desc` | `serveur.ts` | 403 (contrôle de permission avant la lecture) |
| GET | `/imports/modeles/{type}?format=XLSX\|CSV` | lien (`api.url`) | — |

Messages : `erreurs.ts`. Le client ne contrôle aucune ligne : `selection.ts` ne fait que compter, à partir de l'aperçu, les lignes à importer (une ligne en anomalie n'est jamais importée ni recomptée parmi les exclues).

## Session fictive

`fictif.ts` joue l'API (aperçu sans lire le fichier, deux anomalies, validation, historique), en mémoire. Il n'est pas `server-only` : en session fictive, le relais n'atteint pas l'API, et l'assistant l'appelle directement depuis le navigateur (`fictif` passé par la page). Matricules et noms inventés.

Limite : l'assistant garde ses imports fictifs dans la mémoire du navigateur, l'historique et le panneau « Derniers imports » lisent celle du serveur. Un import fait en session fictive n'apparaît donc pas dans l'historique ; avec l'API, il y apparaît.

## Tests

| Fichier | Vérifie |
| --- | --- |
| `selection.test.ts` | numéros saisis et plages, lignes refusées ; synthèse sans double compte ; correspondance modifiée ; échéance UTC de l'aperçu |
| `api.test.ts` | multipart vers `/imports` ; corps de la validation ; lien du modèle ; API fictive ; messages (aperçu expiré, année non ouverte, 413) |
| `composants/assistant-import.test.tsx` | types permis ; aucune année ouverte ; comptes avec exclusions ; rien n'est importé avant l'étape 4 ; correction d'une cellule en place (un seul envoi, aperçu recontrôlé) ; fichier déjà importé ; aperçu expiré repris sans perdre type et année |

## Questions ouvertes

Voir SPEC.md § 7 : note de rattrapage sur un EC déjà validé (non signalée par l'API), emplacement de la saisie manuelle.

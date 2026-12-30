# M5 – Import : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU03, CU07), cahier de conception (version en ligne de fin novembre 2026 : §2.2 « Fichiers d'import », tableau 8 « Import des données », maquette 3), `SPEC.md` du module `importation` de `delibera-core-api`, décision 0009 de l'API (18/12/2026).
> **Maquettes Figma** : [Écrans – Import des données](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=122-14419) · [Rattrapage – saisie des notes (section « Préparation et clôture »)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=133-18472).
> **Prototype Figma** : [import des notes → pré-délibération](https://www.figma.com/proto/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=122-14421&starting-point-node-id=122%3A14421).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Seule porte d'entrée des données (BNF11) : le gestionnaire téléverse des fichiers Excel (`.xlsx`) ou CSV (UTF-8), vérifie la correspondance des colonnes et les anomalies **avant tout enregistrement**, puis valide. Une note n'est jamais écrasée.

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Import en quatre étapes (maquette 3) | `/import` | CU03 | `DONNEES_IMPORTER` | `Stepper`, `FileField`, `DataGrid`, `Checkbox`, `Alert`, `Select` |
| Notes de rattrapage | `/import?type=NOTES_RATTRAPAGE` | CU07 | `RATTRAPAGE_SAISIR` | Idem |
| Historique des imports | `/import/historique` | CU03 | `DONNEES_IMPORTER` ou `RATTRAPAGE_SAISIR` | `DataGrid`, `Badge` |
| Saisie ou correction d'une note (décision 0009) | **[Proposition]** depuis le dossier de l'étudiant (M7), action « Corriger la note » sur une évaluation | Saisie manuelle | `NOTE_SAISIR` (`RATTRAPAGE_SAISIR` pour une note RAT) | `Dialog`, `TextField`, `Select`, `Alert` |

## 3. Comportement attendu

Les quatre étapes (maquette 3) :

1. **Type et année** : type de données (`ETUDIANTS_INSCRIPTIONS`, `MAQUETTE`, `INSCRIPTIONS_PEDAGOGIQUES`, `NOTES`, `NOTES_RATTRAPAGE`, `ACQUIS`), année académique **ouverte**. L'API ne demande ni niveau ni session : le fichier les porte (fiche 0010). Lien « Télécharger le modèle ». Les modèles sont **provisoires** (décision 0009) : la correspondance de l'étape 3 absorbe les écarts avec les exports des écoles.
2. **Fichier** : `FileField` (glisser-déposer), `.xlsx` ou `.csv`, 10 Mo au plus (contrôle local avant l'envoi). Envoi par `api.televerser("/imports", formulaire)` : l'API renvoie l'**aperçu**.
3. **Correspondance et contrôle** : correspondance proposée entre les colonnes du fichier et le modèle (modifiable) ; `DataGrid` des anomalies, avec le motif de chaque anomalie ; onglet « Lignes du fichier » : toutes les lignes, 50 par page, filtre « lignes en anomalie seulement », et **toute cellule se corrige en place** (`TableauLignes`, décision 0049 de l'API : `GET`/`PATCH /imports/{id}/lignes`, l'API recontrôle la ligne et rend l'aperçu mis à jour ; une cellule corrigée montre la valeur du fichier au survol) ; `Checkbox` pour exclure une ligne affichée, champ de numéros (« 45, 102-104 ») pour les autres (décidé le 21/12/2026). Une ligne en anomalie n'est jamais importée. Si la correspondance est modifiée, les anomalies affichées valent pour la correspondance proposée : l'API recontrôle chaque ligne à la validation et le rapport donne les anomalies finales (décidé le 21/12/2026). Même fichier déjà importé (empreinte SHA-256) : `Alert` d'avertissement.
4. **Validation et rapport** : nombre de lignes importées, exclues et en anomalie ; lien vers l'historique.

L'aperçu est conservé **24 heures** par l'API (décision 0009). Passé ce délai, la validation échoue (404) : le client propose de téléverser à nouveau le fichier, en gardant le type et l'année choisis.

**Saisie manuelle d'une note** (décision 0009) :
- valeur entre 0 et 20 (deux décimales) ou statut d'absence (`ABSENT`, `ABSENT_JUSTIFIE`, `FRAUDE`, `DISPENSE`) ; mêmes contrôles qu'une ligne d'import ;
- correction d'une note existante : l'ancienne valeur est affichée, et le texte de l'interface indique qu'elle est conservée (remplacée, jamais écrasée) ;
- envoi par `POST /notes` ; la note enregistrée apparaît avec l'origine « Saisie » ;
- délibération clôturée : action désactivée, avec le rappel de la réouverture (CU14).

Règles :
- Rien n'est enregistré avant l'étape 4 : le texte de l'interface le dit.
- Rattrapage (CU07) : une note RAT sur un EC déjà validé devait être **signalée** pour confirmation ; l'API ne le fait pas, le client non plus (reporté le 21/12/2026, question 5). Délibération en séance ou clôturée : import refusé (message de l'API).
- Import de notes (CU03) : une ligne qui vise une délibération clôturée apparaît parmi les anomalies (`DELIBERATION_CLOTUREE`), avec le rappel de la réouverture (CU14) (décision 0009).
- Données affichées dans les aperçus : fictives en démonstration ; jamais d'export de ces aperçus vers le navigateur (pas de stockage local).

## 4. Contrat de l'API

| Verbe | Route | Usage |
| --- | --- | --- |
| GET | `/imports/modeles/{type}` | Télécharger le modèle (lien `api.url`) |
| POST | `/imports` (multipart : `fichier`, `type`, `anneeId`) | Aperçu |
| POST | `/imports/{id}/validation` (correspondance, lignes exclues) | Rapport |
| GET | `/imports/{id}/lignes?page=&size=50&anomalies=&correspondance=colonne:en-tête` | Lignes corrigées, paginées |
| PATCH | `/imports/{id}/lignes` (corrections, correspondance) | Aperçu recontrôlé |
| GET | `/imports`, `/imports/{id}` | Historique, détail |
| GET | `/etudiants`, `/etudiants/{id}`, `/inscriptions-annuelles?anneeId=&niveauId=` | Consultation (`DOSSIER_CONSULTER`) |
| POST | `/notes` (inscription pédagogique, évaluation, valeur, statut) | Saisie ou correction d'une note (`NOTE_SAISIR`) (décision 0009) |

Routes codées dans l'API (Swagger, `ImportController`) ; `GET /imports/modeles/{type}` prend `format=XLSX|CSV`. Le relais transmet le fichier en flux ; Nginx accepte 12 Mo.

## 5. Erreurs à gérer

| Cas | Affichage |
| --- | --- |
| Format non reconnu | Message et lien vers le modèle |
| Année non ouverte | Message avec lien vers le référentiel (M3) |
| Fichier trop gros (local ou 413) | « 10 Mo au plus » |
| Import refusé (délibération en séance ou clôturée) | `detail` de l'API ; rappel : passer par une réclamation (CU14) |
| Aperçu expiré (validation après 24 heures, 404) | « Cet aperçu a expiré » ; bouton pour téléverser à nouveau le fichier |
| Saisie refusée (`DELIBERATION_CLOTUREE`, 409) | `detail` de l'API ; rappel de la réouverture (CU14) |
| 502 pendant l'envoi | Réessayer ; rien n'a été enregistré |

## 6. Tests d'acceptation (interface)

- Un fichier de plus de 10 Mo est refusé avant l'envoi.
- L'aperçu montre séparément lignes valides et anomalies ; exclure une ligne la retire du compte à importer.
- Rien n'est importé tant que l'étape 4 n'est pas validée.
- Le second import du même fichier affiche l'avertissement.
- Un utilisateur sans `RATTRAPAGE_SAISIR` ne peut pas choisir `NOTES_RATTRAPAGE`.
- Un aperçu expiré propose de téléverser à nouveau le fichier, sans perdre le type et l'année.
- Saisie manuelle : action absente sans `NOTE_SAISIR` ; une correction affiche l'ancienne valeur ; action désactivée sur une délibération clôturée.

## 7. Questions ouvertes

Tranchées le 18/12/2026 (décision 0009 de l'API) :

1. ~~Colonnes exactes des modèles.~~ Modèles provisoires, ajustés à la réception des exports anonymisés de SJI.
2. ~~Durée de conservation du fichier entre l'aperçu et la validation.~~ 24 heures ; un aperçu expiré se téléverse à nouveau.
3. ~~Saisie manuelle de notes : quel cas ?~~ Toute correction, avec `NOTE_SAISIR`.

Reste ouverte :

4. Emplacement de l'écran de saisie manuelle : aucune maquette Figma hors rattrapage. Proposition : action « Corriger la note » dans le dossier de l'étudiant (M7). À valider avec le designer.
5. Note RAT sur un EC déjà validé en session normale : la ligne devait être signalée pour confirmation (SPEC de l'API, CU07), mais l'API n'a ni code d'anomalie ni avertissement pour ce cas. Reporté le 21/12/2026 : à traiter dans un lot de l'API si l'équipe le confirme, puis dans le client.

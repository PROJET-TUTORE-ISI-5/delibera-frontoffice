# M9 – Audit : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU11, BNF03), cahier de conception (version en ligne de fin novembre 2026 : tableau 8 « Journal d'audit »), `SPEC.md` du module `audit` de `delibera-core-api`.
> **Maquettes Figma** : [Écrans – Journal d’audit (CU11)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=186-32660).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Consulter, **en lecture seule**, le journal non effaçable de l'école : modifications, connexions, refus d'accès. Aucune entrée ne peut être modifiée ni supprimée : le client n'offre aucune action d'écriture.

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Journal d'audit | `/audit` | CU11 | `AUDIT_CONSULTER` (administrateur d'école, auditeur ; administrateur de la plateforme pour le journal de la plateforme) | `ToggleGroup` (Tableau, Chronologie), `DataGrid`, `Timeline`, `DatePicker`, `Combobox`, `Select`, `FilterSearch`, `SearchHighlight`, `Badge`, `Sheet`, `List`, `Alert`, `EmptyState`, `Pagination` |

Maquettes : Figma, section « Écrans – Journal d'audit (CU11) » (tableau, recherche et détail, chronologie, aucun résultat).

## 3. Comportement attendu

- Rappel permanent (`Alert`) : journal en lecture seule, aucune entrée ne peut être modifiée ni supprimée.
- Filtres : période (du, au), utilisateur, action, entité, délibération ; recherche libre (matricule, objet, motif) avec mise en évidence (`SearchHighlight`). Les filtres, la page, la vue et l'entrée ouverte sont gardés dans l'URL (validé le 09/12/2026).
- Vue Tableau, paginée par 50, du plus récent au plus ancien : date et heure dans le fuseau de l'école (`formaterDateHeure`), auteur, action (`Badge` coloré selon `categorieAction`), objet, adresse IP, lien « Détail ».
- Vue Chronologie : mêmes entrées et mêmes filtres, groupées par jour, avec le nombre d'entrées du jour.
- Détail d'une entrée (`Sheet`, lecture seule) : auteur, adresse IP, action, objet, ancienne et nouvelle valeur champ par champ, motif, historique de l'objet (`Timeline`) ; bouton vers le dossier concerné.
- Aucun résultat : `EmptyState` « Aucune entrée pour ces filtres » avec « Effacer les filtres » ; export désactivé.
- Export du résultat filtré au format XLSX (seul format), validé le 09/12/2026.
- Libellés et couleurs des actions : fournis par l'API (`libelleAction`, `categorieAction`), jamais tenus dans le client. Catégories : `SECURITE` rouge, `NOTE` orange, `DELIBERATION` bleu, `AUTRE` gris.

## 4. Contrat de l'API

| Verbe | Route | Usage |
| --- | --- | --- |
| GET | `/journal-audit?du=&au=&utilisateurId=&action=&entite=&entiteId=&deliberationId=&texte=` | Journal paginé (50) |
| GET | `/journal-audit/{id}` | Détail d'une entrée |
| GET | `/journal-audit/actions` | Catalogue des actions (code, libellé, catégorie) pour le filtre « Action » |
| GET | `/journal-audit/export?` (mêmes filtres) | Classeur XLSX `journal-audit-<SIGLE>-<du>_<au>.xlsx` |

Formes des réponses (records `VuesAudit` de l'API) :

- `EntreeAudit` : `id`, `dateAction` (instant UTC), `utilisateurId`, `auteur`, `adresseIp`, `action`, `libelleAction`, `categorieAction` (`SECURITE`, `NOTE`, `DELIBERATION`, `AUTRE`), `entite`, `entiteId`, `deliberationId`, `resume`, `motif`.
- Liste : `Page<EntreeAudit>` de Spring (`content`, `totalElements`, `totalPages`, `number` à partir de 0, `size` = 50). `du` et `au` sont des jours du fuseau de l'école, bornes incluses ; `du` après `au` : 422 `PERIODE_INVALIDE`.
- Détail : `{ entree, ancienneValeur, nouvelleValeur, historique }` (JSON libres ; historique de l'objet, 50 au plus) ; 404 `RESSOURCE_INTROUVABLE` pour une entrée inconnue ou d'une autre école.
- Toutes les routes exigent `AUDIT_CONSULTER` ; l'export ajoute une entrée `JOURNAL_EXPORTE`.

Filtre « Utilisateur » : l'auditeur n'a pas accès à `GET /utilisateurs` (`UTILISATEUR_GERER`) ; le filtre se pose en cliquant un auteur (README, « Écarts »). Filtre « Délibération » : posé depuis le détail d'une entrée en attendant M7.

## 5. Tests d'acceptation (interface)

- Sans `AUDIT_CONSULTER`, l'espace n'apparaît pas et `/audit` affiche « Accès non autorisé ».
- Aucun bouton de modification ou de suppression n'existe.
- Les dates s'affichent dans le fuseau de l'école.
- Une recherche surligne le texte trouvé dans la colonne Objet.
- Le filtre « Délibération » ne garde que les entrées de cette délibération.
- Sans résultat, l'export est désactivé et « Effacer les filtres » rétablit la vue complète.

## 6. Questions ouvertes

1. Déroulé de CU11 à valider (le cahier d'analyse ne le détaille pas).
2. ~~Libellés des actions : fournis par l'API ou tenus dans le client ?~~ Réglé : fournis par l'API (`libelleAction`, `categorieAction`, `/journal-audit/actions`).
3. ~~L'administrateur de la plateforme consulte-t-il le journal ?~~ Tranchée le 09/12/2026 : oui, celui de la plateforme seulement (entrées sans école : écoles créées, modifiées, suspendues, connexions à la console). L'API lui donne `AUDIT_CONSULTER` (V11) et ne lui renvoie jamais une entrée d'école (BNF13) ; l'écran adapte ses textes.

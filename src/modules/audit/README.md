# M9 – Audit – client web

Spécifications : [SPEC.md](SPEC.md) (contrat de l'API au § 4, implémenté par `delibera-core-api`).

## Écrans

| Écran | Adresse | Accès | Contenu |
| --- | --- | --- | --- |
| Journal d'audit | `/audit` | `AUDIT_CONSULTER` (école ; plateforme : entrées sans école) | rappel « lecture seule », filtres, vue Tableau ou Chronologie (50 entrées par page), détail dans un panneau latéral, export XLSX |

L'état de l'écran vit dans l'adresse : `?du=AAAA-MM-JJ&au=…&utilisateurId=&action=&entite=&entiteId=&deliberationId=&texte=&vue=chronologie&page=2&entree=88001` (`filtres.ts`). Chaque changement remplace l'adresse ; la page serveur relit le journal, le catalogue des actions et, si une entrée est ouverte, son détail. Une valeur invalide de l'adresse est ignorée.

## Appels à l'API

| Appel | Où | Usage |
| --- | --- | --- |
| `GET /journal-audit?…&page=` | `serveur.ts` `lireJournal` | page de 50 (`page` de l'API à partir de 0) ; 422 `PERIODE_INVALIDE` affiché à l'écran |
| `GET /journal-audit/{id}` | `serveur.ts` `lireEntree` | détail ; 404 : « Entrée introuvable » dans le panneau |
| `GET /journal-audit/actions` | `serveur.ts` `lireActions` | options du filtre « Action » |
| `GET /journal-audit/export?…` | lien `api.url(…)` (relais) | classeur XLSX des mêmes filtres |

En session fictive, `fictif.ts` sert 64 entrées inventées, filtrées et paginées comme l'API.

## Composants

- Design system : `Table`, `Timeline`, `ToggleGroup`, `DatePicker`, `SelectMenu`, `FilterSearch`, `ActiveFilters`, `SearchHighlight` (ajouté avec ce module), `Badge`, `Sheet`, `Alert`, `EmptyState`, `Pagination`, `Skeleton`.
- Module : `ecran-journal` (assemble et navigue), `filtres-journal`, `tableau-journal`, `chronologie-journal`, `fiche-entree`, `pagination-journal`, `auteur`, `badge-action`.

## Écarts et choix

- **Tableau** construit avec `Table` plutôt que `DataGrid` : `DataGrid` pagine, trie et filtre côté navigateur, sur la seule page reçue ; son pied afficherait « 1–50 sur 50 » pour un journal de plusieurs milliers d'entrées. À proposer au design system : une pagination fournie par l'appelant.
- **Filtre « Utilisateur »** : pas de liste déroulante, l'auditeur n'a pas `UTILISATEUR_GERER` (`GET /utilisateurs`). On filtre en cliquant un auteur, dans le tableau, la chronologie ou le détail ; l'étiquette du filtre donne son nom.
- **Filtres « Objet » et « Délibération »** : posés depuis le détail d'une entrée (« Actions sur cet objet », « Actions de cette délibération ») ; pas de liste des délibérations tant que M7 n'existe pas. Le bouton « vers le dossier » attend aussi M7.
- **Colonne « Adresse IP »** : dans le détail seulement, pour garder le tableau lisible.
- **Recherche** lancée 400 ms après la frappe ; surlignage sans accents ni casse, comme la recherche de l'API (`unaccent`).
- **Export en session fictive** : le lien passe par le relais vers l'API, absente ; il ne fonctionne qu'avec l'API.

## Tests

`filtres.test.ts` (adresse ↔ état), `libelles.test.ts` (fuseau, regroupement par jour, valeurs champ par champ, étiquettes), `fictif.test.ts`, `serveur.test.ts` (paramètres envoyés, 404, 422) et `composants/ecran-journal.test.tsx` (tests d'acceptation du SPEC § 5). La garde `AUDIT_CONSULTER` est celle de `ExigerPermission`, testée avec la coquille.

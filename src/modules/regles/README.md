# M4 – Règles et paramètres – client web

Spécifications : [SPEC.md](SPEC.md) (contrat **proposé** de l'API au § 4, codes d'erreur au § 5).

## Écrans

| Écran | Adresse | Accès | Contenu |
| --- | --- | --- | --- |
| Règles de passage | `/regles` | `REGLE_GERER` ; lecture avec `DOSSIER_CONSULTER` | toutes les versions ; filtres Toutes, Actives, Brouillons, Archivées ; recherche par code ou niveau |
| Éditeur de règle | `/regles/nouvelle`, `/regles/[id]` | idem | portée, conditions, ET ou OU, lecture en clair, contrôles de cohérence, historique des versions |
| Paramètres de délibération | `/parametres` | `PARAM_GERER` | jeux de l'année choisie ; filtres Tous, Actifs, Brouillons, Remplacés |
| Jeu de paramètres | `/parametres/nouveau`, `/parametres/[id]` | idem | portée (année, école, cycle ou niveau), crédits et notes, calcul, réclamations et historique ; versions et changements |

Les quatre pages d'édition adressent une **version** (son identifiant), pas un code : une ancienne version reste consultable par son lien.

## Données

L'API n'expose pas encore M4. En session fictive (`config.sessionFictive`), `fictif.ts` sert sept règles et six jeux en mémoire et lève les mêmes erreurs que l'API proposée ; hors session fictive, `serveur.ts` et `actions.ts` appellent les routes du SPEC § 4.

## Versions

| Version ouverte | Enregistrer | Activer |
| --- | --- | --- |
| aucune (création) | `POST` : brouillon v1 | crée puis active |
| brouillon | `PUT` | modifie puis active |
| règle active, jeu figé par une délibération | `POST …/nouvelle-version` : brouillon vN+1, annoncé | idem, puis active ; confirmation |
| jeu actif sans délibération | `PUT` : reste actif (bouton « Enregistrer ») | — |
| version archivée | lecture seule | — |

Activer une version archive la version active de même portée : une boîte de confirmation le dit avant l'envoi.

## Écarts et choix

- Pas de sélecteur « École » (BNF12) ; routes par identifiant de version plutôt que `/regles/[code]`.
- Aucun nombre ni mode prérempli (BNF02) ; la lecture en clair et les contrôles sont du confort : l'API refait tout.
- Un brouillon exige des conditions complètes (la maquette en enregistre d'incomplets) : question ouverte 4.
- `Slider` et `DatePicker` installés (fiche 0009) ; le Slider n'est pas utilisé, la maquette se sert de champs de saisie.

## Tests

`schemas.test.ts`, `libelles.test.ts`, `actions.test.ts` (routes, corps envoyés, erreurs par champ, activation refusée) et `composants/editeur-regle.test.tsx` (tests d'acceptation du SPEC § 6).

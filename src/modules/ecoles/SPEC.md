# M2 – Écoles clientes : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU15, BF19), cahier de conception (version en ligne de fin novembre 2026 : §2.3 « Service partagé », tableau 8 « Console de la plateforme »), `SPEC.md` du module `ecole` de `delibera-core-api`.
> **Maquettes Figma** : [Écrans – Console de la plateforme (CU15)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=202-35899) · [Écrans – Paramètres de l’école](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=185-32015) · [Écrans – Barre supérieure et Mon compte](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=213-40275).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Console de l'**administrateur de la plateforme** (compte sans école) : créer les écoles clientes et leur premier administrateur, les suspendre et les réactiver. Cet administrateur n'accède à **aucune donnée académique** (BNF13) : son menu ne montre que cet espace.

Le module fournit aussi, pour tout utilisateur d'une école, le nom, le sigle et le logo de son école dans la barre supérieure (`ecole` de `/api/v1/moi`, logo par `/ecoles/courante/logo`).

Il porte enfin l'onglet « École » de « Règles et paramètres », où l'**administrateur d'école** règle son école : nom, sigle, logo, fuseau horaire, double authentification **[Proposition]**.

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Tableau de bord de la console | `/plateforme` [Proposition] | CU15 | `ECOLE_GERER` | `StatCard`, `Alert`, `Chart` (barres empilées), `Progress` |
| Écoles clientes | `/plateforme/ecoles` | CU15 | `ECOLE_GERER` | `ToggleGroup` (toutes, actives, suspendues), `FilterSearch`, `DataGrid`, `Badge` |
| Nouvelle école (deux étapes) | `Dialog` depuis la console | CU15 | `ECOLE_GERER` | `Dialog`, `Stepper`, `Input`, `FileField`, `Select` (fuseau), `Switch`, `Alert` |
| Suspendre une école | `Dialog` depuis la liste ou la fiche | CU15 | `ECOLE_GERER` | `Dialog`, `Textarea` (motif), `Button` `destructive` |
| Fiche d'une école | `/plateforme/ecoles/[id]` [Proposition] | CU15 | `ECOLE_GERER` | `Card`, `List`, `Timeline`, `Alert`, `Button` |

Maquettes de la console : Figma, section « Écrans – Console de la plateforme (CU15) ». Navigation propre : composant `Sidebar/Plateforme` (« Tableau de bord », « Écoles clientes ») ; la barre supérieure affiche « Console de la plateforme » à la place du nom d'une école.
| Paramètres de l'école (onglet « École » de « Règles et paramètres ») | `/parametres/ecole` [Proposition] | Paramétrer son école | `PARAM_GERER` | `Tabs`, `Card`, `Input`, `FileField`, `Select` (fuseau), `SettingsPanel`, `Switch`, `AlertDialog`, `Toast` |

Maquettes de l'onglet « École » : Figma, section « Écrans – Paramètres de l'école ».

## 3. Comportement attendu

- **Volumes seulement** (BNF13) : un rappel « Aucune donnée académique » est affiché sur le tableau de bord. Jamais de note, de décision, de taux d'admission ni de nom d'étudiant.
- Tableau de bord **[Proposition]** : écoles actives, écoles suspendues, comptes (dont ceux des écoles suspendues), délibérations en cours ; connexions réussies par mois et par école sur 6 mois ; comptes par école.
- Tableau des écoles : logo, code, sigle, nom, statut (`ACTIVE`, `SUSPENDUE`), date d'adhésion, double authentification exigée, nombre de comptes ; filtre toutes / actives / suspendues ; recherche par code ou nom.
- Création en deux étapes (`Stepper`) **[Proposition pour le sigle et le logo]** :
  1. École : code (unique sur la plateforme, non modifiable ensuite), nom, sigle, logo facultatif (PNG ou SVG, carré, 1 Mo au plus), fuseau (IANA, `Africa/Douala` proposé), double authentification.
  2. Administrateur : prénom, nom, e-mail ; rappel du rôle attribué (« Administrateur d'école ») et du lien d'activation valable 72 h.
- Suspension : `Dialog` qui rappelle la conséquence (ses comptes ne peuvent plus se connecter, leurs sessions sont fermées **[Proposition]**, ses données sont conservées) avec un **motif obligatoire** ; bouton `destructive` « Suspendre l'école ». Réactivation : bouton « Réactiver l'école » sur la fiche, confirmation simple.
- Fiche : bandeau de suspension (date, motif) ; informations ; administrateur initial (statut du compte, dernière connexion, double authentification enregistrée) ; utilisation (comptes, connexions, délibérations par statut, documents stockés) ; historique des actions sur l'école.

### Onglet « École » (administrateur d'école) [Proposition]
- Identité : nom et sigle modifiables ; code en lecture seule (« fixé par l'administrateur de la plateforme »).
- Logo : dépôt PNG ou SVG, carré, 1 Mo au plus ; aperçu de la barre supérieure et de l'en-tête des PV. Un fichier refusé laisse le logo actuel en place, avec le message de l'API sous le champ.
- Fuseau horaire : liste IANA ; il s'applique au journal d'audit, aux PV, aux délais de réclamation et à tous les horodatages.
- Double authentification : activer demande une confirmation (`AlertDialog`) qui indique le nombre de comptes actifs (`nombreComptesActifs`) et l'enrôlement à la prochaine connexion. La désactivation n'a pas de confirmation.
- Documents : lien « Voir les modèles » vers les modèles des PV, listes et relevés.
- Les onglets « Règles de passage » et « Paramètres de délibération » restent au module `regles`.

## 4. Contrat de l'API

| Verbe | Route | Usage |
| --- | --- | --- |
| GET, POST | `/ecoles` | Liste, création (avec le sigle et le premier administrateur) |
| GET, PATCH | `/ecoles/{id}` | Lecture, modification |
| PUT, GET | `/ecoles/{id}/logo` | Logo déposé à la création ou plus tard (multipart) |
| GET | `/ecoles/{id}/fiche` | Fiche : informations, administrateur, utilisation, historique |
| GET | `/plateforme/utilisation?mois=6` | Tableau de bord de la console |
| POST | `/ecoles/{id}/suspension` (motif), `/reactivation` | Statut |
| GET | `/ecoles/courante` | École de l'utilisateur (le client utilise plutôt `ecole` de `/moi`) ; avec `PARAM_GERER`, aussi `nombreComptesActifs` |
| PATCH | `/ecoles/courante` | Onglet « École » : nom, sigle, fuseau, double authentification |
| PUT, GET | `/ecoles/courante/logo` | Dépôt (multipart) et lecture du logo |

Toutes **[Proposition]** tant qu'elles ne sont pas dans le Swagger.

## 5. Erreurs à gérer

`CODE_ECOLE_DEJA_UTILISE` (409) sur le champ code (étape 1) ; `EMAIL_DEJA_UTILISE` sur l'e-mail du premier administrateur (étape 2) ; `LOGO_FORMAT_INVALIDE`, `LOGO_TROP_VOLUMINEUX`, `LOGO_NON_CARRE` (422) sous le champ Logo ; `MOTIF_OBLIGATOIRE` (422) sur le motif de suspension.

Onglet « École » : `LOGO_FORMAT_INVALIDE`, `LOGO_TROP_VOLUMINEUX`, `LOGO_NON_CARRE` (422) sous le champ Logo ; erreurs de validation (400) sur le nom, le sigle ou le fuseau.

## 6. Tests d'acceptation (interface)

- Un administrateur d'école ne voit pas l'espace « Écoles clientes » et reçoit « Accès non autorisé » sur `/plateforme/ecoles`.
- L'administrateur de la plateforme ne voit que « Tableau de bord » et « Écoles clientes » dans son menu.
- La suspension exige une confirmation et un motif.
- Création : l'étape 2 n'est accessible qu'avec une étape 1 valide ; un code déjà utilisé reste affiché sous le champ et l'utilisateur reste à l'étape 1.
- Le tableau de bord et la fiche n'affichent aucune note, décision ni identité d'étudiant.
- Onglet « École » : visible avec `PARAM_GERER` seulement ; le code n'est pas modifiable ; un logo JPG est refusé et l'ancien reste affiché ; activer la double authentification demande une confirmation qui donne le nombre de comptes.

## 7. Questions ouvertes

1. Révocation immédiate des sessions à la suspension (question 1 de l'API).
2. Fuseau par défaut de SJI et SJM (question 2 de l'API).
3. Suppression définitive d'une école (question 3 de l'API) : aucun bouton tant que ce n'est pas tranché.

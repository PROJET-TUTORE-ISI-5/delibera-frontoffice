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

Contrat livré par delibera-core-api (module `ecole`, branche develop). Toutes ces routes exigent `ECOLE_GERER` (un compte d'école reçoit 403), sauf `/ecoles/courante`.

| Verbe | Route | Usage | Client |
| --- | --- | --- | --- |
| GET | `/ecoles` | Page Spring de `EcoleReponse` `{id, code, nom, sigle, statut, dateAdhesion, fuseauHoraire, doubleAuthentification, comptes {actifs, enAttenteActivation, desactives, total}}`, tri par code ; aucun filtre côté API. `comptes` : branche `feature/ecole-nombre-comptes` de l'API, pas encore fusionnée | lot 1, fait |
| POST | `/ecoles` | Création : `{code, nom, sigle, fuseauHoraire?, doubleAuthentification, administrateur {email, prenom, nom}}` ; 201. Le code est mis en majuscules ; fuseau absent : `Africa/Douala` ; rien n'est créé si l'adresse est prise | lot 1, fait |
| POST | `/ecoles/{id}/suspension` | `{motif}` (500 au plus) ; ferme les sessions des comptes de l'école ; idempotente | lot 1, fait |
| POST | `/ecoles/{id}/reactivation` | Réactivation | lot 1, fait |
| PATCH | `/ecoles/{id}` | `{nom?, fuseauHoraire?, doubleAuthentification?}` (le sigle n'y est pas modifiable) | lot 2 |
| GET | `/ecoles/{id}/fiche` | Fiche : école, administrateur, utilisation (dont comptes par statut), historique | lot 2 |
| GET | `/plateforme/utilisation?mois=6` | Tableau de bord de la console | lot 2 |
| GET, PATCH | `/ecoles/courante` | Onglet « École » : nom, sigle, fuseau, double authentification ; `nombreComptesActifs` avec `PARAM_GERER` | lot 3 |

Pas encore livrées : les routes du logo (`/ecoles/{id}/logo`, `/ecoles/courante/logo`) ; le champ Logo de la création est affiché désactivé en attendant M8. La colonne « Comptes » lit `comptes.total` (détail par état en infobulle) et affiche « — » tant que l'API ne fournit pas le champ.

## 5. Erreurs à gérer

`CODE_ECOLE_DEJA_UTILISE` (409) sur le champ code, avec retour à l'étape 1 ; `EMAIL_DEJA_UTILISE` (409) sur l'e-mail du premier administrateur (étape 2) ; `SIGLE_INVALIDE`, `FUSEAU_HORAIRE_INVALIDE` (422) sous le sigle et le fuseau, avec retour à l'étape 1 ; `MOTIF_OBLIGATOIRE` (422) sur le motif de suspension ; `RESSOURCE_INTROUVABLE` (404) en message. Les 400 de l'API n'ont pas encore de `violations` : le client valide d'abord avec les mêmes contraintes. Avec M8 : `LOGO_FORMAT_INVALIDE`, `LOGO_TROP_VOLUMINEUX`, `LOGO_NON_CARRE` (422) sous le champ Logo.

Onglet « École » : `LOGO_FORMAT_INVALIDE`, `LOGO_TROP_VOLUMINEUX`, `LOGO_NON_CARRE` (422) sous le champ Logo ; erreurs de validation (400) sur le nom, le sigle ou le fuseau.

## 6. Tests d'acceptation (interface)

- Un administrateur d'école ne voit pas l'espace « Écoles clientes » et reçoit « Accès non autorisé » sur `/plateforme/ecoles`.
- L'administrateur de la plateforme ne voit que « Tableau de bord » et « Écoles clientes » dans son menu.
- La suspension exige une confirmation et un motif.
- Création : l'étape 2 n'est accessible qu'avec une étape 1 valide ; un code déjà utilisé reste affiché sous le champ et l'utilisateur reste à l'étape 1.
- Le tableau de bord et la fiche n'affichent aucune note, décision ni identité d'étudiant.
- Onglet « École » : visible avec `PARAM_GERER` seulement ; le code n'est pas modifiable ; un logo JPG est refusé et l'ancien reste affiché ; activer la double authentification demande une confirmation qui donne le nombre de comptes.

## 7. Questions ouvertes

1. ~~Révocation immédiate des sessions à la suspension~~ : tranché par l'API, les sessions sont fermées.
2. ~~Fuseau par défaut~~ : tranché par l'API, `Africa/Douala`.
3. Suppression définitive d'une école (question 3 de l'API) : aucun bouton tant que ce n'est pas tranché.
4. ~~Nombre de comptes par école dans `GET /ecoles`~~ : ajouté à `EcoleReponse` (`comptes`) sur la branche `feature/ecole-nombre-comptes` de l'API, à la demande de l'équipe.

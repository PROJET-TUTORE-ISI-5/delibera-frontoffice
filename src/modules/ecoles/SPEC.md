# M2 – Écoles clientes : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU15, BF19), cahier de conception (version en ligne de fin novembre 2026 : §2.3 « Service partagé », tableau 8 « Console de la plateforme »), `SPEC.md` et `README.md` du module `ecole` de `delibera-core-api`.
> **Maquettes Figma** : [Écrans – Console de la plateforme (CU15)](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=202-35899) · [Écrans – Paramètres de l’école](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=185-32015) · [Écrans – Barre supérieure et Mon compte](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=213-40275).
> Les **[Proposition]** de M2 (routes du tableau de bord et de la fiche, contenu du tableau de bord, sigle et logo, onglet « École ») ont été validées telles qu'écrites le 08/12/2026 (`README.md` du module `ecole` de l'API) : la mention est retirée ci-dessous. Un nouvel élément absent des cahiers reste à faire valider avant d'être implémenté.

## 1. Rôle

Console de l'**administrateur de la plateforme** (compte sans école) : créer les écoles clientes et leur premier administrateur, les suspendre et les réactiver, les modifier, suivre leur utilisation. Cet administrateur n'accède à **aucune donnée académique** (BNF13) : son menu ne montre que cet espace.

Le module fournit aussi, pour tout utilisateur d'une école, le nom, le sigle et le logo de son école dans la barre supérieure (`ecole` de `/api/v1/moi`, logo par `/ecoles/courante/logo`, décision 0034 de l'API).

Il porte enfin l'onglet « École » de « Règles et paramètres », où l'**administrateur d'école** règle son école : nom, sigle, fuseau horaire, double authentification et logo.

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Tableau de bord de la console | `/plateforme` | CU15 | `ECOLE_GERER` | `StatCard`, `Alert`, `Chart` (barres empilées), `Progress` |
| Écoles clientes | `/plateforme/ecoles` | CU15 | `ECOLE_GERER` | `ToggleGroup` (toutes, actives, suspendues), `FilterSearch`, `DataGrid`, `Badge` |
| Nouvelle école (deux étapes) | `Dialog` depuis la liste ou le tableau de bord | CU15 | `ECOLE_GERER` | `Dialog`, `Stepper`, `Input`, `FileField`, `Combobox` (fuseau), `Switch`, `Alert` |
| Suspendre une école | `Dialog` depuis la liste ou la fiche | CU15 | `ECOLE_GERER` | `Dialog`, `Textarea` (motif), `Button` `destructive` |
| Modifier une école | `Dialog` depuis la fiche | CU15 | `ECOLE_GERER` | `Dialog`, `Input`, `Combobox` (fuseau), `Switch` |
| Fiche d'une école | `/plateforme/ecoles/[id]` | CU15 | `ECOLE_GERER` | `Breadcrumb`, `Card`, `List`, `Timeline`, `Alert`, `Button` |
| Paramètres de l'école (onglet « École » de « Règles et paramètres ») | `/parametres/ecole` | Paramétrer son école | `PARAM_GERER` | `Tabs`, `Card`, `Input`, `FileField`, `Combobox` (fuseau), `Switch`, `AlertDialog`, `Toast` |

Maquettes de la console : Figma, section « Écrans – Console de la plateforme (CU15) ». Navigation propre : composant `Sidebar/Plateforme` (« Tableau de bord », « Écoles clientes ») ; la barre supérieure affiche « Console de la plateforme » à la place du nom d'une école.

Maquettes de l'onglet « École » : Figma, section « Écrans – Paramètres de l'école ». Les onglets « Règles de passage » (`/regles`) et « Paramètres de délibération » (`/parametres`) sont des pages du module `regles` ; la barre d'onglets commune (`components/espace/onglets-parametres.tsx`) n'affiche que les onglets permis par le rôle.

## 3. Comportement attendu

- **Volumes seulement** (BNF13) : un rappel « Aucune donnée académique » est affiché sur le tableau de bord. Jamais de note, de décision, de taux d'admission ni de nom d'étudiant.
- Tableau de bord : écoles actives, écoles suspendues, comptes (dont ceux des écoles suspendues), délibérations en cours ; connexions réussies par mois et par école sur 6 mois (graphique, doublé d'un tableau lu par les lecteurs d'écran) ; comptes par école, de la plus grande à la plus petite, chacune menant à sa fiche. Les modules pas encore livrés (`sourcesEnAttente`) sont cités dans le rappel : leurs chiffres valent 0.
- Tableau des écoles : logo, code, sigle, nom (lien vers la fiche), statut (`ACTIVE`, `SUSPENDUE`), date d'adhésion, double authentification exigée, nombre de comptes ; filtre toutes / actives / suspendues ; recherche par code ou nom.
- Création en deux étapes (`Stepper`) :
  1. École : code (unique sur la plateforme, non modifiable ensuite), nom, sigle, logo facultatif (PNG, JPEG ou SVG, toutes proportions, 1 Mo au plus ; déposé juste après la création), fuseau (IANA, `Africa/Douala` proposé), double authentification.
  2. Administrateur : prénom, nom, e-mail ; rappel du rôle attribué (« Administrateur d'école ») et du lien d'activation valable 72 h.
  Depuis le tableau de bord, une école créée ouvre sa fiche.
- Suspension : `Dialog` qui rappelle la conséquence (ses comptes ne peuvent plus se connecter, leurs sessions sont fermées, ses données sont conservées) avec un **motif obligatoire** ; bouton `destructive` « Suspendre l'école ». Réactivation : bouton « Réactiver l'école » sur la fiche ou dans la liste, confirmation simple.
- Modification (fiche) : nom, fuseau, double authentification ; le code et le sigle n'y sont pas. Seuls les champs changés partent à l'API, pour que le journal ne retienne que de vraies modifications.
- Fiche : fil d'Ariane ; bandeau de suspension (date et motif de la dernière suspension) ; informations ; administrateur initial (statut du compte, dernière connexion, application d'authentification enregistrée) ; utilisation (comptes, connexions réussies sur 30 jours, délibérations par statut, documents stockés) ; historique des actions sur l'école. Une école inconnue affiche « École introuvable » avec un retour à la liste.

### Onglet « École » (administrateur d'école)
- Rappel en tête : les réglages s'appliquent à toute l'école ; le code est fixé par la plateforme ; chaque modification est journalisée.
- Identité : nom et sigle modifiables ; code en lecture seule (« Fixé par l'administrateur de la plateforme. »).
- Logo : dépôt PNG, JPEG ou SVG, de toutes proportions, 1 Mo au plus (décision 0052 de l'API : l'API réduit l'image à 512 px et convertit le JPEG en PNG ; les aperçus gardent une hauteur fixe et une largeur selon les proportions, trois fois la hauteur au plus), enregistré dès le choix du fichier ; retrait confirmé. Aperçu de la barre supérieure et de l'en-tête des PV, mis à jour pendant la saisie du nom et du sigle et après un dépôt. Un fichier refusé laisse le logo actuel en place, avec le message de l'API sous le champ.
- Fuseau horaire : liste IANA ; il s'applique au journal d'audit, aux PV, aux délais de réclamation et à tous les horodatages.
- Double authentification : activer demande une confirmation (`AlertDialog`) qui indique le nombre de comptes actifs (`nombreComptesActifs`) et le code demandé à la prochaine connexion (les sessions ouvertes ne sont pas fermées). La désactivation n'a pas de confirmation. Le réglage s'applique à l'enregistrement.
- Documents : bouton « Voir les modèles » (PV, listes et relevés), désactivé jusqu'à M8.
- « Enregistrer » n'envoie que les champs changés et reste désactivé tant que rien ne change ; « Annuler » revient aux valeurs enregistrées. Après l'enregistrement, la barre supérieure de toutes les pages reprend le nouveau nom et le nouveau sigle.

## 4. Contrat de l'API

Contrat livré par delibera-core-api (module `ecole`, branche develop). Toutes ces routes exigent `ECOLE_GERER` (un compte d'école reçoit 403), sauf `/ecoles/courante`.

| Verbe | Route | Usage | Client |
| --- | --- | --- | --- |
| GET | `/ecoles` | Page Spring de `EcoleReponse` `{id, code, nom, sigle, statut, dateAdhesion, fuseauHoraire, doubleAuthentification, comptes {actifs, enAttenteActivation, desactives, total}}`, tri par code ; aucun filtre côté API | lot 1, fait |
| POST | `/ecoles` | Création : `{code, nom, sigle, fuseauHoraire?, doubleAuthentification, administrateur {email, prenom, nom}}` ; 201. Le code est mis en majuscules ; fuseau absent : `Africa/Douala` ; rien n'est créé si l'adresse est prise | lot 1, fait |
| POST | `/ecoles/{id}/suspension` | `{motif}` (500 au plus) ; ferme les sessions des comptes de l'école ; idempotente | lot 1, fait |
| POST | `/ecoles/{id}/reactivation` | Réactivation ; idempotente | lot 1, fait |
| PATCH | `/ecoles/{id}` | `ModifierEcoleRequete {nom?, fuseauHoraire?, doubleAuthentification?}` : un champ absent ne change pas ; le sigle n'y est pas modifiable. Renvoie l'`EcoleReponse` | lot 2, fait |
| GET | `/ecoles/{id}/fiche` | `FicheEcole {ecole (EcoleReponse), administrateur? {id, prenom, nom, email, statut, derniereConnexion?, applicationEnregistree}, utilisation {comptes, connexions30Jours, deliberationsParStatut, volumeDocumentsOctets, sourcesEnAttente}, historique [{action, date, auteurId?, resume?, motif?}]}` ; historique du plus récent au plus ancien | lot 2, fait |
| GET | `/plateforme/utilisation?mois=6` | `UtilisationPlateforme {ecolesParStatut, mois ["AAAA-MM", du plus ancien au mois en cours], ecoles [{id, code, nom, statut, comptes, deliberationsEnCours, connexionsParMois}], sourcesEnAttente}` ; `mois` de 1 à 24, le client demande 6 | lot 2, fait |
| GET | `/ecoles/courante` | `EcoleCouranteReponse {code, nom, sigle, fuseauHoraire, doubleAuthentification, logo, nombreComptesActifs?}` : toujours l'école du jeton (BNF12) ; tout compte d'école la lit ; `nombreComptesActifs` (comptes non désactivés) seulement avec `PARAM_GERER` ; 403 pour le compte de la plateforme | lot 3, fait |
| PATCH | `/ecoles/courante` | `ParametrerEcoleRequete {nom?, sigle?, fuseauHoraire?, doubleAuthentification?}` (`PARAM_GERER`) ; un champ absent ne change pas ; code et statut hors d'atteinte. Journalisé `ECOLE_MODIFIEE` | lot 3, fait |

Routes du logo (décision 0034 de l'API) : `GET`, `PUT` (multipart `fichier`) et `DELETE` sur `/ecoles/courante/logo` (`PARAM_GERER` pour écrire) et `/ecoles/{id}/logo` (`ECOLE_GERER`), appelées par le relais depuis le navigateur ; `logo` dans `EcoleReponse` et `EcoleCouranteReponse`. Délibérations et volume des documents valent 0 jusqu'à M7 et M8, et `sourcesEnAttente` le dit (« Délibérations (M7) », « Documents (M8) »). La colonne « Comptes » de la liste lit `comptes.total` (détail par état en infobulle) et affiche « — » si le champ manque.

## 5. Erreurs à gérer

`CODE_ECOLE_DEJA_UTILISE` (409) sur le champ code, avec retour à l'étape 1 ; `EMAIL_DEJA_UTILISE` (409) sur l'e-mail du premier administrateur (étape 2) ; `NOM_OBLIGATOIRE`, `SIGLE_INVALIDE`, `FUSEAU_HORAIRE_INVALIDE` (422) sous le nom, le sigle et le fuseau, avec le détail de l'API (retour à l'étape 1 à la création) ; `MOTIF_OBLIGATOIRE` (422) sur le motif de suspension ; `RESSOURCE_INTROUVABLE` (404) en message, ou « École introuvable » sur la fiche ; `NOMBRE_DE_MOIS_INVALIDE` (422) ne peut pas venir du client, qui demande toujours 6 mois. Les 400 de l'API n'ont pas encore de `violations` : le client valide d'abord avec les mêmes contraintes. `LOGO_FORMAT_INVALIDE`, `LOGO_TROP_VOLUMINEUX` (422) sous le champ Logo, avec le détail de l'API ; le navigateur fait d'abord le même contrôle.

Onglet « École » : mêmes refus sous le nom, le sigle et le fuseau ; un 403 (compte sans `PARAM_GERER`) s'affiche en message général. Le compte de la plateforme, qui n'a pas d'école, reçoit « Accès non autorisé » sans appel à l'API.

## 6. Tests d'acceptation (interface)

- Un administrateur d'école ne voit pas l'espace « Écoles clientes » et reçoit « Accès non autorisé » sur `/plateforme` et `/plateforme/ecoles`.
- L'administrateur de la plateforme ne voit que « Tableau de bord » et « Écoles clientes » dans son menu.
- La suspension exige une confirmation et un motif.
- Création : l'étape 2 n'est accessible qu'avec une étape 1 valide ; un code déjà utilisé reste affiché sous le champ et l'utilisateur reste à l'étape 1.
- Le tableau de bord et la fiche n'affichent aucune note, décision ni identité d'étudiant ; les connexions par mois existent aussi en tableau pour les lecteurs d'écran.
- Fiche : une école suspendue affiche la date et le motif de sa suspension et ne propose que « Réactiver l'école » ; une modification n'envoie que les champs changés.
- Onglet « École » : visible avec `PARAM_GERER` seulement ; le code n'est pas modifiable ; activer la double authentification demande une confirmation qui donne le nombre de comptes ; un sigle refusé par l'API s'affiche sous le sigle. Un logo JPG est refusé et l'ancien reste affiché.

## 7. Questions ouvertes

1. ~~Révocation immédiate des sessions à la suspension~~ : tranché par l'API, les sessions sont fermées.
2. ~~Fuseau par défaut~~ : tranché par l'API, `Africa/Douala`.
3. Suppression définitive d'une école (question 3 de l'API) : aucun bouton tant que ce n'est pas tranché.
4. ~~Nombre de comptes par école dans `GET /ecoles`~~ : ajouté à `EcoleReponse` (`comptes`) à la demande de l'équipe.
5. Page d'accueil de l'administrateur de la plateforme : l'entrée « Accueil » (`/`) est retirée de son menu, mais `/` reste joignable et ne le redirige pas vers `/plateforme`. Faut-il rediriger (côté `proxy.ts` ou de la page d'accueil) ?

## 8. Écarts avec les maquettes et les cahiers

- Fiche : « connexions réussies sur 30 jours ou depuis la suspension » est réduit à « sur 30 jours » (écart de l'API).
- Modèles de documents : bouton désactivé. Logo fait (décision 0034 de l'API) : à la création, s'il est refusé, l'école reste créée et le logo s'ajoute depuis la fiche.
- Délibérations et documents : 0 jusqu'à M7 et M8, signalés par `sourcesEnAttente`.
- Session fictive (`DELIBERA_SESSION_FICTIVE`) : le compte fictif porte `ECOLE_GERER` en plus des permissions d'école, pour essayer la console sans l'API ; un vrai compte d'école ne l'a jamais.

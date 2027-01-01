# M2 – Écoles clientes – client web

Spécifications : [SPEC.md](SPEC.md).

## Écrans

| Écran | Route | Cas d'utilisation | État | Branche |
| --- | --- | --- | --- | --- |
| Écoles clientes : liste filtrable, création en deux étapes, suspension avec motif, réactivation, lien vers la fiche | `/plateforme/ecoles` | CU15 | fait, branché sur l'API (lot 1) | `feature/ecoles-console` |
| Tableau de bord de la console : écoles par statut, comptes, délibérations en cours, connexions par mois, comptes par école | `/plateforme` | CU15 | fait, branché sur l'API (lot 2) | `feature/ecoles-lots-2-3` |
| Fiche d'une école : bandeau de suspension, informations, administrateur, utilisation, historique ; modification, suspension, réactivation | `/plateforme/ecoles/[id]` | CU15 | fait, branché sur l'API (lot 2) | `feature/ecoles-lots-2-3` |
| Onglet « École » de « Règles et paramètres » : identité, aperçu, fuseau, double authentification | `/parametres/ecole` | Paramétrer son école | fait, branché sur l'API (lot 3) | `feature/ecoles-lots-2-3` |
| Logo : création, fiche et liste de la console, onglet « École », barre supérieure | — | CU15 | fait (décision 0034 de l'API) | feature/logo-ecole |
| Modèles de documents | — | — | bouton désactivé | — |

Menu : l'administrateur de la plateforme voit « Tableau de bord » et « Écoles clientes » (`ECOLE_GERER`), et plus l'entrée « Accueil », réservée aux comptes d'une école (`ecoleSeulement` dans `lib/navigation.ts`). L'onglet « École » s'atteint par la barre d'onglets de « Règles et paramètres » (`components/espace/onglets-parametres.tsx`), posée aussi sur `/regles` et `/parametres` (pages de M4).

## Appels à l'API

| Verbe | Route de l'API | Où | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/ecoles?size=500&sort=code` | `serveur.ts` (`lireEcoles`) | 401 (session), 403 et autres : `error.tsx` de l'espace |
| POST | `/ecoles` | `actions.ts` (`creerEcole`) | `CODE_ECOLE_DEJA_UTILISE` sous le code, `SIGLE_INVALIDE` sous le sigle, `FUSEAU_HORAIRE_INVALIDE` sous le fuseau (retour à l'étape 1) ; `EMAIL_DEJA_UTILISE` sous l'e-mail |
| POST | `/ecoles/{id}/suspension` | `actions.ts` (`suspendreEcole`) | `MOTIF_OBLIGATOIRE` sous le motif, `RESSOURCE_INTROUVABLE` |
| POST | `/ecoles/{id}/reactivation` | `actions.ts` (`reactiverEcole`) | `RESSOURCE_INTROUVABLE` |
| GET | `/plateforme/utilisation?mois=6` | `serveur.ts` (`lireUtilisationPlateforme`) | 401, 403 et autres (dont `NOMBRE_DE_MOIS_INVALIDE`, que le client ne provoque pas) : `error.tsx` |
| GET | `/ecoles/{id}/fiche` | `serveur.ts` (`lireFicheEcole`) | `RESSOURCE_INTROUVABLE` : « École introuvable » ; un identifiant mal formé n'appelle pas l'API |
| PATCH | `/ecoles/{id}` | `actions.ts` (`modifierEcole`) | `NOM_OBLIGATOIRE` sous le nom, `FUSEAU_HORAIRE_INVALIDE` sous le fuseau, `RESSOURCE_INTROUVABLE` |
| GET | `/ecoles/courante` | `serveur.ts` (`lireEcoleCourante`) | 403 : la page ne l'appelle pas pour un compte sans école (« Accès non autorisé ») |
| PATCH | `/ecoles/courante` | `actions.ts` (`parametrerEcole`) | `NOM_OBLIGATOIRE`, `SIGLE_INVALIDE`, `FUSEAU_HORAIRE_INVALIDE` sous leur champ ; 403 en message général |

Les deux `PATCH` n'envoient que les champs changés (`champsModifies` de `schemas.ts`) : l'API journalise `ECOLE_MODIFIEE` avec l'avant et l'après. Aucun identifiant d'école ne part vers `/ecoles/courante` (BNF12). Après une modification, la console revalide le tableau de bord, la liste et la fiche ; l'onglet « École » revalide toute l'application, dont la barre supérieure.

L'API ne filtre pas la liste : le filtre par statut et la recherche (code, sigle, nom, sans casse ni accents) se font à l'écran (`libelles.ts`). En session fictive, `fictif.ts` tient en mémoire trois écoles inventées (dont une suspendue avec son motif), leur administrateur, leur historique et six mois de connexions ; l'école du compte fictif est celle de code `ECO`. Il imite les refus de l'API (code ou adresse déjà pris, fuseau inconnu, école inconnue). Le compte fictif porte `ECOLE_GERER` en plus des permissions d'école pour essayer la console : un vrai compte d'école ne l'a jamais.

## Composants

- `composants/tableau-de-bord-plateforme` : en-tête avec « Nouvelle école » (la création ouvre la fiche), quatre `StatCard`, rappel « Aucune donnée académique » (`Alert`, avec les sources en attente), barres empilées par école (`Chart` du design system, couleurs des jetons, école suspendue en gris) doublées d'un tableau `sr-only`, comptes par école (`Progress`, lien vers la fiche), état vide.
- `composants/fiche-ecole` : `Breadcrumb`, `Badge` de statut, actions Modifier et Suspendre ou Réactiver, bandeau de suspension (`Alert`), cartes Informations, Administrateurs, Utilisation (`List`) et Historique (`Timeline`).
- `composants/carte-administrateurs` et `dialogue-administrateur` (décision 0045 de l'API) : administrateurs de l'école, « Inviter un administrateur » à tout moment ; pour un administrateur qui n'a pas encore rejoint l'école, « Remplacer » (mauvaise adresse, l'ancien lien ne vaut plus) et « Renvoyer le lien ».
- `composants/dialogue-modification-ecole` : nom, fuseau `Combobox`, double authentification `Switch` ; n'envoie que les champs changés.
- `composants/onglet-ecole` : rappel `Alert`, carte Identité (nom, sigle, code désactivé, `ChampLogo`), carte Aperçu (barre supérieure, en-tête de PV, avec le logo), réglages (fuseau, double authentification avec confirmation `AlertDialog` qui cite `nombreComptesActifs`, modèles de documents désactivés), Annuler et Enregistrer.
- `composants/ecran-ecoles` : en-tête, filtre `ToggleGroup` (toutes, actives, suspendues) et recherche, `DataGrid` avec la colonne « Comptes » (`comptes.total`, détail par état en infobulle, « — » si l'API ne le fournit pas), nom de l'école en lien vers la fiche, menu d'actions par ligne (voir la fiche, suspendre, réactiver).
- `composants/dialogue-nouvelle-ecole` : `Stepper` en deux étapes (école, puis administrateur), fuseau `Combobox` (`Africa/Douala` par défaut), double authentification `Switch`, logo facultatif contrôlé dès le choix puis déposé juste après la création (s'il est refusé, l'école reste créée et un message le dit).
- `composants/champ-logo` : `ChampLogo` (aperçu, dépôt dès le choix, refus sous le champ avec l'ancien logo gardé, retrait confirmé) et `ApercuLogo` (logo servi par le relais, ou sigle sur fond bleu), pour l'onglet « École », la fiche et la liste de la console. `logo.ts` appelle `/ecoles/courante/logo` ou `/ecoles/{id}/logo` par le relais ; `logo-controle.ts` refait dans le navigateur le contrôle de l'API (PNG ou SVG, 1 Mo, carré) ; en session fictive, le relais joue ces routes (`fictif-logo.ts`). La barre supérieure lit `logo` de `/ecoles/courante`.
- `composants/dialogue-suspension` : motif obligatoire (`Textarea`), bouton `destructive`.
- `composants/dialogue-reactivation` : confirmation simple (`AlertDialog`), partagée par la liste et la fiche.

Design system installé pour ces écrans : `ToggleGroup` (et `Toggle`), `FileField` (lot 1) ; `Chart`, `List`, `Timeline` (lots 2 et 3). `Chart` apporte la dépendance `recharts` : voir [docs/decisions/0008-graphiques-recharts.md](../../../docs/decisions/0008-graphiques-recharts.md).

## Tests

- `schemas.test.ts` : contraintes de création, de suspension, de modification et des réglages ; `champsModifies`.
- `libelles.test.ts` : filtre, comptes, actions de l'historique, dernière suspension, mois et période, volume, part, synthèse du tableau de bord, classement par comptes, lignes du graphique.
- `actions.test.ts` : corps envoyés et codes d'erreur de l'API pour la création, la suspension, la réactivation, la modification (seuls les champs transmis, revalidations) et les réglages (`/ecoles/courante`, sans identifiant d'école).
- `composants/dialogue-nouvelle-ecole.test.tsx` : étape 2 seulement après une étape 1 valide, retour à l'étape 1 sur un code pris, logo déposé après la création, fichier non reconnu refusé dès le choix, logo non carré accepté.
- `composants/champ-logo.test.tsx` : dépôt dès le choix puis logo affiché (adresse rechargée), refus affiché avec l'ancien logo gardé, retrait confirmé.
- `logo-controle.test.ts` : PNG, JPEG et SVG de toutes proportions acceptés ; trop gros (plus de 8 192 px de côté ou 1 Mo), SVG sans dimensions, autre format, DTD refusés.
- `fictif-logo.test.ts` : dépôt, lecture (type, politique stricte), retrait journalisé, logo non carré accepté, SVG sans dimensions refusé, 404, routes laissées au relais.
- `composants/ecran-ecoles.test.tsx` : colonne « Comptes », filtre, motif obligatoire, réactivation seule pour une école suspendue.
- `composants/tableau-de-bord-plateforme.test.tsx` : chiffres par statut, rappel « Aucune donnée académique », tableau des connexions pour les lecteurs d'écran, classement par comptes et lien vers la fiche, état vide.
- `composants/fiche-ecole.test.tsx` : bandeau de suspension (date, motif), Réactiver ou Suspendre selon le statut, modification limitée aux champs changés, refus de l'API sous le nom.
- `composants/onglet-ecole.test.tsx` : code non modifiable, confirmation de la double authentification avec le nombre de comptes, renoncement, sigle refusé par l'API sous le champ.

## Écarts et questions ouvertes

Voir le [SPEC.md](SPEC.md), sections 7 et 8 : connexions de la fiche sur 30 jours, modèles de documents à venir, délibérations et documents à 0 jusqu'à M7 et M8, et la question de la redirection de `/` vers `/plateforme` pour l'administrateur de la plateforme.

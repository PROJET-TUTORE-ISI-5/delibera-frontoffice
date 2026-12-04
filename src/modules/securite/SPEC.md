# M1 – Sécurité et accès : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU00, CU12, CU16, CU18, §3.5), cahier de conception (version en ligne de fin novembre 2026 : §2.2, §6.1.7, §6.3, tableau 8 « Connexion et double authentification », « Comptes, rôles et composition du jury »), `SPEC.md` du module `securite` de `delibera-core-api`.
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Connecter les utilisateurs et tenir leur session (côté client : cookies, renouvellement, déconnexion), adapter l'interface à leurs permissions, et offrir à l'administrateur d'école la gestion des comptes et des rôles.

**État** : authentification complète côté client, aux maquettes Figma (itération 0) ; écrans « Utilisateurs » et « Rôles et permissions » à construire (itération 1).

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Couverture (page d'accueil publique) | `/bienvenue` | — | public ; point d'entrée d'un visiteur sans session | `LinearBackground`, `BrandLogo`, `StatCard`, `DecisionBadge`, `Button` |
| Connexion | `/connexion` | CU00 | public | `LinearBackground`, `BrandLogo`, `InputField`, `Button`, `Alert` |
| Connexion avec Google (en cours, refus) | `/connexion` (+ `/connexion/google`, `/retour`, `/termine`) | CU00 **[Proposition]** | public | `Button`, `Alert` |
| Compte désactivé, école suspendue | `/connexion` (après le mot de passe) | CU00 | public | `Alert` |
| Code de vérification | `/connexion/code` | CU00 (double authentification) | public, après connexion | `InputOTP`, `Avatar` |
| Compte verrouillé (5e code faux) | `/connexion/code` | CU00 | public | `Alert` |
| Plus d'accès à l'application | `/connexion/code/plus-d-acces` | CU00 | public | `Alert` |
| Mot de passe oublié, lien envoyé | `/mot-de-passe-oublie` | CU18 | public | `InputField` |
| Nouveau mot de passe, modifié, lien expiré | `/reinitialisation?jeton=…` | CU18 | public (lien de 30 min) | `InputField`, `Progress` |
| Première connexion (mot de passe, double authentification) | `/activation?jeton=…` | CU12 | public (lien de 72 h) | `Stepper`, `InputField`, `Progress`, `InputOTP`, `CopyButton` |
| Vos accès | `/mon-compte/acces` | CU12 | connecté | `Stepper`, `Card` |
| Changement imposé | `/mon-compte/mot-de-passe` | CU00 (première connexion) | connecté | `InputField`, `Progress` |
| Session expirée | toute page de l'espace (boîte de dialogue) | CU00 | connecté | `Dialog`, `InputField` |
| Utilisateurs (comptes, fiche, création, modification, actions) | `/utilisateurs`, `/utilisateurs?compte=<id>` | CU12 | `UTILISATEUR_GERER` | `PageHeader`, `StatCard`, `FilterBar`, `SelectMenu`, `DataGrid`, `Badge`, `Avatar`, `DropdownMenu`, `Sheet`, `Dialog`, `Select`, `DateField`, `AlertDialog`, `Toast` |
| Rôles et permissions | `/roles` | CU16 | `ROLE_GERER` | `DataGrid`, `CheckboxTree`, `Dialog` |
| Menu utilisateur | barre supérieure | CU00 (déconnexion) | connecté | `NavUser` |

## 3. Comportement attendu

### 3.1. Connexion (en place)
- Message d'échec **neutre** : « Adresse e-mail ou mot de passe incorrect, ou compte indisponible. » Jamais de distinction entre compte inconnu, mot de passe faux, compte verrouillé ou école suspendue.
- L'e-mail saisi est conservé après un échec ; le mot de passe ne l'est jamais.
- `?suite=` ramène à la page demandée après connexion (`suiteSure`).
- Double authentification : `jetonIntermediaire` gardé 5 min dans le cookie `delibera_code`, puis `/connexion/code`.
- `doitChangerMotDePasse` : redirection vers `/mon-compte/mot-de-passe` ; la coquille de l'espace y renvoie tant que ce n'est pas fait.
- **Confidentialité (planche Figma « Règles »)** : rien ne révèle l'existence d'un compte avant la vérification du mot de passe. Les écrans dédiés « Compte désactivé » et « Accès de l'école suspendu » ne s'affichent que si l'API les signale **après** un mot de passe correct (`COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE`, section 5) ; sinon, message neutre.
- Code faux : « Code incorrect ou expiré », avec le nombre d'essais restants si l'API le donne. Au 5e code faux (`COMPTE_VERROUILLE`), écran « Compte verrouillé » avec l'heure de déverrouillage et un compte à rebours ; l'étape du code est oubliée.
- Écran du code : carte d'identité (initiales, nom, école) lue par `/auth/code/contexte`, avec « Changer » pour revenir à la connexion. Lien « Plus d'accès à votre application ? » vers un écran qui renvoie à l'administrateur.
- Visiteur sans session sur `/` : redirection vers la couverture `/bienvenue`. Utilisateur connecté sur `/bienvenue` ou `/connexion` : redirection vers l'accueil (`proxy.ts`).
- **Session expirée** pendant le travail : le client du navigateur signale le 401 ; une boîte de dialogue propose de se reconnecter sans quitter la page (même Server Function `connecter`), ou de se déconnecter.

### 3.1 bis. Connexion avec Google **[Proposition]**
- Le bouton « Continuer avec Google » ouvre une fenêtre séparée ; la page affiche « Connexion avec Google » avec « Annuler ». Si le navigateur bloque la fenêtre, la page entière part chez Google.
- L'échange OAuth 2.0 (code d'autorisation) est mené **côté serveur** : `/connexion/google` demande l'URL à l'API et pose le cookie d'état (`delibera_google`, `SameSite=Lax`, 10 min) ; `/connexion/google/retour` vérifie `state` et fait échanger le code par l'API ; `/connexion/google/termine` prévient la fenêtre d'origine (`postMessage`, même origine). Voir `docs/decisions/0006-connexion-google.md`.
- Adresse Google non rattachée à un compte : message dédié sur la page de connexion (`COMPTE_GOOGLE_NON_RATTACHE`). Les comptes restent créés par l'administrateur.

### 3.2. Mot de passe oublié, réinitialisation, activation (en place)
- La demande de lien répond toujours la même chose, que l'adresse existe ou non.
- 10 caractères au minimum, une majuscule et une minuscule, un chiffre, confirmation identique (`schemas.ts`) ; jauge de robustesse et liste des critères sous le champ ; le bouton reste désactivé tant que tout n'est pas rempli. Critères **[Proposition]** : l'API reste juge (BNF05).
- « Lien envoyé » : même écran que l'adresse existe ou non ; renvoi possible après 45 s.
- Lien expiré ou déjà utilisé (lecture du contexte ou envoi refusé) : écran « Ce lien a expiré », qui invite à demander un nouveau lien.
- Activation (première connexion) : étapes « Mot de passe », « Vérification » (si l'école exige la double authentification : QR code, clé secrète copiable, code à 6 chiffres) et « Vos accès » (rôles, périmètres et périodes lus dans `/moi`).

### 3.3. Utilisateurs (CU12, en place, maquettes « Utilisateurs – … »)
- Tableau des comptes **de l'école** : nom, prénom, e-mail, rôles avec périmètre et période, statut (actif, en attente d'activation, verrouillé, désactivé), dernière connexion. Filtres par rôle, statut et périmètre ; recherche par nom ou e-mail.
- Création : nom, prénom, e-mail, puis un ou plusieurs rôles, chacun avec un type de périmètre (`ECOLE`, `CYCLE`, `NIVEAU`), le périmètre visé (liste issue du référentiel M3) et une période (date de début, date de fin facultative). Message de confirmation : un lien d'activation valable 72 h est envoyé.
- Actions par compte (menu) : modifier, affecter ou retirer un rôle, désactiver ou réactiver (avec `ConfirmButton` qui rappelle que les sessions sont révoquées immédiatement), renvoyer le lien d'activation **[Proposition]**.
- Le maquettage Figma « Utilisateurs – comptes » (équipe Delibera Plateform) sert de référence visuelle.
- Quatre indicateurs en tête (actifs, en attente d'activation, verrouillés, désactivés) ; un clic filtre le tableau sur ce statut.
- Menu « … » selon le statut : actif (fiche, modifier, journal, désactiver) ; en attente (modifier, **renvoyer le lien d'activation**, journal, désactiver) ; verrouillé (« verrouillé jusqu'à 10:47 », fiche, modifier, **déverrouiller**, **réinitialiser la double authentification**, journal, désactiver) ; désactivé (fiche, **réactiver**, journal). On ne peut pas désactiver son propre compte.
- Fiche latérale (`?compte=<id>`) : statut, dernière connexion et échecs depuis, sessions ouvertes, rôles avec périmètre et période, jurys (qualité, délibération, état), double authentification (exigée ou non, date d'enregistrement) avec « Réinitialiser » après vérification de l'identité.
- Désactivation et réinitialisation de la double authentification : boîte de confirmation qui rappelle les conséquences (sessions fermées, rôles conservés, nouveau QR code). Chaque action se termine par une notification.
- Formulaire : prénom, nom, adresse (non modifiable ensuite : identifiant de connexion), rôles (rôle, type de périmètre, cycle ou niveau, du … au …), case « Envoyer le lien d'activation maintenant ». Aucun rôle n'est obligatoire : un membre de jury peut n'avoir aucun rôle.
- « Voir le journal du compte » ouvre `/audit?utilisateur=<id>` (écran du module audit, à construire).

### 3.4. Rôles et permissions (CU16, à construire)
- Matrice rôles × permissions (`CheckboxTree` groupé par module M1 à M10).
- Rôles prédéfinis en lecture seule, avec l'action « Dupliquer ». Rôles personnalisés : code, libellé, permissions cochées.
- `ECOLE_GERER` n'est jamais proposée. Un rôle encore attribué ne peut pas être supprimé (message de l'API).

## 4. Contrat de l'API

Routes du `SPEC.md` de l'API (section 9), toutes **[Proposition]** tant qu'elles ne sont pas dans le Swagger. Le client attend les formes suivantes (`types.ts`) :

| Verbe | Route | Appelée par | Corps | Réponse attendue |
| --- | --- | --- | --- | --- |
| POST | `/auth/connexion` | `actions.ts` | `{ email, motDePasse }` | `ResultatConnexion { doubleAuthentificationRequise, doitChangerMotDePasse, jetons?, jetonIntermediaire? }` |
| POST | `/auth/code` | `actions.ts` | `{ jetonIntermediaire, code }` | `JetonsSession` |
| POST | `/auth/renouvellement` | `proxy.ts`, relais | `{ jetonRenouvellement }` | `JetonsSession { jetonAcces, jetonRenouvellement, expireDans }` (secondes) |
| POST | `/auth/deconnexion` | `actions.ts` | — (jeton) | 204 |
| POST | `/auth/mot-de-passe-oublie` | `actions.ts` | `{ email }` | 202 ou 204, toujours |
| POST | `/auth/reinitialisation` | `actions.ts` | `{ jeton, nouveauMotDePasse }` | 204 |
| POST | `/auth/activation` | `actions.ts` | `{ jeton, motDePasse }` | **[Proposition]** `ResultatActivation { jetons?, enrolement?: { jetonIntermediaire, cleSecrete, qrCode } }` (`qrCode` en `data:image/…`) |
| POST | `/auth/activation/contexte` | `serveur.ts` | `{ jeton }` | **[Proposition]** `ContexteActivation { titulaire, doubleAuthentificationExigee }` ; 4xx si le lien est expiré |
| POST | `/auth/reinitialisation/contexte` | `serveur.ts` | `{ jeton }` | **[Proposition]** `{ email }` ; 4xx si le lien est expiré |
| POST | `/auth/code/contexte` | `serveur.ts` | `{ jetonIntermediaire }` | **[Proposition]** `{ titulaire: { prenom, nom, email, ecole? } }` |
| POST | `/auth/totp/activation` | `actions.ts` | `{ jetonIntermediaire, code }` | **[Proposition]** `JetonsSession` |
| POST | `/auth/google/autorisation` | `google.ts` | `{ redirection }` | **[Proposition]** `{ url, etat }` (`url` sur `https://accounts.google.com/`) |
| POST | `/auth/google/connexion` | `google.ts` | `{ code, redirection }` | **[Proposition]** `ResultatConnexion` (comme `/auth/connexion`) |
| PUT | `/moi/mot-de-passe` | `actions.ts` | `{ ancienMotDePasse, nouveauMotDePasse }` | 204 |
| GET | `/moi` | `serveur.ts` (`lireMoi`) | — | `Moi { id, nom, prenom, email, ecole?, permissions[], affectations[], jurys[{ deliberationId, qualite }], doitChangerMotDePasse }` |
| GET | `/utilisateurs` | `utilisateurs/serveur.ts` | — | **[Proposition]** `CompteResume[]` : tous les comptes de l'école du jeton `{ id, prenom, nom, email, statut, affectations[{ id, roleId, roleCode, role, typePerimetre, perimetreId?, perimetre?, debut, fin? }], derniereConnexion?, verrouilleJusqua? }` |
| GET | `/utilisateurs/{id}` | `utilisateurs/serveur.ts` | — | **[Proposition]** `CompteDetail` : `CompteResume` + `{ creeLe, creePar?, echecsDepuisConnexion, sessionsOuvertes, jurys[{ deliberationId, libelle, qualite, etat }], doubleAuthentification { exigee, enregistreeLe? } }` |
| POST | `/utilisateurs` | `utilisateurs/actions.ts` | `{ prenom, nom, email, affectations[{ roleId, typePerimetre, perimetreId?, debut, fin? }], envoyerLien }` | 201 ; `EMAIL_DEJA_UTILISE` (409) |
| PUT | `/utilisateurs/{id}` | `utilisateurs/actions.ts` | `{ prenom, nom, affectations[…] }` (remplace les affectations) | 200 ou 204 **[Proposition]**, à la place de `PATCH` + `/affectations` |
| POST | `/utilisateurs/{id}/desactivation`, `/reactivation` | `utilisateurs/actions.ts` | — | 204 |
| POST | `/utilisateurs/{id}/deverrouillage`, `/lien-activation`, `/double-authentification/reinitialisation` | `utilisateurs/actions.ts` | — | **[Proposition]** 204 |
| GET | `/roles?attribuables=true` | `utilisateurs/serveur.ts` | — | **[Proposition]** `[{ id, code, libelle }]` sans `ECOLE_GERER` |
| GET | `/referentiel/perimetres` | `utilisateurs/serveur.ts` | — | **[Proposition]** `[{ id, type: CYCLE \| NIVEAU, libelle }]` (référentiel M3) |
| GET, POST, PUT, DELETE | `/roles`, `/roles/{id}`, `/roles/{id}/duplication` | CU16 | | |
| GET | `/permissions` | CU16 | | |

**Besoins envers l'API** (à transmettre à l'équipe backend) :
1. Le **`jetonIntermediaire`** de la double authentification : le `SPEC.md` de l'API prévoit `verifierCode(utilisateurId, code)`. Le client ne doit pas envoyer un identifiant d'utilisateur choisi par le navigateur : il demande un jeton court, signé, remis à la connexion. **[Proposition]**
2. **`expireDans`** (secondes) dans `JetonsSession`, pour faire expirer le cookie avant le jeton.
3. **`/moi`** doit renvoyer les **jurys** (délibération et qualité) en plus des permissions des rôles, et `doitChangerMotDePasse`.
4. Un libellé de rôle lisible dans `affectations` (affiché sous le nom de l'utilisateur), et la **période** (`debut`, `fin`) de chaque affectation (écran « Vos accès »).
5. Les **codes d'erreur** de la section 5 (`COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE`, `COMPTE_VERROUILLE` avec `deverrouillageA`, `CODE_INCORRECT` avec `tentativesRestantes`, `LIEN_EXPIRE`, `COMPTE_GOOGLE_NON_RATTACHE` avec `email`) en extensions du `ProblemDetail`, avec `titulaire` pour les écrans dédiés. Ils ne doivent être renvoyés **qu'après** la vérification du mot de passe. **[Proposition]**

## 5. Erreurs à gérer

| Code ou statut | Où | Affichage |
| --- | --- | --- |
| 400, 401, 403, 404, 422, 423 sur `/auth/connexion` | Connexion | Message neutre (section 3.1) |
| `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` (mot de passe vérifié) | Connexion, retour de Google | Écran dédié **[Proposition]** |
| `CODE_INCORRECT` (`tentativesRestantes`) | Code, activation | Erreur sur le champ du code |
| `COMPTE_VERROUILLE` (`deverrouillageA`) | Code | Écran « Compte verrouillé » |
| 401 sur `/auth/code` | Code | « Cette étape a expiré » : retour à la connexion |
| `LIEN_EXPIRE` ou 4xx sur un lien | Réinitialisation, activation | Écran « Ce lien a expiré » |
| `COMPTE_GOOGLE_NON_RATTACHE` (`email`) | Retour de Google | Message sur la page de connexion |
| 502 `API_INJOIGNABLE` | Partout | « Le serveur de la plateforme est injoignable. Réessayez dans un instant. » |
| `EMAIL_DEJA_UTILISE` | Création d'un compte | Erreur sur le champ e-mail |
| Rôle attribué, code déjà utilisé | Rôles | `detail` de l'API |
| 401 ailleurs | Toute page | Boîte « Session expirée » dans l'espace ; sinon retour à `/connexion?suite=…` |

## 6. Tests d'acceptation (interface)

- Sans session, toute page de l'espace renvoie vers `/connexion?suite=<page>` ; après connexion, l'utilisateur arrive sur cette page. *(en place, vérifié)*
- Un échec de connexion affiche le message neutre et conserve l'e-mail. *(en place)*
- Un jeton d'accès expiré avec un jeton de renouvellement valide : la page s'affiche sans repasser par la connexion, avec de nouveaux cookies. *(en place, vérifié)*
- Un jeton de renouvellement refusé : cookies effacés, retour à la connexion. *(en place, vérifié)*
- Le relais refuse `/v1/auth/**`, une modification venue d'un autre site et un chemin hors `v1`. *(en place, tests `route.test.ts`)*
- Le menu d'un gestionnaire ne montre ni « Utilisateurs », ni « Journal d'audit », ni « Écoles clientes » ; celui d'un membre de jury sans rôle montre « Délibérations ». *(en place, tests `navigation.test.ts`)*
- `/utilisateurs` sans `UTILISATEUR_GERER` affiche « Accès non autorisé ». *(en place)*
- La création d'un compte avec un e-mail déjà utilisé affiche l'erreur sur le champ. *(en place)*
- La désactivation d'un compte demande une confirmation qui rappelle la révocation des sessions. *(en place)*
- Le menu d'un compte dépend de son statut ; on ne peut pas désactiver son propre compte. *(en place, tests `menu-compte.test.tsx`)*
- `ECOLE_GERER` n'apparaît pas dans la matrice d'une école ; un rôle prédéfini n'est pas modifiable.

## 7. Questions ouvertes

1. Contrat de la double authentification (`jetonIntermediaire`, section 4) : à valider avec l'équipe backend.
2. Enrôlement TOTP : proposé à l'étape « Vérification » de la première connexion (maquettes). Reste à confirmer le contrat (`/auth/activation` qui renvoie `enrolement`, puis `/auth/totp/activation`).
5. Connexion avec Google : à valider avec l'équipe backend (client OAuth, rattachement par adresse e-mail, double authentification après Google).
6. Critères du mot de passe affichés (majuscule, minuscule, chiffre) : à aligner sur la politique réelle de l'API (BNF05).
3. Durée de vie du jeton de renouvellement (question ouverte de l'API) : le cookie dure 8 h par défaut (`DELIBERA_DUREE_RENOUVELLEMENT`).
7. Contrat des comptes (section 4) : `PUT /utilisateurs/{id}` qui remplace les affectations, routes de déverrouillage, de renvoi du lien et de réinitialisation de la double authentification, liste des périmètres.
8. Un compte sans aucun rôle (membre de jury seulement) est-il permis à la création ?
4. Écran « Mon profil » (menu utilisateur) : prévu par le design system (`NavUser`), absent des cahiers.

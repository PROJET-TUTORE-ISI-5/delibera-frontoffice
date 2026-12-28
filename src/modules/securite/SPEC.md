# M1 – Sécurité et accès : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU00, CU12, CU16, CU18, §3.5), cahier de conception (version en ligne de fin novembre 2026 : §2.2, §6.1.7, §6.3, tableau 8 « Connexion et double authentification », « Comptes, rôles et composition du jury »), `SPEC.md` du module `securite` de `delibera-core-api`.
> **Maquettes Figma** : [Écrans – Authentification](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=92-5100) · [Connexion – règles de confidentialité](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=243-42698) · [Écrans – Gestion des utilisateurs](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=34-1155) · [Écrans – Barre supérieure et Mon compte](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=213-40275).
> **Prototype Figma** : [connexion et double authentification](https://www.figma.com/proto/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=92-5107&starting-point-node-id=92%3A5107).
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
| Menu utilisateur | barre supérieure | CU00 (déconnexion) | connecté | `DropdownMenu` : identité, rôle et périmètre, école, « Mon compte », « Se déconnecter » |
| Mon compte | `/mon-compte` (entrée « Mon profil » du menu) | Gérer son compte | connecté | `PageHeader`, `Card`, `Button`, `Dialog` (mot de passe, application), `InputField`, `InputOTP`, `Stepper`, `Toast` |
| Fiche d'un utilisateur | `Sheet` depuis `/utilisateurs` [Proposition] | CU12 | `UTILISATEUR_GERER` | `Sheet`, `List`, `Button`, `AlertDialog`, `Toast` |

Maquettes : Figma, sections « Écrans – Gestion des utilisateurs » et « Écrans – Barre supérieure et Mon compte ».

## 3. Comportement attendu

### 3.1. Connexion (en place)
- E-mail et mot de passe sur le même écran ; rien n'est envoyé avant « Se connecter » (décidé le 04/12/2026) (Figma : « Connexion », « Connexion – échec (message neutre) »).
- Message d'échec **neutre** : « Adresse e-mail ou mot de passe incorrect, ou compte indisponible. » Jamais de distinction entre compte inconnu, mot de passe faux, compte non activé ou compte verrouillé, ni de nombre de tentatives restantes.
- **[Proposition]** Après vérification du mot de passe seulement, l'écran du code peut être explicite : `CODE_INVALIDE` avec `tentativesRestantes` (« Il vous reste 3 tentatives »), puis 423 `COMPTE_VERROUILLE` avec `verrouilleJusqua` → écran « Compte verrouillé » (Figma).
- Connexion Google refusée : l'adresse Google non rattachée peut être citée, car seule la personne qui vient de s'authentifier chez Google la voit (Figma : « Connexion – compte Google non rattaché »).
- **[Proposition, à implémenter]** Mot de passe correct, mais compte désactivé ou école suspendue : l'API répond 403 `COMPTE_DESACTIVE` ou `ECOLE_SUSPENDUE`, et le client affiche l'écran dédié (Figma : « Compte désactivé », « Connexion refusée – école suspendue »). Aucun motif ; invitation à contacter l'école ; bouton « Retour à la connexion ». Avec un mot de passe faux, le message reste neutre.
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
- Tableau des comptes **de l'école** : nom, prénom, e-mail, rôles valables aujourd'hui (libellés : la liste de l'API ne donne ni périmètre ni période, qui sont sur la fiche), statut (actif, en attente d'activation, verrouillé, désactivé), dernière connexion. Filtres par rôle et par statut ; recherche par nom ou e-mail. Pas de filtre par périmètre tant que l'API ne le permet pas (besoin 6, section 4).
- Création : nom, prénom, e-mail, puis un ou plusieurs rôles, chacun avec un type de périmètre (`ECOLE`, `CYCLE`, `NIVEAU`), le périmètre visé (liste issue du référentiel M3) et une période (date de début, date de fin facultative). Message de confirmation : un lien d'activation valable 72 h est envoyé.
- Actions par compte (menu `DropdownMenu`, selon le statut) **[Proposition]** :
  - tous : voir la fiche, modifier le compte, voir le journal du compte ;
  - verrouillé : « Déverrouiller le compte », sans confirmation, avec un message ;
  - en attente d'activation : « Renvoyer le lien d'activation » (message : nouveau lien de 72 h, l'ancien ne fonctionne plus) ;
  - application d'authentification enregistrée : « Réinitialiser la double authentification », confirmation `AlertDialog` (destructive) qui rappelle de vérifier l'identité, la fermeture des sessions et le nouveau QR code ;
  - actif : « Désactiver le compte », confirmation `AlertDialog` (destructive) qui rappelle la fermeture des sessions ; désactivé : « Réactiver le compte ».
- Fiche (`Sheet`) : statut, dernière connexion et échecs, sessions ouvertes, rôles avec périmètre et période, jurys, état de la double authentification avec le bouton de réinitialisation.
- Le maquettage Figma « Utilisateurs – comptes » (équipe Delibera Plateform) sert de référence visuelle.
- Quatre indicateurs en tête (actifs, en attente d'activation, verrouillés, désactivés) ; un clic filtre le tableau sur ce statut.
- Menu « … » selon le statut : actif (fiche, modifier, journal, désactiver) ; en attente (modifier, **renvoyer le lien d'activation**, journal, désactiver) ; verrouillé (« verrouillé » ; l'heure de fin est sur la fiche, fiche, modifier, **déverrouiller**, **réinitialiser la double authentification**, journal, désactiver) ; désactivé (fiche, **réactiver**, journal). On ne peut pas désactiver son propre compte.
- Fiche latérale (`?compte=<id>`) : statut (et fin du verrouillage), dernière connexion et échecs depuis, sessions ouvertes, rôles avec périmètre et période, jurys (qualité, délibération, état), double authentification (exigée ou non, date d'enregistrement) avec « Réinitialiser » après vérification de l'identité.
- Désactivation et réinitialisation de la double authentification : boîte de confirmation qui rappelle les conséquences (sessions fermées, rôles conservés, nouveau QR code). Chaque action se termine par une notification.
- Formulaire : prénom, nom, adresse (non modifiable ensuite : identifiant de connexion), rôles (rôle, type de périmètre, cycle ou niveau, du … au …). L'API envoie toujours le lien d'activation à la création : pas de case « envoyer maintenant ». Aucun rôle n'est obligatoire : un membre de jury peut n'avoir aucun rôle.
- La modification part de la fiche (`GET /utilisateurs/{id}`), seule à donner les affectations : depuis la liste, « Modifier le compte » ouvre la fiche, puis le formulaire. À l'enregistrement, le client corrige le nom (`PATCH`), ajoute les rôles nouveaux ou modifiés (`POST …/affectations`), puis retire les autres (`DELETE …/affectations/{id}`). Un rôle refusé s'affiche sous le champ de sa ligne ; ce qui a été enregistré avant le refus le reste.
- « Voir le journal du compte » ouvre `/audit?utilisateur=<id>` (écran du module audit, à construire).

### 3.3 bis. Menu de l'utilisateur et « Mon compte » (en place, branché sur l'API)
- Barre supérieure : logo et sigle de l'école (repli : sigle dans un carré si aucun logo) ; le nom complet de l'école est dans le menu de l'utilisateur.
- Menu : nom, e-mail, rôle et périmètre, école ; « Mon compte » ; « Changer de thème » (bascule clair / sombre, fiche 0018) ; « Se déconnecter ».
- « Mon compte » : informations en lecture seule (nom, e-mail, école, création du compte), rôles et périmètres, jurys ; mot de passe (date de dernière modification, « Changer le mot de passe ») ; application d'authentification (date d'enregistrement, « Changer d'application ») ; sessions ouvertes (appareil, début, dernière activité, « Fermer », « Fermer les autres sessions ») ; apparence (thème Clair, Sombre ou Système, retenu dans le navigateur, fiche 0018).
- Changer le mot de passe (`Dialog`) : actuel, nouveau avec robustesse et règles, confirmation ; « Enregistrer » désactivé tant que le formulaire n'est pas valide ; rappel que les autres sessions seront fermées.
- Changer d'application : code de l'application actuelle, puis QR code et code de la nouvelle application (mêmes composants que l'enrôlement de la première connexion). L'ancienne application reste seule valable jusqu'à la confirmation ; « Changer d'application » n'est proposé que si une application est enregistrée.
- Un mot de passe actuel ou un code faux compte dans les 5 échecs du verrouillage (15 minutes) : l'erreur le rappelle, puis 423 affiche l'heure de fin.
- Sessions : appareil lu dans l'en-tête `User-Agent` (« Chrome · Windows »), ouverture et dernière activité ; « Session actuelle » sans bouton ; « Fermer les autres sessions » n'apparaît que s'il y en a. Le client web transmet à l'API le `User-Agent` et l'adresse du navigateur à l'ouverture de la session (sans quoi l'API verrait ceux du serveur Next.js).

### 3.3 ter. Un compte, plusieurs écoles (décision 0044 de l'API)

- **Sélecteur d'école** : si `/moi` renvoie des `autresEcoles`, la vignette de l'école dans la barre supérieure ouvre un menu. Choisir une école appelle `POST /moi/ecole-active`. Seul le cookie du jeton d'accès est remplacé, la session et le jeton de renouvellement restent les mêmes. L'écran revient ensuite au tableau de bord. La connexion suivante s'ouvre dans la dernière école choisie.
- **Invitation** : à la création, si l'adresse saisie est celle d'un compte d'une autre école, l'API invite ce compte au lieu de le créer (réponse au statut `INVITATION_ENVOYEE`, message dédié).
  - Le menu propose « Renvoyer l'invitation » et « Retirer l'invitation », sans désactivation.
  - La fiche ne montre que le nom, l'adresse et les rôles préparés.
- **Page publique `/invitation?jeton=`** : elle s'ouvre avec ou sans session. Elle présente l'école qui invite et propose « Accepter » ou « Refuser » (`/auth/invitation/{contexte,acceptation,refus}`). Un lien expiré, déjà utilisé ou retiré affiche un écran dédié.
- **Compte partagé** (`partage`) :
  - le nom et l'adresse sont figés dans le formulaire ;
  - l'identité n'est envoyée (PATCH) que si elle a changé, pour que les rôles restent modifiables ;
  - « Retirer de l'école » appelle `DELETE /utilisateurs/{id}/rattachement`.

### 3.4. Rôles et permissions (CU16, aligné sur l'API)
- Liste des rôles (prédéfinis d'abord) avec leur nombre de permissions ; éditeur du rôle ouvert : code sous le titre, libellé, matrice des permissions (`CheckboxTree` groupé par module, titré par le nom du module du cahier de conception, tableau 5 ; deux colonnes).
- Rôles prédéfinis en lecture seule, avec l'action « Dupliquer ». Rôles personnalisés : code (saisi à la création, en majuscules, puis figé), libellé, permissions cochées.
- « Dupliquer » ouvre une boîte qui demande le code et le libellé de la copie (proposés : `<CODE>_COPIE`, « Copie de <libellé> ») ; la copie reprend les permissions et s'ouvre dans l'éditeur.
- `ECOLE_GERER` n'est jamais proposée. Un rôle encore attribué, même par une affectation échue, ne peut pas être supprimé (`ROLE_ATTRIBUE`, message de l'API) : la confirmation le rappelle, faute de savoir combien de comptes le portent (besoin 9, section 4).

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
| PUT | `/moi/mot-de-passe` | `mon-compte/actions.ts` (`changerMonMotDePasse`) | `{ motDePasseActuel, nouveauMotDePasse }` (Swagger) | 204 ; les autres sessions du compte sont fermées, la courante reste ouverte. `MOT_DE_PASSE_ACTUEL_INCORRECT`, `MOT_DE_PASSE_NON_CONFORME` (`reglesNonRespectees`) (422), `COMPTE_VERROUILLE` (423) |
| GET | `/moi/sessions` | `mon-compte/serveur.ts` (`lireSessions`) | — | `SessionReponse[] { id, appareil \| null, adresseIp \| null, ouverteLe, derniereActivite, courante }` (UTC), de la plus récemment active à la plus ancienne |
| DELETE | `/moi/sessions/{sessionId}` | `mon-compte/actions.ts` (`fermerUneSession`) | — | 204 ; `RESSOURCE_INTROUVABLE` (404 : inconnue, déjà fermée ou d'un autre compte) |
| POST | `/moi/sessions/fermeture-des-autres` | `mon-compte/actions.ts` (`fermerLesAutresSessions`) | — | 200, `{ sessionsFermees }` |
| POST | `/moi/application-authentification` | `mon-compte/actions.ts` (`demarrerChangementApplication`) | `{ code }` (application actuelle) | 200, `{ secret, uri }` (`otpauth://`, QR code dessiné par le client) ; `AUCUNE_APPLICATION_AUTHENTIFICATION` (409), `CODE_INVALIDE` (`tentativesRestantes`, 422), `COMPTE_VERROUILLE` (423) |
| POST | `/moi/application-authentification/confirmation` | `mon-compte/actions.ts` (`confirmerChangementApplication`) | `{ code }` (nouvelle application) | 204 ; `ENROLEMENT_NON_DEMARRE` (409), `CODE_INVALIDE` (422), `COMPTE_VERROUILLE` (423) |
| GET | `/moi` | `serveur.ts` (`lireMoi`) | — | `Moi { id, nom, prenom, email, ecole?, permissions[], affectations[], jurys[{ deliberationId, qualite }], doitChangerMotDePasse }` |
| GET | `/utilisateurs?size=1000` | `utilisateurs/serveur.ts` | — | Page de `UtilisateurResumeReponse` `{ id, prenom, nom, email, statut, derniereConnexion \| null, roles: string[] }` (libellés des rôles valables aujourd'hui), triée par nom puis prénom. Le client lit `content` |
| GET | `/utilisateurs/{id}` | `utilisateurs/serveur.ts`, `utilisateurs/actions.ts` (avant une modification) | — | `FicheUtilisateurReponse` `{ id, prenom, nom, email, statut, creeLe, derniereConnexion, nbEchecs, verrouilleJusqua, sessionsOuvertes, doubleAuthentificationExigee, totpEnregistreLe, affectations[{ id, roleId, roleCode, roleLibelle, typePerimetre, perimetreId, perimetreLibelle, dateDebut, dateFin, valide }], jurys }` ; `jurys` reste vide tant que M7 n'existe pas |
| POST | `/utilisateurs` | `utilisateurs/actions.ts` | `{ email, prenom, nom, affectations[{ roleId, typePerimetre, perimetreId \| null, dateDebut, dateFin \| null }] }` | 201 ; le lien d'activation (72 h) part toujours. `EMAIL_DEJA_UTILISE` (409), `RESSOURCE_INTROUVABLE` (404, rôle), 422 de la section 5 |
| PATCH | `/utilisateurs/{id}` | `utilisateurs/actions.ts` | `{ prenom, nom }` (un champ absent ne change pas ; le client n'envoie pas l'adresse) | 200, fiche |
| POST | `/utilisateurs/{id}/affectations` | `utilisateurs/actions.ts` | `{ roleId, typePerimetre, perimetreId \| null, dateDebut, dateFin \| null }` | 201 ; 404 (rôle), 422 de la section 5 |
| DELETE | `/utilisateurs/{id}/affectations/{affectationId}` | `utilisateurs/actions.ts` | — | 204 ; les sessions du compte sont fermées |
| POST | `/utilisateurs/{id}/desactivation`, `/reactivation`, `/deverrouillage`, `/reinitialisation-double-authentification` | `utilisateurs/actions.ts` | — | 200, fiche ; `COMPTE_NON_VERROUILLE` (409) |
| POST | `/utilisateurs/{id}/lien-activation` | `utilisateurs/actions.ts` | — | 204 ; `COMPTE_DEJA_ACTIVE` (409) |
| GET | `/roles` | `utilisateurs/serveur.ts`, `roles/serveur.ts` | — | `[{ id, code, libelle, predefini, permissions }]` : rôles prédéfinis puis de l'école, jamais celui de la plateforme. Permission `ROLE_GERER` ou `UTILISATEUR_GERER` |
| GET | `/cycles`, `/niveaux` (M3) | `utilisateurs/serveur.ts` | — | Pages `CycleResponse` et `NiveauResponse` (Swagger). Le client en tire les périmètres `{ id, type: CYCLE \| NIVEAU, libelle }` (`versPerimetres`) : l'API n'a pas de route `/referentiel/perimetres` (décision du 08/12/2026, `docs/integration-m3-referentiel.md` § 7) |
| POST | `/roles` | `roles/actions.ts` (`creerRole`) | `{ code, libelle, permissions }` (code de 40 caractères au plus, mis en majuscules ; libellé de 100 au plus) | 201, rôle ; `CODE_ROLE_DEJA_UTILISE` (409, code d'un rôle de l'école ou prédéfini), `PERMISSION_INCONNUE`, `PERMISSION_RESERVEE_PLATEFORME` (422) |
| PUT | `/roles/{id}` | `roles/actions.ts` (`modifierRole`) | `{ libelle, permissions }` (le code ne change pas ; les permissions remplacent les actuelles) | 200, rôle ; 404, `ROLE_PREDEFINI_NON_MODIFIABLE` (422) |
| POST | `/roles/{id}/duplication` | `roles/actions.ts` (`dupliquerRole`) | `{ code, libelle }` | 201, copie dans l'école avec les permissions de l'original ; `CODE_ROLE_DEJA_UTILISE` (409) ; 404 pour le rôle de la plateforme |
| DELETE | `/roles/{id}` | `roles/actions.ts` (`supprimerRole`) | — | 204 ; `ROLE_ATTRIBUE` (409, même pour une affectation échue), `ROLE_PREDEFINI_NON_MODIFIABLE` (422) |
| GET | `/permissions` | `roles/serveur.ts` | — | `[{ code, libelle, module }]` triées par module puis code, sans `ECOLE_GERER`. Permission `ROLE_GERER` |

**Besoins envers l'API** (à transmettre à l'équipe backend) :
1. Le **`jetonIntermediaire`** de la double authentification : le `SPEC.md` de l'API prévoit `verifierCode(utilisateurId, code)`. Le client ne doit pas envoyer un identifiant d'utilisateur choisi par le navigateur : il demande un jeton court, signé, remis à la connexion. **[Proposition]**
2. **`expireDans`** (secondes) dans `JetonsSession`, pour faire expirer le cookie avant le jeton.
3. **`/moi`** doit renvoyer les **jurys** (délibération et qualité) en plus des permissions des rôles, et `doitChangerMotDePasse`.
4. Un libellé de rôle lisible dans `affectations` (affiché sous le nom de l'utilisateur), et la **période** (`debut`, `fin`) de chaque affectation (écran « Vos accès »).
5. Les **codes d'erreur** de la section 5 (`COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE`, `COMPTE_VERROUILLE` avec `deverrouillageA`, `CODE_INCORRECT` avec `tentativesRestantes`, `LIEN_EXPIRE`, `COMPTE_GOOGLE_NON_RATTACHE` avec `email`) en extensions du `ProblemDetail`, avec `titulaire` pour les écrans dédiés. Ils ne doivent être renvoyés **qu'après** la vérification du mot de passe. **[Proposition]**
6. **Filtrer les comptes par périmètre** : la liste (`GET /utilisateurs`) ne donne que les libellés des rôles en cours, sans affectation. Proposition : ajouter à chaque compte ses affectations valables (`roleId`, `roleCode`, `typePerimetre`, `perimetreId`, `perimetreLibelle`), ou des paramètres `roleId`, `typePerimetre` et `perimetreId` à la liste. Sans cela, l'écran ne filtre que par rôle et par statut, et la maquette (rôle et périmètre sur chaque ligne) n'est pas suivie. **[Proposition]**
7. **Remplacer les affectations d'un compte en un appel** (`PUT /utilisateurs/{id}/affectations`, liste complète) : aujourd'hui, le client enchaîne `PATCH`, `POST` et `DELETE`, sans transaction ; un refus au milieu laisse une partie des changements enregistrée. **[Proposition]**
8. **Violations de validation (400)** avec le champ fautif (`violations[{ champ, message }]`), comme le propose le `SPEC.md` du référentiel (§ 4.1 G) : aujourd'hui, un 400 ne s'affiche qu'en message général.
9. **Usage d'un rôle** dans `GET /roles` : nombre de comptes qui le portent (`nombreComptes`), et pour un rôle de l'école sa création (`creeLe`, `creePar`). La maquette les montre (« Attribué à 3 comptes · créé le 2 octobre 2026 par … ») ; sans eux, la liste montre le nombre de permissions et la confirmation de suppression ne peut que prévenir du refus `ROLE_ATTRIBUE`. **[Proposition]**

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
| `MOT_DE_PASSE_ACTUEL_INCORRECT` | Mon compte | Erreur sur le champ « Mot de passe actuel », avec le rappel du verrouillage après 5 essais |
| `MOT_DE_PASSE_NON_CONFORME` (`reglesNonRespectees`) | Mon compte | Règles refusées sous « Nouveau mot de passe » |
| `CODE_INVALIDE` (`tentativesRestantes`) | Changer d'application | Erreur sur le code, avec les essais restants |
| `AUCUNE_APPLICATION_AUTHENTIFICATION` | Changer d'application | Message en tête de la boîte |
| `ENROLEMENT_NON_DEMARRE` | Changer d'application (confirmation) | Message, et retour au code de l'application actuelle |
| `COMPTE_VERROUILLE` (`verrouilleJusqua`) | Mon compte | « Trop d'essais : votre compte est verrouillé jusqu'à HH:MM. » |
| `RESSOURCE_INTROUVABLE` (session) | Sessions ouvertes | « Cette session était déjà fermée. », liste rechargée |
| `COMPTE_NON_VERROUILLE`, `COMPTE_DEJA_ACTIVE` | Utilisateurs | `detail` de l'API en notification |
| `PERIMETRE_INTROUVABLE`, `PERIMETRE_INVALIDE`, `DATE_DEBUT_OBLIGATOIRE`, `PERIODE_INVALIDE`, `ROLE_INCOMPATIBLE`, `RESSOURCE_INTROUVABLE` (rôle) | Modification d'un compte | `detail` de l'API en tête du formulaire et sous le champ de la ligne refusée (périmètre, début, fin ou rôle). À la création, l'API ne dit pas quelle ligne : message en tête du formulaire |
| `CODE_ROLE_DEJA_UTILISE` | Rôles : création, copie | `detail` de l'API en notification (copie : en tête de la boîte) et sous le champ « Code » |
| `ROLE_ATTRIBUE`, `ROLE_PREDEFINI_NON_MODIFIABLE`, `PERMISSION_INCONNUE`, `PERMISSION_RESERVEE_PLATEFORME` | Rôles | `detail` de l'API en notification |
| 401 ailleurs | Toute page | Boîte « Session expirée » dans l'espace ; sinon retour à `/connexion?suite=…` |

## 6. Tests d'acceptation (interface)

- Sans session, toute page de l'espace renvoie vers `/connexion?suite=<page>` ; après connexion, l'utilisateur arrive sur cette page. *(en place, vérifié)*
- Un échec de connexion affiche le message neutre et conserve l'e-mail. *(en place)*
- Adresse inconnue, mot de passe faux, compte non activé et compte verrouillé affichent exactement le même message, sans nombre de tentatives.
- Mot de passe correct et école suspendue : écran « Accès de l'école suspendu » ; mot de passe faux pour le même compte : message neutre. *(à implémenter)*
- Un jeton d'accès expiré avec un jeton de renouvellement valide : la page s'affiche sans repasser par la connexion, avec de nouveaux cookies. *(en place, vérifié)*
- Un jeton de renouvellement refusé : cookies effacés, retour à la connexion. *(en place, vérifié)*
- Le relais refuse `/v1/auth/**`, une modification venue d'un autre site et un chemin hors `v1`. *(en place, tests `route.test.ts`)*
- Le menu d'un gestionnaire ne montre ni « Utilisateurs », ni « Journal d'audit », ni « Écoles clientes » ; celui d'un membre de jury sans rôle montre « Délibérations ». *(en place, tests `navigation.test.ts`)*
- `/utilisateurs` sans `UTILISATEUR_GERER` affiche « Accès non autorisé ». *(en place)*
- La création d'un compte avec un e-mail déjà utilisé affiche l'erreur sur le champ. *(en place)*
- La désactivation d'un compte demande une confirmation qui rappelle la révocation des sessions. *(en place)*
- Le menu d'un compte dépend de son statut ; on ne peut pas désactiver son propre compte. *(en place, tests `menu-compte.test.tsx`)*
- Le menu d'un compte verrouillé propose « Déverrouiller le compte » ; celui d'un compte en attente propose « Renvoyer le lien d'activation ».
- « Réinitialiser la double authentification » demande une confirmation qui rappelle la vérification d'identité.
- « Mon compte » : changer le mot de passe garde la session courante ouverte ; « Fermer » une autre session la retire de la liste. *(en place, tests `mon-compte/actions.test.ts`, `liste-sessions.test.tsx`)*
- « Enregistrer » du mot de passe reste désactivé tant que l'actuel manque ou que le nouveau n'est pas robuste et confirmé ; un mot de passe actuel faux s'affiche sous son champ. *(en place, tests `dialogue-mot-de-passe.test.tsx`)*
- « Changer d'application » : code actuel, puis QR code et clé, puis code de la nouvelle application ; une demande oubliée par l'API ramène au code actuel ; l'action n'apparaît pas sans application enregistrée. *(en place, tests `dialogue-application.test.tsx`, `ecran-mon-compte.test.tsx`)*
- `ECOLE_GERER` n'apparaît pas dans la matrice d'une école ; un rôle prédéfini n'est pas modifiable. *(en place, tests `libelles.test.ts`, `editeur-role.test.tsx`)*
- Un nouveau rôle exige un code et un libellé ; le code part en majuscules ; un code déjà pris s'affiche sous le champ. *(en place, tests `editeur-role.test.tsx`, `actions.test.ts`)*
- « Dupliquer » demande le code et le libellé de la copie, puis ouvre la copie. *(en place, tests `dialogue-copie.test.tsx`)*
- La suppression d'un rôle encore attribué est refusée avec le message de l'API. *(en place, tests `actions.test.ts`)*

## 7. Questions ouvertes

1. Contrat de la double authentification (`jetonIntermediaire`, section 4) : à valider avec l'équipe backend.
2. Enrôlement TOTP : proposé à l'étape « Vérification » de la première connexion (maquettes). Reste à confirmer le contrat (`/auth/activation` qui renvoie `enrolement`, puis `/auth/totp/activation`).
5. Connexion avec Google : à valider avec l'équipe backend (client OAuth, rattachement par adresse e-mail, double authentification après Google).
6. Critères du mot de passe affichés (majuscule, minuscule, chiffre) : à aligner sur la politique réelle de l'API (BNF05).
2. Enrôlement TOTP (QR code) : quel écran, et quand (première connexion si l'école l'exige) ? Les maquettes proposent l'étape « Vérification » de la première connexion (« Activez la double authentification » : QR code, clé à saisir, code de confirmation), reprise à la connexion qui suit une réinitialisation par l'administrateur **[Proposition]**.
3. Durée de vie du jeton de renouvellement (question ouverte de l'API) : le cookie dure 8 h par défaut (`DELIBERA_DUREE_RENOUVELLEMENT`).
7. ~~Contrat des comptes (section 4).~~ Aligné sur l'API le 08/12/2026 (`fix/securite-utilisateurs-contrat`). Restent les besoins 6 à 8 de la section 4.
8. Menu de l'utilisateur : `NavUser` (délibéra UI) ne propose que « Mon profil » ; la maquette dit « Mon compte ». Ajouter au design system une prop de libellé (par exemple `profileLabel`) ? En attendant, « Mon profil » mène à `/mon-compte`.
9. « Compte créé le … par P. Mbida » (maquette) : `GET /moi` donne la date (`creeLe`) mais pas l'auteur. À ajouter à l'API si l'information doit rester.
8. Un compte sans aucun rôle (membre de jury seulement) est-il permis à la création ?
4. Écran « Mon profil » (menu utilisateur) : prévu par le design system (`NavUser`), absent des cahiers.

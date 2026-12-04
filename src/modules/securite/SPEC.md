# M1 – Sécurité et accès : spécifications du client web

> **Sources** : cahier d'analyse v2.3 (CU00, CU12, CU16, CU18, §3.5), cahier de conception (version en ligne de fin novembre 2026 : §2.2, §6.1.7, §6.3, tableau 8 « Connexion et double authentification », « Comptes, rôles et composition du jury »), `SPEC.md` du module `securite` de `delibera-core-api`.
> **Maquettes Figma** : [Écrans – Authentification](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=92-5100) · [Connexion – règles de confidentialité](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=243-42698) · [Écrans – Gestion des utilisateurs](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=34-1155) · [Écrans – Barre supérieure et Mon compte](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=213-40275).
> **Prototype Figma** : [connexion et double authentification](https://www.figma.com/proto/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=92-5107&starting-point-node-id=92%3A5107).
> Les éléments marqués **[Proposition]** ne figurent pas dans les cahiers : faites-les valider avant de les implémenter.

## 1. Rôle

Connecter les utilisateurs et tenir leur session (côté client : cookies, renouvellement, déconnexion), adapter l'interface à leurs permissions, et offrir à l'administrateur d'école la gestion des comptes et des rôles.

**État** : authentification complète côté client (itération 0) ; écrans « Utilisateurs » et « Rôles et permissions » à construire (itération 1).

## 2. Écrans

| Écran | Route du client | Cas | Accès | Composants du design system |
| --- | --- | --- | --- | --- |
| Connexion | `/connexion` | CU00 | public | `LinearBackground`, `BrandLogo`, `Card`, `InputField`, `Button`, `Alert` |
| Code de vérification | `/connexion/code` | CU00 (double authentification) | public, après connexion | `InputOTP` |
| Mot de passe oublié | `/mot-de-passe-oublie` | CU18 | public | `InputField` |
| Nouveau mot de passe | `/reinitialisation?jeton=…` | CU18 | public (lien de 30 min) | `InputField` |
| Activation du compte | `/activation?jeton=…` | CU12 | public (lien de 72 h) | `InputField` |
| Changement imposé | `/mon-compte/mot-de-passe` | CU00 (première connexion) | connecté | `InputField` |
| Utilisateurs | `/utilisateurs` | CU12 | `UTILISATEUR_GERER` | `DataGrid`, `Combobox`, `Dialog`, `DropdownMenu`, `DatePicker` |
| Rôles et permissions | `/roles` | CU16 | `ROLE_GERER` | `DataGrid`, `CheckboxTree`, `Dialog` |
| Menu utilisateur | barre supérieure | CU00 (déconnexion) | connecté | `DropdownMenu` : identité, rôle et périmètre, école, « Mon compte », « Se déconnecter » |
| Mon compte | `/mon-compte` [Proposition] | Gérer son compte | connecté | `Card`, `List`, `Button`, `Dialog` (mot de passe, application), `InputField`, `InputOTP` |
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

### 3.2. Mot de passe oublié, réinitialisation, activation (en place)
- La demande de lien répond toujours la même chose, que l'adresse existe ou non.
- 10 caractères au minimum, confirmation identique (`schemas.ts`) ; l'API reste juge (BNF05).
- Lien expiré ou déjà utilisé : message qui invite à demander un nouveau lien.

### 3.3. Utilisateurs (CU12, à construire)
- Tableau des comptes **de l'école** : nom, prénom, e-mail, rôles avec périmètre et période, statut (actif, en attente d'activation, verrouillé, désactivé), dernière connexion. Filtres par rôle, statut et périmètre ; recherche par nom ou e-mail.
- Création : nom, prénom, e-mail, puis un ou plusieurs rôles, chacun avec un type de périmètre (`ECOLE`, `CYCLE`, `NIVEAU`), le périmètre visé (liste issue du référentiel M3) et une période (date de début, date de fin facultative). Message de confirmation : un lien d'activation valable 72 h est envoyé.
- Actions par compte (menu `DropdownMenu`, selon le statut) **[Proposition]** :
  - tous : voir la fiche, modifier le compte, voir le journal du compte ;
  - verrouillé : « Déverrouiller le compte », sans confirmation, avec un message ;
  - en attente d'activation : « Renvoyer le lien d'activation » (message : nouveau lien de 72 h, l'ancien ne fonctionne plus) ;
  - application d'authentification enregistrée : « Réinitialiser la double authentification », confirmation `AlertDialog` (destructive) qui rappelle de vérifier l'identité, la fermeture des sessions et le nouveau QR code ;
  - actif : « Désactiver le compte », confirmation `AlertDialog` (destructive) qui rappelle la fermeture des sessions ; désactivé : « Réactiver le compte ».
- Fiche (`Sheet`) : statut, dernière connexion et échecs, sessions ouvertes, rôles avec périmètre et période, jurys, état de la double authentification avec le bouton de réinitialisation.
- Le maquettage Figma « Utilisateurs – comptes » (équipe Delibera Plateform) sert de référence visuelle.

### 3.3 bis. Menu de l'utilisateur et « Mon compte » [Proposition]
- Barre supérieure : logo et sigle de l'école (repli : sigle dans un carré si aucun logo) ; le nom complet de l'école est dans le menu de l'utilisateur.
- Menu : nom, e-mail, rôle et périmètre, école ; « Mon compte » ; « Se déconnecter ».
- « Mon compte » : informations en lecture seule (nom, e-mail, école, création du compte), rôles et périmètres, jurys ; mot de passe (date de dernière modification, « Changer le mot de passe ») ; application d'authentification (date d'enregistrement, « Changer d'application ») ; sessions ouvertes (appareil, début, dernière activité, « Fermer », « Fermer les autres sessions »).
- Changer le mot de passe (`Dialog`) : actuel, nouveau avec robustesse et règles, confirmation ; « Enregistrer » désactivé tant que le formulaire n'est pas valide ; rappel que les autres sessions seront fermées.
- Changer d'application : code de l'application actuelle, puis QR code et code de la nouvelle application (mêmes composants que l'enrôlement de la première connexion).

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
| POST | `/auth/activation` | `actions.ts` | `{ jeton, motDePasse }` | 204 |
| PUT | `/moi/mot-de-passe` | `actions.ts` | `{ ancienMotDePasse, nouveauMotDePasse }` | 204 |
| GET | `/moi` | `serveur.ts` (`lireMoi`) | — | `Moi { id, nom, prenom, email, ecole?, permissions[], affectations[], jurys[{ deliberationId, qualite }], doitChangerMotDePasse }` |
| GET, POST, PATCH | `/utilisateurs`, `/utilisateurs/{id}` | CU12 | | |
| POST | `/utilisateurs/{id}/desactivation`, `/reactivation` | CU12 | | |
| POST | `/utilisateurs/{id}/deverrouillage`, `/reinitialisation-double-authentification`, `/lien-activation` | CU12 | — | 204 **[Proposition]** |
| GET, DELETE, POST | `/moi/sessions`, `/moi/sessions/{id}`, `/moi/sessions/fermeture-des-autres` | Mon compte | | **[Proposition]** |
| POST | `/moi/application-authentification`, `/moi/application-authentification/confirmation` | Mon compte | `{ code }` | QR code et clé, puis 204 **[Proposition]** |
| POST, DELETE | `/utilisateurs/{id}/affectations[/{affectationId}]` | CU12 | | |
| GET, POST, PUT, DELETE | `/roles`, `/roles/{id}`, `/roles/{id}/duplication` | CU16 | | |
| GET | `/permissions` | CU16 | | |

**Besoins envers l'API** (à transmettre à l'équipe backend) :
1. Le **`jetonIntermediaire`** de la double authentification : le `SPEC.md` de l'API prévoit `verifierCode(utilisateurId, code)`. Le client ne doit pas envoyer un identifiant d'utilisateur choisi par le navigateur : il demande un jeton court, signé, remis à la connexion. **[Proposition]**
2. **`expireDans`** (secondes) dans `JetonsSession`, pour faire expirer le cookie avant le jeton.
3. **`/moi`** doit renvoyer les **jurys** (délibération et qualité) en plus des permissions des rôles, et `doitChangerMotDePasse`.
4. Un libellé de rôle lisible dans `affectations` (affiché sous le nom de l'utilisateur).
5. Dans `/moi` : `motDePasseModifieLe` et `doubleAuthentification { exigee, enregistreeLe }` pour « Mon compte » ; le sigle et la présence d'un logo dans `ecole` pour la barre supérieure. **[Proposition]**

## 5. Erreurs à gérer

| Code ou statut | Où | Affichage |
| --- | --- | --- |
| 400, 401, 404, 422, 423 sur `/auth/connexion` | Connexion | Message neutre (section 3.1) |
| 422 `CODE_INVALIDE`, 423 `COMPTE_VERROUILLE` sur `/auth/code` | Code de vérification | Tentatives restantes ; écran « Compte verrouillé » avec l'heure de fin **[Proposition]** |
| 403 `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` sur `/auth/connexion` | Connexion | Écran dédié, sans motif (section 3.1) **[Proposition]** |
| 502 `API_INJOIGNABLE` | Partout | « Le serveur de la plateforme est injoignable. Réessayez dans un instant. » |
| `EMAIL_DEJA_UTILISE` | Création d'un compte | Erreur sur le champ e-mail |
| `MOT_DE_PASSE_ACTUEL_INCORRECT` | Mon compte | Erreur sur le champ « Mot de passe actuel » **[Proposition]** |
| `CODE_INVALIDE` | Changer d'application | Erreur sur le code **[Proposition]** |
| `COMPTE_NON_VERROUILLE`, `COMPTE_DEJA_ACTIVE` | Utilisateurs | `detail` de l'API, puis rechargement de la liste **[Proposition]** |
| Rôle attribué, code déjà utilisé | Rôles | `detail` de l'API |
| 401 ailleurs | Toute page | Retour à `/connexion?suite=…` (automatique) |

## 6. Tests d'acceptation (interface)

- Sans session, toute page de l'espace renvoie vers `/connexion?suite=<page>` ; après connexion, l'utilisateur arrive sur cette page. *(en place, vérifié)*
- Un échec de connexion affiche le message neutre et conserve l'e-mail. *(en place)*
- Adresse inconnue, mot de passe faux, compte non activé et compte verrouillé affichent exactement le même message, sans nombre de tentatives.
- Mot de passe correct et école suspendue : écran « Accès de l'école suspendu » ; mot de passe faux pour le même compte : message neutre. *(à implémenter)*
- Un jeton d'accès expiré avec un jeton de renouvellement valide : la page s'affiche sans repasser par la connexion, avec de nouveaux cookies. *(en place, vérifié)*
- Un jeton de renouvellement refusé : cookies effacés, retour à la connexion. *(en place, vérifié)*
- Le relais refuse `/v1/auth/**`, une modification venue d'un autre site et un chemin hors `v1`. *(en place, tests `route.test.ts`)*
- Le menu d'un gestionnaire ne montre ni « Utilisateurs », ni « Journal d'audit », ni « Écoles clientes » ; celui d'un membre de jury sans rôle montre « Délibérations ». *(en place, tests `navigation.test.ts`)*
- `/utilisateurs` sans `UTILISATEUR_GERER` affiche « Accès non autorisé ».
- La création d'un compte avec un e-mail déjà utilisé affiche l'erreur sur le champ.
- La désactivation d'un compte demande une confirmation qui rappelle la révocation des sessions.
- Le menu d'un compte verrouillé propose « Déverrouiller le compte » ; celui d'un compte en attente propose « Renvoyer le lien d'activation ».
- « Réinitialiser la double authentification » demande une confirmation qui rappelle la vérification d'identité.
- « Mon compte » : changer le mot de passe garde la session courante ouverte ; « Fermer » une autre session la retire de la liste.
- `ECOLE_GERER` n'apparaît pas dans la matrice d'une école ; un rôle prédéfini n'est pas modifiable.

## 7. Questions ouvertes

1. Contrat de la double authentification (`jetonIntermediaire`, section 4) : à valider avec l'équipe backend.
2. Enrôlement TOTP (QR code) : quel écran, et quand (première connexion si l'école l'exige) ? Les maquettes proposent l'étape « Vérification » de la première connexion (« Activez la double authentification » : QR code, clé à saisir, code de confirmation), reprise à la connexion qui suit une réinitialisation par l'administrateur **[Proposition]**.
3. Durée de vie du jeton de renouvellement (question ouverte de l'API) : le cookie dure 8 h par défaut (`DELIBERA_DUREE_RENOUVELLEMENT`).
4. Écran « Mon profil » (menu utilisateur) : prévu par le design system (`NavUser`), absent des cahiers.

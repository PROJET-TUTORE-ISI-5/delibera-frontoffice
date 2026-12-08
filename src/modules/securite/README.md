# M1 – Sécurité et accès – client web

Spécifications : [SPEC.md](SPEC.md). Les appels marqués **[Proposition]** attendent la validation de l'équipe backend.

## Écrans

| Écran | Route | Cas d'utilisation | État | Branche |
| --- | --- | --- | --- | --- |
| Couverture | `/bienvenue` | — | fait, aux maquettes | `feature/securite-ecrans-authentification` |
| Connexion, échec neutre | `/connexion` | CU00 | fait | idem |
| Connexion avec Google (en cours, non rattaché) | `/connexion`, `/connexion/google/*` | CU00 [Proposition] | fait, contrat à valider | idem |
| Compte désactivé, école suspendue | `/connexion` | CU00 | fait, contrat à valider | idem |
| Code de vérification, compte verrouillé | `/connexion/code` | CU00 | fait, branché sur l'API | idem, `feature/securite-integration-auth` |
| Plus d'accès à l'application | `/connexion/code/plus-d-acces` | CU00 | fait | idem |
| Mot de passe oublié, lien envoyé | `/mot-de-passe-oublie` | CU18 | fait | idem |
| Nouveau mot de passe, modifié, lien expiré | `/reinitialisation` | CU18 | fait | idem |
| Première connexion (mot de passe) | `/activation` | CU12 | fait, branché sur l'API | idem, `feature/securite-integration-auth` |
| Enregistrement de l'application d'authentification (étape `ENROLEMENT_TOTP`) | `/connexion/application` | CU00, CU12 | fait, branché sur l'API, QR code dessiné côté serveur | `feature/securite-integration-auth`, `feature/securite-qr-code` |
| Vos accès | `/mon-compte/acces` | CU12 | fait | idem |
| Mon compte : informations, rôles et périmètres, jurys, mot de passe, application d'authentification, sessions ouvertes | `/mon-compte` (« Mon profil » du menu) | Gérer son compte | fait, branché sur l'API | `feature/securite-mon-compte` |
| Changement imposé (étape `CHANGEMENT_MOT_DE_PASSE`) | `/connexion/mot-de-passe` | CU00 | fait, branché sur l'API | idem, `feature/securite-integration-auth` |
| Session expirée (boîte de dialogue) | toute page de l'espace | CU00 | fait | idem |
| Utilisateurs : comptes, filtres, fiche, création, modification, désactivation, déverrouillage, lien, double authentification | `/utilisateurs` | CU12 | fait, contrat à valider | `feature/securite-utilisateurs` |
| Rôles et permissions : liste, matrice des permissions, création, modification, duplication, suppression | `/roles` | CU16 | fait, aligné sur l'API | `feature/securite-utilisateurs`, `fix/securite-roles-contrat` |

## Appels à l'API

| Verbe | Route de l'API | Où (serveur.ts, api.ts, actions.ts) | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/moi` | `serveur.ts` (`lireMoi`) | 401 (session). Réponse `MonCompteReponse` (Swagger) convertie par `moiDepuisApi` : `roles` -> `affectations`, `ecole.sigle` -> `ecole.code`, fuseau par défaut (absent de l'API) |
| POST | `/auth/connexion` | `actions.ts` (`connecter`) | `IDENTIFIANTS_INVALIDES` et tout 4xx : message neutre ; `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` : écran dédié. Comme les autres étapes et `/auth/google/connexion`, transmet le `User-Agent` et l'adresse du navigateur (`X-Forwarded-For`, d'après `X-Real-IP` du proxy) : l'API les enregistre sur la session (« Sessions ouvertes ») |
| GET | `/moi` (champs de « Mon compte ») | `serveur.ts` (`lireMoi`) | `creeLe`, `motDePasseModifieLe`, `doubleAuthentification { exigee, enregistreeLe }` lus par `moiDepuisApi` |
| PUT | `/moi/mot-de-passe` | `mon-compte/actions.ts` (`changerMonMotDePasse`) | `MOT_DE_PASSE_ACTUEL_INCORRECT` sous « Mot de passe actuel », `MOT_DE_PASSE_NON_CONFORME` sous le nouveau, `COMPTE_VERROUILLE` (heure de fin) |
| GET | `/moi/sessions` | `mon-compte/serveur.ts` (`lireSessions`) | 401 (session) ; éléments incomplets ignorés (`sessionsDepuisApi`) |
| DELETE | `/moi/sessions/{sessionId}` | `mon-compte/actions.ts` (`fermerUneSession`) | `RESSOURCE_INTROUVABLE` : « déjà fermée », liste rechargée |
| POST | `/moi/sessions/fermeture-des-autres` | `mon-compte/actions.ts` (`fermerLesAutresSessions`) | message de l'API en notification |
| POST | `/moi/application-authentification`, `/moi/application-authentification/confirmation` | `mon-compte/actions.ts` (`demarrerChangementApplication`, `confirmerChangementApplication`) | `CODE_INVALIDE` sous le code, `AUCUNE_APPLICATION_AUTHENTIFICATION`, `ENROLEMENT_NON_DEMARRE` (retour au code actuel), `COMPTE_VERROUILLE` |
| POST | `/auth/code` | `actions.ts` (`verifierCode`) | `CODE_INVALIDE` (`tentativesRestantes`), `COMPTE_VERROUILLE` (`verrouilleJusqua`, UTC), `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE`, `JETON_ETAPE_INVALIDE` |
| POST | `/auth/mot-de-passe-initial` | `actions.ts` (`changerMotDePasse`) | `MOT_DE_PASSE_NON_CONFORME` (`reglesNonRespectees`) sur le champ, `JETON_ETAPE_INVALIDE` |
| POST | `/auth/enrolement` | `serveur.ts` (`demarrerEnrolement`) | `JETON_ETAPE_INVALIDE` : retour à la connexion ; autre : message |
| POST | `/auth/enrolement/confirmation` | `actions.ts` (`confirmerEnrolement`) | `CODE_INVALIDE`, `ENROLEMENT_NON_DEMARRE`, `JETON_ETAPE_INVALIDE` |
| POST | `/auth/renouvellement` | `lib/session/renouvellement.ts` (proxy, relais) | `RENOUVELLEMENT_CONCURRENT` : session gardée ; autre refus : cookies effacés |
| POST | `/auth/deconnexion` | `actions.ts` (`deconnecter`) | ignorées (cookies effacés quand même) |
| POST | `/auth/mot-de-passe-oublie` | `actions.ts` (`demanderReinitialisation`) | 202, réponse toujours identique ; seule une panne (5xx) s'affiche |
| POST | `/auth/reinitialisation` | `actions.ts` (`reinitialiser`) | 204 ; `LIEN_INVALIDE`, `MOT_DE_PASSE_NON_CONFORME` sur le champ |
| POST | `/auth/activation` | `actions.ts` (`activer`) | `LIEN_INVALIDE`, `MOT_DE_PASSE_NON_CONFORME` sur le champ |
| GET | `/utilisateurs?size=1000` (page, `content`), `/utilisateurs/{id}` | `utilisateurs/serveur.ts` | 401 (session), 403 (« Accès non autorisé ») |
| GET | `/roles`, `/cycles`, `/niveaux` (périmètres, par `referentiel/serveur.ts`) | `utilisateurs/serveur.ts` | error.tsx de l'espace |
| POST | `/utilisateurs` | `utilisateurs/actions.ts` (`enregistrerCompte`) | `EMAIL_DEJA_UTILISE` sur le champ ; autres refus en tête du formulaire |
| GET, PATCH, POST, DELETE | `/utilisateurs/{id}`, `/utilisateurs/{id}/affectations`, `/utilisateurs/{id}/affectations/{affectationId}` | `utilisateurs/actions.ts` (`enregistrerCompte`, modification) | refus d'une affectation (422, 404) sous le champ de sa ligne |
| POST | `/utilisateurs/{id}/desactivation`, `/reactivation`, `/deverrouillage`, `/lien-activation`, `/reinitialisation-double-authentification` | `utilisateurs/actions.ts` | message de l'API en notification |
| GET | `/roles`, `/permissions` | `roles/serveur.ts` | 401 (session), 403 (« Accès non autorisé »), error.tsx de l'espace |
| POST | `/roles` | `roles/actions.ts` (`creerRole`) | `CODE_ROLE_DEJA_UTILISE` sous le champ « Code » ; autres refus : message de l'API en notification |
| PUT | `/roles/{id}` | `roles/actions.ts` (`modifierRole`) | `ROLE_PREDEFINI_NON_MODIFIABLE`, `PERMISSION_INCONNUE` : message de l'API en notification |
| POST | `/roles/{id}/duplication` | `roles/actions.ts` (`dupliquerRole`), depuis `dialogue-copie` | `CODE_ROLE_DEJA_UTILISE` sous le champ « Code » et en tête de la boîte |
| DELETE | `/roles/{id}` | `roles/actions.ts` (`supprimerRole`) | `ROLE_ATTRIBUE`, `ROLE_PREDEFINI_NON_MODIFIABLE` : message de l'API en notification |
| POST | `/auth/google/autorisation` | `google.ts` (`debuterConnexionGoogle`) | échec : message sur la connexion |
| POST | `/auth/google/connexion` | `google.ts` (`terminerConnexionGoogle`) | `COMPTE_GOOGLE_NON_RATTACHE`, `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` |

## Composants

Composants du module (`composants/`) :

- `cadre-authentification` : volet de gauche (logo, contenu, pied « Connexion sécurisée ») et `panneau-promesse` à droite (garanties, aperçu flouté) ;
- `ecran-connexion`, `connexion-google`, `ecran-code`, `ecrans-refus`, `ecrans-mot-de-passe`, `parcours-activation`, `liste-acces`, `ecran-changement-impose` ;
- `champs-mot-de-passe` (champ avec « œil », jauge et critères) et `elements` (en-tête d'écran, lien de retour, mention).

Comptes de l'école (`utilisateurs/composants/`) : `ecran-utilisateurs` (indicateurs, filtres, tableau), `menu-compte`, `fiche-compte`, `dialogue-compte` (formulaire react-hook-form), `confirmation`. En session fictive, `utilisateurs/fictif.ts` tient des comptes inventés en mémoire.

Rôles de l'école (`roles/composants/`) : `ecran-roles` (liste des rôles, rôle ouvert dans `?role=<id>` ou `?role=nouveau`, confirmation de suppression), `editeur-role` (code à la création, libellé, matrice `CheckboxTree` groupée par module sur deux colonnes, lecture seule pour un rôle prédéfini) et `dialogue-copie` (code et libellé de la copie). En session fictive, `roles/fictif.ts` tient en mémoire les 17 permissions et les rôles prédéfinis de l'API (migration V5), plus un rôle personnalisé attribué (sa suppression est refusée, comme `ROLE_ATTRIBUE`).

Mon compte (`mon-compte/composants/`) : `ecran-mon-compte` (cinq cartes de la maquette), `dialogue-mot-de-passe` (actuel, puis `ChampsNouveauMotDePasse` avec son pied `Annuler` / `Enregistrer`), `dialogue-application` (`Stepper` en deux étapes ; la seconde reprend `NouvelleApplication`, extrait de `ecran-enrolement`) et `liste-sessions`. Libellés (appareil d'après le `User-Agent`, dates relatives, verrouillage) dans `mon-compte/libelles.ts`. En session fictive, `mon-compte/fictif.ts` tient deux sessions et l'application en mémoire ; le mot de passe actuel `Mauvais2026` et le code `000000` y sont refusés, pour voir les erreurs.

Hors module : `components/espace/dialogue-session-expiree.tsx` (boîte « Session expirée ») ; `components/espace/menu-utilisateur.tsx` (« Mon profil » mène à `/mon-compte`).

Design system : `CheckboxTree` (installé pour l'écran des rôles), `DataGrid`, `SelectMenu`, `FilterBar`, `Sheet`, `DropdownMenu`, `Select`, `DateField` (installé pour l'écran), `AlertDialog`, `Toast`, `Breadcrumb`, `PageHeader`, `Badge`, `LinearBackground`, `BrandLogo`, `InputField`, `Button`, `Alert`, `InputOTP`, `Avatar`, `Progress`, `Stepper`, `CopyButton`, `Dialog`, `StatCard`, `DecisionBadge`, `Skeleton`.

## Tests

| Fichier | Couvre |
| --- | --- |
| `types.test.ts` | `moiDepuisApi` (réponse de `/moi`, administrateur de la plateforme, réponse incomplète), `libelleRole`, `titulaireDe`, `initiales` |
| `schemas.test.ts` | jauge de robustesse, critères, confirmation du nouveau mot de passe |
| `messages.test.ts` | message du code faux et nombre d'essais restants, règles du mot de passe refusées |
| `etape.test.ts` | lecture d'une réponse `ETAPE_REQUISE`, cookie de l'étape, page de chaque étape, date UTC du verrouillage |
| `actions.test.ts` | Server Functions face à l'API simulée : session ouverte (jeton + `Set-Cookie`), étapes, codes d'erreur, 202/204, déconnexion avec cookie et origine, appareil et adresse du navigateur transmis à la connexion |
| `src/lib/session/cookies.test.ts`, `renouvellement.test.ts`, `origine.test.ts` | jeton de renouvellement lu dans `Set-Cookie`, durée de session, renouvellement (concurrent, refusé), origine du client |
| `qr-code.test.ts` | QR code PNG d'une URI otpauth, rien pour une autre URI ou une URI trop longue |
| `premiere-connexion.test.ts` | étapes de la première connexion, clé secrète groupée |
| `composants/champs-mot-de-passe.test.tsx` | bouton désactivé tant que le mot de passe n'est pas robuste et confirmé |
| `composants/ecrans-refus.test.tsx` | compte à rebours du verrouillage |
| `utilisateurs/libelles.test.ts` | dernière connexion relative, couleurs des rôles (code retrouvé d'après le libellé), périmètre supprimé, périodes, compteurs, filtres, désactivation de soi, périmètres tirés du référentiel |
| `utilisateurs/affectations.test.ts` | conversions formulaire ↔ API, plan des ajouts et retraits (rien à faire, remplacement, pas de doublon après un envoi interrompu), champ d'un refus |
| `utilisateurs/actions.test.ts` | Server Functions face à l'API simulée : création en un appel, `EMAIL_DEJA_UTILISE`, modification (GET, PATCH, POST, DELETE dans l'ordre), refus sous la ligne sans retrait, route de la double authentification |
| `utilisateurs/schemas.test.ts` | formulaire du compte (périmètre exigé, période, adresse normalisée), dates |
| `utilisateurs/composants/menu-compte.test.tsx` | actions proposées selon le statut |
| `utilisateurs/composants/dialogue-compte.test.tsx` | rôle exigé avant l'envoi, adresse en lecture seule à la modification, identifiant des affectations reprises, refus de l'API sous la ligne |
| `roles/libelles.test.ts` | regroupement par module sans ECOLE_GERER, noms des modules, deux colonnes, résumés, code sous le titre, compteur, tri des rôles |
| `roles/actions.test.ts` | routes et corps de `POST /roles`, `PUT /roles/{id}`, `POST /roles/{id}/duplication`, `DELETE /roles/{id}` ; code en majuscules ; `CODE_ROLE_DEJA_UTILISE` sous le code ; `ROLE_ATTRIBUE` en message |
| `roles/composants/editeur-role.test.tsx` | rôle prédéfini en lecture seule avec « Dupliquer », code et libellé exigés, code en majuscules à la création, cochage d'un module sans code à la modification, refus du code sous le champ |
| `roles/composants/dialogue-copie.test.tsx` | valeurs proposées, code et libellé envoyés, copie ouverte, refus « code déjà utilisé » |
| `mon-compte/libelles.test.ts` | appareil d'après le `User-Agent`, détail d'une session, sessions fermées, heure de fin du verrouillage, lecture de `GET /moi/sessions` |
| `mon-compte/actions.test.ts` | routes, verbes et corps des six appels `/moi/*`, jeton, rechargement de `/mon-compte`, chaque code d'erreur |
| `mon-compte/composants/dialogue-mot-de-passe.test.tsx` | « Enregistrer » désactivé sans le mot de passe actuel, champs envoyés, fermeture et notification, refus sous le champ |
| `mon-compte/composants/dialogue-application.test.tsx` | code actuel, QR code et clé, confirmation, refus du code, retour au début sur `ENROLEMENT_NON_DEMARRE` |
| `mon-compte/composants/liste-sessions.test.tsx` | session actuelle sans bouton, fermeture d'une session, refus en notification |
| `mon-compte/composants/ecran-mon-compte.test.tsx` | informations, dates, « Changer d'application » selon l'application enregistrée, administrateur de la plateforme |
| `src/lib/routes.test.ts` | `destinationApresGoogle`, `estRouteVisiteur`, couverture publique |

## Écarts avec le SPEC.md

- Connexion avec Google : absente des cahiers, présente dans les maquettes. Contrat proposé, voir [0006](../../../docs/decisions/0006-connexion-google.md).
- Utilisateurs : `Select` au lieu de `Combobox` pour le cycle ou le niveau, et `DateField` (saisie jj/mm/aaaa) au lieu de `DatePicker` : `Combobox` et `DatePicker` ajouteraient deux dépendances (`cmdk`, `react-day-picker`), qui demandent une décision. À revoir si une école dépasse 10 niveaux.
- Utilisateurs : aligné sur l'API (`fix/securite-utilisateurs-contrat`). La liste ne montre que les libellés des rôles en cours, sans périmètre, et n'a plus de filtre par périmètre ; le menu dit « verrouillé » sans l'heure (elle est sur la fiche). La modification enchaîne `PATCH`, `POST` et `DELETE`, sans transaction. Besoins 6 à 8 du SPEC.md (section 4) transmis à l'équipe backend.
- Rôles : aligné sur l'API (`fix/securite-roles-contrat`). La maquette ne montre que le libellé ; l'API exige un code à la création et à la copie : l'éditeur d'un nouveau rôle a un champ « Code », et « Dupliquer » ouvre une boîte (code et libellé de la copie). Le code s'affiche sous le titre du rôle.
- Rôles : `GET /permissions` renvoie `{ code, libelle, module }` ; la matrice regroupe par module, titré par le nom du module (cahier de conception, tableau 5), et non par les cinq groupes de la maquette.
- Rôles : l'API ne dit ni combien de comptes portent un rôle, ni qui l'a créé (besoin 9 du SPEC.md, section 4). La liste montre le nombre de permissions au lieu du nombre de comptes, et la confirmation de suppression prévient que l'API refuse un rôle encore attribué, même par une affectation échue.
- Rôles : « Dupliquer » (SPEC.md) et « Supprimer le rôle » n'apparaissent pas dans la maquette, qui ne montre qu'un rôle personnalisé ; ils sont placés dans le pied de l'éditeur. « Dupliquer » est aussi proposé pour un rôle personnalisé.
- Couverture `/bienvenue` : un visiteur sans session y arrive au lieu de `/connexion` (choix validé pendant la réalisation des maquettes).
- Mon compte (branche `feature/securite-mon-compte`) : aligné sur le Swagger (`motDePasseActuel` au lieu de `ancienMotDePasse`, `CODE_INVALIDE` au lieu de `CODE_INCORRECT`). Le menu dit « Mon profil » (seul libellé de `NavUser`) et non « Mon compte » ; la carte « Informations » montre la date de création sans son auteur (absent de `GET /moi`). Questions 8 et 9 du SPEC.md.
- Authentification (branche `feature/securite-integration-auth`) : alignée sur le Swagger de l'API, qui prime sur les [Proposition] du SPEC.md (AGENT.md §1). Conséquences :
  - le jeton de renouvellement arrive dans `Set-Cookie` (`Path=/api/v1/auth`) : le serveur Next.js le recopie dans son cookie `delibera_renouvellement` limité à `/app` et le renvoie à l'API avec l'en-tête `Origin` du client web (l'origine doit figurer dans `DELIBERA_CORS_ORIGINES` de l'API) ;
  - les étapes (`CODE_TOTP`, `CHANGEMENT_MOT_DE_PASSE`, `ENROLEMENT_TOTP`) précèdent l'ouverture de la session et se suivent dans le cookie `delibera_etape` (5 min) ; le changement imposé passe de `/mon-compte/mot-de-passe` à `/connexion/mot-de-passe` et ne demande plus l'ancien mot de passe ;
  - pas de route de contexte des liens (`/auth/*/contexte`) : `/activation` et `/reinitialisation` n'affichent ni le nom ni l'adresse, et la première étape de l'activation n'affiche pas le `Stepper` (nombre d'étapes inconnu avant la réponse de l'API) ; l'identité de l'écran du code vient de la réponse de `/auth/connexion` ;
  - QR code : l'API renvoie l'URI `otpauth://` et laisse le client dessiner le QR code. Il est dessiné côté serveur avec `qrcode` (voir [0007](../../../docs/decisions/0007-qrcode.md)) ; la clé à saisir et le lien « Ouvrir dans l'application » restent proposés.

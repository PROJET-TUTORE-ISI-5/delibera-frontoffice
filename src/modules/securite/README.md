# M1 – Sécurité et accès – client web

Spécifications : [SPEC.md](SPEC.md). Les appels marqués **[Proposition]** attendent la validation de l'équipe backend.

## Écrans

| Écran | Route | Cas d'utilisation | État | Branche |
| --- | --- | --- | --- | --- |
| Couverture | `/bienvenue` | — | fait, aux maquettes | `feature/securite-ecrans-authentification` |
| Connexion, échec neutre | `/connexion` | CU00 | fait | idem |
| Connexion avec Google (en cours, non rattaché) | `/connexion`, `/connexion/google/*` | CU00 [Proposition] | fait, contrat à valider | idem |
| Compte désactivé, école suspendue | `/connexion` | CU00 | fait, contrat à valider | idem |
| Code de vérification, compte verrouillé | `/connexion/code` | CU00 | fait | idem |
| Plus d'accès à l'application | `/connexion/code/plus-d-acces` | CU00 | fait | idem |
| Mot de passe oublié, lien envoyé | `/mot-de-passe-oublie` | CU18 | fait | idem |
| Nouveau mot de passe, modifié, lien expiré | `/reinitialisation` | CU18 | fait | idem |
| Première connexion (mot de passe, vérification) | `/activation` | CU12 | fait, contrat à valider | idem |
| Vos accès | `/mon-compte/acces` | CU12 | fait | idem |
| Changement imposé | `/mon-compte/mot-de-passe` | CU00 | fait | idem |
| Session expirée (boîte de dialogue) | toute page de l'espace | CU00 | fait | idem |
| Utilisateurs : comptes, filtres, fiche, création, modification, désactivation, déverrouillage, lien, double authentification | `/utilisateurs` | CU12 | fait, contrat à valider | `feature/securite-utilisateurs` |
| Rôles et permissions : liste, matrice des permissions, création, modification, duplication, suppression | `/roles` | CU16 | fait, contrat à valider | `feature/securite-utilisateurs` |

## Appels à l'API

| Verbe | Route de l'API | Où (serveur.ts, api.ts, actions.ts) | Erreurs traitées |
| --- | --- | --- | --- |
| GET | `/moi` | `serveur.ts` (`lireMoi`) | 401 (session) |
| POST | `/auth/connexion` | `actions.ts` (`connecter`) | message neutre, `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` |
| POST | `/auth/code` | `actions.ts` (`verifierCode`) | `CODE_INCORRECT`, `COMPTE_VERROUILLE`, 401 |
| POST | `/auth/code/contexte` | `serveur.ts` (`lireContexteCode`) | échec : écran sans carte d'identité |
| POST | `/auth/deconnexion` | `actions.ts` (`deconnecter`) | ignorées (cookies effacés quand même) |
| POST | `/auth/mot-de-passe-oublie` | `actions.ts` (`demanderReinitialisation`) | réponse toujours identique |
| POST | `/auth/reinitialisation/contexte` | `serveur.ts` | 4xx : lien expiré |
| POST | `/auth/reinitialisation` | `actions.ts` (`reinitialiser`) | `LIEN_EXPIRE`, 4xx de validation |
| POST | `/auth/activation/contexte` | `serveur.ts` | 4xx : lien expiré |
| POST | `/auth/activation` | `actions.ts` (`activer`) | `LIEN_EXPIRE`, 4xx de validation |
| POST | `/auth/totp/activation` | `actions.ts` (`activerDoubleAuthentification`) | `CODE_INCORRECT`, 401 |
| PUT | `/moi/mot-de-passe` | `actions.ts` (`changerMotDePasse`) | 4xx sur le champ concerné |
| GET | `/utilisateurs`, `/utilisateurs/{id}` | `utilisateurs/serveur.ts` | 401 (session), 403 (« Accès non autorisé ») |
| GET | `/roles?attribuables=true`, `/referentiel/perimetres` | `utilisateurs/serveur.ts` | error.tsx de l'espace |
| POST, PUT | `/utilisateurs`, `/utilisateurs/{id}` | `utilisateurs/actions.ts` (`enregistrerCompte`) | `EMAIL_DEJA_UTILISE` sur le champ, violations par champ |
| POST | `/utilisateurs/{id}/desactivation`, `/reactivation`, `/deverrouillage`, `/lien-activation`, `/double-authentification/reinitialisation` | `utilisateurs/actions.ts` | message de l'API en notification |
| GET | `/roles`, `/permissions` | `roles/serveur.ts` | 401 (session), 403 (« Accès non autorisé »), error.tsx de l'espace |
| POST, PUT | `/roles`, `/roles/{id}` | `roles/actions.ts` (`enregistrerRole`) | `ROLE_LIBELLE_DEJA_UTILISE` sur le champ [Proposition], violations par champ |
| POST | `/roles/{id}/duplication` | `roles/actions.ts` (`dupliquerRole`) | message de l'API en notification |
| DELETE | `/roles/{id}` | `roles/actions.ts` (`supprimerRole`) | rôle attribué ou prédéfini : message de l'API en notification |
| POST | `/auth/google/autorisation` | `google.ts` (`debuterConnexionGoogle`) | échec : message sur la connexion |
| POST | `/auth/google/connexion` | `google.ts` (`terminerConnexionGoogle`) | `COMPTE_GOOGLE_NON_RATTACHE`, `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` |

## Composants

Composants du module (`composants/`) :

- `cadre-authentification` : volet de gauche (logo, contenu, pied « Connexion sécurisée ») et `panneau-promesse` à droite (garanties, aperçu flouté) ;
- `ecran-connexion`, `connexion-google`, `ecran-code`, `ecrans-refus`, `ecrans-mot-de-passe`, `parcours-activation`, `liste-acces`, `ecran-changement-impose` ;
- `champs-mot-de-passe` (champ avec « œil », jauge et critères) et `elements` (en-tête d'écran, lien de retour, mention).

Comptes de l'école (`utilisateurs/composants/`) : `ecran-utilisateurs` (indicateurs, filtres, tableau), `menu-compte`, `fiche-compte`, `dialogue-compte` (formulaire react-hook-form), `confirmation`. En session fictive, `utilisateurs/fictif.ts` tient des comptes inventés en mémoire.

Rôles de l'école (`roles/composants/`) : `ecran-roles` (liste des rôles, rôle ouvert dans `?role=<id>` ou `?role=nouveau`, confirmation de suppression) et `editeur-role` (libellé, matrice `CheckboxTree` sur deux colonnes, lecture seule pour un rôle prédéfini). En session fictive, `roles/fictif.ts` tient les rôles et les 17 permissions de la maquette en mémoire.

Hors module : `components/espace/dialogue-session-expiree.tsx` (boîte « Session expirée »).

Design system : `CheckboxTree` (installé pour l'écran des rôles), `DataGrid`, `SelectMenu`, `FilterBar`, `Sheet`, `DropdownMenu`, `Select`, `DateField` (installé pour l'écran), `AlertDialog`, `Toast`, `Breadcrumb`, `PageHeader`, `Badge`, `LinearBackground`, `BrandLogo`, `InputField`, `Button`, `Alert`, `InputOTP`, `Avatar`, `Progress`, `Stepper`, `CopyButton`, `Dialog`, `StatCard`, `DecisionBadge`, `Skeleton`.

## Tests

| Fichier | Couvre |
| --- | --- |
| `types.test.ts` | `libelleRole`, `titulaireDe`, `initiales` |
| `schemas.test.ts` | jauge de robustesse, critères, confirmation du nouveau mot de passe |
| `messages.test.ts` | message du code faux et nombre d'essais restants |
| `premiere-connexion.test.ts` | étapes de la première connexion, clé secrète groupée |
| `composants/champs-mot-de-passe.test.tsx` | bouton désactivé tant que le mot de passe n'est pas robuste et confirmé |
| `composants/ecrans-refus.test.tsx` | compte à rebours du verrouillage |
| `utilisateurs/libelles.test.ts` | dernière connexion relative, couleurs des rôles, périodes, compteurs, filtres, désactivation de soi |
| `utilisateurs/schemas.test.ts` | formulaire du compte (périmètre exigé, période, adresse normalisée), dates |
| `utilisateurs/composants/menu-compte.test.tsx` | actions proposées selon le statut |
| `utilisateurs/composants/dialogue-compte.test.tsx` | rôle exigé avant l'envoi, adresse en lecture seule à la modification |
| `roles/libelles.test.ts` | regroupement sans ECOLE_GERER, deux colonnes de la maquette, résumés, date de création, compteur, tri des rôles |
| `roles/composants/editeur-role.test.tsx` | rôle prédéfini en lecture seule avec « Dupliquer », libellé exigé, cochage d'un groupe, erreur de libellé de l'API |
| `src/lib/routes.test.ts` | `destinationApresGoogle`, `estRouteVisiteur`, couverture publique |

## Écarts avec le SPEC.md

- Connexion avec Google : absente des cahiers, présente dans les maquettes. Contrat proposé, voir [0006](../../../docs/decisions/0006-connexion-google.md).
- Utilisateurs : `Select` au lieu de `Combobox` pour le cycle ou le niveau, et `DateField` (saisie jj/mm/aaaa) au lieu de `DatePicker` : `Combobox` et `DatePicker` ajouteraient deux dépendances (`cmdk`, `react-day-picker`), qui demandent une décision. À revoir si une école dépasse 10 niveaux.
- Utilisateurs : modification des rôles par `PUT /utilisateurs/{id}` (liste complète) plutôt que `POST`/`DELETE` par affectation : une seule action, un seul enregistrement au journal [Proposition].
- Rôles : la maquette ne montre que le libellé ; le SPEC.md cite aussi un code. Le client n'envoie que `{ libelle, permissions }` et l'API attribue le code [Proposition].
- Rôles : `GET /permissions` renvoie `{ code, libelle, groupe }`, et l'écran regroupe par `groupe` dans l'ordre reçu [Proposition]. Les libellés et les cinq groupes viennent de la maquette.
- Rôles : « Dupliquer » (SPEC.md) et « Supprimer le rôle » n'apparaissent pas dans la maquette, qui ne montre qu'un rôle personnalisé ; ils sont placés dans le pied de l'éditeur. « Dupliquer » est aussi proposé pour un rôle personnalisé.
- Couverture `/bienvenue` : un visiteur sans session y arrive au lieu de `/connexion` (choix validé pendant la réalisation des maquettes).

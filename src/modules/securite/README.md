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
| Utilisateurs | `/utilisateurs` | CU12 | à construire | — |
| Rôles et permissions | `/roles` | CU16 | à construire | — |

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
| POST | `/auth/google/autorisation` | `google.ts` (`debuterConnexionGoogle`) | échec : message sur la connexion |
| POST | `/auth/google/connexion` | `google.ts` (`terminerConnexionGoogle`) | `COMPTE_GOOGLE_NON_RATTACHE`, `COMPTE_DESACTIVE`, `ECOLE_SUSPENDUE` |

## Composants

Composants du module (`composants/`) :

- `cadre-authentification` : volet de gauche (logo, contenu, pied « Connexion sécurisée ») et `panneau-promesse` à droite (garanties, aperçu flouté) ;
- `ecran-connexion`, `connexion-google`, `ecran-code`, `ecrans-refus`, `ecrans-mot-de-passe`, `parcours-activation`, `liste-acces`, `ecran-changement-impose` ;
- `champs-mot-de-passe` (champ avec « œil », jauge et critères) et `elements` (en-tête d'écran, lien de retour, mention).

Hors module : `components/espace/dialogue-session-expiree.tsx` (boîte « Session expirée »).

Design system : `LinearBackground`, `BrandLogo`, `InputField`, `Button`, `Alert`, `InputOTP`, `Avatar`, `Progress`, `Stepper`, `CopyButton`, `Dialog`, `StatCard`, `DecisionBadge`, `Skeleton`.

## Tests

| Fichier | Couvre |
| --- | --- |
| `types.test.ts` | `libelleRole`, `titulaireDe`, `initiales` |
| `schemas.test.ts` | jauge de robustesse, critères, confirmation du nouveau mot de passe |
| `messages.test.ts` | message du code faux et nombre d'essais restants |
| `premiere-connexion.test.ts` | étapes de la première connexion, clé secrète groupée |
| `composants/champs-mot-de-passe.test.tsx` | bouton désactivé tant que le mot de passe n'est pas robuste et confirmé |
| `composants/ecrans-refus.test.tsx` | compte à rebours du verrouillage |
| `src/lib/routes.test.ts` | `destinationApresGoogle`, `estRouteVisiteur`, couverture publique |

## Écarts avec le SPEC.md

- Connexion avec Google : absente des cahiers, présente dans les maquettes. Contrat proposé, voir [0006](../../../docs/decisions/0006-connexion-google.md).
- Couverture `/bienvenue` : un visiteur sans session y arrive au lieu de `/connexion` (choix validé pendant la réalisation des maquettes).

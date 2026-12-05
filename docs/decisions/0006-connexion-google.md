# 0006 – Connexion avec Google menée côté serveur, dans une fenêtre séparée

- **Date** : 5 décembre 2026
- **Statut** : proposée (contrat de l'API à valider)

## Contexte

Les maquettes Figma de l'authentification prévoient « Continuer avec Google », un écran « Connexion avec Google » pendant que la personne se connecte, et un message quand l'adresse Google n'est rattachée à aucun compte. Les cahiers ne décrivent pas ce mode de connexion. Les jetons de session ne doivent jamais être visibles du navigateur (décision 0004).

## Décision

- Flux OAuth 2.0 « code d'autorisation » **mené par le serveur** : le client web ne détient ni secret Google ni jeton.
  1. `GET /app/connexion/google` (Route Handler) demande à l'API l'URL de consentement (`POST /auth/google/autorisation`), vérifie qu'elle est sur `https://accounts.google.com/`, pose le cookie `delibera_google` (état et page demandée) et redirige.
  2. `GET /app/connexion/google/retour` vérifie que `state` correspond au cookie, puis fait échanger le code par l'API (`POST /auth/google/connexion`), qui rattache l'adresse à un compte et renvoie le même `ResultatConnexion` que la connexion par mot de passe. La suite (code de vérification, changement imposé, page demandée) est commune.
  3. `GET /app/connexion/google/termine` prévient la page de connexion par `postMessage` (même origine uniquement) de la page où aller.
- L'échange a lieu dans une **fenêtre séparée**, comme sur la maquette ; si le navigateur la bloque, la page entière part chez Google.
- Le cookie d'état est en **`SameSite=Lax`** (et non `Strict`) : le retour de Google est une navigation venue d'un autre site, qu'un cookie `Strict` n'accompagnerait pas. Il est `httpOnly`, limité à `/app` et dure 10 minutes.
- Un refus (adresse non rattachée, compte désactivé, école suspendue, échec) est transmis à la page de connexion par un cookie `httpOnly` d'une minute, `delibera_issue_google`, et non dans l'URL.

## Conséquences

- L'API doit exposer les deux routes `[Proposition]` (`SPEC.md` du module `securite`, section 4) et détenir le client OAuth Google.
- Aucun compte n'est créé par Google : l'administrateur reste seul à créer les comptes.
- La double authentification de l'école s'applique aussi après Google.

## Alternatives écartées

- **Google Identity Services côté navigateur** (jeton d'identité reçu par le JavaScript) : expose un jeton au navigateur et ajoute un script tiers sur la page de connexion.
- **Redirection de la page entière seulement** : plus simple, mais ne suit pas la maquette (écran « en cours » avec « Annuler »).

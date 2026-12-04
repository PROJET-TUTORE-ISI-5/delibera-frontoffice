# Architecture du client web

Ce document décrit comment `delibera-frontoffice` s'insère dans la plateforme, comment il gère la session et comment il échange avec l'API. Les règles qui en découlent sont dans `AGENT.md` ; les choix sont justifiés dans `docs/decisions/`.

## 1. Place dans la plateforme

Le cahier de conception (§5.3) prévoit un serveur unique où Nginx sert le client web et relaie `/api` vers l'API Spring Boot. En attendant un nom de domaine, l'instance EC2 est jointe par son IP et sert trois applications :

```mermaid
flowchart LR
  N[Navigateur] -->|HTTP :80| X[Nginx]
  subgraph EC2 [Instance EC2 – Ubuntu 24.04]
    X -->|/| UI[delibera-ui<br/>design system<br/>127.0.0.1:3001]
    X -->|/app/| F[delibera-frontoffice<br/>conteneur Next.js<br/>127.0.0.1:3002]
    X -->|/api/| A[delibera-core-api<br/>conteneur Spring Boot<br/>127.0.0.1:8080]
    F -->|HTTP local, jeton JWT| A
    A --> P[(PostgreSQL 16<br/>conteneur)]
  end
```

- Le conteneur du client web utilise le **réseau de la machine** (`network_mode: host`) : il n'écoute que sur `127.0.0.1:3002` et joint l'API sur `127.0.0.1:8080`, publiée elle aussi sur la seule machine. Aucun port n'est ouvert sur Internet hormis 22 et 80.
- Le client web et l'API partagent la même origine (`http://<ip>`) : le navigateur n'a jamais besoin de CORS.

## 2. Rendu et données

```mermaid
flowchart TB
  subgraph Navigateur
    CC[Client Components<br/>TanStack Query, formulaires]
  end
  subgraph Serveur Next.js
    PX[proxy.ts<br/>garde de navigation]
    SC[Server Components<br/>lireApi]
    SF[Server Functions<br/>connexion, formulaires]
    R[Relais /app/api/v1/…]
  end
  API[(API /api/v1)]
  CC -->|navigation| PX --> SC
  CC -->|POST action| SF
  CC -->|fetch same-origin| R
  SC -->|Bearer jeton| API
  SF -->|Bearer jeton| API
  R -->|Bearer jeton| API
```

| Mécanisme | Fichier | Utilisé pour |
| --- | --- | --- |
| `proxy.ts` | `src/proxy.ts` | Rediriger vers `/connexion` sans session, renouveler la session, écarter un utilisateur connecté de `/connexion` |
| Server Components | `src/modules/<m>/serveur.ts` (`lireApi`) | Données affichées au chargement d'une page |
| Server Functions | `src/modules/<m>/actions.ts` (`appelerApi`) | Authentification (`/auth/**`), formulaires de paramétrage |
| Relais | `src/app/api/[...chemin]/route.ts` | Appels du navigateur : listes filtrées, décisions en séance, téléversements, téléchargements |
| Client `api` | `src/lib/api/client.ts` | Accès au relais depuis les Client Components |

Avec **Cache Components** (décision 0002), la coquille et les parties statiques d'une page sont préparées à la construction, et tout ce qui dépend de la session arrive en flux sous des frontières `<Suspense>`. Nginx ne met pas ces réponses en mémoire tampon (`proxy_buffering off`), et Next.js envoie `X-Accel-Buffering: no`.

## 3. Session

Le cahier de conception (§6.1.7) fixe un jeton d'accès JWT de 15 min, renouvelé tant que l'utilisateur est actif, et une session close après 30 min d'inactivité. Le client web garde les jetons côté serveur (décision 0004) :

| Cookie | Contenu | Durée | Attributs |
| --- | --- | --- | --- |
| `delibera_acces` | Jeton d'accès JWT | Durée du jeton moins 30 s | `HttpOnly`, `SameSite=Strict`, `Path=/app`, `Secure` en HTTPS |
| `delibera_renouvellement` | Jeton de renouvellement | `DELIBERA_DUREE_RENOUVELLEMENT` (8 h par défaut) ; l'API reste seule juge | Idem |
| `delibera_code` | Jeton intermédiaire de la double authentification | 5 min | Idem |

### Connexion (CU00)

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant N as Navigateur
  participant F as Client web (serveur)
  participant A as API
  U->>N: e-mail, mot de passe
  N->>F: Server Function connecter()
  F->>A: POST /api/v1/auth/connexion
  alt double authentification exigée
    A-->>F: jetonIntermediaire
    F-->>N: cookie delibera_code, redirection /connexion/code
    U->>N: code TOTP
    N->>F: Server Function verifierCode()
    F->>A: POST /api/v1/auth/code
  end
  A-->>F: jetonAcces, jetonRenouvellement, expireDans
  F-->>N: cookies httpOnly, redirection vers la page demandée
  N->>F: GET /app/… (cookies)
  F->>A: GET /api/v1/moi (Bearer)
  A-->>F: profil, permissions, jurys
  F-->>N: page, menu filtré
```

### Renouvellement

Le cookie d'accès expire 30 s avant le jeton. À la requête suivante :
- **navigation** : `proxy.ts` voit le cookie de renouvellement seul, appelle `POST /api/v1/auth/renouvellement`, pose les nouveaux cookies et transmet les nouveaux jetons à la page rendue dans la même requête ;
- **appel du navigateur** : le relais fait de même avant de transmettre l'appel ;
- en cas de refus (session révoquée, inactive depuis plus de 30 min) : cookies effacés, retour à `/connexion?suite=<page>`.

### Contrat attendu de l'API

Les routes `/auth/**` et `/moi` sont encore des **[Proposition]** du `SPEC.md` du module `securite` de l'API. Le contrat que le client attend est écrit dans `src/modules/securite/SPEC.md` (section « Contrat de l'API ») et typé dans `src/modules/securite/types.ts`. Tout écart lors de l'implémentation de l'API se reporte dans ces deux fichiers.

## 4. Relais `/app/api/v1`

Règles appliquées par `src/app/api/[...chemin]/route.ts` (testées dans `route.test.ts`) :

- seules les routes `v1/…` sont relayées, avec des segments simples (pas de `..`) ; **jamais `v1/auth/…`** ;
- une requête de modification (`POST`, `PUT`, `PATCH`, `DELETE`) doit venir du client web lui-même (`Sec-Fetch-Site: same-origin`, ou `Origin` identique à l'hôte), en plus de `SameSite=Strict` ;
- en-têtes transmis à l'API : `accept`, `content-type`, `accept-language`, `if-match`, `if-none-match`, `authorization` (ajouté) et l'IP du client ; jamais les cookies ;
- en-têtes renvoyés : `content-type`, `content-disposition`, `content-length`, `cache-control`, `etag`, `last-modified` ;
- corps transmis en flux dans les deux sens (fichiers d'import jusqu'à 10 Mo, PDF et XLSX) ;
- erreurs propres au client, au même format RFC 9457 que l'API : `SESSION_EXPIREE` (401), `ORIGINE_REFUSEE` (403), `API_INJOIGNABLE` (502).

## 5. Contrôle d'accès dans l'interface

```mermaid
flowchart LR
  M[GET /api/v1/moi] --> P[permissions des rôles]
  M --> J[jurys : délibération + qualité]
  P --> NAV[menu : lib/navigation.ts]
  J --> NAV
  P --> EP[ExigerPermission<br/>sur chaque espace]
  J --> PD[peutSurDeliberation<br/>boutons de séance]
```

- Le menu ne montre que les espaces permis ; chaque espace vérifie de nouveau (`ExigerPermission`) et affiche `AccesRefuse` sinon.
- Un membre du jury voit l'espace des délibérations même sans rôle, mais n'a ses droits (`DOSSIER_STATUER`, et pour le président `DELIB_VALIDER`, `PV_GENERER`, `REOUVERTURE_AUTORISER`) que sur **sa** délibération.
- L'API vérifie chaque requête (algorithme A8) : l'interface n'est qu'un confort.

## 6. États système

Gabarits communs à tous les écrans. Maquettes : [Écrans – États système](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=219-42240) ; accessibilité et tablette : [Revue d’accessibilité et adaptation tablette](https://www.figma.com/design/XkXJyz4XoZqoxzj0nhNqJz/Delibera?node-id=259-43077). Section « États système » (planche « États système – gabarits communs », écrans 403, 404, erreur du serveur et connexion perdue en séance).

| Situation | Affichage |
| --- | --- |
| Chargement | `loading.tsx` et `Skeleton` qui reprennent la mise en page finale (cartes, lignes de tableau, graphique) : jamais d'écran blanc ni de toupie seule. Les compteurs du menu restent masqués jusqu'à la réponse. Au-delà de 10 s, une ligne sous le squelette : « Le chargement prend plus de temps que prévu. » **[Proposition]** |
| Liste vide | `EmptyState` : une phrase qui dit pourquoi c'est vide et une action utile. Rien n'existe encore : action pour créer ou importer, selon les permissions. Les filtres ne trouvent rien : « Effacer les filtres ». |
| 401 `SESSION_EXPIREE` | Retour automatique à la connexion, puis à la page demandée (section 3). |
| 403 | `AccesRefuse` dans la zone de contenu, menu et barre supérieure conservés : « Accès non autorisé », ce que le rôle ne permet pas, à qui s'adresser (administrateur de l'école), retour au suivi de la délibération. Mention : la tentative est inscrite au journal d'audit (`REFUS_ACCES`, journalisé par l'API). |
| 404 | `not-found.tsx` : « Page introuvable », sans fil d'Ariane, retour au suivi de la délibération (à l'accueil de l'espace pour un utilisateur sans délibération). |
| 409 `MODIFICATION_CONCURRENTE` | Message dans le dossier et rechargement ; la saisie du motif est conservée (`SPEC.md` du module `deliberation`). |
| 400, 422 | Erreur sous le champ concerné (`detail` de l'API), jamais un toast. |
| 502 `API_INJOIGNABLE` au chargement | `error.tsx` : « Le serveur de la plateforme est injoignable », « Réessayer », et une référence (statut, code, date et heure) à transmettre à l'administrateur de l'école. Les décisions déjà enregistrées ne sont pas perdues. |
| 502 pendant une action | Toast d'erreur (« La décision n'a pas pu être enregistrée ») ; la saisie reste en place. |
| Connexion perdue en séance **[Proposition]** | `Alert` (ton danger) dans le dossier : « Connexion perdue · nouvelle tentative dans 5 s ». Envoi bloqué (« Enregistrer la décision » désactivé), saisie conservée dans la page, nouvelle tentative automatique. La décision part au retour de la connexion avec son `verrou` : un 409 suit alors le traitement habituel. Rien n'est conservé après la fermeture du dossier, et l'alerte le dit. |

Toasts **[Proposition]** : en bas, au centre de la zone de contenu. Un succès disparaît après 5 s ; une erreur reste jusqu'à ce qu'on la ferme. Jamais pour une erreur de champ ni pour une information à relire (`Alert`).

## 7. Livraison

```mermaid
flowchart LR
  G[push sur main] --> V[Vérifications<br/>lint, types, tests, build]
  V --> I[Image Docker<br/>+ test de fumée]
  I --> R[ghcr.io<br/>delibera-frontoffice:commit]
  R --> D[EC2 : remote-deploy.sh<br/>nouvelle version]
  D -->|/app/sante UP| OK[en service]
  D -->|pas de réponse en 90 s| RB[retour automatique<br/>à la version précédente]
```

Fichiers : `Dockerfile`, `deploy/compose.prod.yaml`, `deploy/remote-deploy.sh`, `.github/workflows/ci-cd.yml`. Côté instance : `scripts/frontend-setup.sh` du dépôt `infra` (Nginx `/app/`, `delibera-front-compose`, configuration).

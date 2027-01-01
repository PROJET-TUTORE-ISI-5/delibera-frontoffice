# 0020 – Une adresse par école

- **Date** : 01/01/2027
- **Statut** : acceptée
- **Lien** : décision 0053 de l'API (`delibera-core-api`)

## Contexte

Chaque école a sa propre adresse, `<code>.delibera.space`. L'adresse générale `delibera.space` sert l'accueil et la connexion générale. Un compte peut être rattaché à plusieurs écoles (décision 0044 de l'API). Le jeton d'accès porte une seule école active.

## Décision

1. **`DELIBERA_DOMAINE`** (ex. `delibera.space`) active ce fonctionnement. Vide, tout reste comme avant, avec un accès par l'IP.
2. **L'école vient du nom d'hôte** : c'est le premier libellé, s'il est un code possible (lettres, chiffres, « - ») et non réservé (`www`, `api`, `ui`, `app`, `admin`, `mail`). Voir `src/lib/session/ecole-hote.ts`.
3. **Cookies**
   - Le jeton de **renouvellement** vaut pour tout le domaine (`Domain=delibera.space`) : la session est partagée entre les adresses, sans nouvelle connexion.
   - Le jeton d'**accès** reste propre à chaque adresse. Il porte une seule école, et deux onglets sur deux écoles doivent garder chacun la leur.
4. **Alignement**
   - Après une connexion ou un renouvellement sur l'adresse d'une école, le serveur lit `GET /moi`. Si le jeton porte une autre école du compte, il appelle `POST /moi/ecole-active`.
   - Un compte sans accès à l'école de l'adresse, la plateforme comprise, est conduit à l'adresse générale. Sa session reste ouverte, et le jeton de renouvellement déjà consommé est remplacé.
   - Pour un appel du navigateur, le relais répond 403 `ECOLE_INACCESSIBLE`.
5. **Sélecteur d'école** : quand l'autre école a une adresse (`adresse` dans `/moi`), le choix y conduit. Sinon, il change d'école dans la même adresse, comme avant.
6. **Chemin** : le client est servi à la racine de ses adresses quand la variable de dépôt `DELIBERA_A_LA_RACINE` vaut `true` (construction sans `/app`). `FRONT_URL` donne l'adresse publique vérifiée après le déploiement.

7. **Adresse générale** : un compte d'école connecté sur `delibera.space` est conduit à l'adresse de son école, ou à « Choisir une école » (`/mon-compte/ecoles`) s'il en a plusieurs avec une adresse. Seule la plateforme travaille à l'adresse générale. Voir `cibleDepuisAdresseGenerale`.
8. **Pages de connexion d'une école** : elles montrent sa vitrine (logo, nom, sigle), lue sans jeton par `GET /vitrine/ecoles/{code}`. Pour un code inconnu ou une école suspendue, un message conduit à l'adresse générale et remplace le formulaire. La connexion et l'activation étudiant y ont le code de l'école déjà rempli.

9. **Adresse sans école active** : `<nom>.<domaine>` renvoie toute page vers l'adresse générale (`https://<domaine>/app/`). C'est le cas d'un nom qui ne peut pas être un code (« n_importe_quoi »), d'un nom réservé servi par le client (`app`, `admin`, `mail`) ou d'un code inconnu ou suspendu. L'existence est lue dans la vitrine de l'API et gardée en mémoire 5 min (école active) ou 1 min (code inconnu). Si l'API ne répond pas, la page passe. Choix de l'utilisateur du 01/01/2027.

10. **Console de la plateforme sur `admin.<domaine>`** (décision 0054 de l'API, choix de l'utilisateur du 01/01/2027). Les comptes de la plateforme ne se connectent sur le web que là, et la console n'accepte qu'eux.
    - L'API le vérifie à partir de l'en-tête `Origin`. Le client l'envoie aux routes de connexion quand un domaine est configuré.
    - Les refus `CONSOLE_REQUISE` et `CONSOLE_RESERVEE` ont un écran dédié, avec un lien vers la bonne adresse.
    - Sur la console, la session est isolée : le cookie de renouvellement s'appelle `delibera_console_renouvellement` et n'a pas de domaine. Celui des écoles y est ignoré.
    - Un visiteur de la console est conduit à la connexion, et non à la page de bienvenue.

## Conséquences

- Il faut mettre `DELIBERA_DOMAINE` et `DELIBERA_COOKIES_SECURISES=true` sur l'instance, avec le https et les blocs Nginx par nom d'hôte (lot infrastructure).

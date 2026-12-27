# 0018 – Interface en français et en anglais

- **Date** : 27/12/2026
- **Module** : `src/i18n`, `src/messages`, `src/proxy.ts`, `src/app/[locale]`
- **Statut** : acceptée

## Contexte

L'interface était écrite en français directement dans les composants. La plateforme doit être utilisable en anglais. Choix validés avec l'équipe le 27/12/2026 :

- langues : **français** (par défaut) et **anglais** ;
- périmètre : client web d'abord, écran par écran, puis l'application mobile ; les **documents officiels** (relevés, procès-verbaux) et les **e-mails** restent en français ;
- le choix est retenu **dans le navigateur**, sans changement de l'API ; sans choix, la langue du navigateur, sinon le français.

## Décision

1. **next-intl**, sans langue dans l'URL. Le proxy (`src/proxy.ts`) lit le cookie `DELIBERA_LANGUE`, à défaut l'en-tête `Accept-Language`, et réécrit chaque page en interne vers `/{langue}/…`. Les pages sont rangées sous `src/app/[locale]/` ; les adresses visibles, les liens et `ROUTES` ne changent pas. `/api` et `/sante` restent hors du segment.
2. **Cache Components** (décision 0002) : la langue est un paramètre racine (`next/root-params`), lu par `src/i18n/request.ts`, jamais un cookie lu pendant le rendu. Le layout racine est sous `[locale]` et pose `<html lang>`. Next.js refuse les paramètres racine dans une Server Function ou une Route Handler : là seulement, la langue est relue dans le cookie (puis `Accept-Language`), comme le fait le proxy ; les messages renvoyés par les Server Functions sont donc déjà dans la bonne langue.
3. **Catalogues** `src/messages/fr.json` (référence, typé : une clé absente est une erreur de compilation) et `en.json` (même arbre, vérifié par `catalogues.test.ts`). Messages ICU pour les pluriels et les variables.
4. **Mise en forme** : `creerFormatage(langue)` dans `src/lib/format.ts`, avec `useFormatage()` et `lireFormatage()`. L'anglais suit l'usage britannique (`en-GB` : 27/11/2026, 8.50).
5. **Erreurs de l'API** : traduites côté client à partir du `code`, jamais du texte (AGENT.md §7.3) ; sans traduction, le `detail` de l'API s'affiche.
6. **Sélecteur** : « Mon compte » et pied des écrans d'authentification ; chaque langue est nommée dans sa propre langue. Le choix recharge la page (le layout racine change).
7. **Tests** : `src/test/setup*.ts` simulent next-intl en français avec le vrai catalogue : les textes attendus restent ceux de l'interface française.

## Conséquences

- Tout nouveau texte d'interface passe par les catalogues (`useTranslations`, `getTranslations`) ; un texte en dur est refusé en revue.
- Les écrans sont convertis par lots (socle et coquille, compte et authentification, délibération, paramétrage, suivi) ; d'ici là, certains écrans restent en français dans l'interface anglaise.
- Les composants du design system copiés depuis `delibera-ui` reçoivent leurs libellés par props (ex. `NavUser.labels`), français par défaut ; la même évolution est à reporter dans `delibera-ui`.

## Alternatives écartées

- **Langue dans l'URL (`/app/en/…`)** : adresses partagées et favoris changent selon la langue, `ROUTES` et la garde de session devraient la connaître ; inutile pour une application derrière connexion.
- **Cookie lu dans `getRequestConfig`** : tout rendu deviendrait dynamique hors `<Suspense>`, ce que Cache Components refuse au niveau du layout racine.
- **Préférence sur le compte (API)** : suivrait l'utilisateur sur le mobile et dans les e-mails, mais demande une évolution de l'API ; écartée pour l'instant.

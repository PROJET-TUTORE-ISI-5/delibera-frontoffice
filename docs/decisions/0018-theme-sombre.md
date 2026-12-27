# 0018 – Thème sombre : clair, sombre ou système, retenu dans le navigateur

- **Date** : 27/12/2026
- **Module** : coquille de l'espace et « Mon compte » (`src/lib/theme`, `src/modules/securite/mon-compte`)
- **Statut** : acceptée (choix de l'utilisateur du 27/12/2026)

## Contexte

Le design system (delibera-ui) livre déjà une palette sombre : `tokens/tokens.json` génère le bloc `.dark` de `globals.css` et la variante Tailwind `dark:`, que la plupart des composants de `components/ui` utilisent. Rien, dans la plateforme, ne permettait de l'activer.

## Décision

- **Trois choix** : Clair, Sombre, Système. « Système » suit le réglage de l'appareil (`prefers-color-scheme`), y compris s'il change pendant la session ; c'est la valeur par défaut.
- **Retenu dans le navigateur** (localStorage, clé `delibera:theme`, absente pour « Système ») : propre à chaque appareil, aucune donnée envoyée à l'API, aucune migration. Un choix fait dans un onglet s'applique aux autres onglets ouverts.
- **Sans éclair au chargement** : un court script dans `<head>` pose la classe `dark` sur `<html>` avant le premier affichage. Un cookie lu par le serveur a été écarté : avec `cacheComponents` (fiche 0002), lire les cookies dans le layout racine rendrait toutes les pages dynamiques, et un cookie ne connaît pas le réglage du système.
- **Où le régler** :
  - carte « Apparence » de « Mon compte », les trois choix en boutons radio ;
  - entrée « Changer de thème » du menu de l'utilisateur (`NavUser`, prévue par le design system) : bascule vers l'opposé du thème affiché (le choix devient alors Clair ou Sombre).
- **Périmètre** : le client web. L'application mobile viendra dans un lot suivant.

## Conséquences

- Lot 1 : le réglage et son application (cette fiche).
- Lot 2 : passe sur les écrans qui codent leurs couleurs en dur. Les voiles `bg-black/2` à `bg-black/6` (dossier étudiant, jury, import, règles) reçoivent leur équivalent `dark:bg-white/…`, comme dans le design system. Restent volontairement inchangés :
  - le blanc de la barre supérieure, qui reste bleue dans les deux thèmes ;
  - le fond blanc des logos d'école, pour qu'un logo sombre reste lisible ;
  - les couleurs de la marque Google ;
  - les composants de `src/components/ui`, qui viennent de delibera-ui.
  Les graphiques passent déjà par les jetons (`--color-chart-2`, statuts, badges), redéfinis par `.dark`.
- Les documents PDF (PV, relevés, listes) ne changent pas : ils restent sur fond blanc, pour l'impression.

# Recherche globale (web)

Palette Ctrl+K ou ⌘K de la barre supérieure (`components/espace/recherche-globale.tsx`). Décision 0050 de l'API.

- **Pages du menu** : filtrées dans le navigateur parmi les entrées visibles de l'utilisateur (`hrefsVisibles`), sans accents ni casse (`texte.ts`).
- **Données de l'école active** : la Server Action `rechercher` appelle `GET /api/v1/recherche?q=` 250 ms après la dernière frappe, à partir de 2 caractères. L'API applique les permissions ; une rubrique sans permission revient vide. Une réponse plus ancienne que la dernière frappe est ignorée.
- **Destinations** :
  - étudiant : son dossier le plus récent visible (`cheminDossier`). Sans dossier, l'entrée est désactivée ;
  - délibération : son tableau de bord ;
  - compte : `/utilisateurs?compte=` ;
  - réclamation : la page des réclamations de sa délibération.
- **Compte de la plateforme** (sans école) : pages seulement, aucun appel.
- **Mode fictif** : `fictif.ts`, sur les données fictives des délibérations, réclamations et comptes.

| Fichier | Rôle |
| --- | --- |
| `types.ts` | Réponse de l'API, limites (2 à 100 caractères) |
| `actions.ts` | Server Action `rechercher` |
| `fictif.ts` | Recherche de la session fictive |
| `texte.ts` | Comparaison sans accents ni casse |

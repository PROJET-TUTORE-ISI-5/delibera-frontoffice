/**
 * Rôles et permissions de l'école (CU16). Formes attendues de l'API : [Proposition] tant qu'elles
 * ne sont pas dans le Swagger (SPEC.md du module, section 4). L'école n'est jamais envoyée par le
 * client : l'API la déduit du jeton.
 */

/** Permission proposée dans la matrice (GET /permissions). ECOLE_GERER n'y figure jamais. */
export type PermissionResponse = {
  code: string;
  libelle: string;
  /** Regroupement affiché (« Référentiel et règles », « Accès »…), dans l'ordre de l'API. */
  groupe: string;
};

/** Rôle de l'école (GET /roles). */
export type RoleResponse = {
  id: number;
  code: string;
  libelle: string;
  /** Rôle livré avec la plateforme : lecture seule, duplicable. */
  predefini: boolean;
  /** Comptes qui portent ce rôle aujourd'hui (un rôle attribué ne se supprime pas). */
  nombreComptes: number;
  /** Codes des permissions accordées. */
  permissions: string[];
  /** Rôle personnalisé : date-heure ISO de création et auteur (« P. Mbida »). */
  creeLe?: string;
  creePar?: string;
};

/** Corps de POST /roles et de PUT /roles/{id}. Le code est attribué par l'API. */
export type DonneesRole = { libelle: string; permissions: string[] };

/** Réponse d'une Server Function de cet écran ; `id` : rôle créé ou copie. */
export type ResultatRole =
  { ok: true; id?: number } | { ok: false; message: string; erreurs?: Record<string, string> };

/**
 * Rôles et permissions de l'école (CU16). Formes reprises des records de l'API (RoleDto de
 * delibera-core-api : RoleReponse, PermissionReponse, CreerRoleRequete, ModifierRoleRequete,
 * DupliquerRoleRequete). L'école n'est jamais envoyée par le client : l'API la déduit du jeton.
 */

/** Permission proposée dans la matrice (GET /permissions). ECOLE_GERER n'y figure jamais. */
export type PermissionResponse = {
  code: string;
  libelle: string;
  /** Module du cahier de conception (« M1 », « M7 »…) : la matrice regroupe par module. */
  module: string;
};

/** Rôle visible par l'école (GET /roles) : prédéfini, ou créé par l'école. */
export type RoleResponse = {
  id: number;
  /** Code en majuscules, unique dans l'école ; il ne change pas après la création. */
  code: string;
  libelle: string;
  /** Rôle livré avec la plateforme : lecture seule, duplicable. */
  predefini: boolean;
  /** Codes des permissions accordées. */
  permissions: string[];
};

/** Corps de POST /roles (CreerRoleRequete). L'API met le code en majuscules. */
export type DonneesNouveauRole = { code: string; libelle: string; permissions: string[] };

/** Corps de PUT /roles/{id} (ModifierRoleRequete) : le code ne change pas. */
export type DonneesRole = { libelle: string; permissions: string[] };

/** Corps de POST /roles/{id}/duplication (DupliquerRoleRequete). */
export type DonneesCopie = { code: string; libelle: string };

/** Réponse d'une Server Function de cet écran ; `id` : rôle créé ou copie. */
export type ResultatRole =
  { ok: true; id?: number } | { ok: false; message: string; erreurs?: Record<string, string> };

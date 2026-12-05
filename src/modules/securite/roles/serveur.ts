import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { PERMISSIONS_FICTIVES, rolesFictifs } from "./fictif";
import type { PermissionResponse, RoleResponse } from "./types";

/**
 * Lectures de l'écran « Rôles et permissions » (CU16), côté serveur. À appeler sous <Suspense>.
 * Routes [Proposition] : SPEC.md du module, section 4.
 */

/** Rôles prédéfinis et personnalisés de l'école du jeton. */
export async function lireRoles(): Promise<RoleResponse[]> {
  if (config.sessionFictive) return structuredClone(rolesFictifs());
  return lireApi<RoleResponse[]>("/roles");
}

/** Permissions qu'un rôle d'école peut accorder (sans ECOLE_GERER). */
export async function lirePermissions(): Promise<PermissionResponse[]> {
  if (config.sessionFictive) return structuredClone(PERMISSIONS_FICTIVES);
  return lireApi<PermissionResponse[]>("/permissions");
}

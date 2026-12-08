import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { PERMISSIONS_FICTIVES, rolesFictifs } from "./fictif";
import type { PermissionResponse, RoleResponse } from "./types";

/**
 * Lectures de l'écran « Rôles et permissions » (CU16), côté serveur. À appeler sous <Suspense>.
 * Contrat : SPEC.md du module, section 4.
 */

/** Rôles prédéfinis puis rôles de l'école du jeton (jamais le rôle de la plateforme). */
export async function lireRoles(): Promise<RoleResponse[]> {
  if (config.sessionFictive) return structuredClone(rolesFictifs());
  return lireApi<RoleResponse[]>("/roles");
}

/** Permissions qu'un rôle d'école peut accorder, triées par module puis code (sans ECOLE_GERER). */
export async function lirePermissions(): Promise<PermissionResponse[]> {
  if (config.sessionFictive) return structuredClone(PERMISSIONS_FICTIVES);
  return lireApi<PermissionResponse[]>("/permissions");
}

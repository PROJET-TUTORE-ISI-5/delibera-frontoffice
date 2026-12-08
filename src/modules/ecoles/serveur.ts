import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { ecolesFictives } from "./fictif";
import type { Ecole, PageApi } from "./types";

/**
 * Lectures de la console (CU15), côté serveur. À appeler sous <Suspense>. Route de l'API :
 * GET /ecoles (ECOLE_GERER ; un compte d'école reçoit 403).
 */

/** Toutes les écoles clientes (quelques dizaines au plus : filtre et recherche à l'écran). */
export async function lireEcoles(): Promise<Ecole[]> {
  if (config.sessionFictive) return structuredClone(ecolesFictives());
  const page = await lireApi<PageApi<Ecole>>("/ecoles", {
    parametres: { size: 500, sort: "code" },
  });
  return page.content;
}

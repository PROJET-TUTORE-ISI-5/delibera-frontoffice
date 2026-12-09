import "server-only";

import { connection } from "next/server";

import { estErreurApi } from "@/lib/api/probleme";
import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { actionsFictives, detailFictif, pageFictive } from "./fictif";
import { versParametresApi, type FiltresJournal } from "./filtres";
import type { ActionVue, DetailEntreeAudit, PageEntrees } from "./types";

/**
 * Lectures de M9 (CU11), côté serveur. À appeler sous <Suspense>, après ExigerPermission :
 * toutes les routes exigent AUDIT_CONSULTER (SPEC.md § 4).
 */

/** Session fictive : lue à chaque requête, jamais figée au pré-rendu. */
async function fictif<T>(lire: () => T): Promise<T> {
  await connection();
  return structuredClone(lire());
}

export type ResultatJournal = { ok: true; page: PageEntrees } | { ok: false; message: string };

/**
 * GET /journal-audit : une page de 50 entrées, de la plus récente à la plus ancienne. Une période
 * invalide (début après la fin, 422 PERIODE_INVALIDE) s'affiche à l'écran ; les autres erreurs
 * remontent au error.tsx.
 */
export async function lireJournal(filtres: FiltresJournal, page: number): Promise<ResultatJournal> {
  try {
    const resultat = config.sessionFictive
      ? await fictif(() => pageFictive(filtres, Math.max(page - 1, 0)))
      : await lireApi<PageEntrees>("/journal-audit", {
          parametres: versParametresApi(filtres, page),
        });
    return { ok: true, page: resultat };
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.code === "PERIODE_INVALIDE") {
      return { ok: false, message: erreur.messageUtilisateur };
    }
    throw erreur;
  }
}

/** GET /journal-audit/actions : codes, libellés et catégories, pour le filtre « Action ». */
export async function lireActions(): Promise<ActionVue[]> {
  if (config.sessionFictive) return fictif(actionsFictives);
  return lireApi<ActionVue[]>("/journal-audit/actions");
}

/**
 * GET /journal-audit/{id} ; `undefined` si l'entrée est introuvable (inconnue ou d'une autre
 * école : l'API répond 404 dans les deux cas).
 */
export async function lireEntree(id: number): Promise<DetailEntreeAudit | undefined> {
  if (config.sessionFictive) return fictif(() => detailFictif(id));
  try {
    return await lireApi<DetailEntreeAudit>(`/journal-audit/${id}`);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 404) return undefined;
    throw erreur;
  }
}

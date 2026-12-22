import "server-only";

import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";

import { procesVerbauxFictifs } from "./fictif";
import type { ProcesVerbalVue } from "./types";

/**
 * Versions du PV d'une délibération, la plus récente d'abord. `null` sans PV_GENERER ni
 * DOSSIER_CONSULTER (403) : l'écran l'explique.
 */
export async function lireProcesVerbaux(deliberationId: number): Promise<ProcesVerbalVue[] | null> {
  try {
    if (config.sessionFictive) {
      await connection();
      return procesVerbauxFictifs(deliberationId);
    }
    return await lireApi<ProcesVerbalVue[]>(`/deliberations/${deliberationId}/proces-verbaux`);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 403) return null;
    throw erreur;
  }
}

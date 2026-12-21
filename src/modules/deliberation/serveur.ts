import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";

import { deliberationFictive, deliberationsFictives, situationsFictives } from "./fictif";
import type { DeliberationVue, SituationVue, StatutDeliberation } from "./types";

/**
 * Lectures de M7 pour les Server Components. L'API filtre déjà : un membre de jury ne reçoit que
 * les délibérations de ses jurys (DOSSIER_CONSULTER par le jury, A8).
 */

export type FiltresDeliberations = {
  anneeId?: number;
  niveauId?: number;
  statut?: StatutDeliberation;
};

/** Délibérations visibles, l'année la plus récente d'abord, puis par niveau. */
export async function lireDeliberations(
  filtres: FiltresDeliberations = {},
): Promise<DeliberationVue[]> {
  if (config.sessionFictive) {
    await connection();
    return deliberationsFictives(filtres);
  }
  return lireApi<DeliberationVue[]>("/deliberations", { parametres: filtres });
}

/** Une délibération, ou la page 404 si elle n'existe pas ou n'est pas visible. */
export async function lireDeliberation(id: number): Promise<DeliberationVue> {
  try {
    if (config.sessionFictive) {
      await connection();
      return deliberationFictive(id);
    }
    return await lireApi<DeliberationVue>(`/deliberations/${id}`);
  } catch (erreur) {
    if (estErreurApi(erreur) && (erreur.status === 404 || erreur.status === 403)) notFound();
    throw erreur;
  }
}

/** Situations en vigueur (tableau de bord), chargées une première fois par le serveur. */
export async function lireSituations(id: number): Promise<SituationVue[]> {
  if (config.sessionFictive) {
    await connection();
    return situationsFictives(id);
  }
  return lireApi<SituationVue[]>(`/deliberations/${id}/situations`);
}

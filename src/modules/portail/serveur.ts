import "server-only";

import { connection } from "next/server";

import { estErreurApi } from "@/lib/api/probleme";
import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { accesFictifs } from "./fictif-acces";
import type { AccesEtudiant } from "./types";

/**
 * GET /acces-etudiants (ETUDIANT_ACCES_GERER) ; `null` si personne n'est inscrit dans ce niveau
 * cette année (404).
 */
export async function lireAccesEtudiants(
  anneeId: number,
  niveauId: number,
): Promise<AccesEtudiant[] | null> {
  try {
    if (config.sessionFictive) {
      await connection();
      return accesFictifs(anneeId, niveauId);
    }
    return await lireApi<AccesEtudiant[]>("/acces-etudiants", {
      parametres: { anneeId, niveauId },
    });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 404) return null;
    throw erreur;
  }
}

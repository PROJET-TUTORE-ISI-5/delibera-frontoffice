import "server-only";

import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { importsFictifs } from "./fictif";
import type { PageImports, TypeDonnees } from "./types";

/**
 * Lectures de M5 côté serveur. GET /imports (DONNEES_IMPORTER ou RATTRAPAGE_SAISIR) : l'API ne
 * rend que les imports des types que l'utilisateur peut importer, les plus récents d'abord.
 */

export const TAILLE_PAGE = 20;

/** Une page de l'historique (page comptée à partir de 1). */
export async function lireImports(
  filtres: { type?: TypeDonnees; anneeId?: number },
  page = 1,
  taille = TAILLE_PAGE,
): Promise<PageImports> {
  if (config.sessionFictive) {
    await connection();
    const tous = importsFictifs().filter(
      (x) =>
        (!filtres.type || x.type === filtres.type) &&
        (!filtres.anneeId || x.anneeId === filtres.anneeId),
    );
    return {
      content: tous.slice((page - 1) * taille, page * taille),
      page: {
        size: taille,
        number: page - 1,
        totalElements: tous.length,
        totalPages: Math.max(1, Math.ceil(tous.length / taille)),
      },
    };
  }
  return lireApi<PageImports>("/imports", {
    parametres: {
      type: filtres.type,
      anneeId: filtres.anneeId,
      page: page - 1,
      size: taille,
      sort: "dateImport,desc",
    },
  });
}

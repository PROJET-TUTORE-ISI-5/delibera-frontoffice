import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { cyclesFictifs, niveauxFictifs } from "./fictif";
import type { Cycle, Niveau, PageApi } from "./types";

/**
 * Lectures du référentiel (M3), côté serveur. À appeler sous <Suspense>. Routes de l'API :
 * GET /cycles et GET /niveaux (lecture ouverte à tout utilisateur de l'école).
 */

/**
 * Une école compte au plus quelques dizaines de cycles et de niveaux : une seule page suffit, le
 * tri et l'affichage se font à l'écran.
 */
const TOUT = { size: 500 };

export async function lireCycles(): Promise<Cycle[]> {
  if (config.sessionFictive) return structuredClone(cyclesFictifs());
  const page = await lireApi<PageApi<Cycle>>("/cycles", { parametres: { ...TOUT, sort: "code" } });
  return page.content;
}

/** Tous les niveaux de l'école : le choix du niveau suivant peut viser un autre cycle (L3 → M1). */
export async function lireNiveaux(): Promise<Niveau[]> {
  if (config.sessionFictive) return structuredClone(niveauxFictifs());
  const page = await lireApi<PageApi<Niveau>>("/niveaux", {
    parametres: { ...TOUT, sort: "numero" },
  });
  return page.content;
}

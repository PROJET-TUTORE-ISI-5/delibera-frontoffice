import "server-only";

import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { jeuxFictifs, reglesFictives } from "./fictif";
import type { JeuParametresVue, PageApi, ReglePassageVue } from "./types";

/**
 * Lectures de M4, côté serveur. À appeler sous <Suspense>. Routes **proposées** (SPEC.md § 4) :
 * GET /regles-passage (REGLE_GERER ou DOSSIER_CONSULTER) et GET /parametres-deliberation
 * (PARAM_GERER), toutes versions comprises. Une école compte au plus quelques dizaines de règles
 * et de jeux : une seule page suffit, le tri et les filtres se font à l'écran.
 */

const TOUT = { size: 500 };

/** Session fictive : lue à chaque requête, jamais figée au pré-rendu. */
async function fictif<T>(lire: () => T): Promise<T> {
  await connection();
  return structuredClone(lire());
}

/** Toutes les versions des règles de passage de l'école. */
export async function lireRegles(): Promise<ReglePassageVue[]> {
  if (config.sessionFictive) return fictif(reglesFictives);
  const page = await lireApi<PageApi<ReglePassageVue>>("/regles-passage", {
    parametres: { ...TOUT, sort: "code" },
  });
  return page.content;
}

/** Toutes les versions des jeux de paramètres de l'école, toutes années comprises. */
export async function lireJeuxParametres(): Promise<JeuParametresVue[]> {
  if (config.sessionFictive) return fictif(jeuxFictifs);
  const page = await lireApi<PageApi<JeuParametresVue>>("/parametres-deliberation", {
    parametres: TOUT,
  });
  return page.content;
}

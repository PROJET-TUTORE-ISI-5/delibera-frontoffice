import "server-only";

import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";

import { procesVerbauxFictifs } from "./fictif";
import {
  statistiquesFictives,
  statistiquesJuryFictives,
  statistiquesRattrapageFictives,
} from "./fictif-statistiques";
import type {
  FiltresStatistiques,
  ProcesVerbalVue,
  Statistiques,
  StatistiquesJury,
  StatistiquesRattrapage,
} from "./types";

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

/**
 * Statistiques des délibérations du filtre accessibles avec STATS_CONSULTER. `null` si aucune ne
 * l'est (403) : l'écran l'explique.
 */
export async function lireStatistiques(filtres: FiltresStatistiques): Promise<Statistiques | null> {
  return lireOuNull("/statistiques", filtres, statistiquesFictives);
}

/** Onglet « UE et rattrapage » (décision 0031 de l'API) ; `null` si rien n'est accessible. */
export async function lireStatistiquesRattrapage(
  filtres: FiltresStatistiques,
): Promise<StatistiquesRattrapage | null> {
  return lireOuNull("/statistiques/rattrapage", filtres, statistiquesRattrapageFictives);
}

/** Onglet « Décisions du jury » (décision 0031 de l'API) ; `null` si rien n'est accessible. */
export async function lireStatistiquesJury(
  filtres: FiltresStatistiques,
): Promise<StatistiquesJury | null> {
  return lireOuNull("/statistiques/jury", filtres, statistiquesJuryFictives);
}

/** Statistiques filtrées ; `null` si aucune délibération du filtre n'est accessible (403). */
async function lireOuNull<T>(
  chemin: `/${string}`,
  filtres: FiltresStatistiques,
  fictif: (filtres: FiltresStatistiques) => T,
): Promise<T | null> {
  try {
    if (config.sessionFictive) {
      await connection();
      return fictif(filtres);
    }
    return await lireApi<T>(chemin, { parametres: filtres });
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 403) return null;
    throw erreur;
  }
}

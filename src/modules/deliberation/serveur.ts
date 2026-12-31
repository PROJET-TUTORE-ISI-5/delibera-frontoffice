import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";

import { deliberationFictive, deliberationsFictives, situationsFictives } from "./fictif";
import { comptesDesignablesFictifs } from "./fictif-cloture";
import { controlesFictifs } from "./fictif-controles";
import { dossierFictif } from "./fictif-dossier";
import { rattrapageFictif } from "./fictif-rattrapage";
import { reclamationsFictives } from "./fictif-reclamations";
import type {
  CompteDesignable,
  ControlesDeliberation,
  DeliberationVue,
  DossierVue,
  RattrapageVue,
  ReclamationVue,
  SituationVue,
  StatutDeliberation,
} from "./types";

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

/** Dossier d'un étudiant (une version de sa situation), ou la page 404. */
export async function lireDossier(situationId: number): Promise<DossierVue> {
  try {
    if (config.sessionFictive) {
      await connection();
      return dossierFictif(situationId);
    }
    return await lireApi<DossierVue>(`/situations/${situationId}`);
  } catch (erreur) {
    if (estErreurApi(erreur) && (erreur.status === 404 || erreur.status === 403)) notFound();
    throw erreur;
  }
}

/**
 * Comptes actifs de l'école, désignables dans le jury de cette délibération (JURY_CONSTITUER,
 * décision 0030 de l'API). `null` si la personne n'a pas JURY_CONSTITUER sur son niveau (403).
 */
export async function lireComptesDesignables(
  deliberationId: number,
): Promise<CompteDesignable[] | null> {
  if (config.sessionFictive) {
    await connection();
    return comptesDesignablesFictifs();
  }
  try {
    return await lireApi<CompteDesignable[]>(
      `/deliberations/${deliberationId}/comptes-designables`,
    );
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 403) return null;
    throw erreur;
  }
}

/**
 * Réclamations d'une délibération, les plus récentes d'abord. `null` sans RECLAMATION_TRAITER
 * ni REOUVERTURE_AUTORISER (403) : le tableau de bord les ignore alors.
 */
export async function lireReclamations(deliberationId: number): Promise<ReclamationVue[] | null> {
  try {
    if (config.sessionFictive) {
      await connection();
      return reclamationsFictives(deliberationId);
    }
    return await lireApi<ReclamationVue[]>(`/deliberations/${deliberationId}/reclamations`);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 403) return null;
    throw erreur;
  }
}

/**
 * Résultats de rattrapage (décision 0032 de l'API). `null` sans RATTRAPAGE_SAISIR ni
 * DOSSIER_CONSULTER (403).
 */
export async function lireRattrapage(deliberationId: number): Promise<RattrapageVue | null> {
  try {
    if (config.sessionFictive) {
      await connection();
      return rattrapageFictif(deliberationId);
    }
    return await lireApi<RattrapageVue>(`/deliberations/${deliberationId}/rattrapage`);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 403) return null;
    throw erreur;
  }
}

/**
 * « Prêt à clôturer ? » (décision 0046 de l'API). `null` sans DOSSIER_CONSULTER ni PV_GENERER
 * (403).
 */
export async function lireControles(deliberationId: number): Promise<ControlesDeliberation | null> {
  try {
    if (config.sessionFictive) {
      await connection();
      return controlesFictifs(deliberationId);
    }
    return await lireApi<ControlesDeliberation>(`/deliberations/${deliberationId}/controles`);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 403) return null;
    throw erreur;
  }
}

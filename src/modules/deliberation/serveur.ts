import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import type { PageApi } from "@/modules/referentiel/types";

import { deliberationFictive, deliberationsFictives, situationsFictives } from "./fictif";
import { comptesDesignablesFictifs } from "./fictif-cloture";
import { dossierFictif } from "./fictif-dossier";
import { reclamationsFictives } from "./fictif-reclamations";
import type {
  CompteDesignable,
  DeliberationVue,
  DossierVue,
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
 * Comptes de l'école pour composer un jury : GET /utilisateurs, faute de route dédiée dans l'API
 * (fiche 0011). `null` si la personne n'a pas UTILISATEUR_GERER (403).
 */
export async function lireComptesDesignables(): Promise<CompteDesignable[] | null> {
  if (config.sessionFictive) {
    await connection();
    return comptesDesignablesFictifs();
  }
  try {
    const page = await lireApi<
      PageApi<{ id: number; nom: string; prenom: string; email: string; statut: string }>
    >("/utilisateurs", { parametres: { size: 1000 } });
    return page.content.map((c) => ({
      id: c.id,
      nom: c.nom,
      prenom: c.prenom,
      email: c.email,
      actif: c.statut === "ACTIF",
    }));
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

import "server-only";

import { connection } from "next/server";

import { lireApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";

import {
  ecoleCouranteFictive,
  ecolesFictivesAvecLogo,
  ficheFictive,
  utilisationFictive,
} from "./fictif";
import type {
  Ecole,
  EcoleCouranteReponse,
  FicheEcole,
  PageApi,
  UtilisationPlateforme,
} from "./types";

/**
 * Lectures du module, côté serveur. À appeler sous <Suspense>. Routes de l'API : GET /ecoles,
 * GET /ecoles/{id}/fiche et GET /plateforme/utilisation (ECOLE_GERER ; un compte d'école reçoit
 * 403) ; GET /ecoles/courante (tout compte d'école ; la plateforme reçoit 403).
 */

/** Mois couverts par le tableau de bord de la console (SPEC.md, « sur 6 mois »). */
export const MOIS_TABLEAU_DE_BORD = 6;

/**
 * Session fictive : lue à chaque requête, comme l'API (dont la lecture passe par les cookies),
 * jamais figée au pré-rendu ; le tableau de bord dépend en plus de la date du jour.
 */
async function fictif<T>(lire: () => T): Promise<T> {
  await connection();
  return lire();
}

/** Toutes les écoles clientes (quelques dizaines au plus : filtre et recherche à l'écran). */
export async function lireEcoles(): Promise<Ecole[]> {
  if (config.sessionFictive) return fictif(() => structuredClone(ecolesFictivesAvecLogo()));
  const page = await lireApi<PageApi<Ecole>>("/ecoles", {
    parametres: { size: 500, sort: "code" },
  });
  return page.content;
}

/** Fiche d'une école ; `null` si l'école est inconnue (RESSOURCE_INTROUVABLE). */
export async function lireFicheEcole(id: number): Promise<FicheEcole | null> {
  if (config.sessionFictive) return fictif(() => ficheFictive(id) ?? null);
  try {
    return await lireApi<FicheEcole>(`/ecoles/${id}/fiche`);
  } catch (erreur) {
    if (estErreurApi(erreur) && erreur.status === 404) return null;
    throw erreur;
  }
}

/** Tableau de bord de la console : écoles par statut, comptes et connexions par mois. */
export async function lireUtilisationPlateforme(
  mois: number = MOIS_TABLEAU_DE_BORD,
): Promise<UtilisationPlateforme> {
  if (config.sessionFictive) return fictif(() => utilisationFictive(mois));
  return lireApi<UtilisationPlateforme>("/plateforme/utilisation", { parametres: { mois } });
}

/** École de l'utilisateur connecté (onglet « École ») : toujours celle du jeton (BNF12). */
export async function lireEcoleCourante(): Promise<EcoleCouranteReponse> {
  if (config.sessionFictive) return fictif(ecoleCouranteFictive);
  return lireApi<EcoleCouranteReponse>("/ecoles/courante");
}

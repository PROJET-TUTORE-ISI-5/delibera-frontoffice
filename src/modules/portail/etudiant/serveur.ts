import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { estErreurApi } from "@/lib/api/probleme";
import { appelerApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";
import { COOKIE_ETUDIANT_ACCES } from "@/lib/session/etudiant";

import {
  dettesFictives,
  MOI_ETUDIANT_FICTIF,
  parcoursFictif,
  reclamationsFictives,
} from "./fictif";
import type { AnneeEtudiant, DetteEtudiant, MoiEtudiant, ReclamationEtudiant } from "./types";

/**
 * Lectures de l'espace étudiant, avec le jeton de SA session (jamais celui du personnel). Une
 * session expirée renvoie à la connexion étudiant.
 */

export async function jetonEtudiant(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_ETUDIANT_ACCES)?.value;
}

async function lire<T>(chemin: `/${string}`, fictif: () => T): Promise<T> {
  if (config.sessionFictive) {
    await connection();
    return structuredClone(fictif());
  }
  const jeton = await jetonEtudiant();
  if (!jeton) redirect(ROUTES.connexionEtudiant);
  try {
    return await appelerApi<T>(chemin, { jeton });
  } catch (erreur) {
    if (estErreurApi(erreur) && (erreur.status === 401 || erreur.status === 403)) {
      redirect(ROUTES.connexionEtudiant);
    }
    throw erreur;
  }
}

export const lireMoiEtudiant = () => lire<MoiEtudiant>("/etudiant/moi", () => MOI_ETUDIANT_FICTIF);
export const lireParcours = () => lire<AnneeEtudiant[]>("/etudiant/parcours", parcoursFictif);
export const lireDettes = () => lire<DetteEtudiant[]>("/etudiant/dettes", dettesFictives);
export const lireReclamationsEtudiant = () =>
  lire<ReclamationEtudiant[]>("/etudiant/reclamations", reclamationsFictives);

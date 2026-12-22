"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";
import { ROUTES } from "@/lib/routes";

import { genererPVFictif, signerPVFictif } from "./fictif";
import type { ProcesVerbalVue } from "./types";

/** Server Functions du lot 1 de M8 (CU09) : générer une version du PV, enregistrer sa signature. */

type Resultat<T> = { ok: true; valeur: T } | { ok: false; message: string; code?: string };

const MESSAGES: Record<string, string> = {
  PV_EN_COURS: "Une génération du PV est déjà en cours. Réessayez dans un instant.",
  PV_ALTERE: "Le fichier du PV ne correspond plus à son empreinte. Prévenez l’administrateur.",
  MODIFICATION_CONCURRENTE: "Le PV a été modifié entre-temps. La page est rechargée.",
};
/** Codes dont le détail de l'API est le meilleur message. */
const DETAIL = new Set(["PV_DEJA_SIGNE", "PV_NON_SIGNABLE", "TRANSITION_INTERDITE"]);

function echec(erreur: unknown): { ok: false; message: string; code?: string } {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez." };
  }
  const code = erreur.code;
  const message =
    (code && DETAIL.has(code) ? erreur.probleme.detail : undefined) ??
    (code ? MESSAGES[code] : undefined) ??
    erreur.messageUtilisateur;
  return { ok: false, message, code };
}

const id = z.number().int().positive();

export async function genererPV(deliberationId: number): Promise<Resultat<ProcesVerbalVue>> {
  if (!id.safeParse(deliberationId).success)
    return { ok: false, message: "Délibération inconnue." };
  try {
    const valeur = config.sessionFictive
      ? genererPVFictif(deliberationId)
      : await appelerApi<ProcesVerbalVue>(`/deliberations/${deliberationId}/proces-verbaux`, {
          methode: "POST",
        });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function signerPV(pvId: number): Promise<Resultat<ProcesVerbalVue>> {
  if (!id.safeParse(pvId).success) return { ok: false, message: "PV inconnu." };
  try {
    const valeur = config.sessionFictive
      ? signerPVFictif(pvId)
      : await appelerApi<ProcesVerbalVue>(`/proces-verbaux/${pvId}/signature`, { methode: "POST" });
    revalidatePath(ROUTES.deliberations, "layout");
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
